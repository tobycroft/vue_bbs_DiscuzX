import { API_BASE } from './request'

/**
 * 通知 SSE 客户端：使用标准 SSE 帧协议（event / data / 心跳注释），
 * 通过 fetch 流式读取以携带 uid/token 请求头（原生 EventSource 不支持自定义头，
 * 而把 token 放进 URL 会泄露到访问日志）。
 */
export function parseSseFrame(frame, onEvent) {
  let event = 'message'
  const dataLines = []
  for (const line of frame.split(/\r?\n/)) {
    if (!line || line.startsWith(':')) continue // 注释/心跳
    if (line.startsWith('event:')) {
      event = line.slice(6).trim()
    } else if (line.startsWith('data:')) {
      dataLines.push(line.slice(5).trimStart())
    }
  }
  if (!dataLines.length) return
  const raw = dataLines.join('\n')
  let data
  try {
    data = JSON.parse(raw)
  } catch {
    return
  }
  onEvent?.(event, data)
}

export function connectNotificationStream({ getCredentials, onEvent, onStatus } = {}) {
  let stopped = false
  let controller = null
  let timer = null
  let retry = 0

  function scheduleReconnect() {
    if (stopped) return
    const delay = Math.min(30000, 2000 * 2 ** retry++)
    timer = setTimeout(open, delay)
  }

  async function open() {
    if (stopped) return
    const cred = getCredentials?.()
    if (!cred?.isLogin) return

    controller = new AbortController()
    try {
      onStatus?.('connecting')
      const res = await fetch(`${API_BASE}/user/notifications/stream`, {
        method: 'GET',
        headers: {
          uid: String(cred.uid),
          token: cred.token,
          Accept: 'text/event-stream',
        },
        cache: 'no-store',
        signal: controller.signal,
      })
      if (!res.ok || !res.body) throw new Error(`SSE HTTP ${res.status}`)
      retry = 0
      onStatus?.('connected')

      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      while (!stopped) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        let idx
        while ((idx = buffer.indexOf('\n\n')) !== -1) {
          const frame = buffer.slice(0, idx)
          buffer = buffer.slice(idx + 2)
          parseSseFrame(frame, onEvent)
        }
      }
    } catch {
      /* 网络中断或页面关闭，统一在下方重连 */
    } finally {
      controller = null
    }
    if (!stopped) {
      onStatus?.('reconnecting')
      scheduleReconnect()
    }
  }

  open()
  return {
    stop() {
      stopped = true
      if (timer) clearTimeout(timer)
      timer = null
      controller?.abort()
      controller = null
    },
  }
}
