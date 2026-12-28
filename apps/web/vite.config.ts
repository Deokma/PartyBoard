import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig(({command, isPreview})=>({
  plugins:[react()],
  // Serve compiled assets from the same subdirectory as GitHub Pages.
  base:command==='build'||isPreview?'/PartyBoard/':'/',
  server:{
    host:'127.0.0.1',port:5173,strictPort:true,
    watch:{ignored:['**/.smoke.local/**']},
  },
}));
