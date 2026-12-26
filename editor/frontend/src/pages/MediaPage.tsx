import { useEffect, useState } from 'react';
import { api, humanFileSize } from '../api';
import type { UploadItem } from '../types';

function isImage(name: string): boolean {
  return /\.(jpg|jpeg|png|webp|gif)$/i.test(name);
}

function isVideo(name: string): boolean {
  return /\.(mp4|webm)$/i.test(name);
}

export default function MediaPage() {
  const [uploads, setUploads] = useState<UploadItem[]>([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [uploading, setUploading] = useState(false);

  const load = () =>
    api<UploadItem[]>('/api/uploads')
      .then(setUploads)
      .catch((error: Error) => setError(error.message));

  useEffect(() => {
    void load();
  }, []);

  const upload = async (file: File | undefined) => {
    if (!file) return;

    setUploading(true);
    setMessage('');
    setError('');
    const form = new FormData();
    form.append('file', file);

    try {
      const result = await api<UploadItem>('/api/uploads', {
        method: 'POST',
        body: form,
      });
      setUploads([result, ...uploads]);
      setMessage(`已上传：${result.url}`);
    } catch (error) {
      setError(error instanceof Error ? error.message : '上传失败。');
    } finally {
      setUploading(false);
    }
  };

  const copy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setMessage(`已复制：${url}`);
    } catch {
      setError('浏览器不允许复制到剪贴板，请手动复制。');
    }
  };

  const remove = async (item: UploadItem) => {
    if (!window.confirm(`确认删除资源 ${item.name}？`)) return;

    setError('');
    try {
      await api(`/api/uploads/${item.name}`, { method: 'DELETE' });
      setUploads(uploads.filter((upload) => upload.name !== item.name));
    } catch (error) {
      setError(error instanceof Error ? error.message : '删除失败。');
    }
  };

  return (
    <div>
      <div className="page-heading">
        <div className="page-kicker">Media</div>
        <h1>媒体资源</h1>
        <p>上传图片和视频到 website/public/uploads，文章和专题内容可以直接引用。</p>
      </div>

      {message && <div className="success-banner">{message}</div>}
      {error && <div className="error-banner">{error}</div>}

      <section className="panel">
        <h2>上传资源</h2>
        <p className="muted">
          支持 JPG、PNG、WebP、GIF、MP4、WebM，单个文件最大 100 MB。
        </p>
        <input
          type="file"
          accept=".jpg,.jpeg,.png,.webp,.gif,.mp4,.webm"
          disabled={uploading}
          onChange={(event) => {
            void upload(event.target.files?.[0]);
            event.target.value = '';
          }}
        />
      </section>

      <section className="media-grid">
        {uploads.map((item) => (
          <article className="media-card" key={item.name}>
            <div className="media-preview">
              {isImage(item.name) && <img src={item.url} alt={item.name} />}
              {isVideo(item.name) && <video src={item.url} controls preload="metadata" />}
              {!isImage(item.name) && !isVideo(item.name) && <span className="muted">文件</span>}
            </div>
            <div className="media-meta">
              <strong>{item.name}</strong>
              <span>{humanFileSize(item.size)}</span>
            </div>
            <div className="row-actions">
              <button
                className="button button-secondary button-small"
                type="button"
                onClick={() => copy(item.url)}
              >
                复制路径
              </button>
              <button
                className="button button-danger button-small"
                type="button"
                onClick={() => remove(item)}
              >
                删除
              </button>
            </div>
          </article>
        ))}
        {uploads.length === 0 && <p className="muted">还没有上传资源。</p>}
      </section>
    </div>
  );
}
