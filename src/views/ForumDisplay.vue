<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute, RouterLink } from 'vue-router'
import api from '@/api'
import { useSiteStore } from '@/stores/site'
import { useUserStore } from '@/stores/user'
import { useToast } from '@/components/common/useToast'
import { relativeTime } from '@/utils/format'
import { sanitizeHtml } from '@/utils/sanitize'
import { THREAD_ICON_OPTIONS } from '@/utils/threadIcons'
import Loading from '@/components/common/Loading.vue'
import ThreadIcon from '@/components/forum/ThreadIcon.vue'

const route = useRoute()
const siteStore = useSiteStore()
// 子版块右侧最新帖：由独立接口异步填充，未返回时保持预留位置空白。
const latestPost = (fid) => siteStore.forumLatestPosts[fid] || null
const userStore = useUserStore()
const { toast } = useToast()

// 未读判定：登录用户由后端按版块已读时间计算（is_new），进入版块后自动全部已读；
// 游客无服务端记录，沿用本地上次访问时间兜底。
const LAST_VISIT_KEY = 'bbs_last_visit'
const pad2 = (n) => String(n).padStart(2, '0')
const nowStamp = () => {
  const d = new Date()
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`
}
const lastVisit = (() => {
  try {
    const prev = localStorage.getItem(LAST_VISIT_KEY) || ''
    localStorage.setItem(LAST_VISIT_KEY, nowStamp())
    return prev
  } catch {
    return ''
  }
})()
const clientIsNew = (row) =>
  !!lastVisit && (String(row.lastReply || '') > lastVisit || String(row.time || '') > lastVisit)
const isNew = (row) => (userStore.isLogin ? !!row.isNew : clientIsNew(row))

// 版主指定帖子图标
const iconOptions = THREAD_ICON_OPTIONS
const iconPickerTarget = ref(null)
const iconSaving = ref(false)
function openIconPicker(t) {
  if (!forum.value?.canModerate) return
  iconPickerTarget.value = t
}
function closeIconPicker() {
  if (iconSaving.value) return
  iconPickerTarget.value = null
}
async function chooseIcon(opt) {
  const t = iconPickerTarget.value
  if (!t || iconSaving.value) return
  iconSaving.value = true
  try {
    const data = await api.thread.setIcon(t.tid, opt.key)
    t.icon = data?.icon ?? opt.key
    iconPickerTarget.value = null
    toast(opt.key ? '帖子图标已更新' : '已恢复自动图标', 'success')
  } catch (e) {
    toast(e.message || '图标保存失败', 'error')
  } finally {
    iconSaving.value = false
  }
}

const fid = computed(() => Number(route.params.fid))
const forum = ref(null)
const forumLoading = ref(false)
const forumMissing = ref(false)
const forumError = ref('')
const forumLevelDenied = ref(null)
const types = computed(() => forum.value?.types || [])
const breadcrumb = computed(() => [
  { name: '首页', href: '/' },
  { name: forum.value?.name || '版块', href: `/forum/${fid.value}`, active: true },
])

const activeType = ref('all')
const sortBy = ref('lastReply')
const threadFilter = ref('all')
const showPinned = ref(true)
const collected = ref(false)
const page = ref(1)
const pageSize = 20
const rows = ref([])
const hasMore = ref(false)
const loading = ref(false)
const cursors = ref([{ cursor: '', tid: 0 }])
const pageCache = ref({})

const threadFilters = [
  { id: 'all', name: '全部主题' },
  { id: 'latest', name: '最新' },
  { id: 'hot', name: '热门' },
  { id: 'hotthread', name: '热帖' },
  { id: 'essence', name: '精华' },
]

const order = computed(
  () => ({ lastReply: 'lastpost', replies: 'replies', views: 'views', time: 'dateline' }[sortBy.value] || 'lastpost')
)
const levelTip = computed(() => {
  if (!forum.value || forum.value.canPost) return ''
  return `当前 ${userStore.level} 级，需 ${forum.value.postLevel} 级才能发帖`
})
const total = computed(() => forum.value?.threads || rows.value.length)
const totalPages = computed(() => Math.max(1, Math.ceil(total.value / pageSize)))
const pagedThreads = computed(() =>
  showPinned.value ? rows.value : rows.value.filter((t) => !t.pinned)
)
const pageList = computed(() => {
  const pages = []
  const cur = page.value
  const max = Math.min(totalPages.value, cur + 3)
  for (let i = 1; i <= max; i++) {
    if (i === 1 || i === max || (i >= cur - 2 && i <= cur + 2)) {
      pages.push(i)
    } else if (pages[pages.length - 1] !== '...') {
      pages.push('...')
    }
  }
  return pages
})

function cursorOf(row) {
  if (order.value === 'lastpost') return { cursor: row.lastReply, tid: row.tid }
  const field = order.value === 'views' ? 'views' : order.value === 'replies' ? 'replies' : 'time'
  return { cursor: String(row[field]), tid: row.tid }
}

async function loadForum() {
  forumLoading.value = true
  forumMissing.value = false
  forumError.value = ''
  forumLevelDenied.value = null
  forum.value = null
  try {
    forum.value = await api.view.forumDetail(fid.value)
  } catch (e) {
    forum.value = null
    // 后端仅在版块确实不存在时返回 404；其余视为加载失败，避免误报“被移除”。
    if (e?.code === 404) {
      forumMissing.value = true
    } else if (e?.code === 403) {
      forumLevelDenied.value = {
        viewLevel: Number(e?.data?.view_level) || 0,
        userLevel: Number(e?.data?.user_level) || 0,
        message: e?.message || '',
      }
    } else {
      forumError.value = e?.message || '版块信息加载失败'
    }
  } finally {
    forumLoading.value = false
  }
}

async function loadPage(p) {
  if (pageCache.value[p]) {
    rows.value = pageCache.value[p].list
    hasMore.value = pageCache.value[p].hasMore
    page.value = p
    return
  }
  if (p > 1 && !cursors.value[p - 1]) {
    toast('请逐页浏览', 'warning')
    return
  }
  loading.value = true
  try {
    const prev = p > 1 ? cursors.value[p - 1] : { cursor: '', tid: 0 }
    const data = await api.view.forumThreads(fid.value, {
      order: order.value,
      cursor: prev.cursor,
      beforeTid: prev.tid,
      typeid: activeType.value === 'all' ? 0 : Number(activeType.value),
      digest: threadFilter.value === 'essence' ? 1 : 0,
      limit: pageSize,
    })
    const list = threadFilter.value === 'hotthread' ? data.list.filter((t) => t.hot) : data.list
    pageCache.value[p] = { list, hasMore: data.hasMore }
    rows.value = list
    hasMore.value = data.hasMore
    if (data.list.length) cursors.value[p] = cursorOf(data.list[data.list.length - 1])
    page.value = p
  } catch (e) {
    toast(e.message || '加载主题失败', 'error')
    rows.value = []
    hasMore.value = false
  } finally {
    loading.value = false
  }
}

async function reload() {
  cursors.value = [{ cursor: '', tid: 0 }]
  pageCache.value = {}
  page.value = 1
  await loadPage(1)
}

// 进入版块：等首屏列表拿到「未读新帖」状态后再标记已读，
// 这样本次进入仍能看到哪些是未读帖，首页与该版块的新帖角标随之清除。
let markedReadFid = 0
async function markForumReadOnce(targetFid) {
  const target = Number(targetFid) || 0
  if (!userStore.isLogin || !target || markedReadFid === target) return
  if (Number(route.params.fid) !== target) return
  if (!forum.value || forumMissing.value || forumLevelDenied.value || forumError.value) return
  markedReadFid = target
  await siteStore.markForumRead(target)
}

function goPage(p) {
  if (p === '...' || p < 1 || p > totalPages.value || p === page.value) return
  loadPage(p)
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

watch(() => route.params.fid, () => {
  activeType.value = 'all'
  threadFilter.value = 'all'
  showPinned.value = true
  collected.value = false
  markedReadFid = 0
  const targetFid = fid.value
  Promise.all([loadForum(), reload()]).then(() => markForumReadOnce(targetFid))
})
watch([activeType, threadFilter, sortBy], reload)
watch(() => siteStore.loaded, () => {
  if (!forum.value && !forumLoading.value) loadForum()
})

siteStore.load()
Promise.all([loadForum(), reload()]).then(() => markForumReadOnce(fid.value))
</script>

<template>
  <div class="forum-display container" v-if="forumLoading">
    <div class="card not-found"><Loading text="版块加载中…" /></div>
  </div>

  <div class="forum-display container" v-else-if="forumMissing">
    <div class="card not-found">
      <p>抱歉，您访问的版块不存在或已被移除。</p>
      <RouterLink to="/" class="back-home">返回首页</RouterLink>
    </div>
  </div>

  <div class="forum-display container" v-else-if="forumLevelDenied">
    <div class="card not-found">
      <p>{{ forumLevelDenied.message || ('该版块需要 ' + forumLevelDenied.viewLevel + ' 级用户才能访问。') }}</p>
      <p class="level-denied-tip">您当前为 {{ forumLevelDenied.userLevel || 0 }} 级，每 100 积分升 1 级。</p>
      <RouterLink to="/" class="back-home">返回首页</RouterLink>
    </div>
  </div>

  <div class="forum-display container" v-else-if="forumError">
    <div class="card not-found">
      <p>{{ forumError }}</p>
      <button type="button" class="back-home" @click="loadForum">重试</button>
    </div>
  </div>

  <div class="forum-display container" v-else-if="forum">
    <nav class="breadcrumb">
      <a href="/">首页</a>
      <template v-for="(item, idx) in breadcrumb.slice(1)" :key="idx">
        <span class="sep">›</span>
        <RouterLink v-if="!item.active" :to="item.href" class="crumb-link">{{ item.name }}</RouterLink>
        <span v-else class="crumb-current">{{ item.name }}</span>
      </template>
    </nav>

    <div class="card forum-head">
      <div class="forum-head-inner">
        <img :src="forum.iconUrl" :width="forum.iconWidth" :alt="forum.name" class="forum-head-icon" />
        <div class="forum-head-info">
          <h1 class="forum-head-title">{{ forum.name }}</h1>
          <p class="forum-head-desc">{{ forum.desc }}</p>
          <div class="forum-head-meta">
            <span>主题 <em>{{ forum.threads.toLocaleString() }}</em></span>
            <span>帖子 <em>{{ forum.posts.toLocaleString() }}</em></span>
            <span>今日 <em class="today">{{ forum.todayPosts }}</em></span>
            <span v-if="forum.viewLevel > 1" class="level-tag">访问 {{ forum.viewLevel }} 级</span>
            <span v-if="forum.postLevel > 1" class="level-tag">发帖 {{ forum.postLevel }} 级</span>
            <span v-if="forum.moderators?.length" class="mods">
              版主：
              <a v-for="m in forum.moderators" :key="m" href="#" class="mod-name">{{ m }}</a>
            </span>
          </div>
        </div>
        <div class="forum-head-actions">
          <a href="#" class="btn-collect" :class="{ active: collected }" @click.prevent="collected = !collected">
            {{ collected ? '已收藏' : '收藏本版' }}
          </a>
          <span v-if="levelTip" class="post-level-tip">{{ levelTip }}</span>
          <RouterLink v-if="forum.canPost" :to="`/post?fid=${fid}`" class="btn-post">发布新帖</RouterLink>
          <span v-else class="btn-post disabled">发布新帖</span>
        </div>
      </div>
      <div v-if="forum.rules" class="forum-rules" v-html="sanitizeHtml(forum.rules)"></div>
    </div>

    <div v-if="forum.subForums?.length" class="card sub-forum-box">
      <div class="block-header">
        <div class="block-title"><span class="title-icon">📁</span><span>子版块</span></div>
      </div>
      <div class="sub-forum-grid">
        <RouterLink v-for="sub in forum.subForums" :key="sub.id" :to="`/forum/${sub.id}`" class="sub-forum-item">
          <div class="sub-forum-icon">
            📂
            <span v-if="sub.hasNewThreads" class="sub-new-flag" :title="sub.newThreadCount > 0 ? `有新主题 ${sub.newThreadCount} 个` : '有新主题'">{{ sub.newThreadCount > 0 ? sub.newThreadCount : '新' }}</span>
          </div>
          <div class="sub-forum-body">
            <div class="sub-forum-name">{{ sub.name }}</div>
            <div class="sub-forum-meta">
              <span>主题 {{ sub.threads }}</span>
              <span>帖子 {{ sub.posts }}</span>
            </div>
            <div class="sub-forum-last" v-if="latestPost(sub.id)" :title="latestPost(sub.id).title">
              {{ latestPost(sub.id).title }}
            </div>
          </div>
        </RouterLink>
      </div>
    </div>

    <div class="card thread-list">
      <div class="type-bar">
        <a
          v-for="t in types"
          :key="t.id"
          href="#"
          class="type-item"
          :class="{ active: activeType === t.id }"
          @click.prevent="activeType = t.id"
        >
          {{ t.name }}<em v-if="t.count">{{ t.count }}</em>
        </a>
        <div class="sort-bar">
          <span class="sort-label">排序：</span>
          <a href="#" class="sort-item" :class="{ active: sortBy === 'lastReply' }" @click.prevent="sortBy = 'lastReply'">最后发表</a>
          <a href="#" class="sort-item" :class="{ active: sortBy === 'replies' }" @click.prevent="sortBy = 'replies'">回复</a>
          <a href="#" class="sort-item" :class="{ active: sortBy === 'views' }" @click.prevent="sortBy = 'views'">查看</a>
          <a href="#" class="sort-item" :class="{ active: sortBy === 'time' }" @click.prevent="sortBy = 'time'">发帖</a>
        </div>
      </div>

      <div class="thread-filter-bar">
        <a
          v-for="f in threadFilters"
          :key="f.id"
          href="#"
          class="filter-item"
          :class="{ active: threadFilter === f.id }"
          @click.prevent="threadFilter = f.id; page = 1"
        >{{ f.name }}</a>
        <label class="show-pinned">
          <input type="checkbox" v-model="showPinned" @change="page = 1" />
          显示置顶
        </label>
        <span v-if="forum.canModerate" class="mod-icon-tip">版主：点击帖子左侧图标可指定图标</span>
      </div>

      <div class="thread-table">
        <div class="thread-row thread-row-head">
          <div class="col col-icon">图标</div>
          <div class="col col-title">标题</div>
          <div class="col col-author">作者</div>
          <div class="col col-count">回复/查看</div>
          <div class="col col-last">最后发表</div>
        </div>

        <div v-for="t in pagedThreads" :key="t.tid" class="thread-row">
          <div class="col col-icon">
            <button
              v-if="forum.canModerate"
              type="button"
              class="icon-btn moderatable"
              title="点击设置帖子图标"
              @click.stop="openIconPicker(t)"
            >
              <ThreadIcon :icon="t.icon" :is-poll="t.isPoll" :is-new="isNew(t)" />
            </button>
            <span v-else class="icon-btn">
              <ThreadIcon :icon="t.icon" :is-poll="t.isPoll" :is-new="isNew(t)" />
            </span>
          </div>
          <div class="col col-title">
            <span v-if="t.pinned" class="tag tag-pin">置顶</span>
            <span v-if="t.essence" class="tag tag-essence">精华</span>
            <span v-if="t.hot" class="tag tag-hot">热</span>
            <span v-if="t.typeName" class="thread-type">{{ t.typeName }}</span>
            <RouterLink :to="`/thread/${t.tid}`" class="thread-title" :class="{ hot: t.hot }" :title="t.title">
              {{ t.title }}
            </RouterLink>
            <span v-if="isNew(t)" class="tag-new" title="有新主题或新回复">New</span>
          </div>
          <div class="col col-author">
            <a href="#" class="author-name" :class="{ mod: t.authorRole === 'moderator' }">{{ t.author }}</a>
          </div>
          <div class="col col-count">
            <span class="num-replies">{{ t.replies }}</span>
            <span class="num-views">{{ t.views.toLocaleString() }}</span>
          </div>
          <div class="col col-last">
            <div class="last-time">{{ relativeTime(t.lastReply) }}</div>
            <a href="#" class="last-author">{{ t.author }}</a>
          </div>
        </div>

        <div v-if="!pagedThreads.length" class="thread-empty">{{ loading ? '加载中…' : '本版暂无主题，快来抢沙发吧 ~' }}</div>
      </div>

      <div class="pagination" v-if="totalPages > 1">
        <a href="#" class="page-btn" :class="{ disabled: page === 1 }" @click.prevent="goPage(page - 1)">‹ 上一页</a>
        <a
          v-for="p in pageList"
          :key="p"
          href="#"
          class="page-num"
          :class="{ active: p === page, ellipsis: p === '...' }"
          @click.prevent="goPage(p)"
        >{{ p }}</a>
        <a href="#" class="page-btn" :class="{ disabled: page === totalPages }" @click.prevent="goPage(page + 1)">下一页 ›</a>
        <span class="page-info">共 {{ total }} 条 / {{ totalPages }} 页</span>
      </div>
    </div>
  </div>

  <Teleport to="body">
    <div v-if="iconPickerTarget" class="icon-picker-mask" @click="closeIconPicker">
      <div class="icon-picker" @click.stop>
        <div class="icon-picker-head">
          <strong>设置帖子图标</strong>
          <span class="icon-picker-sub">{{ iconPickerTarget.title }}</span>
        </div>
        <div class="icon-picker-grid">
          <button
            v-for="opt in iconOptions"
            :key="opt.key"
            type="button"
            class="icon-option"
            :class="{ active: (iconPickerTarget.icon || '') === opt.key }"
            :disabled="iconSaving"
            @click="chooseIcon(opt)"
          >
            <ThreadIcon :icon="opt.key" :is-poll="opt.key === 'poll'" :is-new="isNew(iconPickerTarget)" />
            <span>{{ opt.label }}</span>
          </button>
        </div>
        <div class="icon-picker-foot">
          <span class="icon-picker-tip">未指定时默认按已读/未读显示；投票等特殊主题自动使用类型图标。</span>
          <button type="button" class="icon-cancel" @click="closeIconPicker">取消</button>
        </div>
      </div>
    </div>
  </Teleport>

</template>

<style scoped>
.forum-display {
  padding-top: 16px;
  padding-bottom: 8px;
}

.breadcrumb {
  background: var(--color-bg-white);
  border: 1px solid var(--color-border);
  border-radius: 4px;
  padding: 8px 14px;
  font-size: 13px;
  margin-bottom: 12px;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.breadcrumb .sep {
  color: var(--color-text-light);
}

.crumb-link {
  color: var(--color-text-secondary);
}

.crumb-current {
  color: var(--color-text);
  font-weight: 600;
}

.forum-head {
  overflow: hidden;
}

.forum-head-inner {
  display: flex;
  align-items: center;
  gap: 18px;
  padding: 18px 20px;
}

.forum-head-icon {
  width: 100px;
  height: 100px;
  border-radius: 8px;
  flex-shrink: 0;
  border: 1px solid var(--color-border-light);
}

.forum-head-info {
  flex: 1;
  min-width: 0;
}

.forum-head-title {
  font-size: 22px;
  font-weight: 700;
  color: var(--color-text);
  margin-bottom: 6px;
}

.forum-head-desc {
  font-size: 13px;
  color: var(--color-text-secondary);
  margin-bottom: 10px;
}

.forum-head-meta {
  display: flex;
  align-items: center;
  gap: 18px;
  font-size: 12px;
  color: var(--color-text-secondary);
  flex-wrap: wrap;
}

.forum-head-meta em {
  font-style: normal;
  color: var(--color-text);
  font-weight: 600;
}

.forum-head-meta .today em {
  color: var(--color-success);
}

.mods {
  color: var(--color-text-secondary);
}

.mod-name {
  margin-right: 6px;
  color: var(--color-primary);
}

.forum-head-actions {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 10px;
}

.btn-collect {
  display: inline-block;
  padding: 9px 16px;
  border: 1px solid var(--color-border);
  border-radius: 4px;
  font-size: 14px;
  color: var(--color-text-secondary);
  background: var(--color-bg-white);
}

.btn-collect:hover {
  border-color: var(--color-primary);
  color: var(--color-primary);
}

.btn-collect.active {
  border-color: var(--color-warning);
  color: var(--color-warning);
  background: var(--color-surface-warning);
}

.btn-post {
  display: inline-block;
  padding: 9px 22px;
  background: var(--color-primary);
  color: #fff;
  border-radius: 4px;
  font-size: 14px;
  font-weight: 600;
}

.btn-post:hover {
  background: var(--color-primary-dark);
  color: #fff;
}

.forum-rules {
  padding: 10px 20px 14px;
  font-size: 12px;
  color: var(--color-text-secondary);
  line-height: 1.9;
  border-top: 1px dashed var(--color-border-light);
  background: var(--color-surface-warning);
}

.sub-forum-box {
  overflow: hidden;
}

.sub-forum-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 0;
}

.sub-forum-item {
  display: flex;
  gap: 12px;
  padding: 14px 18px;
  border-right: 1px solid var(--color-border-light);
  border-bottom: 1px solid var(--color-border-light);
  transition: background 0.15s;
}

.sub-forum-item:hover {
  background: var(--color-surface-hover);
}

.sub-forum-item:nth-child(2n) {
  border-right: none;
}

.sub-forum-icon {
  position: relative;
  width: 36px;
  height: 36px;
  border-radius: 4px;
  background: var(--color-primary-light);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
  flex-shrink: 0;
}

.sub-new-flag {
  position: absolute;
  top: -6px;
  right: -6px;
  min-width: 16px;
  height: 16px;
  padding: 0 3px;
  border-radius: 8px;
  background: var(--color-danger);
  color: #fff;
  font-size: 10px;
  font-weight: 700;
  line-height: 16px;
  text-align: center;
  pointer-events: none;
}

.sub-forum-body {
  min-width: 0;
  flex: 1;
}

.sub-forum-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--color-text);
  margin-bottom: 3px;
}

.sub-forum-item:hover .sub-forum-name {
  color: var(--color-primary);
}

.sub-forum-meta {
  font-size: 11px;
  color: var(--color-text-light);
  display: flex;
  gap: 12px;
  margin-bottom: 3px;
}

.sub-forum-last {
  font-size: 12px;
  color: var(--color-text-secondary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.level-tag { color: var(--color-warning); font-size: 12px; }
.level-denied-tip { color: var(--color-text-secondary); font-size: 13px; }
.post-level-tip { color: var(--color-warning); font-size: 12px; }
.btn-post.disabled { opacity: 0.5; cursor: not-allowed; pointer-events: none; }
.thread-list {
  overflow: hidden;
}

.type-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 14px;
  background: var(--color-surface-subtle);
  border-bottom: 1px solid var(--color-border-light);
  flex-wrap: wrap;
  gap: 8px;
}

.type-item {
  display: inline-block;
  padding: 10px 12px;
  font-size: 13px;
  color: var(--color-text);
  border-bottom: 2px solid transparent;
  margin-bottom: -1px;
}

.type-item em {
  font-style: normal;
  font-size: 11px;
  color: var(--color-text-light);
  margin-left: 3px;
}

.type-item:hover {
  color: var(--color-primary);
}

.type-item.active {
  color: var(--color-primary);
  border-bottom-color: var(--color-primary);
  font-weight: 600;
}

.sort-bar {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
}

.sort-label {
  color: var(--color-text-secondary);
}

.sort-item {
  padding: 4px 8px;
  color: var(--color-text-secondary);
  border-radius: 3px;
}

.sort-item:hover {
  color: var(--color-primary);
}

.sort-item.active {
  background: var(--color-primary);
  color: #fff;
}

.thread-filter-bar {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 8px 14px;
  background: var(--color-bg-white);
  border-bottom: 1px solid var(--color-border-light);
  flex-wrap: wrap;
}

.filter-item {
  padding: 5px 12px;
  font-size: 13px;
  color: var(--color-text-secondary);
  border-radius: 3px;
}

.filter-item:hover {
  color: var(--color-primary);
}

.filter-item.active {
  background: var(--color-primary-light);
  color: var(--color-primary);
  font-weight: 600;
}

.show-pinned {
  margin-left: auto;
  font-size: 12px;
  color: var(--color-text-secondary);
  display: inline-flex;
  align-items: center;
  gap: 4px;
  cursor: pointer;
}

.mod-icon-tip {
  font-size: 12px;
  color: var(--color-text-light);
  margin-left: 10px;
}

.thread-table {
  background: var(--color-bg-white);
}

.thread-row {
  display: flex;
  align-items: center;
  border-bottom: 1px solid var(--color-border-light);
  transition: background 0.15s;
}

.thread-row:not(.thread-row-head):hover {
  background: var(--color-surface-hover);
}

.thread-row:last-child {
  border-bottom: none;
}

.thread-row-head {
  background: var(--color-surface-subtle);
  color: var(--color-text-secondary);
  font-size: 12px;
  font-weight: 600;
  height: 36px;
}

.col {
  padding: 12px 10px;
}

.col-icon {
  width: 56px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.icon-btn {
  border: none;
  background: none;
  padding: 4px;
  border-radius: 4px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  line-height: 0;
  color: inherit;
}

.icon-btn.moderatable {
  cursor: pointer;
}

.icon-btn.moderatable:hover {
  background: var(--color-primary-light);
}

.col-title {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 8px;
}

.col-author {
  width: 110px;
  text-align: center;
  flex-shrink: 0;
}

.col-count {
  width: 120px;
  text-align: center;
  flex-shrink: 0;
  font-size: 12px;
}

.col-last {
  width: 170px;
  flex-shrink: 0;
  padding-left: 12px;
  border-left: 1px solid var(--color-border-light);
}

.tag {
  display: inline-block;
  padding: 2px 6px;
  border-radius: 3px;
  font-size: 11px;
  line-height: 1.4;
}

.tag-pin {
  background: var(--color-surface-danger);
  color: var(--color-danger);
  font-weight: 600;
}

.tag-essence {
  background: var(--color-surface-warning);
  color: var(--color-warning);
  font-weight: 600;
}

.tag-hot {
  background: var(--color-surface-danger);
  color: var(--color-danger);
}

.tag-normal {
  background: var(--color-surface-muted);
  color: var(--color-text-light);
}

/* 未读新帖标记：有新主题或新回复（进入版块后自动清除） */
.tag-new {
  color: var(--color-danger);
  font-size: 12px;
  font-weight: 700;
  flex-shrink: 0;
}

.thread-type {
  display: inline-block;
  padding: 1px 6px;
  background: var(--color-primary-light);
  color: var(--color-primary);
  font-size: 11px;
  border-radius: 3px;
  flex-shrink: 0;
}

.thread-title {
  font-size: 14px;
  color: var(--color-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.thread-title:hover {
  color: var(--color-primary);
  text-decoration: underline;
}

.thread-title.hot {
  color: var(--color-danger);
  font-weight: 600;
}

.author-name {
  font-size: 13px;
  color: var(--color-text);
}

.author-name.mod {
  color: var(--color-primary-dark);
  font-weight: 600;
}

.num-replies {
  display: block;
  color: var(--color-primary);
  font-weight: 600;
}

.num-views {
  display: block;
  color: var(--color-text-light);
  font-size: 11px;
}

.last-time {
  font-size: 11px;
  color: var(--color-text-light);
}

.last-author {
  font-size: 12px;
  color: var(--color-primary);
}

.thread-empty {
  padding: 40px 0;
  text-align: center;
  color: var(--color-text-secondary);
  font-size: 13px;
}

.pagination {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 14px;
  justify-content: center;
  flex-wrap: wrap;
  border-top: 1px solid var(--color-border-light);
}

.page-btn,
.page-num {
  display: inline-block;
  padding: 5px 11px;
  border: 1px solid var(--color-border);
  border-radius: 3px;
  font-size: 12px;
  color: var(--color-text);
  background: var(--color-bg-white);
  cursor: pointer;
}

.page-btn:hover,
.page-num:hover {
  border-color: var(--color-primary);
  color: var(--color-primary);
}

.page-btn.disabled {
  color: var(--color-text-light);
  border-color: var(--color-border-light);
  cursor: not-allowed;
  background: var(--color-surface-subtle);
}

.page-btn.disabled:hover {
  border-color: var(--color-border-light);
  color: var(--color-text-light);
}

.page-num.active {
  background: var(--color-primary);
  border-color: var(--color-primary);
  color: #fff;
  font-weight: 600;
}

.page-num.ellipsis {
  border: none;
  background: none;
  cursor: default;
  padding: 5px 4px;
}

.page-info {
  font-size: 12px;
  color: var(--color-text-secondary);
  margin-left: 8px;
}

.not-found {
  padding: 50px 20px;
  text-align: center;
  color: var(--color-text-secondary);
}

.not-found p {
  margin-bottom: 16px;
}

.back-home {
  color: #fff;
  background: var(--color-primary);
  padding: 7px 18px;
  border-radius: 4px;
  display: inline-block;
}

button.back-home {
  border: none;
  cursor: pointer;
  font-size: 14px;
}

.icon-picker-mask {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.35);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 2000;
  padding: 16px;
}

.icon-picker {
  background: var(--color-bg-white);
  border-radius: 8px;
  width: min(540px, 100%);
  padding: 16px 18px;
  box-shadow: 0 8px 30px rgba(0, 0, 0, 0.18);
}

.icon-picker-head {
  display: flex;
  align-items: baseline;
  gap: 10px;
  margin-bottom: 12px;
}

.icon-picker-sub {
  color: var(--color-text-secondary);
  font-size: 12px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1;
  min-width: 0;
}

.icon-picker-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(112px, 1fr));
  gap: 8px;
}

.icon-option {
  display: flex;
  align-items: center;
  gap: 8px;
  border: 1px solid var(--color-border);
  background: var(--color-bg-white);
  border-radius: 4px;
  padding: 8px 10px;
  font-size: 12px;
  color: var(--color-text);
  cursor: pointer;
}

.icon-option:hover {
  border-color: var(--color-primary);
  color: var(--color-primary);
}

.icon-option.active {
  border-color: var(--color-primary);
  background: var(--color-primary-light);
  color: var(--color-primary);
  font-weight: 600;
}

.icon-picker-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 14px;
}

.icon-picker-tip {
  font-size: 12px;
  color: var(--color-text-light);
  line-height: 1.5;
}

.icon-cancel {
  border: 1px solid var(--color-border);
  background: var(--color-bg-white);
  border-radius: 4px;
  padding: 6px 14px;
  font-size: 12px;
  cursor: pointer;
  color: var(--color-text-secondary);
  flex-shrink: 0;
}
</style>