<template>
  <div class="auth">
    <section class="auth-side">
      <div class="side-inner">
        <div class="brand">
          <div class="brand-mark">静</div>
          <div class="brand-text">
            <strong>静园自习室</strong>
            <span>校园自习室预约系统</span>
          </div>
        </div>

        <h1 class="slogan">
          把座位留给<br />
          真正想学习的人
        </h1>
        <p class="slogan-sub">
          实时座位状态、扫码签到、信用分约束，一个系统管住占座与爽约。
        </p>

        <ul class="features">
          <li v-for="item in features" :key="item.title">
            <span class="feature-icon">
              <el-icon :size="15"><component :is="item.icon" /></el-icon>
            </span>
            <div>
              <div class="feature-title">{{ item.title }}</div>
              <div class="feature-desc">{{ item.desc }}</div>
            </div>
          </li>
        </ul>

        <div class="deco">
          <span
            v-for="(cell, index) in decoSeats"
            :key="index"
            class="deco-seat"
            :class="cell"
          ></span>
        </div>
      </div>
    </section>

    <section class="auth-main">
      <div class="auth-box">
        <slot />
      </div>
      <p class="auth-foot">© 2026 校园自习室预约系统 · 毕业设计作品</p>
    </section>
  </div>
</template>

<script setup>
import { Calendar, Lock, TrendCharts } from '@element-plus/icons-vue'

const features = [
  { title: '实时座位地图', desc: '空闲、已约、使用中一眼看清', icon: Calendar },
  { title: '扫码签到', desc: '4 位签到码 + 倒计时，超时自动记违约', icon: Lock },
  { title: '信用分机制', desc: '爽约扣分，低于 60 分禁止预约', icon: TrendCharts }
]

// 装饰用座位块：模拟一张座位图的疏密节奏，纯静态
const decoSeats = [
  's-free', 's-free', 's-off', 's-free', 's-free', 's-booked', 's-free', 's-off',
  's-free', 's-booked', 's-free', 's-free', 's-free', 's-off', 's-free', 's-free',
  's-free', 's-free', 's-off', 's-booked', 's-free', 's-free', 's-free'
]
</script>

<style scoped>
.auth {
  min-height: 100vh;
  display: grid;
  grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr);
  background: #fff;
}

/* ---------------- 左侧品牌区 ---------------- */
.auth-side {
  position: relative;
  background: #10395f;
  color: #fff;
  overflow: hidden;
  display: flex;
  align-items: center;
  padding: 56px clamp(36px, 6vw, 84px);
}

.auth-side::before {
  content: '';
  position: absolute;
  inset: 0;
  background-image: radial-gradient(rgba(255, 255, 255, 0.09) 1px, transparent 1px);
  background-size: 22px 22px;
  opacity: 0.7;
}

.side-inner {
  position: relative;
  z-index: 1;
  max-width: 440px;
}

.brand {
  display: flex;
  align-items: center;
  gap: 11px;
}

.brand-mark {
  width: 40px;
  height: 40px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.14);
  border: 1px solid rgba(255, 255, 255, 0.22);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 19px;
  font-weight: 600;
}

.brand-text {
  display: flex;
  flex-direction: column;
  line-height: 1.3;
}

.brand-text strong {
  font-size: 15px;
  font-weight: 600;
  letter-spacing: 0.3px;
}

.brand-text span {
  font-size: 11px;
  color: rgba(255, 255, 255, 0.6);
  letter-spacing: 0.6px;
}

.slogan {
  margin-top: 54px;
  font-size: clamp(28px, 3.2vw, 40px);
  line-height: 1.28;
  font-weight: 600;
  letter-spacing: -0.5px;
}

.slogan-sub {
  margin-top: 18px;
  font-size: 14px;
  line-height: 1.75;
  color: rgba(255, 255, 255, 0.72);
  max-width: 360px;
}

.features {
  list-style: none;
  margin: 40px 0 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.features li {
  display: flex;
  gap: 12px;
  align-items: flex-start;
}

.feature-icon {
  width: 30px;
  height: 30px;
  border-radius: 9px;
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.14);
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  color: #9fd7c4;
}

.feature-title {
  font-size: 13.5px;
  font-weight: 500;
}

.feature-desc {
  margin-top: 2px;
  font-size: 12px;
  color: rgba(255, 255, 255, 0.6);
}

.deco {
  margin-top: 48px;
  display: grid;
  grid-template-columns: repeat(8, 26px);
  gap: 7px;
  opacity: 0.55;
}

.deco-seat {
  height: 26px;
  border-radius: 7px;
}

.s-free {
  background: rgba(93, 202, 165, 0.34);
  border: 1px solid rgba(93, 202, 165, 0.5);
}

.s-booked {
  background: rgba(239, 159, 39, 0.3);
  border: 1px solid rgba(239, 159, 39, 0.45);
}

.s-off {
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.12);
}

/* ---------------- 右侧表单区 ---------------- */
.auth-main {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 48px 32px 28px;
  background: #fff;
}

.auth-box {
  width: 100%;
  max-width: 384px;
}

.auth-foot {
  margin-top: 40px;
  font-size: 11.5px;
  color: var(--ink-300);
}

@media (max-width: 900px) {
  .auth {
    grid-template-columns: minmax(0, 1fr);
  }

  .auth-side {
    display: none;
  }

  .auth-main {
    justify-content: flex-start;
    padding-top: 64px;
  }
}
</style>
