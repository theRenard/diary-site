import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

// Chapters are written here by scripts/aggregate.mjs (one per file, in a folder per repo).
const diary = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/diary' }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    summary: z.string().optional(),
    tags: z.array(z.string()).default([]),
    status: z.enum(['draft', 'published']).default('draft'),
    repo: z.string(),
    repoUrl: z.string().optional(),
    period: z
      .object({ from: z.coerce.date().optional(), to: z.coerce.date().optional() })
      .optional(),
    commits: z
      .object({ from: z.string().optional(), to: z.string().optional(), count: z.number().optional() })
      .optional(),
    reconstructed: z.boolean().default(false),
    generated: z.boolean().default(true),
    cover: z.string().optional(),
  }),
});

// Learn: hand-written posts about learning with a coding agent (not generated).
const learn = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/learn' }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    summary: z.string(),
    tags: z.array(z.string()).default([]),
    repo: z.string().optional(),
    repoUrl: z.string().optional(),
    draft: z.boolean().default(false),
  }),
});

export const collections = { diary, learn };
