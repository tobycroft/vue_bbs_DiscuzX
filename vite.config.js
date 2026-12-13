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
      // 开发环境代理到 Go 后端（go_bbs_DiscuzX 默认 127.0.0.1:8081）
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
