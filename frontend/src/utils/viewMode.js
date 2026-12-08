/**
 * 视图模式（电脑版 / 手机版）
 * <p>手机浏览器默认进移动端；用户点过「切换到电脑版」就记住选择，
 * 否则每次打开都会被自动跳回 /m，等于切不过去。</p>
 */

const VIEW_MODE_KEY = 'study-space-view-mode'

export function getViewMode() {
  return localStorage.getItem(VIEW_MODE_KEY) || ''
}

export function setViewMode(mode) {
  if (mode) {
    localStorage.setItem(VIEW_MODE_KEY, mode)
  } else {
    localStorage.removeItem(VIEW_MODE_KEY)
  }
}

/** 恢复自动判断（按屏幕宽度） */
export function clearViewMode() {
  localStorage.removeItem(VIEW_MODE_KEY)
}

export function isMobileViewport() {
  return window.matchMedia('(max-width: 820px)').matches
}
