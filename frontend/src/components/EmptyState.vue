<template>
  <div class="empty">
    <div class="empty-icon">
      <el-icon :size="24"><component :is="icon" /></el-icon>
    </div>
    <div class="empty-title">{{ title }}</div>
    <div v-if="sub" class="empty-sub">{{ sub }}</div>
    <div v-if="$slots.default" class="empty-action">
      <slot />
    </div>
  </div>
</template>

<script setup>
import { Box } from '@element-plus/icons-vue'

defineProps({
  title: { type: String, default: '暂无数据' },
  sub: { type: String, default: '' },
  icon: { type: [Object, Function], default: Box }
})
</script>

<style scoped>
.empty {
  padding: 56px 20px;
  text-align: center;
}

.empty-icon {
  width: 52px;
  height: 52px;
  margin: 0 auto;
  border-radius: 16px;
  background: #f3f7fb;
  color: var(--ink-300);
  display: flex;
  align-items: center;
  justify-content: center;
}

.empty-title {
  margin-top: 14px;
  font-size: 14px;
  font-weight: 500;
  color: var(--ink-700);
}

.empty-sub {
  margin-top: 5px;
  font-size: 12.5px;
  color: var(--ink-400);
}

.empty-action {
  margin-top: 16px;
}
</style>
