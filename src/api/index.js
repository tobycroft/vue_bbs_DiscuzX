import request, { API_ORIGIN } from './request'
import { toDateTimeString } from '@/utils/format'

/**
 * 接口定义（与 go_bbs_DiscuzX /v1 路由一一对应）。
 * 所有方法 resolve 的是 RET 的 data 字段；失败 reject ApiError。
 */
const auth = {
  // AOSS V3 逐帧单字符 GIF 验证码：返回 { captcha_id, image(data URI) }
  captcha: () => request.get('/auth/captcha'),
  login: (payload) => request.post('/auth/login', payload),
  register: (payload) => request.post('/auth/register', payload),
  logout: () => request.post('/auth/logout'),
  // 通行密钥（MFA）登录：免 Turnstile，走 WebAuthn 挑战-签名
  passkeyLoginOptions: (payload = {}) => request.post('/auth/passkey/login/options', payload),
  passkeyLoginVerify: (payload) => request.post('/auth/passkey/login/verify', payload),
}

const guestbook = {
  // 站长留言板：复用 AOSS V3 逐帧单字符 GIF 验证码
  captcha: () => request.get('/auth/captcha'),
  submit: (payload) => request.post('/guestbook/message', payload),
}

const forum = {
  tree: () => request.get('/forum/tree'),
  stats: () => request.get('/forum/stats'),
  site: () => request.get('/forum/site'),
  dashboard: () => request.get('/forum/dashboard'),
  // 看板四类数据独立接口，便于并行加载与单独缓存。
  dashboardThreads: () => request.get('/forum/dashboard/threads'),
  dashboardReplies: () => request.get('/forum/dashboard/replies'),
  dashboardHot: () => request.get('/forum/dashboard/hot'),
  dashboardImages: () => request.get('/forum/dashboard/images'),
  // 板块右侧最新帖：独立接口，前端异步填充，异常不影响版块树
  latestPosts: () => request.get('/forum/latest-posts'),
  detail: (fid) => request.get(`/forum/${fid}`),
  // 把当前用户在版块的已读游标推到最新（只有新主题会触发角标）
  markRead: (fid) => request.post(`/forum/${fid}/read`),
  // 一键清除所有板块的新帖提示
  markAllRead: () => request.post('/forum/read-all'),
  // 游标分页：before_<order> / before_tid 为上一页最后一个值（首页留空）
  threads: (fid, { order = 'lastpost', cursor = '', beforeTid = 0, typeid = 0, digest = 0, limit = 20 } = {}) => {
    const params = { order, before_tid: beforeTid, typeid, digest, limit }
    if (cursor) params[`before_${order === 'views' || order === 'replies' || order === 'dateline' ? order : 'lastpost'}`] = cursor
    return request.get(`/forum/${fid}/threads`, { params })
  },
}

const thread = {
  detail: (tid, { page = 1, limit = 20 } = {}) =>
    request.get(`/thread/${tid}`, { params: { page, limit } }),
  // 只看楼主：独立接口，只返回本帖作者的楼层
  authorPosts: (tid, { page = 1, limit = 20 } = {}) =>
    request.get(`/thread/${tid}/author-posts`, { params: { page, limit } }),
  permission: (tid) => request.get(`/thread/${tid}/permission`),
  likeStatus: (likeType, itemId) =>
    request.get('/interact/like/status', { params: { like_type: likeType, item_id: itemId } }),
  create: (payload) => request.post('/thread', payload),
  update: (tid, payload) => request.put(`/thread/${tid}`, payload),
  remove: (tid) => request.delete(`/thread/${tid}`),
  reply: (tid, payload) => request.post(`/thread/${tid}/reply`, payload),
  // 版主操作
  stick: (tid, level) => request.put(`/thread/${tid}/displayorder`, { level }),
  digest: (tid, level) => request.put(`/thread/${tid}/digest`, { level }),
  // 版主指定帖子图标；icon 为空字符串表示恢复自动（已读/未读或类型图标）
  setIcon: (tid, icon) => request.put(`/thread/${tid}/icon`, { icon }),
  move: (tid, fid) => request.put(`/thread/${tid}/move`, { fid }),
  moveForum: (fid, targetFid) => request.put(`/thread/forums/${fid}/move-threads`, { fid: targetFid }),
}

const user = {
  profile: () => request.get('/user/profile'),
  updateProfile: (payload) => request.put('/user/profile', payload),
  updateEmail: (email) => request.put('/user/account/email', { email }),
  updatePassword: (oldPassword, newPassword) =>
    request.put('/user/account/password', { old_password: oldPassword, new_password: newPassword }),
  passkeys: () => request.get('/user/passkeys'),
  passkeyRegisterOptions: () => request.post('/user/passkeys/options'),
  passkeyRegister: (payload) => request.post('/user/passkeys', payload),
  passkeyDelete: (id) => request.delete(`/user/passkeys/${id}`),
  privacy: () => request.get('/user/privacy'),
  updatePrivacy: (payload) => request.put('/user/privacy', payload),
  history: (params) => request.get('/user/history', { params }),
  clearHistory: () => request.delete('/user/history'),
  clearHistoryOne: (tid) => request.delete(`/user/history/${tid}`),
  avatar: (file) => {
    const form = new FormData()
    form.append('file', file)
    return request.post('/user/avatar', form, { headers: { 'Content-Type': 'multipart/form-data' } })
  },
  space: (uid, { beforeTid = 0, limit = 20 } = {}) =>
    request.get(`/user/${uid}/threads`, { params: { before_tid: beforeTid, limit } }),
  info: (uid) => request.get(`/user/${uid}`),

  threads: (params) => request.get('/user/threads', { params }),
  replies: (params) => request.get('/user/replies', { params }),
  favorites: (params) => request.get('/user/favorites', { params }),
  friends: (params) => request.get('/user/friends', { params }),
  friendApplies: () => request.get('/user/friend_applies'),
  sentFriendApplies: () => request.get('/user/friend_applies/sent'),
  pokes: (params) => request.get('/user/pokes', { params }),
  credits: (params) => request.get('/user/credits', { params }),
  creditsSummary: () => request.get('/user/credits/summary'),
  notifications: (params) => request.get('/user/notifications', { params }),
  notifyUnread: () => request.get('/user/notifications/unread'),
  notifyRead: (id) => request.put(`/user/notifications/${id}/read`),
  notifyReadAll: () => request.put('/user/notifications/read_all'),
}

const interact = {
  like: (likeType, itemId) => request.post('/interact/like', { like_type: likeType, item_id: itemId }),
  unlike: (likeType, itemId) => request.delete('/interact/like', { data: { like_type: likeType, item_id: itemId } }),
  favorite: (favType, itemId) => request.post('/interact/favorite', { fav_type: favType, item_id: itemId }),
  unfavorite: (favType, itemId) => request.delete('/interact/favorite', { data: { fav_type: favType, item_id: itemId } }),
  poke: (uid) => request.post(`/interact/poke/${uid}`),
  friendApply: (uid, message = '') => request.post(`/interact/friend_apply/${uid}`, { message }),
  friendAccept: (applyId) => request.put(`/interact/friend_apply/${applyId}/accept`),
  friendReject: (applyId) => request.put(`/interact/friend_apply/${applyId}/reject`),
  friendRemove: (uid) => request.delete(`/interact/friend/${uid}`),
  report: (tid, pid = 0, reason = '') => request.post('/interact/report', { tid, pid, reason }),
}

const moderation = {
  scope: () => request.get('/moderation/scope'),
  reports: () => request.get('/moderation/reports'),
  handleReport: (id, status) => request.put(`/moderation/reports/${id}/handle`, { status }),
  forumAudit: () => request.get('/moderation/forum-audit'),
  updateForumAudit: (fid, enabled) => request.put('/moderation/forum-audit', { fid, audit_new_threads: enabled }),
  threads: (params) => request.get('/moderation/threads', { params }),
  auditThread: (tid, status) => request.put(`/moderation/threads/${tid}/audit`, { status }),
  setThreadReadLevel: (tid, level) => request.put(`/moderation/threads/${tid}/read-level`, { read_level: level }),
}

const chat = {
  messages: (peerUid, { beforeId = 0, limit = 30 } = {}) =>
    request.get('/chat/messages', { params: { peer_uid: peerUid, before_id: beforeId, limit } }),
  send: (peerUid, content) => request.post('/chat/message', { peer_uid: peerUid, content }),
  wsUrl: () => {
    const override = import.meta.env.VITE_WS_URL
    if (override) return override
    const origin = new URL(API_ORIGIN || (typeof window !== 'undefined' ? window.location.origin : 'http://127.0.0.1:8081'))
    const protocol = origin.protocol === 'https:' ? 'wss:' : 'ws:'
    return `${protocol}//${origin.host}/ws`
  },
}

const admin = {
  users: (params) => request.get('/admin/users', { params }),
  roles: (uid) => request.get('/admin/roles', { params: { uid } }),
  assignRole: (uid, role, fid = 0) => request.post('/admin/roles', { uid, role, fid }),
  revokeRole: (uid, role, fid = 0) => request.delete('/admin/roles', { params: { uid, role, fid } }),
  adjustCredits: (uid, delta, remark) =>
    request.put(`/admin/users/${uid}/credits`, { delta, remark }),
  setUserLevel: (uid, level) => request.put(`/admin/users/${uid}/level`, { level }),
  loginRecords: (params) => request.get('/admin/login-records', { params }),
  dashboardSettings: () => request.get('/admin/dashboard-settings'),
  updateDashboardSettings: (payload) => request.put('/admin/dashboard-settings', payload),
  userCacheSettings: () => request.get('/admin/user-cache-settings'),
  updateUserCacheSettings: (payload) => request.put('/admin/user-cache-settings', payload),
  rateLimitSettings: () => request.get('/admin/rate-limit-settings'),
  updateRateLimitSettings: (payload) => request.put('/admin/rate-limit-settings', payload),
  clearUserCache: () => request.post('/admin/user-cache-clear'),
  dashboardRefreshStatus: () => request.get('/admin/dashboard-refresh'),
  dashboardRefreshNow: () => request.post('/admin/dashboard-refresh'),
  siteSettings: () => request.get('/admin/site-settings'),
  updateSiteSettings: (payload) => request.put('/admin/site-settings', payload),
  seoSettings: () => request.get('/admin/seo-settings'),
  updateSeoSettings: (payload) => request.put('/admin/seo-settings', payload),
  collectorSettings: () => request.get('/admin/collector-settings'),
  updateCollectorSettings: (payload) => request.put('/admin/collector-settings', payload),
  attachDomainSettings: () => request.get('/admin/attach-domain-settings'),
  updateAttachDomainSettings: (payload) => request.put('/admin/attach-domain-settings', payload),
  attachLinkSettings: () => request.get('/admin/attach-link-settings'),
  updateAttachLinkSettings: (payload) => request.put('/admin/attach-link-settings', payload),
  sitemapSettings: () => request.get('/admin/sitemap-settings'),
  updateSitemapSettings: (payload) => request.put('/admin/sitemap-settings', payload),
  sitemapStatus: () => request.get('/admin/sitemap-status'),
  sitemapRefresh: () => request.post('/admin/sitemap-refresh', null, { timeout: 120000 }),
  forumStatus: () => request.get('/admin/forum-status'),
  // 兼容旧调用：传 boolean 时只改论坛开关；传对象可同时改注册/登录开关。
  updateForumStatus: (payload) => request.put('/admin/forum-status', typeof payload === 'boolean' ? { closed: payload } : payload),
  forumLevels: () => request.get('/admin/forum-levels'),
  updateForumLevels: (fid, viewScope, viewLevel, postLevel, replyLevel) =>
    request.put('/admin/forum-levels', { fid, view_scope: viewScope, view_level: viewLevel, post_level: postLevel, reply_level: replyLevel }),
  forumTree: () => request.get('/admin/forum-tree'),
  updateForumTree: (list) => request.put('/admin/forum-tree', { list }),
  createForum: (payload) => request.post('/admin/forums', payload),
  deleteForum: (fid) => request.delete(`/admin/forums/${fid}`),
  // 站长反馈列表（仅超级管理员）
  guestbookMessages: (params) => request.get('/admin/guestbook/messages', { params }),
  guestbookMarkRead: () => request.put('/admin/guestbook/read'),
  guestbookDelete: (ids) => request.delete('/admin/guestbook/messages', { data: { ids } }),
}

const upload = {
  // 编辑器图片上传：返回 { url(临时地址), hash }
  image: (file) => {
    const form = new FormData()
    form.append('file', file)
    return request.post('/upload/image', form, { headers: { 'Content-Type': 'multipart/form-data' } })
  },
}

const search = {
  all: (keyword, { fid = 0, beforeTid = 0, limit = 20, turnstileToken = '' } = {}) =>
    request.get('/search', {
      params: { keyword, fid, before_tid: beforeTid, limit },
      headers: turnstileToken ? { 'X-Turnstile-Token': turnstileToken } : {},
    }),
  forum: (fid, keyword, { beforeTid = 0, limit = 20, turnstileToken = '' } = {}) =>
    request.get(`/search/forum/${fid}`, {
      params: { keyword, before_tid: beforeTid, limit },
      headers: turnstileToken ? { 'X-Turnstile-Token': turnstileToken } : {},
    }),
}

const toNum = (v, fallback = 0) => {
  const n = Number(v)
  return Number.isFinite(n) ? n : fallback
}
const toStr = (v, fallback = '') => (v === null || v === undefined ? fallback : String(v))
const xml = (s) =>
  toStr(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c])

const svgData = (svg) => `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`

const iconUrl = (name) => {
  const colors = ['#2b7cff', '#faad14', '#52c41a', '#722ed1', '#f5222d', '#13c2c2']
  let hash = 0
  for (const ch of toStr(name)) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0
  return svgData(
    `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100" rx="10" fill="${colors[hash % colors.length]}"/><text x="50" y="58" font-size="26" fill="#fff" text-anchor="middle" font-family="sans-serif" font-weight="700">${xml(toStr(name).slice(0, 2) || '版')}</text></svg>`
  )
}

const avatarUrl = (name, url) => {
  if (url) return url
  const initial = xml(toStr(name).slice(0, 1) || 'U')
  return svgData(`<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><rect width="80" height="80" rx="40" fill="#d9e6ff"/><text x="40" y="52" font-size="32" fill="#2b7cff" text-anchor="middle" font-family="sans-serif" font-weight="700">${initial}</text></svg>`)
}

function normalizeForum(raw = {}) {
  const name = toStr(raw.name)
  return {
    id: toNum(raw.fid ?? raw.id),
    fid: toNum(raw.fid ?? raw.id),
    parentFid: toNum(raw.parent_fid),
    groupId: toNum(raw.group_id),
    name,
    desc: toStr(raw.description || raw.desc),
    rules: toStr(raw.rules),
    threads: toNum(raw.threads),
    posts: toNum(raw.posts),
    todayPosts: toNum(raw.today_posts ?? raw.todayPosts),
    moderators: toStr(raw.moderators).split(/[,，;；、\n]/).map((s) => s.trim()).filter(Boolean),
    isContainer: !!(raw.is_container ?? raw.isContainer),
    viewScope: toNum(raw.view_scope, 0),
    viewLevel: toNum(raw.view_level, 1),
    postLevel: toNum(raw.post_level, 1),
    replyLevel: toNum(raw.reply_level, 1),
    userLevel: toNum(raw.user_level, 1),
    canAccess: raw.can_access !== false,
    canPost: raw.can_post !== false,
    canModerate: !!raw.can_moderate,
    newThreadCount: Math.max(0, toNum(raw.new_thread_count)),
    hasNewThreads: !!raw.has_new_threads || toNum(raw.new_thread_count) > 0,
    iconUrl: iconUrl(name),
    iconWidth: 100,
    subForums: (raw.subforums || []).map(normalizeForum),
    types: (raw.types || []).map((t) => ({
      id: toNum(t.typeid ?? t.id),
      typeid: toNum(t.typeid ?? t.id),
      name: toStr(t.type_name || t.name),
      type_name: toStr(t.type_name || t.name),
      count: toNum(t.count),
    })),
  }
}

function normalizeTree(rows = []) {
  const all = rows.flatMap((g) => (g.forums || []).map(normalizeForum))
  const ids = new Set(all.map((f) => f.id))
  return rows.map((g, index) => {
    const forums = (g.forums || []).map(normalizeForum)
    const top = forums.filter((f) => !f.parentFid || !ids.has(f.parentFid))
    return {
      id: toNum(g.group_id ?? g.id, index + 1),
      name: toStr(g.name),
      forums: top.map((f) => ({ ...f, subForums: all.filter((x) => x.parentFid === f.id) })),
    }
  })
}

const normalizeStats = (raw = {}) => {
  const online = raw.online || {}
  return {
    threads: toNum(raw.threads),
    posts: toNum(raw.posts),
    members: toNum(raw.members),
    todayPosts: toNum(raw.today_posts ?? raw.todayPosts),
    yesterdayPosts: toNum(raw.yesterday_posts ?? raw.yesterdayPosts),
    newMembers: toNum(raw.new_members ?? raw.newMembers),
    newestMember: toStr(raw.newest_member ?? raw.newestMember, '—'),
    online: {
      total: toNum(online.total),
      members: toNum(online.members),
      guests: toNum(online.guests),
      maxToday: toNum(online.max_today ?? online.maxToday),
    },
    hotTopics: (raw.hot_topics ?? raw.hotTopics ?? []).map((t, i) => ({
      id: toNum(t.tid ?? t.id, i + 1),
      rank: i + 1,
      title: toStr(t.title),
      heat: toNum(t.views) + toNum(t.likes) * 10,
    })),
    announcements: (raw.announcements ?? []).map((a, i) => ({
      id: toNum(a.id ?? a.tid, i + 1),
      title: toStr(a.title),
      time: toStr(a.time ?? a.lastpost),
    })),
    onlineMembers: (raw.online_members ?? raw.onlineMembers ?? []).map((m, i) => ({
      id: toNum(m.id ?? m.uid, i + 1),
      name: toStr(m.name ?? m.username),
      role: toStr(m.role, 'member'),
    })),
  }
}

const normalizeThreadRow = (raw = {}) => ({
  id: toNum(raw.tid ?? raw.id),
  tid: toNum(raw.tid ?? raw.id),
  typeId: toNum(raw.typeid ?? raw.typeId),
  typeName: toStr(raw.type_name ?? raw.typeName),
  title: toStr(raw.title),
  author: toStr(raw.author_name || raw.author),
  authorRole: '',
  replies: toNum(raw.replies),
  views: toNum(raw.views),
  likes: toNum(raw.likes),
  time: toDateTimeString(raw.dateline),
  lastReply: toDateTimeString(raw.lastpost),
  pinned: toNum(raw.displayorder) > 0,
  essence: toNum(raw.digest) > 0,
  hot: toNum(raw.views) >= 10000 || toNum(raw.likes) >= 50,
  // 帖子左侧图标：版主手工指定 > 投票等特殊类型 > 默认已读/未读
  icon: toStr(raw.icon),
  isPoll: toNum(raw.is_poll) === 1 || raw.is_poll === true,
  isNew: !!raw.is_new,
})

const normalizeThreadDetail = (data = {}) => {
  const t = data.thread || {}
  const posts = (data.posts || []).map((p, i) => {
    const author = p.author || {}
    const name = toStr(author.username || p.author_name)
    return {
      pid: toNum(p.pid, i + 1),
      floor: toNum(p.position, i + 1),
      time: toDateTimeString(p.dateline),
      contentHtml: p.hidden ? '' : toStr(p.content_html || p.contentHtml),
      hidden: !!p.hidden,
      support: toNum(p.likes),
      oppose: 0,
      likes: toNum(p.likes),
      comments: [],
      locked: false,
      author: {
        uid: toNum(p.author_uid ?? author.uid),
        name,
        group: toStr(author.group_name, '会员'),
        color: '#333',
        avatar: avatarUrl(name, author.avatar_url),
        online: false,
        threads: 0,
        posts: 0,
        credits: toNum(author.credits),
        groupLevel: 0,
        levelName: '',
        levelProgress: 0,
        levelNext: 0,
        profile: {},
      },
    }
  })
  return {
    info: {
      tid: toNum(t.tid),
      fid: toNum(t.fid),
      title: toStr(t.title),
      typeName: toStr(t.type_name),
      views: toNum(t.views),
      replies: toNum(t.replies),
      likes: toNum(t.likes),
      favCount: 0,
      pageCount: toNum(data.pageCount, 1),
      author: { name: toStr(t.author_name), color: '#333' },
      postTime: toDateTimeString(t.dateline),
      forumName: '',
      sectionName: '',
      viewLevel: toNum(data.view_level),
      postLevel: toNum(data.post_level),
      replyLevel: toNum(data.reply_level),
      userLevel: toNum(data.user_level, 1),
      canPost: data.can_post !== false,
      // 「此帖仅作者可见」：所有访问者都显示提示条，只有楼主与管理人员能看全部回复。
      onlyAuthor: !!toNum(t.only_author),
      onlyAuthorVisible: data.only_author_visible !== false,
    },
    posts,
    attachments: data.attachments || [],
    total: toNum(data.total),
    pageCount: toNum(data.pageCount, 1),
  }
}

const normalizeDashboardRow = (raw = {}) => ({
  tid: toNum(raw.tid ?? raw.id),
  fid: toNum(raw.fid),
  title: toStr(raw.title),
  typeName: toStr(raw.type_name ?? raw.typeName),
  author: toStr(raw.author_name ?? raw.author ?? raw.lastposter),
  time: toDateTimeString(raw.dateline ?? raw.lastpost),
  replies: toNum(raw.replies),
  views: toNum(raw.views),
  likes: toNum(raw.likes),
  heat: toNum(raw.views) + toNum(raw.likes) * 10,
})

const normalizeDashboard = (raw = {}) => ({
  latestThreads: (raw.latest_threads ?? []).map(normalizeDashboardRow),
  latestReplies: (raw.latest_replies ?? []).map(normalizeDashboardRow),
  hotTopics: (raw.hot_topics ?? []).map(normalizeDashboardRow),
  latestImages: (raw.latest_images ?? [])
    .map((img) => ({
      tid: toNum(img.tid ?? img.id),
      fid: toNum(img.fid),
      title: toStr(img.title),
      url: toStr(img.url),
    }))
    .filter((img) => img.url.includes('/file/')),
})

// 视图模型适配：后端字段 → 现有页面组件所用字段
const view = {
  tree: async () => normalizeTree(await forum.tree()),
  stats: async () => normalizeStats(await forum.stats()),
  dashboard: async () => {
    // 四个接口互不依赖，并行请求后组装成原聚合结构。
    const [threads, replies, hot, images] = await Promise.all([
      forum.dashboardThreads().catch(() => []),
      forum.dashboardReplies().catch(() => []),
      forum.dashboardHot().catch(() => []),
      forum.dashboardImages().catch(() => []),
    ])
    return normalizeDashboard({
      latest_threads: threads,
      latest_replies: replies,
      hot_topics: hot,
      latest_images: images,
    })
  },
  // 板块右侧最新帖归一：{ fid: { tid, title, author, time } }
  latestPosts: async () => {
    const raw = (await forum.latestPosts()) || {}
    const out = {}
    for (const [fid, item] of Object.entries(raw)) {
      out[fid] = {
        tid: toNum(item?.tid),
        fid: toNum(item?.fid ?? fid),
        title: toStr(item?.title),
        author: toStr(item?.author),
        time: toDateTimeString(item?.time).slice(0, 16),
      }
    }
    return out
  },
  forumDetail: async (fid) => normalizeForum(await forum.detail(fid)),
  forumThreads: async (fid, options = {}) => {
    const data = await forum.threads(fid, options)
    return { list: (data?.list || []).map(normalizeThreadRow), hasMore: !!data?.has_more }
  },
  threadDetail: async (tid, options = {}) => normalizeThreadDetail(await thread.detail(tid, options)),
  threadAuthorPosts: async (tid, options = {}) => normalizeThreadDetail(await thread.authorPosts(tid, options)),
  // 帖子页作者卡异步补数据：主题数/帖子数/积分/等级，一次批量取 50 个作者
  userStats: async (uids = []) => {
    const list = [...new Set(uids.map(Number).filter((n) => n > 0))].slice(0, 50)
    if (!list.length) return {}
    return (await request.get(`/user/stats/${list.join(',')}`)) || {}
  },
  // 原子化用户卡片：按 uid 独立缓存，一次补全 username/头像/组/积分/等级/计数
  userCards: async (uids = []) => {
    const list = [...new Set(uids.map(Number).filter((n) => n > 0))].slice(0, 50)
    if (!list.length) return {}
    return (await request.get(`/user/cards/${list.join(',')}`)) || {}
  },
}

export default { auth, guestbook, forum, thread, user, interact, moderation, chat, admin, upload, search, view }