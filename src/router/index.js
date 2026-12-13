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
    path: '/:pathMatch(.*)*',
    name: 'NotFound',
    component: NotFound,
    meta: { title: '页面不存在' },
  },
]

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
