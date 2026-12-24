<script setup>
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import api from '@/api'
import { useUserStore } from '@/stores/user'
import { useSiteStore } from '@/stores/site'
import { useToast } from '@/components/common/useToast'
import { fullTime } from '@/utils/format'
import Loading from '@/components/common/Loading.vue'

const userStore = useUserStore()
const siteStore = useSiteStore()
const { toast } = useToast()

const checking = ref(true)
const error = ref('')
const scope = ref(null)
const activePanel = ref('reports')
const isAdmin = computed(() => !!scope.value?.is_admin)
const rows = ref([])
const loading = ref(false)
const handling = ref({})
const auditRows = ref([])
const pendingRows = ref([])
const reviewedRows = ref([])
const threadTab = ref('pending')
const threadLoading = ref(false)
const visibleThreads = computed(() => (threadTab.value === 'pending' ? pendingRows.value : reviewedRows.value))
const auditSaving = ref({})
const threadSaving = ref({})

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
  if (s.is_admin) return '管理员：可查看并处置全站举报；仅管理员可开关新帖审核，角色分配请在「管理后台」操作。'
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
    const tasks = [loadReports(), loadThreads()]
    // 新帖审核开关仅管理员可查看与操作，非管理员不必请求该接口。
    if (isAdmin.value) tasks.push(loadAuditSettings())
    await Promise.all(tasks)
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

async function loadAuditSettings() {
  try {
    const data = await api.moderation.forumAudit()
    auditRows.value = data?.list || []
  } catch (e) {
    toast(e?.message || '审核设置加载失败', 'error')
  }
}

async function toggleForumAudit(row) {
  if (!isAdmin.value || auditSaving.value[row.fid]) return
  auditSaving.value[row.fid] = true
  try {
    const data = await api.moderation.updateForumAudit(row.fid, !row.audit_new_threads)
    row.audit_new_threads = !!data?.audit_new_threads
    await loadThreads()
    toast('审核设置已保存', 'success')
  } catch (e) {
    toast(e?.message || '审核设置保存失败', 'error')
  } finally {
    auditSaving.value[row.fid] = false
  }
}

async function loadThreads() {
  threadLoading.value = true
  try {
    const [pending, approved, rejected] = await Promise.all([
      api.moderation.threads({ status: 0, limit: 100 }),
      api.moderation.threads({ status: 1, limit: 100 }),
      api.moderation.threads({ status: 2, limit: 100 }),
    ])
    pendingRows.value = pending?.list || []
    // 已审核 = 已通过 + 已拒绝，且后端已限定为当前启用审核的版块。
    reviewedRows.value = [...(approved?.list || []), ...(rejected?.list || [])]
  } catch (e) {
    toast(e?.message || '帖子列表加载失败', 'error')
  } finally {
    threadLoading.value = false
  }
}

async function auditThread(row, status) {
  if (threadSaving.value[row.tid]) return
  threadSaving.value[row.tid] = true
  try {
    await api.moderation.auditThread(row.tid, status)
    row.audit_status = status
    pendingRows.value = pendingRows.value.filter((item) => item.tid !== row.tid)
    reviewedRows.value = [{ ...row }, ...reviewedRows.value]
    threadTab.value = 'reviewed'
    toast('审核状态已保存', 'success')
  } catch (e) {
    toast(e?.message || '审核失败', 'error')
  } finally {
    threadSaving.value[row.tid] = false
  }
}

async function setReadLevel(row, level) {
  if (threadSaving.value[row.tid]) return
  threadSaving.value[row.tid] = true
  try {
    await api.moderation.setThreadReadLevel(row.tid, level)
    row.read_level = Number(level)
    toast('阅读等级已保存', 'success')
  } catch (e) {
    toast(e?.message || '阅读等级保存失败', 'error')
  } finally {
    threadSaving.value[row.tid] = false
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

    <div v-else class="mod-layout">
      <aside class="card mod-sidebar">
        <div class="side-title">内容管理</div>
        <button type="button" class="side-item" :class="{ active: activePanel === 'reports' }" @click="activePanel = 'reports'">帖子举报</button>
        <button type="button" class="side-item" :class="{ active: activePanel === 'threads' }" @click="activePanel = 'threads'">帖子审核与权限</button>
        <button v-if="isAdmin" type="button" class="side-item" :class="{ active: activePanel === 'audit' }" @click="activePanel = 'audit'">新帖审核</button>
      </aside>

      <main class="mod-main">
        <section v-show="activePanel === 'reports'" class="card report-panel">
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
              举报人 {{ row.reporter_name || `UID ${row.reporter_uid}` }} · {{ fullTime(row.dateline) }}
              <template v-if="Number(row.status) > 0"> · 处理人 UID {{ row.handled_by }} · {{ row.handled_at }}</template>
            </div>
          </div>
          <div v-if="Number(row.status) === 0" class="report-actions">
            <button type="button" class="small-btn" :disabled="handling[row.id]" @click="handle(row, 1)">确认处理</button>
            <button type="button" class="small-btn ghost" :disabled="handling[row.id]" @click="handle(row, 2)">忽略</button>
          </div>
        </div>
      </div>
        </section>

        <section v-if="isAdmin" v-show="activePanel === 'audit'" class="card audit-panel">
        <div class="panel-head">
          <div>
            <h3>新帖审核</h3>
            <span class="panel-tip">开启后普通用户新帖需审核，可在本页帖子列表中处理。</span>
          </div>
          <button type="button" class="primary-btn" @click="loadAuditSettings">刷新设置</button>
        </div>
        <div v-if="!auditRows.length" class="empty">暂无可管理的版块</div>
        <div v-else class="switch-list">
          <div v-for="row in auditRows" :key="row.fid" class="switch-row">
            <span>{{ row.name }}</span>
            <button class="small-btn" :class="row.audit_new_threads ? 'audit-on' : 'audit-off'" type="button" :disabled="auditSaving[row.fid]" @click="toggleForumAudit(row)">
              {{ row.audit_new_threads ? '已开启，点击关闭' : '未开启，点击开启' }}
            </button>
          </div>
        </div>
        </section>

        <section v-show="activePanel === 'threads'" class="card thread-panel">
        <div class="panel-head">
          <div>
            <h3>帖子审核与权限</h3>
            <span class="panel-tip">仅显示当前开启新帖审核、且您有权管理的版块。</span>
          </div>
          <button type="button" class="primary-btn" :disabled="threadLoading" @click="loadThreads">
            {{ threadLoading ? '刷新中…' : '刷新列表' }}
          </button>
        </div>
        <div class="thread-tabs">
          <button type="button" class="tab-btn" :class="{ active: threadTab === 'pending' }" @click="threadTab = 'pending'">待审核（{{ pendingRows.length }}）</button>
          <button type="button" class="tab-btn" :class="{ active: threadTab === 'reviewed' }" @click="threadTab = 'reviewed'">已审核（{{ reviewedRows.length }}）</button>
        </div>
        <Loading v-if="threadLoading && !visibleThreads.length" />
        <div v-else-if="!visibleThreads.length" class="empty">{{ threadTab === 'pending' ? '暂无待审核帖子' : '暂无已审核帖子' }}</div>
        <div v-else class="thread-list">
          <div v-for="t in visibleThreads" :key="t.tid" class="thread-item">
            <div class="thread-main">
              <RouterLink :to="`/thread/${t.tid}`" class="thread-link">{{ t.title }}</RouterLink>
              <span class="section-hint">{{ t.forum_name || ('版块 ' + t.fid) }} · {{ t.author_name }} · LV{{ t.read_level || 0 }} · {{ fullTime(t.dateline) }}</span>
            </div>
            <div class="thread-actions">
              <select :value="Number(t.read_level) || 0" class="fid-select" @change="setReadLevel(t, $event.target.value)">
                <option v-for="n in 7" :key="n" :value="n - 1">LV{{ n - 1 }}</option>
              </select>
              <button v-if="Number(t.audit_status) === 0" type="button" class="small-btn" :disabled="threadSaving[t.tid]" @click="auditThread(t, 1)">通过</button>
              <button v-if="Number(t.audit_status) === 0" type="button" class="small-btn ghost" :disabled="threadSaving[t.tid]" @click="auditThread(t, 2)">拒绝</button>
              <span v-else class="status-tag" :class="Number(t.audit_status) === 1 ? 'done' : 'ignored'">
                {{ Number(t.audit_status) === 1 ? '已通过' : '已拒绝' }}
              </span>
            </div>
          </div>
        </div>
        </section>
      </main>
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
.mod-layout { display: flex; gap: 14px; align-items: flex-start; }
.mod-sidebar { width: 200px; flex-shrink: 0; padding: 12px 0; position: sticky; top: 16px; }
.mod-main { flex: 1; min-width: 0; }
.side-title { padding: 4px 16px; font-size: 12px; font-weight: 600; color: var(--color-text-light); }
.side-item { display: block; width: 100%; text-align: left; border: none; border-left: 3px solid transparent; background: none; padding: 9px 16px; font-size: 13px; color: var(--color-text-secondary); cursor: pointer; }
.side-item:hover, .side-item.active { color: var(--color-primary); background: var(--color-primary-light); border-left-color: var(--color-primary); }
.report-panel { padding: 16px 18px; }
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
.status-tag.pending { background: var(--color-surface-warning); color: var(--color-warning-text); }
.status-tag.done { background: var(--color-surface-success); color: var(--color-success); }
.status-tag.ignored { background: var(--color-surface-muted); color: var(--color-text-secondary); }
.report-reason { margin: 8px 0 4px; font-size: 13px; }
.report-meta { color: var(--color-text-light); font-size: 12px; }
.report-actions { display: flex; gap: 8px; flex-shrink: 0; }
.small-btn { border: 1px solid var(--color-primary); background: var(--color-primary); color: #fff; border-radius: 4px; padding: 5px 12px; font-size: 12px; cursor: pointer; }
.small-btn.ghost { background: var(--color-bg-white); color: var(--color-text-secondary); border-color: var(--color-border); }
.small-btn:disabled { opacity: 0.55; cursor: not-allowed; }
.primary-btn, .plain-btn { border-radius: 4px; padding: 6px 14px; font-size: 13px; cursor: pointer; }
.primary-btn { border: 1px solid var(--color-primary); background: var(--color-primary); color: #fff; }
.plain-btn { border: 1px solid var(--color-border); background: var(--color-bg-white); color: var(--color-text-secondary); }
.audit-panel, .thread-panel { margin-top: 14px; padding: 16px 18px; }
.switch-list, .thread-list { display: flex; flex-direction: column; gap: 10px; }
.switch-row, .thread-item { display: flex; align-items: center; justify-content: space-between; gap: 12px; border: 1px solid var(--color-border); border-radius: 4px; padding: 10px 12px; }
.thread-item { align-items: flex-start; }
.thread-tabs { display: flex; gap: 8px; margin-bottom: 12px; border-bottom: 1px solid var(--color-border); }
.tab-btn { border: none; border-bottom: 2px solid transparent; background: none; padding: 6px 10px; font-size: 13px; color: var(--color-text-secondary); cursor: pointer; }
.tab-btn:hover, .tab-btn.active { color: var(--color-primary); border-bottom-color: var(--color-primary); }
.thread-main { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.section-hint { color: var(--color-text-light); font-size: 12px; }
.thread-actions { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
.fid-select { border: 1px solid var(--color-border); border-radius: 4px; padding: 5px 8px; font-size: 12px; background: var(--color-bg-white); color: var(--color-text-secondary); }
.small-btn.audit-on { background: var(--color-success); border-color: var(--color-success); color: #fff; }
.small-btn.audit-off { background: var(--color-surface-muted); border-color: var(--color-border); color: var(--color-text-secondary); }

@media (max-width: 860px) {
  .mod-layout { flex-direction: column; }
  .mod-sidebar { width: 100%; position: static; display: flex; flex-wrap: wrap; padding: 8px; }
  .side-title { width: 100%; }
  .side-item { width: auto; border-left: none; border-bottom: 2px solid transparent; }
  .side-item:hover, .side-item.active { border-left-color: transparent; border-bottom-color: var(--color-primary); }
  .audit-panel, .thread-panel { margin-top: 14px; }
}
</style>
