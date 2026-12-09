import { defineConfig, loadEnv } from 'vite';
import vue from '@vitejs/plugin-vue';
import { resolve } from 'node:path';

export default defineConfig(({ mode }) => {
  const token = loadEnv(mode, resolve(__dirname, '../..'), '').LINGO_CMS_TOKEN;
  return {
    plugins: [vue()],
    // Local build preview: keep API/prototype requests outside SPA fallback.
    // The development-only CMS token injection is intentionally absent here.
    preview: {host:'127.0.0.1',port:4173,strictPort:true,proxy:{
      '/api':'http://127.0.0.1:3000',
      '/prototype':'http://127.0.0.1:3000',
    }},
    server: {
      host: '127.0.0.1', strictPort: true,
      proxy: {
        '/api/cms/story': {
          target: 'http://127.0.0.1:3000',
          configure(proxy) {
            proxy.on('proxyReq', (proxyReq, req) => {
              const origin = req.headers.origin;
              const localOrigin = !origin || origin === 'http://127.0.0.1:5173' || origin === 'http://localhost:5173';
              if (token && localOrigin && req.headers['x-lingo-local-studio'] === '1' && req.headers['sec-fetch-site'] !== 'cross-site') {
                proxyReq.setHeader('X-Lingo-Cms-Token', token);
              }
            });
          },
        },
        '/api': 'http://127.0.0.1:3000',
        '/prototype': 'http://127.0.0.1:3000',
      },
    },
  };
});
