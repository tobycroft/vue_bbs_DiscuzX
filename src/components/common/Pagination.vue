<template>
  <div class="pagination">
    <button class="pg-btn" :disabled="current <= 1" @click="go(current - 1)">上一页</button>
    <button
      v-for="p in pages"
      :key="p"
      class="pg-btn"
      :class="{ active: p === current, gap: p === '…' }"
      :disabled="p === '…'"
      @click="p !== '…' && go(p)"
    >
      {{ p }}
    </button>
    <button class="pg-btn" :disabled="current >= total" @click="go(current + 1)">下一页</button>
    <span class="pg-total">共 {{ total }} 页</span>
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  current: { type: Number, default: 1 },
  total: { type: Number, default: 1 },
  maxShow: { type: Number, default: 7 },
})
const emit = defineEmits(['change'])

const pages = computed(() => {
  const { current, total, maxShow } = props
  if (total <= maxShow) return Array.from({ length: total }, (_, i) => i + 1)
  const set = new Set([1, total, current, current - 1, current + 1])
  const arr = [...set].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b)
  const out = []
  let prev = 0
  for (const p of arr) {
    if (prev && p - prev > 1) out.push('…')
    out.push(p)
    prev = p
  }
  return out
})

function go(p) {
  if (p >= 1 && p <= props.total && p !== props.current) emit('change', p)
}
</script>

<style scoped>
.pagination {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 16px 0;
}
.pg-btn {
  min-width: 34px;
  height: 32px;
  padding: 0 10px;
  border: 1px solid var(--color-border);
  background: var(--color-bg-white);
  border-radius: 3px;
  cursor: pointer;
  font-size: 13px;
  color: var(--color-text);
}
.pg-btn:hover:not(:disabled) {
  color: var(--color-primary);
  border-color: var(--color-primary);
}
.pg-btn.active {
  background: var(--color-primary);
  border-color: var(--color-primary);
  color: #fff;
}
.pg-btn:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}
.pg-btn.gap {
  border: none;
  background: none;
}
.pg-total {
  color: var(--color-text-secondary);
  font-size: 13px;
  margin-left: 6px;
}
</style>
