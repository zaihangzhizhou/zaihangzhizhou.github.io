import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import matter from 'gray-matter';
import type { BlogDocument, JsonObject } from './types';

export const ROOT = process.env.PERSONAL_SITE_ROOT
  ? path.resolve(process.env.PERSONAL_SITE_ROOT)
  : path.resolve(fileURLToPath(new URL('../../../', import.meta.url)));

export const WEBSITE_DIR = path.join(ROOT, 'website');
export const DATA_DIR = path.join(WEBSITE_DIR, 'src', 'data');
export const BLOG_DIR = path.join(WEBSITE_DIR, 'src', 'content', 'blog');
export const PROJECT_CONTENT_DIR = path.join(WEBSITE_DIR, 'src', 'content', 'projects');
export const UPLOADS_DIR = path.join(WEBSITE_DIR, 'public', 'uploads');

export const PROFILE_FILE = path.join(DATA_DIR, 'profile.json');
export const PROJECTS_FILE = path.join(DATA_DIR, 'projects.json');
export const EXPERIENCE_FILE = path.join(DATA_DIR, 'experience.json');
export const AWARDS_FILE = path.join(DATA_DIR, 'awards.json');

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function resolveInside(base: string, relative: string): string {
  const target = path.resolve(base, relative);
  if (target !== base && !target.startsWith(`${base}${path.sep}`)) {
    throw new Error(`路径超出允许范围：${relative}`);
  }
  return target;
}

export async function ensureDir(directory: string): Promise<void> {
  await fs.mkdir(directory, { recursive: true });
}

export async function fileExists(file: string): Promise<boolean> {
  try {
    await fs.access(file);
    return true;
  } catch {
    return false;
  }
}

export async function writeFileAtomic(file: string, content: string): Promise<void> {
  await ensureDir(path.dirname(file));
  const temporary = `${file}.${process.pid}.${crypto.randomUUID()}.tmp`;
  await fs.writeFile(temporary, content, 'utf8');
  try {
    await fs.rename(temporary, file);
  } catch (error) {
    await fs.rm(temporary, { force: true });
    throw error;
  }
}

export async function readJson<T>(file: string): Promise<T> {
  const content = await fs.readFile(file, 'utf8');
  return JSON.parse(content) as T;
}

export async function writeJson(file: string, value: unknown): Promise<void> {
  await writeFileAtomic(file, `${JSON.stringify(value, null, 2)}\n`);
}

export async function listContentFiles(directory: string): Promise<string[]> {
  const entries = await fs.readdir(directory, { withFileTypes: true });

  return entries
    .filter((entry) => entry.isFile() && /\.(md|mdx)$/i.test(entry.name))
    .map((entry) => path.join(directory, entry.name))
    .sort();
}

export function slugFromFilename(file: string): string {
  return path.basename(file).replace(/\.(md|mdx)$/i, '');
}

export async function findBlogFile(slug: string): Promise<string | null> {
  if (!SLUG_PATTERN.test(slug)) {
    return null;
  }

  for (const extension of ['.mdx', '.md']) {
    const file = path.join(BLOG_DIR, `${slug}${extension}`);
    if (await fileExists(file)) {
      return file;
    }
  }

  return null;
}

export async function findProjectContentFile(slug: string): Promise<string | null> {
  if (!SLUG_PATTERN.test(slug)) {
    return null;
  }

  for (const extension of ['.mdx', '.md']) {
    const file = path.join(PROJECT_CONTENT_DIR, `${slug}${extension}`);
    if (await fileExists(file)) {
      return file;
    }
  }

  return null;
}

export async function readMarkdownDocument(file: string): Promise<BlogDocument> {
  const raw = await fs.readFile(file, 'utf8');
  const parsed = matter(raw);
  const slug = slugFromFilename(file);

  return {
    slug,
    frontmatter: parsed.data as JsonObject,
    content: parsed.content.trimStart(),
    file,
  };
}

export function normalizeDateOnly(value: unknown): string | undefined {
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }

  if (typeof value === 'string' && value.trim()) {
    return value.trim().slice(0, 10);
  }

  return undefined;
}

export function normalizeFrontmatter(data: JsonObject): JsonObject {
  const normalized: JsonObject = { ...data };

  for (const key of ['pubDate', 'updatedDate']) {
    if (key in normalized) {
      const date = normalizeDateOnly(normalized[key]);
      if (date) {
        normalized[key] = date;
      } else {
        delete normalized[key];
      }
    }
  }

  return normalized;
}

export async function writeMarkdownDocument(
  file: string,
  content: string,
  frontmatter: JsonObject,
): Promise<void> {
  const document = matter.stringify(content.trimStart(), normalizeFrontmatter(frontmatter));
  await writeFileAtomic(file, document);
}
