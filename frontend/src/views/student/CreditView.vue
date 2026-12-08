<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h1 class="page-title">我的信用分</h1>
        <p class="page-sub">信用分低于 {{ credit?.limitScore ?? 60 }} 分将无法预约座位</p>
      </div>
      <router-link to="/home">
        <el-button :disabled="credit && credit.canBook === false">去预约</el-button>
      </router-link>
    </div>

    <div class="top-grid" v-loading="loading">
      <section class="card score-card">
        <el-progress
          type="circle"
          :percentage="scorePercent"
          :width="150"
          :stroke-width="11"
          :color="ringColor"
        >
          <template #default>
            <div class="ring-inner">
              <div class="ring-score num">{{ credit?.creditScore ?? '—' }}</div>
              <div class="ring-label">当前信用分</div>
            </div>
          </template>
        </el-progress>
        <div class="score-side">
          <div class="level" :style="{ color: levelColor }">{{ levelText }}</div>
          <p class="score-msg">{{ credit?.message || '保持按时签到、按需取消，信用分就不会掉' }}</p>
          <div class="score-meta">
            <div>
              <span class="meta-label">近 90 天违约</span>
              <span class="meta-value num">{{ credit?.recentViolationCount ?? 0 }} 次</span>
            </div>
            <div>
              <span class="meta-label">禁约截止</span>
              <span class="meta-value">{{ credit?.banUntil ? shortDateTime(credit.banUntil) : '无限制' }}</span>
            </div>
          </div>
        </div>
      </section>

      <section class="card rule-card">
        <div class="card-head"><span class="section-title">分数怎么来</span></div>
        <div class="card-body">
          <ul class="rule-list">
            <li>
              <span class="rule-dot is-good"></span>
              <div>
                <b>正常履约</b>
                <p>按时签到、按时签退，不会扣分</p>
              </div>
            </li>
            <li>
              <span class="rule-dot is-bad"></span>
              <div>
                <b>超时未签到</b>
                <p>签到窗口内没签到，系统自动扣 10 分并记违约</p>
              </div>
            </li>
            <li>
              <span class="rule-dot is-warn"></span>
              <div>
                <b>临近开始才取消</b>
                <p>开始前 15 分钟内取消，扣 10 分</p>
              </div>
            </li>
            <li>
              <span class="rule-dot is-info"></span>
              <div>
                <b>申诉通过可返还</b>
                <p>管理员撤销违约后，扣掉的分数会加回来</p>
              </div>
            </li>
          </ul>
        </div>
      </section>
    </div>

    <section class="card records">
      <div class="card-head">
        <span class="section-title">违约记录</span>
        <el-select v-model="type" size="small" class="type-select" placeholder="全部类型" @change="reload">
          <el-option label="全部类型" value="" />
          <el-option v-for="(conf, key) in VIOLATION_TYPE" :key="key" :label="conf.text" :value="key" />
        </el-select>
      </div>

      <el-table :data="list" v-loading="listLoading" style="width: 100%">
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
            <div v-if="row.bookingNo" class="cell-main">
              {{ row.roomName }} · {{ row.seatNo }}
              <div class="cell-sub">{{ row.bookingTime }}</div>
            </div>
            <span v-else class="faint">无关联预约</span>
          </template>
        </el-table-column>
        <el-table-column label="发生时间" width="150">
          <template #default="{ row }">
            <span class="mono">{{ shortDateTime(row.happenTime) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="说明" min-width="200" show-overflow-tooltip>
          <template #default="{ row }">{{ row.reason || '—' }}</template>
        </el-table-column>
        <el-table-column label="状态" width="110">
          <template #default="{ row }">
            <span v-if="row.revoked" class="tag tag-revoked">已撤销</span>
            <span v-else class="tag tag-active">生效中</span>
          </template>
        </el-table-column>
        <template #empty>
          <EmptyState title="没有违约记录" sub="保持这个状态，信用分一直是满分" />
        </template>
      </el-table>

      <el-pagination
        v-if="total > size"
        v-model:current-page="page"
        :page-size="size"
        :total="total"
        layout="prev, pager, next"
        @current-change="loadList"
      />
    </section>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import EmptyState from '@/components/EmptyState.vue'
import { violationApi } from '@/api'
import { VIOLATION_TYPE } from '@/utils/constants'
import { shortDateTime } from '@/utils/format'

const credit = ref(null)
const loading = ref(false)

const list = ref([])
const total = ref(0)
const page = ref(1)
const size = 8
const type = ref('')
const listLoading = ref(false)

const scorePercent = computed(() => Math.max(0, Math.min(100, credit.value?.creditScore ?? 0)))

const ringColor = computed(() => {
  const score = credit.value?.creditScore ?? 100
  if (score >= 80) return '#1d9e75'
  if (score >= 60) return '#ba7517'
  return '#a32d2d'
})

const levelText = computed(() => {
  const score = credit.value?.creditScore ?? 100
  if (credit.value?.canBook === false) return '预约受限'
  if (score >= 90) return '信用优秀'
  if (score >= 80) return '信用良好'
  if (score >= 60) return '需要注意'
  return '预约受限'
})

const levelColor = computed(() => ringColor.value)

onMounted(async () => {
  await Promise.all([loadCredit(), loadList()])
})

async function loadCredit() {
  loading.value = true
  try {
    const res = await violationApi.myCredit()
    credit.value = res.data
  } catch (e) {
    credit.value = null
  } finally {
    loading.value = false
  }
}

async function loadList() {
  listLoading.value = true
  try {
    const res = await violationApi.myList({
      page: page.value,
      size,
      type: type.value || undefined
    })
    list.value = res.data.list || []
    total.value = res.data.total || 0
  } catch (e) {
    list.value = []
  } finally {
    listLoading.value = false
  }
}

function reload() {
  page.value = 1
  loadList()
}
</script>

<style scoped>
.top-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
  gap: 16px;
  margin-bottom: 16px;
}

.score-card {
  display: flex;
  align-items: center;
  gap: 32px;
  padding: 26px 30px;
}

.ring-inner {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.ring-score {
  font-size: 34px;
  font-weight: 600;
  line-height: 1.1;
  color: var(--ink-900);
}

.ring-label {
  font-size: 12px;
  color: var(--ink-400);
}

.score-side {
  flex: 1;
  min-width: 0;
}

.level {
  font-size: 18px;
  font-weight: 600;
}

.score-msg {
  margin-top: 6px;
  font-size: 12.5px;
  line-height: 1.7;
  color: var(--ink-500);
}

.score-meta {
  display: flex;
  gap: 34px;
  margin-top: 18px;
  padding-top: 16px;
  border-top: 1px dashed var(--line);
}

.score-meta > div {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.meta-label {
  font-size: 11.5px;
  color: var(--ink-400);
}

.meta-value {
  font-size: 13.5px;
  font-weight: 500;
}

.rule-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.rule-list li {
  display: flex;
  gap: 10px;
  align-items: flex-start;
}

.rule-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  margin-top: 7px;
  flex: 0 0 auto;
}

.rule-dot.is-good {
  background: var(--seat-free);
}

.rule-dot.is-bad {
  background: var(--seat-inuse);
}

.rule-dot.is-warn {
  background: var(--seat-booked);
}

.rule-dot.is-info {
  background: var(--brand-500);
}

.rule-list b {
  font-size: 13px;
  font-weight: 500;
}

.rule-list p {
  margin-top: 1px;
  font-size: 11.5px;
  line-height: 1.6;
  color: var(--ink-400);
}

.records {
  padding-bottom: 16px;
}

.type-select {
  width: 140px;
}

.deduct {
  color: var(--seat-inuse);
  font-weight: 500;
}

.cell-main {
  font-size: 13px;
}

.cell-sub {
  font-size: 11.5px;
  color: var(--ink-400);
  margin-top: 1px;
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
  .top-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .score-card {
    flex-direction: column;
    text-align: center;
    gap: 20px;
  }

  .score-meta {
    justify-content: center;
  }
}
</style>
