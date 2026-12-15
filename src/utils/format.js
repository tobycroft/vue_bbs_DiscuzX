/**
 * 展示格式化工具
 */

/**
 * 统一解析时间。
 * 后端 DATETIME 经 JSON 序列化后是 RFC3339（2026-12-15T14:23:00Z），
 * 旧实现统一把 "-" 换成 "/" 会让这种字符串解析失败、把 ISO 原样显示出来。
 */
function toDate(input) {
  if (input === null || input === undefined || input === '') return null
  if (typeof input === 'number') return new Date(input * 1000)
  const s = String(input).trim()
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
    const direct = new Date(s)
    if (!Number.isNaN(direct.getTime())) return direct
    const fallback = new Date(s.replace(/-/g, '/'))
    if (!Number.isNaN(fallback.getTime())) return fallback
  }
  return null
}

/** 相对时间：刚刚 / N 分钟前 / N 小时前 / 昨天 / MM-DD / YYYY-MM-DD */
export function relativeTime(input) {
  if (!input) return ''
  const d = toDate(input)
  if (!d) return String(input)
  const diff = Math.floor((Date.now() - d.getTime()) / 1000)
  if (diff < 60) return '刚刚'
  if (diff < 3600) return `${Math.floor(diff / 60)} 分钟前`
  if (diff < 86400) return `${Math.floor(diff / 3600)} 小时前`
  if (diff < 172800) return '昨天 ' + pad(d.getHours()) + ':' + pad(d.getMinutes())
  const now = new Date()
  if (d.getFullYear() === now.getFullYear()) {
    return `${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
  }
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** 完整时间 YYYY-MM-DD HH:mm */
export function fullTime(input) {
  if (!input) return ''
  const d = toDate(input)
  if (!d) return String(input)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** 完整时间（含秒）YYYY-MM-DD HH:mm:ss，帖子/点评等需要精确时间的场景用 */
export function dateTime(input) {
  return toDateTimeString(input)
}

/**
 * 归一化后端时间字段为 YYYY-MM-DD HH:mm:ss。
 * 后端 DATETIME 会被序列化成 RFC3339（带 T/时区），直接展示或做字符串比较都会出问题
 * （例如板块列表的“新帖”判断），所以在接口层统一转成本地时间串。
 */
export function toDateTimeString(input) {
  if (input === null || input === undefined || input === '') return ''
  const d = toDate(input)
  if (!d) return String(input)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

/** 数字缩写：1234 → 1234，12345 → 1.2万 */
export function abbrNumber(n) {
  const num = Number(n) || 0
  if (num < 10000) return String(num)
  if (num < 100000000) {
    const v = (num / 10000).toFixed(1).replace(/\.0$/, '')
    return `${v}万`
  }
  return `${(num / 100000000).toFixed(1).replace(/\.0$/, '')}亿`
}

function pad(n) {
  return String(n).padStart(2, '0')
}

/** 提取纯文本里的摘要（去 HTML 标签，截断） */
export function stripHtml(html, maxLen = 120) {
  if (!html) return ''
  const text = String(html)
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return text.length > maxLen ? text.slice(0, maxLen) + '…' : text
}
