<template>
  <div class="user-card" @mouseenter="load" v-if="visible">
    <div class="uc-top">
      <Avatar :url="info?.avatar_url" :name="info?.username || name" size="lg" />
      <div class="uc-info">
        <router-link class="uc-name" :to="`/space/${uid}`">{{ info?.username || name }}</router-link>
        <span class="uc-group">{{ info?.group_name || '用户' }}</span>
      </div>
    </div>
    <div class="uc-stats" v-if="info">
      <div class="uc-stat"><b>{{ abbrNumber(info.threads ?? 0) }}</b><span>主题</span></div>
      <div class="uc-stat"><b>{{ abbrNumber(info.replies ?? 0) }}</b><span>回复</span></div>
      <div class="uc-stat"><b>{{ abbrNumber(info.credits ?? 0) }}</b><span>积分</span></div>
    </div>
    <div class="uc-actions" v-if="info && Number(uid) !== userStore.uid">
      <PokeButton :uid="uid" />
      <button class="uc-friend" @click="addFriend">+ 好友</button>
    </div>
  </div>
</template>

<script setup>
/**
 * 悬停用户卡片：展示资料 + 打招呼 / 加好友。
 * 用 <UserCardTrigger> 包裹触发元素更简单——直接在父组件用 v-show 控制 visible。
 */
import { ref } from 'vue'
import api from '@/api'
import { useUserStore } from '@/stores/user'
import { abbrNumber } from '@/utils/format'
import { useToast } from './useToast'
import Avatar from './Avatar.vue'
import PokeButton from './PokeButton.vue'

const props = defineProps({
  uid: { type: [Number, String], required: true },
  name: { type: String, default: '' },
  visible: { type: Boolean, default: false },
})
const userStore = useUserStore()
const { toast } = useToast()
const info = ref(null)
const loaded = ref(false)

async function load() {
  if (loaded.value) return
  loaded.value = true
  try {
    info.value = await api.user.info(props.uid)
  } catch {
    /* 静默：卡片仍显示用户名 */
  }
}

async function addFriend() {
  try {
    await api.interact.friendApply(props.uid)
    toast('好友申请已发送', 'success')
  } catch (e) {
    toast(e.message || '发送失败', 'error')
  }
}
</script>

<style scoped>
.user-card {
  position: absolute;
  top: 100%;
  left: 0;
  z-index: 500;
  width: 240px;
  background: var(--color-bg-white);
  border: 1px solid var(--color-border);
  border-radius: 6px;
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.12);
  padding: 12px;
}
.uc-top {
  display: flex;
  gap: 10px;
  align-items: center;
}
.uc-name {
  font-weight: 600;
  font-size: 14px;
}
.uc-group {
  display: block;
  font-size: 12px;
  color: var(--color-text-secondary);
  margin-top: 2px;
}
.uc-stats {
  display: flex;
  margin-top: 10px;
  padding: 8px 0;
  border-top: 1px solid var(--color-border-light);
  border-bottom: 1px solid var(--color-border-light);
}
.uc-stat {
  flex: 1;
  text-align: center;
}
.uc-stat b {
  display: block;
  font-size: 14px;
}
.uc-stat span {
  font-size: 11px;
  color: var(--color-text-secondary);
}
.uc-actions {
  display: flex;
  gap: 8px;
  margin-top: 10px;
}
.uc-friend {
  flex: 1;
  border: 1px solid var(--color-border);
  background: var(--color-primary-light);
  color: var(--color-primary);
  border-radius: 14px;
  font-size: 12px;
  cursor: pointer;
  padding: 2px 10px;
}
</style>
