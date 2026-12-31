import { createRouter, createWebHistory } from 'vue-router'
import { useUserStore } from '@/stores/user'
import { useSiteStore } from '@/stores/site'
import ForumIndex from '@/views/ForumIndex.vue'
import ForumDisplay from '@/views/ForumDisplay.vue'
import ViewThread from '@/views/ViewThread.vue'
import Login from '@/views/Login.vue'
import Register from '@/views/Register.vue'
import PostThread from '@/views/PostThread.vue'
import UserCenter from '@/views/UserCenter.vue'
import UserSpace from '@/views/UserSpace.vue'
import Search from '@/views/Search.vue'
import Notifications from '@/views/Notifications.vue'
import Admin from '@/views/Admin.vue'
import Moderation from '@/views/Moderation.vue'
import Guestbook from '@/views/Guestbook.vue'
import NotFound from '@/views/NotFound.vue'

const routes = [
  {
    path: '/',
    name: 'ForumIndex',
    component: ForumIndex,
    meta: { title: '论坛首页' },
  },
  {
    path: '/forum/:fid',
    name: 'ForumDisplay',
    component: ForumDisplay,
    meta: { title: '版块' },
  },
  {
    path: '/thread/:tid',
    name: 'ViewThread',
    component: ViewThread,
    meta: { title: '帖子' },
  },
  {
    path: '/login',
    name: 'Login',
    component: Login,
    meta: { title: '登录' },
  },
  {
    path: '/register',
    name: 'Register',
    component: Register,
    meta: { title: '注册' },
  },
  {
    path: '/post',
    name: 'PostThread',
    component: PostThread,
    meta: { title: '发帖', requiresAuth: true },
  },
  {
    path: '/user/center',
    name: 'UserCenter',
    component: UserCenter,
    meta: { title: '用户中心', requiresAuth: true },
  },
  {
    path: '/notifications',
    name: 'Notifications',
    component: Notifications,
    meta: { title: '通知中心', requiresAuth: true },
  },
  {
    path: '/space/:uid',
    name: 'UserSpace',
    component: UserSpace,
    meta: { title: '个人空间' },
  },
  {
    path: '/search',
    name: 'Search',
    component: Search,
    meta: { title: '搜索' },
  },
  {
    path: '/admin',
    name: 'Admin',
    component: Admin,
    meta: { title: '管理后台', requiresAuth: true },
  },
  {
    path: '/moderation',
    name: 'Moderation',
    component: Moderation,
    meta: { title: '内容管理', requiresAuth: true },
  },
  {
    path: '/guestbook',
    name: 'Guestbook',
    component: Guestbook,
    meta: { title: '站长留言板' },
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'NotFound',
    component: NotFound,
    meta: { title: '页面不存在' },
  },
]

// 兼容旧 Discuz 链接（如 /forum.php?mod=viewthread&tid=19111321）：
// 统一转换为前端 hash 路由，旧站链接可直接平移到新站。
export function resolveLegacyTarget(pathname, search) {
  const path = String(pathname || '').toLowerCase()
  const query = new URLSearchParams(search || '')
  const mod = (query.get('mod') || '').toLowerCase()
  const num = (key) => {
    const n = Number(query.get(key))
    return Number.isInteger(n) && n > 0 ? n : 0
  }
  if (path === '/forum.php' || path === '/index.php') {
    if (mod === 'viewthread') {
      const tid = num('tid')
      if (tid) {
        const page = num('page')
        return page > 1 ? `/thread/${tid}?page=${page}` : `/thread/${tid}`
      }
    }
    if (mod === 'forumdisplay') {
      const fid = num('fid')
      if (fid) return `/forum/${fid}`
    }
    if (mod === 'space') {
      const uid = num('uid')
      if (uid) return `/space/${uid}`
    }
    return '/'
  }
  if (path === '/home.php' || path === '/space.php') {
    if (mod === 'space' || path === '/space.php') {
      const uid = num('uid')
      if (uid) return `/space/${uid}`
    }
    if (mod === 'spacecp') return '/user/center'
    return '/'
  }
  if (path === '/member.php') {
    if (mod === 'register' || query.get('action') === 'register') return '/register'
    return '/login'
  }
  if (path === '/search.php') {
    const keyword = (query.get('srchtxt') || query.get('keyword') || '').trim()
    return keyword ? `/search?keyword=${encodeURIComponent(keyword)}` : '/search'
  }
  const threadMatch = path.match(/^\/thread-(\d+)(?:-\d+)?(?:-\d+)?\.html$/)
  if (threadMatch) return `/thread/${threadMatch[1]}`
  const forumMatch = path.match(/^\/forum-(\d+)(?:-\d+)?\.html$/)
  if (forumMatch) return `/forum/${forumMatch[1]}`
  const spaceMatch = path.match(/^\/space-uid-(\d+)\.html$/)
  if (spaceMatch) return `/space/${spaceMatch[1]}`
  return ''
}

// history 模式下若直接打开旧 Discuz 地址，在创建 router 前先替换为对应的前端路由。
if (typeof window !== 'undefined') {
  const legacyTarget = resolveLegacyTarget(window.location.pathname, window.location.search)
  if (legacyTarget) {
    window.history.replaceState(null, '', legacyTarget)
  }
}

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior() {
    return { top: 0 }
  },
})

router.afterEach((to) => {
  if (to.meta?.title) {
    const siteStore = useSiteStore()
    document.title = `${to.meta.title} - ${siteStore.siteName || 'DiscuzX 社区'}`
  }
})

// 登录守卫：requiresAuth 的页面未登录时跳登录页，登录后回跳
router.beforeEach((to) => {
  if (!to.meta?.requiresAuth) return true
  const userStore = useUserStore()
  if (userStore.isLogin) return true
  return { name: 'Login', query: { redirect: to.fullPath } }
})

export default router
