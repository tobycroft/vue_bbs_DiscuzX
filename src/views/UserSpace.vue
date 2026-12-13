<template>
  <div class="space-page container">
    <div class="space-head card">
      <Avatar :url="info?.avatar_url" :name="info?.username" size="xl" />
      <div class="space-info">
        <h2>{{ info?.username || `uid:${uid}` }}</h2>
        <p class="space-meta">
          <span>{{ info?.group_name || '用户' }}</span>
          <span>积分 {{ abbrNumber(info?.credits) }}</span>
          <span v-if="info?.regdate">注册于 {{ fullTime(info.regdate) }}</span>
        </p>
        <p class="space-bio" v-if="info?.bio">{{ info.bio }}</p>
        <div class="space-actions" v-if="Number(uid) !== userStore.uid">
          <PokeButton :uid="uid" />
          <button class="btn btn-ghost" @click="openApplyDialog">+ 加好友</button>
        </div>
      </div>
      <div class="space-stats">
        <div><b>{{ abbrNumber(info?.threads) }}</b><span>主题</span></div>
        <div><b>{{ abbrNumber(info?.replies) }}</b><span>回复</span></div>
      </div>
    </div>

    <div class="space-threads card">
      <h3>TA 的主题</h3>
      <Loading v-if="loading" />
      <EmptyState v-else-if="!threads.length" text="暂无主题" />
      <ul v-else class="thread-list">
        <li v-for="t in threads" :key="t.tid" class="thread-row">
          <TopicTypeTag :sticky="t.displayorder || 0" :digest="t.digest || 0" :poll="!!t.is_poll" />
          <router-link :to="`/thread/${t.tid}`" class="thread-title">{{ t.title }}</router-link>
          <span class="thread-stats">{{ abbrNumber(t.replies) }} 回复 / {{ abbrNumber(t.views) }} 浏览</span>
          <span class="thread-time">{{ relativeTime(t.dateline) }}</span>
        </li>
      </ul>
      <div class="load-more" v-if="hasMore">
        <button class="btn btn-ghost" @click="loadMore">加载更多</button>
      </div>
    </div>

    <Modal v-model:visible="applyVisible" title="申请好友" width="420px" @close="closeApplyDialog">
      <div class="apply-form">
        <p class="apply-tip">向 <b>{{ info?.username || `uid:${uid}` }}</b> 发送好友申请</p>
        <textarea
          class="apply-textarea"
          :value="applyMessage"
          rows="3"
          placeholder="写一句问候（选填，最多 12 个字符）"
          @input="onApplyInput"
        ></textarea>
        <div class="apply-count" :class="{ over: applyMessageLength > 12 }">
          {{ applyMessageLength }}/12
        </div>
      </div>
      <template #footer>
        <button class="btn btn-ghost" @click="closeApplyDialog">取消</button>
        <button class="btn btn-primary" :disabled="applying" @click="addFriend">
          {{ applying ? '发送中…' : '发送申请' }}
        </button>
      </template>
    </Modal>
  </div>
</template>

<script setup>
import { computed, ref, onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import api from '@/api'
import { useUserStore } from '@/stores/user'
import { relativeTime, fullTime, abbrNumber } from '@/utils/format'
import { useToast } from '@/components/common/useToast'
import Avatar from '@/components/common/Avatar.vue'
import PokeButton from '@/components/common/PokeButton.vue'
import TopicTypeTag from '@/components/common/TopicTypeTag.vue'
import Loading from '@/components/common/Loading.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import Modal from '@/components/common/Modal.vue'

const route = useRoute()
const uid = computed(() => String(route.params.uid || ''))
const userStore = useUserStore()
const { toast } = useToast()

const info = ref(null)
const threads = ref([])
const loading = ref(true)
const hasMore = ref(false)

const applyVisible = ref(false)
const applyMessage = ref('')
const applying = ref(false)
const applyMessageLength = computed(() => Array.from(applyMessage.value).length)

onMounted(loadSpace)

watch(uid, () => {
  info.value = null
  threads.value = []
  hasMore.value = false
  loadSpace()
})

async function loadSpace() {
  loading.value = true
  try {
    info.value = await api.user.info(uid.value)
    await loadThreads()
  } catch (e) {
    toast(e.message || '加载失败', 'error')
  } finally {
    loading.value = false
  }
}

async function loadThreads() {
  const data = await api.user.space(uid.value, { beforeTid: threads.value.at(-1)?.tid || 0 })
  const rows = data?.list || data || []
  threads.value.push(...rows)
  hasMore.value = rows.length >= 20
}

function loadMore() {
  if (loading.value) return
  loadThreads()
}

function openApplyDialog() {
  applyMessage.value = ''
  applyVisible.value = true
}

function closeApplyDialog() {
  applyVisible.value = false
  applyMessage.value = ''
}

function onApplyInput(event) {
  // 中文/英文都按字符计数，避免 emoji 等代理对被截半
  applyMessage.value = Array.from(event.target.value || '').slice(0, 12).join('')
}

async function addFriend() {
  if (!userStore.isLogin) {
    toast('请先登录后再申请好友', 'error')
    return
  }
  applying.value = true
  try {
    await api.interact.friendApply(uid.value, applyMessage.value)
    toast('好友申请已发送', 'success')
    closeApplyDialog()
  } catch (e) {
    toast(e.message || '发送失败', 'error')
  } finally {
    applying.value = false
  }
}
</script>

<style scoped>
.space-page {
  padding: 20px 12px;
}
.space-head {
  display: flex;
  gap: 18px;
  padding: 20px;
  align-items: flex-start;
}
.space-info {
  flex: 1;
  min-width: 0;
}
.space-info h2 {
  margin: 0 0 6px;
}
.space-meta {
  display: flex;
  gap: 14px;
  color: var(--color-text-secondary);
  font-size: 13px;
  margin: 0 0 8px;
}
.space-bio {
  color: var(--color-text-secondary);
  font-size: 13px;
  margin: 0 0 10px;
}
.space-actions {
  display: flex;
  gap: 8px;
}
.space-stats {
  display: flex;
  gap: 20px;
}
.space-stats > div {
  text-align: center;
}
.space-stats b {
  display: block;
  font-size: 18px;
}
.space-stats span {
  font-size: 12px;
  color: var(--color-text-secondary);
}
.space-threads {
  padding: 16px;
}
.space-threads h3 {
  margin: 0 0 10px;
  font-size: 16px;
}
.thread-list {
  list-style: none;
  margin: 0;
  padding: 0;
}
.thread-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 0;
  border-bottom: 1px solid var(--color-border-light);
}
.thread-title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--color-text);
}
.thread-stats {
  font-size: 12px;
  color: var(--color-text-secondary);
  flex-shrink: 0;
}
.thread-time {
  font-size: 12px;
  color: var(--color-text-light);
  flex-shrink: 0;
  width: 70px;
  text-align: right;
}
.load-more {
  text-align: center;
  padding-top: 12px;
}
.btn-ghost {
  border: 1px solid var(--color-border);
  background: none;
  border-radius: 4px;
  padding: 7px 18px;
  cursor: pointer;
  color: var(--color-text);
}
.apply-tip {
  margin: 0 0 10px;
  font-size: 13px;
  color: var(--color-text-secondary);
}
.apply-textarea {
  width: 100%;
  box-sizing: border-box;
  border: 1px solid var(--color-border);
  border-radius: 4px;
  padding: 8px 10px;
  font-size: 13px;
  resize: vertical;
  outline: none;
}
.apply-textarea:focus {
  border-color: var(--color-primary);
}
.apply-count {
  margin-top: 6px;
  text-align: right;
  font-size: 12px;
  color: var(--color-text-light);
}
.apply-count.over {
  color: var(--color-danger);
}
</style>
