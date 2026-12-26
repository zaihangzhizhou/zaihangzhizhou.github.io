import { getCollection, type CollectionEntry } from 'astro:content';

export type BlogPost = CollectionEntry<'blog'>;

export async function getPublishedPosts(): Promise<BlogPost[]> {
  const posts = await getCollection('blog', ({ data }) => !data.draft);

  return posts.sort((a, b) => b.data.pubDate.getTime() - a.data.pubDate.getTime());
}

export function postPath(post: BlogPost): string {
  return `/blog/${post.id}/`;
}

export function getRelatedPosts(
  current: BlogPost,
  posts: BlogPost[],
  limit = 3,
): BlogPost[] {
  const tags = new Set(current.data.tags);

  return posts
    .filter((post) => post.id !== current.id)
    .map((post) => ({
      post,
      score:
        (post.data.category === current.data.category ? 2 : 0) +
        post.data.tags.filter((tag) => tags.has(tag)).length,
    }))
    .filter((item) => item.score > 0)
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.post.data.pubDate.getTime() - a.post.data.pubDate.getTime(),
    )
    .slice(0, limit)
    .map((item) => item.post);
}
