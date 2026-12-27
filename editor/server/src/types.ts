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
  website?: string;
  featured: boolean;
  order: number;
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

export type JsonObject = Record<string, unknown>;

export interface BlogDocument {
  slug: string;
  frontmatter: JsonObject;
  content: string;
  file: string;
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
