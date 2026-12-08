<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h1 class="page-title">个人中心</h1>
        <p class="page-sub">昵称、邮箱、手机号可以自己改，学号与角色由系统维护</p>
      </div>
    </div>

    <div class="layout">
      <section class="card profile-card">
        <div class="avatar">{{ store.initial }}</div>
        <div class="profile-name">{{ store.nickname }}</div>
        <div class="profile-no mono">{{ store.user?.studentNo }}</div>
        <span class="role-tag">{{ store.isAdmin ? '管理员' : '学生' }}</span>

        <div class="profile-stats">
          <div>
            <span>信用分</span>
            <b class="num" :style="{ color: store.creditScore >= 60 ? 'var(--seat-free)' : 'var(--seat-inuse)' }">
              {{ store.creditScore }}
            </b>
          </div>
          <div>
            <span>注册时间</span>
            <b>{{ store.user?.createTime ? store.user.createTime.slice(0, 10) : '—' }}</b>
          </div>
        </div>

        <el-button class="logout-btn" @click="handleLogout">退出登录</el-button>
      </section>

      <section class="card">
        <div class="card-head">
          <span class="section-title">资料设置</span>
          <span class="faint">修改后立即生效</span>
        </div>
        <div class="card-body">
          <el-form
            ref="formRef"
            :model="form"
            :rules="rules"
            label-width="86px"
            label-position="left"
            class="profile-form"
          >
            <el-form-item label="学号">
              <el-input :model-value="store.user?.studentNo" disabled />
            </el-form-item>
            <el-form-item label="角色">
              <el-input :model-value="store.isAdmin ? '管理员（ADMIN）' : '学生（STUDENT）'" disabled />
            </el-form-item>
            <el-form-item label="昵称" prop="nickname">
              <el-input v-model.trim="form.nickname" maxlength="20" show-word-limit />
            </el-form-item>
            <el-form-item label="邮箱" prop="email">
              <el-input v-model.trim="form.email" placeholder="用于接收预约提醒" clearable />
            </el-form-item>
            <el-form-item label="手机号" prop="phone">
              <el-input v-model.trim="form.phone" maxlength="11" placeholder="11 位手机号" clearable />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" :loading="saving" @click="save">保存修改</el-button>
              <el-button @click="reset">重置</el-button>
            </el-form-item>
          </el-form>
        </div>

        <div class="card-head">
          <span class="section-title">修改密码</span>
          <span class="faint">改完旧令牌立即失效，需要重新登录</span>
        </div>
        <div class="card-body">
          <el-form
            ref="pwdFormRef"
            :model="pwdForm"
            :rules="pwdRules"
            label-width="86px"
            label-position="left"
            class="profile-form"
          >
            <el-form-item label="原密码" prop="oldPassword">
              <el-input v-model="pwdForm.oldPassword" type="password" show-password autocomplete="current-password" />
            </el-form-item>
            <el-form-item label="新密码" prop="newPassword">
              <el-input v-model="pwdForm.newPassword" type="password" show-password autocomplete="new-password" placeholder="6-20 位" />
            </el-form-item>
            <el-form-item label="确认新密码" prop="confirmPassword">
              <el-input v-model="pwdForm.confirmPassword" type="password" show-password autocomplete="new-password" />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" :loading="pwdSaving" @click="changePassword">修改密码</el-button>
            </el-form-item>
          </el-form>
        </div>
      </section>
    </div>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { userApi } from '@/api'
import { useUserStore } from '@/stores/user'

const router = useRouter()
const store = useUserStore()

const formRef = ref()
const saving = ref(false)

const form = reactive({
  nickname: '',
  email: '',
  phone: ''
})

const rules = {
  nickname: [
    { required: true, message: '请输入昵称', trigger: 'blur' },
    { max: 20, message: '昵称最多 20 个字', trigger: 'blur' }
  ],
  email: [{ type: 'email', message: '邮箱格式不正确', trigger: 'blur' }],
  phone: [{ pattern: /^$|^1[3-9]\d{9}$/, message: '手机号格式不正确', trigger: 'blur' }]
}

onMounted(async () => {
  try {
    const user = await store.fetchMe()
    fill(user)
  } catch (e) {
    fill(store.user)
  }
})

function fill(user) {
  form.nickname = user?.nickname || ''
  form.email = user?.email || ''
  form.phone = user?.phone || ''
}

function reset() {
  fill(store.user)
  formRef.value?.clearValidate()
}

async function save() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return

  saving.value = true
  try {
    const res = await userApi.updateMe({
      nickname: form.nickname,
      email: form.email || null,
      phone: form.phone || null
    })
    store.setUser(res.data)
    ElMessage.success(res.message || '修改成功')
  } catch (e) {
    // 拦截器已提示
  } finally {
    saving.value = false
  }
}

const pwdFormRef = ref()
const pwdSaving = ref(false)

const pwdForm = reactive({
  oldPassword: '',
  newPassword: '',
  confirmPassword: ''
})

const pwdRules = {
  oldPassword: [{ required: true, message: '请输入原密码', trigger: 'blur' }],
  newPassword: [
    { required: true, message: '请输入新密码', trigger: 'blur' },
    { min: 6, max: 20, message: '密码长度需在 6-20 位之间', trigger: 'blur' }
  ],
  confirmPassword: [
    { required: true, message: '请再次输入新密码', trigger: 'blur' },
    {
      validator: (rule, value, callback) => {
        if (value !== pwdForm.newPassword) callback(new Error('两次输入的新密码不一致'))
        else callback()
      },
      trigger: 'blur'
    }
  ]
}

async function changePassword() {
  const valid = await pwdFormRef.value?.validate().catch(() => false)
  if (!valid) return

  pwdSaving.value = true
  try {
    await userApi.changePassword({
      oldPassword: pwdForm.oldPassword,
      newPassword: pwdForm.newPassword
    })
    ElMessage.success('密码已修改，请重新登录')
    // 后端已让旧令牌失效，本地清理后回登录页
    await store.logout()
    router.replace('/login')
  } catch (e) {
    // 拦截器已提示（如原密码不正确）
  } finally {
    pwdSaving.value = false
  }
}

async function handleLogout() {
  try {
    await ElMessageBox.confirm('退出后需要重新登录，确定退出吗？', '退出登录', {
      confirmButtonText: '退出',
      cancelButtonText: '再想想',
      type: 'warning'
    })
  } catch (e) {
    return
  }
  await store.logout()
  router.replace('/login')
}
</script>

<style scoped>
.layout {
  display: grid;
  grid-template-columns: 300px minmax(0, 1fr);
  gap: 16px;
  align-items: start;
  max-width: 980px;
}

.profile-card {
  padding: 26px 22px 22px;
  text-align: center;
}

.avatar {
  width: 64px;
  height: 64px;
  margin: 0 auto;
  border-radius: 20px;
  background: var(--brand-50);
  color: var(--brand-600);
  font-size: 26px;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: center;
}

.profile-name {
  margin-top: 12px;
  font-size: 17px;
  font-weight: 600;
}

.profile-no {
  margin-top: 2px;
  font-size: 12.5px;
  color: var(--ink-400);
}

.role-tag {
  display: inline-block;
  margin-top: 10px;
  padding: 2px 10px;
  border-radius: 999px;
  background: var(--brand-50);
  color: var(--brand-600);
  font-size: 11.5px;
}

.profile-stats {
  display: flex;
  margin-top: 22px;
  padding-top: 18px;
  border-top: 1px dashed var(--line);
}

.profile-stats > div {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.profile-stats span {
  font-size: 11.5px;
  color: var(--ink-400);
}

.profile-stats b {
  font-size: 14px;
  font-weight: 600;
}

.logout-btn {
  width: 100%;
  margin-top: 22px;
}

.profile-form {
  max-width: 460px;
}

@media (max-width: 860px) {
  .layout {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
