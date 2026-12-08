<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h1 class="page-title">消息中心</h1>
        <p class="page-sub">
          共 {{ total }} 条消息，其中未读
          <b class="unread-num">{{ store.unread }}</b> 条
        </p>
      </div>
      <el-button :disabled="store.unread === 0" :loading="readingAll" @click="markAll">
        全部标为已读
      </el-button>
    </div>

    <div class="filters">
      <button
        v-for="item in typeFilters"
        :key="item.value"
        type="button"
        class="chip"
        :class="{ 'is-active': type === item.value }"
        @click="changeType(item.value)"
      >
        {{ item.label }}
      </button>
      <el-switch
        v-model="unreadOnly"
        class="unread-switch"
        active-text="只看未读"
        @change="reload"
      />
    </div>

    <div v-loading="loading" class="list">
      <article
        v-for="item in list"
        :key="item.id"
        class="msg"
        :class="{ 'is-unread': !item.read }"
        @click="openMessage(item)"
      >
        <div class="msg-icon" :style="{ background: typeConf(item.type).bg, color: typeConf(item.type).color }">
          <el-icon :size="16"><component :is="typeIcon(item.type)" /></el-icon>
        </div>
        <div class="msg-body">
          <div class="msg-top">
            <span class="msg-title">{{ item.title }}</span>
            <span class="msg-type" :style="{ color: typeConf(item.type).color }">{{ item.typeText }}</span>
            <span v-if="!item.read" class="msg-dot"></span>
            <span class="msg-time">{{ shortDateTime(item.createTime) }}</span>
          </div>
          <p class="msg-content">{{ item.content }}</p>
        </div>
      </article>

      <div v-if="!loading && !list.length" class="card">
        <EmptyState title="暂时没有消息" sub="预约成功、临近签到、违约扣分都会在这里通知你" />
      </div>

      <el-pagination
        v-if="total > size"
        v-model:current-page="page"
        :page-size="size"
        :total="total"
        layout="prev, pager, next"
        @current-change="load"
      />
    </div>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { Bell, Coin, Tickets, Warning } from '@element-plus/icons-vue'
import EmptyState from '@/components/EmptyState.vue'
import { notificationApi } from '@/api'
import { useUserStore } from '@/stores/user'
import { NOTIFY_TYPE } from '@/utils/constants'
import { shortDateTime } from '@/utils/format'

const store = useUserStore()

const list = ref([])
const total = ref(0)
const page = ref(1)
const size = 10
const type = ref('')
const unreadOnly = ref(false)
const loading = ref(false)
const readingAll = ref(false)

const typeFilters = [
  { value: '', label: '全部' },
  { value: 'BOOKING', label: '预约通知' },
  { value: 'VIOLATION', label: '违约提醒' },
  { value: 'CREDIT', label: '信用分' },
  { value: 'SYSTEM', label: '系统消息' }
]

const ICONS = {
  BOOKING: Tickets,
  VIOLATION: Warning,
  CREDIT: Coin,
  SYSTEM: Bell
}

onMounted(load)

function typeConf(value) {
  return NOTIFY_TYPE[value] || NOTIFY_TYPE.SYSTEM
}

function typeIcon(value) {
  return ICONS[value] || Bell
}

async function load() {
  loading.value = true
  try {
    const res = await notificationApi.list({
      page: page.value,
      size,
      type: type.value || undefined,
      unreadOnly: unreadOnly.value || undefined
    })
    list.value = res.data.list || []
    total.value = res.data.total || 0
  } catch (e) {
    list.value = []
  } finally {
    loading.value = false
  }
}

function reload() {
  page.value = 1
  load()
}

function changeType(value) {
  type.value = value
  reload()
}

async function openMessage(item) {
  if (item.read) return
  try {
    await notificationApi.markRead(item.id)
    item.read = true
    store.refreshUnread()
  } catch (e) {
    // 拦截器已提示
  }
}

async function markAll() {
  readingAll.value = true
  try {
    const res = await notificationApi.markAllRead()
    ElMessage.success(res.message || '已全部标为已读')
    await Promise.all([load(), store.refreshUnread()])
  } catch (e) {
    // 拦截器已提示
  } finally {
    readingAll.value = false
  }
}
</script>

<style scoped>
.unread-num {
  color: var(--brand-600);
  font-weight: 600;
}

.filters {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 16px;
  flex-wrap: wrap;
}

.unread-switch {
  margin-left: auto;
}

.list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-height: 180px;
}

.msg {
  display: flex;
  gap: 14px;
  padding: 16px 18px;
  background: #fff;
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  cursor: pointer;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.msg:hover {
  border-color: #cfe0f0;
  box-shadow: 0 8px 20px rgba(16, 32, 46, 0.06);
}

.msg.is-unread {
  border-left: 3px solid var(--brand-500);
}

.msg-icon {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
}

.msg-body {
  flex: 1;
  min-width: 0;
}

.msg-top {
  display: flex;
  align-items: center;
  gap: 8px;
}

.msg-title {
  font-size: 14px;
  font-weight: 500;
  color: var(--ink-900);
}

.msg.is-unread .msg-title {
  font-weight: 600;
}

.msg-type {
  font-size: 11px;
  padding: 1px 6px;
  border-radius: 5px;
  background: #f4f7fb;
}

.msg-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #e24b4a;
}

.msg-time {
  margin-left: auto;
  font-size: 11.5px;
  color: var(--ink-300);
  white-space: nowrap;
}

.msg-content {
  margin-top: 5px;
  font-size: 12.5px;
  line-height: 1.7;
  color: var(--ink-500);
}

.el-pagination {
  justify-content: center;
}
</style>
