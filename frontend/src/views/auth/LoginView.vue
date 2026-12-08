<template>
  <AuthShell>
    <div class="head">
      <h2 class="title">欢迎回来</h2>
      <p class="sub">使用学号和密码登录，未注册请先创建账号</p>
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
        <el-input v-model.trim="form.studentNo" placeholder="请输入学号" clearable>
          <template #prefix>
            <el-icon><User /></el-icon>
          </template>
        </el-input>
      </el-form-item>

      <el-form-item label="密码" prop="password">
        <el-input
          v-model="form.password"
          type="password"
          placeholder="请输入密码"
          show-password
          @keyup.enter="onSubmit"
        >
          <template #prefix>
            <el-icon><Lock /></el-icon>
          </template>
        </el-input>
      </el-form-item>

      <el-button
        type="primary"
        class="submit"
        size="large"
        :loading="loading"
        @click="onSubmit"
      >
        登录
      </el-button>
    </el-form>

    <div class="demo">
      <div class="demo-title">演示账号（点击填入）</div>
      <div class="demo-list">
        <button
          v-for="item in demos"
          :key="item.studentNo"
          type="button"
          class="demo-chip"
          @click="fill(item)"
        >
          <span class="demo-role" :class="item.role === 'ADMIN' ? 'is-admin' : ''">
            {{ item.role === 'ADMIN' ? '管理员' : '学生' }}
          </span>
          <span class="mono">{{ item.studentNo }}</span>
          <span class="demo-name">{{ item.label }}</span>
        </button>
      </div>
    </div>

    <p class="switch">
      还没有账号？<router-link to="/register" class="link">立即注册</router-link>
    </p>
  </AuthShell>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { Lock, User } from '@element-plus/icons-vue'
import AuthShell from '@/components/AuthShell.vue'
import { useUserStore } from '@/stores/user'

const route = useRoute()
const router = useRouter()
const store = useUserStore()

const formRef = ref()
const loading = ref(false)

const form = reactive({
  studentNo: '',
  password: ''
})

const rules = {
  studentNo: [{ required: true, message: '请输入学号', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }]
}

// 与 init.sql 里的初始化账号对应，答辩演示时点一下就能切换角色
const demos = [
  { studentNo: '20230101001', password: '123456', label: '张三', role: 'STUDENT' },
  { studentNo: '20230101002', password: '123456', label: '李四', role: 'STUDENT' },
  { studentNo: '20230101003', password: '123456', label: '王五（禁约中）', role: 'STUDENT' },
  { studentNo: 'A0001', password: '123456', label: '系统管理员', role: 'ADMIN' }
]

function fill(item) {
  form.studentNo = item.studentNo
  form.password = item.password
}

// 从注册页跳过来时带上刚注册的学号，省得再输一次
onMounted(() => {
  if (route.query.studentNo) {
    form.studentNo = String(route.query.studentNo)
  }
})

async function onSubmit() {
  if (loading.value) return
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return

  loading.value = true
  try {
    const res = await store.login({ ...form })
    ElMessage.success(res.message || '登录成功')
    const redirect = route.query.redirect
    if (redirect) {
      router.replace(String(redirect))
    } else {
      router.replace(store.isAdmin ? '/admin/dashboard' : '/home')
    }
  } catch (e) {
    // 错误提示已经在请求拦截器里统一弹过
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.head {
  margin-bottom: 26px;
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

.submit {
  width: 100%;
  margin-top: 6px;
  height: 44px;
  border-radius: 10px;
  font-size: 15px;
}

.demo {
  margin-top: 26px;
  padding: 14px 16px;
  border-radius: var(--radius-md);
  background: #f7fafd;
  border: 1px dashed #d8e4f0;
}

.demo-title {
  font-size: 12px;
  color: var(--ink-400);
  margin-bottom: 9px;
}

.demo-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.demo-chip {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 7px 9px;
  border: 1px solid transparent;
  border-radius: 8px;
  background: #fff;
  cursor: pointer;
  font-family: inherit;
  font-size: 12.5px;
  color: var(--ink-700);
  text-align: left;
  transition: border-color 0.15s ease, background 0.15s ease;
}

.demo-chip:hover {
  border-color: #c5dcf0;
  background: #fbfdff;
}

.demo-role {
  padding: 1px 6px;
  border-radius: 5px;
  background: var(--seat-free-bg);
  color: #0f6e56;
  font-size: 11px;
}

.demo-role.is-admin {
  background: var(--brand-50);
  color: var(--brand-600);
}

.demo-name {
  margin-left: auto;
  color: var(--ink-400);
  font-size: 12px;
}

.switch {
  margin-top: 22px;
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
