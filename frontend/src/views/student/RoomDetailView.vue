<template>
  <div class="page" v-loading="pageLoading">
    <div class="back-row">
      <router-link to="/home" class="back">
        <el-icon :size="13"><ArrowLeft /></el-icon>返回自习室列表
      </router-link>
    </div>

    <template v-if="room">
      <header class="room-head card">
        <div class="head-main">
          <div class="head-badge-row">
            <span class="tag tag-building">{{ room.building }}{{ room.floor ? ` · ${room.floor}F` : '' }}</span>
            <span
              class="tag"
              :style="{ color: ROOM_STATUS[room.status]?.color, background: ROOM_STATUS[room.status]?.bg }"
            >
              <i class="dot"></i>{{ ROOM_STATUS[room.status]?.text }}
            </span>
            <span class="tag tag-soft">{{ room.seatCount }} 个座位</span>
          </div>
          <h1 class="room-title">{{ room.name }}</h1>
          <p class="room-meta">
            开放时间 {{ room.openTime }} - {{ room.closeTime }}
            <span class="sep">·</span>
            {{ room.description || '保持安静，离开请签退' }}
          </p>
        </div>
        <div class="head-side">
          <div class="head-stat">
            <div class="head-stat-label">所选时段空闲</div>
            <div class="head-stat-value num">
              {{ freeIds ? freeIds.size : '—' }}<span class="head-stat-unit">/ {{ layout.seats.length }}</span>
            </div>
          </div>
        </div>
      </header>

      <el-alert
        v-if="room.status !== 'OPEN'"
        class="banner"
        type="warning"
        :closable="false"
        show-icon
        title="该自习室当前不开放预约"
        :description="room.status === 'MAINTENANCE' ? '正在维护中，请选择其他自习室' : '当前处于关闭状态，请选择其他自习室'"
      />
      <el-alert
        v-else-if="credit && credit.canBook === false"
        class="banner"
        type="error"
        :closable="false"
        show-icon
        title="你的信用分不足，暂时不能预约"
        :description="credit.message"
      />

      <div class="layout">
        <div class="main-col">
          <section class="card">
            <div class="card-head">
              <span class="section-title">选择时段</span>
              <span class="faint slot-tip">最短 {{ BOOKING_RULE.minDurationMinutes }} 分钟，30 分钟一档</span>
            </div>
            <div class="card-body">
              <div class="date-row">
                <button
                  v-for="item in dateOptions"
                  :key="item.value"
                  type="button"
                  class="date-chip"
                  :class="{ 'is-active': item.value === date }"
                  @click="date = item.value"
                >
                  <span class="date-day">{{ item.label }}</span>
                  <span class="date-num">{{ item.date }}</span>
                </button>
              </div>

              <div class="time-row">
                <el-select v-model="startTime" placeholder="开始时间" class="time-select">
                  <el-option
                    v-for="opt in startOptions"
                    :key="opt.value"
                    :label="opt.label"
                    :value="opt.value"
                  />
                </el-select>
                <span class="time-dash">至</span>
                <el-select v-model="endTime" placeholder="结束时间" class="time-select">
                  <el-option
                    v-for="opt in endOptions"
                    :key="opt.value"
                    :label="opt.label"
                    :value="opt.value"
                    :disabled="opt.minutes <= startMinutes"
                  />
                </el-select>
                <span v-if="durationMinutes > 0" class="duration-tag">
                  共 {{ durationText(durationMinutes) }}
                </span>
              </div>

              <p v-if="slotError" class="slot-error">
                <el-icon :size="13"><WarningFilled /></el-icon>{{ slotError }}
              </p>
            </div>
          </section>

          <section class="card seat-card" v-loading="freeLoading">
            <div class="card-head">
              <span class="section-title">座位图</span>
              <span class="faint">
                {{ date }} {{ shortTime(startTime) }} - {{ shortTime(endTime) }}
                <el-button text size="small" :icon="Refresh" @click="loadFreeSeats">刷新</el-button>
              </span>
            </div>
            <div class="card-body">
              <SeatGrid
                v-if="layout.seats.length"
                :seats="displaySeats"
                :row-count="layout.rowCount"
                :col-count="layout.colCount"
                :selected-id="selected?.id"
                :recommended-ids="recommendations.map(item => item.id)"
                :interactive="room.status === 'OPEN' && canBook"
                @select="onSelectSeat"
              />
              <div v-if="recommendations.length" class="recommend-list">
                <div v-for="(item, index) in recommendations" :key="item.id" class="recommend-row" @click="selectRecommendation(item)">
                  <b>#{{ index + 1 }} {{ item.seatNo }}</b><span>{{ item.score }}分 · {{ item.reasons.join('、') }}</span>
                </div>
              </div>
              <EmptyState
                v-else
                title="该自习室还没有座位"
                sub="管理员生成座位后就能在这里选座"
              />
            </div>
          </section>
        </div>

        <aside class="side-col">
          <section class="card confirm-card">
            <div class="card-head">
              <span class="section-title">预约信息</span>
            </div>
            <div class="card-body">
              <div class="confirm-seat">
                <div class="seat-preview" :class="selected ? 'is-on' : ''">
                  {{ selected ? selected.seatNo : '—' }}
                </div>
                <div>
                  <div class="confirm-title">
                    {{ selected ? `${SEAT_TYPE[selected.seatType]?.text}座位 ${selected.seatNo}` : '还没有选择座位' }}
                  </div>
                  <div class="confirm-sub">
                    {{ selected ? '点击左侧其他空闲座位可更换' : '在座位图中点击绿色空闲座位' }}
                  </div>
                </div>
              </div>

              <dl class="confirm-list">
                <div><dt>自习室</dt><dd>{{ room.name }}</dd></div>
                <div><dt>日期</dt><dd>{{ date }} {{ weekday(date) }}</dd></div>
                <div><dt>时段</dt><dd>{{ shortTime(startTime) }} - {{ shortTime(endTime) }}</dd></div>
                <div><dt>时长</dt><dd>{{ durationText(durationMinutes) }}</dd></div>
              </dl>

              <el-button
                type="primary"
                size="large"
                class="confirm-btn"
                :loading="submitting"
                :disabled="!canSubmit"
                @click="submit"
              >
                {{ submitText }}
              </el-button>
              <p class="confirm-note">
                预约成功后需在开始前 {{ BOOKING_RULE.checkInEarlyMinutes }} 分钟至开始后
                {{ BOOKING_RULE.checkInLateMinutes }} 分钟内签到，超时未签到将扣信用分。
              </p>
            </div>
          </section>

          <section class="card rule-card">
            <div class="card-body">
              <div class="rule-head">
                <span class="section-title">预约规则</span>
                <router-link to="/credit" class="rule-link">信用分 {{ store.creditScore }}</router-link>
              </div>
              <ul class="rule-list">
                <li><span>每日预约上限</span><b>{{ BOOKING_RULE.dailyLimit }} 次</b></li>
                <li><span>单次最短时长</span><b>{{ BOOKING_RULE.minDurationMinutes }} 分钟</b></li>
                <li><span>提前取消免扣分</span><b>开始前 {{ BOOKING_RULE.cancelFreeMinutes }} 分钟</b></li>
                <li><span>禁止预约分数线</span><b>{{ BOOKING_RULE.creditLimit }} 分</b></li>
              </ul>
            </div>
          </section>
        </aside>
      </div>
    </template>

    <el-dialog v-model="successVisible" width="420px" :show-close="false" align-center>
      <div class="success">
        <div class="success-icon">
          <el-icon :size="26"><Select /></el-icon>
        </div>
        <h3 class="success-title">预约成功</h3>
        <p class="success-sub">
          {{ successInfo.roomName }} · {{ successInfo.seatNo }} 座位<br />
          {{ successInfo.timeText }}
        </p>
        <div class="success-code">
          签到码 <span class="mono">{{ successInfo.checkInCode || '—' }}</span>
        </div>
        <p class="success-note">签到码只在你本人的预约里可见，签到后立即失效</p>
        <div class="success-actions">
          <el-button @click="successVisible = false">继续选座</el-button>
          <el-button type="primary" @click="goBookings">查看我的预约</el-button>
        </div>
      </div>
    </el-dialog>
  </div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { ArrowLeft, Refresh, Select, WarningFilled } from '@element-plus/icons-vue'
import dayjs from 'dayjs'
import SeatGrid from '@/components/SeatGrid.vue'
import EmptyState from '@/components/EmptyState.vue'
import { bookingApi, roomApi, violationApi } from '@/api'
import { useUserStore } from '@/stores/user'
import { BOOKING_DAYS, BOOKING_RULE, ROOM_STATUS, SEAT_TYPE, SLOT_MINUTES } from '@/utils/constants'
import { dayLabel, durationText, nextDays, timeRange, weekday } from '@/utils/format'

const route = useRoute()
const router = useRouter()
const store = useUserStore()

const roomId = computed(() => Number(route.params.id))

const room = ref(null)
const layout = ref({ rowCount: 0, colCount: 0, seats: [] })
const credit = ref(null)
const pageLoading = ref(false)
const freeLoading = ref(false)

const date = ref(dayjs().format('YYYY-MM-DD'))
const startTime = ref('')
const endTime = ref('')
const freeIds = ref(null)
const recommendations = ref([])
const slotError = ref('')
const selected = ref(null)
const submitting = ref(false)
const successVisible = ref(false)
const successInfo = ref({})

const dateOptions = computed(() =>
  nextDays(BOOKING_DAYS).map((value) => ({
    value,
    label: dayLabel(value),
    date: dayjs(value).format('MM/DD')
  }))
)

/** 时间下拉：按 30 分钟一档，从开放时间铺到关闭时间 */
const timeOptions = computed(() => {
  if (!room.value) return []
  const open = toMinutes(room.value.openTime)
  const close = toMinutes(room.value.closeTime)
  const list = []
  for (let m = open; m <= close; m += SLOT_MINUTES) {
    list.push({ value: toValue(m), label: toLabel(m), minutes: m })
  }
  return list
})

const startOptions = computed(() => timeOptions.value.filter((o) => o.minutes < toMinutes(room.value?.closeTime)))
const endOptions = computed(() => timeOptions.value)

const startMinutes = computed(() => toMinutes(startTime.value))
const endMinutes = computed(() => toMinutes(endTime.value))
const durationMinutes = computed(() => Math.max(0, endMinutes.value - startMinutes.value))

const canBook = computed(() => credit.value?.canBook !== false)

const displaySeats = computed(() =>
  (layout.value.seats || []).map((seat) => {
    if (seat.status === 'DISABLED') return seat
    if (!freeIds.value) return seat
    return { ...seat, status: freeIds.value.has(seat.id) ? 'FREE' : 'BOOKED' }
  })
)

const canSubmit = computed(
  () =>
    Boolean(selected.value) &&
    !slotError.value &&
    durationMinutes.value >= BOOKING_RULE.minDurationMinutes &&
    canBook.value &&
    room.value?.status === 'OPEN' &&
    !submitting.value
)

const submitText = computed(() => {
  if (room.value?.status !== 'OPEN') return '当前不可预约'
  if (!canBook.value) return '信用分不足'
  if (!selected.value) return '请选择座位'
  if (durationMinutes.value < BOOKING_RULE.minDurationMinutes) return `时长不足 ${BOOKING_RULE.minDurationMinutes} 分钟`
  return '确认预约'
})

onMounted(async () => {
  await loadRoom()
})

async function loadRoom() {
  pageLoading.value = true
  try {
    const [roomRes, seatRes, creditRes] = await Promise.all([
      roomApi.detail(roomId.value),
      roomApi.seats(roomId.value),
      violationApi.myCredit().catch(() => null)
    ])
    room.value = roomRes.data
    layout.value = seatRes.data
    credit.value = creditRes?.data || null
    applyDefaultSlot()
  } catch (e) {
    // 拦截器已提示，返回列表避免停在空白页
    router.replace('/home')
  } finally {
    pageLoading.value = false
  }
}

/**
 * 默认时段：今天的下一个整半点开始，默认约 2 小时。
 * 如果今天已经过了可预约时间，直接跳到明天，省得学生点进来就看到"时间不在开放范围内"。
 */
function applyDefaultSlot() {
  if (!room.value) return
  const open = toMinutes(room.value.openTime)
  const close = toMinutes(room.value.closeTime)
  const now = dayjs()
  const nowMinutes = now.hour() * 60 + now.minute()

  if (nowMinutes >= close - BOOKING_RULE.minDurationMinutes) {
    date.value = dayjs().add(1, 'day').format('YYYY-MM-DD')
    startTime.value = toValue(open)
    endTime.value = toValue(Math.min(open + 120, close))
    return
  }

  const rounded = Math.ceil(nowMinutes / SLOT_MINUTES) * SLOT_MINUTES
  const start = Math.max(open, rounded)
  startTime.value = toValue(start)
  endTime.value = toValue(Math.min(start + 120, close))
}

async function loadFreeSeats() {
  if (!room.value) return
  if (!startTime.value || !endTime.value || endMinutes.value <= startMinutes.value) {
    freeIds.value = null
    slotError.value = '请选择正确的开始和结束时间'
    return
  }
  if (endMinutes.value - startMinutes.value < BOOKING_RULE.minDurationMinutes) {
    freeIds.value = null
    slotError.value = `单次预约不能少于 ${BOOKING_RULE.minDurationMinutes} 分钟`
    return
  }

  freeLoading.value = true
  try {
    const res = await roomApi.freeSeats(roomId.value, {
      date: date.value,
      startTime: startTime.value,
      endTime: endTime.value
    })
    freeIds.value = new Set((res.data || []).map((seat) => seat.id))
    const recommended = await roomApi.recommendedSeats(roomId.value, { date: date.value, startTime: startTime.value, endTime: endTime.value, limit: 5 })
    recommendations.value = recommended.data || []
    slotError.value = ''
  } catch (e) {
    freeIds.value = null
    slotError.value = e.message || '该时段查询失败'
  } finally {
    freeLoading.value = false
  }
}

function selectRecommendation(item) {
  const seat = displaySeats.value.find((value) => value.id === item.id)
  if (seat?.status === 'FREE') onSelectSeat(seat)
}

watch([date, startTime, endTime], () => {
  selected.value = null
  loadFreeSeats()
})

// 改了开始时间后，如果结束时间已经不在后面，自动顺延两小时，避免"结束早于开始"的死状态
watch(startTime, (value) => {
  if (!value || !room.value) return
  const start = toMinutes(value)
  if (toMinutes(endTime.value) <= start) {
    endTime.value = toValue(Math.min(start + 120, toMinutes(room.value.closeTime)))
  }
})

function onSelectSeat(seat) {
  selected.value = seat.status === 'FREE' ? seat : null
}

async function submit() {
  if (!canSubmit.value) return
  submitting.value = true
  try {
    const res = await bookingApi.create({
      seatId: selected.value.id,
      startTime: `${date.value} ${startTime.value}`,
      endTime: `${date.value} ${endTime.value}`
    })
    ElMessage.success(res.message || '预约成功')
    successInfo.value = {
      roomName: res.data.roomName,
      seatNo: res.data.seatNo,
      timeText: timeRange(res.data.startTime, res.data.endTime),
      checkInCode: res.data.checkInCode
    }
    successVisible.value = true
    selected.value = null
    await loadFreeSeats()
  } catch (e) {
    // 冲突、超次数等提示已由拦截器弹出，顺便刷新一次空位，让学生看到最新状态
    await loadFreeSeats()
  } finally {
    submitting.value = false
  }
}

function goBookings() {
  successVisible.value = false
  router.push('/bookings')
}

/* ---------- 时间字符串工具 ---------- */
function toMinutes(value) {
  if (!value) return 0
  const [h, m] = value.split(':').map(Number)
  return h * 60 + (m || 0)
}

function toValue(minutes) {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`
}

function toLabel(minutes) {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

function shortTime(value) {
  return value ? value.slice(0, 5) : '—'
}
</script>

<style scoped>
.recommend-list { display:flex; flex-wrap:wrap; gap:8px; margin-top:14px; }
.recommend-row { display:flex; flex-direction:column; gap:3px; padding:8px 10px; border:1px solid #f3d7a4; border-radius:8px; background:#fffbeb; cursor:pointer; font-size:12px; }
.recommend-row span { color:var(--ink-500); }
.back-row {
  margin-bottom: 14px;
}

.back {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 13px;
  color: var(--ink-500);
}

.back:hover {
  color: var(--brand-600);
}

/* ---------- 自习室头部 ---------- */
.room-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  padding: 20px 24px;
  margin-bottom: 16px;
}

.head-badge-row {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.tag-building {
  background: var(--brand-50);
  color: var(--brand-600);
}

.tag-soft {
  background: #f1f5f9;
  color: var(--ink-500);
}

.room-title {
  margin-top: 10px;
  font-size: 22px;
  font-weight: 600;
  letter-spacing: -0.3px;
}

.room-meta {
  margin-top: 6px;
  font-size: 13px;
  color: var(--ink-500);
}

.sep {
  margin: 0 8px;
  color: var(--ink-300);
}

.head-side {
  flex: 0 0 auto;
  text-align: right;
  padding-left: 24px;
  border-left: 1px dashed var(--line);
}

.head-stat-label {
  font-size: 12px;
  color: var(--ink-400);
}

.head-stat-value {
  margin-top: 4px;
  font-size: 26px;
  font-weight: 600;
  color: var(--seat-free);
  line-height: 1.15;
}

.head-stat-unit {
  font-size: 13px;
  font-weight: 400;
  color: var(--ink-400);
}

.banner {
  margin-bottom: 16px;
  border-radius: var(--radius-md);
}

/* ---------- 两栏 ---------- */
.layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 320px;
  gap: 16px;
  align-items: start;
}

.main-col {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.side-col {
  display: flex;
  flex-direction: column;
  gap: 16px;
  position: sticky;
  top: calc(var(--topbar-h) + 16px);
}

/* ---------- 时段 ---------- */
.slot-tip {
  font-size: 12px;
}

.date-row {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding-bottom: 4px;
}

.date-chip {
  flex: 1 0 auto;
  min-width: 66px;
  padding: 9px 4px;
  border-radius: var(--radius-md);
  border: 1px solid var(--line);
  background: #fff;
  cursor: pointer;
  font-family: inherit;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1px;
  transition: all 0.15s ease;
}

.date-chip:hover {
  border-color: var(--brand-100);
  background: #fbfdff;
}

.date-day {
  font-size: 12px;
  color: var(--ink-500);
}

.date-num {
  font-size: 13px;
  font-weight: 500;
  color: var(--ink-900);
  font-variant-numeric: tabular-nums;
}

.date-chip.is-active {
  background: var(--brand-600);
  border-color: var(--brand-600);
}

.date-chip.is-active .date-day,
.date-chip.is-active .date-num {
  color: #fff;
}

.time-row {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 14px;
}

.time-select {
  width: 132px;
}

.time-dash {
  font-size: 13px;
  color: var(--ink-400);
}

.duration-tag {
  padding: 3px 9px;
  border-radius: 6px;
  background: var(--brand-50);
  color: var(--brand-600);
  font-size: 12px;
}

.slot-error {
  display: flex;
  align-items: center;
  gap: 5px;
  margin-top: 10px;
  font-size: 12.5px;
  color: var(--seat-inuse);
}

.seat-card .card-body {
  padding-bottom: 22px;
}

/* ---------- 右侧确认卡 ---------- */
.confirm-seat {
  display: flex;
  align-items: center;
  gap: 12px;
  padding-bottom: 16px;
  border-bottom: 1px dashed var(--line);
}

.seat-preview {
  width: 52px;
  height: 52px;
  border-radius: 13px;
  background: #f4f7fb;
  border: 1px dashed var(--line);
  color: var(--ink-300);
  font-size: 15px;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
}

.seat-preview.is-on {
  background: var(--brand-600);
  border: 1px solid var(--brand-600);
  color: #fff;
}

.confirm-title {
  font-size: 13.5px;
  font-weight: 500;
}

.confirm-sub {
  margin-top: 2px;
  font-size: 12px;
  color: var(--ink-400);
}

.confirm-list {
  margin: 14px 0 0;
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.confirm-list > div {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}

.confirm-list dt {
  font-size: 12.5px;
  color: var(--ink-400);
}

.confirm-list dd {
  margin: 0;
  font-size: 13px;
  font-weight: 500;
  color: var(--ink-900);
  text-align: right;
}

.confirm-btn {
  width: 100%;
  margin-top: 18px;
  height: 44px;
  border-radius: 10px;
}

.confirm-note {
  margin-top: 10px;
  font-size: 11.5px;
  line-height: 1.65;
  color: var(--ink-400);
}

/* ---------- 规则卡 ---------- */
.rule-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.rule-link {
  font-size: 12px;
  color: var(--brand-600);
}

.rule-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.rule-list li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12.5px;
  color: var(--ink-500);
}

.rule-list b {
  font-weight: 500;
  color: var(--ink-700);
}

/* ---------- 成功弹窗 ---------- */
.success {
  text-align: center;
  padding: 6px 4px 4px;
}

.success-icon {
  width: 56px;
  height: 56px;
  margin: 0 auto;
  border-radius: 50%;
  background: var(--seat-free-bg);
  color: var(--seat-free);
  display: flex;
  align-items: center;
  justify-content: center;
}

.success-title {
  margin-top: 14px;
  font-size: 17px;
  font-weight: 600;
}

.success-sub {
  margin-top: 6px;
  font-size: 13px;
  color: var(--ink-500);
  line-height: 1.7;
}

.success-code {
  margin-top: 16px;
  padding: 10px;
  border-radius: var(--radius-md);
  background: #f7fafd;
  font-size: 13px;
  color: var(--ink-500);
}

.success-code span {
  margin-left: 6px;
  font-size: 20px;
  font-weight: 600;
  letter-spacing: 4px;
  color: var(--brand-600);
}

.success-note {
  margin-top: 8px;
  font-size: 11.5px;
  color: var(--ink-400);
}

.success-actions {
  display: flex;
  gap: 10px;
  margin-top: 20px;
}

.success-actions .el-button {
  flex: 1;
  margin: 0;
}

@media (max-width: 1080px) {
  .layout {
    grid-template-columns: minmax(0, 1fr);
  }

  .side-col {
    position: static;
  }
}

@media (max-width: 720px) {
  .room-head {
    flex-direction: column;
    align-items: flex-start;
  }

  .head-side {
    border-left: none;
    padding-left: 0;
    text-align: left;
  }
}
</style>
