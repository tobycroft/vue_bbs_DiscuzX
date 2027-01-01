<template>
  <div class="notify-page container">
    <div class="notify-main card">
      <div class="notify-head">
        <h3>通知中心</h3>
        <button class="mark-all" @click="markAll">全部已读</button>
      </div>
      <Loading v-if="loading" />
      <EmptyState v-else-if="!list.length" text="暂无通知" />
      <template v-else>
        <NotificationItem v-for="n in list" :key="n.id" :item="n" @read="onRead" />
        <div class="load-more" v-if="hasMore">
          <button class="mark-all" @click="loadMore">加载更多</button>
        </div>
      </template>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, watch } from 'vue'
import api from '@/api'
import { useUserStore } from '@/stores/user'
import Loading from '@/components/common/Loading.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import NotificationItem from '@/components/common/NotificationItem.vue'
import { useToast } from '@/components/common/useToast'

const userStore = useUserStore()
const { toast } = useToast()

const list = ref([])
const loading = ref(true)
const hasMore = ref(false)

onMounted(load)
// SSE 收到新通知时自动刷新列表，无需手动刷新页面。
watch(() => userStore.notificationTick, () => load())

async function load() {
  loading.value = true
  try {
    const data = await api.user.notifications()
    list.value = data?.list || data || []
    hasMore.value = list.value.length >= 20
  } finally {
    loading.value = false
  }
}

function loadMore() {
  load()
}

function onRead(id) {
  const it = list.value.find((n) => n.id === id)
  if (it) it.is_read = 1
  userStore.unreadNotify = Math.max(0, userStore.unreadNotify - 1)
}

async function markAll() {
  try {
    await api.user.notifyReadAll()
    list.value.forEach((n) => (n.is_read = 1))
    userStore.unreadNotify = 0
    toast('已全部标记为已读', 'success')
  } catch (e) {
    toast(e.message || '操作失败', 'error')
  }
}
</script>

<style scoped>
.notify-page {
  padding: 20px 12px;
  max-width: 720px;
  margin: 0 auto;
  width: 100%;
}
.notify-main {
  padding: 16px;
}
.notify-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}
.notify-head h3 {
  margin: 0;
  font-size: 16px;
}
.mark-all {
  border: 1px solid var(--color-border);
  background: none;
  border-radius: 4px;
  padding: 5px 14px;
  font-size: 13px;
  cursor: pointer;
  color: var(--color-text-secondary);
}
.mark-all:hover {
  color: var(--color-primary);
  border-color: var(--color-primary);
}
.load-more {
  text-align: center;
  padding-top: 12px;
}
</style>
