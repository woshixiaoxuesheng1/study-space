<template>
  <div class="m-page">
    <header class="m-head">
      <div class="head-row">
        <div>
          <div class="m-head-title">消息</div>
          <div class="m-head-sub">{{ unreadText }}</div>
        </div>
        <button v-if="unread > 0" class="read-all" type="button" :disabled="marking" @click="markAll">
          全部已读
        </button>
      </div>
    </header>

    <div class="m-segment">
      <button
        v-for="item in filters"
        :key="item.value"
        type="button"
        class="m-segment-item"
        :class="{ 'is-active': type === item.value }"
        @click="setType(item.value)"
      >
        {{ item.label }}
      </button>
    </div>

    <div class="list">
      <article
        v-for="item in list"
        :key="item.id"
        class="msg-item"
        :class="{ 'is-unread': !item.read }"
        @click="readOne(item)"
      >
        <div class="msg-icon" :style="iconStyle(item.type)">
          <el-icon :size="15"><component :is="iconOf(item.type)" /></el-icon>
        </div>
        <div class="msg-body">
          <div class="msg-top">
            <span class="msg-title">{{ item.title }}</span>
            <span class="msg-time">{{ shortDateTime(item.createTime) }}</span>
          </div>
          <p class="msg-content">{{ item.content }}</p>
          <div class="msg-foot">
            <span class="tag" :style="typeStyle(item.type)">{{ item.typeText || typeText(item.type) }}</span>
            <span v-if="!item.read" class="unread-dot">未读</span>
          </div>
        </div>
      </article>
    </div>

    <div v-if="!loading && !list.length" class="m-empty">
      <div class="m-empty-title">还没有消息</div>
      <div>预约成功、临近签到、信用分变动都会出现在这里</div>
    </div>

    <div v-if="loading" class="m-empty">加载中…</div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { Bell, CircleCheck, Medal, WarningFilled } from '@element-plus/icons-vue'
import { notificationApi } from '@/api'
import { useUserStore } from '@/stores/user'
import { NOTIFY_TYPE } from '@/utils/constants'
import { shortDateTime } from '@/utils/format'

const store = useUserStore()

const filters = [
  { value: '', label: '全部' },
  { value: 'BOOKING', label: '预约' },
  { value: 'VIOLATION', label: '违约' },
  { value: 'SYSTEM', label: '系统' }
]

const list = ref([])
const type = ref('')
const loading = ref(false)
const marking = ref(false)

const unread = computed(() => list.value.filter((item) => !item.read).length)
const unreadText = computed(() => (unread.value ? `${unread.value} 条未读` : '没有未读消息'))

onMounted(load)

async function load() {
  loading.value = true
  try {
    const res = await notificationApi.list({ page: 1, size: 30, type: type.value || undefined })
    list.value = res.data.list || []
    store.refreshUnread()
  } catch (e) {
    list.value = []
  } finally {
    loading.value = false
  }
}

function setType(value) {
  if (type.value === value) return
  type.value = value
  load()
}

/** 点开即已读：接口静默失败也不打扰学生，下次进页面还会重新拉 */
async function readOne(item) {
  if (item.read) return
  item.read = true
  try {
    await notificationApi.markRead(item.id)
    store.refreshUnread()
  } catch (e) {
    item.read = false
  }
}

async function markAll() {
  marking.value = true
  try {
    await notificationApi.markAllRead()
    list.value.forEach((item) => {
      item.read = true
    })
    store.refreshUnread()
  } catch (e) {
    // 拦截器已提示
  } finally {
    marking.value = false
  }
}

const ICON_MAP = {
  BOOKING: CircleCheck,
  VIOLATION: WarningFilled,
  CREDIT: Medal,
  SYSTEM: Bell
}

function iconOf(code) {
  return ICON_MAP[code] || Bell
}

function iconStyle(code) {
  const meta = NOTIFY_TYPE[code]
  return meta ? `background:${meta.bg};color:${meta.color}` : 'background:#f1f5f9;color:#5f6b7a'
}

function typeText(code) {
  return NOTIFY_TYPE[code]?.text || code
}

function typeStyle(code) {
  const meta = NOTIFY_TYPE[code]
  return meta ? `background:${meta.bg};color:${meta.color}` : ''
}
</script>

<style scoped>
.head-row {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
}

.read-all {
  padding: 0;
  border: none;
  background: transparent;
  color: var(--brand-600);
  font-size: 12.5px;
  font-family: inherit;
  cursor: pointer;
}

.read-all:disabled {
  color: var(--ink-300);
}

.list {
  margin-top: 12px;
}

.msg-item {
  display: flex;
  gap: 11px;
  padding: 13px 14px;
  border: 1px solid var(--line);
  border-radius: 14px;
  background: #fff;
  cursor: pointer;
}

.msg-item + .msg-item {
  margin-top: 9px;
}

.msg-item.is-unread {
  border-color: #cfe1f2;
  background: #fbfdff;
}

.msg-icon {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 10px;
}

.msg-body {
  flex: 1;
  min-width: 0;
}

.msg-top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}

.msg-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--ink-900);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.msg-time {
  flex: 0 0 auto;
  font-size: 11px;
  color: var(--ink-300);
}

.msg-content {
  margin-top: 4px;
  font-size: 12.5px;
  color: var(--ink-500);
  line-height: 1.6;
}

.msg-foot {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 8px;
}

.unread-dot {
  font-size: 11px;
  color: var(--brand-600);
  font-weight: 500;
}
</style>
