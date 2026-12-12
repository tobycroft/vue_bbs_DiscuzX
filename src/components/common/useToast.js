import { reactive } from 'vue'

/**
 * 轻量 Toast 状态（模块级共享）。
 * 用法：const { toast } = useToast(); toast('消息', 'error')
 * Toast.vue 挂在 App.vue 中负责渲染。
 */
export const toasts = reactive([])
let seq = 0

export function useToast() {
  function toast(message, type = 'info', duration = 2500) {
    const id = ++seq
    toasts.push({ id, message, type })
    setTimeout(() => {
      const i = toasts.findIndex((t) => t.id === id)
      if (i >= 0) toasts.splice(i, 1)
    }, duration)
  }
  return { toast }
}
