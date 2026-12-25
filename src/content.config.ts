import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { normalizeName } from './lib/post-links.mjs';

// Blank fields ("title:") are treated as missing.
const blank = <T extends z.ZodType>(schema: T) => z.preprocess((v) => v ?? undefined, schema);

// Accepts one value or a list.
const list = (clean: (s: string) => string) =>
  z.preprocess(
    (v) => (v == null ? [] : [v].flat(Infinity)),
    z.array(z.coerce.string().transform(clean)).transform((items) => [...new Set(items.filter(Boolean))]),
  );

const date = z.preprocess((v) => {
  if (typeof v !== 'string') return v;
  const m = v.trim().match(/^(\d{4}-\d\d-\d\d)(?:[ T](\d\d:\d\d)(?::\d\d)?)?$/);
  return m ? new Date(`${m[1]}T${m[2] ?? '00:00'}Z`) : v;
}, z.date({ error: 'write the date as YYYY-MM-DD or YYYY-MM-DD HH:MM' }));

const posts = defineCollection({
  loader: glob({ base: './src/content/posts', pattern: '**/*.md' }),
  // Strict, so a misspelled field name fails the build instead of being ignored.
  schema: z.strictObject({
    date,
    tags: list((s) => s.trim().toLowerCase().replace(/[^\p{L}\p{N}.]+/gu, '-').replace(/^[-.]+|[-.]+$/g, '')),
    title: blank(z.coerce.string().optional()),
    source: blank(z.url({ error: 'source must be a full link starting with https://' }).optional()),
    buildsOn: list((s) => normalizeName(s.replace(/^\[\[|\]\]$/g, ''))),
  }),
});

export const collections = { posts };
