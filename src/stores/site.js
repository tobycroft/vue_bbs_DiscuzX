import { defineStore } from 'pinia'
import api from '@/api'

const WIDTH_KEY = 'bbs_width_mode'
const COLOR_MODE_KEY = 'bbs_color_mode'
const DISPLAY_MODE_KEY = 'bbs_display_mode'
export const COLOR_MODES = ['auto', 'light', 'dark']
export const DISPLAY_MODES = ['auto', 'desktop', 'mobile']
export const MOBILE_BREAKPOINT = 768

function readDisplayMode() {
  try {
    const saved = localStorage.getItem(DISPLAY_MODE_KEY)
    if (DISPLAY_MODES.includes(saved)) return saved
  } catch {
    /* 隐私模式下忽略 */
  }
  return 'auto'
}

function isNarrowViewport() {
  return typeof window !== 'undefined' && window.innerWidth <= MOBILE_BREAKPOINT
}

function resolveDisplayMode(mode) {
  return mode === 'auto' ? (isNarrowViewport() ? 'mobile' : 'desktop') : mode
}

/** 首屏渲染前应用一次，避免手机版/电脑版闪烁（与色彩模式一致） */
export function applyInitialDisplayMode() {
  document.documentElement.dataset.displayMode = resolveDisplayMode(readDisplayMode())
}

function readColorMode() {
  try {
    const saved = localStorage.getItem(COLOR_MODE_KEY)
    if (COLOR_MODES.includes(saved)) return saved
  } catch {
    /* 隐私模式下忽略 */
  }
  return 'auto'
}

function systemPrefersDark() {
  return typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
}

let colorModeInited = false
let displayModeInited = false
let mediaQuery = null

/** 首屏渲染前应用一次，避免暗色/亮色闪烁 */
export function applyInitialColorMode() {
  const mode = readColorMode()
  const resolved = mode === 'auto' ? (systemPrefersDark() ? 'dark' : 'light') : mode
  document.documentElement.dataset.colorMode = resolved
  document.documentElement.dataset.colorModePreference = mode
  document.documentElement.style.colorScheme = resolved
}

/** 站点公共数据：版块树、统计、在线会员（首页/导航共用） */
// 与后端 SystemParamModel.DefaultSiteDescription 保持一致，避免 Bing 报 Meta Description 过短。
export const DEFAULT_SITE_DESCRIPTION = '一个专注于分享与交流的论坛社区，汇集版块讨论、主题发帖、经验分享与问答互动，欢迎浏览热门内容并参与交流，一起发现有价值的信息与观点，共建活跃友好的讨论氛围。'
const SEO_DESCRIPTION_SUPPLEMENT = '提供版块讨论、主题发帖、经验分享与问答互动，欢迎浏览热门内容并参与交流，一起发现有价值的信息与观点，共建活跃友好的讨论氛围，欢迎分享你的见解与实践经验。'

// 归一 SPA 的 meta description 到 70-120 字符，后台填短句时自动补足，超长时截断。
export function normalizeSeoDescription(raw) {
  let desc = String(raw || '').replace(/\s+/g, ' ').trim() || DEFAULT_SITE_DESCRIPTION
  if (desc.length > 120) desc = desc.slice(0, 120).replace(/[\s\-，,、。;；：:]+$/, '')
  while (desc.length < 70) {
    const remain = Math.min(70 - desc.length, SEO_DESCRIPTION_SUPPLEMENT.length)
    desc += (desc ? ' ' : '') + SEO_DESCRIPTION_SUPPLEMENT.slice(0, remain)
  }
  return desc
}

export const useSiteStore = defineStore('site', {
  state: () => ({
    forumTree: [], // [{ id, name, forums: [...] }]
    // 板块右侧「最新帖」：由独立接口异步填充（key 为 fid），失败时保持空对象不影响版块树
    forumLatestPosts: {},
    stats: null, // { threads, posts, members, todayPosts, hotTopics, online, announcements }
    siteName: 'DiscuzX 社区',
    // 站点 SEO 描述（后台可配置），同步写入 SPA 与 Spider simple HTML 的 meta description
    siteDescription: DEFAULT_SITE_DESCRIPTION,
    // SEO 专项设置（后台「SEO 设置」面板）：规范地址、语言、关键词、标题分隔符与 ICP 备案号
    siteUrl: '',
    siteLanguage: 'zh-CN',
    siteKeywords: '',
    siteTitleSeparator: '-',
    siteIcp: '',
    siteLogo: '',
    siteFooter: '',
    // 全站默认界面风格：default=现行样式，classic=老版 Discuz 风格（后台可切换）
    siteTheme: 'default',
    // 搜索引擎站点验证 meta 标签（后台可随时更换）
    siteVerifyMeta: '',
    // 经典皮肤的版式：wide=满屏（默认），narrow=窄版 960px；按浏览器记忆
    widthMode: localStorage.getItem(WIDTH_KEY) === 'narrow' ? 'narrow' : 'wide',
    // 色彩模式：auto（默认，跟随系统）/ light（明亮）/ dark（暗黑）；按浏览器记忆
    colorMode: readColorMode(),
    // 显示模式：auto（按视口宽度自动）/ desktop（电脑版）/ mobile（手机版）；页脚手动切换后记忆
    displayMode: readDisplayMode(),
    viewportWidth: typeof window !== 'undefined' ? window.innerWidth : 1024,
    systemDark: systemPrefersDark(),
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
    // 实际生效的亮/暗色（auto 时取系统设置）
    resolvedColorMode: (s) => (s.colorMode === 'auto' ? (s.systemDark ? 'dark' : 'light') : s.colorMode),
    // 实际生效的显示模式（auto 时按视口宽度决定）
    resolvedDisplayMode: (s) => (s.displayMode === 'auto' ? (s.viewportWidth <= MOBILE_BREAKPOINT ? 'mobile' : 'desktop') : s.displayMode),
  },
  actions: {
    initDisplayMode() {
      if (displayModeInited || typeof window === 'undefined') return
      displayModeInited = true
      let frame = 0
      window.addEventListener('resize', () => {
        if (frame) return
        frame = requestAnimationFrame(() => {
          frame = 0
          this.viewportWidth = window.innerWidth
        })
      })
      window.addEventListener('storage', (e) => {
        if (e.key === DISPLAY_MODE_KEY) this.displayMode = readDisplayMode()
      })
    },
    setDisplayMode(mode) {
      this.displayMode = DISPLAY_MODES.includes(mode) ? mode : 'auto'
      try {
        localStorage.setItem(DISPLAY_MODE_KEY, this.displayMode)
      } catch {
        /* 隐私模式下忽略 */
      }
    },
    initColorMode() {
      if (colorModeInited || typeof window === 'undefined' || !window.matchMedia) return
      colorModeInited = true
      mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
      const onChange = (e) => {
        this.systemDark = e.matches
      }
      if (mediaQuery.addEventListener) mediaQuery.addEventListener('change', onChange)
      else if (mediaQuery.addListener) mediaQuery.addListener(onChange)
    },
    setColorMode(mode) {
      this.colorMode = COLOR_MODES.includes(mode) ? mode : 'auto'
      try {
        localStorage.setItem(COLOR_MODE_KEY, this.colorMode)
      } catch {
        /* 隐私模式下忽略 */
      }
    },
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
        if (site?.site_description) this.siteDescription = site.site_description
        if (typeof site?.site_url === 'string') this.siteUrl = site.site_url
        if (site?.site_language) this.siteLanguage = site.site_language
        if (typeof site?.site_keywords === 'string') this.siteKeywords = site.site_keywords
        if (site?.seo_title_separator) this.siteTitleSeparator = site.seo_title_separator
        if (typeof site?.site_icp === 'string') this.siteIcp = site.site_icp
        if (site && typeof site.site_logo === 'string') this.siteLogo = site.site_logo
        if (site && typeof site.site_footer === 'string') this.siteFooter = site.site_footer
        if (site?.site_theme === 'classic' || site?.site_theme === 'default') this.siteTheme = site.site_theme
        if (site && typeof site.site_verify_meta === 'string') this.siteVerifyMeta = site.site_verify_meta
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
