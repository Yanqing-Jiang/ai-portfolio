import path from 'path';
import { defineConfig } from 'vite';
import mdx from '@mdx-js/rollup';
import remarkGfm from 'remark-gfm';
import rehypeSlug from 'rehype-slug';
import rehypeAutolinkHeadings from 'rehype-autolink-headings';
import rehypePrettyCode from 'rehype-pretty-code';
import { mdxMetaPlugin } from './lib/blog/viteMdxMetaPlugin';

// Shiki theme tuned to the site's slate-950/sky-500 palette.
// `github-dark-default` is close to our `bg-slate-900/40 backdrop-blur` code-block surface; tweak later if needed.
const prettyCodeOptions = {
  theme: 'github-dark-default',
  keepBackground: false, // we draw the background via Tailwind on the wrapper
  defaultLang: 'plaintext',
};

export default defineConfig(({ isSsrBuild }) => ({
  plugins: [
    mdxMetaPlugin(),
    {
      enforce: 'pre',
      ...mdx({
        providerImportSource: '@mdx-js/react',
        remarkPlugins: [remarkGfm],
        rehypePlugins: [
          rehypeSlug,
          [rehypeAutolinkHeadings, { behavior: 'wrap', properties: { className: ['heading-anchor'] } }],
          [rehypePrettyCode, prettyCodeOptions],
        ],
      }),
    },
  ],

  server: {
    host: 'localhost',
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
        secure: false,
      },
    },
  },

  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
    },
  },
  build: isSsrBuild
    ? {}
    : {
      manifest: true,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (
              id.includes('/node_modules/react/') ||
              id.includes('/node_modules/react-dom/') ||
              id.includes('/node_modules/react-router/') ||
              id.includes('/node_modules/react-router-dom/') ||
              id.includes('/node_modules/scheduler/') ||
              id.includes('/node_modules/@remix-run/router/')
            ) {
              return 'vendor-react';
            }
            if (
              id.includes('/node_modules/framer-motion/') ||
              id.includes('/node_modules/motion-dom/') ||
              id.includes('/node_modules/motion-utils/')
            ) {
              return 'vendor-framer';
            }
            return undefined;
          },
        },
      },
    },
  ssr: {
    noExternal: ['react-helmet-async'],
  },
}));
