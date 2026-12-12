<template>
  <button class="fav-btn" :class="{ fav }" @click="toggle">
    <span>{{ fav ? '⭐' : '☆' }}</span>
    <span>{{ fav ? '已收藏' : '收藏' }}</span>
  </button>
</template>

<script setup>
/** 收藏按钮：fav_type 1=thread */
import { ref } from 'vue'
import api from '@/api'
import { useUserStore } from '@/stores/user'
import { useToast } from './useToast'

const props = defineProps({
  favType: { type: Number, default: 1 },
  itemId: { type: [Number, String], required: true },
  fav: { type: Boolean, default: false },
})
const emit = defineEmits(['update:fav'])
const userStore = useUserStore()
const { toast } = useToast()
const busy = ref(false)

async function toggle() {
  if (!userStore.isLogin) {
    toast('请先登录', 'warning')
    return
  }
  if (busy.value) return
  busy.value = true
  try {
    if (props.fav) {
      await api.interact.unfavorite(props.favType, props.itemId)
      emit('update:fav', false)
      toast('已取消收藏', 'success')
    } else {
      await api.interact.favorite(props.favType, props.itemId)
      emit('update:fav', true)
      toast('收藏成功', 'success')
    }
  } catch (e) {
    toast(e.message || '操作失败', 'error')
  } finally {
    busy.value = false
  }
}
</script>

<style scoped>
.fav-btn {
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
}
.fav-btn:hover {
  color: var(--color-warning);
  border-color: var(--color-warning);
}
.fav-btn.fav {
  color: var(--color-warning);
  border-color: var(--color-warning);
}
</style>
