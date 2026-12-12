<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { topNav, subNav } from '../../mock'
import { useUserStore } from '@/stores/user'
import Avatar from '@/components/common/Avatar.vue'

const router = useRouter()
const userStore = useUserStore()
const isLogin = userStore.isLogin
const quickOpen = ref(false)
const keyword = ref('')

function toggleQuick() {
  quickOpen.value = !quickOpen.value
}

function doSearch() {
  const kw = keyword.value.trim()
  if (kw) router.push({ name: 'Search', query: { keyword: kw } })
}

async function doLogout() {
  userStore.logout()
  router.push('/')
}
</script>

<template>
  <header class="site-header">
    <div class="container header-main">
      <div class="logo">
        <a href="/">
          <span class="logo-text">Discuz<span class="logo-x">X</span></span>
          <span class="logo-sub">社区</span>
        </a>
      </div>

      <nav class="main-nav">
        <a
          v-for="item in topNav"
          :key="item.name"
          :href="item.href"
          class="nav-item"
          :class="{ active: item.active }"
        >
          {{ item.name }}
        </a>
      </nav>

      <div class="header-right">
        <form class="search-box" @submit.prevent="doSearch">
          <input v-model="keyword" type="text" class="search-input" placeholder="搜索帖子、用户、版块" />
          <button type="submit" class="search-btn">搜索</button>
        </form>

        <div class="user-area" v-if="!isLogin">
          <router-link :to="{ name: 'Login' }" class="link-login">登录</router-link>
          <router-link :to="{ name: 'Register' }" class="link-register">注册</router-link>
        </div>
        <div class="user-area logged" v-else>
          <router-link :to="`/space/${userStore.uid}`" class="me-link">
            <Avatar :url="userStore.avatarUrl" :name="userStore.username" size="sm" />
            <span class="username">{{ userStore.username }}</span>
          </router-link>
          <router-link :to="{ name: 'Notifications' }" class="icon-msg" title="通知">
            🔔
            <span v-if="userStore.unreadNotify > 0" class="msg-badge">{{ userStore.unreadNotify > 99 ? '99+' : userStore.unreadNotify }}</span>
          </router-link>
          <button class="logout-btn" @click="doLogout">退出</button>
        </div>

        <div class="quick-nav" @click="toggleQuick">
          <span class="quick-label">快捷导航</span>
          <span class="quick-arrow" :class="{ open: quickOpen }">▾</span>
          <transition name="fade">
            <div class="quick-dropdown" v-if="quickOpen" @click.stop>
              <a v-for="item in subNav" :key="item.name" :href="item.href">{{ item.name }}</a>
            </div>
          </transition>
        </div>
      </div>
    </div>
  </header>
</template>

<style scoped>
.site-header {
  background: #fff;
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
  gap: 24px;
}

.logo a {
  display: flex;
  align-items: baseline;
  gap: 4px;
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

.main-nav {
  display: flex;
  gap: 4px;
  flex: 1;
}

.nav-item {
  padding: 0 14px;
  height: var(--header-height);
  display: inline-flex;
  align-items: center;
  color: var(--color-text);
  font-size: 15px;
  border-bottom: 2px solid transparent;
  margin-bottom: -2px;
}

.nav-item:hover {
  color: var(--color-primary);
}

.nav-item.active {
  color: var(--color-primary);
  border-bottom-color: var(--color-primary);
  font-weight: 600;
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
  width: 260px;
}

.search-input {
  flex: 1;
  border: none;
  outline: none;
  padding: 6px 10px;
  font-size: 13px;
  background: #f7f8fa;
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

.user-area.logged {
  gap: 8px;
}

.avatar {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: linear-gradient(135deg, var(--color-primary), #7fb3ff);
  display: inline-block;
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

.quick-nav {
  position: relative;
  cursor: pointer;
  font-size: 13px;
  color: var(--color-text);
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 6px 10px;
  border: 1px solid var(--color-border);
  border-radius: 4px;
  user-select: none;
}

.quick-arrow {
  transition: transform 0.2s;
  font-size: 10px;
}

.quick-arrow.open {
  transform: rotate(180deg);
}

.quick-dropdown {
  position: absolute;
  right: 0;
  top: calc(100% + 4px);
  background: #fff;
  border: 1px solid var(--color-border);
  border-radius: 4px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
  min-width: 120px;
  padding: 4px 0;
  z-index: 200;
}

.quick-dropdown a {
  display: block;
  padding: 8px 14px;
  color: var(--color-text);
  font-size: 13px;
}

.quick-dropdown a:hover {
  background: var(--color-primary-light);
  color: var(--color-primary);
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.15s;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>