<template>
  <div class="m-page">
    <MNavBar title="信用分" to="/m/profile" />

    <div class="m-card score-card">
      <div class="ring">
        <svg viewBox="0 0 128 128" class="ring-svg">
          <circle cx="64" cy="64" r="54" class="ring-track" />
          <circle
            cx="64"
            cy="64"
            r="54"
            class="ring-value"
            :stroke="ringColor"
            :stroke-dasharray="circumference"
            :stroke-dashoffset="dashOffset"
          />
        </svg>
        <div class="ring-center">
          <div class="score num" :style="{ color: ringColor }">{{ credit?.creditScore ?? '—' }}</div>
          <div class="score-label">信用分</div>
        </div>
      </div>

      <div class="score-state">
        <span class="tag" :style="stateStyle">{{ stateText }}</span>
      </div>
      <p class="score-tip">{{ stateTip }}</p>

      <div v-if="credit && credit.canBook === false && credit.banUntil" class="ban-line">
        暂停预约至 <b class="mono">{{ shortDateTime(credit.banUntil) }}</b>
      </div>
    </div>

    <div class="m-card">
      <div class="m-card-title">怎么算的</div>
      <div class="m-row">
        <span class="m-row-label">初始分 / 满分</span>
        <span class="m-row-value num">100 分</span>
      </div>
      <div class="m-row">
        <span class="m-row-label">低于 {{ BOOKING_RULE.creditLimit }} 分</span>
        <span class="m-row-value">暂停预约</span>
      </div>
      <div class="m-row">
        <span class="m-row-label">超时未签到</span>
        <span class="m-row-value deduct">扣 10 分</span>
      </div>
      <div class="m-row">
        <span class="m-row-label">开始前 {{ BOOKING_RULE.cancelFreeMinutes }} 分钟内取消</span>
        <span class="m-row-value deduct">扣 5 分</span>
      </div>
      <div class="m-row">
        <span class="m-row-label">正常签到并签退</span>
        <span class="m-row-value reward">记录良好</span>
      </div>
    </div>

    <div class="m-card">
      <div class="m-card-title">
        <span>违约记录</span>
        <span class="count">近 {{ records.length }} 条</span>
      </div>

      <div v-if="records.length" class="record-list">
        <div v-for="item in records" :key="item.id" class="record-item">
          <div class="record-top">
            <span class="tag" :style="typeStyle(item.type)">{{ item.typeText || typeText(item.type) }}</span>
            <span class="record-deduct num" :class="{ 'is-revoked': item.revoked }">
              {{ item.revoked ? '已撤销' : `-${item.deductScore}` }}
            </span>
          </div>
          <div class="record-meta">
            <span v-if="item.roomName">{{ item.roomName }}<template v-if="item.seatNo"> · {{ item.seatNo }}</template></span>
            <span v-else class="faint">无关联预约</span>
            <span class="record-time mono">{{ shortDateTime(item.happenTime) }}</span>
          </div>
          <div v-if="item.reason" class="record-reason">{{ item.reason }}</div>
        </div>
      </div>

      <div v-else class="m-empty">
        <div class="m-empty-title">没有违约记录</div>
        <div>按时签到、按时签退，信用分就会一直满格</div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import MNavBar from '@/components/m/MNavBar.vue'
import { violationApi } from '@/api'
import { BOOKING_RULE, VIOLATION_TYPE } from '@/utils/constants'
import { shortDateTime } from '@/utils/format'

const credit = ref(null)
const records = ref([])

const RADIUS = 54
const circumference = 2 * Math.PI * RADIUS

onMounted(load)

async function load() {
  try {
    const [creditRes, listRes] = await Promise.all([
      violationApi.myCredit(),
      violationApi.myList({ page: 1, size: 20 })
    ])
    credit.value = creditRes.data
    records.value = listRes.data.list || []
  } catch (e) {
    credit.value = null
  }
}

const score = computed(() => credit.value?.creditScore ?? 0)

const dashOffset = computed(() => {
  const ratio = Math.max(0, Math.min(1, score.value / 100))
  return circumference * (1 - ratio)
})

const ringColor = computed(() => {
  if (score.value < BOOKING_RULE.creditLimit) return '#a32d2d'
  if (score.value < 80) return '#ba7517'
  return '#1d9e75'
})

const stateText = computed(() => {
  if (!credit.value) return '加载中'
  if (credit.value.canBook === false) return '暂停预约'
  if (score.value < 80) return '需要留意'
  return '信用良好'
})

const stateStyle = computed(() => {
  if (credit.value?.canBook === false) return 'background:#fcebeb;color:#a32d2d'
  if (score.value < 80) return 'background:#faeeda;color:#ba7517'
  return 'background:#e1f5ee;color:#1d9e75'
})

const stateTip = computed(() => {
  if (!credit.value) return ''
  if (credit.value.canBook === false) {
    return credit.value.message || '信用分低于阈值，暂时不能预约新座位'
  }
  return credit.value.message || '保持按时签到签退，就能一直正常预约'
})

function typeText(code) {
  return VIOLATION_TYPE[code]?.text || code
}

function typeStyle(code) {
  const meta = VIOLATION_TYPE[code]
  return meta ? `background:${meta.bg};color:${meta.color}` : ''
}
</script>

<style scoped>
.score-card {
  text-align: center;
  padding: 22px 16px 18px;
}

.ring {
  position: relative;
  width: 150px;
  height: 150px;
  margin: 0 auto;
}

.ring-svg {
  width: 100%;
  height: 100%;
  transform: rotate(-90deg);
}

.ring-track {
  fill: none;
  stroke: #eef2f7;
  stroke-width: 11;
}

.ring-value {
  fill: none;
  stroke-width: 11;
  stroke-linecap: round;
  transition: stroke-dashoffset 0.6s ease, stroke 0.3s ease;
}

.ring-center {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}

.score {
  font-size: 38px;
  font-weight: 700;
  line-height: 1.1;
}

.score-label {
  font-size: 11.5px;
  color: var(--ink-400);
}

.score-state {
  margin-top: 12px;
}

.score-tip {
  margin-top: 8px;
  font-size: 12.5px;
  color: var(--ink-500);
  line-height: 1.6;
}

.ban-line {
  margin-top: 10px;
  padding: 8px 12px;
  border-radius: 10px;
  background: var(--seat-inuse-bg);
  color: #8d2424;
  font-size: 12.5px;
}

.deduct {
  color: var(--seat-inuse);
}

.reward {
  color: var(--seat-free);
}

.count {
  font-size: 12px;
  font-weight: 400;
  color: var(--ink-400);
}

/* ---------- 记录 ---------- */
.record-list {
  display: grid;
  gap: 2px;
}

.record-item {
  padding: 11px 0;
}

.record-item + .record-item {
  border-top: 1px solid var(--line-soft);
}

.record-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.record-deduct {
  font-size: 14px;
  font-weight: 600;
  color: var(--seat-inuse);
}

.record-deduct.is-revoked {
  color: var(--ink-300);
  font-weight: 400;
  font-size: 12px;
}

.record-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-top: 6px;
  font-size: 12px;
  color: var(--ink-500);
}

.record-time {
  flex: 0 0 auto;
  color: var(--ink-400);
}

.record-reason {
  margin-top: 4px;
  font-size: 11.5px;
  color: var(--ink-400);
  line-height: 1.6;
}
</style>
