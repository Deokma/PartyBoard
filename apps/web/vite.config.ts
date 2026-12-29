import { defineConfig, type Connect } from 'vite';
import react from '@vitejs/plugin-react';

// Pages serves a directory index at /PartyBoard/intro. Match its clean URL
// in Vite as well, before the game's single-page fallback handles the request.
const introIndex = (base: string): Connect.NextHandleFunction => (req, _res, next) => {
  req.url = req.url?.replace(/^(?:\/PartyBoard)?\/intro\/?(?=\?|$)/i, base + 'intro/index.html');
  next();
};

export default defineConfig(({command, isPreview})=>({
  plugins:[react(), {
    name: 'intro-directory-index',
    configureServer(server) { server.middlewares.use(introIndex(server.config.base)); },
    configurePreviewServer(server) { server.middlewares.use(introIndex(server.config.base)); },
  }],
  build:{rollupOptions:{input:['index.html','intro/index.html']}},
  // Serve compiled assets from the same subdirectory as GitHub Pages.
  base:command==='build'||isPreview?'/PartyBoard/':'/',
  server:{
    host:'127.0.0.1',port:5173,strictPort:true,
    watch:{ignored:['**/.smoke.local/**']},
  },
}));
