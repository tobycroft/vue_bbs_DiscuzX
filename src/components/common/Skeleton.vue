<template>
  <div class="skeleton-card">
    <div class="sk sk-avatar" v-if="avatar" />
    <div class="sk-lines">
      <div class="sk sk-line w60" />
      <div class="sk sk-line w90" />
      <div class="sk sk-line w40" />
    </div>
  </div>
</template>

<script setup>
defineProps({ avatar: { type: Boolean, default: true } })
</script>

<style scoped>
.skeleton-card {
  display: flex;
  gap: 12px;
  padding: 14px;
  background: var(--color-bg-white);
  border: 1px solid var(--color-border);
  border-radius: 4px;
  margin-bottom: 10px;
}
.sk {
  position: relative;
  overflow: hidden;
  background: var(--color-border-light);
  border-radius: 4px;
}
.sk::after {
  content: '';
  position: absolute;
  inset: 0;
  transform: translateX(-100%);
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.6), transparent);
  animation: shimmer 1.4s infinite;
}
@keyframes shimmer {
  100% { transform: translateX(100%); }
}
.sk-avatar {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  flex-shrink: 0;
}
.sk-lines {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.sk-line { height: 14px; }
.w60 { width: 60%; }
.w90 { width: 90%; }
.w40 { width: 40%; }
</style>
