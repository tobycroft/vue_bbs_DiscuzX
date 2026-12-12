import { defineStore } from 'pinia'
import api from '@/api'

/** 站点公共数据：版块树、统计、在线会员（首页/导航共用） */
export const useSiteStore = defineStore('site', {
  state: () => ({
    forumTree: [], // [{ id, name, forums: [...] }]
    stats: null, // { threads, posts, members, todayPosts, hotTopics, online, announcements }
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
        const [tree, stats] = await Promise.all([api.view.tree(), api.view.stats().catch(() => null)])
        this.forumTree = tree || []
        this.stats = stats
        this.loaded = true
      } finally {
        this.loading = false
      }
    },
  },
})
