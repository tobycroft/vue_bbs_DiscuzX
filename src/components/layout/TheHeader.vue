<script setup>
import { ref, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useUserStore } from '@/stores/user'
import { useSiteStore } from '@/stores/site'
import api from '@/api'
import Avatar from '@/components/common/Avatar.vue'
import { useToast } from '@/components/common/useToast'

const { toast } = useToast()
const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
const siteStore = useSiteStore()
const keyword = ref('')
const markAllReadBusy = ref(false)

async function doMarkAllRead() {
  if (markAllReadBusy.value) return
  markAllReadBusy.value = true
  try {
    await siteStore.markAllForumsRead()
    toast('已清除所有新帖提示', 'success')
  } catch {
    toast('清除失败，请稍后重试', 'error')
  } finally {
    markAllReadBusy.value = false
  }
}

function doSearch() {
  const kw = keyword.value.trim()
  if (kw) router.push({ name: 'Search', query: { keyword: kw } })
}

// 经典皮肤的宽版/窄版切换（仅影响 classic 皮肤，默认宽版）
function toggleWidth() {
  siteStore.setWidthMode(siteStore.widthMode === 'narrow' ? 'wide' : 'narrow')
}

const isMobile = computed(() => siteStore.resolvedDisplayMode === 'mobile')
const colorModeLabel = computed(() => ({ auto: '自动', light: '明亮', dark: '暗黑' })[siteStore.colorMode] || '自动')
const colorModeIcon = computed(() => ({ auto: '◐', light: '☀', dark: '☾' })[siteStore.colorMode] || '◐')
const colorModeTitle = computed(() => `色彩模式：${colorModeLabel.value}（点击切换）`)
function cycleColorMode() {
  const order = ['auto', 'light', 'dark']
  const next = order[(order.indexOf(siteStore.colorMode) + 1) % order.length]
  siteStore.setColorMode(next)
}

async function doLogout() {
  try {
    await api.auth.logout()
  } catch {
    // 服务端登出失败也要清理本地登录态
  }
  userStore.logout()
  router.push('/')
}
</script>

<template>
  <header class="site-header">
    <div class="container header-main" :class="{ 'mobile-header-main': isMobile }">
      <div class="logo">
        <router-link to="/">
          <img v-if="siteStore.siteLogo" :src="siteStore.siteLogo" :alt="siteStore.siteName" class="logo-img" />
          <template v-else>
            <span class="logo-text">{{ siteStore.siteName }}</span>
          </template>
        </router-link>
      </div>

      <div class="header-right">
        <router-link v-if="isMobile" :to="{ name: 'Search' }" class="mobile-search-link" aria-label="搜索">
          <i class="fa-solid fa-magnifying-glass"></i>
        </router-link>

        <form class="search-box" @submit.prevent="doSearch">
          <input v-model="keyword" type="text" class="search-input" placeholder="搜索帖子、用户、版块" />
          <button type="submit" class="search-btn">搜索</button>
        </form>

        <button type="button" class="color-mode-btn" :title="colorModeTitle" @click="cycleColorMode">
          <span class="color-mode-icon">{{ colorModeIcon }}</span>
          <span class="color-mode-label">{{ colorModeLabel }}</span>
        </button>

        <div class="user-area" v-if="!userStore.isLogin">
          <router-link :to="{ name: 'Login' }" class="link-login">登录</router-link>
          <router-link v-if="siteStore.registrationEnabled" :to="{ name: 'Register' }" class="link-register">注册</router-link>
        </div>
        <div class="user-area logged" v-else>
          <router-link to="/user/center" class="me-link">
            <Avatar :url="userStore.avatarUrl" :name="userStore.username" size="sm" />
            <span class="username">{{ userStore.username }}</span>
          </router-link>
          <router-link v-if="userStore.canManageReports" :to="{ name: 'Moderation' }" class="admin-link">内容管理</router-link>
          <router-link v-if="userStore.isAdmin" :to="{ name: 'Admin' }" class="admin-link">管理后台</router-link>
          <router-link :to="{ name: 'Notifications' }" class="icon-msg" title="通知">
            🔔
            <span v-if="userStore.unreadNotify > 0" class="msg-badge">{{ userStore.unreadNotify > 99 ? '99+' : userStore.unreadNotify }}</span>
          </router-link>
          <button class="logout-btn" type="button" :disabled="markAllReadBusy" title="清除所有板块的新帖提示" @click="doMarkAllRead">{{ markAllReadBusy ? '处理中…' : '清除提示' }}</button>
          <button class="logout-btn" @click="doLogout">退出</button>
        </div>
      </div>
    </div>

    <!-- 老版（classic）皮肤专用导航条，默认主题下不渲染 -->
    <nav class="classic-nav">
      <div class="container classic-nav-inner">
        <RouterLink to="/" class="classic-nav-item" :class="{ active: route.path === '/' }">论坛</RouterLink>
        <RouterLink
          :to="{ name: 'Search' }"
          class="classic-nav-item"
          :class="{ active: route.name === 'Search' }"
        >搜索</RouterLink>
        <RouterLink
          to="/user/center"
          class="classic-nav-item"
          :class="{ active: route.path.startsWith('/user') }"
        >我的</RouterLink>
        <RouterLink
          v-if="userStore.canManageReports"
          :to="{ name: 'Moderation' }"
          class="classic-nav-item"
          :class="{ active: route.name === 'Moderation' }"
        >内容管理</RouterLink>
        <button type="button" class="classic-width-toggle" @click="toggleWidth">
          {{ siteStore.widthMode === 'narrow' ? '切换到宽版' : '切换到窄版' }}
        </button>
      </div>
    </nav>
  </header>
</template>

<style scoped>
.site-header {
  background: var(--color-bg-white);
  border-bottom: 2px solid var(--color-primary);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
  position: sticky;
  top: 0;
  z-index: 100;
}

.header-main {
  height: var(--header-height);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
}

.logo a {
  display: flex;
  align-items: baseline;
  gap: 4px;
}

.logo-img {
  height: 40px;
  max-width: 220px;
  object-fit: contain;
  display: block;
}

.logo-text {
  font-size: 24px;
  font-weight: 700;
  color: var(--color-primary);
  letter-spacing: 0.5px;
}

.logo-x {
  color: var(--color-primary-dark);
}

.logo-sub {
  font-size: 13px;
  color: var(--color-text-secondary);
}

.header-right {
  display: flex;
  align-items: center;
  gap: 16px;
}

.search-box {
  display: flex;
  border: 1px solid var(--color-border);
  border-radius: 4px;
  overflow: hidden;
  width: 320px;
}

.search-input {
  flex: 1;
  border: none;
  outline: none;
  padding: 6px 10px;
  font-size: 13px;
  background: var(--color-surface-input);
}

.search-btn {
  border: none;
  background: var(--color-primary);
  color: #fff;
  padding: 0 14px;
  cursor: pointer;
  font-size: 13px;
}

.search-btn:hover {
  background: var(--color-primary-dark);
}

.user-area {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 13px;
}

.link-login {
  color: var(--color-text);
}

.link-register {
  color: #fff;
  background: var(--color-primary);
  padding: 5px 14px;
  border-radius: 4px;
}

.link-register:hover {
  background: var(--color-primary-dark);
  color: #fff;
}

.admin-link {
  color: #fff;
  background: var(--color-primary-dark);
  padding: 5px 12px;
  border-radius: 4px;
  white-space: nowrap;
}

.admin-link:hover {
  color: #fff;
  background: var(--color-primary);
}

.user-area.logged {
  gap: 8px;
}

.username {
  color: var(--color-text);
}

.icon-msg {
  font-size: 16px;
  position: relative;
}

.me-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--color-text);
}

.msg-badge {
  position: absolute;
  top: -6px;
  right: -10px;
  background: var(--color-danger);
  color: #fff;
  font-size: 10px;
  line-height: 14px;
  padding: 0 4px;
  border-radius: 8px;
}

.color-mode-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 28px;
  padding: 0 9px;
  border: 1px solid var(--color-border);
  border-radius: 4px;
  background: var(--color-bg-white);
  color: var(--color-text-secondary);
  font-size: 12px;
  cursor: pointer;
  white-space: nowrap;
}

.color-mode-btn:hover {
  color: var(--color-primary);
  border-color: var(--color-primary);
}

.color-mode-icon {
  font-size: 14px;
  line-height: 1;
}

@media (max-width: 760px) {
  .color-mode-label {
    display: none;
  }
}

.logout-btn {
  border: 1px solid var(--color-border);
  background: none;
  border-radius: 4px;
  padding: 4px 10px;
  font-size: 12px;
  color: var(--color-text-secondary);
  cursor: pointer;
}

.logout-btn:hover {
  color: var(--color-danger);
  border-color: var(--color-danger);
}

.classic-nav {
  display: none;
}

.mobile-search-link {
  display: none;
}

/* 手机版头部：由 displayMode 驱动，切回电脑版即时恢复完整头部 */
.mobile-header-main {
  height: 50px;
  gap: 8px;
}

.mobile-header-main .logo-img {
  height: 32px;
  max-width: 140px;
}

.mobile-header-main .logo-text {
  font-size: 18px;
}

.mobile-header-main .header-right {
  gap: 8px;
}

.mobile-header-main .mobile-search-link {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  color: var(--color-text-secondary);
  font-size: 15px;
}

.mobile-header-main .search-box,
.mobile-header-main .color-mode-label,
.mobile-header-main .username,
.mobile-header-main .admin-link,
.mobile-header-main .logout-btn {
  display: none;
}
</style>
