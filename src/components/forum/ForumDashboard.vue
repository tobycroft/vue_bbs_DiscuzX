<script setup>
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import api from '@/api'

const dashboard = ref({
  latestThreads: [],
  latestReplies: [],
  hotTopics: [],
  latestImages: [],
})
const loading = ref(true)

const placeholder = `data:image/svg+xml;utf8,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="120"><rect width="200" height="120" fill="#eef1f5"/><text x="100" y="68" font-size="22" fill="#9aa4b2" text-anchor="middle" font-family="sans-serif">图片</text></svg>'
)}`

const formatNum = (value) => Number(value || 0).toLocaleString()

const shortTime = (value) => {
  const text = String(value || '')
  const match = text.match(/(\d{2}-\d{2})[ T](\d{2}:\d{2})/)
  return match ? `${match[1]} ${match[2]}` : text.slice(5, 16) || '—'
}

const withMetric = (rows, kind) =>
  rows.map((row) => ({
    ...row,
    tag: kind === 'reply' ? '回复' : row.typeName,
    metric: kind === 'hot' ? `${formatNum(row.heat)}℃` : `${formatNum(row.replies)} 回复`,
  }))

const panels = computed(() => [
  { key: 'threads', title: '最新主题', icon: '📝', rows: withMetric(dashboard.value.latestThreads, 'thread') },
  { key: 'replies', title: '最新回复', icon: '💬', rows: withMetric(dashboard.value.latestReplies, 'reply') },
  { key: 'hot', title: '热门主题', icon: '🔥', rows: withMetric(dashboard.value.hotTopics, 'hot') },
])

const load = async () => {
  loading.value = true
  try {
    dashboard.value = await api.view.dashboard()
  } catch (error) {
    console.error('看板数据加载失败', error)
  } finally {
    loading.value = false
  }
}

const onImageError = (event) => {
  if (event.target.src !== placeholder) event.target.src = placeholder
}

onMounted(load)
</script>

<template>
  <div class="dashboard-grid">
    <section class="card dash-panel image-panel">
      <div class="block-header">
        <div class="block-title">
          <span class="title-icon">🖼️</span>
          <span>最新图片</span>
        </div>
        <span class="dash-count">{{ dashboard.latestImages.length }} 张</span>
      </div>
      <div class="dash-body">
        <div v-if="loading" class="dash-loading">加载中…</div>
        <div v-else-if="!dashboard.latestImages.length" class="dash-loading">暂无最新图片</div>
        <div v-else class="image-grid">
          <RouterLink
            v-for="image in dashboard.latestImages"
            :key="image.tid"
            :to="`/thread/${image.tid}`"
            class="image-item"
            :title="image.title"
          >
            <img :src="image.url" :alt="image.title" loading="lazy" @error="onImageError" />
            <span class="image-title">{{ image.title }}</span>
          </RouterLink>
        </div>
      </div>
    </section>

    <section v-for="panel in panels" :key="panel.key" class="card dash-panel">
      <div class="block-header">
        <div class="block-title">
          <span class="title-icon">{{ panel.icon }}</span>
          <span>{{ panel.title }}</span>
        </div>
        <span class="dash-count">{{ panel.rows.length }} 条</span>
      </div>
      <div class="dash-body">
        <div v-if="loading" class="dash-loading">加载中…</div>
        <ul v-else class="dash-list">
          <li v-for="(row, index) in panel.rows" :key="row.tid" class="dash-item">
            <span class="dash-rank" :class="{ 'is-top': index < 3 }">{{ index + 1 }}</span>
            <div class="dash-main">
              <div class="dash-title-row">
                <span v-if="row.tag" class="dash-tag">{{ row.tag }}</span>
                <RouterLink :to="`/thread/${row.tid}`" class="dash-title" :title="row.title">
                  {{ row.title }}
                </RouterLink>
              </div>
              <div class="dash-meta">
                <span class="dash-author">{{ row.author || '匿名' }}</span>
                <span>{{ shortTime(row.time) }}</span>
              </div>
            </div>
            <span class="dash-metric">{{ row.metric }}</span>
          </li>
        </ul>
      </div>
    </section>
  </div>
</template>

<style scoped>
.dashboard-grid {
  display: grid;
  grid-template-columns: 1.1fr repeat(3, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 12px;
}

.dash-panel {
  display: flex;
  flex-direction: column;
  min-width: 0;
  margin-bottom: 0;
  overflow: hidden;
}

.dash-panel .block-header {
  height: 38px;
}

.dash-count {
  font-size: 12px;
  font-weight: 400;
  color: rgba(255, 255, 255, 0.8);
}

.dash-body {
  flex: 1;
  min-height: 0;
}

.dash-loading {
  padding: 24px 12px;
  text-align: center;
  color: var(--color-text-light);
  font-size: 13px;
}

.dash-list {
  list-style: none;
  margin: 0;
  padding: 0;
}

.dash-item {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 40px;
  padding: 7px 12px;
  border-bottom: 1px solid var(--color-border-light);
}

.dash-item:last-child {
  border-bottom: none;
}

.dash-item:hover {
  background: #fafcff;
}

.dash-rank {
  width: 18px;
  height: 18px;
  line-height: 18px;
  text-align: center;
  border-radius: 3px;
  background: #eff1f5;
  color: #98a2b3;
  font-size: 11px;
  font-weight: 700;
  flex-shrink: 0;
}

.dash-rank.is-top {
  background: var(--color-primary);
  color: #fff;
}

.dash-main {
  flex: 1;
  min-width: 0;
}

.dash-title-row {
  display: flex;
  align-items: center;
  gap: 5px;
}

.dash-tag {
  flex-shrink: 0;
  padding: 0 4px;
  border: 1px solid #cfe0ff;
  border-radius: 2px;
  color: var(--color-primary);
  font-size: 11px;
  line-height: 16px;
}

.dash-title {
  color: var(--color-text);
  font-size: 13px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dash-title:hover {
  color: var(--color-primary);
}

.dash-meta {
  display: flex;
  gap: 8px;
  margin-top: 2px;
  color: var(--color-text-light);
  font-size: 11px;
}

.dash-author {
  color: var(--color-text-secondary);
}

.dash-metric {
  flex-shrink: 0;
  color: var(--color-text-light);
  font-size: 11px;
}

.image-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  padding: 8px;
}

.image-item {
  position: relative;
  display: block;
  height: 74px;
  border-radius: 4px;
  overflow: hidden;
  background: #eef1f5;
}

.image-item img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.2s;
}

.image-item:hover img {
  transform: scale(1.05);
}

.image-title {
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  padding: 12px 6px 4px;
  background: linear-gradient(transparent, rgba(0, 0, 0, 0.72));
  color: #fff;
  font-size: 11px;
  line-height: 1.3;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

@media (max-width: 1400px) {
  .dashboard-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 720px) {
  .dashboard-grid {
    grid-template-columns: 1fr;
  }
}
</style>
