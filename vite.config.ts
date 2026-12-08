import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

/** 去掉 crossorigin，避免 file:// / WebView 子资源被 CORS 拦截 */
function stripCrossOriginForOffline() {
  return {
    name: 'strip-crossorigin-offline',
    transformIndexHtml(html: string) {
      return html.replace(/\s+crossorigin(="[^"]*")?/g, '')
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [vue(), stripCrossOriginForOffline()],
  // 供 Android WebView 离线加载
  base: './',
  server: {
    host: '0.0.0.0',
    port: 43123,
  },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    target: 'es2022',
    modulePreload: false,
    cssCodeSplit: false,
  },
  optimizeDeps: {
    exclude: ['@huggingface/transformers'],
  },
})
