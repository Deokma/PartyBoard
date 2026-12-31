import { defineConfig, type Connect } from 'vite';
import react from '@vitejs/plugin-react';

// Match the clean directory URLs locally and on Github Pages.
const directoryIndex = (base: string): Connect.NextHandleFunction => (req, _res, next) => {
  req.url = req.url?.replace(/^(?:\/PartyBoard)?\/(intro|games|party)\/?(?=\?|$)/i, (_, page) => base + page + '/index.html');
  next();
};

export default defineConfig(({command, isPreview})=>({
  plugins:[react(), {
    name: 'partyboard-directory-index',
    configureServer(server) { server.middlewares.use(directoryIndex(server.config.base)); },
    configurePreviewServer(server) { server.middlewares.use(directoryIndex(server.config.base)); },
  }],
  build:{rollupOptions:{input:['index.html','intro/index.html','games/index.html','party/index.html']}},
  // Serve compiled assets from the same subdirectory as GitHub Pages.
  base:command==='build'||isPreview?'/PartyBoard/':'/',
  server:{
    host:'127.0.0.1',port:5173,strictPort:true,
    watch:{ignored:['**/.smoke.local/**']},
  },
}));
