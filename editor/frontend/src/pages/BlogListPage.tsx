import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, formatDate } from '../api';
import type { BlogSummary } from '../types';

export default function BlogListPage() {
  const [posts, setPosts] = useState<BlogSummary[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () =>
    api<BlogSummary[]>('/api/blog')
      .then(setPosts)
      .catch((error: Error) => setError(error.message));

  useEffect(() => {
    void load();
  }, []);

  const remove = async (post: BlogSummary) => {
    if (!window.confirm(`确认删除文章“${post.frontmatter.title}”？`)) return;

    setBusy(true);
    setError('');
    try {
      await api(`/api/blog/${post.slug}`, { method: 'DELETE' });
      setPosts(posts.filter((item) => item.slug !== post.slug));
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
          <div className="page-kicker">Blog</div>
          <h1>博客</h1>
          <p>管理文章、草稿和发布日期。</p>
        </div>
        <Link className="button button-primary" to="/blog/new">
          新建文章
        </Link>
      </div>

      {error && <div className="error-banner">{error}</div>}

      <div className="list-table">
        <div className="list-row list-row-head">
          <span>文章</span>
          <span>分类</span>
          <span>状态</span>
          <span>发布日期</span>
          <span />
        </div>
        {posts.map((post) => (
          <div className="list-row" key={post.slug}>
            <div>
              <strong>{post.frontmatter.title}</strong>
              <span className="muted">{post.slug}</span>
            </div>
            <span>{post.frontmatter.category}</span>
            <span>
              <span className={post.frontmatter.draft ? 'badge badge-draft' : 'badge'}>
                {post.frontmatter.draft ? '草稿' : '公开'}
              </span>
            </span>
            <span>{formatDate(post.frontmatter.pubDate)}</span>
            <div className="row-actions">
              <Link className="button button-secondary button-small" to={`/blog/${post.slug}`}>
                编辑
              </Link>
              <button
                className="button button-danger button-small"
                type="button"
                onClick={() => remove(post)}
                disabled={busy}
              >
                删除
              </button>
            </div>
          </div>
        ))}
        {posts.length === 0 && <p className="muted">还没有文章。</p>}
      </div>
    </div>
  );
}
