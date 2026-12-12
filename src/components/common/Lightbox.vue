<template>
  <teleport to="body">
    <transition name="lb">
      <div v-if="visible" class="lightbox-mask" @click.self="close">
        <div class="lightbox-body">
          <button class="lb-nav prev" :disabled="index <= 0" @click.stop="prev">‹</button>
          <img class="lb-img" :src="currentSrc" @click.stop />
          <button class="lb-nav next" :disabled="index >= urls.length - 1" @click.stop="next">›</button>
          <div class="lb-count">{{ index + 1 }} / {{ urls.length }}</div>
          <button class="lb-close" @click="close">✕</button>
        </div>
      </div>
    </transition>
  </teleport>
</template>

<script setup>
/**
 * 图片灯箱：Lightbox.show(urls, index) 模块级调用。
 */
import { ref, computed } from 'vue'

const visible = ref(false)
const urls = ref([])
const index = ref(0)
const currentSrc = computed(() => urls.value[index.value] || '')

function show(list, start = 0) {
  urls.value = Array.isArray(list) ? list : [list]
  index.value = Math.min(Math.max(0, start), urls.value.length - 1)
  visible.value = true
  document.addEventListener('keydown', onKey)
}
function close() {
  visible.value = false
  document.removeEventListener('keydown', onKey)
}
function prev() {
  if (index.value > 0) index.value--
}
function next() {
  if (index.value < urls.value.length - 1) index.value++
}
function onKey(e) {
  if (e.key === 'Escape') close()
  if (e.key === 'ArrowLeft') prev()
  if (e.key === 'ArrowRight') next()
}

defineExpose({ show })
</script>

<style scoped>
.lightbox-mask {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.85);
  z-index: 2500;
  display: flex;
  align-items: center;
  justify-content: center;
}
.lightbox-body {
  position: relative;
  max-width: 92vw;
  max-height: 88vh;
  display: flex;
  align-items: center;
  gap: 12px;
}
.lb-img {
  max-width: 84vw;
  max-height: 86vh;
  object-fit: contain;
  border-radius: 4px;
}
.lb-nav {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  border: none;
  background: rgba(255, 255, 255, 0.2);
  color: #fff;
  font-size: 26px;
  cursor: pointer;
}
.lb-nav:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}
.lb-close {
  position: absolute;
  top: -44px;
  right: 0;
  border: none;
  background: none;
  color: #fff;
  font-size: 20px;
  cursor: pointer;
}
.lb-count {
  position: absolute;
  bottom: -34px;
  left: 50%;
  transform: translateX(-50%);
  color: rgba(255, 255, 255, 0.8);
  font-size: 13px;
}
.lb-enter-active,
.lb-leave-active {
  transition: opacity 0.2s;
}
.lb-enter-from,
.lb-leave-to {
  opacity: 0;
}
</style>
