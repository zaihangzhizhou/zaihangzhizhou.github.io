#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import matter from 'gray-matter';

const ROOT = process.env.PERSONAL_SITE_ROOT
  ? path.resolve(process.env.PERSONAL_SITE_ROOT)
  : path.resolve(fileURLToPath(new URL('..', import.meta.url)));

const WEBSITE = path.join(ROOT, 'website');
const DATA_DIR = path.join(WEBSITE, 'src', 'data');
const BLOG_DIR = path.join(WEBSITE, 'src', 'content', 'blog');
const PROJECT_CONTENT_DIR = path.join(WEBSITE, 'src', 'content', 'projects');
const PUBLIC_DIR = path.join(WEBSITE, 'public');
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const issues = [];

function addIssue(severity, file, message) {
  issues.push({ severity, file, message });
}

function relative(file) {
  return path.relative(ROOT, file).split(path.sep).join('/');
}

async function readJson(file) {
  try {
    return JSON.parse(await fs.readFile(file, 'utf8'));
  } catch (error) {
    addIssue('error', relative(file), `JSON 无法解析：${error.message}`);
    return null;
  }
}

async function listMarkdown(directory) {
  try {
    const entries = await fs.readdir(directory, { withFileTypes: true });
    return entries
      .filter((entry) => entry.isFile() && /\.(md|mdx)$/i.test(entry.name))
      .map((entry) => path.join(directory, entry.name))
      .sort();
  } catch (error) {
    if (error.code === 'ENOENT') {
      addIssue('error', relative(directory), '目录不存在。');
      return [];
    }
    throw error;
  }
}

function checkStringField(record, file, field, { required = false, label = field } = {}) {
  const value = record?.[field];
  if (typeof value !== 'string' || value.trim() === '') {
    if (required) addIssue('error', file, `缺少必填字段 ${label}。`);
    return;
  }
  if (/待补充|待填写/.test(value)) {
    addIssue('warning', file, `${label} 仍是占位内容。`);
  }
}

function checkUrl(file, value, label) {
  if (!value) return;
  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol)) {
      addIssue('error', file, `${label} 不是有效的 HTTP(S) 地址：${value}`);
    }
  } catch {
    addIssue('error', file, `${label} 不是有效 URL：${value}`);
  }
}

function checkInternalLink(file, value, routes) {
  if (value.startsWith('#')) return;
  if (value.startsWith('//')) {
    addIssue('warning', file, `协议相对链接未检查：${value}`);
    return;
  }

  if (value.startsWith('/')) {
    const clean = value.split('#')[0].split('?')[0];
    const normalized = clean.endsWith('/') || path.extname(clean) ? clean : `${clean}/`;
    if (!routes.has(normalized) && !routes.has(clean)) {
      addIssue('error', file, `内部链接没有对应页面：${value}`);
    }
    return;
  }

  if (value.startsWith('http://') || value.startsWith('https://')) {
    checkUrl(file, value, '链接');
    return;
  }

  if (value.startsWith('mailto:') || value.startsWith('tel:')) {
    return;
  }

  addIssue('warning', file, `相对链接未检查：${value}`);
}

async function checkAsset(file, value) {
  if (!value || !value.startsWith('/')) return;
  if (value.startsWith('//')) return;

  const clean = value.split('#')[0].split('?')[0];
  const asset = path.join(PUBLIC_DIR, clean.slice(1));

  if (!asset.startsWith(PUBLIC_DIR)) {
    addIssue('error', file, `资源路径超出 public 目录：${value}`);
    return;
  }

  try {
    await fs.access(asset);
  } catch {
    addIssue('error', file, `图片或资源不存在：${value}`);
  }
}

async function checkMarkdownLinks(file, content, routes) {
  const linkPattern = /(!?)\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
  let match;

  while ((match = linkPattern.exec(content)) !== null) {
    const isImage = match[1] === '!';
    const target = match[3];

    if (isImage) {
      await checkAsset(file, target);
      if (target.startsWith('http://') || target.startsWith('https://')) {
        checkUrl(file, target, '图片地址');
      }
      continue;
    }

    if (target.startsWith('/images/') || target.startsWith('/uploads/')) {
      await checkAsset(file, target);
      continue;
    }

    checkInternalLink(file, target, routes);
  }

  const htmlImagePattern = /<img\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi;
  while ((match = htmlImagePattern.exec(content)) !== null) {
    await checkAsset(file, match[1]);
  }
}

function placeholderCount(text) {
  return (text.match(/待补充|待填写/g) ?? []).length;
}

async function main() {
  const [profile, projects, experiences, awards] = await Promise.all([
    readJson(path.join(DATA_DIR, 'profile.json')),
    readJson(path.join(DATA_DIR, 'projects.json')),
    readJson(path.join(DATA_DIR, 'experience.json')),
    readJson(path.join(DATA_DIR, 'awards.json')),
  ]);

  if (profile) {
    const file = relative(path.join(DATA_DIR, 'profile.json'));
    for (const field of ['name', 'englishName', 'role', 'headline', 'bio', 'github', 'avatar']) {
      checkStringField(profile, file, field, { required: true });
    }
    for (const field of ['email', 'location']) {
      checkStringField(profile, file, field, { required: true });
    }
    checkUrl(file, profile.github, 'github');
    if (!Array.isArray(profile.focus) || profile.focus.length === 0) {
      addIssue('error', file, 'focus 不能为空。');
    }
    if (!Array.isArray(profile.skills)) {
      addIssue('error', file, 'skills 必须是数组。');
    }
    if (!Array.isArray(profile.education) || profile.education.length === 0) {
      addIssue('error', file, 'education 不能为空。');
    }
    if (typeof profile.avatar === 'string') {
      await checkAsset(file, profile.avatar);
    }
  }

  const projectList = Array.isArray(projects) ? projects : [];
  const projectSlugs = new Map();
  const projectFile = relative(path.join(DATA_DIR, 'projects.json'));

  if (!Array.isArray(projects)) {
    addIssue('error', projectFile, 'projects.json 必须是数组。');
  }

  for (const project of projectList) {
    if (!project || typeof project !== 'object') continue;
    const label = `项目 ${project.slug ?? '(无 slug)'}`;
    if (typeof project.slug !== 'string' || !SLUG_PATTERN.test(project.slug)) {
      addIssue('error', projectFile, `${label} 的 slug 无效。`);
    } else if (projectSlugs.has(project.slug)) {
      addIssue('error', projectFile, `${label} 与其他项目 slug 冲突。`);
    } else {
      projectSlugs.set(project.slug, project);
    }
    for (const field of ['title', 'summary', 'period', 'status', 'role']) {
      checkStringField(project, projectFile, field, {
        required: true,
        label: `${label}.${field}`,
      });
    }
    if (!Array.isArray(project.stack) || project.stack.length === 0) {
      addIssue('error', projectFile, `${label} 缺少技术栈。`);
    }
    if (typeof project.featured !== 'boolean') {
      addIssue('error', projectFile, `${label} 的 featured 必须是布尔值。`);
    }
    if (typeof project.order !== 'number' || !Number.isFinite(project.order)) {
      addIssue('error', projectFile, `${label} 的 order 必须是数字。`);
    }
    if (project.repo) {
      checkUrl(projectFile, project.repo, `${label} 的仓库地址`);
    } else {
      addIssue('warning', projectFile, `${label} 尚未填写仓库地址。`);
    }
    if (project.website) {
      checkUrl(projectFile, project.website, `${label} 的项目网站地址`);
    }
  }

  const projectContentFiles = await listMarkdown(PROJECT_CONTENT_DIR);
  const projectContents = new Map();
  for (const file of projectContentFiles) {
    const slug = path.basename(file).replace(/\.(md|mdx)$/i, '');
    if (projectContents.has(slug)) {
      addIssue('error', relative(file), `专题内容 slug 与其他文件冲突：${slug}`);
    }
    projectContents.set(slug, file);
    if (!projectSlugs.has(slug)) {
      addIssue('error', relative(file), '专题内容缺少对应的项目数据。');
    }
  }
  for (const slug of projectSlugs.keys()) {
    if (!projectContents.has(slug)) {
      addIssue('warning', projectFile, `项目 ${slug} 还没有专题内容。`);
    }
  }

  const experienceList = Array.isArray(experiences) ? experiences : [];
  const experienceFile = relative(path.join(DATA_DIR, 'experience.json'));
  if (!Array.isArray(experiences)) {
    addIssue('error', experienceFile, 'experience.json 必须是数组。');
  }
  for (const entry of experienceList) {
    if (!entry || typeof entry !== 'object') continue;
    for (const field of ['type', 'title', 'summary']) {
      checkStringField(entry, experienceFile, field, {
        required: true,
        label: `经历 ${entry.title ?? ''}.${field}`,
      });
    }
    for (const field of ['role', 'period']) {
      checkStringField(entry, experienceFile, field, {
        required: true,
        label: `经历 ${entry.title ?? ''}.${field}`,
      });
    }
  }

  const awardList = Array.isArray(awards) ? awards : [];
  const awardFile = relative(path.join(DATA_DIR, 'awards.json'));
  if (Array.isArray(awards)) {
    for (const award of awardList) {
      if (!award || typeof award !== 'object') continue;
      checkStringField(award, awardFile, 'title', {
        required: true,
        label: '奖项标题',
      });
    }
  } else {
    addIssue('error', awardFile, 'awards.json 必须是数组。');
  }

  const blogFiles = await listMarkdown(BLOG_DIR);
  const blogSlugs = new Map();
  const publishedSlugs = new Set();
  const blogDocs = [];

  for (const file of blogFiles) {
    const raw = await fs.readFile(file, 'utf8');
    let parsed;
    try {
      parsed = matter(raw);
    } catch (error) {
      addIssue('error', relative(file), `Frontmatter 无法解析：${error.message}`);
      continue;
    }

    const slug = path.basename(file).replace(/\.(md|mdx)$/i, '');
    if (blogSlugs.has(slug)) {
      addIssue('error', relative(file), `文章 slug 与其他文件冲突：${slug}`);
    } else {
      blogSlugs.set(slug, file);
    }

    const data = parsed.data;
    for (const field of ['title', 'description', 'category']) {
      if (typeof data[field] !== 'string' || data[field].trim() === '') {
        addIssue('error', relative(file), `缺少必填 Frontmatter 字段 ${field}。`);
      }
    }
    if (!data.pubDate || Number.isNaN(new Date(data.pubDate).getTime())) {
      addIssue('error', relative(file), 'pubDate 无效。');
    }
    if (data.updatedDate && Number.isNaN(new Date(data.updatedDate).getTime())) {
      addIssue('error', relative(file), 'updatedDate 无效。');
    }
    if (!Array.isArray(data.tags)) {
      addIssue('error', relative(file), 'tags 必须是数组。');
    }
    if (typeof data.draft !== 'boolean') {
      addIssue('error', relative(file), 'draft 必须是布尔值。');
    }

    if (data.draft === false) {
      publishedSlugs.add(slug);
    } else if (data.draft === true) {
      addIssue('info', relative(file), '草稿文章不会出现在公开列表中。');
    }

    const placeholders = placeholderCount(raw);
    if (placeholders > 0) {
      addIssue('warning', relative(file), `文章包含 ${placeholders} 处待补充/待填写占位内容。`);
    }

    blogDocs.push({ file, slug, content: parsed.content, data });
  }

  const routes = new Set([
    '/',
    '/resume/',
    '/projects/',
    '/blog/',
    '/experience/',
    '/rss.xml',
    '/404/',
  ]);

  for (const slug of projectContents.keys()) {
    if (projectSlugs.has(slug)) routes.add(`/projects/${slug}/`);
  }
  for (const slug of publishedSlugs) {
    routes.add(`/blog/${slug}/`);
  }

  for (const file of projectContentFiles) {
    const content = await fs.readFile(file, 'utf8');
    await checkMarkdownLinks(file, content, routes);
    const placeholders = placeholderCount(content);
    if (placeholders > 0) {
      addIssue('warning', relative(file), `专题包含 ${placeholders} 处待补充占位内容。`);
    }
  }

  for (const doc of blogDocs) {
    await checkMarkdownLinks(doc.file, doc.content, routes);
  }

  const errors = issues.filter((issue) => issue.severity === 'error');
  const warnings = issues.filter((issue) => issue.severity === 'warning');
  const info = issues.filter((issue) => issue.severity === 'info');
  const result = {
    ok: errors.length === 0,
    counts: { errors: errors.length, warnings: warnings.length, info: info.length },
    issues,
  };

  if (process.argv.includes('--json')) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    const labels = { error: 'ERROR', warning: 'WARN', info: 'INFO' };
    for (const issue of issues) {
      console.log(`${labels[issue.severity]} ${issue.file}: ${issue.message}`);
    }
    console.log(
      `\n${errors.length} 个错误，${warnings.length} 个警告，${info.length} 条提示。`,
    );
  }

  if (errors.length > 0) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
