<template>
  <div class="m-page">
    <header class="m-head">
      <div class="m-head-title">我的预约</div>
      <div class="m-head-sub">共 {{ total }} 条记录</div>
    </header>

    <div class="m-segment">
      <button
        v-for="item in tabs"
        :key="item.value"
        type="button"
        class="m-segment-item"
        :class="{ 'is-active': status === item.value }"
        @click="setTab(item.value)"
      >
        {{ item.label }}
      </button>
    </div>

    <div class="list">
      <article v-for="item in list" :key="item.id" class="booking-card">
        <div class="card-top">
          <div class="room-line">
            <span class="room-name">{{ item.roomName }}</span>
            <span class="seat-no">{{ item.seatNo }}</span>
          </div>
          <span class="tag" :style="statusStyle(item.status)">{{ item.statusText || statusText(item.status) }}</span>
        </div>

        <div class="card-meta">
          <el-icon :size="13"><Clock /></el-icon>
          <span class="mono">{{ timeRange(item.startTime, item.endTime) }}</span>
        </div>

        <div v-if="item.status === 'PENDING_CHECKIN'" class="hint hint-warn">
          {{
            item.canCheckIn
              ? `签到窗口已开启，${untilText(item.checkInDeadline)}`
              : `签到将于 ${clockTime(item.checkInWindowStart)} 开启`
          }}
        </div>
        <div v-else-if="item.status === 'CHECKED_IN'" class="hint hint-ok">
          {{ item.checkInTime ? `已于 ${clockTime(item.checkInTime)} 签到` : '正在使用中' }}
          <template v-if="item.earlyCheckOut"> · 提前签退将计入信用记录</template>
        </div>
        <div v-else-if="item.status === 'NO_SHOW'" class="hint hint-bad">
          超时未签到，已记违约{{ item.penaltyPoints ? `，扣 ${item.penaltyPoints} 分` : '' }}
        </div>
        <div v-else-if="item.status === 'CANCELLED'" class="hint">
          {{ item.cancelReason ? `取消原因：${item.cancelReason}` : '已取消' }}
        </div>

        <div class="card-foot">
          <span class="booking-no mono">{{ item.bookingNo }}</span>
          <div class="actions">
            <button v-if="item.canCancel" type="button" class="m-btn is-ghost is-sm" @click="askCancel(item)">
              取消
            </button>
            <button
              v-if="item.status === 'PENDING_CHECKIN' || item.status === 'CHECKED_IN'"
              type="button"
              class="m-btn is-sm"
              @click="goCheckIn(item)"
            >
              {{ item.status === 'CHECKED_IN' ? '去签退' : '去签到' }}
            </button>
          </div>
        </div>
      </article>
    </div>

    <div v-if="!loading && !list.length" class="m-empty">
      <div class="m-empty-title">这里还没有预约</div>
      <div>去挑一间自习室，选个靠窗的位置</div>
      <button class="m-btn is-sm empty-btn" type="button" @click="$router.push('/m/home')">去自习室</button>
    </div>

    <div v-if="loading" class="m-empty">加载中…</div>

    <MSheet v-model="cancelSheet" title="取消这条预约？">
      <div v-if="cancelTarget" class="cancel-body">
        <div class="cancel-room">{{ cancelTarget.roomName }} · {{ cancelTarget.seatNo }}</div>
        <div class="cancel-time mono">{{ timeRange(cancelTarget.startTime, cancelTarget.endTime) }}</div>
        <div v-if="cancelTarget.cancelPenalty" class="hint hint-bad">
          距开始不足 {{ BOOKING_RULE.cancelFreeMinutes }} 分钟，取消将扣
          {{ cancelTarget.penaltyPoints || 5 }} 分信用
        </div>
        <div v-else class="hint">当前取消不扣信用分</div>
        <input v-model.trim="cancelReason" class="m-input reason-input" placeholder="取消原因（选填）" maxlength="50" />
      </div>
      <template #footer>
        <div class="sheet-actions">
          <button class="m-btn is-ghost" type="button" @click="cancelSheet = false">再想想</button>
          <button class="m-btn" type="button" :disabled="cancelling" @click="confirmCancel">
            {{ cancelling ? '取消中…' : '确认取消' }}
          </button>
        </div>
      </template>
    </MSheet>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { Clock } from '@element-plus/icons-vue'
import MSheet from '@/components/m/MSheet.vue'
import { bookingApi } from '@/api'
import { BOOKING_RULE, BOOKING_STATUS, BOOKING_STATUS_TABS } from '@/utils/constants'
import { clockTime, timeRange, untilText } from '@/utils/format'

const router = useRouter()

const tabs = BOOKING_STATUS_TABS.filter((item) => item.value !== 'NO_SHOW')
const status = ref('')
const list = ref([])
const total = ref(0)
const loading = ref(false)

const cancelSheet = ref(false)
const cancelTarget = ref(null)
const cancelReason = ref('')
const cancelling = ref(false)

onMounted(() => load())

async function load() {
  loading.value = true
  try {
    const res = await bookingApi.list({ page: 1, size: 30, status: status.value || undefined })
    list.value = res.data.list || []
    total.value = res.data.total || 0
  } catch (e) {
    list.value = []
  } finally {
    loading.value = false
  }
}

function setTab(value) {
  if (status.value === value) return
  status.value = value
  load()
}

function goCheckIn(item) {
  router.push(`/m/bookings/${item.id}/checkin`)
}

function askCancel(item) {
  cancelTarget.value = item
  cancelReason.value = ''
  cancelSheet.value = true
}

async function confirmCancel() {
  if (!cancelTarget.value) return
  cancelling.value = true
  try {
    const res = await bookingApi.cancel(cancelTarget.value.id, cancelReason.value || undefined)
    ElMessage.success(res.message || '已取消')
    cancelSheet.value = false
    await load()
  } catch (e) {
    // 拦截器已提示
  } finally {
    cancelling.value = false
  }
}

function statusText(code) {
  return BOOKING_STATUS[code]?.text || code
}

function statusStyle(code) {
  const meta = BOOKING_STATUS[code]
  return meta ? `background:${meta.bg};color:${meta.color}` : ''
}
</script>

<style scoped>
.list {
  margin-top: 12px;
}

.booking-card {
  padding: 14px 15px 12px;
  border: 1px solid var(--line);
  border-radius: 16px;
  background: #fff;
}

.booking-card + .booking-card {
  margin-top: 10px;
}

.card-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.room-line {
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
}

.room-name {
  font-size: 15.5px;
  font-weight: 600;
  color: var(--ink-900);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.seat-no {
  flex: 0 0 auto;
  font-size: 12.5px;
  color: var(--ink-400);
}

.card-meta {
  display: flex;
  align-items: center;
  gap: 5px;
  margin-top: 7px;
  font-size: 12.5px;
  color: var(--ink-500);
}

.hint {
  margin-top: 10px;
  padding: 8px 10px;
  border-radius: 9px;
  background: #f6f9fc;
  color: var(--ink-500);
  font-size: 12px;
  line-height: 1.5;
}

.hint-warn {
  background: var(--seat-booked-bg);
  color: #8f5c10;
}

.hint-ok {
  background: var(--seat-free-bg);
  color: #157a58;
}

.hint-bad {
  background: var(--seat-inuse-bg);
  color: #8d2424;
}

.card-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-top: 12px;
}

.booking-no {
  font-size: 11.5px;
  color: var(--ink-300);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.actions {
  display: flex;
  gap: 8px;
  flex: 0 0 auto;
}

.empty-btn {
  margin-top: 14px;
}

/* ---------- 取消抽屉 ---------- */
.cancel-body {
  text-align: center;
}

.cancel-room {
  font-size: 15px;
  font-weight: 600;
  color: var(--ink-900);
}

.cancel-time {
  margin-top: 4px;
  font-size: 12.5px;
  color: var(--ink-500);
}

.reason-input {
  margin-top: 12px;
}

.sheet-actions {
  display: flex;
  gap: 10px;
}

.sheet-actions .m-btn {
  flex: 1;
}
</style>
