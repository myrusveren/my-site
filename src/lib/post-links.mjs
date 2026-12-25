// Markdown plugin. For each post it:
//  - points [[post-name]] links at /posts/post-name/
//  - records which posts are linked, so posts.ts can check them and build "Mentioned by"
//  - counts words and marks where the home page should cut a long post
// It must not look at other posts: Astro caches its output per file.

export const LONG_POST_WORDS = 300;
const OPENING_WORDS = 150;

export const normalizeName = (name) =>
  name.trim().replace(/^\.\//, '').replace(/\.md$/i, '').replace(/\/+$/, '').toLowerCase().replace(/\s+/g, '-');

const countWords = (text) => text.split(/\s+/).filter(Boolean).length;

/** Returns { name, hash } if a link points at a post, or null for any other link. */
function parsePostLink(href, site) {
  let url = href.startsWith(`${site}/`) ? href.slice(site.length) : href;
  try {
    url = decodeURI(url);
  } catch {
    // Not valid percent-encoding: use it as written.
  }
  if (/^\/posts\/./.test(url)) url = url.slice('/posts/'.length);
  else if (/^([a-z][a-z\d+.-]*:|[/#?])/i.test(url) || !url) return null;
  const [name, hash] = url.split('#');
  return { name: normalizeName(name), hash: hash ? `#${hash}` : '' };
}

export const postLinks = (site) => () => ({
  name: 'post-links',
  after(root, ctx) {
    const refs = new Set();

    // Collects text. Links that show only a post name become [[name]] so that
    // posts.ts can swap in the post's title.
    const visit = (node) => {
      if (node.type === 'text') return node.value;
      if (node.type !== 'element' && node.type !== 'root') return '';
      if (node.properties?.dataFootnoteRef !== undefined || node.properties?.dataFootnoteBackref !== undefined) return '';
      let text = node.children.map(visit).join('');
      if (node.tagName === 'a' && typeof node.properties?.href === 'string') {
        const link = parsePostLink(node.properties.href, site);
        if (link) {
          refs.add(link.name);
          ctx.setProperty(node, 'href', `/posts/${link.name}/${link.hash}`);
          const bare = normalizeName(text.split('#')[0]) === link.name;
          ctx.setProperty(node, 'data-post', bare ? 'title' : 'label');
          if (bare) text = `[[${link.name}]]`;
        }
      }
      return /^(p|li|h[1-6]|pre|blockquote|td|th|tr|br|div)$/.test(node.tagName ?? '') ? `${text} ` : text;
    };

    const blocks = root.children.map((node) => ({ node, text: visit(node) }));
    const text = blocks.map((b) => b.text).join(' ').replace(/\s+/g, ' ').trim();
    const words = countWords(text);

    if (words > LONG_POST_WORDS) {
      let total = 0;
      let cut = null;
      for (const { node, text } of blocks) {
        if (node.type !== 'element') continue;
        total += countWords(text);
        if (total > OPENING_WORDS) break;
        if (!/^h[1-6]$/.test(node.tagName)) cut = node; // never end on a heading
      }
      if (cut) ctx.insertAfter(cut, { type: 'comment', value: 'more' });
    }

    if (ctx.data.astro) ctx.data.astro.frontmatter.computed = { refs: [...refs], words, text };
  },
});
