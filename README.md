# 个人技术门户模板

可复用的个人技术门户，包含 Astro 静态站点、React 本地编辑器和 Express API，支持 GitHub Pages 自动部署。

## 特性

- 首页、简历、项目、博客、经历、RSS 和 Sitemap
- 项目专题、Markdown/MDX、草稿过滤、目录、文章导航和相关文章
- 本地编辑：个人资料、项目、文章、经历、媒体、内容检查和 Git 发布
- 只发布 `website/dist`，编辑器仅在本机运行

## 技术栈

Astro 5、TypeScript、MDX、原生 CSS、React、Vite、Node.js、Express、pnpm、GitHub Pages。

## 快速开始

要求 Node.js 22.12+ 和 pnpm 12。

```bash
pnpm install
pnpm dev
```

| 服务 | 地址 |
| --- | --- |
| 网站 | <http://localhost:4321> |
| 编辑器 | <http://localhost:5173> |
| API | <http://127.0.0.1:4318> |

可以单独运行 `pnpm dev:website` 或 `pnpm dev:editor`。

## 常用命令

| 命令 | 说明 |
| --- | --- |
| `pnpm check` | 类型检查和内容检查 |
| `pnpm build` | 构建网站和编辑器前端 |
| `pnpm build:website` | 仅构建网站 |
| `node scripts/check-content.mjs` | 检查内容、链接和资源 |

内容检查中的“待补充”“待填写”为警告；必填字段缺失、slug 冲突、无效链接和缺失资源为错误。

## 目录

```text
.
├── website/                 # Astro 网站
│   ├── public/              # 静态资源和上传目录
│   └── src/
│       ├── content/         # 项目专题和博客
│       ├── data/            # 个人资料、项目、经历、荣誉
│       └── pages/           # 页面路由
├── editor/
│   ├── frontend/            # React 编辑器
│   └── server/              # Express API
├── scripts/                 # 内容检查
└── .github/workflows/       # GitHub Pages 部署
```

## 自定义

克隆后替换以下内容：

- `website/src/data/` 下的 JSON 文件
- `website/src/content/projects/` 下的项目专题
- `website/src/content/blog/` 下的文章
- `website/public/images/avatar-placeholder.svg` 和 `website/public/favicon.svg`

这些内容也可以通过本地编辑器修改。项目列表来自 `website/src/data/projects.json`，专题文件名为 `<slug>.mdx`；项目条目的 `repo` 和 `website` 分别用于仓库和项目网站链接。`draft: true` 的文章不会生成公开路由，也不会出现在列表和 RSS 中。

图片和视频放在 `website/public/uploads/`。

| 环境变量 | 说明 |
| --- | --- |
| `SITE_URL` | 站点 canonical URL、RSS、Sitemap 和 `robots.txt` 使用的地址；未设置时使用 `http://localhost:4321` |
| `WEBSITE_PUBLIC_URL` | 编辑器仪表盘显示的站点地址 |

本地生产构建示例：

```bash
SITE_URL=https://example.com pnpm build:website
```

## 本地编辑器

编辑器通过 `http://localhost:5173` 访问，API 仅监听 `127.0.0.1:4318`。仪表盘、个人资料、项目、博客、经历、媒体、内容检查和 Git 发布页面均已实现。

Git 页面使用固定 Git 命令，提交和推送前需要确认变更文件。提交信息使用 `type(scope): summary` 格式，例如 `docs(site): update project introduction`。

```bash
git remote -v
git remote set-url origin <your-repository-url>
```

## 部署

GitHub Pages 只发布 `website/dist`。

1. 在仓库 `Settings → Pages` 中将 Source 设置为 `GitHub Actions`。
2. 推送到 `main`，或手动触发 `Deploy website to GitHub Pages` 工作流。
3. 工作流通过 `actions/configure-pages` 读取 Pages 地址并注入 `SITE_URL`。

工作流不会自动启用 Pages。模板按用户站点根路径设计，推荐使用 `<your-username>.github.io` 仓库；部署到项目子路径时需要补充 Astro 的 `base` 配置。
