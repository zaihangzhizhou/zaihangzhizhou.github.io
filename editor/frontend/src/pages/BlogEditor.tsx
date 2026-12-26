import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, splitList } from '../api';
import MarkdownEditor from '../components/MarkdownEditor';
import type { BlogDetail } from '../types';

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export default function BlogEditor() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const isNew = slug === undefined;

  const [postSlug, setPostSlug] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [pubDate, setPubDate] = useState(today());
  const [updatedDate, setUpdatedDate] = useState('');
  const [category, setCategory] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [draft, setDraft] = useState(false);
  const [content, setContent] = useState('');
  const [loaded, setLoaded] = useState(isNew);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isNew) {
      setLoaded(true);
      return;
    }

    let cancelled = false;
    api<BlogDetail>(`/api/blog/${slug}`)
      .then((data) => {
        if (cancelled) return;
        setPostSlug(data.slug);
        setTitle(data.frontmatter.title ?? '');
        setDescription(data.frontmatter.description ?? '');
        setPubDate(String(data.frontmatter.pubDate ?? '').slice(0, 10));
        setUpdatedDate(String(data.frontmatter.updatedDate ?? '').slice(0, 10));
        setCategory(data.frontmatter.category ?? '');
        setTagsText((data.frontmatter.tags ?? []).join(', '));
        setDraft(Boolean(data.frontmatter.draft));
        setContent(data.content);
        setLoaded(true);
      })
      .catch((error: Error) => {
        if (!cancelled) setError(error.message);
      });

    return () => {
      cancelled = true;
    };
  }, [isNew, slug]);

  const save = async () => {
    setSaving(true);
    setMessage('');
    setError('');

    try {
      if (isNew && !postSlug.trim()) throw new Error('文章 slug 不能为空。');

      const payload = {
        slug: postSlug,
        title,
        description,
        pubDate,
        updatedDate: updatedDate || undefined,
        category,
        tags: splitList(tagsText),
        draft,
        content,
      };
      const saved = isNew
        ? await api<BlogDetail>('/api/blog', {
            method: 'POST',
            body: JSON.stringify(payload),
          })
        : await api<BlogDetail>(`/api/blog/${postSlug}`, {
            method: 'PUT',
            body: JSON.stringify(payload),
          });

      setUpdatedDate(String(saved.frontmatter.updatedDate ?? '').slice(0, 10));
      setContent(saved.content);
      setMessage('文章已保存。');

      if (isNew) {
        setLoaded(false);
        navigate(`/blog/${saved.slug}`, { replace: true });
      }
    } catch (error) {
      setError(error instanceof Error ? error.message : '保存失败。');
    } finally {
      setSaving(false);
    }
  };

  if (!loaded && !error) return <p className="muted">正在读取文章…</p>;

  return (
    <div>
      <div className="page-heading page-heading-row">
        <div>
          <div className="page-kicker">Blog</div>
          <h1>{isNew ? '新建文章' : `编辑文章：${title || postSlug}`}</h1>
          <p>文章保存为 Markdown/MDX 文件，草稿不会出现在公开站点、列表和 RSS 中。</p>
        </div>
        {!isNew && !draft && (
          <a
            className="button button-secondary"
            href={`http://localhost:4321/blog/${postSlug}/`}
            target="_blank"
            rel="noreferrer"
          >
            查看文章页 ↗
          </a>
        )}
      </div>

      {message && <div className="success-banner">{message}</div>}
      {error && <div className="error-banner">{error}</div>}

      <section className="panel">
        <h2>文章信息</h2>
        <div className="form-grid">
          <label className="field">
            <span>标题</span>
            <input value={title} onChange={(event) => setTitle(event.target.value)} />
          </label>
          <label className="field">
            <span>slug</span>
            <input
              value={postSlug}
              disabled={!isNew}
              onChange={(event) => setPostSlug(event.target.value)}
            />
          </label>
          <label className="field field-full">
            <span>摘要</span>
            <textarea
              rows={3}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
          </label>
          <label className="field">
            <span>发布日期</span>
            <input type="date" value={pubDate} onChange={(event) => setPubDate(event.target.value)} />
          </label>
          <label className="field">
            <span>更新日期</span>
            <input
              type="date"
              value={updatedDate}
              onChange={(event) => setUpdatedDate(event.target.value)}
            />
          </label>
          <label className="field">
            <span>分类</span>
            <input value={category} onChange={(event) => setCategory(event.target.value)} />
          </label>
          <label className="field">
            <span>标签（逗号分隔）</span>
            <input value={tagsText} onChange={(event) => setTagsText(event.target.value)} />
          </label>
          <label className="checkbox-field">
            <input
              type="checkbox"
              checked={draft}
              onChange={(event) => setDraft(event.target.checked)}
            />
            <span>草稿（不公开）</span>
          </label>
        </div>
      </section>

      <section className="panel">
        <h2>文章内容</h2>
        <MarkdownEditor value={content} onChange={setContent} />
      </section>

      <div className="form-actions">
        <button className="button button-primary" type="button" onClick={save} disabled={saving}>
          {saving ? '保存中…' : draft ? '保存草稿' : '保存并发布'}
        </button>
      </div>
    </div>
  );
}
