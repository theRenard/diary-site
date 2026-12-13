import { getCollection, type CollectionEntry } from 'astro:content';
import projectsData from '../data/projects.json';

export type Entry = CollectionEntry<'diary'>;
export type Project = (typeof projectsData)[number];

const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');

/** Costruisce un indirizzo interno rispettando la base del sito (GitHub Pages). */
export const url = (path = ''): string => `${BASE}/${path.replace(/^\//, '')}`;

/** Capitoli pubblicati, dal più recente al più vecchio. */
export async function getEntries(): Promise<Entry[]> {
  const all = await getCollection('diary', (e) => e.data.status === 'published');
  return all.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}

export const getProjects = (): Project[] => projectsData;

const MONTHS = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
export const fmtDate = (d: Date): string => `${String(d.getUTCDate()).padStart(2, '0')} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
export const fmtShort = (d: Date): string => `${String(d.getUTCDate()).padStart(2, '0')} ${MONTHS[d.getUTCMonth()]}`;
export const entryUrl = (e: Entry): string => url(`voci/${e.id}/`);

export const allTags = (entries: Entry[]): string[] => [...new Set(entries.flatMap((e) => e.data.tags))].sort();

export function groupByYear(entries: Entry[]): [number, Entry[]][] {
  const map = new Map<number, Entry[]>();
  for (const e of entries) {
    const y = e.data.date.getUTCFullYear();
    (map.get(y) ?? map.set(y, []).get(y)!).push(e);
  }
  return [...map.entries()].sort((a, b) => b[0] - a[0]);
}
