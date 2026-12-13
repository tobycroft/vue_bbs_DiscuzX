<script setup>
import { pagePerf } from '@/api/request'
import { useSiteStore } from '@/stores/site'

const siteStore = useSiteStore()
const fixed = (value) => Number(value || 0).toFixed(4)
</script>

<template>
  <footer class="site-footer">
    <div class="container footer-inner">
      <div class="copyright">
        <p>Copyright © 2001-2026 {{ siteStore.siteName }}. All Rights Reserved.</p>
        <p class="powered">
          Powered by <a href="https://github.com/tobycroft/go_bbs_DiscuzX" target="_blank" rel="noopener">Go DiscuzX</a>
          &nbsp;|&nbsp; <a href="https://github.com/tobycroft/vue_bbs_DiscuzX" target="_blank" rel="noopener">Vue 前端项目</a>
        </p>
      </div>
      <div class="perf-info">
        处理时间 {{ fixed(pagePerf.processTime) }} 秒 · SQL 执行 {{ fixed(pagePerf.sqlTime) }} 秒
      </div>
    </div>
  </footer>
</template>

<style scoped>
.site-footer {
  background: #fff;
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

.copyright p {
  line-height: 1.8;
}

.powered a {
  color: var(--color-primary);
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
