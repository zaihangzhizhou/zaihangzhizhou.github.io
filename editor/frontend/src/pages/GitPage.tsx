import { useEffect, useState } from 'react';
import { api } from '../api';
import type { GitDiffResult, GitStatus } from '../types';

function DiffContent({ result }: { result: GitDiffResult }) {
  if (result.untrackedContent !== undefined) {
    return (
      <>
        <div className="diff-label">未跟踪文件内容</div>
        <pre className="diff-view">{result.untrackedContent}</pre>
      </>
    );
  }

  return (
    <>
      <div className="diff-label">{result.status ?? '文件差异'}</div>
      <div className="diff-view">
        {result.diff
          ? result.diff.split('\n').map((line, index) => (
              <div
                key={index}
                className={
                  line.startsWith('+') && !line.startsWith('+++')
                    ? 'diff-line diff-add'
                    : line.startsWith('-') && !line.startsWith('---')
                      ? 'diff-line diff-del'
                      : line.startsWith('@@')
                        ? 'diff-line diff-hunk'
                        : 'diff-line'
                }
              >
                {line || ' '}
              </div>
            ))
          : '没有文本差异。'}
      </div>
    </>
  );
}

export default function GitPage() {
  const [status, setStatus] = useState<GitStatus | null>(null);
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [diff, setDiff] = useState<GitDiffResult | null>(null);
  const [commitMessage, setCommitMessage] = useState('');
  const [confirmCommit, setConfirmCommit] = useState(false);
  const [confirmPush, setConfirmPush] = useState(false);
  const [operationMessage, setOperationMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const loadStatus = async () => {
    try {
      setStatus(await api<GitStatus>('/api/git/status'));
    } catch (error) {
      setError(error instanceof Error ? error.message : '读取 Git 状态失败。');
    }
  };

  useEffect(() => {
    void loadStatus();
  }, []);

  const showDiff = async (file: string) => {
    setSelectedFile(file);
    setDiff(null);
    setError('');
    try {
      setDiff(await api<GitDiffResult>(`/api/git/diff?file=${encodeURIComponent(file)}`));
    } catch (error) {
      setError(error instanceof Error ? error.message : '读取文件差异失败。');
    }
  };

  const commit = async () => {
    if (!commitMessage.trim()) {
      setError('请输入提交说明。');
      return;
    }
    if (!confirmCommit) {
      setError('请先确认变更文件。');
      return;
    }

    setBusy(true);
    setError('');
    setOperationMessage('');
    try {
      const result = await api<{ output: string }>('/api/git/commit', {
        method: 'POST',
        body: JSON.stringify({ message: commitMessage.trim(), confirm: true }),
      });
      setOperationMessage(result.output || '提交完成。');
      setCommitMessage('');
      setConfirmCommit(false);
      setSelectedFile(null);
      setDiff(null);
      await loadStatus();
    } catch (error) {
      setError(error instanceof Error ? error.message : '提交失败。');
    } finally {
      setBusy(false);
    }
  };

  const push = async () => {
    if (!confirmPush) {
      setError('请先确认将提交推送到远程仓库。');
      return;
    }

    setBusy(true);
    setError('');
    setOperationMessage('');
    try {
      const result = await api<{ output: string }>('/api/git/push', {
        method: 'POST',
        body: JSON.stringify({ confirm: true }),
      });
      setOperationMessage(result.output || '推送完成。');
      setConfirmPush(false);
      await loadStatus();
    } catch (error) {
      setError(error instanceof Error ? error.message : '推送失败。');
    } finally {
      setBusy(false);
    }
  };

  if (!status && !error) return <p className="muted">正在读取 Git 状态…</p>;

  return (
    <div>
      <div className="page-heading">
        <div className="page-kicker">Git</div>
        <h1>Git 发布</h1>
        <p>查看工作区变更、文件差异，提交后可以推送到远程仓库。提交和推送不会自动执行。</p>
      </div>

      {error && <div className="error-banner">{error}</div>}
      {operationMessage && <div className="success-banner">{operationMessage}</div>}

      {status && (
        <>
          <section className="panel">
            <h2>工作区</h2>
            <dl className="detail-list">
              <div>
                <dt>当前分支</dt>
                <dd>{status.branch ?? '未知'}</dd>
              </div>
              <div>
                <dt>上游分支</dt>
                <dd>{status.upstream ?? '未设置'}</dd>
              </div>
              <div>
                <dt>远程仓库</dt>
                <dd>
                  {status.remotes.length === 0
                    ? '未配置。可执行 git remote add origin <url>。'
                    : status.remotes.map((remote) => `${remote.name} · ${remote.url}`).join('；')}
                </dd>
              </div>
            </dl>
          </section>

          <section className="git-layout">
            <div className="panel">
              <h2>变更文件</h2>
              {status.clean ? (
                <p className="muted">工作区没有未提交的变更。</p>
              ) : (
                <div className="change-list">
                  {status.entries.map((entry) => (
                    <button
                      key={entry.path}
                      type="button"
                      className={selectedFile === entry.path ? 'change-item active' : 'change-item'}
                      onClick={() => showDiff(entry.path)}
                    >
                      <code>{entry.code}</code>
                      <span>{entry.path}</span>
                      <small>{entry.status}</small>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="panel">
              <h2>文件差异</h2>
              {selectedFile ? (
                diff ? (
                  <DiffContent result={diff} />
                ) : (
                  <p className="muted">正在读取差异…</p>
                )
              ) : (
                <p className="muted">从左侧选择文件查看差异。</p>
              )}
            </div>
          </section>

          <section className="panel">
            <h2>提交</h2>
            <label className="field field-full">
              <span>提交说明</span>
              <textarea
                rows={2}
                placeholder="docs(site): update project introduction"
                value={commitMessage}
                onChange={(event) => setCommitMessage(event.target.value)}
              />
            </label>
            <label className="checkbox-field">
              <input
                type="checkbox"
                checked={confirmCommit}
                onChange={(event) => setConfirmCommit(event.target.checked)}
              />
              <span>我已确认上方变更文件，准备创建本地提交</span>
            </label>
            <div className="form-actions">
              <button
                className="button button-primary"
                type="button"
                onClick={commit}
                disabled={busy || !confirmCommit || status.clean}
              >
                {busy ? '处理中…' : '创建本地提交'}
              </button>
            </div>
          </section>

          <section className="panel">
            <h2>推送</h2>
            <p className="muted">
              只推送到已配置的远程仓库，不会执行强制推送。没有 upstream 时使用 origin。
            </p>
            <label className="checkbox-field">
              <input
                type="checkbox"
                checked={confirmPush}
                onChange={(event) => setConfirmPush(event.target.checked)}
              />
              <span>我确认将本地提交推送到远程仓库</span>
            </label>
            <div className="form-actions">
              <button
                className="button button-primary"
                type="button"
                onClick={push}
                disabled={busy || !confirmPush || status.remotes.length === 0}
              >
                {busy ? '处理中…' : '推送当前分支'}
              </button>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
