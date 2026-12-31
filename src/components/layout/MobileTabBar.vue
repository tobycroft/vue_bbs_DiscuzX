<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useUserStore } from '@/stores/user'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()

const tabs = computed(() => [
  { key: 'home', label: '首页', icon: 'fa-house', active: route.path === '/', to: '/' },
  { key: 'search', label: '搜索', icon: 'fa-magnifying-glass', active: route.name === 'Search', to: { name: 'Search' } },
  { key: 'post', label: '发帖', icon: 'fa-pen-to-square', active: route.name === 'PostThread', to: { name: 'PostThread' }, requiresAuth: true },
  {
    key: 'notifications',
    label: '通知',
    icon: 'fa-bell',
    active: route.name === 'Notifications',
    to: { name: 'Notifications' },
    requiresAuth: true,
    badge: userStore.unreadNotify,
  },
  { key: 'me', label: '我的', icon: 'fa-user', active: route.path.startsWith('/user') || route.path.startsWith('/space'), to: { name: 'UserCenter' }, requiresAuth: true },
])

function go(tab) {
  if (tab.requiresAuth && !userStore.isLogin) {
    router.push({ name: 'Login', query: { redirect: router.resolve(tab.to).fullPath } })
    return
  }
  router.push(tab.to)
}
</script>

<template>
  <nav class="mobile-tabbar" aria-label="底部导航">
    <button
      v-for="tab in tabs"
      :key="tab.key"
      type="button"
      class="tabbar-item"
      :class="{ active: tab.active }"
      @click="go(tab)"
    >
      <span class="tabbar-icon">
        <i class="fa-solid" :class="tab.icon"></i>
        <span v-if="tab.badge > 0" class="tabbar-badge">{{ tab.badge > 99 ? '99+' : tab.badge }}</span>
      </span>
      <span class="tabbar-label">{{ tab.label }}</span>
    </button>
  </nav>
</template>

<style scoped>
.mobile-tabbar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 120;
  display: flex;
  height: 54px;
  background: var(--color-bg-white);
  border-top: 1px solid var(--color-border);
  padding-bottom: env(safe-area-inset-bottom, 0px);
}

.tabbar-item {
  flex: 1;
  border: none;
  background: transparent;
  color: var(--color-text-secondary);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  font-size: 11px;
  cursor: pointer;
  padding: 4px 0;
}

.tabbar-item.active {
  color: var(--color-primary);
}

.tabbar-icon {
  position: relative;
  font-size: 18px;
  line-height: 1;
}

.tabbar-badge {
  position: absolute;
  top: -5px;
  right: -10px;
  min-width: 14px;
  height: 14px;
  padding: 0 3px;
  border-radius: 7px;
  background: var(--color-danger);
  color: #fff;
  font-size: 10px;
  line-height: 14px;
  text-align: center;
}

.tabbar-label {
  white-space: nowrap;
}
</style>
