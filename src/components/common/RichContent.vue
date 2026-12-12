<template>
  <div class="rich-content" v-html="sanitized" @click="onClick" />
</template>

<script setup>
/**
 * 帖子正文渲染：DOMPurify 净化 + 图片点击灯箱。
 */
import { computed } from 'vue'
import { sanitizeHtml } from '@/utils/sanitize'
import { useLightbox } from './useLightbox'

const props = defineProps({
  html: { type: String, default: '' },
})

const { show } = useLightbox()
const sanitized = computed(() => sanitizeHtml(props.html))

function onClick(e) {
  if (e.target.tagName === 'IMG' && e.target.src) {
    // 收集同容器内所有图片，支持左右切换
    const imgs = [...(e.currentTarget.querySelectorAll?.('img') || [])]
      .map((i) => i.src)
      .filter(Boolean)
    show(imgs, imgs.indexOf(e.target.src))
  }
}
</script>

<style>
.rich-content {
  font-size: 15px;
  line-height: 1.75;
  word-break: break-word;
  overflow-wrap: break-word;
}
.rich-content img {
  max-width: 100%;
  height: auto;
  border-radius: 4px;
  margin: 6px 0;
  cursor: zoom-in;
}
.rich-content p {
  margin: 0 0 10px;
}
.rich-content pre,
.rich-content code {
  background: var(--color-sidebar);
  border-radius: 4px;
  font-size: 13px;
}
.rich-content pre {
  padding: 10px;
  overflow-x: auto;
}
.rich-content table {
  border-collapse: collapse;
  width: 100%;
}
.rich-content table td,
.rich-content table th {
  border: 1px solid var(--color-border);
  padding: 6px 10px;
}
.rich-content blockquote {
  margin: 8px 0;
  padding: 8px 12px;
  border-left: 3px solid var(--color-border);
  color: var(--color-text-secondary);
  background: var(--color-sidebar);
}
.rich-content video {
  max-width: 100%;
  border-radius: 4px;
}
</style>
