<template>
  <div class="m-seat-scroll" :class="{ 'is-scroll': needScroll }">
    <div class="m-seat-canvas" :style="canvasStyle">
      <template v-for="(cell, index) in cells" :key="index">
        <div v-if="!cell" class="m-seat-gap"></div>
        <button
          v-else
          type="button"
          class="m-seat"
          :class="[
            `is-${String(cell.status).toLowerCase()}`,
            { 'is-selected': cell.id === selectedId, 'is-locked': !clickable(cell) }
          ]"
          :disabled="!clickable(cell)"
          @click="clickable(cell) && emit('select', cell)"
        >
          <span class="m-seat-no">{{ cell.seatNo }}</span>
          <span v-if="recommendedIds.includes(cell.id)" class="m-recommend-mark">荐</span>
        </button>
      </template>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'

/**
 * 移动端座位网格
 * <p>按 rowCount × colCount 铺二维网格，缺格留空当走廊；
 * 列数超过 9 时改为固定 34px 列宽并横向滚动，否则格子会被压成一条。
 * 状态色统一取自 utils/constants，与桌面端是同一套。</p>
 */
const props = defineProps({
  seats: { type: Array, default: () => [] },
  rowCount: { type: Number, default: 0 },
  colCount: { type: Number, default: 0 },
  selectedId: { type: [Number, String], default: null },
  interactive: { type: Boolean, default: true }
  ,recommendedIds: { type: Array, default: () => [] }
})

const emit = defineEmits(['select'])

const cols = computed(() => {
  const maxCol = props.seats.reduce((m, s) => Math.max(m, s.colNo || 0), 0)
  return Math.max(props.colCount || 0, maxCol, 1)
})

const rows = computed(() => {
  const maxRow = props.seats.reduce((m, s) => Math.max(m, s.rowNo || 0), 0)
  return Math.max(props.rowCount || 0, maxRow, 1)
})

const needScroll = computed(() => cols.value > 9)

const canvasStyle = computed(() => ({
  // 列少的时候限制单格最大 56px，否则 3、4 列的教室会出现巴掌大的方块
  gridTemplateColumns: needScroll.value ? `repeat(${cols.value}, 34px)` : `repeat(${cols.value}, minmax(0, 56px))`
}))

const cells = computed(() => {
  const map = new Map()
  props.seats.forEach((seat) => {
    map.set(`${seat.rowNo}-${seat.colNo}`, seat)
  })

  const list = []
  for (let r = 1; r <= rows.value; r += 1) {
    for (let c = 1; c <= cols.value; c += 1) {
      list.push(map.get(`${r}-${c}`) || null)
    }
  }
  return list
})

function clickable(seat) {
  return props.interactive && seat.status === 'FREE'
}
</script>

<style scoped>
.m-seat-scroll {
  width: 100%;
}

.m-seat-scroll.is-scroll {
  overflow-x: auto;
  padding-bottom: 4px;
  scrollbar-width: none;
}

.m-seat-scroll.is-scroll::-webkit-scrollbar {
  display: none;
}

.m-seat-canvas {
  display: grid;
  gap: 6px;
  width: 100%;
  justify-content: center;
}

.m-seat-scroll.is-scroll .m-seat-canvas {
  width: max-content;
}

.m-seat-gap {
  aspect-ratio: 1 / 1;
  border-radius: 8px;
  background: repeating-linear-gradient(45deg, #f4f8fc, #f4f8fc 4px, #eef4fa 4px, #eef4fa 8px);
}

.m-seat {
  position: relative;
  aspect-ratio: 1 / 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 1px solid transparent;
  border-radius: 8px;
  background: #f1f5f9;
  color: var(--ink-700);
  font-family: inherit;
  font-size: 10px;
  font-weight: 500;
  line-height: 1;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition: transform 0.12s ease, box-shadow 0.12s ease;
}

.m-seat-no {
  transform: scale(0.96);
}
.m-recommend-mark { position:absolute; top:1px; left:2px; font-size:8px; color:#b45309; }

/* 四种座位状态：与桌面端、图例共用同一组颜色 */
.m-seat.is-free {
  background: var(--seat-free-bg);
  border-color: #bfe6d8;
  color: #157a58;
}

.m-seat.is-booked {
  background: var(--seat-booked-bg);
  border-color: #eed9b6;
  color: #96600f;
}

.m-seat.is-in_use {
  background: var(--seat-inuse-bg);
  border-color: #f2cccc;
  color: #8d2424;
}

.m-seat.is-disabled {
  background: #f2f4f6;
  border-color: #e6eaee;
  color: #a9b5c2;
}

.m-seat.is-free:active {
  transform: scale(0.94);
}

.m-seat.is-selected {
  background: var(--brand-600);
  border-color: var(--brand-800);
  color: #fff;
  font-weight: 600;
  box-shadow: 0 0 0 3px rgba(24, 95, 165, 0.18);
}

.m-seat.is-locked {
  cursor: default;
}
</style>
