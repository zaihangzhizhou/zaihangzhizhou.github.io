import { useEffect, useState } from 'react';
import { api } from '../api';
import type { ContentCheckResult } from '../types';

const severityLabels = {
  error: '错误',
  warning: '警告',
  info: '提示',
};

export default function CheckPage() {
  const [result, setResult] = useState<ContentCheckResult | null>(null);
  const [error, setError] = useState('');
  const [running, setRunning] = useState(false);

  const run = async () => {
    setRunning(true);
    setError('');
    try {
      setResult(await api<ContentCheckResult>('/api/check'));
    } catch (error) {
      setError(error instanceof Error ? error.message : '内容检查失败。');
    } finally {
      setRunning(false);
    }
  };

  useEffect(() => {
    void run();
  }, []);

  return (
    <div>
      <div className="page-heading page-heading-row">
        <div>
          <div className="page-kicker">Content Check</div>
          <h1>内容检查</h1>
          <p>检查必填字段、slug、图片引用、内部链接、URL 和占位内容。</p>
        </div>
        <button className="button button-primary" type="button" onClick={run} disabled={running}>
          {running ? '检查中…' : '重新检查'}
        </button>
      </div>

      {error && <div className="error-banner">{error}</div>}

      {result && (
        <>
          <div className="stat-grid">
            <div className="stat-card">
              <span>错误</span>
              <strong>{result.counts.errors}</strong>
            </div>
            <div className="stat-card">
              <span>警告</span>
              <strong>{result.counts.warnings}</strong>
            </div>
            <div className="stat-card">
              <span>提示</span>
              <strong>{result.counts.info}</strong>
            </div>
          </div>

          <section className="panel">
            <h2>检查结果</h2>
            {result.issues.length === 0 ? (
              <div className="success-banner">没有发现问题。</div>
            ) : (
              <ul className="issue-list">
                {result.issues.map((issue, index) => (
                  <li className={`issue-item issue-${issue.severity}`} key={index}>
                    <strong>{severityLabels[issue.severity]}</strong>
                    <span className="issue-file">{issue.file}</span>
                    <span>{issue.message}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
