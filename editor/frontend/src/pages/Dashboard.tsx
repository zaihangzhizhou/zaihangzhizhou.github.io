import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import type { DashboardData } from '../types';

function formatTime(value: string | undefined): string {
  if (!value) return '暂无';
  return new Date(value).toLocaleString('zh-CN');
}

export default function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api<DashboardData>('/api/dashboard')
      .then(setData)
      .catch((error: Error) => setError(error.message));
  }, []);

  if (error) {
    return (
      <div>
        <div className="page-heading">
          <div className="page-kicker">Dashboard</div>
          <h1>仪表盘</h1>
        </div>
        <div className="error-banner">加载失败：{error}</div>
      </div>
    );
  }

  if (!data) {
    return <p className="muted">正在读取本地内容状态…</p>;
  }

  const git = data.git;

  return (
    <div>
      <div className="page-heading">
        <div className="page-kicker">Dashboard</div>
        <h1>仪表盘</h1>
        <p>查看网站内容、Git 状态和本地预览入口。</p>
      </div>

      <div className="stat-grid">
        <div className="stat-card">
          <span>项目</span>
          <strong>{data.stats.projects}</strong>
        </div>
        <div className="stat-card">
          <span>博客文章</span>
          <strong>{data.stats.blogPosts}</strong>
        </div>
        <div className="stat-card">
          <span>公开文章</span>
          <strong>{data.stats.publishedPosts}</strong>
        </div>
        <div className="stat-card">
          <span>草稿</span>
          <strong>{data.stats.draftPosts}</strong>
        </div>
      </div>

      <div className="dashboard-grid">
        <section className="panel">
          <h2>网站信息</h2>
          <dl className="detail-list">
            <div>
              <dt>姓名</dt>
              <dd>{data.profile.name}</dd>
            </div>
            <div>
              <dt>身份</dt>
              <dd>{data.profile.role}</dd>
            </div>
            <div>
              <dt>本地预览</dt>
              <dd>
                <a href={data.previewUrl} target="_blank" rel="noreferrer">
                  {data.previewUrl}
                </a>
              </dd>
            </div>
            <div>
              <dt>站点地址</dt>
              <dd>
                <a href={data.publicSiteUrl} target="_blank" rel="noreferrer">
                  {data.publicSiteUrl}
                </a>
              </dd>
            </div>
            <div>
              <dt>最近更新</dt>
              <dd>
                {formatTime(data.latestContentUpdate?.modifiedAt)}
                {data.latestContentUpdate && (
                  <span className="muted"> · {data.latestContentUpdate.file}</span>
                )}
              </dd>
            </div>
          </dl>
          <div className="button-row">
            <Link className="button button-primary" to="/profile">
              编辑个人资料
            </Link>
            <Link className="button button-secondary" to="/check">
              运行内容检查
            </Link>
          </div>
        </section>

        <section className="panel">
          <h2>Git 工作区</h2>
          {'error' in git ? (
            <div className="error-banner">{git.error}</div>
          ) : (
            <>
              <dl className="detail-list">
                <div>
                  <dt>分支</dt>
                  <dd>{git.branch ?? '未知'}</dd>
                </div>
                <div>
                  <dt>远程</dt>
                  <dd>
                    {git.remotes.length === 0
                      ? '未配置'
                      : git.remotes.map((remote) => `${remote.name} · ${remote.url}`).join('；')}
                  </dd>
                </div>
                <div>
                  <dt>工作区</dt>
                  <dd>{git.clean ? '干净' : `${git.entries.length} 个文件有变更`}</dd>
                </div>
              </dl>
              <div className="button-row">
                <Link className="button button-secondary" to="/git">
                  打开 Git 发布
                </Link>
              </div>
            </>
          )}
        </section>
      </div>

      <section className="panel quick-links">
        <h2>内容入口</h2>
        <div className="button-row">
          <Link className="button button-secondary" to="/projects">
            项目
          </Link>
          <Link className="button button-secondary" to="/blog">
            博客
          </Link>
          <Link className="button button-secondary" to="/experience">
            经历与荣誉
          </Link>
          <Link className="button button-secondary" to="/media">
            媒体资源
          </Link>
        </div>
      </section>
    </div>
  );
}
