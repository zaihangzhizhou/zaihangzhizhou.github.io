import { useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface Props {
  value: string;
  onChange: (value: string) => void;
}

export default function MarkdownEditor({ value, onChange }: Props) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const replaceSelection = (nextValue: string, start: number, end: number) => {
    onChange(nextValue);
    requestAnimationFrame(() => {
      const textarea = textareaRef.current;
      if (!textarea) return;
      textarea.focus();
      textarea.setSelectionRange(start, end);
    });
  };

  const wrapSelection = (before: string, after: string, placeholder: string) => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = value.slice(start, end) || placeholder;
    const inserted = `${before}${selected}${after}`;
    const next = `${value.slice(0, start)}${inserted}${value.slice(end)}`;
    replaceSelection(next, start + before.length, start + before.length + selected.length);
  };

  const prefixLine = (prefix: string) => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const lineStart = value.lastIndexOf('\n', start - 1) + 1;
    const next = `${value.slice(0, lineStart)}${prefix}${value.slice(lineStart)}`;
    replaceSelection(next, start + prefix.length, end + prefix.length);
  };

  const insertBlock = (block: string) => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const start = textarea.selectionStart;
    const next = `${value.slice(0, start)}${block}${value.slice(start)}`;
    replaceSelection(next, start + block.length, start + block.length);
  };

  return (
    <div className="markdown-editor">
      <div className="markdown-toolbar" aria-label="Markdown 工具栏">
        <button type="button" onClick={() => prefixLine('## ')}>
          标题
        </button>
        <button type="button" onClick={() => wrapSelection('**', '**', '粗体文本')}>
          粗体
        </button>
        <button type="button" onClick={() => wrapSelection('*', '*', '斜体文本')}>
          斜体
        </button>
        <button type="button" onClick={() => wrapSelection('`', '`', 'code')}>
          行内代码
        </button>
        <button type="button" onClick={() => insertBlock('```bash\n\n```\n')}>
          代码块
        </button>
        <button type="button" onClick={() => insertBlock('[文本](https://example.com)')}>
          链接
        </button>
        <button type="button" onClick={() => insertBlock('![说明](/uploads/文件)')}>
          图片
        </button>
        <button type="button" onClick={() => prefixLine('> ')}>
          引用
        </button>
        <button type="button" onClick={() => prefixLine('- ')}>
          列表
        </button>
      </div>
      <div className="markdown-panes">
        <textarea
          ref={textareaRef}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          spellCheck={false}
          placeholder="在这里编写 Markdown 内容"
        />
        <div className="markdown-preview">
          {value.trim() ? (
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{value}</ReactMarkdown>
          ) : (
            <p className="muted">暂无内容。</p>
          )}
        </div>
      </div>
    </div>
  );
}
