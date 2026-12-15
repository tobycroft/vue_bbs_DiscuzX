<script setup>
import { computed, onMounted } from 'vue'
import { useSiteStore } from '@/stores/site'
import AnnouncementBar from '../components/forum/AnnouncementBar.vue'
import ForumDashboard from '../components/forum/ForumDashboard.vue'
import ForumSectionList from '../components/forum/ForumSectionList.vue'

const siteStore = useSiteStore()
onMounted(async () => {
  // 统计行每次回首页都刷新一次（服务端有 Redis 缓存，代价很低）。
  if (siteStore.loaded) {
    siteStore.refreshStats()
  } else {
    await siteStore.load()
  }
})

// Discuz 风格统计行：今日 / 昨日 / 帖子 / 会员 / 欢迎新会员
const stats = computed(() => siteStore.stats)
</script>

<template>
  <div class="forum-index container">
    <ForumDashboard />
    <AnnouncementBar />
    <ForumSectionList />

    <div v-if="stats" class="card forum-stats-line">
      <span class="stat-item">今日: <em>{{ stats.todayPosts }}</em></span>
      <span class="stat-sep">|</span>
      <span class="stat-item">昨日: <em>{{ stats.yesterdayPosts }}</em></span>
      <span class="stat-sep">|</span>
      <span class="stat-item">帖子: <em>{{ stats.posts }}</em></span>
      <span class="stat-sep">|</span>
      <span class="stat-item">会员: <em>{{ stats.members }}</em></span>
      <span class="stat-sep">|</span>
      <span class="stat-item">欢迎新会员: <em class="stat-newest">{{ stats.newestMember || '—' }}</em></span>
    </div>
  </div>
</template>

<style scoped>
.forum-index {
  padding-top: 16px;
  padding-bottom: 8px;
}

.forum-stats-line {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 12px;
  padding: 9px 14px;
  font-size: 12px;
  color: var(--color-text-secondary);
}

.stat-item em {
  font-style: normal;
  font-weight: 600;
  color: var(--color-primary);
}

.stat-newest {
  font-weight: 400;
}

.stat-sep {
  color: var(--color-border);
}
</style>
