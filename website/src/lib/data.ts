import profileJson from '../data/profile.json';
import projectsJson from '../data/projects.json';
import experienceJson from '../data/experience.json';
import awardsJson from '../data/awards.json';
import type { Award, ExperienceEntry, Profile, Project } from './types';

export const profile = profileJson as unknown as Profile;
export const brandMark = profile.name.trim().charAt(0) || '站';

export const projects = (projectsJson as unknown as Project[])
  .slice()
  .sort((a, b) => a.order - b.order);

export const experiences = experienceJson as unknown as ExperienceEntry[];
export const awards = awardsJson as unknown as Award[];

export const featuredProjects = projects.filter((project) => project.featured);

export const projectExperiences = experiences.filter(
  (experience) => experience.type === 'project' || experience.type === 'graduation',
);

export const education = profile.education;

export function isPlaceholder(value: string | undefined): boolean {
  return !value || /待补充|待填写/.test(value);
}

export function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export function formatDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function formatPeriod(value: string): string {
  return isPlaceholder(value) ? '待补充' : value;
}
