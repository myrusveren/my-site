import { defineConfig } from 'astro/config';
import { satteri } from '@astrojs/markdown-satteri';
import { postLinks } from './src/lib/post-links.mjs';

const site = 'https://my-site-myrus.vercel.app';

export default defineConfig({
  site,
  trailingSlash: 'always',
  build: { inlineStylesheets: 'always' },
  image: { layout: 'constrained', responsiveStyles: true },
  markdown: {
    processor: satteri({
      features: { wikilinks: true },
      hastPlugins: [postLinks(site)],
    }),
    shikiConfig: {
      themes: { light: 'github-light', dark: 'github-dark' },
      defaultColor: 'light-dark()',
    },
  },
});
