<template>
  <div class="shell">
    <aside class="side">
      <div class="brand">
        <div class="brand-mark">静</div>
        <div class="brand-text">
          <strong>静园自习室</strong>
          <span>Campus Study Room</span>
        </div>
      </div>

      <nav class="nav">
        <template v-for="group in menus" :key="group.label">
          <div class="nav-label">{{ group.label }}</div>
          <router-link
            v-for="item in group.items"
            :key="item.path"
            :to="item.path"
            class="nav-item"
            active-class="is-active"
          >
            <el-icon class="nav-icon"><component :is="item.icon" /></el-icon>
            <span class="nav-text">{{ item.label }}</span>
            <span v-if="item.badge && store.unread > 0" class="nav-badge">
              {{ store.unread > 99 ? '99+' : store.unread }}
            </span>
          </router-link>
        </template>
      </nav>

      <div class="side-foot">
        <div class="side-user">
          <div class="avatar">{{ store.initial }}</div>
          <div class="side-user-text">
            <div class="side-user-name">{{ store.nickname }}</div>
            <div class="side-user-meta">{{ store.user?.studentNo }}</div>
          </div>
        </div>
        <el-tooltip content="退出登录" placement="top">
          <el-button text circle class="logout" @click="handleLogout">
            <el-icon><SwitchButton /></el-icon>
          </el-button>
        </el-tooltip>
      </div>
    </aside>

    <div class="main">
      <header class="topbar">
        <div class="topbar-left">
          <h1 class="topbar-title">{{ route.meta.title }}</h1>
          <span class="topbar-greeting">{{ greeting }}，{{ store.nickname }}</span>
        </div>

        <div class="topbar-right">
          <div v-if="store.isAdmin" class="role-pill">管理端</div>

          <router-link v-else to="/notifications" class="bell">
            <el-badge :value="store.unread" :hidden="store.unread === 0" :max="99">
              <el-icon :size="18"><Bell /></el-icon>
            </el-badge>
          </router-link>

          <el-dropdown trigger="click" @command="onCommand">
            <div class="user-chip">
              <div class="avatar avatar-sm">{{ store.initial }}</div>
              <span class="user-chip-name">{{ store.nickname }}</span>
              <el-icon :size="12"><ArrowDown /></el-icon>
            </div>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item command="profile">个人中心</el-dropdown-item>
                <el-dropdown-item v-if="!store.isAdmin" command="credit">我的信用分</el-dropdown-item>
                <el-dropdown-item v-if="!store.isAdmin" command="mobile">手机版预览</el-dropdown-item>
                <el-dropdown-item command="logout" divided>退出登录</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>
      </header>

      <main class="content">
        <router-view v-slot="{ Component }">
          <transition name="fade" mode="out-in">
            <component :is="Component" />
          </transition>
        </router-view>
      </main>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessageBox } from 'element-plus'
import {
  ArrowDown,
  Bell,
  DataLine,
  Grid,
  Medal,
  OfficeBuilding,
  SwitchButton,
  Tickets,
  User,
  Warning
} from '@element-plus/icons-vue'
import { useUserStore } from '@/stores/user'
import { setViewMode } from '@/utils/viewMode'

const route = useRoute()
const router = useRouter()
const store = useUserStore()

const studentMenu = [
  {
    label: '学习中',
    items: [
      { path: '/home', label: '自习室', icon: Grid },
      { path: '/bookings', label: '我的预约', icon: Tickets },
      { path: '/credit', label: '信用分', icon: Medal }
    ]
  },
  {
    label: '我的',
    items: [
      { path: '/notifications', label: '消息中心', icon: Bell, badge: true },
      { path: '/profile', label: '个人中心', icon: User }
    ]
  }
]

const adminMenu = [
  {
    label: '运营',
    items: [
      { path: '/admin/dashboard', label: '数据概览', icon: DataLine },
      { path: '/admin/rooms', label: '自习室管理', icon: OfficeBuilding },
      { path: '/admin/violations', label: '违约管理', icon: Warning }
    ]
  },
  {
    label: '我的',
    items: [{ path: '/profile', label: '个人中心', icon: User }]
  }
]

const menus = computed(() => (store.isAdmin ? adminMenu : studentMenu))

const greeting = computed(() => {
  const h = new Date().getHours()
  if (h < 6) return '夜深了'
  if (h < 11) return '早上好'
  if (h < 14) return '中午好'
  if (h < 18) return '下午好'
  return '晚上好'
})

onMounted(() => {
  // 刷新页面后同步一次资料与未读数，保证信用分、角标不是旧的
  store.fetchMe().catch(() => {})
  if (!store.isAdmin) store.refreshUnread()
})

async function handleLogout() {
  try {
    await ElMessageBox.confirm('退出后需要重新登录，确定退出吗？', '退出登录', {
      confirmButtonText: '退出',
      cancelButtonText: '再想想',
      type: 'warning'
    })
  } catch (e) {
    return
  }
  await store.logout()
  router.replace('/login')
}

function onCommand(command) {
  if (command === 'logout') {
    handleLogout()
  } else if (command === 'profile') {
    router.push('/profile')
  } else if (command === 'credit') {
    router.push('/credit')
  } else if (command === 'mobile') {
    // 记住选择，否则宽屏浏览器会把他送回电脑版
    setViewMode('mobile')
    router.push('/m/home')
  }
}
</script>

<style scoped>
.shell {
  display: flex;
  min-height: 100vh;
}

/* ---------------- 侧边栏 ---------------- */
.side {
  width: var(--sidebar-w);
  flex: 0 0 var(--sidebar-w);
  background: #fff;
  border-right: 1px solid var(--line);
  display: flex;
  flex-direction: column;
  position: sticky;
  top: 0;
  height: 100vh;
}

.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 20px 20px 18px;
}

.brand-mark {
  width: 36px;
  height: 36px;
  border-radius: 11px;
  background: var(--brand-600);
  color: #fff;
  font-size: 17px;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4px 10px rgba(24, 95, 165, 0.28);
}

.brand-text {
  display: flex;
  flex-direction: column;
  line-height: 1.25;
}

.brand-text strong {
  font-size: 14.5px;
  font-weight: 600;
  letter-spacing: 0.2px;
}

.brand-text span {
  font-size: 10.5px;
  color: var(--ink-300);
  letter-spacing: 0.4px;
}

.nav {
  flex: 1;
  overflow-y: auto;
  padding: 4px 12px 12px;
}

.nav-label {
  padding: 14px 10px 6px;
  font-size: 11px;
  letter-spacing: 0.6px;
  color: var(--ink-300);
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 40px;
  padding: 0 10px;
  margin-bottom: 2px;
  border-radius: 10px;
  color: var(--ink-700);
  font-size: 13.5px;
  transition: background 0.15s ease, color 0.15s ease;
}

.nav-item:hover {
  background: #f5f8fc;
  color: var(--brand-600);
}

.nav-item.is-active {
  background: var(--brand-50);
  color: var(--brand-600);
  font-weight: 500;
}

.nav-icon {
  font-size: 17px;
}

.nav-badge {
  margin-left: auto;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 9px;
  background: #e24b4a;
  color: #fff;
  font-size: 11px;
  line-height: 18px;
  text-align: center;
}

.side-foot {
  border-top: 1px solid var(--line-soft);
  padding: 12px;
  display: flex;
  align-items: center;
  gap: 8px;
}

.side-user {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
  flex: 1;
}

.avatar {
  width: 32px;
  height: 32px;
  border-radius: 10px;
  background: var(--brand-50);
  color: var(--brand-600);
  font-size: 14px;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
}

.avatar-sm {
  width: 28px;
  height: 28px;
  border-radius: 9px;
  font-size: 13px;
}

.side-user-text {
  min-width: 0;
}

.side-user-name {
  font-size: 13px;
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.side-user-meta {
  font-size: 11px;
  color: var(--ink-400);
}

.logout {
  color: var(--ink-400);
}

/* ---------------- 主区域 ---------------- */
.main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.topbar {
  height: var(--topbar-h);
  position: sticky;
  top: 0;
  z-index: 10;
  background: rgba(244, 247, 251, 0.88);
  backdrop-filter: blur(8px);
  border-bottom: 1px solid var(--line);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 0 28px;
}

.topbar-left {
  display: flex;
  align-items: baseline;
  gap: 12px;
  min-width: 0;
}

.topbar-title {
  font-size: 16px;
  font-weight: 600;
}

.topbar-greeting {
  font-size: 12.5px;
  color: var(--ink-400);
  white-space: nowrap;
}

.topbar-right {
  display: flex;
  align-items: center;
  gap: 16px;
}

.role-pill {
  height: 24px;
  padding: 0 10px;
  border-radius: 12px;
  background: var(--brand-50);
  color: var(--brand-600);
  font-size: 12px;
  line-height: 24px;
}

.bell {
  display: flex;
  align-items: center;
  color: var(--ink-500);
  padding: 4px;
}

.bell:hover {
  color: var(--brand-600);
}

.user-chip {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 4px 10px 4px 4px;
  border-radius: 999px;
  border: 1px solid var(--line);
  background: #fff;
  cursor: pointer;
}

.user-chip-name {
  font-size: 13px;
  color: var(--ink-700);
}

.content {
  flex: 1;
  min-width: 0;
}

/* ---------------- 窄屏：侧栏变成顶部横向导航 ---------------- */
@media (max-width: 900px) {
  .shell {
    flex-direction: column;
  }

  .side {
    width: 100%;
    flex: none;
    height: auto;
    position: static;
    border-right: none;
    border-bottom: 1px solid var(--line);
  }

  .brand {
    padding: 14px 16px 8px;
  }

  .nav {
    display: flex;
    gap: 6px;
    overflow-x: auto;
    padding: 0 12px 10px;
  }

  .nav-label {
    display: none;
  }

  .nav-item {
    white-space: nowrap;
    margin-bottom: 0;
  }

  .side-foot {
    display: none;
  }

  .topbar {
    padding: 0 16px;
  }

  .topbar-greeting {
    display: none;
  }
}
</style>
