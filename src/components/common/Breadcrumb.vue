<template>
  <nav class="breadcrumb">
    <template v-for="(item, i) in items" :key="i">
      <router-link v-if="item.to" :to="item.to" class="crumb-link">{{ item.label }}</router-link>
      <span v-else class="crumb-current">{{ item.label }}</span>
      <span v-if="i < items.length - 1" class="crumb-sep">›</span>
    </template>
  </nav>
</template>

<script setup>
defineProps({
  items: { type: Array, required: true }, // [{ label, to? }]
})
</script>

<style scoped>
.breadcrumb {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  padding: 8px 0;
  color: var(--color-text-secondary);
  flex-wrap: wrap;
}
.crumb-link {
  color: var(--color-primary);
}
.crumb-link:hover {
  text-decoration: underline;
}
.crumb-current {
  color: var(--color-text);
}
.crumb-sep {
  color: var(--color-text-light);
}
</style>
