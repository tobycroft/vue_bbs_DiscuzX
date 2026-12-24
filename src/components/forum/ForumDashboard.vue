<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import api from '@/api'

const dashboard = ref({
  latestThreads: [],
  latestReplies: [],
  hotTopics: [],
  latestImages: [],
})
const loading = ref(true)
const activeImage = ref(0)
let carouselTimer = null

const placeholder = `data:image/svg+xml;utf8,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500"><rect width="800" height="500" fill="#eef1f5"/><text x="400" y="265" font-size="36" fill="#9aa4b2" text-anchor="middle" font-family="sans-serif">图片</text></svg>'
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

const currentImage = computed(() => dashboard.value.latestImages[activeImage.value] || null)

const goImage = (index) => {
  const len = dashboard.value.latestImages.length
  if (!len) return
  activeImage.value = ((index % len) + len) % len
}

const nextImage = () => goImage(activeImage.value + 1)
const prevImage = () => goImage(activeImage.value - 1)

const clearCarousel = () => {
  if (carouselTimer) clearInterval(carouselTimer)
  carouselTimer = null
}

const startCarousel = () => {
  clearCarousel()
  carouselTimer = setInterval(nextImage, 4000)
}

const load = async () => {
  loading.value = true
  try {
    dashboard.value = await api.view.dashboard()
    goImage(0)
  } catch (error) {
    console.error('看板数据加载失败', error)
  } finally {
    loading.value = false
  }
}

const onImageError = (event) => {
  if (event.target.src !== placeholder) event.target.src = placeholder
}

onMounted(() => {
  load()
  startCarousel()
})

onUnmounted(clearCarousel)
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
      <div
        class="dash-body carousel-body"
        @mouseenter="clearCarousel"
        @mouseleave="startCarousel"
      >
        <div v-if="loading" class="dash-loading">加载中…</div>
        <div v-else-if="!currentImage" class="dash-loading">暂无最新图片</div>
        <div v-else class="carousel-stage">
          <RouterLink :to="`/thread/${currentImage.tid}`" class="carousel-link" :title="currentImage.title">
            <img :src="currentImage.url" :alt="currentImage.title" @error="onImageError" />
            <span class="carousel-counter">{{ activeImage + 1 }} / {{ dashboard.latestImages.length }}</span>
            <span class="carousel-caption">{{ currentImage.title }}</span>
          </RouterLink>
          <button type="button" class="carousel-arrow prev" aria-label="上一张" @click.stop="prevImage">‹</button>
          <button type="button" class="carousel-arrow next" aria-label="下一张" @click.stop="nextImage">›</button>
          <div class="carousel-dots">
            <button
              v-for="(image, index) in dashboard.latestImages"
              :key="image.tid"
              type="button"
              class="carousel-dot"
              :class="{ active: index === activeImage }"
              :aria-label="`第 ${index + 1} 张`"
              @click.stop="goImage(index)"
            />
          </div>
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
  background: var(--color-surface-hover);
}

.dash-rank {
  width: 18px;
  height: 18px;
  line-height: 18px;
  text-align: center;
  border-radius: 3px;
  background: var(--color-surface-muted);
  color: var(--color-text-light);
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
  border: 1px solid var(--color-border-primary-soft);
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

.carousel-body {
  display: flex;
}

.carousel-stage {
  position: relative;
  flex: 1;
  /* 高度由同一 grid 行的列表列决定（列表条数即行数），不设固定高度。
     内部元素绝对定位，避免撑高轮播；宽度填满、超出部分由 cover 裁剪。 */
  min-height: 0;
  background: #0f172a;
  overflow: hidden;
}

.carousel-link {
  position: absolute;
  inset: 0;
  display: block;
}

.carousel-link img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.carousel-counter {
  position: absolute;
  top: 10px;
  right: 10px;
  padding: 2px 8px;
  border-radius: 10px;
  background: rgba(0, 0, 0, 0.55);
  color: #fff;
  font-size: 11px;
}

.carousel-caption {
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  padding: 28px 12px 10px;
  background: linear-gradient(transparent, rgba(0, 0, 0, 0.78));
  color: #fff;
  font-size: 13px;
  line-height: 1.4;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.carousel-arrow {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  width: 32px;
  height: 48px;
  border: none;
  background: rgba(0, 0, 0, 0.42);
  color: #fff;
  font-size: 28px;
  line-height: 1;
  cursor: pointer;
  transition: background 0.2s;
}

.carousel-arrow:hover {
  background: rgba(0, 0, 0, 0.7);
}

.carousel-arrow.prev {
  left: 0;
  border-radius: 0 4px 4px 0;
}

.carousel-arrow.next {
  right: 0;
  border-radius: 4px 0 0 4px;
}

.carousel-dots {
  position: absolute;
  bottom: 46px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  gap: 5px;
  max-width: 80%;
  overflow: hidden;
}

.carousel-dot {
  width: 7px;
  height: 7px;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.5);
  cursor: pointer;
  transition: background 0.2s, transform 0.2s;
}

.carousel-dot.active {
  background: var(--color-bg-white);
  transform: scale(1.3);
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
