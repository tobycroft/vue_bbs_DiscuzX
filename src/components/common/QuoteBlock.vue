<template>
  <blockquote class="quote-block">
    <div class="quote-head">
      引用 {{ floor ? `#${floor}楼` : '' }} <b>@{{ author }}</b>：
    </div>
    <div class="quote-body" v-html="sanitized" @click="onImgClick" />
  </blockquote>
</template>

<script setup>
/** 引用楼层块：截断展示，图片可点开灯箱 */
import { computed } from 'vue'
import { sanitizeHtml } from '@/utils/sanitize'
import { stripHtml } from '@/utils/format'
import { useLightbox } from './useLightbox'

const props = defineProps({
  author: { type: String, default: '' },
  floor: { type: [Number, String], default: '' },
  html: { type: String, default: '' },
})

const { show } = useLightbox()
const sanitized = computed(() => {
  // 引用内容截断防嵌套爆炸
  const text = stripHtml(props.html, 300)
  const imgs = [...String(props.html).matchAll(/<img[^>]+src="([^"]+)"/g)].slice(0, 3)
  const imgHtml = imgs.map((m) => `<img src="${m[1]}" style="max-width:220px;max-height:120px">`).join('')
  return sanitizeHtml(`<p>${text}</p>${imgHtml}`)
})

function onImgClick(e) {
  if (e.target.tagName === 'IMG') {
    show([e.target.src])
  }
}
</script>

<style scoped>
.quote-block {
  margin: 6px 0;
  padding: 8px 10px;
  background: var(--color-sidebar);
  border-left: 3px solid var(--color-primary);
  border-radius: 0 4px 4px 0;
  font-size: 13px;
  color: var(--color-text-secondary);
}
.quote-head {
  margin-bottom: 4px;
}
.quote-head b {
  color: var(--color-primary);
}
.quote-body :deep(img) {
  max-width: 220px;
  max-height: 120px;
  border-radius: 3px;
  margin-right: 6px;
  cursor: zoom-in;
}
.quote-body :deep(p) {
  margin: 0;
}
</style>
