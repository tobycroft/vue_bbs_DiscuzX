<template>
  <img
    class="avatar"
    :class="`size-${size}`"
    :src="src || fallback"
    :alt="name"
    loading="lazy"
    @error="onError"
  />
</template>

<script setup>
/**
 * 头像：服务端已把 avatar_hash 签成临时地址输出；
 * 无头像时按用户名首字生成占位。
 */
import { computed, ref } from 'vue'

const props = defineProps({
  url: { type: String, default: '' },
  name: { type: String, default: '?' },
  size: { type: [String, Number], default: 'md' }, // xs/sm/md/lg/xl 或像素数字
})

const failed = ref(false)
const fallback = computed(() => {
  // 生成首字占位头像（data URI SVG）
  const ch = (props.name || '?').trim().charAt(0).toUpperCase() || '?'
  const hue = [...String(props.name || '')].reduce((a, c) => a + c.charCodeAt(0), 0) % 360
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><rect width="80" height="80" fill="hsl(${hue},45%,55%)"/><text x="40" y="52" font-size="36" text-anchor="middle" fill="#fff" font-family="sans-serif">${ch}</text></svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
})
const src = computed(() => (failed.value ? '' : props.url))
function onError() {
  failed.value = true
}
</script>

<style scoped>
.avatar {
  border-radius: 50%;
  object-fit: cover;
  background: var(--color-border-light);
  flex-shrink: 0;
}
.size-xs { width: 22px; height: 22px; }
.size-sm { width: 32px; height: 32px; }
.size-md { width: 44px; height: 44px; }
.size-lg { width: 64px; height: 64px; }
.size-xl { width: 96px; height: 96px; }
</style>
