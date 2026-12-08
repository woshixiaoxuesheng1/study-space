import { createRouter, createWebHistory } from 'vue-router'
import { useUserStore } from '@/stores/user'
import { getViewMode, isMobileViewport } from '@/utils/viewMode'

const routes = [
  {
    path: '/login',
    name: 'login',
    component: () => import('@/views/auth/LoginView.vue'),
    meta: { guest: true, title: '登录' }
  },
  {
    path: '/register',
    name: 'register',
    component: () => import('@/views/auth/RegisterView.vue'),
    meta: { guest: true, title: '注册' }
  },
  {
    path: '/',
    component: () => import('@/layouts/AppLayout.vue'),
    children: [
      {
        path: '',
        name: 'root',
        redirect: () => {
          const store = useUserStore()
          return store.isAdmin ? '/admin/dashboard' : '/home'
        }
      },
      {
        path: 'home',
        name: 'home',
        component: () => import('@/views/student/HomeView.vue'),
        meta: { title: '自习室', group: 'student' }
      },
      {
        path: 'rooms/:id',
        name: 'room-detail',
        component: () => import('@/views/student/RoomDetailView.vue'),
        meta: { title: '选座预约', group: 'student' }
      },
      {
        path: 'bookings',
        name: 'bookings',
        component: () => import('@/views/student/BookingsView.vue'),
        meta: { title: '我的预约', group: 'student' }
      },
      {
        path: 'bookings/:id/checkin',
        name: 'checkin',
        component: () => import('@/views/student/CheckInView.vue'),
        meta: { title: '签到', group: 'student' }
      },
      {
        path: 'credit',
        name: 'credit',
        component: () => import('@/views/student/CreditView.vue'),
        meta: { title: '信用分', group: 'student' }
      },
      {
        path: 'notifications',
        name: 'notifications',
        component: () => import('@/views/student/NotificationsView.vue'),
        meta: { title: '消息中心', group: 'student' }
      },
      {
        path: 'profile',
        name: 'profile',
        component: () => import('@/views/student/ProfileView.vue'),
        meta: { title: '个人中心', group: 'student' }
      },
      {
        path: 'admin/dashboard',
        name: 'admin-dashboard',
        component: () => import('@/views/admin/DashboardView.vue'),
        meta: { title: '数据概览', group: 'admin', role: 'ADMIN' }
      },
      {
        path: 'admin/rooms',
        name: 'admin-rooms',
        component: () => import('@/views/admin/RoomManageView.vue'),
        meta: { title: '自习室管理', group: 'admin', role: 'ADMIN' }
      },
      {
        path: 'admin/violations',
        name: 'admin-violations',
        component: () => import('@/views/admin/ViolationManageView.vue'),
        meta: { title: '违约管理', group: 'admin', role: 'ADMIN' }
      }
    ]
  },
  {
    path: '/m',
    component: () => import('@/layouts/MLayout.vue'),
    children: [
      {
        path: '',
        redirect: '/m/home'
      },
      {
        path: 'login',
        name: 'm-login',
        component: () => import('@/views/m/MLoginView.vue'),
        meta: { guest: true, title: '登录' }
      },
      {
        path: 'register',
        name: 'm-register',
        component: () => import('@/views/m/MRegisterView.vue'),
        meta: { guest: true, title: '注册' }
      },
      {
        path: 'home',
        name: 'm-home',
        component: () => import('@/views/m/MHomeView.vue'),
        meta: { title: '自习室', group: 'student', tab: true }
      },
      {
        path: 'rooms/:id',
        name: 'm-room',
        component: () => import('@/views/m/MRoomView.vue'),
        meta: { title: '选座预约', group: 'student' }
      },
      {
        path: 'bookings',
        name: 'm-bookings',
        component: () => import('@/views/m/MBookingsView.vue'),
        meta: { title: '我的预约', group: 'student', tab: true }
      },
      {
        path: 'bookings/:id/checkin',
        name: 'm-checkin',
        component: () => import('@/views/m/MCheckInView.vue'),
        meta: { title: '签到', group: 'student' }
      },
      {
        path: 'credit',
        name: 'm-credit',
        component: () => import('@/views/m/MCreditView.vue'),
        meta: { title: '信用分', group: 'student' }
      },
      {
        path: 'notifications',
        name: 'm-notifications',
        component: () => import('@/views/m/MNotificationsView.vue'),
        meta: { title: '消息', group: 'student', tab: true }
      },
      {
        path: 'profile',
        name: 'm-profile',
        component: () => import('@/views/m/MProfileView.vue'),
        meta: { title: '我的', group: 'student', tab: true }
      }
    ]
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'not-found',
    redirect: '/'
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior: () => ({ top: 0 })
})

/* ---------------- 手机 / 电脑视图切换 ---------------- */

/** 桌面地址 → 对应的手机地址 */
const MOBILE_ROUTE_MAP = {
  '/login': '/m/login',
  '/register': '/m/register',
  '/home': '/m/home',
  '/bookings': '/m/bookings',
  '/credit': '/m/credit',
  '/notifications': '/m/notifications',
  '/profile': '/m/profile'
}

function isMobileRoute(path) {
  return path === '/m' || path.startsWith('/m/')
}

/** 手机浏览器一律进移动端；手动切过"电脑版"就尊重用户选择 */
function preferMobile() {
  const mode = getViewMode()
  if (mode === 'pc') return false
  if (mode === 'mobile') return true
  return isMobileViewport()
}

function toMobilePath(path) {
  if (MOBILE_ROUTE_MAP[path]) return MOBILE_ROUTE_MAP[path]
  if (path.startsWith('/rooms/')) return `/m${path}`
  if (/^\/bookings\/\d+\/checkin$/.test(path)) return `/m${path}`
  return ''
}

router.beforeEach((to) => {
  const store = useUserStore()

  document.title = to.meta.title ? `${to.meta.title} · 静园自习室` : '静园自习室'

  // 手机上打开电脑版地址，自动换成对应的移动端页面
  if (!isMobileRoute(to.path) && preferMobile()) {
    const mobilePath = toMobilePath(to.path)
    if (mobilePath) {
      return { path: mobilePath, query: to.query, replace: true }
    }
  }

  if (to.meta.guest) {
    // 已登录还去登录页，直接送回各自的首页
    if (store.isLogin) {
      if (store.isAdmin) return '/admin/dashboard'
      return isMobileRoute(to.path) ? '/m/home' : '/home'
    }
    return true
  }

  if (!store.isLogin) {
    return {
      path: isMobileRoute(to.path) ? '/m/login' : '/login',
      query: { redirect: to.fullPath }
    }
  }

  if (to.meta.role === 'ADMIN' && !store.isAdmin) {
    return isMobileRoute(to.path) ? '/m/home' : '/home'
  }

  // 管理员进学生页面没有意义，统一回控制台
  if (store.isAdmin && to.meta.group === 'student' && to.name !== 'profile' && to.name !== 'm-profile') {
    return '/admin/dashboard'
  }

  return true
})

export default router
