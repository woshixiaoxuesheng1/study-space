<template>
  <div class="m-page has-actionbar">
    <MNavBar title="签到" to="/m/bookings" />

    <div v-if="!info" class="m-empty">加载中…</div>

    <template v-else>
      <div class="m-card head-card">
        <div class="head-top">
          <div>
            <div class="room-name">{{ info.roomName }}</div>
            <div class="room-meta">{{ info.building }} · {{ info.seatNo }}</div>
          </div>
          <span class="tag" :style="statusStyle(info.status)">{{ info.statusText }}</span>
        </div>
        <div class="time-row mono">{{ timeRange(info.startTime, info.endTime) }}</div>
        <div class="no-row mono">预约号 {{ info.bookingNo }}</div>
      </div>

      <!-- 待签到 -->
      <template v-if="info.status === 'PENDING_CHECKIN'">
        <div class="m-card">
          <div class="countdown">
            <div class="cd-label">{{ cdLabel }}</div>
            <div class="cd-value mono" :class="{ 'is-warn': cdWarn }">{{ cdText }}</div>
            <div class="cd-tip">
              签到窗口 {{ clockTime(info.windowStart) }} – {{ clockTime(info.windowEnd) }}，
              逾期未签到将记违约并扣信用分
            </div>
          </div>

          <div class="divider"></div>

          <div class="code-label">你的签到码</div>
          <div class="code-row">
            <span v-for="(ch, i) in codeChars" :key="i" class="code-char mono">{{ ch }}</span>
          </div>

          <div class="input-label">输入签到码完成签到</div>
          <div class="pin-wrap" @click="focusInput">
            <div
              v-for="i in 4"
              :key="i"
              class="pin-box"
              :class="{ 'is-filled': input.length >= i, 'is-focus': focused && input.length === i - 1 }"
            >
              {{ input[i - 1] || '' }}
            </div>
            <input
              ref="pinRef"
              v-model="input"
              class="pin-input"
              type="tel"
              inputmode="numeric"
              maxlength="4"
              autocomplete="one-time-code"
              @focus="focused = true"
              @blur="focused = false"
              @input="onInput"
            />
          </div>
          <p v-if="inputError" class="m-error">{{ inputError }}</p>
        </div>

        <div class="m-card">
          <div class="m-card-title">签到说明</div>
          <div class="rule-list">
            <div class="rule-item"><i class="rule-dot"></i>开始前 {{ BOOKING_RULE.checkInEarlyMinutes }} 分钟至开始后 {{ BOOKING_RULE.checkInLateMinutes }} 分钟内可签到</div>
            <div class="rule-item"><i class="rule-dot"></i>签到成功后座位保留到预约结束，离开时记得签退</div>
            <div class="rule-item"><i class="rule-dot"></i>超过签到截止时间未签到，系统自动记违约并扣信用分</div>
            <div class="rule-item"><i class="rule-dot"></i>签到码只用一次，请勿转发给他人</div>
          </div>
        </div>

        <div class="m-actionbar">
          <button
            class="m-btn is-block"
            type="button"
            :disabled="!canCheckIn || input.length < 4 || submitting"
            @click="checkIn"
          >
            {{ buttonText }}
          </button>
        </div>
      </template>

      <!-- 使用中 -->
      <template v-else-if="info.status === 'CHECKED_IN'">
        <div class="m-card">
          <div class="state-block state-ok">
            <div class="state-title">正在使用中</div>
            <div class="state-sub">
              签到时间 {{ clockTime(info.checkInTime) }} · 已使用 {{ usedText }}
            </div>
          </div>
          <div class="divider"></div>
          <div class="m-row">
            <span class="m-row-label">预约结束</span>
            <span class="m-row-value mono">{{ clockTime(info.endTime) }}</span>
          </div>
          <div class="m-row">
            <span class="m-row-label">剩余时间</span>
            <span class="m-row-value">{{ leftText }}</span>
          </div>
          <div class="m-row">
            <span class="m-row-label">座位</span>
            <span class="m-row-value">{{ info.seatNo }}</span>
          </div>
        </div>

        <div class="m-card">
          <div class="m-card-title">离开前</div>
          <div class="rule-list">
            <div class="rule-item"><i class="rule-dot"></i>签退后座位会立即释放给其他同学，请确认已收拾好个人物品</div>
            <div class="rule-item"><i class="rule-dot"></i>提前签退会记入信用记录，尽量按预约时段使用</div>
          </div>
        </div>

        <div class="m-actionbar">
          <button class="m-btn is-block" type="button" :disabled="submitting" @click="askCheckOut">
            {{ submitting ? '提交中…' : '签退并释放座位' }}
          </button>
        </div>
      </template>

      <!-- 已结束 -->
      <template v-else>
        <div class="m-card">
          <div class="state-block">
            <div class="state-title">{{ info.statusText }}</div>
            <div class="state-sub">
              <template v-if="info.status === 'COMPLETED'">
                签到 {{ clockTime(info.checkInTime) }}，本次学习已结束
              </template>
              <template v-else-if="info.status === 'CANCELLED'">这条预约已取消，座位已释放</template>
              <template v-else-if="info.status === 'NO_SHOW'">超时未签到，本次记录已计入违约</template>
              <template v-else>这条预约已经结束</template>
            </div>
          </div>
          <div class="divider"></div>
          <div class="m-row">
            <span class="m-row-label">预约时段</span>
            <span class="m-row-value mono">{{ clockTime(info.startTime) }} – {{ clockTime(info.endTime) }}</span>
          </div>
          <div class="m-row">
            <span class="m-row-label">签到时间</span>
            <span class="m-row-value mono">{{ info.checkInTime ? clockTime(info.checkInTime) : '未签到' }}</span>
          </div>
          <div class="m-row">
            <span class="m-row-label">座位</span>
            <span class="m-row-value">{{ info.seatNo }}</span>
          </div>
        </div>

        <div class="m-actionbar">
          <div class="out-actions">
            <button class="m-btn is-ghost" type="button" @click="$router.replace('/m/bookings')">
              返回预约
            </button>
            <button class="m-btn" type="button" @click="$router.replace('/m/home')">再约一次</button>
          </div>
        </div>
      </template>
    </template>

    <MSheet v-model="outSheet" title="确认签退？">
      <p class="out-tip">
        签退后座位会立即释放，本次使用时长将计入记录。
        <template v-if="notEnded">当前未到预约结束时间，提前签退会记入信用记录。</template>
      </p>
      <template #footer>
        <div class="sheet-actions">
          <button class="m-btn is-ghost" type="button" @click="outSheet = false">继续学习</button>
          <button class="m-btn" type="button" :disabled="submitting" @click="checkOut">确认签退</button>
        </div>
      </template>
    </MSheet>
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import dayjs from 'dayjs'
import MNavBar from '@/components/m/MNavBar.vue'
import MSheet from '@/components/m/MSheet.vue'
import { checkInApi } from '@/api'
import { BOOKING_RULE, BOOKING_STATUS } from '@/utils/constants'
import { clockTime, durationText, timeRange } from '@/utils/format'

const route = useRoute()
const router = useRouter()

const bookingId = computed(() => Number(route.params.id))
const info = ref(null)
const input = ref('')
const inputError = ref('')
const focused = ref(false)
const submitting = ref(false)
const outSheet = ref(false)
const pinRef = ref(null)
const now = ref(Date.now())

let timer = null
let refreshed = false

onMounted(async () => {
  await load()
  timer = setInterval(() => {
    now.value = Date.now()
    // 倒计时归零后自动刷一次，让按钮状态与后端保持一致
    if (!refreshed && remainSeconds.value <= 0 && info.value?.status === 'PENDING_CHECKIN') {
      refreshed = true
      load()
    }
  }, 1000)
})

onUnmounted(() => {
  if (timer) clearInterval(timer)
})

async function load() {
  try {
    const res = await checkInApi.code(bookingId.value)
    info.value = res.data
    refreshed = false
  } catch (e) {
    router.replace('/m/bookings')
  }
}

const codeChars = computed(() => (info.value?.checkInCode || '----').split(''))

const startDiff = computed(() => dayjs(info.value?.windowStart).diff(dayjs(now.value), 'second'))
const remainSeconds = computed(() => dayjs(info.value?.windowEnd).diff(dayjs(now.value), 'second'))

const canCheckIn = computed(() => info.value?.canCheckIn === true)
const cdWarn = computed(() => canCheckIn.value && remainSeconds.value <= 300)

const cdLabel = computed(() => (startDiff.value > 0 ? '距签到开始' : '剩余签到时间'))

const cdText = computed(() => {
  const seconds = startDiff.value > 0 ? startDiff.value : Math.max(0, remainSeconds.value)
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  if (m >= 60) {
    const h = Math.floor(m / 60)
    return `${h} 小时 ${m % 60} 分`
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
})

const buttonText = computed(() => {
  if (submitting.value) return '签到中…'
  if (startDiff.value > 0) return `${clockTime(info.value?.windowStart)} 开始签到`
  if (remainSeconds.value <= 0) return '签到时间已过'
  if (input.value.length < 4) return '请输入 4 位签到码'
  return '签到'
})

const usedText = computed(() => {
  if (!info.value?.checkInTime) return '—'
  const minutes = dayjs(now.value).diff(dayjs(info.value.checkInTime), 'minute')
  if (minutes <= 0) return '不到 1 分钟'
  return durationText(minutes)
})

/** 到预约结束还剩多久，用于"使用中"卡片 */
const leftText = computed(() => {
  if (!info.value?.endTime) return ''
  const minutes = dayjs(info.value.endTime).diff(dayjs(now.value), 'minute')
  if (minutes <= 0) return '已超过结束时间'
  return durationText(minutes)
})

const notEnded = computed(() => dayjs(now.value).isBefore(dayjs(info.value?.endTime)))

function focusInput() {
  pinRef.value?.focus()
}

function onInput() {
  inputError.value = ''
  input.value = input.value.replace(/\D/g, '').slice(0, 4)
}

async function checkIn() {
  if (submitting.value) return
  if (input.value.length < 4) {
    inputError.value = '请输入完整的 4 位签到码'
    return
  }

  submitting.value = true
  try {
    const res = await checkInApi.checkIn(bookingId.value, input.value)
    ElMessage.success(res.message || '签到成功')
    input.value = ''
    await load()
  } catch (e) {
    inputError.value = e.message || '签到失败'
  } finally {
    submitting.value = false
  }
}

function askCheckOut() {
  outSheet.value = true
}

async function checkOut() {
  if (submitting.value) return
  submitting.value = true
  try {
    const res = await checkInApi.checkOut(bookingId.value)
    outSheet.value = false
    ElMessage.success(res.message || '签退成功')
    await load()
  } catch (e) {
    // 拦截器已提示
  } finally {
    submitting.value = false
  }
}

function statusStyle(code) {
  const meta = BOOKING_STATUS[code]
  return meta ? `background:${meta.bg};color:${meta.color}` : ''
}
</script>

<style scoped>
.head-card {
  margin-bottom: 12px;
}

.head-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.room-name {
  font-size: 17px;
  font-weight: 600;
  color: var(--ink-900);
}

.room-meta {
  margin-top: 2px;
  font-size: 12.5px;
  color: var(--ink-500);
}

.time-row {
  margin-top: 10px;
  font-size: 13px;
  color: var(--ink-700);
}

.no-row {
  margin-top: 2px;
  font-size: 11.5px;
  color: var(--ink-300);
}

/* ---------- 倒计时 ---------- */
.countdown {
  text-align: center;
  padding: 4px 0 2px;
}

.cd-label {
  font-size: 12.5px;
  color: var(--ink-500);
}

.cd-value {
  margin-top: 6px;
  font-size: 34px;
  font-weight: 650;
  letter-spacing: 1px;
  color: var(--brand-600);
}

.cd-value.is-warn {
  color: var(--seat-booked);
}

.cd-tip {
  margin-top: 6px;
  font-size: 11.5px;
  color: var(--ink-400);
  line-height: 1.6;
}

.divider {
  height: 1px;
  margin: 16px 0;
  background: var(--line-soft);
}

/* ---------- 签到码 ---------- */
.code-label,
.input-label {
  font-size: 12.5px;
  color: var(--ink-500);
}

.code-row {
  display: flex;
  justify-content: center;
  gap: 10px;
  margin: 10px 0 18px;
}

.code-char {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 46px;
  height: 54px;
  border: 1px dashed #bfe6d8;
  border-radius: 10px;
  background: #f5fcf9;
  color: var(--seat-free);
  font-size: 24px;
  font-weight: 700;
}

.input-label {
  margin-bottom: 10px;
}

.pin-wrap {
  position: relative;
  display: flex;
  justify-content: center;
  gap: 10px;
}

.pin-box {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 46px;
  height: 54px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: #fff;
  color: var(--ink-900);
  font-size: 24px;
  font-weight: 650;
  font-variant-numeric: tabular-nums;
}

.pin-box.is-filled {
  border-color: var(--brand-100);
  background: #f7fbfe;
}

.pin-box.is-focus {
  border-color: var(--brand-600);
  box-shadow: 0 0 0 3px rgba(24, 95, 165, 0.12);
}

.pin-input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  border: none;
  background: transparent;
  color: transparent;
  caret-color: transparent;
  font-size: 16px;
  opacity: 0.01;
  outline: none;
}

/* ---------- 状态块 ---------- */
.state-block {
  padding: 6px 0;
  text-align: center;
}

.state-title {
  font-size: 17px;
  font-weight: 650;
  color: var(--ink-900);
}

.state-ok .state-title {
  color: var(--seat-free);
}

.state-sub {
  margin-top: 6px;
  font-size: 12.5px;
  color: var(--ink-500);
  line-height: 1.6;
}

.rule-list {
  display: grid;
  gap: 8px;
}

.rule-item {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  font-size: 12px;
  color: var(--ink-500);
  line-height: 1.6;
}

.rule-dot {
  flex: 0 0 auto;
  width: 5px;
  height: 5px;
  margin-top: 7px;
  border-radius: 50%;
  background: var(--brand-300, #accce6);
}

.out-tip {
  font-size: 13px;
  color: var(--ink-500);
  line-height: 1.7;
}

.sheet-actions {
  display: flex;
  gap: 10px;
}

.sheet-actions .m-btn {
  flex: 1;
}

.out-actions {
  display: flex;
  gap: 10px;
}

.out-actions .m-btn {
  flex: 1;
}
</style>
