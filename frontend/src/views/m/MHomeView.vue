<template>
  <div class="m-page">
    <header class="m-head">
      <div class="head-row">
        <div>
          <div class="m-head-title">自习室</div>
          <div class="m-head-sub">{{ todayText }} · {{ rooms.length }} 间可选</div>
        </div>
        <router-link to="/m/profile" class="avatar">{{ store.initial }}</router-link>
      </div>
    </header>

    <div class="search-box">
      <el-icon :size="16" class="search-icon"><Search /></el-icon>
      <input
        v-model.trim="keyword"
        class="search-input"
        type="search"
        placeholder="搜索自习室或楼栋"
        @keyup.enter="reload"
      />
      <button v-if="keyword" class="search-clear" type="button" @click="clearKeyword">×</button>
    </div>

    <div class="m-scroll-x filter-row">
      <button
        v-for="item in filters"
        :key="item.value"
        type="button"
        class="m-chip is-filter"
        :class="{ 'is-active': status === item.value }"
        @click="setFilter(item.value)"
      >
        {{ item.label }}
      </button>
    </div>

    <div v-if="credit && credit.canBook === false" class="alert-card">
      <el-icon :size="16"><WarningFilled /></el-icon>
      <span>{{ credit.message || '信用分不足，暂时不能预约' }}</span>
    </div>

    <section v-if="activeBookings.length" class="now-card">
      <div class="now-head">
        <span class="now-title">接下来的安排</span>
        <router-link to="/m/bookings" class="now-more">全部 ›</router-link>
      </div>
      <router-link
        v-for="item in activeBookings"
        :key="item.id"
        :to="item.status === 'PENDING_CHECKIN' ? `/m/bookings/${item.id}/checkin` : '/m/bookings'"
        class="now-item"
      >
        <div class="now-left">
          <span class="now-room">{{ item.roomName }}</span>
          <span class="now-seat">{{ item.seatNo }}</span>
        </div>
        <div class="now-right">
          <span class="now-time mono">{{ shortDateTime(item.startTime) }}</span>
          <span class="tag" :style="statusStyle(item.status)">{{ statusText(item.status) }}</span>
        </div>
      </router-link>
    </section>

    <div class="list">
      <article
        v-for="room in rooms"
        :key="room.id"
        class="room-card"
        :class="{ 'is-closed': room.status !== 'OPEN' }"
        @click="goRoom(room)"
      >
        <div class="room-top">
          <div class="room-name-wrap">
            <h3 class="room-name">{{ room.name }}</h3>
            <div class="room-meta">
              {{ room.building }}<template v-if="room.floor"> · {{ room.floor }} 层</template>
            </div>
          </div>
          <span class="tag" :style="roomStyle(room.status)">{{ roomStatusText(room.status) }}</span>
        </div>

        <div class="room-time">
          <el-icon :size="13"><Clock /></el-icon>
          <span class="mono">{{ shortTime(room.openTime) }} – {{ shortTime(room.closeTime) }}</span>
          <span class="dot-sep">·</span>
          <span>共 {{ room.seatCount }} 座</span>
        </div>

        <div class="seat-bar">
          <span
            v-for="key in SEAT_STATUS_ORDER"
            :key="key"
            class="bar-seg"
            :style="{ background: dotColor(key), flex: statOf(room).counts[key] || 0 }"
          ></span>
          <span v-if="!statOf(room).total" class="bar-seg bar-empty"></span>
        </div>

        <div class="room-foot">
          <span class="free-text">
            空闲 <b class="num">{{ statOf(room).free }}</b> / {{ room.seatCount }}
          </span>
          <span class="go-text">
            去看看
            <el-icon :size="12"><ArrowRight /></el-icon>
          </span>
        </div>
      </article>
    </div>

    <div v-if="!loading && !rooms.length" class="m-empty">
      <div class="m-empty-title">没有符合条件的自习室</div>
      <div>换个关键词或筛选条件试试</div>
    </div>

    <div v-if="loading" class="m-empty">加载中…</div>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import dayjs from 'dayjs'
import { ArrowRight, Clock, Search, WarningFilled } from '@element-plus/icons-vue'
import { bookingApi, roomApi, violationApi } from '@/api'
import { useUserStore } from '@/stores/user'
import { BOOKING_STATUS, ROOM_STATUS, SEAT_STATUS, SEAT_STATUS_ORDER } from '@/utils/constants'
import { shortDateTime, weekday } from '@/utils/format'

const router = useRouter()
const store = useUserStore()

const rooms = ref([])
const keyword = ref('')
const status = ref('OPEN')
const loading = ref(false)
const credit = ref(null)
const activeBookings = ref([])
const statsMap = reactive({})

const filters = [
  { value: 'OPEN', label: '开放中' },
  { value: '', label: '全部' },
  { value: 'MAINTENANCE', label: '维护中' }
]

const todayText = `${dayjs().format('M 月 D 日')} ${weekday(dayjs().format('YYYY-MM-DD'))}`

onMounted(async () => {
  await Promise.all([load(), loadActiveBookings(), loadCredit()])
})

async function load() {
  loading.value = true
  try {
    const res = await roomApi.list({
      page: 1,
      size: 30,
      status: status.value || undefined,
      keyword: keyword.value || undefined
    })
    rooms.value = res.data.list || []
    loadStats()
  } catch (e) {
    rooms.value = []
  } finally {
    loading.value = false
  }
}

/**
 * 每间房的实时入座情况
 * <p>列表接口只给座位总数，不给占用分布；这里并发查各房间的座位，
 * 汇总成四种状态。房间多的时候应该让后端出一个聚合接口，当前规模够用。</p>
 */
async function loadStats() {
  await Promise.all(
    rooms.value.map(async (room) => {
      try {
        const res = await roomApi.seats(room.id)
        const seats = res.data.seats || []
        const counts = { FREE: 0, BOOKED: 0, IN_USE: 0, DISABLED: 0 }
        seats.forEach((seat) => {
          counts[seat.status] = (counts[seat.status] || 0) + 1
        })
        statsMap[room.id] = { counts, total: seats.length, free: counts.FREE }
      } catch (e) {
        statsMap[room.id] = null
      }
    })
  )
}

async function loadActiveBookings() {
  try {
    const res = await bookingApi.list({ page: 1, size: 20 })
    activeBookings.value = (res.data.list || [])
      .filter((item) => item.status === 'PENDING_CHECKIN' || item.status === 'CHECKED_IN')
      .sort((a, b) => dayjs(a.startTime).valueOf() - dayjs(b.startTime).valueOf())
      .slice(0, 2)
  } catch (e) {
    activeBookings.value = []
  }
}

async function loadCredit() {
  try {
    const res = await violationApi.myCredit()
    credit.value = res.data
  } catch (e) {
    credit.value = null
  }
}

function setFilter(value) {
  if (status.value === value) return
  status.value = value
  load()
}

function clearKeyword() {
  keyword.value = ''
  load()
}

function reload() {
  load()
}

function goRoom(room) {
  router.push(`/m/rooms/${room.id}`)
}

function statOf(room) {
  const stat = statsMap[room.id]
  if (!stat) return { counts: {}, total: 0, free: '—' }
  return stat
}

function dotColor(key) {
  return SEAT_STATUS[key]?.color || '#dde5ee'
}

function statusText(code) {
  return BOOKING_STATUS[code]?.text || code
}

function statusStyle(code) {
  const meta = BOOKING_STATUS[code]
  return meta ? `background:${meta.bg};color:${meta.color}` : ''
}

function roomStatusText(code) {
  return ROOM_STATUS[code]?.text || code
}

function roomStyle(code) {
  const meta = ROOM_STATUS[code]
  return meta ? `background:${meta.bg};color:${meta.color}` : ''
}

function shortTime(value) {
  return value ? String(value).slice(0, 5) : '—'
}
</script>

<style scoped>
.head-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.avatar {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 38px;
  border-radius: 12px;
  background: var(--brand-600);
  color: #fff;
  font-size: 15px;
  font-weight: 600;
}

.search-box {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 42px;
  padding: 0 12px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: #fff;
}

.search-icon {
  color: var(--ink-400);
}

.search-input {
  flex: 1;
  min-width: 0;
  border: none;
  background: transparent;
  color: var(--ink-900);
  font-size: 14px;
  font-family: inherit;
  outline: none;
}

.search-input::-webkit-search-cancel-button {
  display: none;
}

.search-clear {
  width: 22px;
  height: 22px;
  border: none;
  border-radius: 50%;
  background: #eef2f7;
  color: var(--ink-500);
  font-size: 14px;
  line-height: 1;
  cursor: pointer;
}

.filter-row {
  margin-top: 10px;
}

/* ---------- 信用分提示 ---------- */
.alert-card {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 12px;
  padding: 11px 14px;
  border: 1px solid #f2cccc;
  border-radius: 12px;
  background: var(--seat-inuse-bg);
  color: #8d2424;
  font-size: 12.5px;
}

/* ---------- 接下来的安排 ---------- */
.now-card {
  margin-top: 12px;
  padding: 13px 14px 6px;
  border: 1px solid var(--line);
  border-radius: 16px;
  background: #fff;
}

.now-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 4px;
}

.now-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--ink-900);
}

.now-more {
  font-size: 12px;
  color: var(--brand-600);
}

.now-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 0;
}

.now-item + .now-item {
  border-top: 1px solid var(--line-soft);
}

.now-left {
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
}

.now-room {
  font-size: 13.5px;
  font-weight: 500;
  color: var(--ink-900);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.now-seat {
  font-size: 12px;
  color: var(--ink-400);
}

.now-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 0 0 auto;
}

.now-time {
  font-size: 12px;
  color: var(--ink-500);
}

/* ---------- 房间卡片 ---------- */
.list {
  margin-top: 12px;
}

.room-card {
  padding: 14px 15px 12px;
  border: 1px solid var(--line);
  border-radius: 16px;
  background: #fff;
  cursor: pointer;
}

.room-card + .room-card {
  margin-top: 10px;
}

.room-card:active {
  background: #fbfdff;
}

.room-card.is-closed {
  opacity: 0.72;
}

.room-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.room-name-wrap {
  min-width: 0;
}

.room-name {
  font-size: 16px;
  font-weight: 600;
  letter-spacing: -0.2px;
  color: var(--ink-900);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.room-meta {
  margin-top: 2px;
  font-size: 12px;
  color: var(--ink-500);
}

.room-time {
  display: flex;
  align-items: center;
  gap: 5px;
  margin-top: 8px;
  font-size: 12px;
  color: var(--ink-500);
}

.dot-sep {
  color: var(--ink-300);
}

.seat-bar {
  display: flex;
  gap: 2px;
  height: 6px;
  margin: 11px 0 8px;
  overflow: hidden;
  border-radius: 3px;
  background: #eef2f7;
}

.bar-seg {
  display: block;
  min-width: 0;
  transition: flex 0.2s ease;
}

.bar-empty {
  flex: 1;
  background: #eef2f7;
}

.room-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12.5px;
  color: var(--ink-500);
}

.free-text b {
  color: var(--seat-free);
  font-size: 14px;
  font-weight: 600;
}

.go-text {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  color: var(--brand-600);
  font-weight: 500;
}
</style>
