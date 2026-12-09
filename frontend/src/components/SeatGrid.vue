<template>
  <div class="seat-wrap">
    <div class="seat-scroll">
      <div class="seat-grid" :style="gridStyle">
        <template v-for="(cell, index) in cells" :key="index">
          <div v-if="!cell" class="seat-gap"></div>
          <div
            v-else
            class="seat"
            :class="[
              `is-${cell.status.toLowerCase()}`,
              { 'is-selected': cell.id === selectedId, 'is-clickable': canClick(cell) }
            ]"
            :style="{ fontSize: `${seatFont}px` }"
            :title="titleOf(cell)"
            @click="canClick(cell) && emit('select', cell)"
          >
            <span class="seat-no">{{ cell.seatNo }}</span>
            <span v-if="recommendedIds.includes(cell.id)" class="recommend-mark">推荐</span>
            <span v-if="showTypeMark(cell)" class="seat-type">
              {{ SEAT_TYPE[cell.seatType]?.short }}
            </span>
            <span v-if="cell.id === selectedId" class="seat-check">
              <el-icon :size="12"><Select /></el-icon>
            </span>
          </div>
        </template>
      </div>
    </div>

    <div v-if="showLegend" class="legend">
      <span v-for="key in SEAT_STATUS_ORDER" :key="key" class="legend-item">
        <i class="legend-dot" :style="{ background: SEAT_STATUS[key].color }"></i>
        {{ SEAT_STATUS[key].text }}
      </span>
      <span class="legend-item legend-tip">点击空闲座位即可选中</span>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { Select } from '@element-plus/icons-vue'
import { SEAT_STATUS, SEAT_STATUS_ORDER, SEAT_TYPE } from '@/utils/constants'

/**
 * 座位网格
 * <p>后端给的是 rowCount / colCount + 每个座位的 rowNo / colNo，
 * 这里按行列铺成二维网格，缺的格子留空，走廊自然就出现了，不用后端拼数组。</p>
 * <p>status 由父组件算好再传进来：查"现在"用座位实时状态，
 * 查"某个未来时段"用空闲名单推算，网格本身不关心时间。</p>
 */
const props = defineProps({
  seats: { type: Array, default: () => [] },
  rowCount: { type: Number, default: 0 },
  colCount: { type: Number, default: 0 },
  selectedId: { type: [Number, String], default: null },
  interactive: { type: Boolean, default: true },
  showLegend: { type: Boolean, default: true },
  maxWidth: { type: Number, default: 560 }
  ,recommendedIds: { type: Array, default: () => [] }
})

const emit = defineEmits(['select'])

const cells = computed(() => {
  const rows = props.rowCount || 1
  const cols = props.colCount || 1
  const map = new Map()
  props.seats.forEach((seat) => {
    map.set(`${seat.rowNo}-${seat.colNo}`, seat)
  })
  const list = []
  for (let r = 1; r <= rows; r += 1) {
    for (let c = 1; c <= cols; c += 1) {
      list.push(map.get(`${r}-${c}`) || null)
    }
  }
  return list
})

const gridStyle = computed(() => ({
  gridTemplateColumns: `repeat(${props.colCount || 1}, ${cellSize.value}px)`,
  gridAutoRows: `${cellSize.value}px`
}))

/**
 * 单元格边长
 * <p>按可用宽度算，并限制在 40-64 之间：4 行 5 列的小房间不会出现一个座位占半屏，
 * 30 列的大教室也不会把格子压成看不清的小方块（超出时横向滚动）。</p>
 */
const cellSize = computed(() => {
  const cols = props.colCount || 1
  const gap = 8
  const fit = Math.floor((props.maxWidth - gap * (cols - 1)) / cols)
  return Math.max(40, Math.min(64, fit))
})

const seatFont = computed(() => (cellSize.value < 48 ? 10 : 11.5))

function showTypeMark(seat) {
  return cellSize.value >= 48 && seat.seatType && seat.seatType !== 'NORMAL'
}

function canClick(seat) {
  return props.interactive && seat.status === 'FREE'
}

function titleOf(seat) {
  const type = SEAT_TYPE[seat.seatType]?.text || '普通'
  return `${seat.seatNo} · ${type} · ${SEAT_STATUS[seat.status]?.text || seat.status}`
}
</script>

<style scoped>
.seat-wrap {
  width: 100%;
}

.seat-scroll {
  overflow-x: auto;
  padding: 2px 2px 6px;
}

.seat-grid {
  display: grid;
  gap: 8px;
  margin: 0 auto;
  width: fit-content;
}

.seat-gap {
  border-radius: 10px;
  background: repeating-linear-gradient(
    45deg,
    #f6f9fc,
    #f6f9fc 4px,
    #f2f6fa 4px,
    #f2f6fa 8px
  );
}

.seat {
  position: relative;
  border-radius: 10px;
  border: 1px solid transparent;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 500;
  user-select: none;
  transition: transform 0.12s ease, box-shadow 0.12s ease;
}

.seat-no {
  line-height: 1;
}

.seat-type {
  position: absolute;
  top: 3px;
  right: 4px;
  font-size: 9px;
  line-height: 1;
  opacity: 0.65;
}
.recommend-mark { position:absolute; left:2px; top:2px; font-size:8px; color:#b45309; }

.seat-check {
  position: absolute;
  top: -6px;
  right: -6px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: var(--brand-600);
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 2px solid #fff;
}

.seat.is-free {
  background: var(--seat-free-bg);
  color: #0f6e56;
  border-color: #b8e5d5;
}

.seat.is-clickable {
  cursor: pointer;
}

.seat.is-clickable:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 14px rgba(29, 158, 117, 0.22);
}

.seat.is-booked {
  background: var(--seat-booked-bg);
  color: #854f0b;
  border-color: #f0d5a8;
}

.seat.is-in_use {
  background: var(--seat-inuse-bg);
  color: #a32d2d;
  border-color: #f3c9c9;
}

.seat.is-disabled {
  background: #f4f2ec;
  color: #a8a49a;
  border-color: #e6e2d8;
  cursor: not-allowed;
}

.seat.is-selected {
  background: var(--brand-600);
  color: #fff;
  border-color: var(--brand-600);
  box-shadow: 0 8px 18px rgba(24, 95, 165, 0.3);
  transform: translateY(-2px);
}

.legend {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px;
  margin-top: 18px;
  padding-top: 14px;
  border-top: 1px dashed var(--line);
  font-size: 12.5px;
  color: var(--ink-500);
}

.legend-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.legend-dot {
  width: 9px;
  height: 9px;
  border-radius: 3px;
}

.legend-tip {
  margin-left: auto;
  color: var(--ink-300);
}
</style>
