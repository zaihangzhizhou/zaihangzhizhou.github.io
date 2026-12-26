import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { HttpError } from './errors';
import { ROOT } from './store';
import type { GitRemote, GitStatusEntry } from './types';

interface GitCommandResult {
  stdout: string;
  stderr: string;
  code: number;
  failed: boolean;
}

function runGit(args: string[]): Promise<GitCommandResult> {
  return new Promise((resolve) => {
    execFile(
      'git',
      args,
      {
        cwd: ROOT,
        maxBuffer: 10 * 1024 * 1024,
        env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
      },
      (error, stdout, stderr) => {
        const code =
          error && typeof error.code === 'number'
            ? error.code
            : error
              ? 1
              : 0;

        resolve({
          stdout: stdout.toString(),
          stderr: stderr.toString(),
          code,
          failed: Boolean(error),
        });
      },
    );
  });
}

async function runGitOrThrow(args: string[], fallbackMessage: string): Promise<string> {
  const result = await runGit(args);

  if (result.failed) {
    throw new HttpError(500, result.stderr.trim() || fallbackMessage);
  }

  return result.stdout.trim();
}

export async function getBranch(): Promise<string | null> {
  const current = await runGit(['rev-parse', '--abbrev-ref', 'HEAD']);
  if (!current.failed) {
    return current.stdout.trim();
  }

  const symbolic = await runGit(['symbolic-ref', '--short', 'HEAD']);
  return symbolic.failed ? null : symbolic.stdout.trim();
}

export async function getUpstream(): Promise<string | null> {
  const result = await runGit([
    'rev-parse',
    '--abbrev-ref',
    '--symbolic-full-name',
    '@{upstream}',
  ]);

  return result.failed ? null : result.stdout.trim();
}

export async function getRemotes(): Promise<GitRemote[]> {
  const result = await runGitOrThrow(['remote', '-v'], '读取 Git 远程仓库失败。');
  const remotes = new Map<string, GitRemote>();

  for (const line of result.split('\n')) {
    const parts = line.trim().split(/\s+/);
    if (parts.length < 3 || parts[2] !== '(fetch)') continue;

    const [name, url] = parts;
    if (name && url) {
      remotes.set(name, { name, url });
    }
  }

  return [...remotes.values()];
}

function describeStatus(code: string): string {
  if (code === '??') return '未跟踪';
  if (code === '!!') return '已忽略';
  if (code.includes('U')) return '冲突';

  const labels = new Set<string>();
  const first = code[0];
  const second = code[1];

  if (first === 'A') labels.add('已暂存新增');
  if (first === 'M') labels.add('已暂存修改');
  if (first === 'D') labels.add('已暂存删除');
  if (first === 'R') labels.add('已暂存重命名');
  if (first === 'C') labels.add('已暂存复制');

  if (second === 'M') labels.add('已修改');
  if (second === 'D') labels.add('已删除');
  if (second === 'A') labels.add('已添加');

  return labels.size > 0 ? [...labels].join('，') : code.trim() || '有变更';
}

export async function getGitStatus(): Promise<{
  branch: string | null;
  upstream: string | null;
  remotes: GitRemote[];
  entries: GitStatusEntry[];
  clean: boolean;
}> {
  const [branch, upstream, remotes, status] = await Promise.all([
    getBranch(),
    getUpstream(),
    getRemotes(),
    runGitOrThrow(['-c', 'core.quotePath=false', 'status', '--porcelain=v1'], '读取 Git 状态失败。'),
  ]);

  const entries = status
    .split('\n')
    .filter((line) => line.trim())
    .map((line) => {
      const code = line.slice(0, 2);
      let filePath = line.slice(3);
      let from: string | undefined;

      const renameSeparator = filePath.indexOf(' -> ');
      if (renameSeparator !== -1) {
        from = filePath.slice(0, renameSeparator);
        filePath = filePath.slice(renameSeparator + 4);
      }

      return {
        code,
        path: filePath,
        from,
        status: describeStatus(code),
      };
    });

  return {
    branch,
    upstream,
    remotes,
    entries,
    clean: entries.length === 0,
  };
}

function resolveRepositoryFile(file: string): string {
  if (!file || path.isAbsolute(file)) {
    throw new HttpError(400, '文件路径必须是仓库内的相对路径。');
  }

  const target = path.resolve(ROOT, file);
  if (!target.startsWith(`${ROOT}${path.sep}`) || target.startsWith(`${ROOT}${path.sep}.git${path.sep}`)) {
    throw new HttpError(400, '文件路径超出仓库范围。');
  }

  return target;
}

export async function getGitDiff(file: string): Promise<{
  file: string;
  status: string | null;
  diff: string;
  untrackedContent?: string;
}> {
  resolveRepositoryFile(file);
  const status = await getGitStatus();
  const entry = status.entries.find((item) => item.path === file);
  const untracked = entry?.code === '??';

  if (untracked) {
    const content = await fs.readFile(resolveRepositoryFile(file), 'utf8').catch(() => '');
    return {
      file,
      status: entry.status,
      diff: '',
      untrackedContent: content.slice(0, 200_000),
    };
  }

  const unstaged = await runGit(['diff', '--', file]);
  const staged = await runGit(['diff', '--cached', '--', file]);

  if (unstaged.failed && staged.failed) {
    throw new HttpError(
      500,
      unstaged.stderr.trim() || staged.stderr.trim() || '读取文件差异失败。',
    );
  }

  return {
    file,
    status: entry?.status ?? null,
    diff: [staged.stdout, unstaged.stdout].filter(Boolean).join('\n'),
  };
}

const sensitiveFilePatterns = [
  /(^|\/)\.env$/i,
  /(^|\/)\.env\.(?!example$).+$/i,
  /(^|\/)id_(rsa|dsa|ecdsa|ed25519)(\.pub)?$/i,
  /\.(pem|key|p12|pfx)$/i,
  /(^|\/)credentials(\..+)?$/i,
];

export function findSensitiveFiles(entries: GitStatusEntry[]): string[] {
  return entries
    .map((entry) => entry.path)
    .filter((file) => sensitiveFilePatterns.some((pattern) => pattern.test(file)));
}

export function validateCommitMessage(message: string): void {
  if (!/^[a-z]+(?:\([a-z0-9._/-]+\))?: .{1,120}$/.test(message)) {
    throw new HttpError(
      400,
      '提交说明需符合 type(scope): summary 格式，例如 docs(site): update project introduction。',
    );
  }
}

export async function commitChanges(message: string): Promise<{ output: string }> {
  validateCommitMessage(message);
  const status = await getGitStatus();

  if (status.clean) {
    throw new HttpError(400, '当前没有可提交的变更。');
  }

  const sensitive = findSensitiveFiles(status.entries);
  if (sensitive.length > 0) {
    throw new HttpError(409, `检测到敏感文件，已拒绝提交：${sensitive.join('、')}`);
  }

  const add = await runGit(['add', '-A', '--', '.']);
  if (add.failed) {
    throw new HttpError(500, add.stderr.trim() || '暂存变更失败。');
  }

  const commit = await runGit(['commit', '-m', message]);
  if (commit.failed) {
    throw new HttpError(500, commit.stderr.trim() || commit.stdout.trim() || '提交失败。');
  }

  return { output: commit.stdout.trim() };
}

export async function pushChanges(): Promise<{ output: string }> {
  const status = await getGitStatus();

  if (status.remotes.length === 0) {
    throw new HttpError(400, '未配置 Git 远程仓库。请先执行 git remote add origin <url>。');
  }

  if (!status.branch || status.branch === 'HEAD') {
    throw new HttpError(400, '当前不在可推送的分支上。');
  }

  const origin = status.remotes.find((remote) => remote.name === 'origin');
  const push = status.upstream
    ? await runGit(['push'])
    : origin
      ? await runGit(['push', '--set-upstream', 'origin', status.branch])
      : await runGit(['push']);

  if (push.failed) {
    throw new HttpError(500, push.stderr.trim() || push.stdout.trim() || '推送失败。');
  }

  return { output: [push.stdout, push.stderr].filter(Boolean).join('\n').trim() };
}
