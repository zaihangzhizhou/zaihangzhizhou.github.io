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
}

export type ExperienceType = 'project' | 'graduation' | 'activity' | 'practice' | 'competition';

export interface ExperienceEntry {
  type: ExperienceType;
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
}
