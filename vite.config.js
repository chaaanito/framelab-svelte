import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
// Development only: forward backend routes. Docker serves all routes on one origin.
export default defineConfig({plugins:[svelte()],server:{host:'0.0.0.0',port:5173,proxy:Object.fromEntries(['/api','/photo','/download','/qr','/ai'].map(path=>[path,{target:'http://127.0.0.1:8080',changeOrigin:false}]))}});
