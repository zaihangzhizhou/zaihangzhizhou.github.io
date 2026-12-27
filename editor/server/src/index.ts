import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import multer from 'multer';
import { HttpError } from './errors';
import {
  commitChanges,
  getGitDiff,
  getGitStatus,
  pushChanges,
} from './git';
import {
  AWARDS_FILE,
  BLOG_DIR,
  DATA_DIR,
  EXPERIENCE_FILE,
  PROFILE_FILE,
  PROJECTS_FILE,
  PROJECT_CONTENT_DIR,
  ROOT,
  UPLOADS_DIR,
  ensureDir,
  fileExists,
  findBlogFile,
  findProjectContentFile,
  listContentFiles,
  normalizeDateOnly,
  normalizeFrontmatter,
  readJson,
  readMarkdownDocument,
  resolveInside,
  writeJson,
  writeMarkdownDocument,
  SLUG_PATTERN,
} from './store';
import type { Award, ExperienceEntry, JsonObject, Profile, Project } from './types';

const PORT = Number(process.env.EDITOR_API_PORT ?? 4318);
const PREVIEW_URL = process.env.WEBSITE_PREVIEW_URL ?? 'http://localhost:4321/';
const PUBLIC_SITE_URL =
  process.env.WEBSITE_PUBLIC_URL ||
  process.env.SITE_URL ||
  'http://localhost:4321/';
const MAX_UPLOAD_BYTES = Number(process.env.MAX_UPLOAD_BYTES ?? 100 * 1024 * 1024);
const UPLOAD_RULES = new Map<string, string>([
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.png', 'image/png'],
  ['.webp', 'image/webp'],
  ['.gif', 'image/gif'],
  ['.mp4', 'video/mp4'],
  ['.webm', 'video/webm'],
]);

function asyncRoute(
  handler: (req: Request, res: Response, next: NextFunction) => Promise<unknown>,
) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve()
      .then(() => handler(req, res, next))
      .catch(next);
  };
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value.trim() : fallback;
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];

  return value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter(Boolean);
}

function asBoolean(value: unknown, fallback = false): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function asNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function asObject(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new HttpError(400, '请求体必须是 JSON 对象。');
  }
  return value as Record<string, unknown>;
}

function requireString(value: unknown, field: string): string {
  const result = asString(value);
  if (!result) {
    throw new HttpError(400, `缺少必填字段 ${field}。`);
  }
  return result;
}

function validateSlug(slug: string, label: string): void {
  if (!SLUG_PATTERN.test(slug)) {
    throw new HttpError(400, `${label} slug 只能包含小写字母、数字和连字符。`);
  }
}

function routeParam(value: string | string[] | undefined, name: string): string {
  if (typeof value !== 'string' || !value) {
    throw new HttpError(400, `参数 ${name} 无效。`);
  }
  return value;
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function uploadRuleFor(filename: string): string | undefined {
  return UPLOAD_RULES.get(path.extname(filename).toLowerCase());
}

function sanitizeStem(filename: string): string {
  const extension = path.extname(filename);
  const stem = path
    .basename(filename, extension)
    .normalize('NFKD')
    .replace(/[^\w.-]+/g, '-')
    .replace(/^[-.]+|[-.]+$/g, '')
    .slice(0, 56);

  return stem || 'upload';
}

async function listUploads(): Promise<
  { name: string; url: string; size: number; modifiedAt: string }[]
> {
  await ensureDir(UPLOADS_DIR);
  const entries = await fs.readdir(UPLOADS_DIR, { withFileTypes: true });

  return Promise.all(
    entries
      .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
      .map(async (entry) => {
        const file = path.join(UPLOADS_DIR, entry.name);
        const stat = await fs.stat(file);

        return {
          name: entry.name,
          url: `/uploads/${entry.name}`,
          size: stat.size,
          modifiedAt: stat.mtime.toISOString(),
        };
      }),
  );
}

async function collectReferenceFiles(): Promise<string[]> {
  const files: string[] = [
    PROFILE_FILE,
    PROJECTS_FILE,
    EXPERIENCE_FILE,
    AWARDS_FILE,
    ...(await listContentFiles(BLOG_DIR)),
    ...(await listContentFiles(PROJECT_CONTENT_DIR)),
  ];

  return files;
}

async function findMediaReferences(filename: string): Promise<string[]> {
  const references: string[] = [];
  const needles = [`/uploads/${filename}`, `/uploads/${encodeURIComponent(filename)}`];

  for (const file of await collectReferenceFiles()) {
    const content = await fs.readFile(file, 'utf8').catch(() => '');
    if (needles.some((needle) => content.includes(needle))) {
      references.push(path.relative(ROOT, file).split(path.sep).join('/'));
    }
  }

  return references;
}

async function getBlogDocuments() {
  const files = await listContentFiles(BLOG_DIR);
  const documents = await Promise.all(files.map((file) => readMarkdownDocument(file)));

  return documents.sort((a, b) => {
    const left = normalizeDateOnly(a.frontmatter.pubDate) ?? '';
    const right = normalizeDateOnly(b.frontmatter.pubDate) ?? '';
    return right.localeCompare(left);
  });
}

async function latestContentUpdate(): Promise<{ file: string; modifiedAt: string } | null> {
  let latestFile: string | null = null;
  let latestTime = 0;

  async function walk(directory: string): Promise<void> {
    const entries = await fs.readdir(directory, { withFileTypes: true });
    for (const entry of entries) {
      const file = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        await walk(file);
      } else if (entry.isFile()) {
        const stat = await fs.stat(file);
        if (stat.mtimeMs > latestTime) {
          latestFile = file;
          latestTime = stat.mtimeMs;
        }
      }
    }
  }

  for (const directory of [DATA_DIR, BLOG_DIR, PROJECT_CONTENT_DIR]) {
    await walk(directory);
  }

  return latestFile
    ? {
        file: path.relative(ROOT, latestFile).split(path.sep).join('/'),
        modifiedAt: new Date(latestTime).toISOString(),
      }
    : null;
}

function runContentCheck(): Promise<{
  ok: boolean;
  stdout: string;
  stderr: string;
  exitCode: number;
}> {
  return new Promise((resolve) => {
    execFile(
      process.execPath,
      [path.join(ROOT, 'scripts', 'check-content.mjs'), '--json'],
      { cwd: ROOT, maxBuffer: 10 * 1024 * 1024 },
      (error, stdout, stderr) => {
        resolve({
          ok: !error,
          stdout: String(stdout),
          stderr: String(stderr),
          exitCode:
            error && typeof error.code === 'number' ? error.code : error ? 1 : 0,
        });
      },
    );
  });
}

function projectForSave(existing: Project | undefined, body: Record<string, unknown>): Project {
  const slug = existing?.slug ?? asString(body.slug);
  validateSlug(slug, '项目');

  const title = existing ? asString(body.title, existing.title) : asString(body.title);
  if (!title) {
    throw new HttpError(400, '缺少项目标题。');
  }

  return {
    slug,
    title,
    summary: existing ? asString(body.summary, existing.summary) : asString(body.summary),
    stack: existing
      ? Array.isArray(body.stack)
        ? asStringArray(body.stack)
        : existing.stack
      : asStringArray(body.stack),
    period: existing ? asString(body.period, existing.period) : asString(body.period),
    status: existing ? asString(body.status, existing.status) : asString(body.status),
    role: existing ? asString(body.role, existing.role) : asString(body.role),
    repo: existing ? asString(body.repo, existing.repo) : asString(body.repo),
    website: existing
      ? asString(body.website, existing.website ?? '')
      : asString(body.website),
    featured: existing ? asBoolean(body.featured, existing.featured) : asBoolean(body.featured),
    order: existing ? asNumber(body.order, existing.order) : asNumber(body.order, 0),
  };
}

function normalizeBlogFrontmatter(
  existing: JsonObject,
  body: Record<string, unknown>,
): JsonObject {
  const next: JsonObject = { ...existing };

  for (const field of ['title', 'description', 'category'] as const) {
    if (body[field] !== undefined) {
      next[field] = requireString(body[field], field);
    }
  }

  if (body.pubDate !== undefined) {
    next.pubDate = normalizeDateOnly(body.pubDate) ?? asString(body.pubDate);
  }

  if (body.tags !== undefined) {
    next.tags = asStringArray(body.tags);
  }

  if (body.draft !== undefined) {
    next.draft = asBoolean(body.draft, Boolean(existing.draft));
  }

  if (body.updatedDate !== undefined) {
    const date = normalizeDateOnly(body.updatedDate);
    if (date) next.updatedDate = date;
    else delete next.updatedDate;
  }

  return next;
}

function assertBlogFrontmatter(frontmatter: JsonObject): void {
  requireString(frontmatter.title, 'title');
  requireString(frontmatter.description, 'description');
  requireString(frontmatter.category, 'category');
  const pubDate = normalizeDateOnly(frontmatter.pubDate);
  if (!pubDate) {
    throw new HttpError(400, '缺少有效的发布日期 pubDate。');
  }
}

async function main() {
  await ensureDir(UPLOADS_DIR);
  const app = express();
  app.disable('x-powered-by');
  app.use(
    cors({
      origin(origin, callback) {
        const allowed = new Set(['http://localhost:5173', 'http://127.0.0.1:5173']);
        if (!origin || allowed.has(origin)) callback(null, true);
        else callback(new HttpError(403, '只允许本地编辑器访问 API。'));
      },
    }),
  );
  app.use(express.json({ limit: '2mb' }));
  app.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  const uploadStorage = multer.diskStorage({
    destination: (_req, _file, callback) => callback(null, UPLOADS_DIR),
    filename: (_req, file, callback) => {
      const extension = path.extname(file.originalname).toLowerCase();
      const name = `${sanitizeStem(file.originalname)}-${Date.now().toString(36)}-${crypto
        .randomBytes(3)
        .toString('hex')}${extension}`;
      callback(null, name);
    },
  });
  const upload = multer({
    storage: uploadStorage,
    limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
    fileFilter: (_req, file, callback) => {
      const expectedMime = uploadRuleFor(file.originalname);
      if (!expectedMime || file.mimetype !== expectedMime) {
        callback(new HttpError(400, '只支持 JPG、PNG、WebP、GIF、MP4 和 WebM 文件。'));
        return;
      }
      callback(null, true);
    },
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, root: ROOT });
  });

  app.get(
    '/api/dashboard',
    asyncRoute(async (_req, res) => {
      const [profile, projects, blogs, latest] = await Promise.all([
        readJson<Profile>(PROFILE_FILE),
        readJson<Project[]>(PROJECTS_FILE),
        getBlogDocuments(),
        latestContentUpdate(),
      ]);
      const git = await getGitStatus().catch((error: unknown) => ({
        error: error instanceof Error ? error.message : 'Git 状态读取失败。',
      }));
      const published = blogs.filter((blog) => blog.frontmatter.draft === false).length;

      res.json({
        profile: { name: profile.name, role: profile.role },
        stats: {
          projects: projects.length,
          blogPosts: blogs.length,
          publishedPosts: published,
          draftPosts: blogs.length - published,
        },
        latestContentUpdate: latest,
        git,
        previewUrl: PREVIEW_URL,
        publicSiteUrl: PUBLIC_SITE_URL,
      });
    }),
  );

  app.get(
    '/api/profile',
    asyncRoute(async (_req, res) => {
      res.json(await readJson<Profile>(PROFILE_FILE));
    }),
  );

  app.put(
    '/api/profile',
    asyncRoute(async (req, res) => {
      const body = asObject(req.body);
      const existing = await readJson<Profile>(PROFILE_FILE);
      const next: Profile = { ...existing, ...body } as Profile;

      if (!asString(next.name)) throw new HttpError(400, '姓名不能为空。');
      if (!Array.isArray(next.focus)) throw new HttpError(400, 'focus 必须是数组。');
      if (!Array.isArray(next.skills)) throw new HttpError(400, 'skills 必须是数组。');
      if (!Array.isArray(next.interests)) throw new HttpError(400, 'interests 必须是数组。');
      if (!Array.isArray(next.education)) throw new HttpError(400, 'education 必须是数组。');

      await writeJson(PROFILE_FILE, next);
      res.json(next);
    }),
  );

  app.get(
    '/api/experience',
    asyncRoute(async (_req, res) => {
      res.json(await readJson<ExperienceEntry[]>(EXPERIENCE_FILE));
    }),
  );

  app.put(
    '/api/experience',
    asyncRoute(async (req, res) => {
      const value = req.body;
      if (!Array.isArray(value)) {
        throw new HttpError(400, 'experience 必须是数组。');
      }
      await writeJson(EXPERIENCE_FILE, value as ExperienceEntry[]);
      res.json(value);
    }),
  );

  app.get(
    '/api/awards',
    asyncRoute(async (_req, res) => {
      res.json(await readJson<Award[]>(AWARDS_FILE));
    }),
  );

  app.put(
    '/api/awards',
    asyncRoute(async (req, res) => {
      const value = req.body;
      if (!Array.isArray(value)) {
        throw new HttpError(400, 'awards 必须是数组。');
      }
      await writeJson(AWARDS_FILE, value as Award[]);
      res.json(value);
    }),
  );

  app.get(
    '/api/projects',
    asyncRoute(async (_req, res) => {
      const projects = await readJson<Project[]>(PROJECTS_FILE);
      const withContent = await Promise.all(
        projects.map(async (project) => ({
          ...project,
          hasContent: Boolean(await findProjectContentFile(project.slug)),
        })),
      );
      res.json(withContent.sort((a, b) => a.order - b.order));
    }),
  );

  app.post(
    '/api/projects',
    asyncRoute(async (req, res) => {
      const body = asObject(req.body);
      const slug = asString(body.slug);
      validateSlug(slug, '项目');
      const projects = await readJson<Project[]>(PROJECTS_FILE);
      if (projects.some((project) => project.slug === slug)) {
        throw new HttpError(409, `项目 slug 已存在：${slug}`);
      }

      const project = projectForSave(undefined, {
        ...body,
        slug,
        order: body.order ?? Math.max(0, ...projects.map((item) => item.order)) + 1,
      });
      projects.push(project);
      await writeJson(PROJECTS_FILE, projects);
      res.status(201).json({ ...project, hasContent: Boolean(await findProjectContentFile(slug)) });
    }),
  );

  app.put(
    '/api/projects/:slug',
    asyncRoute(async (req, res) => {
      const slug = routeParam(req.params.slug, 'slug');
      const body = asObject(req.body);
      if (body.slug !== undefined && asString(body.slug) !== slug) {
        throw new HttpError(400, '编辑项目时不能修改 slug。');
      }

      const projects = await readJson<Project[]>(PROJECTS_FILE);
      const index = projects.findIndex((project) => project.slug === slug);
      if (index === -1) throw new HttpError(404, `项目不存在：${slug}`);

      const project = projectForSave(projects[index], body);
      projects[index] = project;
      await writeJson(PROJECTS_FILE, projects);
      res.json({ ...project, hasContent: Boolean(await findProjectContentFile(slug)) });
    }),
  );

  app.delete(
    '/api/projects/:slug',
    asyncRoute(async (req, res) => {
      const slug = routeParam(req.params.slug, 'slug');
      const projects = await readJson<Project[]>(PROJECTS_FILE);
      const project = projects.find((item) => item.slug === slug);
      if (!project) throw new HttpError(404, `项目不存在：${slug}`);

      if (await findProjectContentFile(slug)) {
        throw new HttpError(409, '该项目仍有专题内容，请先删除专题内容再删除项目。');
      }

      await writeJson(
        PROJECTS_FILE,
        projects.filter((item) => item.slug !== slug),
      );
      res.json({ ok: true });
    }),
  );

  app.get(
    '/api/projects/:slug/content',
    asyncRoute(async (req, res) => {
      const slug = routeParam(req.params.slug, 'slug');
      const file = await findProjectContentFile(slug);
      if (!file) {
        res.json({ slug, content: '', exists: false });
        return;
      }
      const content = await fs.readFile(file, 'utf8');
      res.json({ slug, content, exists: true });
    }),
  );

  app.put(
    '/api/projects/:slug/content',
    asyncRoute(async (req, res) => {
      const slug = routeParam(req.params.slug, 'slug');
      validateSlug(slug, '项目');
      const projects = await readJson<Project[]>(PROJECTS_FILE);
      if (!projects.some((project) => project.slug === slug)) {
        throw new HttpError(404, `项目不存在：${slug}`);
      }

      const body = asObject(req.body);
      const content = asString(body.content, '');
      const file = (await findProjectContentFile(slug)) ?? path.join(PROJECT_CONTENT_DIR, `${slug}.mdx`);
      await fs.mkdir(PROJECT_CONTENT_DIR, { recursive: true });
      await fs.writeFile(file, content.endsWith('\n') ? content : `${content}\n`, 'utf8');
      res.json({ slug, content, exists: true });
    }),
  );

  app.delete(
    '/api/projects/:slug/content',
    asyncRoute(async (req, res) => {
      const slug = routeParam(req.params.slug, 'slug');
      const file = await findProjectContentFile(slug);
      if (file) {
        await fs.rm(file, { force: true });
      }
      res.json({ ok: true });
    }),
  );

  app.get(
    '/api/blog',
    asyncRoute(async (_req, res) => {
      const documents = await getBlogDocuments();
      res.json(
        documents.map((document) => ({
          slug: document.slug,
          frontmatter: normalizeFrontmatter(document.frontmatter),
        })),
      );
    }),
  );

  app.get(
    '/api/blog/:slug',
    asyncRoute(async (req, res) => {
      const slug = routeParam(req.params.slug, 'slug');
      const file = await findBlogFile(slug);
      if (!file) throw new HttpError(404, `文章不存在：${slug}`);
      const document = await readMarkdownDocument(file);
      res.json({
        slug: document.slug,
        frontmatter: normalizeFrontmatter(document.frontmatter),
        content: document.content,
      });
    }),
  );

  app.post(
    '/api/blog',
    asyncRoute(async (req, res) => {
      const body = asObject(req.body);
      const slug = requireString(body.slug, 'slug');
      validateSlug(slug, '文章');
      if (await findBlogFile(slug)) {
        throw new HttpError(409, `文章 slug 已存在：${slug}`);
      }

      const frontmatter = normalizeBlogFrontmatter(
        {
          draft: false,
          tags: [],
        },
        body,
      );
      assertBlogFrontmatter(frontmatter);
      const file = path.join(BLOG_DIR, `${slug}.mdx`);
      await fs.mkdir(BLOG_DIR, { recursive: true });
      await writeMarkdownDocument(file, asString(body.content, ''), frontmatter);
      res.status(201).json({
        slug,
        frontmatter: normalizeFrontmatter(frontmatter),
        content: asString(body.content, ''),
      });
    }),
  );

  app.put(
    '/api/blog/:slug',
    asyncRoute(async (req, res) => {
      const slug = routeParam(req.params.slug, 'slug');
      const file = await findBlogFile(slug);
      if (!file) throw new HttpError(404, `文章不存在：${slug}`);

      const body = asObject(req.body);
      if (body.slug !== undefined && asString(body.slug) !== slug) {
        throw new HttpError(400, '编辑文章时不能修改 slug。');
      }

      const existing = await readMarkdownDocument(file);
      const nextFrontmatter = normalizeBlogFrontmatter(existing.frontmatter, body);
      assertBlogFrontmatter(nextFrontmatter);
      const nextContent =
        typeof body.content === 'string' ? body.content : existing.content;
      const previousComparable = JSON.stringify({
        frontmatter: normalizeFrontmatter(existing.frontmatter),
        content: existing.content,
      });
      const nextComparable = JSON.stringify({
        frontmatter: normalizeFrontmatter(nextFrontmatter),
        content: nextContent,
      });

      if (previousComparable !== nextComparable && body.updatedDate === undefined) {
        nextFrontmatter.updatedDate = today();
      }

      await writeMarkdownDocument(file, nextContent, nextFrontmatter);
      res.json({
        slug,
        frontmatter: normalizeFrontmatter(nextFrontmatter),
        content: nextContent,
      });
    }),
  );

  app.delete(
    '/api/blog/:slug',
    asyncRoute(async (req, res) => {
      const slug = routeParam(req.params.slug, 'slug');
      const file = await findBlogFile(slug);
      if (!file) throw new HttpError(404, `文章不存在：${slug}`);
      await fs.rm(file, { force: true });
      res.json({ ok: true });
    }),
  );

  app.get(
    '/api/uploads',
    asyncRoute(async (_req, res) => {
      res.json(await listUploads());
    }),
  );

  app.post(
    '/api/uploads',
    upload.single('file'),
    asyncRoute(async (req, res) => {
      const file = req.file;
      if (!file) {
        throw new HttpError(400, '没有收到文件。');
      }

      res.status(201).json({
        name: file.filename,
        url: `/uploads/${file.filename}`,
        size: file.size,
        type: file.mimetype,
      });
    }),
  );

  app.delete(
    '/api/uploads/:filename',
    asyncRoute(async (req, res) => {
      const requestedFilename = routeParam(req.params.filename, 'filename');
      const filename = path.basename(requestedFilename);
      if (filename !== requestedFilename || !uploadRuleFor(filename)) {
        throw new HttpError(400, '文件名无效。');
      }

      const file = resolveInside(UPLOADS_DIR, filename);
      if (!(await fileExists(file))) {
        throw new HttpError(404, '资源不存在。');
      }

      const references = await findMediaReferences(filename);
      if (references.length > 0) {
        throw new HttpError(
          409,
          `资源仍被引用，无法删除：${references.join('、')}`,
        );
      }

      await fs.rm(file);
      res.json({ ok: true });
    }),
  );

  app.get(
    '/api/check',
    asyncRoute(async (_req, res) => {
      const result = await runContentCheck();
      let parsed: unknown = null;

      try {
        parsed = JSON.parse(result.stdout);
      } catch {
        throw new HttpError(500, result.stderr.trim() || '内容检查结果无法解析。');
      }

      res.json({
        ...(parsed as object),
        exitCode: result.exitCode,
      });
    }),
  );

  app.get(
    '/api/git/status',
    asyncRoute(async (_req, res) => {
      res.json(await getGitStatus());
    }),
  );

  app.get(
    '/api/git/diff',
    asyncRoute(async (req, res) => {
      const file = asString(req.query.file);
      if (!file) throw new HttpError(400, '缺少 file 参数。');
      res.json(await getGitDiff(file));
    }),
  );

  app.post(
    '/api/git/commit',
    asyncRoute(async (req, res) => {
      const body = asObject(req.body);
      if (body.confirm !== true) {
        throw new HttpError(400, '提交前需要确认变更。');
      }
      const message = requireString(body.message, 'message');
      res.json(await commitChanges(message));
    }),
  );

  app.post(
    '/api/git/push',
    asyncRoute(async (req, res) => {
      const body = asObject(req.body);
      if (body.confirm !== true) {
        throw new HttpError(400, '推送前需要确认。');
      }
      res.json(await pushChanges());
    }),
  );

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API 路由不存在。' });
  });

  app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (error instanceof HttpError) {
      res.status(error.status).json({ error: error.message });
      return;
    }

    if (error instanceof multer.MulterError) {
      const message =
        error.code === 'LIMIT_FILE_SIZE'
          ? `文件过大，最大允许 ${Math.round(MAX_UPLOAD_BYTES / 1024 / 1024)} MB。`
          : `上传失败：${error.message}`;
      res.status(400).json({ error: message });
      return;
    }

    if (error instanceof SyntaxError) {
      res.status(400).json({ error: '请求 JSON 格式错误。' });
      return;
    }

    console.error(error);
    res.status(500).json({
      error: error instanceof Error ? error.message : '服务器内部错误。',
    });
  });

  app.listen(PORT, '127.0.0.1', () => {
    console.log(`Editor API: http://127.0.0.1:${PORT}`);
  });
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
