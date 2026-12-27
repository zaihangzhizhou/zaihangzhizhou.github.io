export interface EducationEntry {
  school: string;
  major: string;
  period: string;
  description?: string;
}

export interface Profile {
  name: string;
  englishName: string;
  role: string;
  headline: string;
  bio: string;
  github: string;
  email: string;
  location: string;
  avatar: string;
  focus: string[];
  skills: string[];
  interests: string[];
  education: EducationEntry[];
  graduationProject?: string;
}

export interface Project {
  slug: string;
  title: string;
  summary: string;
  stack: string[];
  period: string;
  status: string;
  role: string;
  repo: string;
  website: string;
  featured: boolean;
  order: number;
  hasContent?: boolean;
}

export interface ExperienceEntry {
  type: string;
  title: string;
  organization: string;
  role: string;
  period: string;
  summary: string;
  projectSlug?: string;
}

export interface Award {
  title: string;
  category: string;
  issuer: string;
  date: string;
  description: string;
}

export interface BlogFrontmatter {
  title: string;
  description: string;
  pubDate: string;
  updatedDate?: string;
  category: string;
  tags: string[];
  draft: boolean;
  [key: string]: unknown;
}

export interface BlogSummary {
  slug: string;
  frontmatter: BlogFrontmatter;
}

export interface BlogDetail {
  slug: string;
  frontmatter: BlogFrontmatter;
  content: string;
}

export interface GitStatusEntry {
  code: string;
  path: string;
  from?: string;
  status: string;
}

export interface GitRemote {
  name: string;
  url: string;
}

export interface GitStatus {
  branch: string | null;
  upstream: string | null;
  remotes: GitRemote[];
  entries: GitStatusEntry[];
  clean: boolean;
}

export interface GitError {
  error: string;
}

export interface DashboardData {
  profile: { name: string; role: string };
  stats: {
    projects: number;
    blogPosts: number;
    publishedPosts: number;
    draftPosts: number;
  };
  latestContentUpdate: { file: string; modifiedAt: string } | null;
  git: GitStatus | GitError;
  previewUrl: string;
  publicSiteUrl: string;
}

export interface UploadItem {
  name: string;
  url: string;
  size: number;
  modifiedAt: string;
}

export interface ContentIssue {
  severity: 'error' | 'warning' | 'info';
  file: string;
  message: string;
}

export interface ContentCheckResult {
  ok: boolean;
  counts: { errors: number; warnings: number; info: number };
  issues: ContentIssue[];
  exitCode?: number;
}

export interface GitDiffResult {
  file: string;
  status: string | null;
  diff: string;
  untrackedContent?: string;
}
