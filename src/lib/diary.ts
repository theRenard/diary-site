import { getCollection, type CollectionEntry } from 'astro:content';
import projectsData from '../data/projects.json';

export type Entry = CollectionEntry<'diary'>;
export type Writing = Entry | CollectionEntry<'learn'>;
export type Project = (typeof projectsData)[number];

const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');

/** Builds an internal URL respecting the site base (GitHub Pages). */
export const url = (path = ''): string => `${BASE}/${path.replace(/^\//, '')}`;

export function newestFirst(a: Writing, b: Writing): number {
  return b.data.date.getTime() - a.data.date.getTime()
    || a.collection.localeCompare(b.collection, 'en')
    || a.id.localeCompare(b.id, 'en');
}

export async function getLearnPosts() {
  const posts = await getCollection('learn', (post) => !post.data.draft);
  return posts.sort(newestFirst);
}

/** Published chapters, newest first. The dev server also shows drafts, as a preview. */
export async function getEntries(): Promise<Entry[]> {
  const all = await getCollection('diary', (e) => import.meta.env.DEV || e.data.status === 'published');
  return all.sort(newestFirst);
}

/** Reading order within each project. Keep the listing's ID order for ties. */
export async function getChapters() {
  const chapters = new Map<string, Entry[]>();
  const entries = await getEntries();
  entries.sort((a, b) => a.data.date.getTime() - b.data.date.getTime());
  for (const entry of entries) {
    const repo = entry.data.repo;
    if (!chapters.has(repo)) chapters.set(repo, []);
    chapters.get(repo)!.push(entry);
  }
  return chapters;
}

/** Projects, newest first (by start date). */
export const getProjects = (): Project[] =>
  [...projectsData].sort((a, b) => (b.started ?? '').localeCompare(a.started ?? ''));

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const fmtDate = (d: Date): string => `${String(d.getUTCDate()).padStart(2, '0')} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
export const fmtShort = (d: Date): string => `${String(d.getUTCDate()).padStart(2, '0')} ${MONTHS[d.getUTCMonth()]}`;
export const entryUrl = (e: Writing): string => url(`${e.collection === 'learn' ? 'learn' : 'entries'}/${e.id}/`);

export const allTags = (entries: Writing[]): string[] => [...new Set(entries.flatMap((e) => e.data.tags))].sort();

export async function getWriting(): Promise<Writing[]> {
  const [chapters, lessons] = await Promise.all([getEntries(), getLearnPosts()]);
  return [...chapters, ...lessons].sort(newestFirst);
}

export function groupByYear(entries: Writing[]): [number, Writing[]][] {
  const map = new Map<number, Writing[]>();
  for (const e of entries) {
    const y = e.data.date.getUTCFullYear();
    (map.get(y) ?? map.set(y, []).get(y)!).push(e);
  }
  return [...map.entries()].sort((a, b) => b[0] - a[0]);
}
