import { defineStore } from 'pinia'
import api from '@/api'

const WIDTH_KEY = 'bbs_width_mode'

/** 站点公共数据：版块树、统计、在线会员（首页/导航共用） */
export const useSiteStore = defineStore('site', {
  state: () => ({
    forumTree: [], // [{ id, name, forums: [...] }]
    // 板块右侧「最新帖」：由独立接口异步填充（key 为 fid），失败时保持空对象不影响版块树
    forumLatestPosts: {},
    stats: null, // { threads, posts, members, todayPosts, hotTopics, online, announcements }
    siteName: 'DiscuzX 社区',
    siteLogo: '',
    siteFooter: '',
    // 全站默认界面风格：default=现行样式，classic=老版 Discuz 风格（后台可切换）
    siteTheme: 'default',
    // 经典皮肤的版式：wide=满屏（默认），narrow=窄版 960px；按浏览器记忆
    widthMode: localStorage.getItem(WIDTH_KEY) === 'narrow' ? 'narrow' : 'wide',
    forumClosed: false,
    // 注册/登录开关：缺省开启，后端未下发时保持旧行为。
    registrationEnabled: true,
    loginEnabled: true,
    loaded: false,
    loading: false,
  }),
  getters: {
    hotTopics: (s) => s.stats?.hotTopics || [],
    announcements: (s) => s.stats?.announcements || [],
  },
  actions: {
    setWidthMode(mode) {
      this.widthMode = mode === 'narrow' ? 'narrow' : 'wide'
      try {
        localStorage.setItem(WIDTH_KEY, this.widthMode)
      } catch {
        /* 隐私模式下忽略 */
      }
    },
    // 进入版块后标记已读，并刷新版块树让 icon 角标即时消失。
    // 未登录或请求失败不打扰用户，保持原状态即可。
    async markForumRead(fid) {
      if (!fid) return
      try {
        await api.forum.markRead(fid)
        this.forumTree = await api.view.tree()
      } catch {
        /* 未读状态是装饰性数据，失败不打扰用户 */
      }
    },
    // 一键清除所有板块的新帖提示：把本人已读游标全部推到最新并刷新版块树角标。
    async markAllForumsRead() {
      await api.forum.markAllRead()
      this.forumTree = await api.view.tree()
    },
    // 独立拉取板块最新帖：不阻塞版块树渲染，失败静默忽略，数据到达后由响应式自动填充预留位置。
    async loadForumLatestPosts() {
      try {
        const posts = await api.view.latestPosts()
        if (posts && typeof posts === 'object') this.forumLatestPosts = posts
      } catch {
        /* 最新帖是装饰性数据，接口异常时板块行预留位置保持空白即可 */
      }
    },
    // 仅刷新统计（首页统计行），避免整棵版块树重复请求。
    async refreshStats() {
      try {
        const stats = await api.view.stats()
        if (stats) this.stats = stats
      } catch {
        /* 统计是装饰性数据，失败不打扰用户 */
      }
    },
    async load(force = false) {
      if (this.loaded && !force) return
      if (this.loading) return
      this.loading = true
      // 与版块树并行发起但不等它，避免该接口异常或变慢拖住首页渲染。
      this.loadForumLatestPosts()
      try {
        const [tree, stats, site] = await Promise.all([
          api.view.tree().catch(() => []),
          api.view.stats().catch(() => null),
          api.forum.site().catch(() => null),
        ])
        this.forumTree = tree || []
        this.stats = stats
        if (site?.site_name) this.siteName = site.site_name
        if (site && typeof site.site_logo === 'string') this.siteLogo = site.site_logo
        if (site && typeof site.site_footer === 'string') this.siteFooter = site.site_footer
        if (site?.site_theme === 'classic' || site?.site_theme === 'default') this.siteTheme = site.site_theme
        this.forumClosed = site?.forum_closed === '1' || site?.forum_closed === true
        const flagOn = (v) => v !== false && v !== '0' && v !== 'false'
        this.registrationEnabled = flagOn(site?.registration_enabled)
        this.loginEnabled = flagOn(site?.login_enabled)
        this.loaded = true
      } finally {
        this.loading = false
      }
    },
  },
})
