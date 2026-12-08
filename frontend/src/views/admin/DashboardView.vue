<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h1 class="page-title">数据概览</h1>
        <p class="page-sub">
          {{ updatedText }} · 数据来自自习室、座位与违约接口的实时汇总
        </p>
      </div>
      <el-button :icon="Refresh" :loading="loading" @click="loadAll">刷新数据</el-button>
    </div>

    <div class="grid grid-4">
      <StatCard label="自习室" :value="rooms.length" unit="间" tone="primary" :icon="OfficeBuilding" hint="全部楼栋合计" />
      <StatCard label="座位总数" :value="totals.total" unit="个" tone="default" :icon="Grid" hint="含停用座位" />
      <StatCard
        label="当前空闲"
        :value="totals.FREE"
        unit="个"
        tone="success"
        :icon="CircleCheck"
        :hint="`空闲率 ${ratioText(totals.FREE)}`"
      />
      <StatCard
        label="使用中"
        :value="totals.IN_USE"
        unit="个"
        tone="danger"
        :icon="User"
        :hint="`已预约 ${totals.BOOKED} 个待签到`"
      />
    </div>

    <div class="mid">
      <section class="card">
        <div class="card-head">
          <span class="section-title">座位状态分布</span>
          <span class="faint">共 {{ totals.total }} 个座位</span>
        </div>
        <div class="card-body">
          <div class="stack-bar">
            <span
              v-for="key in SEAT_STATUS_ORDER"
              :key="key"
              :style="{ width: `${pct(totals[key])}%`, background: SEAT_STATUS[key].color }"
            ></span>
          </div>

          <ul class="dist-list">
            <li v-for="key in SEAT_STATUS_ORDER" :key="key">
              <span class="dist-dot" :style="{ background: SEAT_STATUS[key].color }"></span>
              <span class="dist-name">{{ SEAT_STATUS[key].text }}</span>
              <span class="dist-count num">{{ totals[key] }}</span>
              <span class="dist-pct num">{{ pct(totals[key]) }}%</span>
            </li>
          </ul>

          <div class="dist-foot">
            <span>整体入座率</span>
            <b class="num">{{ pct(totals.BOOKED + totals.IN_USE) }}%</b>
          </div>
        </div>
      </section>

      <section class="card">
        <div class="card-head">
          <span class="section-title">各自习室入座率</span>
          <span class="faint">已约 + 使用中</span>
        </div>
        <div class="card-body">
          <ul class="room-list">
            <li v-for="room in rooms" :key="room.id">
              <div class="room-row-top">
                <span class="room-name">{{ room.name }}</span>
                <span class="room-num num">
                  空闲 {{ roomStats[room.id] ? roomStats[room.id].FREE : '—' }} / {{ room.seatCount }}
                </span>
              </div>
              <div class="room-bar">
                <span
                  class="room-bar-fill"
                  :style="{ width: `${roomRatio(room)}%`, background: roomRatio(room) > 80 ? '#a32d2d' : '#185fa5' }"
                ></span>
              </div>
              <div class="room-row-sub">
                <span>{{ room.building }}{{ room.floor ? ` · ${room.floor}F` : '' }}</span>
                <span class="num">{{ roomRatio(room) }}%</span>
              </div>
            </li>
            <li v-if="!rooms.length" class="room-empty">暂无可统计数据</li>
          </ul>
        </div>
      </section>
    </div>

    <section class="card">
      <div class="card-head">
        <span class="section-title">最近违约记录</span>
        <div class="head-right">
          <span class="faint">未撤销 {{ violationOpen }} 条 / 共 {{ violationTotal }} 条</span>
          <router-link to="/admin/violations">
            <el-button text type="primary" size="small">去处理</el-button>
          </router-link>
        </div>
      </div>

      <el-table :data="recentViolations" v-loading="loading" style="width: 100%">
        <el-table-column label="学生" width="180">
          <template #default="{ row }">
            <div class="cell-main">{{ row.userName || '—' }}</div>
            <div class="cell-sub mono">{{ row.studentNo || '—' }}</div>
          </template>
        </el-table-column>
        <el-table-column label="类型" width="150">
          <template #default="{ row }">
            <span class="tag" :style="{ color: VIOLATION_TYPE[row.type]?.color, background: VIOLATION_TYPE[row.type]?.bg }">
              {{ row.typeText }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="扣分" width="90">
          <template #default="{ row }">
            <span class="deduct num">-{{ row.deductScore }}</span>
          </template>
        </el-table-column>
        <el-table-column label="关联预约" min-width="220">
          <template #default="{ row }">
            <div v-if="row.bookingNo" class="cell-main">{{ row.roomName }} · {{ row.seatNo }}</div>
            <span v-else class="faint">手动扣分</span>
            <div v-if="row.bookingTime" class="cell-sub">{{ row.bookingTime }}</div>
          </template>
        </el-table-column>
        <el-table-column label="发生时间" width="150">
          <template #default="{ row }">
            <span class="mono">{{ shortDateTime(row.happenTime) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <span v-if="row.revoked" class="tag tag-revoked">已撤销</span>
            <span v-else class="tag tag-active">生效中</span>
          </template>
        </el-table-column>
        <template #empty>
          <EmptyState title="暂无违约记录" sub="系统运行良好，学生都在按时签到" />
        </template>
      </el-table>
    </section>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { CircleCheck, Grid, OfficeBuilding, Refresh, User } from '@element-plus/icons-vue'
import StatCard from '@/components/StatCard.vue'
import EmptyState from '@/components/EmptyState.vue'
import { roomApi, violationApi } from '@/api'
import { SEAT_STATUS, SEAT_STATUS_ORDER, VIOLATION_TYPE } from '@/utils/constants'
import { shortDateTime } from '@/utils/format'

const rooms = ref([])
const roomStats = reactive({})
const loading = ref(false)
const recentViolations = ref([])
const violationTotal = ref(0)
const violationOpen = ref(0)
const updatedText = ref('')

const totals = computed(() => {
  const sum = { FREE: 0, BOOKED: 0, IN_USE: 0, DISABLED: 0, total: 0 }
  Object.values(roomStats).forEach((stat) => {
    if (!stat) return
    SEAT_STATUS_ORDER.forEach((key) => {
      sum[key] += stat[key] || 0
    })
    sum.total += stat.total || 0
  })
  return sum
})

onMounted(loadAll)

async function loadAll() {
  loading.value = true
  try {
    const [roomRes, recentRes, openRes] = await Promise.all([
      roomApi.list({ page: 1, size: 100 }),
      violationApi.list({ page: 1, size: 5 }),
      violationApi.list({ page: 1, size: 1, revoked: 0 })
    ])
    rooms.value = roomRes.data.list || []
    recentViolations.value = recentRes.data.list || []
    violationTotal.value = recentRes.data.total || 0
    violationOpen.value = openRes.data.total || 0

    // 座位状态要逐个房间查，接口没有跨房间聚合；房间规模小，并发查询够用
    await Promise.allSettled(
      rooms.value.map(async (room) => {
        const res = await roomApi.seats(room.id)
        const seats = res.data.seats || []
        const stat = { FREE: 0, BOOKED: 0, IN_USE: 0, DISABLED: 0, total: seats.length }
        seats.forEach((seat) => {
          stat[seat.status] = (stat[seat.status] || 0) + 1
        })
        roomStats[room.id] = stat
      })
    )

    updatedText.value = `统计时间 ${shortDateTime(new Date())}`
  } catch (e) {
    // 拦截器已提示
  } finally {
    loading.value = false
  }
}

function pct(value) {
  if (!totals.value.total) return 0
  return Math.round(((value || 0) / totals.value.total) * 100)
}

function ratioText(value) {
  return `${pct(value)}%`
}

function roomRatio(room) {
  const stat = roomStats[room.id]
  if (!stat || !stat.total) return 0
  return Math.round(((stat.BOOKED + stat.IN_USE) / stat.total) * 100)
}
</script>

<style scoped>
.mid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 16px;
  margin: 16px 0;
}

.stack-bar {
  display: flex;
  gap: 2px;
  height: 12px;
  border-radius: 6px;
  overflow: hidden;
  background: #f0f4f9;
}

.stack-bar span {
  height: 100%;
  transition: width 0.3s ease;
}

.dist-list {
  list-style: none;
  margin: 18px 0 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px 20px;
}

.dist-list li {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12.5px;
  color: var(--ink-600, #45566a);
}

.dist-dot {
  width: 8px;
  height: 8px;
  border-radius: 3px;
}

.dist-name {
  color: var(--ink-500);
}

.dist-count {
  margin-left: auto;
  font-weight: 600;
  color: var(--ink-900);
}

.dist-pct {
  width: 38px;
  text-align: right;
  color: var(--ink-400);
  font-size: 12px;
}

.dist-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 16px;
  padding-top: 14px;
  border-top: 1px dashed var(--line);
  font-size: 13px;
  color: var(--ink-500);
}

.dist-foot b {
  font-size: 18px;
  font-weight: 600;
  color: var(--brand-600);
}

.room-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.room-row-top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}

.room-name {
  font-size: 13px;
  font-weight: 500;
}

.room-num {
  font-size: 11.5px;
  color: var(--ink-400);
}

.room-bar {
  margin-top: 7px;
  height: 6px;
  border-radius: 3px;
  background: #f0f4f9;
  overflow: hidden;
}

.room-bar-fill {
  display: block;
  height: 100%;
  border-radius: 3px;
  transition: width 0.3s ease;
}

.room-row-sub {
  display: flex;
  justify-content: space-between;
  margin-top: 5px;
  font-size: 11px;
  color: var(--ink-300);
}

.room-empty {
  padding: 24px 0;
  text-align: center;
  color: var(--ink-400);
  font-size: 12.5px;
}

.head-right {
  display: flex;
  align-items: center;
  gap: 4px;
}

.cell-main {
  font-size: 13px;
}

.cell-sub {
  font-size: 11.5px;
  color: var(--ink-400);
}

.deduct {
  color: var(--seat-inuse);
  font-weight: 500;
}

.tag-active {
  background: var(--seat-inuse-bg);
  color: var(--seat-inuse);
}

.tag-revoked {
  background: #f1f5f9;
  color: var(--ink-400);
}

@media (max-width: 980px) {
  .mid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
