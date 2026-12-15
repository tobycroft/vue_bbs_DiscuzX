import { defineStore } from 'pinia'
import api from '@/api'

const STORAGE_KEY = 'bbs_auth'

/**
 * 用户登录态：uid/token 持久化 localStorage，
 * 请求时由 request.js 拦截器写入 uid/token 请求头。
 */
export const useUserStore = defineStore('user', {
  state: () => {
    let saved = null
    try {
      saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null')
    } catch {
      saved = null
    }
    return {
      uid: saved?.uid ?? 0,
      token: saved?.token ?? '',
      profile: null, // { uid, username, group_name, credits, avatar_url, ... }
      unreadNotify: 0,
    }
  },
  getters: {
    isLogin: (s) => !!(s.uid && s.token),
    isAdmin: (s) => !!s.profile?.is_admin,
    isSuperAdmin: (s) => !!s.profile?.is_super_admin,
    isSuperModerator: (s) => !!s.profile?.is_super_moderator,
    isModerator: (s) => !!s.profile?.is_moderator,
    canManageReports: (s) => !!s.profile?.can_manage_reports,
    moderatorFids: (s) => s.profile?.moderator_fids || [],
    level: (s) => Number(s.profile?.level || 1),
    username: (s) => s.profile?.username || '',
    avatarUrl: (s) => s.profile?.avatar_url || '',
  },
  actions: {
    saveAuth(uid, token) {
      this.uid = uid
      this.token = token
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ uid, token }))
    },
    setProfile(profile) {
      this.profile = profile
    },
    async fetchProfile() {
      if (!this.isLogin) return null
      try {
        this.profile = await api.user.profile()
      } catch {
        this.logout()
      }
      return this.profile
    },
    async fetchUnread() {
      if (!this.isLogin) return
      try {
        const data = await api.user.notifyUnread()
        this.unreadNotify = Number(data?.count || 0)
      } catch {
        /* 静默 */
      }
    },
    /** 保存界面风格偏好（空字符串表示跟随站点默认） */
    async saveTheme(theme) {
      await api.user.updateProfile({ theme })
      this.profile = { ...(this.profile || {}), theme }
    },
    logout() {
      this.uid = 0
      this.token = ''
      this.profile = null
      this.unreadNotify = 0
      localStorage.removeItem(STORAGE_KEY)
    },
  },
})
