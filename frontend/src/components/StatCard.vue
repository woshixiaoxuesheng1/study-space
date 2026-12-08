<template>
  <div class="stat-card">
    <div class="stat-top">
      <span class="stat-label">{{ label }}</span>
      <span v-if="icon" class="stat-icon" :class="`tone-${tone}`">
        <el-icon :size="15"><component :is="icon" /></el-icon>
      </span>
    </div>
    <div class="stat-value num" :class="`tone-${tone}`">
      {{ value }}<span v-if="unit" class="stat-unit">{{ unit }}</span>
    </div>
    <div v-if="hint" class="stat-hint">{{ hint }}</div>
  </div>
</template>

<script setup>
defineProps({
  label: { type: String, required: true },
  value: { type: [String, Number], default: 0 },
  unit: { type: String, default: '' },
  hint: { type: String, default: '' },
  tone: { type: String, default: 'default' },
  icon: { type: [Object, Function], default: null }
})
</script>

<style scoped>
.stat-card {
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  padding: 15px 18px 16px;
  box-shadow: var(--shadow-1);
}

.stat-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.stat-icon {
  width: 26px;
  height: 26px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--brand-50);
  color: var(--brand-600);
}

.stat-icon.tone-success {
  background: var(--seat-free-bg);
  color: var(--seat-free);
}

.stat-icon.tone-warn {
  background: var(--seat-booked-bg);
  color: var(--seat-booked);
}

.stat-icon.tone-danger {
  background: var(--seat-inuse-bg);
  color: var(--seat-inuse);
}

.stat-value {
  margin-top: 8px;
  font-size: 27px;
  font-weight: 600;
  line-height: 1.1;
}

.stat-value.tone-primary {
  color: var(--brand-600);
}

.stat-value.tone-success {
  color: var(--seat-free);
}

.stat-value.tone-warn {
  color: var(--seat-booked);
}

.stat-value.tone-danger {
  color: var(--seat-inuse);
}

.stat-hint {
  margin-top: 6px;
  font-size: 12px;
  color: var(--ink-400);
}
</style>
