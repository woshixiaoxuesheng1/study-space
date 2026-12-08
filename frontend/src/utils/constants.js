/**
 * 状态字典
 * <p>后端已经把 statusText 一起返回了，这里的文本主要是给筛选下拉、图例和空隙兜底用；
 * 颜色只在这一处定义，座位网格、标签、图例全部引用同一份，避免同一个"已预约"出现两种黄。</p>
 */

/** 座位显示状态 */
export const SEAT_STATUS = {
  FREE: { text: '空闲', color: '#1d9e75', bg: '#e1f5ee' },
  BOOKED: { text: '已预约', color: '#ba7517', bg: '#faeeda' },
  IN_USE: { text: '使用中', color: '#a32d2d', bg: '#fcebeb' },
  DISABLED: { text: '停用', color: '#8c99a8', bg: '#f1efe8' }
}

export const SEAT_STATUS_ORDER = ['FREE', 'BOOKED', 'IN_USE', 'DISABLED']

/** 预约单状态 */
export const BOOKING_STATUS = {
  PENDING_CHECKIN: { text: '待签到', color: '#ba7517', bg: '#faeeda' },
  CHECKED_IN: { text: '使用中', color: '#1d9e75', bg: '#e1f5ee' },
  COMPLETED: { text: '已完成', color: '#185fa5', bg: '#e6f1fb' },
  CANCELLED: { text: '已取消', color: '#7a8899', bg: '#f1f5f9' },
  NO_SHOW: { text: '违约', color: '#a32d2d', bg: '#fcebeb' }
}

export const BOOKING_STATUS_TABS = [
  { value: '', label: '全部' },
  { value: 'PENDING_CHECKIN', label: '待签到' },
  { value: 'CHECKED_IN', label: '使用中' },
  { value: 'COMPLETED', label: '已完成' },
  { value: 'CANCELLED', label: '已取消' },
  { value: 'NO_SHOW', label: '违约' }
]

/** 自习室状态 */
export const ROOM_STATUS = {
  OPEN: { text: '开放', color: '#1d9e75', bg: '#e1f5ee' },
  CLOSED: { text: '关闭', color: '#7a8899', bg: '#f1f5f9' },
  MAINTENANCE: { text: '维护中', color: '#ba7517', bg: '#faeeda' }
}

/** 座位类型 */
export const SEAT_TYPE = {
  NORMAL: { text: '普通', short: '普' },
  WINDOW: { text: '靠窗', short: '窗' },
  POWER: { text: '带插座', short: '电' }
}

/** 违约类型 */
export const VIOLATION_TYPE = {
  NO_SHOW: { text: '超时未签到', color: '#a32d2d', bg: '#fcebeb' },
  LATE_CANCEL: { text: '临近开始取消', color: '#ba7517', bg: '#faeeda' },
  MANUAL: { text: '管理员手动扣分', color: '#534ab7', bg: '#eeedfe' }
}

/** 通知分类 */
export const NOTIFY_TYPE = {
  BOOKING: { text: '预约通知', color: '#185fa5', bg: '#e6f1fb' },
  VIOLATION: { text: '违约提醒', color: '#a32d2d', bg: '#fcebeb' },
  CREDIT: { text: '信用分变动', color: '#ba7517', bg: '#faeeda' },
  SYSTEM: { text: '系统消息', color: '#5f6b7a', bg: '#f1f5f9' }
}

/**
 * 预约规则展示文案
 * <p>与后端 application.yaml 的 booking.* / violation.* 对应，改规则时两处一起改。
 * 前端不拿这些数值做判断（能不能约以后端返回的 canBook、canCancel 为准），只用于页面提示。</p>
 */
export const BOOKING_RULE = {
  dailyLimit: 3,
  minDurationMinutes: 60,
  cancelFreeMinutes: 15,
  checkInEarlyMinutes: 15,
  checkInLateMinutes: 15,
  creditLimit: 60
}

/** 可预约的天数范围（今天起 7 天） */
export const BOOKING_DAYS = 7

/** 时间粒度：30 分钟一档 */
export const SLOT_MINUTES = 30
