<template>
  <div class="m-page is-plain">
    <MNavBar title="注册账号" to="/m/login" />

    <p class="tip">用学号注册，注册后即可选座预约</p>

    <div class="m-card">
      <div class="m-field">
        <label class="m-label">学号</label>
        <input v-model.trim="form.studentNo" class="m-input" placeholder="4-20 位字母或数字" />
      </div>

      <div class="m-field">
        <label class="m-label">昵称</label>
        <input v-model.trim="form.nickname" class="m-input" placeholder="显示在签到记录里的名字" maxlength="20" />
      </div>

      <div class="m-field">
        <label class="m-label">密码</label>
        <input v-model="form.password" class="m-input" type="password" placeholder="6-20 位" />
      </div>

      <div class="m-field">
        <label class="m-label">确认密码</label>
        <input v-model="form.confirmPassword" class="m-input" type="password" placeholder="再输入一次" />
      </div>

      <div class="m-field">
        <label class="m-label">邮箱（选填）</label>
        <input v-model.trim="form.email" class="m-input" type="email" inputmode="email" placeholder="用于接收预约提醒" />
      </div>

      <div class="m-field" style="margin-bottom: 0">
        <label class="m-label">手机号（选填）</label>
        <input v-model.trim="form.phone" class="m-input" type="tel" inputmode="numeric" placeholder="11 位手机号" maxlength="11" />
      </div>

      <p v-if="error" class="m-error">{{ error }}</p>
    </div>

    <button class="m-btn is-block submit" type="button" :disabled="loading" @click="submit">
      {{ loading ? '提交中…' : '注册' }}
    </button>
  </div>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import MNavBar from '@/components/m/MNavBar.vue'
import { useUserStore } from '@/stores/user'

const router = useRouter()
const store = useUserStore()

const form = reactive({
  studentNo: '',
  nickname: '',
  password: '',
  confirmPassword: '',
  email: '',
  phone: ''
})

const loading = ref(false)
const error = ref('')

/** 校验规则与后端 RegisterRequest 的注解保持一致，避免前端放过、后端才报错 */
function validate() {
  if (!/^[A-Za-z0-9]{4,20}$/.test(form.studentNo)) return '学号只能是 4-20 位字母或数字'
  if (!form.nickname || form.nickname.length > 20) return '请输入昵称（最多 20 个字）'
  if (form.password.length < 6 || form.password.length > 20) return '密码长度需在 6-20 位之间'
  if (form.password !== form.confirmPassword) return '两次输入的密码不一致'
  if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) return '邮箱格式不正确'
  if (form.phone && !/^1[3-9]\d{9}$/.test(form.phone)) return '手机号格式不正确'
  return ''
}

async function submit() {
  if (loading.value) return
  error.value = validate()
  if (error.value) return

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
    router.replace({ path: '/m/login', query: { studentNo: form.studentNo } })
  } catch (e) {
    error.value = e.message || '注册失败'
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.tip {
  margin: 4px 2px 12px;
  font-size: 12.5px;
  color: var(--ink-500);
}

.submit {
  margin-top: 16px;
}
</style>
