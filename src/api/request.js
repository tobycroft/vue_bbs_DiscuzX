import axios from 'axios'
import { reactive } from 'vue'
import router from '@/router'
import { useUserStore } from '@/stores/user'

// 页面性能：最近一次接口响应的处理时间与 SQL 执行时间（秒），供页脚展示。
export const pagePerf = reactive({ processTime: 0, sqlTime: 0 })

function capturePerf(response) {
  const h = response.headers || {}
  const process = Number(h['x-process-time'])
  const sql = Number(h['x-sql-time'])
  if (Number.isFinite(process)) pagePerf.processTime = process
  if (Number.isFinite(sql)) pagePerf.sqlTime = sql
}

/**
 * 统一请求封装。
 * 后端 tuuz RET 格式：HTTP 200 + { code, data, echo }，code===0 成功。
 * 登录态：按后端 LoginedController 的 Header 模式携带 uid / token 请求头。
 * 默认走同域 /api（由 Nginx / CDN 反代到 Go 后端 /v1），stb.tuuz.cc 与
 * stboy.tuuz.fun 共用同一套相对路径，零跨域且能透传真实客户端 IP。
 * 需要直连独立 API 域名时设置 VITE_API_ORIGIN（如 https://stbapi.tuuz.cc:433）。
 */
export const API_ORIGIN = (import.meta.env.VITE_API_ORIGIN || '').replace(/\/+$/, '')
export const API_BASE = API_ORIGIN ? `${API_ORIGIN}/v1` : '/api'

const request = axios.create({
  baseURL: API_BASE,
  timeout: 15000,
})

request.interceptors.request.use((config) => {
  const userStore = useUserStore()
  if (userStore.uid && userStore.token) {
    config.headers.uid = userStore.uid
    config.headers.token = userStore.token
  }
  return config
})

request.interceptors.response.use(
  (response) => {
    capturePerf(response)
    const body = response.data
    // 非 RET 包装（如验证码图片流）直接透传
    if (body === null || typeof body !== 'object' || !('code' in body)) {
      return body
    }
    if (body.code === 0) {
      return body.data
    }
    // 登录态失效
    if (body.echo === 'Auth_fail' || body.data === 'Auth_fail') {
      const userStore = useUserStore()
      userStore.logout()
      const needAuth = router.currentRoute.value.meta?.requiresAuth
      if (needAuth) {
        router.push({ name: 'Login', query: { redirect: router.currentRoute.value.fullPath } })
      }
    }
    return Promise.reject(new ApiError(body.code, body.echo || body.data || '请求失败', body.data))
  },
  (error) => {
    if (error.response) capturePerf(error.response)
    const msg = error.response?.data?.echo || error.message || '网络异常'
    return Promise.reject(new ApiError(error.response?.status ?? -1, msg))
  },
)

export class ApiError extends Error {
  constructor(code, message, data) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.data = data
  }
}

export default request
