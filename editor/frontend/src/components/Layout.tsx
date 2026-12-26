import { NavLink, Outlet } from 'react-router-dom';

const links = [
  { to: '/', label: '仪表盘', end: true },
  { to: '/profile', label: '个人资料' },
  { to: '/projects', label: '项目' },
  { to: '/blog', label: '博客' },
  { to: '/experience', label: '经历与荣誉' },
  { to: '/media', label: '媒体' },
  { to: '/check', label: '内容检查' },
  { to: '/git', label: 'Git 发布' },
];

export default function Layout() {
  return (
    <div className="editor-shell">
      <aside className="editor-sidebar">
        <div className="editor-brand">
          <span className="editor-brand-mark" aria-hidden="true">
            站
          </span>
          <div>
            <strong>内容管理</strong>
            <span>个人技术门户</span>
          </div>
        </div>

        <nav className="editor-nav" aria-label="编辑器导航">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.end}
              className={({ isActive }) => (isActive ? 'active' : undefined)}
            >
              {link.label}
            </NavLink>
          ))}
        </nav>

        <div className="editor-sidebar-footer">
          <span className="local-badge">仅本机使用</span>
          <a href="http://localhost:4321/" target="_blank" rel="noreferrer">
            打开网站预览 ↗
          </a>
        </div>
      </aside>

      <div className="editor-main">
        <header className="editor-topbar">
          <span>本地内容管理工具</span>
          <span>API：127.0.0.1:4318</span>
        </header>
        <main className="editor-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
