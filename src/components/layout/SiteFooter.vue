<script setup>
import { pagePerf } from '@/api/request'
import { useSiteStore } from '@/stores/site'

const siteStore = useSiteStore()
const fixed = (value) => Number(value || 0).toFixed(4)
const displayOptions = [
  { mode: 'mobile', label: '手机版' },
  { mode: 'desktop', label: '电脑版' },
  { mode: 'auto', label: '跟随设备' },
]
</script>

<template>
  <footer class="site-footer">
    <div class="container footer-inner">
      <div class="display-mode-switch" role="group" aria-label="界面版本切换">
        <span class="switch-label">界面版本</span>
        <button
          v-for="item in displayOptions"
          :key="item.mode"
          type="button"
          class="switch-btn"
          :class="{ active: siteStore.displayMode === item.mode }"
          :aria-pressed="siteStore.displayMode === item.mode"
          @click="siteStore.setDisplayMode(item.mode)"
        >{{ item.label }}</button>
      </div>
      <div v-if="siteStore.siteFooter" class="copyright">{{ siteStore.siteFooter }}</div>
      <a
        v-if="siteStore.siteIcp"
        class="icp-link"
        href="https://beian.miit.gov.cn/"
        target="_blank"
        rel="nofollow noopener"
      >{{ siteStore.siteIcp }}</a>
      <div class="perf-info">
        <RouterLink class="guestbook-link" to="/guestbook">站长留言板</RouterLink> ·
        <a class="guestbook-link" href="/sitemap.html">站点地图</a> ·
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

.display-mode-switch {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 6px;
  margin-bottom: 12px;
  border: 1px solid var(--color-border);
  border-radius: 6px;
  background: var(--color-bg-light);
}

.switch-label {
  padding: 0 6px;
  color: var(--color-text-secondary);
  font-size: 12px;
}

.switch-btn {
  border: 1px solid transparent;
  border-radius: 4px;
  background: transparent;
  color: var(--color-text-secondary);
  padding: 4px 10px;
  font-size: 12px;
  cursor: pointer;
}

.switch-btn:hover {
  color: var(--color-primary);
}

.switch-btn.active {
  background: var(--color-primary);
  color: #fff;
}

.copyright {
  white-space: pre-line;
  line-height: 1.8;
}

.icp-link {
  display: inline-block;
  margin-top: 4px;
  color: var(--color-text-secondary);
  text-decoration: none;
}
.icp-link:hover {
  text-decoration: underline;
}

.perf-info {
  position: absolute;
  right: 0;
  bottom: -10px;
  color: var(--color-text-light);
  font-size: 11px;
  white-space: nowrap;
}

.guestbook-link {
  color: var(--color-primary);
  text-decoration: none;
}
.guestbook-link:hover {
  text-decoration: underline;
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
