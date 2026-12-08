import axios from 'axios'
import { ElMessage } from 'element-plus'

/**
 * 统一请求封装
 * <p>约定：后端永远返回 {code, message, data}，code=0 才是成功。
 * 所以响应拦截器只把 data 那一层交回给页面，页面里不用每次都写 if (res.code === 0)。</p>
 * <p>认证失败分两种：HTTP 401（Security 过滤器直接拦掉）和业务 code=401，
 * 两者都要清掉本地令牌并回登录页，否则页面会一直显示"加载失败"却不知道原因。</p>
 */

const TOKEN_KEY = 'study-space-token'

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || ''
}

export function setToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token)
  } else {
    localStorage.removeItem(TOKEN_KEY)
  }
}

function handleAuthExpired() {
  setToken('')
  localStorage.removeItem('study-space-user')
  const isMobilePage = window.location.pathname.startsWith('/m')
  const loginPath = isMobilePage ? '/m/login' : '/login'
  if (!window.location.pathname.startsWith(loginPath)) {
    const redirect = encodeURIComponent(window.location.pathname + window.location.search)
    window.location.assign(`${loginPath}?redirect=${redirect}`)
  }
}

const service = axios.create({
  baseURL: import.meta.env.VITE_API_BASE || '/api',
  timeout: 15000
})

service.interceptors.request.use((config) => {
  const token = getToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

service.interceptors.response.use(
  (response) => {
    const body = response.data

    // 文件下载之类的非标准返回，原样交回
    if (!body || typeof body.code === 'undefined') {
      return body
    }

    if (body.code === 0) {
      return body
    }

    if (body.code === 401) {
      handleAuthExpired()
    }

    if (!response.config.silent) {
      ElMessage.error(body.message || '操作失败')
    }
    return Promise.reject(new Error(body.message || '操作失败'))
  },
  (error) => {
    const status = error.response?.status
    const silent = error.config?.silent

    if (status === 401) {
      handleAuthExpired()
      if (!silent) ElMessage.error('登录已过期，请重新登录')
    } else if (status === 403) {
      if (!silent) ElMessage.error('没有权限执行该操作')
    } else if (error.code === 'ECONNABORTED') {
      if (!silent) ElMessage.error('请求超时，请检查后端服务是否启动')
    } else if (!error.response) {
      if (!silent) ElMessage.error('无法连接后端服务（默认 8080 端口）')
    } else {
      if (!silent) ElMessage.error(error.response.data?.message || `请求失败（${status}）`)
    }

    return Promise.reject(error)
  }
)

export default service
