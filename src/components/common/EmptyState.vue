<template>
  <div class="empty-state">
    <div class="empty-icon">{{ icon }}</div>
    <p class="empty-text">{{ text }}</p>
    <slot />
  </div>
</template>

<script setup>
defineProps({
  text: { type: String, default: '暂无内容' },
  icon: { type: String, default: '📭' },
})
</script>

<style scoped>
.empty-state {
  padding: 48px 16px;
  text-align: center;
  color: var(--color-text-secondary);
}
.empty-icon {
  font-size: 42px;
  margin-bottom: 12px;
}
.empty-text {
  margin: 0;
  font-size: 14px;
}
</style>
