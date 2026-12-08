<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h1 class="page-title">自习室</h1>
        <p class="page-sub">
          今天是 {{ todayText }}，全校 {{ total }} 间自习室可预约
        </p>
      </div>
      <div class="head-actions">
        <el-input
          v-model="keyword"
          placeholder="搜索自习室或楼栋"
          clearable
          class="search"
          @keyup.enter="reload"
          @clear="reload"
        >
          <template #prefix>
            <el-icon><Search /></el-icon>
          </template>
        </el-input>
        <el-button :icon="Refresh" circle @click="reload" />
      </div>
    </div>

    <section v-if="activeBookings.length" class="now-card">
      <div class="now-head">
        <span class="now-title">接下来的安排</span>
        <router-link to="/bookings" class="now-more">
          全部预约<el-icon :size="12"><ArrowRight /></el-icon>
        </router-link>
      </div>
      <div class="now-list">
        <div v-for="item in activeBookings" :key="item.id" class="now-item">
          <div class="now-seat">{{ item.seatNo }}</div>
          <div class="now-info">
            <div class="now-room">
              {{ item.roomName }}
              <span class="now-building">{{ item.building }}</span>
            </div>
            <div class="now-time">{{ timeRange(item.startTime, item.endTime) }}</div>
          </div>
          <span
            class="tag"
            :style="{
              color: BOOKING_STATUS[item.status]?.color,
              background: BOOKING_STATUS[item.status]?.bg
            }"
          >
            {{ item.statusText }}
          </span>
          <el-button
            v-if="item.canCheckIn"
            type="primary"
            size="small"
            @click="$router.push(`/bookings/${item.id}/checkin`)"
          >
            去签到
          </el-button>
          <el-button v-else-if="item.canCheckOut" size="small" @click="$router.push('/bookings')">
            去签退
          </el-button>
          <span v-else class="now-hint">{{ untilText(item.checkInDeadline) }}</span>
        </div>
      </div>
    </section>

    <div v-loading="loading" class="rooms">
      <div v-if="rooms.length" class="grid grid-3">
        <RoomCard
          v-for="room in rooms"
          :key="room.id"
          :room="room"
          :stats="statsMap[room.id]"
          @open="goRoom"
        />
      </div>
      <div v-else-if="!loading" class="card">
        <EmptyState
          title="没有找到符合条件的自习室"
          sub="换个关键字试试，或联系管理员新增自习室"
        />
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

    <section class="flow">
      <div v-for="(step, index) in flowSteps" :key="step.title" class="flow-item">
        <span class="flow-num">{{ index + 1 }}</span>
        <div>
          <b>{{ step.title }}</b>
          <p>{{ step.desc }}</p>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ArrowRight, Refresh, Search } from '@element-plus/icons-vue'
import dayjs from 'dayjs'
import RoomCard from '@/components/RoomCard.vue'
import EmptyState from '@/components/EmptyState.vue'
import { bookingApi, roomApi } from '@/api'
import { BOOKING_STATUS } from '@/utils/constants'
import { timeRange, untilText, weekday } from '@/utils/format'

const router = useRouter()

const rooms = ref([])
const total = ref(0)
const page = ref(1)
const size = 9
const keyword = ref('')
const loading = ref(false)
const statsMap = reactive({})
const activeBookings = ref([])

const todayText = `${dayjs().format('M 月 D 日')} ${weekday(dayjs().format('YYYY-MM-DD'))}`

const flowSteps = [
  { title: '选时段选座', desc: '挑日期和时间，绿色座位即可预约' },
  { title: '提交预约', desc: '一人同时段只能有一个预约，避免冲突' },
  { title: '到点签到', desc: '开始前后 15 分钟内，用 4 位签到码签到' },
  { title: '离开签退', desc: '签退后座位立即释放，长期爽约扣信用分' }
]

onMounted(async () => {
  await Promise.all([load(), loadActiveBookings()])
})

async function load() {
  loading.value = true
  try {
    const res = await roomApi.list({
      page: page.value,
      size,
      status: 'OPEN',
      keyword: keyword.value || undefined
    })
    rooms.value = res.data.list || []
    total.value = res.data.total || 0
    loadStats()
  } catch (e) {
    rooms.value = []
  } finally {
    loading.value = false
  }
}

/**
 * 每个房间的实时空位
 * <p>列表接口只给座位总数，不给占用情况；这里对当前页的房间各查一次座位，
 * 汇总成"空闲 / 已约 / 使用中 / 停用"，卡片底部那条进度就能反映真实状态。
 * 房间数量不多（当前页 9 个），并发查询完全够用；房间规模变大时应该换成后端一次性聚合。</p>
 */
function loadStats() {
  rooms.value.forEach(async (room) => {
    try {
      const res = await roomApi.seats(room.id)
      const seats = res.data.seats || []
      const stat = { FREE: 0, BOOKED: 0, IN_USE: 0, DISABLED: 0, total: seats.length }
      seats.forEach((seat) => {
        stat[seat.status] = (stat[seat.status] || 0) + 1
      })
      statsMap[room.id] = stat
    } catch (e) {
      statsMap[room.id] = null
    }
  })
}

/** 首页只展示"进行中"的两类预约，避免一屏塞太多信息 */
async function loadActiveBookings() {
  try {
    const res = await bookingApi.list({ page: 1, size: 20 })
    const list = res.data.list || []
    activeBookings.value = list
      .filter((item) => item.status === 'PENDING_CHECKIN' || item.status === 'CHECKED_IN')
      .sort((a, b) => dayjs(a.startTime).valueOf() - dayjs(b.startTime).valueOf())
      .slice(0, 2)
  } catch (e) {
    activeBookings.value = []
  }
}

function reload() {
  page.value = 1
  load()
}

function goRoom(room) {
  router.push(`/rooms/${room.id}`)
}
</script>

<style scoped>
.head-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.search {
  width: 240px;
}

/* ---------- 接下来的安排 ---------- */
.now-card {
  background: #fff;
  border: 1px solid var(--line);
  border-radius: var(--radius-lg);
  padding: 16px 20px 18px;
  box-shadow: var(--shadow-1);
  margin-bottom: 18px;
}

.now-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.now-title {
  font-size: 14px;
  font-weight: 600;
}

.now-more {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 12.5px;
  color: var(--ink-400);
}

.now-more:hover {
  color: var(--brand-600);
}

.now-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.now-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  border-radius: var(--radius-md);
  background: #f7fafd;
  border: 1px solid var(--line-soft);
}

.now-seat {
  width: 44px;
  height: 44px;
  border-radius: 11px;
  background: #fff;
  border: 1px solid var(--line);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  font-weight: 600;
  color: var(--brand-600);
  flex: 0 0 auto;
}

.now-info {
  min-width: 0;
}

.now-room {
  font-size: 13.5px;
  font-weight: 500;
  display: flex;
  align-items: center;
  gap: 6px;
}

.now-building {
  font-size: 11px;
  font-weight: 400;
  color: var(--ink-400);
  background: #eef3f9;
  padding: 1px 6px;
  border-radius: 5px;
}

.now-time {
  margin-top: 2px;
  font-size: 12.5px;
  color: var(--ink-500);
}

.now-item .el-button {
  margin-left: auto;
}

.now-hint {
  margin-left: auto;
  font-size: 12px;
  color: var(--ink-400);
}

.rooms {
  min-height: 200px;
}

.el-pagination {
  justify-content: center;
}

.flow {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px;
  margin-top: 26px;
  padding: 18px 22px;
  border-radius: var(--radius-lg);
  border: 1px dashed #d8e4f0;
  background: #fbfdff;
}

.flow-item {
  display: flex;
  gap: 10px;
  align-items: flex-start;
}

.flow-num {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: var(--brand-50);
  color: var(--brand-600);
  font-size: 12px;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  margin-top: 1px;
}

.flow-item b {
  font-size: 13px;
  font-weight: 600;
}

.flow-item p {
  margin-top: 2px;
  font-size: 11.5px;
  line-height: 1.65;
  color: var(--ink-400);
}

@media (max-width: 980px) {
  .flow {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 600px) {
  .flow {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
