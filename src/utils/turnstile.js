// Cloudflare Turnstile 显式渲染封装：登录/注册/搜索共用同一份脚本与站点密钥。
// 站点密钥为公开值，私密校验密钥仅存在于后端环境变量。
export const TURNSTILE_SITE_KEY =
  import.meta.env.VITE_TURNSTILE_SITE_KEY || '0x4AAAAAAGkejroteDaumuaG'

const API_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
let loadPromise = null

export function loadTurnstile() {
  if (typeof window === 'undefined') return Promise.reject(new Error('Turnstile 仅在浏览器可用'))
  if (window.turnstile?.render) return Promise.resolve(window.turnstile)
  if (loadPromise) return loadPromise
  loadPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${API_URL}"]`)
    if (existing) {
      existing.addEventListener('load', () => {
        if (window.turnstile) resolve(window.turnstile)
        else reject(new Error('Turnstile 加载失败'))
      })
      existing.addEventListener('error', () => reject(new Error('Turnstile 加载失败')))
      return
    }
    const script = document.createElement('script')
    script.src = API_URL
    script.async = true
    script.defer = true
    script.onload = () => {
      if (window.turnstile) resolve(window.turnstile)
      else {
        loadPromise = null
        reject(new Error('Turnstile 加载失败'))
      }
    }
    script.onerror = () => {
      loadPromise = null
      reject(new Error('Turnstile 加载失败'))
    }
    document.head.appendChild(script)
  })
  return loadPromise
}

export function renderTurnstile(el, { theme = 'auto', onToken } = {}) {
  return loadTurnstile().then((ts) => {
    let token = ''
    const widgetId = ts.render(el, {
      sitekey: TURNSTILE_SITE_KEY,
      theme,
      callback: (t) => {
        token = t || ''
        onToken?.(token)
      },
      'expired-callback': () => {
        token = ''
        onToken?.('')
      },
      'error-callback': () => {
        token = ''
        onToken?.('')
      },
    })
    return {
      getToken: () => {
        const current = token || ts.getResponse(widgetId) || ''
        if (current) token = current
        return current
      },
      reset: () => {
        token = ''
        try { ts.reset(widgetId) } catch {}
      },
      remove: () => {
        token = ''
        try { ts.remove(widgetId) } catch {}
      },
    }
  })
}
