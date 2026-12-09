<template>
  <div class="page">
    <div class="page-head"><div><h1 class="page-title">数据概览</h1><p class="page-sub">近 {{ days }} 天预约使用情况</p></div><el-select v-model="days" @change="loadAll" style="width:120px"><el-option :value="7" label="近 7 天"/><el-option :value="30" label="近 30 天"/><el-option :value="90" label="近 90 天"/></el-select><el-button :loading="loading" @click="loadAll">刷新数据</el-button></div>
    <div class="grid grid-4">
      <StatCard label="预约总数" :value="stats.overview?.totalBookings || 0" unit="单" tone="primary"/>
      <StatCard label="签到率" :value="`${stats.overview?.checkInRate || 0}%`" tone="success"/>
      <StatCard label="取消率" :value="`${stats.overview?.cancelRate || 0}%`" tone="default"/>
      <StatCard label="违约记录" :value="stats.overview?.violationCount || 0" unit="条" tone="danger"/>
    </div>
    <div class="charts"><section class="card"><h3>近 {{ days }} 天预约趋势</h3><div ref="trendEl" class="chart"/></section><section class="card"><h3>自习室预约量</h3><div ref="roomEl" class="chart"/></section></div>
    <div class="avg">日均预约：<b>{{ stats.overview?.avgDailyBookings || 0 }}</b></div>
  </div>
</template>
<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import * as echarts from 'echarts'
import StatCard from '@/components/StatCard.vue'
import { adminApi } from '@/api'
const days=ref(30), loading=ref(false), stats=ref({}), trendEl=ref(null), roomEl=ref(null)
let trendChart, roomChart, observer
onMounted(()=>{loadAll(); window.addEventListener('resize',resizeCharts)})
onBeforeUnmount(()=>{window.removeEventListener('resize',resizeCharts); observer?.disconnect(); trendChart?.dispose(); roomChart?.dispose()})
async function loadAll(){loading.value=true;try{const res=await adminApi.statistics({days:days.value});stats.value=res.data;await nextTick();renderCharts()}finally{loading.value=false}}
function renderCharts(){
  trendChart ||= echarts.init(trendEl.value); roomChart ||= echarts.init(roomEl.value)
  trendChart.setOption({tooltip:{trigger:'axis'},legend:{data:['预约','签到']},xAxis:{type:'category',data:stats.value.dailyTrend.map(x=>x.date.slice(5))},yAxis:{type:'value',minInterval:1},series:[{name:'预约',type:'line',smooth:true,data:stats.value.dailyTrend.map(x=>x.bookings)},{name:'签到',type:'line',smooth:true,data:stats.value.dailyTrend.map(x=>x.checkIns)}]})
  roomChart.setOption({tooltip:{trigger:'axis'},xAxis:{type:'category',data:stats.value.roomUtilization.map(x=>x.roomName),axisLabel:{interval:0,rotate:25}},yAxis:{type:'value',minInterval:1},series:[{type:'bar',data:stats.value.roomUtilization.map(x=>x.bookingCount),itemStyle:{color:'#185fa5'}}]})
  observer ||= new ResizeObserver(resizeCharts); observer.observe(trendEl.value); observer.observe(roomEl.value)
}
function resizeCharts(){trendChart?.resize();roomChart?.resize()}
</script>
<style scoped>
.charts{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-top:18px}.card{padding:18px}.card h3{margin:0 0 12px;font-size:15px}.chart{height:320px}.avg{margin-top:16px;color:var(--ink-500)}.avg b{color:var(--ink-900)}
@media(max-width:800px){.charts{grid-template-columns:1fr}.chart{height:280px}}
</style>
