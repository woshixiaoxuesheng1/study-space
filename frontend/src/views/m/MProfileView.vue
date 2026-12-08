<template>
  <div class="m-page">
    <div class="profile-head">
      <div class="avatar">{{ store.initial }}</div>
      <div class="head-info">
        <div class="name">{{ store.nickname }}</div>
        <div class="no mono">{{ user?.studentNo || '—' }}</div>
      </div>
      <span class="role-tag">{{ user?.role === 'ADMIN' ? '管理员' : '学生' }}</span>
    </div>

    <div class="stats">
      <router-link to="/m/credit" class="stat">
        <span class="stat-value num" :style="{ color: creditColor }">{{ user?.creditScore ?? '—' }}</span>
        <span class="stat-label">信用分</span>
      </router-link>
      <router-link to="/m/bookings" class="stat">
        <span class="stat-value num">{{ pendingCount }}</span>
        <span class="stat-label">待签到</span>
      </router-link>
      <router-link to="/m/notifications" class="stat">
        <span class="stat-value num">{{ store.unread }}</span>
        <span class="stat-label">未读消息</span>
      </router-link>
    </div>

    <div class="m-card menu-card">
      <button class="menu-item" type="button" @click="openEdit">
        <span class="menu-left">
          <el-icon :size="17"><User /></el-icon>
          编辑资料
        </span>
        <el-icon :size="14" class="menu-arrow"><ArrowRight /></el-icon>
      </button>
      <button class="menu-item" type="button" @click="openPassword">
        <span class="menu-left">
          <el-icon :size="17"><Lock /></el-icon>
          修改密码
        </span>
        <el-icon :size="14" class="menu-arrow"><ArrowRight /></el-icon>
      </button>
      <router-link to="/m/credit" class="menu-item">
        <span class="menu-left">
          <el-icon :size="17"><Medal /></el-icon>
          信用分与违约记录
        </span>
        <el-icon :size="14" class="menu-arrow"><ArrowRight /></el-icon>
      </router-link>
      <router-link to="/m/notifications" class="menu-item">
        <span class="menu-left">
          <el-icon :size="17"><Bell /></el-icon>
          消息通知
        </span>
        <span class="menu-tail">
          <span v-if="store.unread" class="tail-badge">{{ store.unread }}</span>
          <el-icon :size="14" class="menu-arrow"><ArrowRight /></el-icon>
        </span>
      </router-link>
    </div>

    <div class="m-card menu-card">
      <div class="m-row">
        <span class="m-row-label">手机号</span>
        <span class="m-row-value">{{ user?.phone || '未绑定' }}</span>
      </div>
      <div class="m-row">
        <span class="m-row-label">邮箱</span>
        <span class="m-row-value">{{ user?.email || '未绑定' }}</span>
      </div>
      <div class="m-row">
        <span class="m-row-label">注册时间</span>
        <span class="m-row-value mono">{{ (user?.createTime || '').slice(0, 10) || '—' }}</span>
      </div>
    </div>

    <button class="logout" type="button" @click="askLogout">退出登录</button>

    <p class="foot-note">
      静园自习室 · 校园自习室预约系统<br />
      <button class="pc-link" type="button" @click="switchToPc">切换到电脑版</button>
    </p>

    <MSheet v-model="editSheet" title="编辑资料">
      <div class="m-field">
        <label class="m-label">昵称</label>
        <input v-model.trim="form.nickname" class="m-input" maxlength="20" placeholder="最多 20 个字" />
      </div>
      <div class="m-field">
        <label class="m-label">邮箱</label>
        <input v-model.trim="form.email" class="m-input" type="email" inputmode="email" placeholder="接收预约提醒" />
      </div>
      <div class="m-field" style="margin-bottom: 0">
        <label class="m-label">手机号</label>
        <input v-model.trim="form.phone" class="m-input" type="tel" inputmode="numeric" maxlength="11" placeholder="11 位手机号" />
      </div>
      <p v-if="formError" class="m-error">{{ formError }}</p>
      <template #footer>
        <div class="sheet-actions">
          <button class="m-btn is-ghost" type="button" @click="editSheet = false">取消</button>
          <button class="m-btn" type="button" :disabled="saving" @click="save">
            {{ saving ? '保存中…' : '保存' }}
          </button>
        </div>
      </template>
    </MSheet>

    <MSheet v-model="pwdSheet" title="修改密码">
      <div class="m-field">
        <label class="m-label">原密码</label>
        <input v-model="pwdForm.oldPassword" class="m-input" type="password" autocomplete="current-password" placeholder="输入当前密码" />
      </div>
      <div class="m-field">
        <label class="m-label">新密码</label>
        <input v-model="pwdForm.newPassword" class="m-input" type="password" autocomplete="new-password" placeholder="6-20 位" />
      </div>
      <div class="m-field" style="margin-bottom: 0">
        <label class="m-label">确认新密码</label>
        <input v-model="pwdForm.confirmPassword" class="m-input" type="password" autocomplete="new-password" placeholder="再输入一次新密码" />
      </div>
      <p class="sheet-tip" style="margin-top: 10px">修改成功后旧令牌立即失效，需要重新登录。</p>
      <p v-if="pwdError" class="m-error">{{ pwdError }}</p>
      <template #footer>
        <div class="sheet-actions">
          <button class="m-btn is-ghost" type="button" @click="pwdSheet = false">取消</button>
          <button class="m-btn" type="button" :disabled="pwdSaving" @click="changePassword">
            {{ pwdSaving ? '提交中…' : '确认修改' }}
          </button>
        </div>
      </template>
    </MSheet>

    <MSheet v-model="logoutSheet" title="退出登录？">
      <p class="sheet-tip">退出后需要重新输入学号和密码才能继续预约。</p>
      <template #footer>
        <div class="sheet-actions">
          <button class="m-btn is-ghost" type="button" @click="logoutSheet = false">取消</button>
          <button class="m-btn is-danger" type="button" :disabled="loggingOut" @click="doLogout">
            {{ loggingOut ? '退出中…' : '退出登录' }}
          </button>
        </div>
      </template>
    </MSheet>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { ArrowRight, Bell, Lock, Medal, User } from '@element-plus/icons-vue'
import MSheet from '@/components/m/MSheet.vue'
import { bookingApi, userApi } from '@/api'
import { useUserStore } from '@/stores/user'
import { BOOKING_RULE } from '@/utils/constants'
import { setViewMode } from '@/utils/viewMode'

const router = useRouter()
const store = useUserStore()

const pendingCount = ref('—')
const editSheet = ref(false)
const logoutSheet = ref(false)
const saving = ref(false)
const loggingOut = ref(false)
const formError = ref('')

const form = reactive({ nickname: '', email: '', phone: '' })

const user = computed(() => store.user)

const creditColor = computed(() => {
  const score = store.creditScore
  if (score < BOOKING_RULE.creditLimit) return '#a32d2d'
  if (score < 80) return '#ba7517'
  return '#1d9e75'
})

onMounted(async () => {
  store.fetchMe().catch(() => {})
  loadPending()
})

async function loadPending() {
  try {
    const res = await bookingApi.list({ page: 1, size: 1, status: 'PENDING_CHECKIN' })
    pendingCount.value = res.data.total ?? 0
  } catch (e) {
    pendingCount.value = '—'
  }
}

function openEdit() {
  form.nickname = user.value?.nickname || ''
  form.email = user.value?.email || ''
  form.phone = user.value?.phone || ''
  formError.value = ''
  editSheet.value = true
}

async function save() {
  if (saving.value) return
  formError.value = ''

  if (!form.nickname) {
    formError.value = '昵称不能为空'
    return
  }
  if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
    formError.value = '邮箱格式不正确'
    return
  }
  if (form.phone && !/^1[3-9]\d{9}$/.test(form.phone)) {
    formError.value = '手机号格式不正确'
    return
  }

  saving.value = true
  try {
    const res = await userApi.updateMe({
      nickname: form.nickname,
      email: form.email || null,
      phone: form.phone || null
    })
    store.setUser(res.data)
    ElMessage.success('资料已更新')
    editSheet.value = false
  } catch (e) {
    formError.value = e.message || '保存失败'
  } finally {
    saving.value = false
  }
}

const pwdSheet = ref(false)
const pwdSaving = ref(false)
const pwdError = ref('')
const pwdForm = reactive({ oldPassword: '', newPassword: '', confirmPassword: '' })

function openPassword() {
  pwdForm.oldPassword = ''
  pwdForm.newPassword = ''
  pwdForm.confirmPassword = ''
  pwdError.value = ''
  pwdSheet.value = true
}

async function changePassword() {
  if (pwdSaving.value) return
  pwdError.value = ''

  if (!pwdForm.oldPassword) {
    pwdError.value = '请输入原密码'
    return
  }
  if (pwdForm.newPassword.length < 6 || pwdForm.newPassword.length > 20) {
    pwdError.value = '新密码长度需在 6-20 位之间'
    return
  }
  if (pwdForm.newPassword !== pwdForm.confirmPassword) {
    pwdError.value = '两次输入的新密码不一致'
    return
  }

  pwdSaving.value = true
  try {
    await userApi.changePassword({
      oldPassword: pwdForm.oldPassword,
      newPassword: pwdForm.newPassword
    })
    pwdSheet.value = false
    ElMessage.success('密码已修改，请重新登录')
    // 后端已让旧令牌失效，本地清理后回登录页
    await store.logout()
    router.replace('/m/login')
  } catch (e) {
    pwdError.value = e.message || '修改失败'
  } finally {
    pwdSaving.value = false
  }
}

function askLogout() {
  logoutSheet.value = true
}

async function doLogout() {
  loggingOut.value = true
  try {
    await store.logout()
    router.replace('/m/login')
  } finally {
    loggingOut.value = false
  }
}

/** 记住"电脑版"选择，否则守卫会按屏幕宽度又把人送回 /m */
function switchToPc() {
  setViewMode('pc')
  router.replace('/home')
}
</script>

<style scoped>
.profile-head {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: calc(26px + env(safe-area-inset-top)) 4px 18px;
}

.avatar {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 54px;
  height: 54px;
  border-radius: 18px;
  background: linear-gradient(135deg, var(--brand-500), var(--brand-800));
  color: #fff;
  font-size: 22px;
  font-weight: 600;
  box-shadow: 0 8px 18px rgba(24, 95, 165, 0.24);
}

.head-info {
  flex: 1;
  min-width: 0;
}

.name {
  font-size: 19px;
  font-weight: 650;
  color: var(--ink-900);
  letter-spacing: -0.2px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.no {
  margin-top: 2px;
  font-size: 12px;
  color: var(--ink-400);
}

.role-tag {
  flex: 0 0 auto;
  height: 22px;
  padding: 0 9px;
  border-radius: 999px;
  background: var(--brand-50);
  color: var(--brand-600);
  font-size: 11.5px;
  line-height: 22px;
}

/* ---------- 三格统计 ---------- */
.stats {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}

.stat {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 12px 6px 10px;
  border: 1px solid var(--line);
  border-radius: 14px;
  background: #fff;
}

.stat-value {
  font-size: 20px;
  font-weight: 650;
  color: var(--ink-900);
  line-height: 1.2;
}

.stat-label {
  font-size: 11.5px;
  color: var(--ink-400);
}

/* ---------- 菜单 ---------- */
.menu-card {
  padding: 4px 16px;
}

.menu-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  width: 100%;
  min-height: 50px;
  padding: 0;
  border: none;
  background: transparent;
  color: var(--ink-900);
  font-size: 14px;
  font-family: inherit;
  cursor: pointer;
}

.menu-item + .menu-item {
  border-top: 1px solid var(--line-soft);
}

.menu-left {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  color: var(--ink-900);
}

.menu-left .el-icon {
  color: var(--ink-400);
}

.menu-tail {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.tail-badge {
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 999px;
  background: var(--seat-inuse);
  color: #fff;
  font-size: 10.5px;
  line-height: 18px;
  text-align: center;
}

.menu-arrow {
  color: var(--ink-300);
}

.logout {
  width: 100%;
  height: 46px;
  margin-top: 18px;
  border: 1px solid #f1cccc;
  border-radius: 12px;
  background: #fff;
  color: var(--seat-inuse);
  font-size: 14.5px;
  font-weight: 500;
  font-family: inherit;
  cursor: pointer;
}

.foot-note {
  margin-top: 20px;
  padding-bottom: 8px;
  font-size: 11.5px;
  color: var(--ink-300);
  text-align: center;
  line-height: 1.8;
}

.pc-link {
  padding: 0;
  border: none;
  background: transparent;
  color: var(--brand-500);
  font-family: inherit;
  font-size: inherit;
  text-decoration: underline;
  cursor: pointer;
}

.sheet-tip {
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
</style>
