<template>
  <article class="room-card" @click="emit('open', room)">
    <header class="room-head">
      <div class="room-badges">
        <span class="tag tag-building">{{ room.building }}{{ room.floor ? ` · ${room.floor}F` : '' }}</span>
        <span
          class="tag"
          :style="{
            color: ROOM_STATUS[room.status]?.color,
            background: ROOM_STATUS[room.status]?.bg
          }"
        >
          <i class="dot"></i>
          {{ ROOM_STATUS[room.status]?.text || room.status }}
        </span>
      </div>
      <el-icon class="room-arrow" :size="14"><ArrowRight /></el-icon>
    </header>

    <h3 class="room-name">{{ room.name }}</h3>
    <p class="room-desc">{{ room.description || '环境安静，适合长时间自习' }}</p>

    <div class="room-meta">
      <span><el-icon :size="13"><Clock /></el-icon>{{ room.openTime }} - {{ room.closeTime }}</span>
      <span><el-icon :size="13"><Grid /></el-icon>{{ room.seatCount }} 个座位</span>
    </div>

    <div class="room-occ">
      <div class="occ-bar">
        <span
          v-for="key in barKeys"
          :key="key"
          class="occ-seg"
          :style="{ width: `${percent(key)}%`, background: SEAT_STATUS[key].color }"
        ></span>
        <span v-if="!stats" class="occ-seg occ-placeholder"></span>
      </div>
      <div class="occ-foot">
        <span class="occ-free">
          <i class="occ-dot" :style="{ background: SEAT_STATUS.FREE.color }"></i>
          {{ stats ? `${stats.FREE} 个空闲` : '实时空位加载中' }}
        </span>
        <span class="occ-total">{{ stats ? `${stats.total} 座` : '' }}</span>
      </div>
    </div>
  </article>
</template>

<script setup>
import { computed } from 'vue'
import { ArrowRight, Clock, Grid } from '@element-plus/icons-vue'
import { ROOM_STATUS, SEAT_STATUS } from '@/utils/constants'

const props = defineProps({
  room: { type: Object, required: true },
  stats: { type: Object, default: null }
})

const emit = defineEmits(['open'])

const barKeys = ['FREE', 'BOOKED', 'IN_USE', 'DISABLED']

const percent = computed(() => (key) => {
  if (!props.stats || !props.stats.total) return 0
  return Math.round((props.stats[key] / props.stats.total) * 100)
})
</script>

<style scoped>
.room-card {
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-lg);
  padding: 18px 20px 16px;
  box-shadow: var(--shadow-1);
  cursor: pointer;
  transition: transform 0.16s ease, box-shadow 0.16s ease, border-color 0.16s ease;
  display: flex;
  flex-direction: column;
}

.room-card:hover {
  transform: translateY(-3px);
  border-color: #cfe0f0;
  box-shadow: 0 14px 30px rgba(16, 32, 46, 0.1);
}

.room-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.room-badges {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.tag-building {
  background: var(--brand-50);
  color: var(--brand-600);
}

.room-arrow {
  color: var(--ink-300);
  transition: transform 0.16s ease;
}

.room-card:hover .room-arrow {
  transform: translateX(3px);
  color: var(--brand-600);
}

.room-name {
  margin-top: 12px;
  font-size: 16.5px;
  font-weight: 600;
  letter-spacing: -0.1px;
}

.room-desc {
  margin-top: 6px;
  font-size: 12.5px;
  color: var(--ink-400);
  display: -webkit-box;
  -webkit-line-clamp: 1;
  line-clamp: 1;
  -webkit-box-orient: vertical;
  overflow: hidden;
  min-height: 20px;
}

.room-meta {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-top: 12px;
  font-size: 12.5px;
  color: var(--ink-500);
}

.room-meta span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.room-occ {
  margin-top: auto;
  padding-top: 16px;
}

.occ-bar {
  display: flex;
  gap: 2px;
  height: 6px;
  border-radius: 4px;
  overflow: hidden;
  background: #f0f4f9;
}

.occ-seg {
  height: 100%;
  transition: width 0.3s ease;
}

.occ-placeholder {
  width: 100%;
  background: #eef2f7;
}

.occ-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 7px;
  font-size: 12px;
  color: var(--ink-400);
}

.occ-free {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: var(--seat-free);
  font-weight: 500;
}

.occ-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
}
</style>
