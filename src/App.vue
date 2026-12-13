<script setup>
import { ref, onMounted, watch } from 'vue'
import { RouterView } from 'vue-router'
import TheHeader from './components/layout/TheHeader.vue'
import SiteFooter from './components/layout/SiteFooter.vue'
import Toast from './components/common/Toast.vue'
import Lightbox from './components/common/Lightbox.vue'
import { registerLightbox } from './components/common/useLightbox'
import { useUserStore } from './stores/user'
import { useSiteStore } from './stores/site'
import { useRoute } from 'vue-router'

const route = useRoute()
const siteStore = useSiteStore()
const lightbox = ref(null)
registerLightbox(lightbox)

const userStore = useUserStore()
onMounted(() => {
  siteStore.load().catch(() => {})
  if (userStore.isLogin) {
    userStore.fetchProfile()
    userStore.fetchUnread()
  }
})

// 站点名异步加载完成后，刷新当前页面标题（路由标题用站点名后缀）。
watch(() => siteStore.siteName, (name) => {
  if (route.meta?.title && name) {
    document.title = `${route.meta.title} - ${name}`
  }
})
</script>

<template>
  <div class="app-shell">
    <TheHeader />
    <main class="app-main">
      <RouterView />
    </main>
    <SiteFooter />
    <Toast />
    <Lightbox ref="lightbox" />
  </div>
</template>

<style scoped>
.app-shell {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

.app-main {
  flex: 1;
}
</style>
