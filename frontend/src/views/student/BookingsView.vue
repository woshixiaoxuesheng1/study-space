<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h1 class="page-title">我的预约</h1>
        <p class="page-sub">共 {{ total }} 条记录，待签到的预约请在签到窗口内完成签到</p>
      </div>
      <el-button type="primary" :icon="Plus" @click="$router.push('/home')">去预约座位</el-button>
    </div>

    <div class="tabs">
      <button
        v-for="tab in BOOKING_STATUS_TABS"
        :key="tab.value"
        type="button"
        class="tab"
        :class="{ 'is-active': status === tab.value }"
        @click="changeStatus(tab.value)"
      >
        {{ tab.label }}
      </button>
    </div>

    <div v-loading="loading" class="list">
      <div v-for="item in list" :key="item.id" class="booking-card">
        <div class="seat-block" :class="`s-${item.status}`">
          <div class="seat-no">{{ item.seatNo }}</div>
          <div class="seat-type">{{ SEAT_TYPE[item.seatType]?.text || '普通' }}</div>
        </div>

        <div class="info">
          <div class="info-top">
            <span class="room">{{ item.roomName }}</span>
            <span class="building">{{ item.building }}</span>
            <span class="tag" :style="tagStyle(BOOKING_STATUS, item.status)">
              {{ item.statusText }}
            </span>
            <span v-if="item.lateCheckIn" class="tag tag-warn">迟到 {{ item.lateMinutes }} 分钟签到</span>
            <span v-if="item.earlyCheckOut" class="tag tag-soft">提前签退</span>
          </div>

          <div class="info-mid">
            <span class="time">
              <el-icon :size="13"><Clock /></el-icon>
              {{ timeRange(item.startTime, item.endTime) }}
            </span>
            <span v-if="item.usedMinutes" class="used">
              已使用 {{ durationText(item.usedMinutes) }}
            </span>
            <span class="booking-no mono">NO. {{ item.bookingNo }}</span>
          </div>

          <div v-if="item.status === 'PENDING_CHECKIN'" class="info-hint">
            <template v-if="item.canCheckIn">
              <span class="hint-dot"></span>签到窗口已开放，请在
              {{ clockTime(item.checkInDeadline) }} 前完成签到（签到码 {{ item.checkInCode }}）
            </template>
            <template v-else>
              <span class="hint-dot is-idle"></span>签到窗口
              {{ clockTime(item.checkInWindowStart) }} - {{ clockTime(item.checkInDeadline) }}，
              超时未签到将记违约并扣分
            </template>
          </div>
          <div v-else-if="item.status === 'CHECKED_IN'" class="info-hint">
            <span class="hint-dot"></span>已签到，离开时记得签退，座位会立即释放给其他同学
          </div>
          <div v-else-if="item.status === 'CANCELLED' && item.cancelReason" class="info-hint is-muted">
            取消原因：{{ item.cancelReason }}
          </div>
        </div>

        <div class="actions">
          <el-button
            v-if="item.canCheckIn"
            type="primary"
            @click="$router.push(`/bookings/${item.id}/checkin`)"
          >
            去签到
          </el-button>
          <el-button v-if="item.canCheckOut" @click="onCheckOut(item)">签退</el-button>
          <el-button v-if="item.canCancel" text type="danger" @click="onCancel(item)">取消预约</el-button>
          <span v-if="!item.canCheckIn && !item.canCheckOut && !item.canCancel" class="action-none">
            {{ noneText(item) }}
          </span>
        </div>
      </div>

      <div v-if="!loading && !list.length" class="card">
        <EmptyState
          title="这里还没有预约记录"
          :sub="status ? '当前筛选条件下没有记录，换个状态看看' : '去挑一个喜欢的座位吧'"
        >
          <el-button type="primary" @click="$router.push('/home')">去自习室</el-button>
        </EmptyState>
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
import { ElMessage, ElMessageBox } from 'element-plus'
import { Clock, Plus } from '@element-plus/icons-vue'
import EmptyState from '@/components/EmptyState.vue'
import { bookingApi, checkInApi } from '@/api'
import { BOOKING_RULE, BOOKING_STATUS, BOOKING_STATUS_TABS, SEAT_TYPE } from '@/utils/constants'
import { clockTime, durationText, timeRange } from '@/utils/format'

const list = ref([])
const total = ref(0)
const page = ref(1)
const size = 8
const status = ref('')
const loading = ref(false)

onMounted(load)

async function load() {
  loading.value = true
  try {
    const res = await bookingApi.list({
      page: page.value,
      size,
      status: status.value || undefined
    })
    list.value = res.data.list || []
    total.value = res.data.total || 0
  } catch (e) {
    list.value = []
  } finally {
    loading.value = false
  }
}

function changeStatus(value) {
  status.value = value
  page.value = 1
  load()
}

function tagStyle(map, key) {
  const conf = map[key]
  return { color: conf?.color || '#5f6b7a', background: conf?.bg || '#f1f5f9' }
}

function noneText(item) {
  if (item.status === 'COMPLETED') return item.usedMinutes ? `使用 ${durationText(item.usedMinutes)}` : '已完成'
  if (item.status === 'NO_SHOW') return '超时未签到'
  if (item.status === 'CANCELLED') return '已取消'
  return '—'
}

async function onCancel(item) {
  const warning = item.cancelPenalty
    ? `当前距离开始不足 ${BOOKING_RULE.cancelFreeMinutes} 分钟，取消将扣除信用分，确定继续吗？`
    : '取消后座位会立即释放给其他同学，确定取消吗？'
  try {
    await ElMessageBox.confirm(warning, `取消预约 · ${item.seatNo}`, {
      confirmButtonText: '确定取消',
      cancelButtonText: '再想想',
      type: 'warning'
    })
  } catch (e) {
    return
  }
  try {
    const res = await bookingApi.cancel(item.id, '学生自行取消')
    ElMessage.success(res.message || '已取消')
    load()
  } catch (e) {
    // 拦截器已提示
  }
}

async function onCheckOut(item) {
  try {
    await ElMessageBox.confirm(
      '签退后本次预约结束，座位立即释放，确定签退吗？',
      `签退 · ${item.seatNo}`,
      { confirmButtonText: '确定签退', cancelButtonText: '还没走', type: 'info' }
    )
  } catch (e) {
    return
  }
  try {
    const res = await checkInApi.checkOut(item.id)
    ElMessage.success(res.message || '签退成功')
    load()
  } catch (e) {
    // 拦截器已提示
  }
}
</script>

<style scoped>
.tabs {
  display: flex;
  gap: 8px;
  margin-bottom: 16px;
  flex-wrap: wrap;
}

.tab {
  height: 34px;
  padding: 0 15px;
  border-radius: 999px;
  border: 1px solid var(--line);
  background: #fff;
  font-family: inherit;
  font-size: 13px;
  color: var(--ink-700);
  cursor: pointer;
  transition: all 0.15s ease;
}

.tab:hover {
  color: var(--brand-600);
  border-color: var(--brand-100);
}

.tab.is-active {
  background: var(--brand-600);
  border-color: var(--brand-600);
  color: #fff;
}

.list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-height: 200px;
}

.booking-card {
  display: flex;
  align-items: center;
  gap: 18px;
  padding: 16px 20px;
  background: #fff;
  border: 1px solid var(--line);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-1);
  transition: box-shadow 0.16s ease;
}

.booking-card:hover {
  box-shadow: 0 10px 26px rgba(16, 32, 46, 0.07);
}

.seat-block {
  width: 62px;
  height: 62px;
  border-radius: 14px;
  flex: 0 0 auto;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  background: #f4f7fb;
  color: var(--ink-700);
}

.seat-block .seat-no {
  font-size: 16px;
  font-weight: 600;
  letter-spacing: 0.2px;
}

.seat-block .seat-type {
  font-size: 10.5px;
  opacity: 0.7;
}

.seat-block.s-PENDING_CHECKIN {
  background: var(--seat-booked-bg);
  color: #854f0b;
}

.seat-block.s-CHECKED_IN {
  background: var(--seat-free-bg);
  color: #0f6e56;
}

.seat-block.s-COMPLETED {
  background: var(--brand-50);
  color: var(--brand-600);
}

.seat-block.s-NO_SHOW {
  background: var(--seat-inuse-bg);
  color: var(--seat-inuse);
}

.seat-block.s-CANCELLED {
  background: #f3f5f8;
  color: var(--ink-400);
}

.info {
  flex: 1;
  min-width: 0;
}

.info-top {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.room {
  font-size: 15px;
  font-weight: 600;
}

.building {
  font-size: 11.5px;
  color: var(--ink-400);
  background: #f1f5f9;
  padding: 1px 6px;
  border-radius: 5px;
}

.tag-warn {
  background: var(--seat-booked-bg);
  color: var(--seat-booked);
}

.tag-soft {
  background: #f1f5f9;
  color: var(--ink-500);
}

.info-mid {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-top: 6px;
  font-size: 12.5px;
  color: var(--ink-500);
  flex-wrap: wrap;
}

.time {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.used {
  color: var(--seat-free);
}

.booking-no {
  color: var(--ink-300);
  font-size: 11.5px;
}

.info-hint {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 8px;
  font-size: 12px;
  color: var(--seat-booked);
}

.info-hint.is-muted {
  color: var(--ink-400);
}

.hint-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
  flex: 0 0 auto;
}

.hint-dot.is-idle {
  background: var(--ink-300);
}

.actions {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 8px;
}

.actions .el-button + .el-button {
  margin-left: 0;
}

.action-none {
  font-size: 12px;
  color: var(--ink-300);
}

@media (max-width: 860px) {
  .booking-card {
    flex-wrap: wrap;
  }

  .actions {
    width: 100%;
    justify-content: flex-end;
  }
}
</style>
