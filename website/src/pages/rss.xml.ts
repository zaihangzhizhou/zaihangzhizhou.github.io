import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { getPublishedPosts, postPath } from '../lib/blog';
import { profile } from '../lib/data';

export async function GET(context: APIContext) {
  const posts = await getPublishedPosts();

  return rss({
    title: `${profile.name}的博客`,
    description: '记录技术学习、项目开发和实践。',
    site: context.site ?? new URL('http://localhost:4321'),
    items: posts.map((post) => ({
      title: post.data.title,
      description: post.data.description,
      pubDate: post.data.pubDate,
      link: postPath(post),
      categories: [post.data.category, ...post.data.tags],
    })),
    customData: '<language>zh-CN</language>',
  });
}
