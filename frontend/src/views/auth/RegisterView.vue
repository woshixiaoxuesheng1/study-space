<template>
  <AuthShell>
    <div class="head">
      <h2 class="title">创建账号</h2>
      <p class="sub">学号即账号，注册后即可预约座位</p>
    </div>

    <el-form
      ref="formRef"
      :model="form"
      :rules="rules"
      label-position="top"
      size="large"
      @submit.prevent="onSubmit"
    >
      <el-form-item label="学号" prop="studentNo">
        <el-input v-model.trim="form.studentNo" placeholder="4-20 位字母或数字" clearable />
      </el-form-item>

      <el-form-item label="昵称" prop="nickname">
        <el-input v-model.trim="form.nickname" placeholder="同学怎么称呼你" maxlength="20" show-word-limit />
      </el-form-item>

      <div class="two-col">
        <el-form-item label="密码" prop="password">
          <el-input v-model="form.password" type="password" placeholder="6-20 位" show-password />
        </el-form-item>
        <el-form-item label="确认密码" prop="confirmPassword">
          <el-input v-model="form.confirmPassword" type="password" placeholder="再输一次" show-password />
        </el-form-item>
      </div>

      <el-form-item label="邮箱（选填）" prop="email">
        <el-input v-model.trim="form.email" placeholder="用于接收预约提醒" clearable />
      </el-form-item>

      <el-form-item label="手机号（选填）" prop="phone">
        <el-input v-model.trim="form.phone" placeholder="11 位手机号" maxlength="11" clearable />
      </el-form-item>

      <el-button type="primary" class="submit" size="large" :loading="loading" @click="onSubmit">
        注册
      </el-button>
    </el-form>

    <p class="switch">
      已有账号？<router-link to="/login" class="link">返回登录</router-link>
    </p>
  </AuthShell>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import AuthShell from '@/components/AuthShell.vue'
import { useUserStore } from '@/stores/user'

const router = useRouter()
const store = useUserStore()

const formRef = ref()
const loading = ref(false)

const form = reactive({
  studentNo: '',
  nickname: '',
  password: '',
  confirmPassword: '',
  email: '',
  phone: ''
})

// 校验规则与后端 RegisterRequest 的注解保持一致，避免前端放过、后端才报错
const rules = {
  studentNo: [
    { required: true, message: '请输入学号', trigger: 'blur' },
    { pattern: /^[A-Za-z0-9]{4,20}$/, message: '学号只能是 4-20 位字母或数字', trigger: 'blur' }
  ],
  nickname: [
    { required: true, message: '请输入昵称', trigger: 'blur' },
    { max: 20, message: '昵称最多 20 个字', trigger: 'blur' }
  ],
  password: [
    { required: true, message: '请输入密码', trigger: 'blur' },
    { min: 6, max: 20, message: '密码长度需在 6-20 位之间', trigger: 'blur' }
  ],
  confirmPassword: [
    { required: true, message: '请再输入一次密码', trigger: 'blur' },
    {
      validator: (rule, value, callback) => {
        if (value !== form.password) {
          callback(new Error('两次输入的密码不一致'))
        } else {
          callback()
        }
      },
      trigger: 'blur'
    }
  ],
  email: [{ type: 'email', message: '邮箱格式不正确', trigger: 'blur' }],
  phone: [{ pattern: /^$|^1[3-9]\d{9}$/, message: '手机号格式不正确', trigger: 'blur' }]
}

async function onSubmit() {
  if (loading.value) return
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return

  loading.value = true
  try {
    await store.register({
      studentNo: form.studentNo,
      nickname: form.nickname,
      password: form.password,
      email: form.email || null,
      phone: form.phone || null
    })
    ElMessage.success('注册成功，请登录')
    router.push({ path: '/login', query: { studentNo: form.studentNo } })
  } catch (e) {
    // 拦截器已提示
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.head {
  margin-bottom: 22px;
}

.title {
  font-size: 24px;
  font-weight: 600;
  letter-spacing: -0.3px;
}

.sub {
  margin-top: 6px;
  font-size: 13px;
  color: var(--ink-500);
}

.two-col {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.submit {
  width: 100%;
  margin-top: 4px;
  height: 44px;
  border-radius: 10px;
  font-size: 15px;
}

.switch {
  margin-top: 20px;
  font-size: 13px;
  color: var(--ink-500);
}

.link {
  color: var(--brand-600);
  font-weight: 500;
}

.link:hover {
  text-decoration: underline;
}
</style>
