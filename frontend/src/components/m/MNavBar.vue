<template>
  <div class="m-navbar">
    <button v-if="back" class="m-navbar-back" type="button" @click="onBack">
      <el-icon :size="18"><ArrowLeft /></el-icon>
    </button>
    <div class="m-navbar-title">{{ title }}</div>
    <slot name="right" />
  </div>
</template>

<script setup>
import { useRouter } from 'vue-router'
import { ArrowLeft } from '@element-plus/icons-vue'

/**
 * 移动端导航条
 * <p>返回按钮优先回传 to（例如从选座页回列表，不希望退回上一步的表单中间态），
 * 没给 to 就走浏览器历史。</p>
 */
const props = defineProps({
  title: { type: String, default: '' },
  back: { type: Boolean, default: true },
  to: { type: [String, Object], default: '' }
})

const emit = defineEmits(['back'])
const router = useRouter()

function onBack() {
  emit('back')
  if (props.to) {
    router.replace(props.to)
  } else if (window.history.length > 1) {
    router.back()
  } else {
    router.replace('/m/home')
  }
}
</script>
