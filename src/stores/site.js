import { defineStore } from 'pinia'
import api from '@/api'

/** 站点公共数据：版块树、统计、在线会员（首页/导航共用） */
export const useSiteStore = defineStore('site', {
  state: () => ({
    forumTree: [], // [{ id, name, forums: [...] }]
    stats: null, // { threads, posts, members, todayPosts, hotTopics, online, announcements }
    siteName: 'DiscuzX 社区',
    siteLogo: '',
    siteFooter: '',
    // 全站默认界面风格：default=现行样式，classic=老版 Discuz 风格（后台可切换）
    siteTheme: 'default',
    forumClosed: false,
    loaded: false,
    loading: false,
  }),
  getters: {
    hotTopics: (s) => s.stats?.hotTopics || [],
    announcements: (s) => s.stats?.announcements || [],
  },
  actions: {
    async load(force = false) {
      if (this.loaded && !force) return
      if (this.loading) return
      this.loading = true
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
        this.loaded = true
      } finally {
        this.loading = false
      }
    },
  },
})
