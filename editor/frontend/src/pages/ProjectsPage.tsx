import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import type { Project } from '../types';

function payload(project: Project) {
  return {
    slug: project.slug,
    title: project.title,
    summary: project.summary,
    stack: project.stack,
    period: project.period,
    status: project.status,
    role: project.role,
    repo: project.repo,
    website: project.website,
    featured: project.featured,
    order: project.order,
  };
}

export default function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () =>
    api<Project[]>('/api/projects')
      .then(setProjects)
      .catch((error: Error) => setError(error.message));

  useEffect(() => {
    void load();
  }, []);

  const move = async (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= projects.length) return;

    const next = [...projects];
    [next[index], next[target]] = [next[target], next[index]];
    const changed = next.map((project, currentIndex) => ({ ...project, order: currentIndex + 1 }));

    setBusy(true);
    setError('');
    try {
      await Promise.all(
        changed.map((project) =>
          api(`/api/projects/${project.slug}`, {
            method: 'PUT',
            body: JSON.stringify(payload(project)),
          }),
        ),
      );
      setProjects(changed);
    } catch (error) {
      setError(error instanceof Error ? error.message : '调整顺序失败。');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (project: Project) => {
    if (!window.confirm(`确认删除项目“${project.title}”？`)) return;

    setBusy(true);
    setError('');
    try {
      await api(`/api/projects/${project.slug}`, { method: 'DELETE' });
      setProjects(projects.filter((item) => item.slug !== project.slug));
    } catch (error) {
      setError(error instanceof Error ? error.message : '删除失败。');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="page-heading page-heading-row">
        <div>
          <div className="page-kicker">Projects</div>
          <h1>项目</h1>
          <p>管理项目列表、项目专题内容和首页精选状态。</p>
        </div>
        <Link className="button button-primary" to="/projects/new">
          新建项目
        </Link>
      </div>

      {error && <div className="error-banner">{error}</div>}

      <div className="list-table">
        <div className="list-row list-row-head">
          <span>项目</span>
          <span>状态</span>
          <span>专题</span>
          <span>排序</span>
          <span />
        </div>
        {projects.map((project, index) => (
          <div className="list-row" key={project.slug}>
            <div>
              <strong>{project.title}</strong>
              <span className="muted">{project.slug}</span>
              {project.featured && <span className="badge">首页精选</span>}
            </div>
            <span>{project.status}</span>
            <span>{project.hasContent ? '已有专题' : '待补充'}</span>
            <div className="order-controls">
              <button
                type="button"
                className="button button-small"
                onClick={() => move(index, -1)}
                disabled={busy || index === 0}
                aria-label="上移"
              >
                ↑
              </button>
              <button
                type="button"
                className="button button-small"
                onClick={() => move(index, 1)}
                disabled={busy || index === projects.length - 1}
                aria-label="下移"
              >
                ↓
              </button>
            </div>
            <div className="row-actions">
              <Link className="button button-secondary button-small" to={`/projects/${project.slug}`}>
                编辑
              </Link>
              <button
                className="button button-danger button-small"
                type="button"
                onClick={() => remove(project)}
                disabled={busy}
              >
                删除
              </button>
            </div>
          </div>
        ))}
        {projects.length === 0 && <p className="muted">还没有项目。</p>}
      </div>
    </div>
  );
}
