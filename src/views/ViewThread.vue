<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { useRoute, RouterLink } from 'vue-router'
import api from '@/api'
import { useSiteStore } from '@/stores/site'
import { useUserStore } from '@/stores/user'
import { useToast } from '@/components/common/useToast'
import { dateTime, stripHtml } from '@/utils/format'
import { sanitizeHtml } from '@/utils/sanitize'
import LikeButton from '@/components/common/LikeButton.vue'
import Modal from '@/components/common/Modal.vue'
import ReportDialog from '@/components/common/ReportDialog.vue'
import RichEditor from '@/components/common/RichEditor.vue'
import Loading from '@/components/common/Loading.vue'

// 展示层统一用 DOMPurify 净化，与后端白名单净化形成双重防护。
const safeHtml = (html) => sanitizeHtml(html)

const route = useRoute()
const siteStore = useSiteStore()
const userStore = useUserStore()
const { toast } = useToast()

const tid = computed(() => Number(route.params.tid))
const data = ref(null)
const loading = ref(true)
const threadMissing = ref(false)
const threadError = ref('')
const page = ref(1)
const pageSize = 30
// 「只看楼主」开关：开启后走独立接口，只展示本帖作者的楼层
const onlyOP = ref(false)

const permission = ref({
  can_edit: false,
  can_moderate: false,
  can_post: false,
  can_move: false,
  movable_forums: [],
  post_level: 1,
  reply_level: 1,
  user_level: 0,
})
const reportVisible = ref(false)
const reportTarget = reactive({ tid: 0, pid: 0 })
const likeState = reactive({ liked: false, count: 0 })

const editVisible = ref(false)
const moveVisible = ref(false)
const moveSaving = ref(false)
const moveForm = reactive({ fid: 0, all: false })
const editSaving = ref(false)
const editForm = reactive({ title: '', contentHtml: '' })

function findForumInTree(fid) {
  for (const group of siteStore.forumTree) {
    const hit = group.forums.find((f) => f.id === fid) || group.forums.flatMap((f) => f.subForums || []).find((f) => f.id === fid)
    if (hit) return { forum: hit, sectionName: group.name }
  }
  return { forum: null, sectionName: '' }
}

const forum = computed(() => findForumInTree(data.value?.info?.fid || 0).forum)
const sectionName = computed(() => findForumInTree(data.value?.info?.fid || 0).sectionName)
const floors = computed(() => data.value?.posts || [])
const postList = ref(null)

// v-html 渲染的正文图片没有 Vue 生命周期，包一层占位容器并监听 load/error。
function setupPostImages() {
  const root = postList.value
  if (!root) return
  root.querySelectorAll('.post-content img').forEach((img) => {
    if (img.dataset.imgState) return
    img.dataset.imgState = 'loading'
    const wrap = document.createElement('span')
    wrap.className = 'post-img-wrap'
    wrap.dataset.state = 'loading'
    img.parentNode?.insertBefore(wrap, img)
    wrap.appendChild(img)
    const done = (state) => {
      wrap.dataset.state = state
      img.dataset.imgState = state
    }
    if (img.complete) {
      done(img.naturalWidth > 0 ? 'loaded' : 'error')
      return
    }
    img.addEventListener('load', () => done('loaded'), { once: true })
    img.addEventListener('error', () => done('error'), { once: true })
  })
}

watch([data, loading], setupPostImages, { flush: 'post' })

const totalReplies = computed(() => data.value?.info.replies || 0)
// 「仅作者可见」主题下，非楼主/非管理人员的回复只有自己与楼主可见，提示一下更清楚。
const replyPlaceholder = computed(() =>
  data.value?.info.onlyAuthor && !data.value?.info.onlyAuthorVisible
    ? '回复内容仅楼主与管理人员可见，请放心留言～'
    : '来说两句吧，友善评论，理性交流～',
)
const totalPages = computed(() => Math.max(1, data.value?.pageCount || 1))
const visiblePages = computed(() => {
  const max = totalPages.value
  const cur = page.value
  const pages = []
  for (let p = 1; p <= max; p++) {
    if (p === 1 || p === max || (p >= cur - 2 && p <= cur + 2)) pages.push(p)
    else if (pages[pages.length - 1] !== '...') pages.push('...')
  }
  return pages
})

const floorLabel = (floor) => {
  if (floor === 1) return '楼主'
  const map = { 2: '沙发', 3: '板凳', 4: '地板' }
  return map[floor] || `${floor} 楼`
}

async function loadThreadMeta() {
  if (!data.value) return
  try {
    const p = await api.thread.permission(tid.value)
    permission.value = {
      can_edit: !!p?.can_edit,
      can_moderate: !!p?.can_moderate,
      can_move: !!p?.can_move,
      movable_forums: p?.movable_forums || [],
      can_post: p?.can_post !== false,
      post_level: Number(p?.post_level) || 1,
      reply_level: Number(p?.reply_level) || 1,
      user_level: Number(p?.user_level) || 0,
    }
  } catch {
    permission.value = { can_edit: false, can_moderate: false, can_move: false, movable_forums: [], can_post: false, post_level: 1, reply_level: 1, user_level: 0 }
  }
  if (!userStore.isLogin) {
    likeState.liked = false
    likeState.count = data.value.info.likes || 0
    return
  }
  try {
    const status = await api.thread.likeStatus(1, tid.value)
    likeState.liked = !!status?.liked
    likeState.count = Number(status?.count ?? data.value.info.likes ?? 0)
  } catch {
    likeState.liked = false
    likeState.count = data.value.info.likes || 0
  }
}

// 作者卡片异步补齐：按 uid 批量取原子化用户数据（服务端按 uid 独立缓存，可配 TTL）。
// 一次补全头像/组/积分/等级/主题数/帖子数，正文先渲染，不阻塞打开速度。
async function loadAuthorStats() {
  const snapshot = data.value
  const posts = snapshot?.posts || []
  const uids = [...new Set(posts.map((p) => p.author?.uid).filter((n) => n > 0))]
  if (!uids.length) return
  try {
    const cards = await api.view.userCards(uids)
    // 期间切换了分页/主题就丢弃，避免把旧数据写进新楼层
    if (data.value !== snapshot) return
    for (const p of snapshot.posts) {
      const c = cards?.[String(p.author.uid)]
      if (!c) continue
      if (c.username) p.author.name = c.username
      if (c.avatar_url) p.author.avatar = c.avatar_url
      p.author.threads = Number(c.threads || 0)
      p.author.posts = Number(c.posts || 0)
      if (c.credits !== undefined) p.author.credits = Number(c.credits || 0)
      p.author.groupLevel = Number(c.group_level || 0)
      p.author.levelName = c.level_name || ''
      p.author.levelProgress = Math.max(0, Math.min(100, Number(c.level_progress || 0)))
      p.author.levelNext = Number(c.level_next || 0)
      if (c.group_name) p.author.group = c.group_name
    }
  } catch {
    /* 卡片拉取失败不影响正文 */
  }
}

async function load() {
  loading.value = true
  threadMissing.value = false
  threadError.value = ''
  data.value = null
  try {
    const result = onlyOP.value
      ? await api.view.threadAuthorPosts(tid.value, { page: page.value, limit: pageSize })
      : await api.view.threadDetail(tid.value, { page: page.value, limit: pageSize })
    // 完整视图的楼层按页内序号推算；只看楼主时 position 是真实楼层号，直接沿用。
    if (!onlyOP.value) {
      result.posts.forEach((p) => {
        p.floor = (page.value - 1) * pageSize + p.floor
      })
    }
    data.value = result
    await loadThreadMeta()
    loadAuthorStats()
  } catch (e) {
    data.value = null
    // 后端仅在主题确实不存在时返回 404；其余视为加载失败，避免误报“不存在”。
    if (e?.code === 404) {
      threadMissing.value = true
    } else {
      threadError.value = e?.message || '主题加载失败'
      toast(threadError.value, 'error')
    }
  } finally {
    loading.value = false
  }
}

function goPage(p) {
  if (p === '...' || p < 1 || p > totalPages.value || p === page.value) return
  page.value = p
  load()
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function toggleOnlyOP() {
  onlyOP.value = !onlyOP.value
  page.value = 1
  load()
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function openReport(post) {
  if (!userStore.isLogin || !data.value) return
  reportTarget.tid = Number(data.value.info.tid) || tid.value
  reportTarget.pid = Number(post.pid) || 0
  reportVisible.value = true
}

function openEdit(post) {
  if (!permission.value.can_edit || post.floor !== 1 || !data.value) return
  editForm.title = data.value.info.title || ''
  editForm.contentHtml = post.contentHtml || ''
  editVisible.value = true
}

function openMoveDialog(all = false) {
  moveForm.fid = Number(permission.value.movable_forums[0]?.fid) || 0
  moveForm.all = all
  moveVisible.value = true
}

async function submitMove() {
  if (!moveForm.fid) { toast('请选择目标板块', 'warning'); return }
  if (moveForm.fid === Number(data.value?.info?.fid)) { toast('主题已在目标板块', 'warning'); return }
  moveSaving.value = true
  try {
    if (moveForm.all) {
      await api.thread.moveForum(Number(data.value?.info?.fid), moveForm.fid)
      toast('本版块全部帖子已移动', 'success')
    } else {
      await api.thread.move(tid.value, moveForm.fid)
      toast('主题已移动', 'success')
    }
    moveVisible.value = false
    await load()
  } catch (e) {
    toast(e?.message || '移动失败', 'error')
  } finally {
    moveSaving.value = false
  }
}

async function submitEdit() {
  const title = editForm.title.trim()
  if (!title) {
    toast('标题不能为空', 'warning')
    return
  }
  if (!stripHtml(editForm.contentHtml, 100) && !/<img\b/i.test(editForm.contentHtml)) {
    toast('正文内容不能为空', 'warning')
    return
  }
  editSaving.value = true
  try {
    await api.thread.update(tid.value, {
      title,
      content_html: editForm.contentHtml,
    })
    editVisible.value = false
    toast('已保存', 'success')
    await load()
  } catch (e) {
    toast(e.message || '保存失败', 'error')
  } finally {
    editSaving.value = false
  }
}

const replyHtml = ref('<p><br></p>')
const replying = ref(false)
async function submitReply() {
  if (!userStore.isLogin) {
    toast('请先登录后再回复', 'warning')
    return
  }
  if (!permission.value.can_post) {
    toast(`当前 ${permission.value.user_level} 级，需 ${permission.value.reply_level} 级才能回复`, 'warning')
    return
  }
  if (!stripHtml(replyHtml.value, 100) && !/<img\b/i.test(replyHtml.value)) {
    toast('回复内容不能为空', 'warning')
    return
  }
  replying.value = true
  try {
    await api.thread.reply(tid.value, { content_html: replyHtml.value })
    replyHtml.value = '<p><br></p>'
    toast('回复成功', 'success')
    await load()
  } catch (e) {
    toast(e.message || '回复失败', 'error')
  } finally {
    replying.value = false
  }
}

watch(() => route.params.tid, () => {
  page.value = 1
  onlyOP.value = false
  load()
})
watch(() => userStore.isLogin, () => {
  if (data.value) loadThreadMeta()
})
watch(() => siteStore.loaded, () => {
  if (data.value && !forum.value) siteStore.load()
})

siteStore.load()
load()
</script>

<template>
  <div class="view-thread container" v-if="loading">
    <div class="card not-found"><Loading text="帖子加载中…" /></div>
  </div>

  <div class="view-thread container" v-else-if="threadMissing">
    <div class="card not-found">
      <p>抱歉，您访问的帖子不存在或已被删除。</p>
      <RouterLink to="/" class="back-home">返回首页</RouterLink>
    </div>
  </div>

  <div class="view-thread container" v-else-if="threadError">
    <div class="card not-found">
      <p>{{ threadError }}</p>
      <button type="button" class="back-home" @click="load">重试</button>
    </div>
  </div>

  <div class="view-thread container" v-else-if="data">
    <nav class="breadcrumb">
      <a href="/">首页</a>
      <span class="sep">›</span>
      <a href="/" class="crumb-link">{{ sectionName || '论坛' }}</a>
      <span class="sep">›</span>
      <RouterLink :to="`/forum/${data.info.fid}`" class="crumb-link">{{ forum?.name || '版块' }}</RouterLink>
      <span class="sep">›</span>
      <span class="crumb-current" :title="data.info.title">{{ data.info.title }}</span>
    </nav>

    <div class="card thread-head">
      <div class="thread-head-bar">
        <span v-if="data.info.typeName" class="thread-type-tag">{{ data.info.typeName }}</span>
        <h1 class="thread-title-text">{{ data.info.title }}</h1>
      </div>
      <div class="thread-head-meta">
        <div class="meta-left">
          <span class="meta-author" :style="{ color: data.info.author.color }">{{ data.info.author.name }}</span>
          <span class="meta-divider">|</span>
          <span>发表于 {{ dateTime(data.info.postTime) }}</span>
          <span class="meta-divider">|</span>
          <span>查看 {{ data.info.views.toLocaleString() }}</span>
          <span class="meta-divider">|</span>
          <span>回复 {{ data.info.replies }}</span>
        </div>
        <div class="meta-right">
          <button
            type="button"
            class="head-act"
            :class="{ 'head-act-active': onlyOP }"
            @click="toggleOnlyOP"
          >{{ onlyOP ? '查看全部' : '只看楼主' }}</button>
          <LikeButton
            v-model:liked="likeState.liked"
            v-model:count="likeState.count"
            :like-type="1"
            :item-id="tid"
          />
          <a href="#quick-reply" class="head-act head-act-primary">回复</a>
        </div>
      </div>
    </div>

    <div v-if="data.info.onlyAuthor" class="card only-author-banner">
      <span class="oa-icon">🔒</span>
      <div class="oa-text">
        <strong>此帖已开启「仅作者可见」模式</strong>
        <span>其他会员的回复内容仅楼主与管理人员可见。</span>
        <span v-if="data.info.onlyAuthorVisible" class="oa-self">你是楼主或管理人员，可查看全部回复内容。</span>
      </div>
    </div>

    <div v-if="onlyOP && !loading" class="card only-op-banner">
      <span>正在只看楼主：仅显示楼主发布的 {{ data.total }} 条内容，其他人的楼层已隐藏。</span>
      <button type="button" class="only-op-link" @click="toggleOnlyOP">查看全部</button>
    </div>

    <div ref="postList" class="post-list">
      <div v-for="post in floors" :key="post.pid" class="card post-item" :id="`pid-${post.pid}`">
        <div class="post-left">
          <RouterLink :to="`/space/${post.author.uid}`" class="author-avatar" :title="`访问 ${post.author.name} 的个人空间`">
            <img :src="post.author.avatar" :alt="post.author.name" />
            <span v-if="post.author.online" class="online-dot" title="在线"></span>
          </RouterLink>
          <RouterLink :to="`/space/${post.author.uid}`" class="author-name" :style="{ color: post.author.color }">
            {{ post.author.name }}
          </RouterLink>
          <div class="author-group" :style="{ color: post.author.color }">{{ post.author.group }}</div>
          <div class="author-level">
            <span class="level-name">{{ post.author.levelName }}</span>
            <span class="level-num">Lv.{{ post.author.groupLevel }}</span>
          </div>
          <div class="level-bar">
            <div class="level-bar-inner" :style="{ width: post.author.levelProgress + '%' }"></div>
          </div>
          <div class="level-tip">距下一级还需 {{ post.author.levelNext }} 积分</div>
          <ul class="author-profile">
            <li v-for="(val, key) in post.author.profile" :key="key">
              <span class="prof-key">{{ key }}</span>
              <span class="prof-val">{{ val }}</span>
            </li>
          </ul>
          <div class="author-stats">
            <div class="stat-item">
              <span class="stat-num">{{ post.author.threads }}</span>
              <span class="stat-label">主题</span>
            </div>
            <div class="stat-item">
              <span class="stat-num">{{ post.author.posts }}</span>
              <span class="stat-label">帖子</span>
            </div>
            <div class="stat-item">
              <span class="stat-num">{{ post.author.credits }}</span>
              <span class="stat-label">积分</span>
            </div>
          </div>
        </div>

        <div class="post-right">
          <div class="post-meta-top">
            <span class="floor-tag">{{ floorLabel(post.floor) }}</span>
            <span class="post-time">发表于 {{ dateTime(post.time) }}</span>
            <a href="#" class="post-anchor">#{{ post.floor }}</a>
          </div>
          <div v-if="post.hidden" class="post-content post-hidden">此帖仅作者可见</div>
          <div v-else class="post-content" v-html="safeHtml(post.contentHtml)"></div>

          <div v-if="post.comments?.length" class="comments-box">
            <div class="comments-title">全部点评 ({{ post.comments.length }})</div>
            <ul class="comment-list">
              <li v-for="(c, i) in post.comments" :key="i" class="comment-item">
                <span class="comment-author">{{ c.author }}</span>
                <span class="comment-text">{{ c.text }}</span>
                <span class="comment-time">{{ dateTime(c.time) }}</span>
              </li>
            </ul>
          </div>

          <div class="post-actions">
            <div class="post-acts-left">
              <a href="#quick-reply" class="post-act">回复</a>
              <button v-if="userStore.isLogin" type="button" class="post-act link-btn" @click="openReport(post)">举报</button>
              <button
                v-if="post.floor === 1 && permission.can_edit"
                type="button"
                class="post-act link-btn"
                @click="openEdit(post)"
              >编辑</button>
              <button
                v-if="post.floor === 1 && permission.can_move"
                type="button"
                class="post-act link-btn"
                @click="openMoveDialog(false)"
              >移动板块</button>
              <button
                v-if="post.floor === 1 && permission.can_move"
                type="button"
                class="post-act link-btn"
                @click="openMoveDialog(true)"
              >移动本版全部帖子</button>
              <span v-if="post.locked" class="post-locked">🔒 已锁定</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="card post-pagination">
      <div class="page-info-text">{{ loading ? '加载中…' : onlyOP ? `楼主共 ${data.total} 条，${totalPages} 页` : `共 ${totalReplies + 1} 楼，${totalPages} 页` }}</div>
      <div class="page-btns">
        <a href="#" class="page-btn" :class="{ disabled: page <= 1 }" @click.prevent="goPage(page - 1)">‹ 上一页</a>
        <a v-for="p in visiblePages" :key="p" href="#" class="page-num" :class="{ active: p === page, ellipsis: p === '...' }" @click.prevent="goPage(p)">{{ p }}</a>
        <a href="#" class="page-btn" :class="{ disabled: page >= totalPages }" @click.prevent="goPage(page + 1)">下一页 ›</a>
      </div>
    </div>

    <div class="card quick-reply" id="quick-reply">
      <div class="block-header">
        <div class="block-title"><span class="title-icon">💬</span><span>快速回复</span></div>
        <span v-if="!userStore.isLogin" class="reply-login-tip">请先登录后再发表回复</span>
        <span v-else-if="!permission.can_post" class="reply-login-tip">
          当前 {{ permission.user_level }} 级，需 {{ permission.reply_level }} 级才能回复
        </span>
      </div>
      <div class="reply-body">
        <RichEditor
          v-model="replyHtml"
          compact
          height="160px"
          :placeholder="replyPlaceholder"
        />
        <div class="reply-actions">
          <button class="reply-submit" type="button" :disabled="replying" @click="submitReply">
            {{ replying ? '发表中…' : '发表回复' }}
          </button>
        </div>
      </div>
    </div>

    <ReportDialog v-model:visible="reportVisible" :tid="reportTarget.tid" :pid="reportTarget.pid" />

    <Modal v-model:visible="moveVisible" :title="moveForm.all ? '移动本版全部帖子' : '移动板块'" width="440px">
      <div class="edit-form">
        <div class="edit-field">
          <label class="field-label">目标板块</label>
          <select v-model.number="moveForm.fid" class="form-input">
            <option v-for="forum in permission.movable_forums" :key="forum.fid" :value="Number(forum.fid)" :disabled="Number(forum.fid) === Number(data?.info?.fid)">{{ forum.name }}<template v-if="Number(forum.fid) === Number(data?.info?.fid)">（当前板块）</template></option>
          </select>
        </div>
      </div>
      <template #footer>
        <button class="btn-plain" type="button" @click="moveVisible = false">取消</button>
        <button class="btn-primary" type="button" :disabled="moveSaving" @click="submitMove">{{ moveSaving ? '移动中…' : '确认移动' }}</button>
      </template>
    </Modal>

    <Modal v-model:visible="editVisible" title="编辑主题" width="720px">
      <div class="edit-form">
        <div class="edit-field">
          <label class="field-label" for="edit-title">标题</label>
          <input id="edit-title" v-model.trim="editForm.title" type="text" class="form-input" maxlength="90" />
        </div>
        <div class="edit-field">
          <label class="field-label">首帖正文</label>
          <RichEditor v-model="editForm.contentHtml" height="260px" placeholder="请输入正文" />
        </div>
      </div>
      <template #footer>
        <button class="btn-plain" type="button" @click="editVisible = false">取消</button>
        <button class="btn-primary" type="button" :disabled="editSaving" @click="submitEdit">
          {{ editSaving ? '保存中…' : '保存修改' }}
        </button>
      </template>
    </Modal>

    <div v-if="forum" class="back-forum">
      <RouterLink :to="`/forum/${forum.id}`" class="back-link">← 返回「{{ forum.name }}」</RouterLink>
    </div>
  </div>

  <div class="view-thread container" v-else>
    <div class="card not-found">
      <p>抱歉，您访问的帖子不存在或已被删除。</p>
      <RouterLink to="/" class="back-home">返回首页</RouterLink>
    </div>
  </div>
</template>

<style scoped>
.view-thread {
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
  max-width: 400px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.thread-head {
  overflow: hidden;
  padding: 16px 20px;
}

.thread-head-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 10px;
}

.thread-type-tag {
  display: inline-block;
  padding: 2px 8px;
  background: var(--color-primary-light);
  color: var(--color-primary);
  font-size: 12px;
  border-radius: 3px;
  flex-shrink: 0;
}

.thread-title-text {
  font-size: 20px;
  font-weight: 700;
  color: var(--color-text);
  line-height: 1.4;
}

.thread-head-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--color-text-secondary);
}

.meta-left {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.meta-author {
  font-weight: 600;
}

.meta-divider {
  color: var(--color-text-light);
}

.meta-right {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

/* 「仅作者可见」提示条：所有访问者（含管理人员）都能看到 */
.only-author-banner {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin: 10px 0;
  padding: 10px 14px;
  border: 1px solid var(--color-warning, var(--color-warning));
  background: var(--color-surface-warning);
  font-size: 13px;
  line-height: 1.6;
  color: var(--color-warning-text);
}

.only-author-banner .oa-icon {
  flex-shrink: 0;
}

.only-author-banner .oa-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.only-author-banner strong {
  font-weight: 600;
}

.only-author-banner .oa-self {
  color: var(--color-text-secondary);
}

.post-hidden {
  padding: 18px 16px;
  border: 1px dashed var(--color-border);
  border-radius: 4px;
  background: var(--color-surface-subtle);
  color: var(--color-text-secondary);
  font-size: 13px;
  text-align: center;
}

.head-act {
  padding: 4px 10px;
  border: 1px solid var(--color-border);
  border-radius: 3px;
  font-size: 12px;
  color: var(--color-text-secondary);
}

.head-act:hover {
  border-color: var(--color-primary);
  color: var(--color-primary);
}

.head-act-primary {
  background: var(--color-primary);
  border-color: var(--color-primary);
  color: #fff;
}

.head-act-primary:hover {
  background: var(--color-primary-dark);
  color: #fff;
}

.head-act-active {
  border-color: var(--color-primary);
  background: rgba(43, 124, 255, 0.08);
  color: var(--color-primary);
  font-weight: 600;
}

.only-op-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 18px;
  margin-bottom: 12px;
  font-size: 12px;
  color: var(--color-text-secondary);
}

.only-op-link {
  border: 0;
  background: none;
  padding: 0;
  color: var(--color-primary);
  font-size: 12px;
  white-space: nowrap;
  cursor: pointer;
}

.only-op-link:hover {
  text-decoration: underline;
}

.post-list {
  margin-top: 12px;
}

.post-item {
  display: flex;
  margin-bottom: 12px;
  overflow: hidden;
}

.post-left {
  width: 180px;
  flex-shrink: 0;
  background: var(--color-surface-subtle);
  padding: 16px 12px;
  text-align: center;
  border-right: 1px solid var(--color-border-light);
}

.author-avatar {
  display: block;
  position: relative;
  width: 90px;
  height: 90px;
  margin: 0 auto 10px;
}

.author-avatar img {
  width: 100%;
  height: 100%;
  border-radius: 50%;
  border: 2px solid var(--color-bg-white);
  box-shadow: 0 0 0 1px var(--color-border-light);
  background: var(--color-bg-white);
}

.online-dot {
  position: absolute;
  right: 6px;
  bottom: 6px;
  width: 12px;
  height: 12px;
  background: var(--color-success);
  border: 2px solid var(--color-bg-white);
  border-radius: 50%;
}

.post-left .author-name {
  display: block;
  font-size: 14px;
  font-weight: 600;
  margin-bottom: 3px;
}

.author-group {
  font-size: 11px;
  margin-bottom: 8px;
}

.author-level {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  margin-bottom: 5px;
}

.level-name {
  font-size: 11px;
  color: var(--color-text-secondary);
}

.level-num {
  font-size: 11px;
  font-weight: 700;
  color: var(--color-warning);
}

.level-bar {
  width: 120px;
  height: 6px;
  background: var(--color-surface-muted);
  border-radius: 3px;
  margin: 0 auto 4px;
  overflow: hidden;
}

.level-bar-inner {
  height: 100%;
  background: linear-gradient(90deg, var(--color-warning), #ffc53d);
}

.level-tip {
  font-size: 10px;
  color: var(--color-text-light);
  margin-bottom: 10px;
}

.author-profile {
  list-style: none;
  text-align: left;
  font-size: 11px;
  margin-bottom: 10px;
  border-top: 1px dashed var(--color-border-light);
  padding-top: 8px;
}

.author-profile li {
  display: flex;
  justify-content: space-between;
  padding: 2px 0;
}

.prof-key {
  color: var(--color-text-secondary);
}

.prof-val {
  color: var(--color-text);
}

.author-stats {
  display: flex;
  justify-content: space-around;
  border-top: 1px dashed var(--color-border-light);
  padding-top: 8px;
}

.stat-item {
  display: flex;
  flex-direction: column;
}

.stat-num {
  font-size: 14px;
  font-weight: 700;
  color: var(--color-primary);
}

.stat-label {
  font-size: 10px;
  color: var(--color-text-light);
}

.post-right {
  flex: 1;
  min-width: 0;
  padding: 14px 18px;
  display: flex;
  flex-direction: column;
}

.post-meta-top {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 12px;
  color: var(--color-text-secondary);
  padding-bottom: 10px;
  border-bottom: 1px dashed var(--color-border-light);
  margin-bottom: 12px;
}

.floor-tag {
  background: var(--color-primary);
  color: #fff;
  padding: 2px 8px;
  border-radius: 3px;
  font-size: 11px;
  font-weight: 600;
}

.post-time {
  flex: 1;
}

.post-anchor {
  color: var(--color-text-light);
  font-size: 11px;
}

.post-anchor:hover {
  color: var(--color-primary);
}

.post-content {
  font-size: 14px;
  line-height: 1.85;
  color: var(--color-text);
  word-break: break-word;
  flex: 1;
}

.post-content :deep(code) {
  background: var(--color-code-bg);
  padding: 1px 5px;
  border-radius: 3px;
  font-size: 13px;
  color: var(--color-code-text);
}

.post-content :deep(.post-img-wrap) {
  position: relative;
  display: inline-block;
  max-width: 100%;
  border-radius: 4px;
  overflow: hidden;
}
.post-content :deep(.post-img-wrap[data-state='loading']),
.post-content :deep(.post-img-wrap[data-state='error']) {
  min-height: 120px;
  background: var(--color-surface-muted);
}
.post-content :deep(.post-img-wrap::before) {
  content: '图片加载中…';
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  color: var(--color-text-light);
  background: linear-gradient(90deg, var(--color-surface-muted) 25%, var(--color-surface-muted) 37%, var(--color-surface-muted) 63%);
  background-size: 400% 100%;
  animation: post-img-shimmer 1.4s ease infinite;
}
.post-content :deep(.post-img-wrap[data-state='loaded']::before) {
  display: none;
}
.post-content :deep(.post-img-wrap[data-state='error']::before) {
  content: '图片加载失败';
  background: var(--color-surface-subtle);
  animation: none;
}
.post-content :deep(.post-img-wrap img) {
  display: block;
  max-width: 100%;
  height: auto;
}
.post-content :deep(.post-img-wrap[data-state='loading'] img),
.post-content :deep(.post-img-wrap[data-state='error'] img) {
  opacity: 0;
}
@keyframes post-img-shimmer {
  0% {
    background-position: 100% 50%;
  }
  100% {
    background-position: 0 50%;
  }
}

.comments-box {
  margin-top: 14px;
  background: var(--color-surface-subtle);
  border: 1px solid var(--color-border-light);
  border-radius: 4px;
  padding: 10px 12px;
}

.comments-title {
  font-size: 12px;
  color: var(--color-text-secondary);
  margin-bottom: 6px;
  font-weight: 600;
}

.comment-list {
  list-style: none;
}

.comment-item {
  display: flex;
  gap: 8px;
  font-size: 12px;
  padding: 4px 0;
  border-top: 1px dotted var(--color-border-light);
}

.comment-item:first-child {
  border-top: none;
}

.comment-author {
  color: var(--color-primary);
  flex-shrink: 0;
}

.comment-text {
  flex: 1;
  color: var(--color-text);
}

.comment-time {
  color: var(--color-text-light);
  font-size: 11px;
  flex-shrink: 0;
}

.post-actions {
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px dashed var(--color-border-light);
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 14px;
  font-size: 12px;
}

.post-acts-left {
  display: flex;
  align-items: center;
  gap: 14px;
}

.post-act {
  color: var(--color-text-secondary);
}

.post-act:hover {
  color: var(--color-primary);
}

.link-btn {
  border: none;
  background: none;
  padding: 0;
  font-size: 12px;
  cursor: pointer;
}

.post-locked {
  font-size: 11px;
  color: var(--color-text-light);
  margin-left: auto;
}

.post-pagination {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 18px;
  margin-bottom: 12px;
}

.page-info-text {
  font-size: 12px;
  color: var(--color-text-secondary);
}

.page-btns {
  display: flex;
  gap: 5px;
}

.page-btn,
.page-num {
  display: inline-block;
  padding: 4px 10px;
  border: 1px solid var(--color-border);
  border-radius: 3px;
  font-size: 12px;
  color: var(--color-text);
  background: var(--color-bg-white);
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
}

.page-num.active {
  background: var(--color-primary);
  border-color: var(--color-primary);
  color: #fff;
  font-weight: 600;
}

.quick-reply {
  overflow: hidden;
  margin-bottom: 12px;
}

.reply-body {
  padding: 12px 18px;
}

.reply-login-tip {
  font-size: 12px;
  color: var(--color-warning);
}

.reply-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 10px;
}

.reply-submit,
.btn-primary {
  background: var(--color-primary);
  color: #fff;
  border: none;
  padding: 7px 22px;
  border-radius: 4px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.reply-submit:hover,
.btn-primary:hover {
  background: var(--color-primary-dark);
}

.reply-submit:disabled,
.btn-primary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-plain {
  border: 1px solid var(--color-border);
  background: var(--color-bg-white);
  color: var(--color-text-secondary);
  padding: 7px 18px;
  border-radius: 4px;
  font-size: 13px;
  cursor: pointer;
}

.edit-field + .edit-field {
  margin-top: 14px;
}

.field-label {
  display: block;
  font-size: 13px;
  color: var(--color-text-secondary);
  margin-bottom: 6px;
}

.form-input {
  width: 100%;
  height: 38px;
  border: 1px solid var(--color-border);
  border-radius: 4px;
  padding: 0 10px;
  font-size: 14px;
  box-sizing: border-box;
  outline: none;
}

.form-input:focus {
  border-color: var(--color-primary);
}

.back-forum {
  text-align: center;
  padding: 10px 0 20px;
}

.back-link {
  color: var(--color-primary);
  font-size: 13px;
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
</style>