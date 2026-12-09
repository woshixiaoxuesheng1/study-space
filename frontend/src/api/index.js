import request from './request'

/**
 * 接口封装
 * <p>一个模块对应后端一个 Controller，方法名按业务动作命名，
 * 页面里只关心"调哪个动作"，不关心 URL 和参数拼装。</p>
 */

/* ---------------- 认证 A-01 / A-02 ---------------- */
export const authApi = {
  login: (data) => request.post('/login', data),
  register: (data) => request.post('/register', data),
  logout: () => request.post('/logout', null, { silent: true })
}

/* ---------------- 个人中心 A-03 / A-04 ---------------- */
export const userApi = {
  me: () => request.get('/users/me'),
  updateMe: (data) => request.put('/users/me', data),
  /** 修改密码：成功后旧令牌立即失效，需要重新登录 */
  changePassword: (data) => request.put('/users/me/password', data)
}

/* ---------------- 自习室与座位 A-06 ~ A-13 ---------------- */
export const roomApi = {
  /** 列表：page / size / status / keyword */
  list: (params) => request.get('/rooms', { params }),
  detail: (id) => request.get(`/rooms/${id}`),
  create: (data) => request.post('/rooms', data),
  update: (id, data) => request.put(`/rooms/${id}`, data),
  remove: (id) => request.delete(`/rooms/${id}`),
  /** 座位布局：rowCount / colCount / seats[] */
  seats: (id) => request.get(`/rooms/${id}/seats`),
  /** 批量生成座位：rows / cols */
  generateSeats: (id, data) => request.post(`/rooms/${id}/seats/batch`, data),
  /** 某天某时段的空闲座位：date=2026-11-28 & startTime=14:00:00 & endTime=16:00:00 */
  freeSeats: (id, params) => request.get(`/rooms/${id}/free-seats`, { params, silent: true }),
  recommendedSeats: (id, params) => request.get(`/rooms/${id}/recommended-seats`, { params, silent: true })
}

export const adminApi = { statistics: (params) => request.get('/admin/statistics', { params }) }

/* ---------------- 预约 A-14 ~ A-17 ---------------- */
export const bookingApi = {
  create: (data) => request.post('/bookings', data),
  list: (params) => request.get('/bookings', { params }),
  detail: (id) => request.get(`/bookings/${id}`),
  cancel: (id, reason) => request.delete(`/bookings/${id}`, { params: { reason } })
}

/* ---------------- 签到签退 A-18 / A-19 / A-25 ---------------- */
export const checkInApi = {
  code: (bookingId) => request.get(`/bookings/${bookingId}/check-in-code`),
  checkIn: (bookingId, code) => request.post(`/bookings/${bookingId}/check-in`, { code }),
  checkOut: (bookingId) => request.post(`/bookings/${bookingId}/check-out`)
}

/* ---------------- 通知 ---------------- */
export const notificationApi = {
  list: (params) => request.get('/notifications', { params }),
  unreadCount: () => request.get('/notifications/unread-count', { silent: true }),
  markRead: (id) => request.put(`/notifications/${id}/read`, null, { silent: true }),
  markAllRead: () => request.put('/notifications/read-all')
}

/* ---------------- 违约与信用分 A-05 ---------------- */
export const violationApi = {
  myCredit: () => request.get('/violations/me/credit'),
  myList: (params) => request.get('/violations/me', { params }),
  /** 管理员：全部违约记录 */
  list: (params) => request.get('/violations', { params }),
  revoke: (id, reason) => request.post(`/violations/${id}/revoke`, { reason }),
  manualDeduct: (data) => request.post('/violations/manual', data)
}
