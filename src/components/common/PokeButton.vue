<template>
  <button class="poke-btn" :class="{ poked }" @click="poke">
    <span>👋</span>
    <span>{{ poked ? '已打过招呼' : '打招呼' }}</span>
  </button>
</template>

<script setup>
/** 打招呼（poke）：一个用户对另一用户只保留最新一条 */
import { ref } from 'vue'
import api from '@/api'
import { useUserStore } from '@/stores/user'
import { useToast } from './useToast'

const props = defineProps({
  uid: { type: [Number, String], required: true },
  poked: { type: Boolean, default: false },
})
const emit = defineEmits(['update:poked'])
const userStore = useUserStore()
const { toast } = useToast()
const busy = ref(false)

async function poke() {
  if (!userStore.isLogin) {
    toast('请先登录', 'warning')
    return
  }
  if (Number(props.uid) === userStore.uid) {
    toast('不能和自己打招呼哦', 'info')
    return
  }
  if (busy.value) return
  busy.value = true
  try {
    await api.interact.poke(props.uid)
    emit('update:poked', true)
    toast('招呼已发出 👋', 'success')
  } catch (e) {
    toast(e.message || '操作失败', 'error')
  } finally {
    busy.value = false
  }
}
</script>

<style scoped>
.poke-btn {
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
.poke-btn:hover {
  color: var(--color-success);
  border-color: var(--color-success);
}
.poke-btn.poked {
  color: var(--color-text-light);
  cursor: default;
}
</style>
