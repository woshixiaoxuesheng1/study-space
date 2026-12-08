<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h1 class="page-title">自习室管理</h1>
        <p class="page-sub">维护自习室基础信息与座位布局，删除前请确认没有进行中的预约</p>
      </div>
      <el-button type="primary" :icon="Plus" @click="openCreate">新增自习室</el-button>
    </div>

    <section class="card">
      <div class="toolbar">
        <el-input
          v-model="keyword"
          placeholder="搜索名称或楼栋"
          clearable
          class="search"
          @keyup.enter="reload"
          @clear="reload"
        >
          <template #prefix><el-icon><Search /></el-icon></template>
        </el-input>
        <el-select v-model="status" placeholder="全部状态" class="filter" @change="reload">
          <el-option label="全部状态" value="" />
          <el-option v-for="(conf, key) in ROOM_STATUS" :key="key" :label="conf.text" :value="key" />
        </el-select>
        <el-button :icon="Refresh" circle @click="load" />
      </div>

      <el-table :data="list" v-loading="loading" style="width: 100%">
        <el-table-column label="自习室" min-width="220">
          <template #default="{ row }">
            <div class="cell-main">{{ row.name }}</div>
            <div class="cell-sub">{{ row.description || '—' }}</div>
          </template>
        </el-table-column>
        <el-table-column label="位置" width="150">
          <template #default="{ row }">
            {{ row.building }}<span v-if="row.floor"> · {{ row.floor }}F</span>
          </template>
        </el-table-column>
        <el-table-column label="开放时间" width="150">
          <template #default="{ row }">
            <span class="mono">{{ row.openTime }} - {{ row.closeTime }}</span>
          </template>
        </el-table-column>
        <el-table-column label="座位" width="110">
          <template #default="{ row }">
            <span class="num seat-count">{{ row.seatCount }}</span> 个
          </template>
        </el-table-column>
        <el-table-column label="状态" width="110">
          <template #default="{ row }">
            <span class="tag" :style="{ color: ROOM_STATUS[row.status]?.color, background: ROOM_STATUS[row.status]?.bg }">
              {{ ROOM_STATUS[row.status]?.text || row.status }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="210" align="right">
          <template #default="{ row }">
            <el-button text type="primary" size="small" @click="openEdit(row)">编辑</el-button>
            <el-button text type="primary" size="small" @click="openSeats(row)">座位</el-button>
            <el-button text type="danger" size="small" @click="remove(row)">删除</el-button>
          </template>
        </el-table-column>
        <template #empty>
          <EmptyState title="还没有自习室" sub="点击右上角新增，先建房间再批量生成座位">
            <el-button type="primary" @click="openCreate">新增自习室</el-button>
          </EmptyState>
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

    <!-- 新增 / 编辑 -->
    <el-dialog v-model="formVisible" :title="editing ? '编辑自习室' : '新增自习室'" width="520px">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="92px" label-position="left">
        <el-form-item label="名称" prop="name">
          <el-input v-model.trim="form.name" maxlength="50" placeholder="如：图书馆三楼自习室" />
        </el-form-item>
        <div class="two-col">
          <el-form-item label="楼栋" prop="building" label-width="92px">
            <el-input v-model.trim="form.building" maxlength="50" placeholder="如：图书馆" />
          </el-form-item>
          <el-form-item label="楼层" prop="floor" label-width="64px">
            <el-input-number v-model="form.floor" :min="1" :max="100" controls-position="right" class="full" />
          </el-form-item>
        </div>
        <div class="two-col">
          <el-form-item label="开放时间" prop="openTime" label-width="92px">
            <el-time-picker
              v-model="form.openTime"
              format="HH:mm"
              value-format="HH:mm"
              placeholder="08:00"
              class="full"
            />
          </el-form-item>
          <el-form-item label="关闭时间" prop="closeTime" label-width="92px">
            <el-time-picker
              v-model="form.closeTime"
              format="HH:mm"
              value-format="HH:mm"
              placeholder="22:00"
              class="full"
            />
          </el-form-item>
        </div>
        <el-form-item label="状态" prop="status">
          <el-select v-model="form.status" class="full">
            <el-option v-for="(conf, key) in ROOM_STATUS" :key="key" :label="conf.text" :value="key" />
          </el-select>
        </el-form-item>
        <el-form-item label="备注" prop="description">
          <el-input
            v-model.trim="form.description"
            type="textarea"
            :rows="3"
            maxlength="255"
            show-word-limit
            placeholder="环境说明、注意事项等，会显示在学生端"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="formVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>

    <!-- 批量生成座位 -->
    <el-dialog v-model="seatsVisible" title="批量生成座位" width="440px">
      <p class="seat-tip">
        {{ currentRoom?.name }} 当前有 <b>{{ currentRoom?.seatCount }}</b> 个座位。
        按"行 × 列"重新生成后，原有座位会被整体替换（座位号规则 A01、A02 ……）。
      </p>
      <el-form :model="seatForm" label-width="72px" label-position="left">
        <el-form-item label="行数">
          <el-input-number v-model="seatForm.rows" :min="1" :max="26" controls-position="right" class="full" />
        </el-form-item>
        <el-form-item label="列数">
          <el-input-number v-model="seatForm.cols" :min="1" :max="30" controls-position="right" class="full" />
        </el-form-item>
        <el-form-item label="合计">
          <span class="seat-sum num">{{ seatForm.rows * seatForm.cols }} 个座位</span>
        </el-form-item>
      </el-form>
      <el-alert
        type="warning"
        :closable="false"
        show-icon
        title="已有预约记录的座位不能重建"
        description="若该自习室存在历史预约，接口会拒绝重建，避免把已有预约的座位号打乱。"
      />
      <template #footer>
        <el-button @click="seatsVisible = false">取消</el-button>
        <el-button type="primary" :loading="savingSeats" @click="saveSeats">生成座位</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Refresh, Search } from '@element-plus/icons-vue'
import EmptyState from '@/components/EmptyState.vue'
import { roomApi } from '@/api'
import { ROOM_STATUS } from '@/utils/constants'

const list = ref([])
const total = ref(0)
const page = ref(1)
const size = 10
const keyword = ref('')
const status = ref('')
const loading = ref(false)

const formVisible = ref(false)
const formRef = ref()
const saving = ref(false)
const editing = ref(null)
const form = reactive({
  name: '',
  building: '',
  floor: 1,
  openTime: '08:00',
  closeTime: '22:00',
  status: 'OPEN',
  description: ''
})

const seatsVisible = ref(false)
const savingSeats = ref(false)
const currentRoom = ref(null)
const seatForm = reactive({ rows: 5, cols: 6 })

const rules = {
  name: [{ required: true, message: '请输入自习室名称', trigger: 'blur' }],
  building: [{ required: true, message: '请输入楼栋', trigger: 'blur' }],
  floor: [{ required: true, message: '请输入楼层', trigger: 'change' }],
  openTime: [{ required: true, message: '请选择开放时间', trigger: 'change' }],
  closeTime: [{ required: true, message: '请选择关闭时间', trigger: 'change' }]
}

onMounted(load)

async function load() {
  loading.value = true
  try {
    const res = await roomApi.list({
      page: page.value,
      size,
      status: status.value || undefined,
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

function resetForm() {
  Object.assign(form, {
    name: '',
    building: '',
    floor: 1,
    openTime: '08:00',
    closeTime: '22:00',
    status: 'OPEN',
    description: ''
  })
  formRef.value?.clearValidate()
}

function openCreate() {
  editing.value = null
  resetForm()
  formVisible.value = true
}

function openEdit(row) {
  editing.value = row
  Object.assign(form, {
    name: row.name,
    building: row.building,
    floor: row.floor,
    openTime: row.openTime,
    closeTime: row.closeTime,
    status: row.status,
    description: row.description || ''
  })
  formVisible.value = true
}

async function save() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return

  saving.value = true
  try {
    const payload = { ...form }
    if (editing.value) {
      const res = await roomApi.update(editing.value.id, payload)
      ElMessage.success(res.message || '修改成功')
    } else {
      const res = await roomApi.create(payload)
      ElMessage.success(res.message || '新增成功')
    }
    formVisible.value = false
    await load()
  } catch (e) {
    // 拦截器已提示（同楼栋重名、时间不合法等）
  } finally {
    saving.value = false
  }
}

async function remove(row) {
  try {
    await ElMessageBox.confirm(
      `删除后该自习室及其座位将不可用，确定删除「${row.name}」吗？`,
      '删除自习室',
      { confirmButtonText: '确定删除', cancelButtonText: '取消', type: 'warning' }
    )
  } catch (e) {
    return
  }
  try {
    const res = await roomApi.remove(row.id)
    ElMessage.success(res.message || '删除成功')
    await load()
  } catch (e) {
    // 有进行中预约时接口会拒绝，提示已弹出
  }
}

function openSeats(row) {
  currentRoom.value = row
  seatForm.rows = Math.max(1, Math.min(26, Math.ceil(Math.sqrt(row.seatCount || 30))))
  seatForm.cols = Math.max(1, Math.min(30, Math.ceil((row.seatCount || 30) / seatForm.rows)))
  seatsVisible.value = true
}

async function saveSeats() {
  savingSeats.value = true
  try {
    const res = await roomApi.generateSeats(currentRoom.value.id, { ...seatForm })
    ElMessage.success(`已生成 ${res.data.seatCount} 个座位`)
    seatsVisible.value = false
    await load()
  } catch (e) {
    // 已有预约时会被拒绝
  } finally {
    savingSeats.value = false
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
}

.search {
  width: 240px;
}

.filter {
  width: 150px;
}

.cell-main {
  font-size: 13.5px;
  font-weight: 500;
}

.cell-sub {
  font-size: 11.5px;
  color: var(--ink-400);
  margin-top: 1px;
  display: -webkit-box;
  -webkit-line-clamp: 1;
  line-clamp: 1;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.seat-count {
  font-weight: 600;
  color: var(--brand-600);
}

.two-col {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.full {
  width: 100%;
}

.seat-tip {
  font-size: 13px;
  line-height: 1.75;
  color: var(--ink-500);
  margin-bottom: 16px;
}

.seat-tip b {
  color: var(--brand-600);
}

.seat-sum {
  font-size: 14px;
  font-weight: 600;
  color: var(--brand-600);
}
</style>
