<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h1 class="page-title">违约管理</h1>
        <p class="page-sub">撤销申诉通过的违约会返还信用分；线下违规可用手动扣分补记</p>
      </div>
      <el-button type="primary" :icon="Minus" @click="openManual()">手动扣分</el-button>
    </div>

    <section class="card">
      <div class="toolbar">
        <el-input
          v-model="keyword"
          placeholder="搜索学号或昵称"
          clearable
          class="search"
          @keyup.enter="reload"
          @clear="reload"
        >
          <template #prefix><el-icon><Search /></el-icon></template>
        </el-input>
        <el-select v-model="type" placeholder="全部类型" class="filter" @change="reload">
          <el-option label="全部类型" value="" />
          <el-option v-for="(conf, key) in VIOLATION_TYPE" :key="key" :label="conf.text" :value="key" />
        </el-select>
        <el-select v-model="revoked" placeholder="全部状态" class="filter" @change="reload">
          <el-option label="全部状态" value="" />
          <el-option label="生效中" value="0" />
          <el-option label="已撤销" value="1" />
        </el-select>
        <el-button :icon="Refresh" circle @click="load" />
      </div>

      <el-table :data="list" v-loading="loading" style="width: 100%">
        <el-table-column label="学生" width="150">
          <template #default="{ row }">
            <div class="cell-main">{{ row.userName || '—' }}</div>
            <div class="cell-sub mono">{{ row.studentNo || '—' }}</div>
          </template>
        </el-table-column>
        <el-table-column label="类型" width="130">
          <template #default="{ row }">
            <span class="tag" :style="{ color: VIOLATION_TYPE[row.type]?.color, background: VIOLATION_TYPE[row.type]?.bg }">
              {{ row.typeText }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="扣分" width="76">
          <template #default="{ row }">
            <span class="deduct num">-{{ row.deductScore }}</span>
          </template>
        </el-table-column>
        <el-table-column label="关联预约" min-width="180">
          <template #default="{ row }">
            <div v-if="row.bookingNo" class="cell-main">{{ row.roomName }} · {{ row.seatNo }}</div>
            <span v-else class="faint">无关联预约</span>
            <div v-if="row.bookingTime" class="cell-sub">{{ row.bookingTime }}</div>
          </template>
        </el-table-column>
        <el-table-column label="发生时间" width="130">
          <template #default="{ row }">
            <span class="mono">{{ shortDateTime(row.happenTime) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="说明" min-width="150" show-overflow-tooltip>
          <template #default="{ row }">{{ row.reason || '—' }}</template>
        </el-table-column>
        <el-table-column label="状态" width="92">
          <template #default="{ row }">
            <span v-if="row.revoked" class="tag tag-revoked">已撤销</span>
            <span v-else class="tag tag-active">生效中</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="170" align="right">
          <template #default="{ row }">
            <el-button
              v-if="!row.revoked"
              text
              type="primary"
              size="small"
              @click="openRevoke(row)"
            >
              撤销
            </el-button>
            <el-button text size="small" @click="openManual(row)">再扣分</el-button>
          </template>
        </el-table-column>
        <template #empty>
          <EmptyState title="没有符合条件的违约记录" sub="换个筛选条件试试" />
        </template>
      </el-table>

      <el-pagination
        v-if="total > size"
        v-model:current-page="page"
        :page-size="size"
        :total="total"
        layout="prev, pager, next"
        @current-change="load"
      />
    </section>

    <!-- 撤销违约 -->
    <el-dialog v-model="revokeVisible" title="撤销违约记录" width="460px">
      <p class="dialog-tip">
        撤销后该条记录标记为已撤销，扣掉的
        <b>{{ current?.deductScore }}</b> 分会返还给 {{ current?.userName }}。
      </p>
      <el-input
        v-model="revokeReason"
        type="textarea"
        :rows="3"
        maxlength="200"
        show-word-limit
        placeholder="撤销原因，如：申诉通过，当天有课已提前报备"
      />
      <template #footer>
        <el-button @click="revokeVisible = false">取消</el-button>
        <el-button type="primary" :loading="revoking" @click="submitRevoke">确认撤销</el-button>
      </template>
    </el-dialog>

    <!-- 手动扣分 -->
    <el-dialog v-model="manualVisible" title="手动扣分" width="500px">
      <p class="dialog-tip">
        用于系统记不到的线下违规（代人签到、占座不来等）。被扣分的学生 id 可从违约记录里"再扣分"带入。
      </p>
      <el-form ref="manualRef" :model="manual" :rules="manualRules" label-width="92px" label-position="left">
        <el-form-item label="学生 id" prop="userId">
          <el-input-number v-model="manual.userId" :min="1" :controls="false" class="full" placeholder="学生用户 id" />
        </el-form-item>
        <el-form-item label="扣分" prop="points">
          <el-input-number v-model="manual.points" :min="1" :max="100" controls-position="right" class="full" />
        </el-form-item>
        <el-form-item label="发生时间">
          <el-date-picker
            v-model="manual.happenTime"
            type="datetime"
            format="YYYY-MM-DD HH:mm:ss"
            value-format="YYYY-MM-DD HH:mm:ss"
            placeholder="不填则记为当前时间"
            class="full"
          />
        </el-form-item>
        <el-form-item label="原因" prop="reason">
          <el-input
            v-model.trim="manual.reason"
            type="textarea"
            :rows="3"
            maxlength="255"
            show-word-limit
            placeholder="会原样展示给学生，请写清楚"
          />
        </el-form-item>
      </el-form>
      <el-alert
        v-if="manualUserHint"
        type="info"
        :closable="false"
        show-icon
        :title="manualUserHint"
      />
      <template #footer>
        <el-button @click="manualVisible = false">取消</el-button>
        <el-button type="primary" :loading="manualSaving" @click="submitManual">确认扣分</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { Minus, Refresh, Search } from '@element-plus/icons-vue'
import EmptyState from '@/components/EmptyState.vue'
import { violationApi } from '@/api'
import { VIOLATION_TYPE } from '@/utils/constants'
import { shortDateTime } from '@/utils/format'

const list = ref([])
const total = ref(0)
const page = ref(1)
const size = 10
const keyword = ref('')
const type = ref('')
const revoked = ref('')
const loading = ref(false)

const revokeVisible = ref(false)
const revoking = ref(false)
const current = ref(null)
const revokeReason = ref('')

const manualVisible = ref(false)
const manualSaving = ref(false)
const manualRef = ref()
const manual = reactive({ userId: null, points: 10, reason: '', happenTime: '' })
const manualUserHint = ref('')

const manualRules = {
  userId: [{ required: true, message: '请填写学生 id', trigger: 'change' }],
  points: [{ required: true, message: '请填写扣分', trigger: 'change' }],
  reason: [{ required: true, message: '请填写扣分原因', trigger: 'blur' }]
}

const manualUserId = computed(() => manual.userId)

onMounted(load)

async function load() {
  loading.value = true
  try {
    const res = await violationApi.list({
      page: page.value,
      size,
      type: type.value || undefined,
      revoked: revoked.value === '' ? undefined : Number(revoked.value),
      keyword: keyword.value || undefined
    })
    list.value = res.data.list || []
    total.value = res.data.total || 0
  } catch (e) {
    list.value = []
  } finally {
    loading.value = false
  }
}

function reload() {
  page.value = 1
  load()
}

function openRevoke(row) {
  current.value = row
  revokeReason.value = ''
  revokeVisible.value = true
}

async function submitRevoke() {
  revoking.value = true
  try {
    const res = await violationApi.revoke(current.value.id, revokeReason.value || null)
    ElMessage.success(res.message || '撤销成功')
    revokeVisible.value = false
    await load()
  } catch (e) {
    // 拦截器已提示
  } finally {
    revoking.value = false
  }
}

function openManual(row) {
  manual.userId = row?.userId || null
  manual.points = 10
  manual.reason = ''
  manual.happenTime = ''
  manualUserHint.value = row
    ? `将为 ${row.userName || '该学生'}（${row.studentNo || row.userId}）扣分`
    : '提示：学生 id 在学生注册时生成，可在违约记录的"再扣分"里自动带入'
  manualVisible.value = true
  manualRef.value?.clearValidate()
}

async function submitManual() {
  const valid = await manualRef.value?.validate().catch(() => false)
  if (!valid) return

  manualSaving.value = true
  try {
    const res = await violationApi.manualDeduct({
      userId: manualUserId.value,
      points: manual.points,
      reason: manual.reason,
      happenTime: manual.happenTime || null
    })
    ElMessage.success(res.message || '扣分成功')
    manualVisible.value = false
    await load()
  } catch (e) {
    // 拦截器已提示
  } finally {
    manualSaving.value = false
  }
}
</script>

<style scoped>
.toolbar {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 16px 22px;
  border-bottom: 1px solid var(--line-soft);
  flex-wrap: wrap;
}

.search {
  width: 220px;
}

.filter {
  width: 140px;
}

.cell-main {
  font-size: 13px;
  font-weight: 500;
}

.cell-sub {
  font-size: 11.5px;
  color: var(--ink-400);
  margin-top: 1px;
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

.dialog-tip {
  font-size: 12.5px;
  line-height: 1.75;
  color: var(--ink-500);
  margin-bottom: 14px;
}

.dialog-tip b {
  color: var(--brand-600);
}

.full {
  width: 100%;
}
</style>
