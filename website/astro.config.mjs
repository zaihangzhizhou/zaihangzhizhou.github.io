import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  // Set SITE_URL for local production builds. The deployment workflow
  // provides the canonical GitHub Pages URL from actions/configure-pages.
  site: process.env.SITE_URL || 'http://localhost:4321',
  integrations: [mdx(), sitemap()],
  markdown: {
    shikiConfig: {
      theme: 'github-light',
    },
  },
});
