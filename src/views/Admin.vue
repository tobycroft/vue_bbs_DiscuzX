<template>
  <div class="admin-page container">
    <div class="card admin-head">
      <div>
        <h2>管理后台</h2>
        <p class="admin-tip">该页面需要管理员权限，可搜索用户、分配角色并调整积分。</p>
      </div>
      <button v-if="authError" type="button" class="plain-btn" @click="retry">重新检查权限</button>
    </div>

    <div v-if="authError" class="card permission-card">
      <h3>暂时无法使用管理后台</h3>
      <p>{{ authError }}</p>
      <RouterLink to="/" class="text-link">返回论坛首页</RouterLink>
    </div>

    <div v-else-if="checking" class="card loading-card">
      <Loading />
    </div>

    <template v-else>
      <form class="card settings-card" @submit.prevent="saveSiteSettings">
        <div class="settings-head">
          <h3>站点设置</h3>
          <span class="settings-tip">设置站点名称与 Logo 图片地址；Logo 留空则使用文字站点名。</span>
        </div>
        <div class="settings-grid">
          <label class="settings-field">
            <span>站点名称</span>
            <input v-model.trim="siteForm.site_name" class="small-input" type="text" maxlength="60" placeholder="DiscuzX 社区" />
          </label>
          <label class="settings-field site-logo-field">
            <span>站点 Logo 地址</span>
            <input v-model.trim="siteForm.site_logo" class="logo-input" type="text" maxlength="500" placeholder="https://.../logo.png（留空用文字）" />
          </label>
          <button class="primary-btn settings-save" type="submit" :disabled="siteSaving">保存站点设置</button>
        </div>
        <div v-if="siteForm.site_logo" class="site-logo-preview">
          <img :src="siteForm.site_logo" alt="Logo 预览" @error="onLogoError" />
        </div>
      </form>

      <div class="card settings-card">
        <div class="settings-head">
          <h3>论坛开关</h3>
          <span class="settings-tip">关闭后普通用户无法访问论坛，仅管理员可登录并继续管理；开关操作仅超级管理员可用。</span>
        </div>
        <div class="forum-status-row">
          <span class="forum-status-label">当前状态：<strong :class="forumClosed ? 'status-closed' : 'status-open'">{{ forumClosed ? '已关闭' : '开放中' }}</strong></span>
          <button v-if="userStore.isSuperAdmin" class="primary-btn" type="button" :disabled="forumStatusSaving" @click="setForumClosed(!forumClosed)">
            {{ forumStatusSaving ? '处理中…' : forumClosed ? '开启论坛' : '关闭论坛' }}
          </button>
          <span v-else class="section-hint">仅超级管理员可切换论坛开关</span>
        </div>
      </div>

      <form class="card settings-card" @submit.prevent="saveForumLevels">
        <div class="settings-head">
          <h3>版块等级门槛</h3>
          <span class="settings-tip">每 100 积分升 1 级；管理员、超级版主与对应版主不受限制。</span>
        </div>
        <div v-if="levelLoading" class="section-hint">等级配置加载中…</div>
        <div v-else class="level-table">
          <div class="level-row level-row-head">
            <span>版块</span>
            <span>访问所需等级</span>
            <span>发帖/回帖所需等级</span>
          </div>
          <div v-for="row in forumLevels" :key="row.fid" class="level-row">
            <span class="level-name">{{ row.name }}</span>
            <input v-model.number="row.view_level" class="small-input" type="number" min="1" max="100" />
            <input v-model.number="row.post_level" class="small-input" type="number" min="1" max="100" />
          </div>
        </div>
        <button class="primary-btn level-save" type="submit" :disabled="levelSaving || levelLoading">
          {{ levelSaving ? '保存中…' : '保存等级门槛' }}
        </button>
      </form>

      <form class="card settings-card" @submit.prevent="saveDashboardSettings">
        <div class="settings-head">
          <h3>看板数量配置</h3>
          <span class="settings-tip">分别控制首页四个看板板块的条数（1–50），轮播图高度随列表条数自动变化。</span>
        </div>
        <div class="settings-grid">
          <label v-for="item in dashboardFields" :key="item.key" class="settings-field">
            <span>{{ item.label }}</span>
            <input v-model.number="dashboardForm[item.key]" class="small-input" type="number" min="1" max="50" />
          </label>
          <button class="primary-btn settings-save" type="submit" :disabled="settingsSaving">保存配置</button>
        </div>
      </form>

      <form class="card search-card" @submit.prevent="searchUsers">
        <input v-model.trim="searchQuery" class="search-input" type="search" placeholder="输入用户名或邮箱搜索用户" />
        <button class="primary-btn" type="submit" :disabled="listLoading">搜索用户</button>
      </form>

      <Loading v-if="listLoading && !users.length" />
      <EmptyState v-else-if="!users.length" text="没有找到用户" />

      <div v-else class="user-list">
        <div v-for="u in users" :key="u.uid" class="card user-card">
          <div class="user-summary">
            <div class="user-main">
              <strong class="user-name">{{ u.username || '未命名用户' }}</strong>
              <span class="user-meta">UID {{ u.uid }}</span>
              <span class="user-meta">{{ u.group_name || '会员' }}</span>
              <span v-if="u.email" class="user-meta">{{ u.email }}</span>
              <span class="user-meta credits">积分 {{ u.credits || 0 }}</span>
            </div>
            <div class="user-dates">
              注册 {{ formatDate(u.regdate) }} · 最近访问 {{ formatDate(u.lastvisit) }}
            </div>
          </div>

          <div class="admin-section">
            <div class="section-title">角色管理</div>
            <div v-if="u.roleLoading" class="section-hint">角色加载中…</div>
            <template v-else>
              <div class="role-row">
                <span class="role-label">版主</span>
                <select v-model.number="moderatorFids[u.uid]" class="fid-select" :disabled="busyUids[u.uid]">
                  <option :value="0">请选择版块</option>
                  <option v-for="f in forumOptions" :key="f.id" :value="f.id">{{ f.name }}</option>
                </select>
                <button
                  class="small-btn"
                  type="button"
                  :disabled="busyUids[u.uid]"
                  @click="assignRole(u, 'moderator', moderatorFids[u.uid])"
                >分配版主</button>
                <span v-if="moderatorRoles(u).length" class="role-tags">
                  <span v-for="r in moderatorRoles(u)" :key="`moderator-${r.fid}`" class="role-tag">
                    {{ roleLabel(r) }}
                    <button
                      type="button"
                      class="tag-remove"
                      :disabled="busyUids[u.uid]"
                      @click="revokeRole(u, 'moderator', r.fid)"
                    >撤销</button>
                  </span>
                </span>
                <span v-else class="section-hint">未分配</span>
              </div>

              <div v-for="item in globalRoles" :key="item.role" v-show="canManageRole(item.role)" class="role-row">
                <span class="role-label">{{ item.label }}</span>
                <template v-if="hasRole(u, item.role)">
                  <span class="role-tag active">已拥有</span>
                  <button
                    class="small-btn"
                    type="button"
                    :disabled="busyUids[u.uid]"
                    @click="revokeRole(u, item.role)"
                  >撤销{{ item.label }}</button>
                </template>
                <template v-else>
                  <span class="section-hint">未分配</span>
                  <button
                    class="small-btn"
                    type="button"
                    :disabled="busyUids[u.uid]"
                    @click="assignRole(u, item.role)"
                  >分配{{ item.label }}</button>
                </template>
              </div>
            </template>
          </div>

          <div class="admin-section">
            <div class="section-title">调整积分</div>
            <div class="credit-row">
              <input v-model.number="creditForms[u.uid].delta" class="small-input" type="number" placeholder="增减值，如 10 或 -10" />
              <input v-model.trim="creditForms[u.uid].remark" class="remark-input" type="text" placeholder="备注（可选）" maxlength="120" />
              <button
                class="small-btn"
                type="button"
                :disabled="busyUids[u.uid]"
                @click="adjustCredits(u)"
              >调整积分</button>
            </div>
          </div>
        </div>
      </div>

      <div v-if="listLoading && users.length" class="loading-more"><Loading /></div>
      <div v-if="hasMore" class="load-more">
        <button class="plain-btn" type="button" :disabled="listLoading" @click="loadMoreUsers">加载更多用户</button>
      </div>
    </template>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { RouterLink } from 'vue-router'
import api from '@/api'
import { useSiteStore } from '@/stores/site'
import { useUserStore } from '@/stores/user'
import { useToast } from '@/components/common/useToast'
import { relativeTime } from '@/utils/format'
import Loading from '@/components/common/Loading.vue'
import EmptyState from '@/components/common/EmptyState.vue'

const pageSize = 30
const globalRoles = [
  { role: 'super_moderator', label: '超级版主' },
  { role: 'admin', label: '管理员', superAdminOnly: true },
]

const siteStore = useSiteStore()
const userStore = useUserStore()
const { toast } = useToast()

const checking = ref(true)
const authError = ref('')
const searchQuery = ref('')
const users = ref([])
const listLoading = ref(false)
const hasMore = ref(false)
const beforeUid = ref(0)
const moderatorFids = reactive({})
const creditForms = reactive({})
const busyUids = reactive({})

const dashboardFields = [
  { key: 'dashboard_image_count', label: '轮播图片数量' },
  { key: 'dashboard_latest_threads_count', label: '最新发帖数量' },
  { key: 'dashboard_latest_replies_count', label: '最新回复数量' },
  { key: 'dashboard_hot_topics_count', label: '最新热帖数量' },
]
const defaultDashboardSettings = () => ({
  dashboard_image_count: 12,
  dashboard_latest_threads_count: 12,
  dashboard_latest_replies_count: 12,
  dashboard_hot_topics_count: 12,
})
const dashboardForm = reactive(defaultDashboardSettings())
const settingsSaving = ref(false)
const siteForm = reactive({ site_name: '', site_logo: '' })
const siteSaving = ref(false)
const forumClosed = ref(false)
const forumStatusSaving = ref(false)
const forumLevels = ref([])
const levelLoading = ref(false)
const levelSaving = ref(false)

const forumOptions = computed(() =>
  siteStore.forumTree.flatMap((group) =>
    group.forums.flatMap((forum) => [forum, ...(forum.subForums || [])]),
  ),
)

function ensureCreditForm(uid) {
  if (!creditForms[uid]) creditForms[uid] = { delta: 0, remark: '' }
  return creditForms[uid]
}

function formatDate(value) {
  return value ? relativeTime(value) : '—'
}

function roleLabel(row) {
  if (row.role === 'moderator') {
    const fid = Number(row.fid) || 0
    const name = forumOptions.value.find((f) => f.id === fid)?.name || `fid ${fid}`
    return `版主（${name}）`
  }
  if (row.role === 'super_moderator') return '超级版主'
  if (row.role === 'admin') return '管理员'
  return row.role
}

function moderatorRoles(user) {
  return (user.roles || []).filter((r) => r.role === 'moderator')
}

function hasRole(user, role, fid = 0) {
  return (user.roles || []).some((r) => r.role === role && (Number(r.fid) || 0) === fid)
}

function canManageRole(role) {
  const item = globalRoles.find((r) => r.role === role)
  return !item?.superAdminOnly || userStore.isSuperAdmin
}

function friendlyError(error, fallback) {
  const message = String(error?.message || '')
  if (error?.code === 403 || /权限|管理员|Auth_fail/i.test(message)) {
    return '当前账号没有管理员权限，请联系站点管理员分配后重试。'
  }
  return message || fallback
}

function handleError(error, fallback) {
  const message = friendlyError(error, fallback)
  if (message.includes('没有管理员权限')) authError.value = message
  else toast(message, 'error')
}

async function loadUserRoles(user) {
  user.roleLoading = true
  try {
    user.roles = (await api.admin.roles(user.uid)) || []
  } catch (e) {
    user.roles = []
    handleError(e, '角色列表加载失败')
  } finally {
    user.roleLoading = false
  }
}

async function loadUsers(reset = true) {
  if (reset) beforeUid.value = 0
  listLoading.value = true
  try {
    const data = await api.admin.users({
      q: searchQuery.value.trim(),
      before_uid: beforeUid.value,
      limit: pageSize,
    })
    const list = data?.list || []
    list.forEach((u) => {
      u.roles = []
      u.roleLoading = false
      moderatorFids[u.uid] = 0
      ensureCreditForm(u.uid)
    })
    users.value = reset ? list : [...users.value, ...list]
    hasMore.value = !!data?.has_more
    const last = users.value[users.value.length - 1]
    beforeUid.value = hasMore.value && last ? Number(last.uid) || 0 : 0
    await Promise.all(users.value.map(loadUserRoles))
  } catch (e) {
    if (reset) users.value = []
    hasMore.value = false
    handleError(e, '用户列表加载失败')
  } finally {
    listLoading.value = false
  }
}

function onLogoError(event) {
  event.target.style.display = 'none'
}

async function loadSiteSettings() {
  try {
    const data = await api.admin.siteSettings()
    siteForm.site_name = data?.site_name || ''
    siteForm.site_logo = data?.site_logo || ''
  } catch (e) {
    toast('站点设置加载失败', 'error')
  }
}

async function saveSiteSettings() {
  if (!siteForm.site_name) {
    toast('请填写站点名称', 'warning')
    return
  }
  siteSaving.value = true
  try {
    const data = await api.admin.updateSiteSettings({
      site_name: siteForm.site_name,
      site_logo: siteForm.site_logo,
    })
    siteForm.site_name = data?.site_name || siteForm.site_name
    siteForm.site_logo = data?.site_logo || ''
    await siteStore.load(true)
    toast('站点设置已保存', 'success')
  } catch (e) {
    handleError(e, '站点设置保存失败')
  } finally {
    siteSaving.value = false
  }
}

async function loadForumStatus() {
  try {
    const data = await api.admin.forumStatus()
    forumClosed.value = !!data?.closed
  } catch (e) {
    handleError(e, '论坛状态加载失败')
  }
}

async function setForumClosed(closed) {
  forumStatusSaving.value = true
  try {
    const data = await api.admin.updateForumStatus(closed)
    forumClosed.value = !!data?.closed
    await siteStore.load(true)
    toast(forumClosed.value ? '论坛已关闭，仅管理员可访问' : '论坛已开放', 'success')
  } catch (e) {
    handleError(e, '论坛状态保存失败')
  } finally {
    forumStatusSaving.value = false
  }
}

async function loadForumLevels() {
  levelLoading.value = true
  try {
    const data = await api.admin.forumLevels()
    forumLevels.value = (data?.list || []).map((row) => ({
      ...row,
      view_level: Number(row.view_level) || 1,
      post_level: Number(row.post_level) || 1,
    }))
  } catch (e) {
    handleError(e, '等级门槛加载失败')
  } finally {
    levelLoading.value = false
  }
}

async function saveForumLevels() {
  levelSaving.value = true
  try {
    for (const row of forumLevels.value) {
      const view = Number(row.view_level)
      const post = Number(row.post_level)
      if (!Number.isInteger(view) || !Number.isInteger(post) || view < 1 || view > 100 || post < 1 || post > 100) {
        toast(`${row.name} 的等级需为 1 到 100 之间的整数`, 'warning')
        return
      }
    }
    for (const row of forumLevels.value) {
      await api.admin.updateForumLevels(row.fid, row.view_level, row.post_level)
    }
    toast('等级门槛已保存', 'success')
    await siteStore.load(true)
  } catch (e) {
    handleError(e, '等级门槛保存失败')
  } finally {
    levelSaving.value = false
  }
}

async function loadDashboardSettings() {
  try {
    const data = await api.admin.dashboardSettings()
    Object.assign(dashboardForm, defaultDashboardSettings(), data || {})
  } catch (e) {
    toast('看板配置加载失败', 'error')
  }
}

async function saveDashboardSettings() {
  settingsSaving.value = true
  try {
    const payload = {}
    for (const item of dashboardFields) {
      const n = Number(dashboardForm[item.key])
      if (!Number.isInteger(n) || n < 1 || n > 50) {
        toast(`${item.label}需为 1 到 50 之间的整数`, 'warning')
        return
      }
      payload[item.key] = n
    }
    const data = await api.admin.updateDashboardSettings(payload)
    Object.assign(dashboardForm, defaultDashboardSettings(), data || {})
    toast('看板配置已保存', 'success')
  } catch (e) {
    handleError(e, '看板配置保存失败')
  } finally {
    settingsSaving.value = false
  }
}

async function checkAdmin() {
  checking.value = true
  authError.value = ''
  users.value = []
  if (!userStore.isLogin) {
    authError.value = '请先登录管理员账号后再访问管理后台。'
    checking.value = false
    return
  }
  await loadUsers(true)
  if (authError.value) return
  await loadSiteSettings()
  await loadForumStatus()
  await loadForumLevels()
  await loadDashboardSettings()
  checking.value = false
}

function retry() {
  checkAdmin()
}

function searchUsers() {
  loadUsers(true)
}

function loadMoreUsers() {
  if (!listLoading.value && hasMore.value) loadUsers(false)
}

async function assignRole(user, role, fid = 0) {
  if (!canManageRole(role)) {
    toast('只有超级管理员可以分配管理员', 'warning')
    return
  }
  const fidValue = role === 'moderator' ? Number(fid) || 0 : 0
  if (role === 'moderator' && !fidValue) {
    toast('请先选择版块', 'warning')
    return
  }
  busyUids[user.uid] = true
  try {
    await api.admin.assignRole(user.uid, role, fidValue)
    toast('角色已分配', 'success')
    await loadUserRoles(user)
  } catch (e) {
    handleError(e, '分配角色失败')
  } finally {
    busyUids[user.uid] = false
  }
}

async function revokeRole(user, role, fid = 0) {
  if (!canManageRole(role)) {
    toast('只有超级管理员可以撤销管理员', 'warning')
    return
  }
  const fidValue = role === 'moderator' ? Number(fid) || 0 : 0
  busyUids[user.uid] = true
  try {
    await api.admin.revokeRole(user.uid, role, fidValue)
    toast('角色已撤销', 'success')
    await loadUserRoles(user)
  } catch (e) {
    handleError(e, '撤销角色失败')
  } finally {
    busyUids[user.uid] = false
  }
}

async function adjustCredits(user) {
  const form = ensureCreditForm(user.uid)
  const delta = Number(form.delta)
  if (!Number.isInteger(delta) || delta === 0) {
    toast('请输入非零整数作为积分增减值', 'warning')
    return
  }
  busyUids[user.uid] = true
  try {
    const data = await api.admin.adjustCredits(user.uid, delta, form.remark)
    user.credits = Number(data?.credits ?? (Number(user.credits) || 0) + delta)
    form.delta = 0
    form.remark = ''
    toast('积分已调整', 'success')
  } catch (e) {
    handleError(e, '积分调整失败')
  } finally {
    busyUids[user.uid] = false
  }
}

onMounted(() => {
  siteStore.load().catch(() => {})
  checkAdmin()
})
</script>

<style scoped>
.admin-page {
  padding: 20px 12px 32px;
}
.admin-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 16px 18px;
  margin-bottom: 12px;
}
.admin-head h2 {
  margin: 0 0 6px;
  font-size: 18px;
}
.admin-tip {
  margin: 0;
  font-size: 13px;
  color: var(--color-text-secondary);
}
.permission-card,
.loading-card {
  padding: 28px 20px;
  text-align: center;
}
.permission-card h3 {
  margin: 0 0 10px;
  font-size: 16px;
}
.permission-card p {
  margin: 0 0 14px;
  font-size: 13px;
  color: var(--color-text-secondary);
}
.text-link {
  color: var(--color-primary);
  font-size: 13px;
}
.forum-status-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-top: 14px;
}
.forum-status-label {
  font-size: 13px;
  color: var(--color-text-secondary);
}
.status-open {
  color: var(--color-primary);
}
.status-closed {
  color: var(--color-danger);
}
.search-card {
  display: flex;
  gap: 8px;
  padding: 14px 16px;
  margin-bottom: 12px;
}
.search-input,
.small-input,
.remark-input,
.fid-select {
  height: 34px;
  border: 1px solid var(--color-border);
  border-radius: 4px;
  padding: 0 10px;
  font-size: 13px;
  outline: none;
  background: #fff;
  box-sizing: border-box;
}
.search-input {
  flex: 1;
}
.search-input:focus,
.small-input:focus,
.remark-input:focus,
.fid-select:focus {
  border-color: var(--color-primary);
}
.primary-btn {
  border: none;
  background: var(--color-primary);
  color: #fff;
  border-radius: 4px;
  padding: 0 18px;
  font-size: 13px;
  cursor: pointer;
}
.primary-btn:disabled,
.plain-btn:disabled,
.small-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.plain-btn {
  border: 1px solid var(--color-border);
  background: #fff;
  color: var(--color-text-secondary);
  border-radius: 4px;
  padding: 7px 16px;
  font-size: 13px;
  cursor: pointer;
}
.plain-btn:hover {
  border-color: var(--color-primary);
  color: var(--color-primary);
}
.user-list {
  display: grid;
  gap: 12px;
}
.user-card {
  padding: 16px 18px;
}
.user-summary {
  padding-bottom: 12px;
  border-bottom: 1px dashed var(--color-border-light);
  margin-bottom: 12px;
}
.user-main {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}
.user-name {
  font-size: 15px;
}
.user-meta {
  font-size: 12px;
  color: var(--color-text-secondary);
}
.user-meta.credits {
  color: var(--color-warning);
  font-weight: 600;
}
.user-dates {
  margin-top: 6px;
  font-size: 12px;
  color: var(--color-text-light);
}
.admin-section + .admin-section {
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px dashed var(--color-border-light);
}
.section-title {
  font-size: 13px;
  font-weight: 600;
  margin-bottom: 8px;
}
.section-hint {
  font-size: 12px;
  color: var(--color-text-light);
}
.level-table { display: flex; flex-direction: column; gap: 6px; margin-bottom: 12px; }
.level-row { display: grid; grid-template-columns: 2fr 1fr 1fr; align-items: center; gap: 12px; font-size: 13px; }
.level-row-head { color: var(--color-text-secondary); font-weight: 600; }
.level-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.level-save { margin-top: 4px; }
.role-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  padding: 5px 0;
}
.role-label {
  width: 72px;
  flex-shrink: 0;
  font-size: 13px;
  color: var(--color-text-secondary);
}
.fid-select {
  width: 180px;
}
.small-btn {
  border: 1px solid var(--color-border);
  background: #fff;
  color: var(--color-text-secondary);
  border-radius: 4px;
  padding: 5px 12px;
  font-size: 12px;
  cursor: pointer;
}
.small-btn:hover {
  border-color: var(--color-primary);
  color: var(--color-primary);
}
.role-tags {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}
.role-tag {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 8px;
  border-radius: 12px;
  background: var(--color-primary-light);
  color: var(--color-primary);
  font-size: 12px;
}
.tag-remove {
  border: none;
  background: none;
  color: inherit;
  font-size: 12px;
  cursor: pointer;
  padding: 0;
}
.tag-remove:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.credit-row {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.small-input {
  width: 190px;
}
.remark-input {
  flex: 1;
  min-width: 180px;
}
.loading-more,
.load-more {
  text-align: center;
  padding: 16px 0 4px;
}
.settings-card {
  padding: 14px 16px;
  margin-bottom: 12px;
}
.settings-head {
  display: flex;
  align-items: baseline;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 10px;
}
.settings-head h3 {
  margin: 0;
  font-size: 14px;
}
.settings-tip {
  font-size: 12px;
  color: var(--color-text-light);
}
.settings-grid {
  display: flex;
  align-items: flex-end;
  gap: 12px;
  flex-wrap: wrap;
}
.settings-field {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--color-text-secondary);
}
.settings-field .small-input {
  width: 96px;
}
.site-logo-field {
  flex: 1;
  min-width: 240px;
}
.site-logo-field .logo-input {
  flex: 1;
  height: 34px;
  border: 1px solid var(--color-border);
  border-radius: 4px;
  padding: 0 10px;
  font-size: 13px;
  outline: none;
}
.site-logo-field .logo-input:focus {
  border-color: var(--color-primary);
}
.site-logo-preview {
  margin-top: 10px;
}
.site-logo-preview img {
  max-height: 48px;
  max-width: 220px;
  border: 1px solid var(--color-border-light);
  border-radius: 4px;
}
.settings-save {
  height: 34px;
}
</style>
