/**
 * 展示格式化工具
 */

/** 相对时间：刚刚 / N 分钟前 / N 小时前 / 昨天 / MM-DD / YYYY-MM-DD */
export function relativeTime(input) {
  if (!input) return ''
  const d = typeof input === 'number' ? new Date(input * 1000) : new Date(String(input).replace(/-/g, '/'))
  if (Number.isNaN(d.getTime())) return String(input)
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
  const d = typeof input === 'number' ? new Date(input * 1000) : new Date(String(input).replace(/-/g, '/'))
  if (Number.isNaN(d.getTime())) return String(input)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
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
