# 静园自习室 · 前端

校园自习室预约系统的前端界面，对应后端 `study-space` 的 21 个接口，学生端与管理端共用一套设计语言。

## 技术栈

| 依赖 | 版本 | 用途 |
| --- | --- | --- |
| Vue | 3.5 | 组合式 API（`<script setup>`） |
| Vite | 5.4 | 开发服务器与打包 |
| Vue Router | 4.5 | 路由与登录守卫 |
| Pinia | 2.3 | 登录态、用户信息、未读数 |
| Element Plus | 2.x | 表单、表格、弹窗、分页等基础组件 |
| axios | 1.7 | 请求封装与统一错误处理 |
| dayjs | 1.11 | 时间格式化与倒计时 |

## 启动

先启动后端（8080）与 MySQL / Redis / RabbitMQ，再：

```bash
cd frontend
npm install
npm run dev      # http://localhost:5173
npm run build    # 构建到 dist/
```

`vite.config.js` 里把 `/api` 代理到 `http://127.0.0.1:8080`，浏览器看到的是同源请求，本地开发不涉及跨域。

演示账号（与 `sql/init.sql` 一致，密码均为 `123456`）：

| 学号 | 角色 | 说明 |
| --- | --- | --- |
| `A0001` | 管理员 | 进入管理端 |
| `20230101001` | 学生 | 张三，信用分 90 |
| `20230101002` | 学生 | 李四 |
| `20230101003` | 学生 | 王五，信用分 50，禁约中（演示信用分拦截） |

## 目录结构

```
frontend/
├── index.html
├── vite.config.js          # 5173 → 8080 代理
└── src/
    ├── main.js             # 注册 Pinia / Router / Element Plus（中文语言包）
    ├── App.vue
    ├── api/
    │   ├── request.js      # axios 实例、令牌注入、401 处理、统一提示
    │   └── index.js        # 按 Controller 分组的接口封装
    ├── router/index.js     # 路由表 + 登录/角色守卫 + 手机端自动切换
    ├── stores/user.js      # token、用户信息、未读数
    ├── styles/
    │   ├── index.css       # 设计令牌 + Element Plus 主题覆盖
    │   └── mobile.css      # 移动端布局（App 观感、标签栏、底部抽屉）
    ├── utils/
    │   ├── constants.js    # 状态字典、状态色、预约规则文案
    │   ├── format.js       # 时间区间、倒计时、时长等格式化
    │   └── viewMode.js     # 电脑版 / 手机版的偏好记录
    ├── layouts/
    │   ├── AppLayout.vue   # 电脑端外壳（侧边栏 + 顶栏）
    │   └── MLayout.vue     # 移动端外壳（底部标签栏）
    ├── components/
    │   ├── SeatGrid.vue    # 座位网格（按 rowCount/colCount 铺，缺格留白）
    │   ├── RoomCard.vue    # 自习室卡片（含实时空闲条）
    │   ├── StatCard.vue
    │   ├── EmptyState.vue
    │   ├── AuthShell.vue   # 登录 / 注册共用的分屏外壳
    │   └── m/              # MNavBar、MSheet（底部抽屉）、MSeatGrid
    └── views/
        ├── auth/           # LoginView、RegisterView
        ├── student/        # Home、RoomDetail、Bookings、CheckIn、Credit、Notifications、Profile
        ├── admin/          # Dashboard、RoomManage、ViolationManage
        └── m/              # 移动端：MLogin、MRegister、MHome、MRoom、MBookings、MCheckIn、MCredit、MNotifications、MProfile
```

## 页面与接口对应

### 学生端

| 页面 | 路由 | 主要接口 |
| --- | --- | --- |
| 登录 / 注册 | `/login`、`/register` | `POST /api/login`、`POST /api/register` |
| 自习室列表 | `/home` | `GET /api/rooms`、`GET /api/rooms/{id}/seats`、`GET /api/bookings` |
| 选座预约 | `/rooms/:id` | `GET /api/rooms/{id}`、`GET /api/rooms/{id}/seats`、`GET /api/rooms/{id}/free-seats`、`POST /api/bookings`、`GET /api/violations/me/credit` |
| 我的预约 | `/bookings` | `GET /api/bookings`、`DELETE /api/bookings/{id}`、`POST /api/bookings/{id}/check-out` |
| 签到 | `/bookings/:id/checkin` | `GET /api/bookings/{id}/check-in-code`、`POST /api/bookings/{id}/check-in`、`POST /api/bookings/{id}/check-out` |
| 信用分 | `/credit` | `GET /api/violations/me/credit`、`GET /api/violations/me` |
| 消息中心 | `/notifications` | `GET /api/notifications`、`GET /api/notifications/unread-count`、`PUT /api/notifications/{id}/read`、`PUT /api/notifications/read-all` |
| 个人中心 | `/profile` | `GET /api/users/me`、`PUT /api/users/me` |

### 管理端

| 页面 | 路由 | 主要接口 |
| --- | --- | --- |
| 数据概览 | `/admin/dashboard` | `GET /api/rooms`、`GET /api/rooms/{id}/seats`、`GET /api/violations` |
| 自习室管理 | `/admin/rooms` | `GET/POST/PUT/DELETE /api/rooms`、`POST /api/rooms/{id}/seats/batch` |
| 违约管理 | `/admin/violations` | `GET /api/violations`、`POST /api/violations/{id}/revoke`、`POST /api/violations/manual` |

### 移动端（学生）

同一套接口、同一套状态色，页面为手机重排，路由统一加 `/m` 前缀。

| 页面 | 路由 | 主要接口 |
| --- | --- | --- |
| 登录 / 注册 | `/m/login`、`/m/register` | `POST /api/login`、`POST /api/register` |
| 自习室列表 | `/m/home` | `GET /api/rooms`、`GET /api/rooms/{id}/seats`、`GET /api/bookings`、`GET /api/violations/me/credit` |
| 选座预约 | `/m/rooms/:id` | `GET /api/rooms/{id}`、`GET /api/rooms/{id}/seats`、`GET /api/rooms/{id}/free-seats`、`POST /api/bookings` |
| 我的预约 | `/m/bookings` | `GET /api/bookings`、`DELETE /api/bookings/{id}` |
| 签到 / 签退 | `/m/bookings/:id/checkin` | `GET /api/bookings/{id}/check-in-code`、`POST .../check-in`、`POST .../check-out` |
| 信用分 | `/m/credit` | `GET /api/violations/me/credit`、`GET /api/violations/me` |
| 消息 | `/m/notifications` | `GET /api/notifications`、`PUT /api/notifications/{id}/read`、`PUT /api/notifications/read-all` |
| 我的 | `/m/profile` | `GET /api/users/me`、`PUT /api/users/me` |

## 移动端（APP 端）

学生端另有一套手机布局，独立在 `/m` 下，与电脑版共用接口层、状态字典和设计令牌。

**怎么进**

- 手机浏览器打开 `http://<电脑IP>:5173/`，会按屏幕宽度自动跳到 `/m/home`（桌面浏览器访问电脑版地址不受影响）。
- 电脑上想看手机版：顶栏用户菜单 →「手机版预览」，或直接访问 `http://localhost:5173/m/home`。宽屏下内容按 430px 居中显示，像一台手机。
- 手机上想用电脑版：`/m/profile` → 底部「切换到电脑版」。选择记在 `localStorage`（`study-space-view-mode`），否则下次打开会被自动跳回移动端。

**和电脑版的差异**

| 方面 | 电脑版 | 移动端 |
| --- | --- | --- |
| 导航 | 左侧边栏 + 顶栏 | 底部四个标签（自习室 / 预约 / 消息 / 我的） |
| 选座 | 右侧固定确认卡 | 底部操作条 + 确认抽屉 |
| 时段选择 | 两个下拉框并排 | 点时段条打开抽屉，左右滑动选开始/结束 |
| 表格 | Element Plus 表格 | 卡片列表，按角色重排字段 |
| 签到码 | 输入框 | 4 格 PIN，调数字键盘（`inputmode="numeric"`） |
| 管理端 | 有 | 无（表格类页面在手机上体验差，留在电脑端） |

**若干实现点**

- 移动端不用 Element Plus 的表格/弹窗，改用原生元素 + 自写底部抽屉（`components/m/MSheet.vue`），触控目标不低于 44px，底部留 `env(safe-area-inset-bottom)` 避开手势条。
- 座位网格 `MSeatGrid`：列数 ≤ 9 时单格最大 56px 并居中（3、4 列的教室不会出现巴掌大的方块）；列数 > 9 时固定 34px 列宽、横向滚动。
- 未来时段的座位状态同样用「布局 + 空闲 id 集合」覆盖，和电脑版规则一致。
- 退出登录、令牌过期都由 `request.js` 处理，`/m` 下的 401 会回到 `/m/login` 而不是电脑版登录页。
- 倒计时用本地时钟每秒刷新，归零后自动重新拉一次接口，能否签到仍看后端 `canCheckIn`。

## 设计说明

「学术清爽」风格：蓝白为主，圆角卡片 + 细边框，颜色只用来表达座位状态和预约状态。

```css
--brand-600: #185fa5   /* 主色：学术蓝 */
--seat-free:  #1d9e75  /* 空闲 */
--seat-booked:#ba7517  /* 已预约 */
--seat-inuse: #a32d2d  /* 使用中 */
--seat-off:   #8c99a8  /* 停用 */
```

- 状态色只在 `utils/constants.js` 定义一次，座位图、图例、标签、进度条共用，避免同一个「已预约」出现两种黄。
- 字体走系统字体栈，数字统一 `tabular-nums`，避免表格里数字跳动。
- Element Plus 通过 `:root` 里的 CSS 变量改主色与圆角，不改组件源码。

## 与后端的三条约定

1. **统一返回**：所有接口都是 `{code, message, data}`，`code === 0` 才算成功。响应拦截器把 `data` 之外的错误统一弹提示并 reject，页面里只写 happy path。
2. **身份只来自令牌**：请求头 `Authorization: Bearer {token}`，前端不传 `userId`。HTTP 401 或业务 `code === 401` 时清掉本地令牌并回登录页。
3. **能不能操作以后端为准**：`canCheckIn`、`canCheckOut`、`canCancel`、`cancelPenalty`、`canBook` 都由后端算好，前端只负责按布尔值显示或置灰按钮，不重复实现时间判断。

## 几个实现细节

- **选座图未来时段**：同时请求「座位布局」（拿行列与全部座位）和「空闲座位」（拿指定时段的空闲 id 集合），用集合覆盖状态——查未来时段时展示的是那个时段的占用情况，而不是此刻的。
- **座位网格**：后端给 `rowCount / colCount` 和每个座位的 `rowNo / colNo`，前端铺二维网格，缺格留空，走廊自然出现。
- **倒计时**：签到页用 `remainSeconds` 本地递减，归零时重新请求一次，最终「能不能签到」仍以后端返回为准。
- **首页与概览的实时空闲**：列表接口不带占用数，前端对当前页房间逐个查座位后汇总（房间数量少时够用；规模变大应改为后端聚合接口）。

## 已知限制

- 后端没有「全部预约列表」接口，管理端不提供预约总览，只做自习室与违约的管理。
- `POST /api/violations/manual` 需要学生 `userId`（数字），管理端在违约记录行上提供「再扣分」自动带入；手动新建时需手填 id。
- 数据概览的数字由前端聚合现有接口得出，不是后端单独的统计接口。
