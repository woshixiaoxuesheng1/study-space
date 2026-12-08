import dayjs from 'dayjs'

/**
 * 时间与文案格式化
 * <p>后端所有时间都是 "yyyy-MM-dd HH:mm:ss" 字符串，前端只在展示时格式化，
 * 不做时区换算（本地演示环境与服务器同一时区）。</p>
 */

/** 2026-11-28 14:00:00 → 11-28 14:00 */
export function shortDateTime(value) {
  if (!value) return '—'
  return dayjs(value).format('MM-DD HH:mm')
}

/** 2026-11-28 14:00:00 → 14:00 */
export function clockTime(value) {
  if (!value) return '—'
  return dayjs(value).format('HH:mm')
}

/** 2026-11-28 14:00:00 → 2026-11-28 周六 */
export function fullDate(value) {
  if (!value) return '—'
  return dayjs(value).format('YYYY-MM-DD')
}

const WEEK = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']

export function weekday(value) {
  if (!value) return ''
  return WEEK[dayjs(value).day()]
}

/** 时间区间：11-28 14:00 - 16:00（同一天不重复日期） */
export function timeRange(start, end) {
  if (!start || !end) return '—'
  const s = dayjs(start)
  const e = dayjs(end)
  if (s.isSame(e, 'day')) {
    return `${s.format('MM-DD HH:mm')} - ${e.format('HH:mm')}`
  }
  return `${s.format('MM-DD HH:mm')} - ${e.format('MM-DD HH:mm')}`
}

/** 秒数 → 12:34（倒计时用，到 0 就停） */
export function countdownText(seconds) {
  const total = Math.max(0, Math.floor(seconds || 0))
  const m = Math.floor(total / 60)
  const s = total % 60
  if (m >= 60) {
    const h = Math.floor(m / 60)
    return `${h} 小时 ${m % 60} 分`
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

/** 2026-11-28 → 今天 / 明天 / 周六 */
export function dayLabel(dateStr) {
  const d = dayjs(dateStr)
  const today = dayjs().startOf('day')
  const diff = d.startOf('day').diff(today, 'day')
  if (diff === 0) return '今天'
  if (diff === 1) return '明天'
  if (diff === 2) return '后天'
  return weekday(dateStr)
}

/** 距离某个时间点还有多久，用于"待签到"卡片上的提示 */
export function untilText(target) {
  if (!target) return ''
  const diff = dayjs(target).diff(dayjs(), 'minute')
  if (diff <= 0) return '已到签到截止时间'
  if (diff < 60) return `${diff} 分钟后截止`
  return `${Math.floor(diff / 60)} 小时 ${diff % 60} 分后截止`
}

/** 90 → 1 小时 30 分 */
export function durationText(minutes) {
  if (!minutes || minutes <= 0) return '—'
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h === 0) return `${m} 分钟`
  if (m === 0) return `${h} 小时`
  return `${h} 小时 ${m} 分`
}

/** 生成接下来 n 天的日期选项 */
export function nextDays(n) {
  return Array.from({ length: n }, (_, i) => dayjs().add(i, 'day').format('YYYY-MM-DD'))
}

/** 把 "HH:mm" 或 "HH:mm:ss" 统一成 "HH:mm:ss"，后端两个都认，这里统一一下好看 */
export function toApiTime(value) {
  if (!value) return ''
  return value.length === 5 ? `${value}:00` : value
}
