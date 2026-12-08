<template>
  <div class="m-app">
    <router-view v-slot="{ Component }">
      <transition name="fade" mode="out-in">
        <component :is="Component" />
      </transition>
    </router-view>

    <nav v-if="showTabBar" class="m-tabbar">
      <router-link
        v-for="tab in tabs"
        :key="tab.path"
        :to="tab.path"
        class="m-tab"
        :class="{ 'is-active': isActive(tab) }"
      >
        <el-icon :size="21"><component :is="tab.icon" /></el-icon>
        <span>{{ tab.label }}</span>
        <span v-if="tab.badge && store.unread > 0" class="m-tab-badge">
          {{ store.unread > 99 ? '99+' : store.unread }}
        </span>
      </router-link>
    </nav>
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { Bell, Grid, Tickets, User } from '@element-plus/icons-vue'
import { useUserStore } from '@/stores/user'

/**
 * 移动端外壳
 * <p>底部标签栏只在四个主页面出现，选座和签到页有自己的底部操作条，
 * 两者叠在一起会把操作按钮挤没。</p>
 */
const route = useRoute()
const store = useUserStore()

const tabs = [
  { path: '/m/home', label: '自习室', icon: Grid },
  { path: '/m/bookings', label: '预约', icon: Tickets },
  { path: '/m/notifications', label: '消息', icon: Bell, badge: true },
  { path: '/m/profile', label: '我的', icon: User }
]

const showTabBar = computed(() => route.meta.tab === true)

function isActive(tab) {
  return route.path === tab.path || route.path.startsWith(`${tab.path}/`)
}

onMounted(() => {
  // 登录页也走这个布局，未登录时别去请求未读数（会拿到 401）
  if (store.isLogin) store.refreshUnread()
  // 让全局样式知道当前在移动端（提示条要给刘海留位置）
  document.body.classList.add('is-m-app')
})

onUnmounted(() => {
  document.body.classList.remove('is-m-app')
})

// 切页时顺手刷一次未读数：签到、违约都会产生新通知
watch(
  () => route.path,
  () => {
    if (store.isLogin) store.refreshUnread()
  }
)
</script>
