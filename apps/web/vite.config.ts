import { defineConfig, loadEnv } from 'vite';
import vue from '@vitejs/plugin-vue';
import { resolve, relative, isAbsolute } from 'node:path';
import { statSync } from 'node:fs';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, resolve(__dirname, '../..'), '');
  const token = env.LINGO_CMS_TOKEN;
  const mediaProxy = (process.env.LINGO_MEDIA_PROVIDER??env.LINGO_MEDIA_PROVIDER)==='s3'?{'/media/story/generated':'http://127.0.0.1:3000'}:{};
  return {
    plugins: [vue(),{
      name:'preview-asset-404',
      configurePreviewServer(server){
        const outDir=resolve(server.config.root,server.config.build.outDir);
        const prefix='/'+server.config.build.assetsDir.replace(/^\/+|\/+$/g,'')+'/';
        server.middlewares.use((req,res,next)=>{
          let path:string;
          try{path=decodeURIComponent((req.url??'').split('?')[0])}catch{next();return}
          if(!path.startsWith(prefix)){next();return}
          const file=resolve(outDir,'.'+path),rel=relative(outDir,file);
          try{if(rel==='..'||rel.startsWith('../')||rel.startsWith('..\\')||isAbsolute(rel)||!statSync(file).isFile())throw Error('missing asset');}
          catch{res.statusCode=404;res.setHeader('Content-Type','text/plain; charset=utf-8');res.end('Not found');return}
          next();
        });
      },
    }],
    // Local build preview: keep API/prototype requests outside SPA fallback.
    // The development-only CMS token injection is intentionally absent here.
    preview: {host:'127.0.0.1',port:4173,strictPort:true,proxy:{
      ...mediaProxy,
      '/api':'http://127.0.0.1:3000',
      '/prototype':'http://127.0.0.1:3000',
    }},
    server: {
      host: '127.0.0.1', strictPort: true,
      proxy: {
        ...mediaProxy,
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
