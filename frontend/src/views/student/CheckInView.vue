<template>
  <div class="page">
    <div class="back-row">
      <router-link to="/bookings" class="back">
        <el-icon :size="13"><ArrowLeft /></el-icon>返回我的预约
      </router-link>
    </div>

    <div class="wrap" v-loading="loading">
      <section v-if="info" class="card checkin-card">
        <header class="head">
          <div>
            <div class="head-room">
              {{ info.roomName }}
              <span class="head-building">{{ info.building }}</span>
            </div>
            <div class="head-seat">
              座位 <b>{{ info.seatNo }}</b>
              <span class="sep">·</span>
              {{ timeRange(info.startTime, info.endTime) }}
            </div>
          </div>
          <span class="tag" :style="tagStyle">
            <i class="dot"></i>{{ info.statusText }}
          </span>
        </header>

        <!-- 待签到：展示签到码与倒计时 -->
        <div v-if="info.status === 'PENDING_CHECKIN'" class="body">
          <div class="countdown" :class="{ 'is-urgent': remain <= 300, 'is-closed': !info.canCheckIn }">
            <div class="countdown-label">
              {{ info.canCheckIn ? '距离签到截止' : '签到窗口未开放或已关闭' }}
            </div>
            <div class="countdown-value num">
              {{ info.canCheckIn ? countdownText(remain) : '--:--' }}
            </div>
            <div class="countdown-sub">
              签到窗口 {{ clockTime(info.windowStart) }} - {{ clockTime(info.windowEnd) }}
            </div>
            <div class="countdown-bar">
              <span :style="{ width: `${barPercent}%` }"></span>
            </div>
          </div>

          <div class="code-area">
            <div class="code-label">签到码</div>
            <div class="code-boxes">
              <span v-for="i in 4" :key="i" class="code-cell mono">
                {{ codeDigits[i - 1] || '·' }}
              </span>
            </div>
            <p class="code-note">
              在自习室门口的签到屏输入这 4 位数字，或直接把码填入下方确认签到
            </p>
          </div>

          <div class="checkin-form">
            <el-input
              v-model="inputCode"
              maxlength="4"
              size="large"
              placeholder="输入 4 位签到码"
              class="code-input mono"
              @input="onInput"
              @keyup.enter="doCheckIn"
            />
            <el-button
              type="primary"
              size="large"
              class="checkin-btn"
              :loading="submitting"
              :disabled="!info.canCheckIn || inputCode.length !== 4"
              @click="doCheckIn"
            >
              确认签到
            </el-button>
          </div>
          <el-button v-if="info.canCheckIn" text class="fill-btn" @click="fillCode">
            一键填入签到码
          </el-button>

          <el-alert
            v-if="!info.canCheckIn"
            class="tip"
            type="warning"
            :closable="false"
            show-icon
            :title="`现在不在签到时间内`"
            :description="`签到窗口为开始前 15 分钟至开始后 15 分钟，当前时间 ${nowText}`"
          />
        </div>

        <!-- 使用中：可以签退 -->
        <div v-else-if="info.status === 'CHECKED_IN'" class="body">
          <div class="state state-on">
            <div class="state-icon">
              <el-icon :size="24"><Clock /></el-icon>
            </div>
            <div class="state-title">正在使用中</div>
            <div class="state-sub">
              签到时间 {{ info.checkInTime || '—' }}<br />
              离开时请签退，座位会立即释放
            </div>
          </div>
          <el-button type="primary" size="large" class="wide-btn" :loading="submitting" @click="doCheckOut">
            签退
          </el-button>
        </div>

        <!-- 其他状态 -->
        <div v-else class="body">
          <div class="state">
            <div class="state-icon">
              <el-icon :size="24"><InfoFilled /></el-icon>
            </div>
            <div class="state-title">{{ info.statusText }}</div>
            <div class="state-sub">
              {{ stateTip }}
            </div>
          </div>
          <el-button size="large" class="wide-btn" @click="$router.push('/bookings')">
            返回我的预约
          </el-button>
        </div>

        <footer class="foot">
          <span class="mono">NO. {{ info.bookingNo }}</span>
          <span>当前时间 {{ nowText }}</span>
        </footer>
      </section>

      <section class="card rules">
        <div class="card-head"><span class="section-title">签到规则</span></div>
        <div class="card-body">
          <ul>
            <li>开放时间：预约开始前 15 分钟至开始后 15 分钟内可签到</li>
            <li>超过签到截止时间仍未签到，系统自动记违约并扣除信用分 10 分</li>
            <li>签到后座位进入使用中，签退或到点后自动释放</li>
            <li>签到码与本人预约绑定，签到成功后立即失效</li>
          </ul>
        </div>
      </section>
    </div>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { ArrowLeft, Clock, InfoFilled } from '@element-plus/icons-vue'
import dayjs from 'dayjs'
import { checkInApi } from '@/api'
import { BOOKING_STATUS } from '@/utils/constants'
import { clockTime, countdownText, timeRange } from '@/utils/format'

const route = useRoute()
const bookingId = computed(() => Number(route.params.id))

const info = ref(null)
const loading = ref(false)
const submitting = ref(false)
const remain = ref(0)
const inputCode = ref('')
const nowText = ref(dayjs().format('HH:mm:ss'))

let timer = null

const codeDigits = computed(() => (info.value?.checkInCode || '').split(''))

const barPercent = computed(() => {
  const total = 30 * 60
  return Math.max(0, Math.min(100, Math.round((remain.value / total) * 100)))
})

const tagStyle = computed(() => {
  const conf = BOOKING_STATUS[info.value?.status] || BOOKING_STATUS.CANCELLED
  return { color: conf.color, background: conf.bg }
})

const stateTip = computed(() => {
  if (!info.value) return ''
  switch (info.value.status) {
    case 'COMPLETED':
      return '本次自习已结束，欢迎下次再来'
    case 'NO_SHOW':
      return '超过签到截止时间未签到，本次预约已记违约'
    case 'CANCELLED':
      return '本次预约已取消'
    default:
      return ''
  }
})

onMounted(async () => {
  await load()
  timer = setInterval(() => {
    nowText.value = dayjs().format('HH:mm:ss')
    if (remain.value > 0) {
      remain.value -= 1
      // 倒计时归零时重新拉一次，让"能不能签到"以后端判断为准
      if (remain.value === 0) load()
    }
  }, 1000)
})

onBeforeUnmount(() => {
  if (timer) clearInterval(timer)
})

async function load() {
  loading.value = true
  try {
    const res = await checkInApi.code(bookingId.value)
    info.value = res.data
    remain.value = res.data.remainSeconds || 0
  } catch (e) {
    info.value = null
  } finally {
    loading.value = false
  }
}

function onInput(value) {
  inputCode.value = value.replace(/\D/g, '').slice(0, 4)
}

function fillCode() {
  inputCode.value = info.value?.checkInCode || ''
}

async function doCheckIn() {
  if (submitting.value || inputCode.value.length !== 4) return
  submitting.value = true
  try {
    const res = await checkInApi.checkIn(bookingId.value, inputCode.value)
    ElMessage.success(res.message || '签到成功')
    inputCode.value = ''
    await load()
  } catch (e) {
    // 拦截器已提示
  } finally {
    submitting.value = false
  }
}

async function doCheckOut() {
  try {
    await ElMessageBox.confirm('签退后本次预约结束，座位立即释放，确定签退吗？', '签退确认', {
      confirmButtonText: '确定签退',
      cancelButtonText: '还没走',
      type: 'info'
    })
  } catch (e) {
    return
  }
  submitting.value = true
  try {
    const res = await checkInApi.checkOut(bookingId.value)
    ElMessage.success(res.message || '签退成功')
    await load()
  } catch (e) {
    // 拦截器已提示
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped>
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

.wrap {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 300px;
  gap: 16px;
  align-items: start;
  max-width: 940px;
}

.checkin-card {
  overflow: hidden;
}

.head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 20px 24px;
  border-bottom: 1px solid var(--line-soft);
  background: #fbfdff;
}

.head-room {
  font-size: 16.5px;
  font-weight: 600;
}

.head-building {
  margin-left: 6px;
  font-size: 11.5px;
  font-weight: 400;
  color: var(--ink-400);
  background: #eef3f9;
  padding: 1px 6px;
  border-radius: 5px;
}

.head-seat {
  margin-top: 5px;
  font-size: 13px;
  color: var(--ink-500);
}

.head-seat b {
  color: var(--ink-900);
  letter-spacing: 0.3px;
}

.sep {
  margin: 0 7px;
  color: var(--ink-300);
}

.body {
  padding: 24px;
}

/* ---------- 倒计时 ---------- */
.countdown {
  text-align: center;
  padding: 20px 16px 18px;
  border-radius: var(--radius-md);
  background: #f7fafd;
  border: 1px solid var(--line-soft);
}

.countdown.is-urgent {
  background: var(--seat-booked-bg);
  border-color: #f0d5a8;
}

.countdown.is-urgent .countdown-value {
  color: var(--seat-booked);
}

.countdown.is-closed {
  background: #f4f6f9;
}

.countdown-label {
  font-size: 12.5px;
  color: var(--ink-500);
}

.countdown-value {
  margin-top: 4px;
  font-size: 38px;
  font-weight: 600;
  letter-spacing: 1px;
  color: var(--brand-600);
  line-height: 1.2;
}

.countdown-sub {
  font-size: 12px;
  color: var(--ink-400);
}

.countdown-bar {
  margin: 12px auto 0;
  width: 78%;
  height: 5px;
  border-radius: 3px;
  background: #e6edf5;
  overflow: hidden;
}

.countdown-bar span {
  display: block;
  height: 100%;
  background: var(--brand-600);
  transition: width 0.6s linear;
}

.countdown.is-urgent .countdown-bar span {
  background: var(--seat-booked);
}

/* ---------- 签到码 ---------- */
.code-area {
  margin-top: 22px;
  text-align: center;
}

.code-label {
  font-size: 12.5px;
  color: var(--ink-500);
}

.code-boxes {
  display: flex;
  justify-content: center;
  gap: 12px;
  margin-top: 10px;
}

.code-cell {
  width: 58px;
  height: 66px;
  border-radius: 12px;
  border: 1px solid var(--line);
  background: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 30px;
  font-weight: 600;
  color: var(--brand-600);
  letter-spacing: 0;
}

.code-note {
  margin-top: 10px;
  font-size: 11.5px;
  color: var(--ink-400);
}

.checkin-form {
  display: flex;
  gap: 10px;
  margin-top: 20px;
}

.code-input {
  flex: 1;
}

.code-input :deep(input) {
  letter-spacing: 6px;
  text-align: center;
  font-size: 16px;
}

.checkin-btn {
  width: 140px;
  height: 40px;
}

.fill-btn {
  display: block;
  margin: 10px auto 0;
  font-size: 12px;
  color: var(--ink-400);
}

.tip {
  margin-top: 16px;
  border-radius: var(--radius-md);
}

/* ---------- 状态提示 ---------- */
.state {
  text-align: center;
  padding: 10px 0 4px;
}

.state-icon {
  width: 52px;
  height: 52px;
  margin: 0 auto;
  border-radius: 16px;
  background: #f2f6fa;
  color: var(--ink-400);
  display: flex;
  align-items: center;
  justify-content: center;
}

.state-on .state-icon {
  background: var(--seat-free-bg);
  color: var(--seat-free);
}

.state-title {
  margin-top: 12px;
  font-size: 17px;
  font-weight: 600;
}

.state-sub {
  margin-top: 6px;
  font-size: 12.5px;
  line-height: 1.75;
  color: var(--ink-500);
}

.wide-btn {
  width: 100%;
  margin-top: 22px;
  height: 42px;
}

.foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 24px;
  border-top: 1px solid var(--line-soft);
  font-size: 11.5px;
  color: var(--ink-300);
}

/* ---------- 规则 ---------- */
.rules ul {
  margin: 0;
  padding-left: 18px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  font-size: 12.5px;
  line-height: 1.7;
  color: var(--ink-500);
}

@media (max-width: 980px) {
  .wrap {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 560px) {
  .code-cell {
    width: 48px;
    height: 56px;
    font-size: 24px;
  }

  .checkin-form {
    flex-direction: column;
  }

  .checkin-btn {
    width: 100%;
  }
}
</style>
