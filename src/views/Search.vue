<template>
  <div class="search-page container">
    <div class="search-head card">
      <SearchBar :fid="fid" :placeholder="fid ? '搜索本版块主题…' : '搜索全站主题…'" class="search-main" />
      <Tabs
        v-if="!fid"
        v-model="scope"
        :tabs="[{ value: 'forum', label: '版块内搜索（全站搜索即将上线）' }]"
        class="search-tabs"
      />
    </div>

    <div class="search-result card">
      <Loading v-if="loading" />
      <template v-else>
        <EmptyState v-if="!results.length && searched" text="没有找到相关主题" />
        <EmptyState v-if="!searched" text="输入关键词开始搜索" />
        <ul v-else class="result-list">
          <li v-for="t in results" :key="t.tid" class="result-row">
            <TopicTypeTag :sticky="t.displayorder || 0" :digest="t.digest || 0" />
            <router-link :to="`/thread/${t.tid}`" class="result-title">{{ t.title }}</router-link>
            <span class="result-forum">{{ t.forum_name }}</span>
            <span class="result-time">{{ relativeTime(t.lastpost || t.dateline) }}</span>
          </li>
        </ul>
      </template>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import api from '@/api'
import { relativeTime } from '@/utils/format'
import SearchBar from '@/components/common/SearchBar.vue'
import Tabs from '@/components/common/Tabs.vue'
import TopicTypeTag from '@/components/common/TopicTypeTag.vue'
import Loading from '@/components/common/Loading.vue'
import EmptyState from '@/components/common/EmptyState.vue'

const route = useRoute()
const router = useRouter()

const fid = ref(Number(route.query.fid) || '')
const scope = ref('forum')
const keyword = ref(String(route.query.keyword || ''))
const results = ref([])
const loading = ref(false)
const searched = ref(false)

onMounted(() => {
  if (route.query.keyword) doSearch()
})

watch(
  () => route.query,
  (q) => {
    fid.value = Number(q.fid) || ''
    keyword.value = String(q.keyword || '')
    if (q.keyword) doSearch()
  },
)

async function doSearch() {
  loading.value = true
  searched.value = true
  try {
    let list
    if (fid.value) {
      const data = await api.search.forum(fid.value, keyword.value)
      list = data?.list || data || []
    } else {
      // 全站搜索待搜索引擎接入；暂回退到版块内接口聚合提示
      list = []
    }
    results.value = list
  } catch {
    results.value = []
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.search-page {
  padding: 20px 12px;
}
.search-head {
  padding: 16px;
}
.search-main {
  max-width: 520px;
}
.search-tabs {
  margin-top: 12px;
}
.search-result {
  padding: 16px;
  min-height: 300px;
}
.result-list {
  list-style: none;
  margin: 0;
  padding: 0;
}
.result-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 0;
  border-bottom: 1px solid var(--color-border-light);
}
.result-title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.result-forum {
  font-size: 12px;
  color: var(--color-text-secondary);
  flex-shrink: 0;
}
.result-time {
  font-size: 12px;
  color: var(--color-text-light);
  flex-shrink: 0;
}
</style>
