<template>
  <div class="tabs">
    <button
      v-for="tab in tabs"
      :key="tab.value"
      class="tab-item"
      :class="{ active: tab.value === modelValue }"
      @click="emit('update:modelValue', tab.value)"
    >
      {{ tab.label }}
      <span v-if="tab.count !== undefined" class="tab-count">{{ tab.count }}</span>
    </button>
  </div>
</template>

<script setup>
defineProps({
  tabs: { type: Array, required: true }, // [{ value, label, count? }]
  modelValue: { type: [String, Number], default: '' },
})
const emit = defineEmits(['update:modelValue'])
</script>

<style scoped>
.tabs {
  display: flex;
  gap: 4px;
  border-bottom: 2px solid var(--color-border-light);
}
.tab-item {
  border: none;
  background: none;
  padding: 8px 14px;
  font-size: 14px;
  cursor: pointer;
  color: var(--color-text-secondary);
  border-bottom: 2px solid transparent;
  margin-bottom: -2px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.tab-item.active {
  color: var(--color-primary);
  border-bottom-color: var(--color-primary);
  font-weight: 500;
}
.tab-count {
  background: var(--color-border-light);
  border-radius: 8px;
  font-size: 11px;
  padding: 0 6px;
}
</style>
