import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import PostBody from '../components/PostBody.astro';
import { getPosts, shorten } from '../lib/posts';

export async function GET({ site }: APIContext) {
  const posts = await getPosts();
  const container = await AstroContainer.create();
  const items = await Promise.all(
    posts.slice(0, 40).map(async (post) => {
      const html = await container.renderToString(PostBody, { props: { post, posts } });
      return {
        title: post.label,
        link: post.url,
        pubDate: post.date,
        categories: post.tags,
        description: shorten(post.text, 40),
        // Feed readers need full addresses.
        content: html
          .replace(/^<!DOCTYPE html>/i, '')
          .replace(/ srcset="[^"]*"/g, '')
          .replace(/ (href|src)="\/(?!\/)/g, ` $1="${site!.origin}/`)
          .replace(/ href="#/g, ` href="${new URL(post.url, site).href}#`),
      };
    }),
  );
  return rss({
    title: 'myrusveren',
    description: 'A running log about AI: links, notes and projects.',
    site: site!,
    items,
  });
}
