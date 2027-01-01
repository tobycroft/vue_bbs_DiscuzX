<template>
  <div class="search-page container">
    <div class="search-head card">
      <SearchBar :fid="fid" :placeholder="fid ? '搜索本版块主题…' : '搜索全站主题…'" class="search-main" />
      <div class="search-scope">{{ fid ? '当前版块内搜索' : '全站主题搜索' }}</div>
    </div>

    <Modal v-model:visible="showTurnstile" title="人机验证" width="420px" :mask-close="false">
      <p class="verify-tip">请完成下方人机验证后继续搜索</p>
      <TurnstileField v-if="showTurnstile" @verified="onVerified" />
    </Modal>

    <div class="search-result card">
      <Loading v-if="loading" />
      <template v-else>
        <div v-if="error" class="search-error">{{ error }}</div>
        <EmptyState v-else-if="!searched" text="输入关键词开始搜索" />
        <EmptyState v-else-if="!results.length" text="没有找到相关主题" />
        <template v-else>
          <ul class="result-list">
            <li v-for="t in results" :key="t.tid" class="result-row">
              <div class="result-main">
                <RouterLink :to="`/thread/${t.tid}`" class="result-title">{{ t.title }}</RouterLink>
                <div class="result-meta">
                  <span>作者：{{ t.author_name || t.author || '匿名' }}</span>
                  <span>回复 {{ t.replies || 0 }}</span>
                  <span>浏览 {{ t.views || 0 }}</span>
                  <span>{{ relativeTime(t.dateline || t.lastpost) }}</span>
                </div>
              </div>
              <span v-if="t.forum_name" class="result-forum">{{ t.forum_name }}</span>
              <span v-if="t.score" class="result-score">相关度 {{ t.score }}</span>
            </li>
          </ul>
          <div v-if="hasMore" class="load-more">
            <button type="button" class="load-more-btn" @click="loadMore">加载更多</button>
          </div>
        </template>
      </template>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, RouterLink } from 'vue-router'
import api from '@/api'
import { relativeTime } from '@/utils/format'
import SearchBar from '@/components/common/SearchBar.vue'
import Modal from '@/components/common/Modal.vue'
import TurnstileField from '@/components/common/TurnstileField.vue'
import Loading from '@/components/common/Loading.vue'
import EmptyState from '@/components/common/EmptyState.vue'

const route = useRoute()

const pageSize = 20
const fid = computed(() => Number(route.query.fid) || 0)
const keyword = computed(() => String(route.query.keyword || '').trim())
const results = ref([])
const loading = ref(false)
const searched = ref(false)
const error = ref('')
const hasMore = ref(false)
const beforeTid = ref(0)
const showTurnstile = ref(false)
const pendingReset = ref(true)
const turnstileToken = ref('')

function resetResults() {
  results.value = []
  searched.value = false
  error.value = ''
  hasMore.value = false
  beforeTid.value = 0
}

function onVerified(token) {
  turnstileToken.value = token
  showTurnstile.value = false
  doSearch(pendingReset.value)
}

async function doSearch(reset = true) {
  if (!keyword.value) {
    resetResults()
    return
  }
  if (!turnstileToken.value) {
    pendingReset.value = reset
    showTurnstile.value = true
    return
  }
  const token = turnstileToken.value
  if (reset) beforeTid.value = 0
  loading.value = true
  searched.value = true
  error.value = ''
  try {
    const params = { beforeTid: beforeTid.value, limit: pageSize, turnstileToken: token }
    const data = fid.value
      ? await api.search.forum(fid.value, keyword.value, params)
      : await api.search.all(keyword.value, { ...params, fid: 0 })
    const list = data?.list || []
    results.value = reset ? list : [...results.value, ...list]
    hasMore.value = !!data?.has_more
    const last = results.value[results.value.length - 1]
    beforeTid.value = hasMore.value && last ? Number(last.tid) || 0 : 0
  } catch (e) {
    results.value = []
    hasMore.value = false
    error.value = e.message || '搜索失败，请稍后重试'
    if (String(e.message || '').includes('人机验证')) {
      turnstileToken.value = ''
    }
  } finally {
    loading.value = false
  }
}

function loadMore() {
  if (!loading.value && hasMore.value) doSearch(false)
}

onMounted(() => {
  if (keyword.value) doSearch(true)
})

watch(
  () => route.query,
  () => {
    doSearch(true)
  },
)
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
.search-scope {
  margin-top: 10px;
  font-size: 12px;
  color: var(--color-text-secondary);
}
.search-result {
  padding: 16px;
  min-height: 300px;
}
.verify-tip {
  margin: 0 0 12px;
  font-size: 13px;
  color: var(--color-text-secondary);
  text-align: center;
}
.search-error {
  padding: 16px;
  background: var(--color-surface-danger);
  border: 1px solid var(--color-danger);
  border-radius: 4px;
  color: var(--color-danger);
  font-size: 13px;
}
.result-list {
  list-style: none;
  margin: 0;
  padding: 0;
}
.result-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 0;
  border-bottom: 1px solid var(--color-border-light);
}
.result-main {
  flex: 1;
  min-width: 0;
}
.result-title {
  display: block;
  color: var(--color-text);
  font-size: 14px;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.result-title:hover {
  color: var(--color-primary);
}
.result-meta {
  display: flex;
  gap: 14px;
  flex-wrap: wrap;
  margin-top: 6px;
  font-size: 12px;
  color: var(--color-text-secondary);
}
.result-forum,
.result-score {
  font-size: 12px;
  color: var(--color-text-light);
  flex-shrink: 0;
}
.load-more {
  text-align: center;
  padding-top: 16px;
}
.load-more-btn {
  border: 1px solid var(--color-border);
  background: var(--color-bg-white);
  border-radius: 4px;
  padding: 6px 18px;
  font-size: 13px;
  color: var(--color-text-secondary);
  cursor: pointer;
}
.load-more-btn:hover {
  border-color: var(--color-primary);
  color: var(--color-primary);
}
</style>
