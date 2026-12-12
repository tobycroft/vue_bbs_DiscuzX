<script setup>
import { ref, onMounted } from 'vue'
import { RouterView } from 'vue-router'
import TheHeader from './components/layout/TheHeader.vue'
import SiteFooter from './components/layout/SiteFooter.vue'
import Toast from './components/common/Toast.vue'
import Lightbox from './components/common/Lightbox.vue'
import { registerLightbox } from './components/common/useLightbox'
import { useUserStore } from './stores/user'

const lightbox = ref(null)
registerLightbox(lightbox)

const userStore = useUserStore()
onMounted(() => {
  if (userStore.isLogin) {
    userStore.fetchProfile()
    userStore.fetchUnread()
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
