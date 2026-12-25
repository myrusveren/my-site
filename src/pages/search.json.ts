import { formatDate, getPosts } from '../lib/posts';

export async function GET() {
  const posts = await getPosts();
  return Response.json(
    posts.map((p) => ({ url: p.url, title: p.label, date: formatDate(p.date), tags: p.tags, text: p.text })),
  );
}
