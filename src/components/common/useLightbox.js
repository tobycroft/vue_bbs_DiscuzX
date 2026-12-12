import { ref } from 'vue'

/**
 * Lightbox 模块级调用：任意组件 const { show } = useLightbox(); show(urls, index)
 * 需要 App.vue 挂载一个 <Lightbox ref="lb" /> 并注册实例（由 App.vue 调 registerLightbox）。
 */
const instance = ref(null)

export function registerLightbox(comp) {
  instance.value = comp
}

export function useLightbox() {
  function show(urls, index = 0) {
    instance.value?.show(urls, index)
  }
  return { show }
}
