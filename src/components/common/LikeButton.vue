<template>
  <button
    class="like-btn"
    :class="{ liked, disabled: !logined }"
    :title="logined ? '' : '登录后可点赞'"
    @click="toggle"
  >
    <span class="like-icon">{{ liked ? '👍' : '👍🏻' }}</span>
    <span class="like-count">{{ abbrNumber(count) }}</span>
  </button>
</template>

<script setup>
/** 点赞按钮：like_type 1=thread 2=post，item_id 为 tid/pid */
import { ref } from 'vue'
import api from '@/api'
import { useUserStore } from '@/stores/user'
import { abbrNumber } from '@/utils/format'
import { useToast } from './useToast'

const props = defineProps({
  likeType: { type: Number, required: true },
  itemId: { type: [Number, String], required: true },
  liked: { type: Boolean, default: false },
  count: { type: Number, default: 0 },
})
const emit = defineEmits(['update:liked', 'update:count'])

const userStore = useUserStore()
const { toast } = useToast()
const busy = ref(false)
const logined = userStore.isLogin

async function toggle() {
  if (!userStore.isLogin) {
    toast('请先登录', 'warning')
    return
  }
  if (busy.value) return
  busy.value = true
  try {
    if (props.liked) {
      await api.interact.unlike(props.likeType, props.itemId)
      emit('update:liked', false)
      emit('update:count', props.count - 1)
    } else {
      await api.interact.like(props.likeType, props.itemId)
      emit('update:liked', true)
      emit('update:count', props.count + 1)
    }
  } catch (e) {
    toast(e.message || '操作失败', 'error')
  } finally {
    busy.value = false
  }
}
</script>

<style scoped>
.like-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  border: 1px solid var(--color-border);
  background: var(--color-bg-white);
  border-radius: 14px;
  padding: 2px 10px;
  font-size: 12px;
  cursor: pointer;
  color: var(--color-text-secondary);
  transition: all 0.15s;
}
.like-btn:hover:not(.disabled) {
  color: var(--color-primary);
  border-color: var(--color-primary);
}
.like-btn.liked {
  color: var(--color-primary);
  border-color: var(--color-primary);
  background: var(--color-primary-light);
}
.like-btn.disabled {
  cursor: not-allowed;
}
.like-count {
  min-width: 14px;
}
</style>
