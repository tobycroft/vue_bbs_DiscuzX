import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { fileURLToPath, URL } from 'node:url'

// https://vite.dev/config/
export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    proxy: {
      // 开发环境把同域 /api 代理到 Go 后端 /v1（go_bbs_DiscuzX 默认 127.0.0.1:8081）
      '/api': {
        target: process.env.BBS_API_TARGET || 'http://127.0.0.1:8081',
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/api/, '/v1'),
      },
      // 保留 /v1 直连代理，兼容旧配置
      '/v1': {
        target: process.env.BBS_API_TARGET || 'http://127.0.0.1:8081',
        changeOrigin: true,
      },
      '/ws': {
        target: (process.env.BBS_API_TARGET || 'http://127.0.0.1:8081').replace(/^http/, 'ws'),
        changeOrigin: true,
        ws: true,
      },
    },
  },
})
