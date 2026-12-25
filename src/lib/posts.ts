import { getCollection, type CollectionEntry } from 'astro:content';
import { LONG_POST_WORDS } from './post-links.mjs';

export interface Post {
  id: string;
  url: string;
  entry: CollectionEntry<'posts'>;
  title?: string;
  /** The title, or the first few words of an untitled post. */
  label: string;
  text: string;
  isLong: boolean;
  date: Date;
  tags: string[];
  source?: string;
  buildsOn: Post[];
  ledTo: Post[];
  mentionedBy: Post[];
}

interface Computed {
  refs: string[];
  words: number;
  text: string;
}

export const shorten = (text: string, words: number) => {
  const all = text.split(' ');
  return all.length > words ? `${all.slice(0, words).join(' ').replace(/[,;:.]$/, '')}…` : text;
};

const day = (date: Date) => date.toISOString().slice(0, 10);

let cache: Promise<Post[]> | undefined;

/** Every post, newest first, with its connections checked and filled in. */
export function getPosts(): Promise<Post[]> {
  if (import.meta.env.DEV) return load();
  return (cache ??= load());
}

async function load(): Promise<Post[]> {
  const entries = await getCollection('posts');
  const computed = (e: CollectionEntry<'posts'>) => (e.rendered!.metadata!.frontmatter as { computed: Computed }).computed;
  const posts = new Map<string, Post>();

  for (const entry of entries) {
    posts.set(entry.id, {
      id: entry.id,
      url: `/posts/${entry.id}/`,
      entry,
      title: entry.data.title,
      label: '',
      text: '',
      isLong: computed(entry).words > LONG_POST_WORDS,
      date: entry.data.date,
      tags: entry.data.tags,
      source: entry.data.source,
      buildsOn: [],
      ledTo: [],
      mentionedBy: [],
    });
  }

  const problems: string[] = [];
  const find = (post: Post, name: string, where: string) => {
    const target = posts.get(name);
    if (!target) {
      const guess = closest(name, [...posts.keys()]);
      problems.push(
        `${post.entry.filePath}: ${where} points to "${name}", but there is no post with that name.` +
          (guess ? ` Did you mean "${guess}"?` : ''),
      );
    }
    return target;
  };

  for (const post of posts.values()) {
    const { refs, text } = computed(post.entry);
    post.text = text.replace(/\[\[([^\]]+)\]\]/g, (_, name) => posts.get(name)?.title ?? name.replaceAll('-', ' '));
    post.label = post.title ?? (shorten(post.text, 9) || post.id);

    for (const name of refs) {
      const target = find(post, name, `the link [[${name}]]`);
      if (target && target !== post) target.mentionedBy.push(post);
    }
    for (const name of post.entry.data.buildsOn) {
      const target = find(post, name, 'buildsOn');
      if (!target) continue;
      post.buildsOn.push(target);
      target.ledTo.push(post);
      if (day(target.date) > day(post.date)) {
        problems.push(
          `${post.entry.filePath}: dated ${day(post.date)}, but it builds on "${name}", which is dated later (${day(target.date)}).`,
        );
      }
    }
  }

  // A post sorts after everything it builds on, even when both have the same date.
  const order = new Map<Post, { time: number; depth: number }>();
  const rank = (post: Post, path: Post[] = []): { time: number; depth: number } => {
    const known = order.get(post);
    if (known) return known;
    if (path.includes(post)) {
      const loop = [...path.slice(path.indexOf(post)), post].map((p) => p.id).join(' → ');
      problems.push(`${post.entry.filePath}: buildsOn goes round in a circle: ${loop}.`);
      return { time: 0, depth: 0 };
    }
    const parents = post.buildsOn.map((p) => rank(p, [...path, post]));
    const result = {
      time: Math.max(post.date.getTime(), ...parents.map((p) => p.time)),
      depth: Math.max(0, ...parents.map((p) => p.depth + 1)),
    };
    order.set(post, result);
    return result;
  };
  for (const post of posts.values()) rank(post);

  if (problems.length) {
    const error = new Error(`Fix ${problems.length === 1 ? 'this post link' : 'these post links'}:\n\n  ${problems.join('\n  ')}\n`);
    error.stack = ''; // The message is what matters; a stack trace would bury it.
    throw error;
  }

  const oldestFirst = (a: Post, b: Post) => {
    const [x, y] = [order.get(a)!, order.get(b)!];
    return x.time - y.time || x.depth - y.depth || a.id.localeCompare(b.id);
  };
  for (const post of posts.values()) {
    post.buildsOn.sort(oldestFirst);
    post.ledTo.sort(oldestFirst);
    post.mentionedBy.sort(oldestFirst);
  }
  return [...posts.values()].sort((a, b) => oldestFirst(b, a));
}

/** Everything this post grew from, the post itself, and everything that grew from it, first to latest. */
export function chainOf(post: Post, newestFirst: Post[]): Post[] {
  const line = new Set<Post>([post]);
  const follow = (from: Post, key: 'buildsOn' | 'ledTo') => {
    for (const next of from[key]) {
      if (line.has(next)) continue;
      line.add(next);
      follow(next, key);
    }
  };
  follow(post, 'buildsOn');
  follow(post, 'ledTo');
  return newestFirst.filter((p) => line.has(p)).reverse();
}

export function groupByDay(posts: Post[]) {
  const days = new Map<string, Post[]>();
  for (const post of posts) {
    const key = day(post.date);
    days.set(key, [...(days.get(key) ?? []), post]);
  }
  return [...days].map(([key, posts]) => ({ key, date: posts[0].date, posts }));
}

export const tagUrl = (tag: string) => `/tags/${tag}/`;

export const formatDate = (date: Date, weekday = false) =>
  date.toLocaleDateString('en-GB', {
    weekday: weekday ? 'long' : undefined,
    day: 'numeric',
    month: weekday ? 'long' : 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });

/** The most similar post name, if any is close enough to be a likely typo. */
function closest(name: string, names: string[]): string | undefined {
  const distance = (a: string, b: string) => {
    let row = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const next = [i];
      for (let j = 1; j <= b.length; j++) {
        next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
      row = next;
    }
    return row[b.length];
  };
  const [best] = names.map((n) => ({ n, d: distance(name, n) })).sort((a, b) => a.d - b.d);
  return best && best.d <= Math.max(2, name.length / 3) ? best.n : undefined;
}
