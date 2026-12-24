<script setup>
import { pagePerf } from '@/api/request'
import { useSiteStore } from '@/stores/site'

const siteStore = useSiteStore()
const fixed = (value) => Number(value || 0).toFixed(4)
</script>

<template>
  <footer class="site-footer">
    <div class="container footer-inner">
      <div v-if="siteStore.siteFooter" class="copyright">{{ siteStore.siteFooter }}</div>
      <div class="perf-info">
        处理时间 {{ fixed(pagePerf.processTime) }} 秒 · SQL 执行 {{ fixed(pagePerf.sqlTime) }} 秒
      </div>
    </div>
  </footer>
</template>

<style scoped>
.site-footer {
  background: var(--color-bg-white);
  border-top: 1px solid var(--color-border);
  margin-top: 20px;
  padding: 20px 0 28px;
  color: var(--color-text-secondary);
  font-size: 12px;
}

.footer-inner {
  position: relative;
  text-align: center;
}

.copyright {
  white-space: pre-line;
  line-height: 1.8;
}

.perf-info {
  position: absolute;
  right: 0;
  bottom: -10px;
  color: var(--color-text-light);
  font-size: 11px;
  white-space: nowrap;
}

@media (max-width: 720px) {
  .perf-info {
    position: static;
    display: block;
    text-align: center;
    margin-top: 6px;
  }
}
</style>
