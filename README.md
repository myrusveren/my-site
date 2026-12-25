# my-site

A personal blog about AI, built with [Astro](https://astro.build). Live at https://my-site-myrus.vercel.app.

## Add a post

Add one Markdown file to `src/content/posts/` and push it to `main`. The file name becomes the permanent link: `tiny-models.md` is published at `/posts/tiny-models/`, so avoid renaming it later.

```markdown
---
date: 2026-01-31
tags: [models, local]
title: Tiny models are enough
source: https://example.com/article
buildsOn: [first-post, another-post]
---

The text of the post.
```

Only `date` is required. Add a time (`2026-01-31 14:30`) to order posts within a day. Leave out `title` for a quick note, and `source` if you are not commenting on a link.

The home page shows posts of up to 300 words in full. Longer posts get their opening and a "Read more" link.

For images, put the file in `src/content/posts/images/` and write `![What it shows](./images/photo.png)`.

## Connect posts

- **Mention a post:** write `[[first-post]]` in the text to link to it by its title, or `[[first-post|your own words]]`. The other post then lists yours under "Mentioned by".
- **Continue a post:** add its file name to `buildsOn`. The other post then lists yours under "Led to", and both share a chain page that runs from the first post to the latest.

Use the file name without `.md`. If a link points to a post that doesn't exist, the build stops and names the file and the bad link, and the live site stays as it was.

## Run it locally

```sh
npm install
npm run dev      # preview while writing
npm run build    # full check, same as Vercel
```
