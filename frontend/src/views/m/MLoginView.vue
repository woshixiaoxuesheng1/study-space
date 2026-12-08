<template>
  <div class="login-page">
    <div class="brand">
      <div class="brand-badge">
        <el-icon :size="22"><Reading /></el-icon>
      </div>
      <h1 class="brand-name">静园自习室</h1>
      <p class="brand-desc">校园自习室预约 · 选座 / 签到 / 信用分</p>
    </div>

    <div class="form-card">
      <div class="m-field">
        <label class="m-label">学号 / 工号</label>
        <input
          v-model.trim="form.studentNo"
          class="m-input"
          type="text"
          inputmode="text"
          autocomplete="username"
          placeholder="请输入学号"
          @keyup.enter="submit"
        />
      </div>

      <div class="m-field">
        <label class="m-label">密码</label>
        <div class="pwd-wrap">
          <input
            v-model="form.password"
            class="m-input"
            :type="showPwd ? 'text' : 'password'"
            autocomplete="current-password"
            placeholder="请输入密码"
            @keyup.enter="submit"
          />
          <button class="pwd-toggle" type="button" @click="showPwd = !showPwd">
            {{ showPwd ? '隐藏' : '显示' }}
          </button>
        </div>
      </div>

      <p v-if="error" class="m-error">{{ error }}</p>

      <button class="m-btn is-block login-btn" type="button" :disabled="loading" @click="submit">
        {{ loading ? '登录中…' : '登录' }}
      </button>

      <div class="form-foot">
        <span class="muted">还没有账号？</span>
        <router-link to="/m/register" class="link">注册</router-link>
      </div>
    </div>

    <div class="demo">
      <div class="demo-title">演示账号（点一下直接填入）</div>
      <div class="demo-list">
        <button
          v-for="item in demoAccounts"
          :key="item.studentNo"
          type="button"
          class="demo-item"
          @click="fill(item)"
        >
          <span class="demo-name">{{ item.label }}</span>
          <span class="demo-no mono">{{ item.studentNo }}</span>
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { Reading } from '@element-plus/icons-vue'
import { useUserStore } from '@/stores/user'

const router = useRouter()
const route = useRoute()
const store = useUserStore()

const form = reactive({ studentNo: '', password: '' })
const showPwd = ref(false)
const loading = ref(false)
const error = ref('')

const demoAccounts = [
  { label: '学生 · 张三', studentNo: '20230101001', password: '123456' },
  { label: '学生 · 王五', studentNo: '20230101003', password: '123456' },
  { label: '管理员', studentNo: 'A0001', password: '123456' }
]

function fill(item) {
  form.studentNo = item.studentNo
  form.password = item.password
  error.value = ''
}

// 从注册页跳过来会带上学号，省得再敲一遍
onMounted(() => {
  if (typeof route.query.studentNo === 'string') {
    form.studentNo = route.query.studentNo
  }
})

async function submit() {
  if (loading.value) return
  error.value = ''

  if (!form.studentNo) {
    error.value = '请输入学号'
    return
  }
  if (!form.password) {
    error.value = '请输入密码'
    return
  }

  loading.value = true
  try {
    await store.login({ studentNo: form.studentNo, password: form.password })
    if (store.isAdmin) {
      ElMessage.info('管理端请在电脑浏览器查看，已为你打开数据概览')
      router.replace('/admin/dashboard')
      return
    }
    const redirect = route.query.redirect
    router.replace(typeof redirect === 'string' && redirect.startsWith('/m') ? redirect : '/m/home')
  } catch (e) {
    error.value = e.message || '登录失败'
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.login-page {
  min-height: 100dvh;
  padding: 0 20px calc(28px + env(safe-area-inset-bottom));
  background: linear-gradient(180deg, #eaf2fb 0%, var(--page-bg) 46%);
}

.brand {
  padding: calc(58px + env(safe-area-inset-top)) 4px 26px;
}

.brand-badge {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 46px;
  height: 46px;
  border-radius: 14px;
  background: var(--brand-600);
  color: #fff;
  box-shadow: 0 8px 20px rgba(24, 95, 165, 0.28);
}

.brand-name {
  margin-top: 16px;
  font-size: 26px;
  font-weight: 650;
  letter-spacing: -0.4px;
  color: var(--ink-900);
}

.brand-desc {
  margin-top: 6px;
  font-size: 13px;
  color: var(--ink-500);
}

.form-card {
  padding: 20px 18px 18px;
  border-radius: 18px;
  background: #fff;
  border: 1px solid var(--line);
  box-shadow: 0 10px 28px rgba(16, 32, 46, 0.06);
}

.pwd-wrap {
  position: relative;
}

.pwd-wrap .m-input {
  padding-right: 58px;
}

.pwd-toggle {
  position: absolute;
  top: 0;
  right: 4px;
  height: 46px;
  padding: 0 12px;
  border: none;
  background: transparent;
  color: var(--brand-600);
  font-size: 12.5px;
  font-family: inherit;
  cursor: pointer;
}

.login-btn {
  margin-top: 6px;
}

.form-foot {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  margin-top: 16px;
  font-size: 13px;
}

.link {
  color: var(--brand-600);
  font-weight: 500;
}

.demo {
  margin-top: 22px;
}

.demo-title {
  margin-bottom: 8px;
  font-size: 12px;
  color: var(--ink-400);
  text-align: center;
}

.demo-list {
  display: grid;
  gap: 8px;
}

.demo-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  height: 42px;
  padding: 0 14px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.7);
  color: var(--ink-700);
  font-size: 13px;
  font-family: inherit;
  cursor: pointer;
}

.demo-item:active {
  background: #fff;
}

.demo-no {
  color: var(--ink-400);
  font-size: 12px;
}
</style>
