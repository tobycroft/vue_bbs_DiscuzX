<script setup>
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import api from '@/api'
import { useUserStore } from '@/stores/user'
import { useSiteStore } from '@/stores/site'
import { useToast } from '@/components/common/useToast'
import Loading from '@/components/common/Loading.vue'

const userStore = useUserStore()
const siteStore = useSiteStore()
const { toast } = useToast()

const checking = ref(true)
const error = ref('')
const scope = ref(null)
const rows = ref([])
const loading = ref(false)
const handling = ref({})

const forumNames = computed(() => {
  const map = {}
  siteStore.forumTree.forEach((g) => {
    ;[...(g.forums || []), ...(g.forums || []).flatMap((f) => f.subForums || [])].forEach((f) => {
      map[f.id] = f.name
    })
  })
  return map
})

const scopeText = computed(() => {
  const s = scope.value
  if (!s) return ''
  if (s.is_admin) return '管理员：可查看并处置全站举报；角色分配请在「管理后台」操作。'
  if (s.is_super_moderator) return '超级版主：可管理全站帖子事务与举报，不能分配版块管理角色。'
  const names = (s.moderator_fids || []).map((fid) => forumNames.value[fid] || `版块 ${fid}`)
  return names.length ? `版主：仅可管理 ${names.join('、')} 的举报。` : '版主：暂无可管理的版块。'
})

async function checkScope() {
  checking.value = true
  error.value = ''
  if (!userStore.isLogin) {
    error.value = '请先登录后再访问内容管理。'
    checking.value = false
    return
  }
  try {
    scope.value = await api.moderation.scope()
    await loadReports()
  } catch (e) {
    error.value = e?.message || '没有内容管理权限'
  } finally {
    checking.value = false
  }
}

async function loadReports() {
  loading.value = true
  try {
    const data = await api.moderation.reports()
    rows.value = data?.list || []
  } catch (e) {
    toast(e?.message || '举报列表加载失败', 'error')
  } finally {
    loading.value = false
  }
}

async function handle(row, status) {
  if (handling.value[row.id]) return
  handling.value[row.id] = true
  try {
    await api.moderation.handleReport(row.id, status)
    row.status = status
    row.handled_at = new Date().toLocaleString('zh-CN')
    toast(status === 1 ? '已标记为处理' : '已忽略举报', 'success')
  } catch (e) {
    toast(e?.message || '处理失败', 'error')
  } finally {
    handling.value[row.id] = false
  }
}

function statusText(status) {
  return Number(status) === 1 ? '已处理' : Number(status) === 2 ? '已忽略' : '待处理'
}

function statusClass(status) {
  return Number(status) === 1 ? 'done' : Number(status) === 2 ? 'ignored' : 'pending'
}

onMounted(() => {
  siteStore.load().catch(() => {})
  checkScope()
})
</script>

<template>
  <div class="moderation-page container">
    <div class="card mod-head">
      <div>
        <h2>内容管理</h2>
        <p class="mod-tip">{{ scopeText }}</p>
      </div>
      <button v-if="error" type="button" class="plain-btn" @click="checkScope">重新检查权限</button>
    </div>

    <div v-if="checking" class="card loading-card"><Loading /></div>
    <div v-else-if="error" class="card permission-card">
      <h3>暂时无法使用内容管理</h3>
      <p>{{ error }}</p>
      <RouterLink to="/">返回论坛首页</RouterLink>
    </div>

    <div v-else class="card report-panel">
      <div class="panel-head">
        <div>
          <h3>帖子举报</h3>
          <span class="panel-tip">只显示您有权管理的版块；管理员与超级版主可查看全站举报。</span>
        </div>
        <button type="button" class="primary-btn" :disabled="loading" @click="loadReports">
          {{ loading ? '刷新中…' : '刷新列表' }}
        </button>
      </div>

      <Loading v-if="loading && !rows.length" />
      <div v-else-if="!rows.length" class="empty">暂无待处理举报</div>
      <div v-else class="report-list">
        <div v-for="row in rows" :key="row.id" class="report-item" :class="{ handled: Number(row.status) > 0 }">
          <div class="report-main">
            <div class="report-title">
              <RouterLink :to="`/thread/${row.tid}`" class="thread-link">{{ row.title || `主题 #${row.tid}` }}</RouterLink>
              <span class="forum-tag">{{ forumNames[row.fid] || row.forum_name || `版块 ${row.fid}` }}</span>
              <span class="status-tag" :class="statusClass(row.status)">{{ statusText(row.status) }}</span>
            </div>
            <p class="report-reason">{{ row.reason }}</p>
            <div class="report-meta">
              举报人 {{ row.reporter_name || `UID ${row.reporter_uid}` }} · {{ row.dateline }}
              <template v-if="Number(row.status) > 0"> · 处理人 UID {{ row.handled_by }} · {{ row.handled_at }}</template>
            </div>
          </div>
          <div v-if="Number(row.status) === 0" class="report-actions">
            <button type="button" class="small-btn" :disabled="handling[row.id]" @click="handle(row, 1)">确认处理</button>
            <button type="button" class="small-btn ghost" :disabled="handling[row.id]" @click="handle(row, 2)">忽略</button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.moderation-page { padding: 20px 12px 32px; }
.mod-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 16px 18px; }
.mod-head h2 { margin: 0 0 4px; font-size: 18px; }
.mod-tip, .panel-tip { color: var(--color-text-secondary); font-size: 13px; margin: 0; }
.permission-card, .loading-card { padding: 24px; text-align: center; }
.permission-card h3 { margin: 0 0 8px; }
.report-panel { margin-top: 14px; padding: 16px 18px; }
.panel-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 14px; }
.panel-head h3 { margin: 0 0 4px; font-size: 16px; }
.empty { padding: 32px; text-align: center; color: var(--color-text-light); }
.report-list { display: flex; flex-direction: column; gap: 10px; }
.report-item { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; border: 1px solid var(--color-border); border-radius: 4px; padding: 12px 14px; }
.report-item.handled { opacity: 0.72; }
.report-title { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
.thread-link { color: var(--color-primary); font-weight: 600; }
.forum-tag { background: var(--color-primary-light); color: var(--color-primary); border-radius: 3px; padding: 1px 7px; font-size: 12px; }
.status-tag { border-radius: 3px; padding: 1px 7px; font-size: 12px; }
.status-tag.pending { background: #fff7e6; color: #d48806; }
.status-tag.done { background: #f6ffed; color: #389e0d; }
.status-tag.ignored { background: #f5f5f5; color: #8c8c8c; }
.report-reason { margin: 8px 0 4px; font-size: 13px; }
.report-meta { color: var(--color-text-light); font-size: 12px; }
.report-actions { display: flex; gap: 8px; flex-shrink: 0; }
.small-btn { border: 1px solid var(--color-primary); background: var(--color-primary); color: #fff; border-radius: 4px; padding: 5px 12px; font-size: 12px; cursor: pointer; }
.small-btn.ghost { background: #fff; color: var(--color-text-secondary); border-color: var(--color-border); }
.small-btn:disabled { opacity: 0.55; cursor: not-allowed; }
.primary-btn, .plain-btn { border-radius: 4px; padding: 6px 14px; font-size: 13px; cursor: pointer; }
.primary-btn { border: 1px solid var(--color-primary); background: var(--color-primary); color: #fff; }
.plain-btn { border: 1px solid var(--color-border); background: #fff; color: var(--color-text-secondary); }
</style>
