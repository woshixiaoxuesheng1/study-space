import { defineStore } from 'pinia'
import { authApi, notificationApi, userApi } from '@/api'
import { getToken, setToken } from '@/api/request'

const USER_KEY = 'study-space-user'

function readCachedUser() {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY) || 'null')
  } catch (e) {
    return null
  }
}

function cacheUser(user) {
  if (user) {
    localStorage.setItem(USER_KEY, JSON.stringify(user))
  } else {
    localStorage.removeItem(USER_KEY)
  }
}

/**
 * 登录状态
 * <p>令牌和用户信息落 localStorage，刷新页面不掉登录；
 * 用户信息只用于展示（昵称、角色、信用分），权限判断仍以后端返回为准。</p>
 */
export const useUserStore = defineStore('user', {
  state: () => ({
    token: getToken(),
    user: readCachedUser(),
    unread: 0
  }),

  getters: {
    isLogin: (state) => Boolean(state.token),
    isAdmin: (state) => state.user?.role === 'ADMIN',
    nickname: (state) => state.user?.nickname || state.user?.studentNo || '同学',
    initial: (state) => (state.user?.nickname || '学').slice(0, 1),
    creditScore: (state) => state.user?.creditScore ?? 100
  },

  actions: {
    async login(form) {
      const res = await authApi.login(form)
      this.applySession(res.data)
      await this.refreshUnread()
      return res
    },

    async register(form) {
      return authApi.register(form)
    },

    /** 登录成功或刷新资料后统一写一次 */
    applySession(loginVO) {
      this.token = loginVO.token
      setToken(loginVO.token)
      this.setUser(loginVO.user)
    },

    setUser(user) {
      this.user = user
      cacheUser(user)
    },

    /** 进页面时拉一次最新资料：信用分可能被违约扣过，缓存里的会过期 */
    async fetchMe() {
      const res = await userApi.me()
      this.setUser(res.data)
      return res.data
    },

    async refreshUnread() {
      try {
        const res = await notificationApi.unreadCount()
        this.unread = res.data || 0
      } catch (e) {
        this.unread = 0
      }
    },

    async logout() {
      try {
        await authApi.logout()
      } catch (e) {
        // 令牌可能已经失效，退出接口失败不影响本地清理
      }
      this.token = ''
      this.user = null
      this.unread = 0
      setToken('')
      cacheUser(null)
    }
  }
})
