<script setup>
import { ref, onMounted, watch, watchEffect, computed } from 'vue'
import { RouterView } from 'vue-router'
import TheHeader from './components/layout/TheHeader.vue'
import SiteFooter from './components/layout/SiteFooter.vue'
import MobileTabBar from './components/layout/MobileTabBar.vue'
import Toast from './components/common/Toast.vue'
import Lightbox from './components/common/Lightbox.vue'
import { registerLightbox } from './components/common/useLightbox'
import { useUserStore } from './stores/user'
import { useSiteStore, normalizeSeoDescription } from './stores/site'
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

// 界面风格：个人偏好优先，其次站点默认（后台切换），最终回退 default。
const activeTheme = computed(() => {
  const mine = userStore.profile?.theme
  if (mine === 'classic' || mine === 'default') return mine
  return siteStore.siteTheme === 'classic' ? 'classic' : 'default'
})
siteStore.initColorMode()
siteStore.initDisplayMode()
watchEffect(() => {
  document.documentElement.dataset.theme = activeTheme.value
  document.documentElement.dataset.layout = siteStore.widthMode
  document.documentElement.dataset.colorMode = siteStore.resolvedColorMode
  document.documentElement.dataset.colorModePreference = siteStore.colorMode
  document.documentElement.dataset.displayMode = siteStore.resolvedDisplayMode
  document.documentElement.style.colorScheme = siteStore.resolvedColorMode
})

// 站点名异步加载完成后，刷新当前页面标题（路由标题用站点名后缀）。
watch(() => siteStore.siteName, (name) => {
  if (route.meta?.title && name) {
    document.title = `${route.meta.title} - ${name}`
  }
})

// 搜索引擎验证 meta：后台配置后写入 <head>，可随时更换或清空。
function syncVerifyMetas(raw) {
  document.head.querySelectorAll('meta[data-site-verify]').forEach((el) => el.remove())
  const text = String(raw || '').trim()
  if (!text) return
  const tpl = document.createElement('template')
  tpl.innerHTML = text
  for (const meta of tpl.content.querySelectorAll('meta[name][content]')) {
    const name = (meta.getAttribute('name') || '').trim()
    const content = (meta.getAttribute('content') || '').trim()
    if (!name || !content) continue
    const el = document.createElement('meta')
    el.setAttribute('name', name)
    el.setAttribute('content', content)
    el.setAttribute('data-site-verify', '1')
    document.head.appendChild(el)
  }
}
watch(() => siteStore.siteVerifyMeta, syncVerifyMetas, { immediate: true })

// 站点 SEO 描述：后台配置后同步替换 <head> 中的 description（覆盖 index.html 的静态兜底）。
function syncSiteDescription(desc) {
  document.head.querySelectorAll('meta[name="description"]').forEach((el) => el.remove())
  const el = document.createElement('meta')
  el.setAttribute('name', 'description')
  el.setAttribute('content', normalizeSeoDescription(desc))
  document.head.appendChild(el)
}
watch(() => siteStore.siteDescription, syncSiteDescription, { immediate: true })
</script>

<template>
  <div class="app-shell" :class="{ 'has-mobile-tabbar': siteStore.resolvedDisplayMode === 'mobile' }">
    <div v-if="siteStore.forumClosed" class="forum-closed-banner">论坛已经关闭{{ userStore.isAdmin || userStore.isSuperAdmin ? '，仅因你是管理员才可以查看' : '维护中，仅管理员可访问' }}。</div>
    <TheHeader />
    <main class="app-main">
      <RouterView />
    </main>
    <SiteFooter />
    <MobileTabBar v-if="siteStore.resolvedDisplayMode === 'mobile'" />
    <Toast />
    <Lightbox ref="lightbox" />
  </div>
</template>

<style scoped>
.forum-closed-banner {
  background: var(--color-danger);
  color: #fff;
  text-align: center;
  padding: 8px 12px;
  font-size: 13px;
}
.app-shell {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

.app-main {
  flex: 1;
}
</style>
