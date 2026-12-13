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

export const collections = { diary };
