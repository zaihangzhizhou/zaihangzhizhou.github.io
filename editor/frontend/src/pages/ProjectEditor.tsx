import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, splitList } from '../api';
import MarkdownEditor from '../components/MarkdownEditor';
import type { Project } from '../types';

const emptyProject = (order: number): Project => ({
  slug: '',
  title: '',
  summary: '',
  stack: [],
  period: '待补充',
  status: '待补充',
  role: '待补充',
  repo: '',
  website: '',
  featured: false,
  order,
});

export default function ProjectEditor() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const isNew = slug === undefined;
  const [project, setProject] = useState<Project | null>(null);
  const [stackText, setStackText] = useState('');
  const [content, setContent] = useState('');
  const [hasContent, setHasContent] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const projects = await api<Project[]>('/api/projects');
        if (cancelled) return;

        if (isNew) {
          const next = emptyProject(
            projects.reduce((max, item) => Math.max(max, item.order), 0) + 1,
          );
          setProject(next);
          setStackText('');
          setContent('');
          setHasContent(false);
          return;
        }

        const found = projects.find((item) => item.slug === slug);
        if (!found) {
          setError(`项目不存在：${slug}`);
          return;
        }

        setProject(found);
        setStackText(found.stack.join(', '));
        const topic = await api<{ content: string; exists: boolean }>(
          `/api/projects/${found.slug}/content`,
        );
        if (cancelled) return;
        setContent(topic.content);
        setHasContent(topic.exists);
      } catch (error) {
        if (!cancelled) {
          setError(error instanceof Error ? error.message : '加载项目失败。');
        }
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [isNew, slug]);

  if (error && !project) {
    return <div className="error-banner">{error}</div>;
  }

  if (!project) return <p className="muted">正在读取项目…</p>;

  const update = <K extends keyof Project>(key: K, value: Project[K]) => {
    setProject({ ...project, [key]: value });
  };

  const save = async () => {
    setSaving(true);
    setMessage('');
    setError('');

    try {
      if (!project.title.trim()) throw new Error('项目标题不能为空。');
      if (isNew && !project.slug.trim()) throw new Error('项目 slug 不能为空。');

      const payload = {
        ...project,
        stack: splitList(stackText),
      };
      const saved = isNew
        ? await api<Project>('/api/projects', {
            method: 'POST',
            body: JSON.stringify(payload),
          })
        : await api<Project>(`/api/projects/${project.slug}`, {
            method: 'PUT',
            body: JSON.stringify(payload),
          });

      if (content.trim() || (hasContent && !isNew)) {
        await api(`/api/projects/${saved.slug}/content`, {
          method: 'PUT',
          body: JSON.stringify({ content }),
        });
      }

      setMessage('项目已保存。');
      setHasContent(Boolean(content.trim()) || hasContent);

      if (isNew) {
        setProject(null);
        navigate(`/projects/${saved.slug}`, { replace: true });
      } else {
        setProject(saved);
      }
    } catch (error) {
      setError(error instanceof Error ? error.message : '保存失败。');
    } finally {
      setSaving(false);
    }
  };

  const removeTopic = async () => {
    if (!project || !window.confirm('确认删除当前项目的专题内容？')) return;

    setError('');
    try {
      await api(`/api/projects/${project.slug}/content`, { method: 'DELETE' });
      setContent('');
      setHasContent(false);
      setMessage('专题内容已删除，可以重新编辑后保存。');
    } catch (error) {
      setError(error instanceof Error ? error.message : '删除专题内容失败。');
    }
  };

  return (
    <div>
      <div className="page-heading page-heading-row">
        <div>
          <div className="page-kicker">Projects</div>
          <h1>{isNew ? '新建项目' : `编辑项目：${project.title}`}</h1>
          <p>项目列表数据和项目专题内容分别保存在 JSON 与 MDX 文件中。</p>
        </div>
        {!isNew && hasContent && (
          <a
            className="button button-secondary"
            href={`http://localhost:4321/projects/${project.slug}/`}
            target="_blank"
            rel="noreferrer"
          >
            查看专题页 ↗
          </a>
        )}
      </div>

      {message && <div className="success-banner">{message}</div>}
      {error && <div className="error-banner">{error}</div>}

      <section className="panel">
        <h2>基本信息</h2>
        <div className="form-grid">
          <label className="field">
            <span>标题</span>
            <input value={project.title} onChange={(event) => update('title', event.target.value)} />
          </label>
          <label className="field">
            <span>slug</span>
            <input
              value={project.slug}
              disabled={!isNew}
              onChange={(event) => update('slug', event.target.value)}
            />
          </label>
          <label className="field field-full">
            <span>简介</span>
            <textarea
              rows={3}
              value={project.summary}
              onChange={(event) => update('summary', event.target.value)}
            />
          </label>
          <label className="field field-full">
            <span>技术栈（逗号分隔）</span>
            <input value={stackText} onChange={(event) => setStackText(event.target.value)} />
          </label>
          <label className="field">
            <span>项目周期</span>
            <input
              value={project.period}
              onChange={(event) => update('period', event.target.value)}
            />
          </label>
          <label className="field">
            <span>当前状态</span>
            <input
              value={project.status}
              onChange={(event) => update('status', event.target.value)}
            />
          </label>
          <label className="field">
            <span>项目角色</span>
            <input value={project.role} onChange={(event) => update('role', event.target.value)} />
          </label>
          <label className="field">
            <span>仓库地址</span>
            <input value={project.repo} onChange={(event) => update('repo', event.target.value)} />
          </label>
          <label className="field">
            <span>项目网站</span>
            <input
              value={project.website}
              onChange={(event) => update('website', event.target.value)}
            />
          </label>
          <label className="field">
            <span>排序</span>
            <input
              type="number"
              value={project.order}
              onChange={(event) => update('order', Number(event.target.value))}
            />
          </label>
          <label className="checkbox-field">
            <input
              type="checkbox"
              checked={project.featured}
              onChange={(event) => update('featured', event.target.checked)}
            />
            <span>设为首页精选</span>
          </label>
        </div>
      </section>

      <section className="panel">
        <div className="panel-heading-row">
          <h2>项目专题内容</h2>
          {!isNew && hasContent && (
            <button className="button button-danger" type="button" onClick={removeTopic}>
              删除专题内容
            </button>
          )}
        </div>
        <MarkdownEditor value={content} onChange={setContent} />
      </section>

      <div className="form-actions">
        <button className="button button-primary" type="button" onClick={save} disabled={saving}>
          {saving ? '保存中…' : '保存项目'}
        </button>
      </div>
    </div>
  );
}
