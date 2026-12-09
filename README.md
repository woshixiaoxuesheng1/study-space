# Study Space · 校园自习室智能预约与座位调度系统

![Java](https://img.shields.io/badge/Java-17-orange)
![Spring Boot](https://img.shields.io/badge/Spring%20Boot-3.5.6-6DB33F)
![Spring Security](https://img.shields.io/badge/Spring%20Security-6-6DB33F)
![MySQL](https://img.shields.io/badge/MySQL-8.0-4479A1)
![Redis](https://img.shields.io/badge/Redis-8.x-DC382D)
![MyBatis-Plus](https://img.shields.io/badge/MyBatis--Plus-3.5.18-blue)
![License](https://img.shields.io/badge/license-MIT-lightgrey)

> 后端服务：学生在手机上查空位、提前订座、到点扫码签到；管理员维护自习室与座位、处理违约。
> 系统只回答两个问题——**这个座位现在有没有人订**，以及**订了的人到底来没来**。

---

## 目录

- [项目简介](#项目简介)
- [功能特性](#功能特性)
- [技术栈](#技术栈)
- [系统架构](#系统架构)
- [核心设计](#核心设计)
- [接口清单](#接口清单)
- [快速开始](#快速开始)
- [快速启动（Docker Compose）](#快速启动docker-compose)
- [并发抢座测试](#并发抢座测试)
- [配置说明](#配置说明)
- [演示账号](#演示账号)
- [开发进度](#开发进度)

---

## 项目简介

图书馆和自习室最典型的三个痛点：

| 痛点 | 系统的解法 |
| --- | --- |
| 必须走到门口才知道有没有空位，经常白跑一趟 | 按日期 + 时间段实时查询空闲座位，座位图直观展示布局 |
| 有人占了座半天不来，别人干等 | 预约后必须在签到窗口内签到，超时由定时任务自动判违约、释放座位、扣信用分 |
| 多个人同时抢同一个座位，谁先谁后说不清 | 先锁座位行再判冲突，一个事务内完成"查询 → 校验 → 插入"，后到者收到"该座位已被预约" |

设计上刻意回避了"时间片表"这类重型方案：只用 `start_time` + `end_time` 两个字段配合一条重叠判断 SQL，数据量小、逻辑直观、出错好排查。校园场景一天几百次预约，这套方案完全够用。

---

## 功能特性

### 账号与安全

- 学号注册（BCrypt 加密存储）、学号 + 密码登录、退出登录
- JWT 无状态令牌 + Redis 白名单：注销、被顶下线、改密码后令牌立即失效
- 单会话控制：同一账号新登录会把旧登录顶下线
- 登录失败计数：连续失败 5 次锁定账号 15 分钟，防暴力破解
- 用户身份**只从令牌解析**，任何"我的数据"都不接受前端传 `userId`
- 角色权限：`STUDENT` 可预约 / 签到 / 签退，`ADMIN` 额外可维护自习室与座位、代学生取消

### 自习室与座位

- 自习室增删改查（同楼栋重名校验、开放时间校验、有进行中预约时禁止删除）
- 自习室列表走 Redis 缓存（Cache-Aside + 延迟双删）：命中时不发一条 SQL，增删改后自动失效
- 按"几行几列"批量生成座位，自动编号并生成行列坐标
- 座位布局查询：一次返回整间自习室的行列结构与每个座位的实时状态
- 空闲座位查询：按日期 + 时间段筛选，已预约 / 使用中 / 停用的座位不返回
- 座位推荐：在指定时段的可用座位中按加权评分排序，综合考虑座位类型、位置等偏好，优先展示更合适的选择
- 使用数据统计：管理员可按天数查询预约量、座位使用情况与违约趋势，前端管理端以图表展示统计结果

### 预约

- 创建预约前依次校验：时间合法性 → 不能订过去的时间 → 在开放时间内 → 时长下限 → 座位是否停用 → 时段冲突 → 本人同时段重复 → 每日次数上限 → 信用分是否达标
- 冲突判定全程以 `booking` 表为准，座位表的状态只用于页面展示
- 分页查询我的预约，支持按状态筛选
- 取消预约：开始前 15 分钟以外免费取消；以内取消扣 10 分；管理员代取消不扣分
- 预约单编号形如 `BK20261125093015`，同时生成 4 位随机签到码

### 签到与签退

- 扫码签到：校验本人 → 状态 → 座位/自习室是否可用 → 时间窗口 → 签到码，五关逐条给出人话提示
- 签到窗口：开始前 15 分钟开放，开始后 15 分钟截止，以服务端时间为准
- 签到凭证接口返回签到码、窗口起止和倒计时，前端可直接渲染
- 签退后座位立刻释放，剩余时段可被别人预订
- 定时任务每分钟两件事：把超时未签到的预约判为违约并释放座位；把已到结束时间的"使用中"预约自动置为已完成

### 信用分与违约

- 初始 100 分，违约一次扣 10 分
- 低于 60 分禁止预约，`ban_until` 记录解禁时间，到点自然失效（无需再跑解禁任务）
- 违约记录落库，含类型、扣分、原因、发生时间，支持管理员撤销

### 消息通知

- 四类事件自动推送：预约成功、预约即将开始（开始前 15 分钟）、预约取消、超时未签到违约；到点自动结束也会推一条
- **业务主流程不等待通知**：预约、签到、违约模块只负责"往 RabbitMQ 发一条消息"，通知落库由消费者异步完成
- 消息在**事务提交后**才投递：事务回滚不会产生"数据库里没有预约、学生却收到预约成功"的幽灵通知
- 消费失败自动重试（首次 + 2 次，指数退避），仍失败转**死信队列** `study.notify.dlq` 留存，消息不丢
- 消费端**幂等**：用 `messageId` 在 Redis 里 SET NX 占位，RabbitMQ 重投同一条消息不会产生两条通知
- 站内消息中心：分页列表、按分类筛选、只看未读、未读数角标、单条/全部标记已读
- 通知的收发都是"尽力而为"：RabbitMQ 挂掉时预约照常成功，只丢通知，不影响业务

### 工程规范

- 统一返回 `{code, message, data}`：成功 `code=0`，业务失败 HTTP 200 + 非 0 码，认证失败 401，越权 403
- 全局异常处理，业务异常与参数校验异常分别给出可读提示
- 逻辑删除 + 创建/更新时间自动填充
- 业务阈值（每日次数、最短时长、签到窗口、扣分规则）全部外置到 `application.yaml`，调参不改代码

---

## 技术栈

| 层次 | 选型 | 版本 | 说明 |
| --- | --- | --- | --- |
| 语言 | Java | 源码级别 17（运行 JDK 25） | — |
| 框架 | Spring Boot | 3.5.6 | Web 模块为 `spring-boot-starter-web` |
| 安全 | Spring Security + JWT | 6 / 0.12.7 | 基于 JJWT 实现无状态鉴权，认证失败由 `SecurityConfig` 直接输出 JSON |
| 持久层 | MyBatis-Plus | 3.5.18.1 | `mybatis-plus-spring-boot3-starter` |
| 数据库 | MySQL | 8.0 | 6 张表，`booking` 表核心 |
| 缓存 | Redis | 8.x | 登录白名单 / 会话快照 / 登录失败计数；自习室列表缓存；通知消费幂等标记 |
| 消息队列 | RabbitMQ | 4.4.1 | `spring-boot-starter-amqp`（AMQP 0-9-1），预约通知异步投递 + 死信队列 |
| 校验 | Spring Validation | — | `@Valid` + 全局异常处理 |
| 构建 | Maven | 3.9.x | `mvn spring-boot:run` |

---

## 系统架构

```
客户端（Web / 小程序）
        │  HTTP + Bearer Token
        ▼
┌─────────────────────────────────────────────────┐
│  Security 层                                     │
│  JwtAuthenticationFilter → Redis 白名单校验      │
│  → SecurityContext（LoginUser: id / 学号 / 角色）│
└─────────────────────────────────────────────────┘
        ▼
┌─────────────────────────────────────────────────┐
│  Controller 层    参数校验、取当前用户、统一包装  │
└─────────────────────────────────────────────────┘
        ▼
┌─────────────────────────────────────────────────┐
│  Service 层       业务规则、事务边界、状态流转    │
│  Auth / Room / Booking / CheckIn / Credit        │
└─────────────────────────────────────────────────┘
        ▼
┌─────────────────────────────────────────────────┐
│  Mapper 层（MyBatis-Plus + 手写 SQL）            │
│  行锁 / 重叠查询 / 条件更新                       │
└─────────────────────────────────────────────────┘
        ▼
   MySQL（6 张表）   Redis（登录态 / 列表缓存 / 消费幂等标记）

   业务模块（预约 / 签到 / 违约）
        │  事务提交后发消息
        ▼
   RabbitMQ  study.notify.exchange(topic) → study.notify.queue → 消费者
        │                                        │ 重试用尽
        │                                        ▼
        │                                  study.notify.dlq（死信留存）
        ▼
   notification 表  ◄──  通知服务（渲染正文 + 幂等落库）

   定时任务（每分钟）：超时未签到判违约 / 已到结束时间自动完成 / 提醒即将开始
```

### 目录结构

```
src/main/java/com/studyspace
├── cache/         Redis 缓存读写（自习室列表缓存：拼 key、回填、延迟双删）
├── common/        统一返回 Result、错误码 ResultCode、业务异常、全局异常处理
├── config/        SecurityConfig、MyBatis-Plus 自动填充
├── constants/     业务常量（预约编号前缀、违约类型、角色、MQ 队列与路由键）
├── controller/    Auth / User / Room / Booking / CheckIn / Violation / Notification
├── dto/           入参对象与分页包装 PageResult
├── entity/        User / Room / Seat / Booking / Violation / Notification
├── enums/         BookingStatus（含合法流转规则）、NotifyEvent、NotifyType
├── mapper/        MyBatis-Plus Mapper + 手写 SQL
├── mq/            RabbitMQ 配置、消息体、生产者、消费者、消息工厂
├── security/      JWT 工具、认证过滤器、Redis 会话仓库、当前用户工具
├── service/       业务接口与实现
├── task/          超时释放 / 到点完成 / 即将开始提醒
└── vo/            出参对象（不含密码等敏感字段）
```

---

## 核心设计

### 1. 时段重叠判定

两段时间有交集，当且仅当：

```
新的开始时间 < 已有的结束时间  且  新的结束时间 > 已有的开始时间
```

两端都是**严格小于 / 大于**。所以 `10:00–12:00` 与 `12:00–14:00` 是**不冲突**的——前后两位同学正好接上，写成 `<=` / `>=` 就会误判，这是该功能最容易出错的地方。

配合 `idx_seat_time (seat_id, start_time, end_time)` 索引，查询只扫目标座位的时间区间。

### 2. 并发抢座：先锁行，再判冲突

查与插之间存在时间窗口，两个人可能都查到"没人订"然后都插入。解法是把座位行锁住：

```sql
BEGIN;
SELECT * FROM `seat` WHERE id = ? AND deleted = 0 FOR UPDATE;   -- 锁住座位行
SELECT COUNT(*) FROM `booking`                                   -- 再判有没有重叠
 WHERE seat_id = ? AND status IN ('PENDING_CHECKIN','CHECKED_IN')
   AND start_time < ?  -- 新结束时间
   AND end_time   > ?; -- 新开始时间
INSERT INTO `booking` (...) VALUES (...);                        -- 为 0 才插入
COMMIT;                                                          -- 提交后锁释放
```

第二个请求会阻塞在 `FOR UPDATE`，等第一个人提交后再查，查到的是"已被预约"，直接返回冲突。不需要分布式锁，也不需要额外引入缓存做互斥。

### 3. 状态机：所有跳转只走一个出口

| 当前状态 | 含义 | 可流转到 |
| --- | --- | --- |
| `PENDING_CHECKIN` | 待签到 | `CHECKED_IN` / `CANCELLED` / `NO_SHOW` |
| `CHECKED_IN` | 使用中 | `COMPLETED` |
| `COMPLETED` | 已完成 | 终态 |
| `CANCELLED` | 已取消 | 终态 |
| `NO_SHOW` | 违约 | 终态 |

状态变更统一走 `BookingStatus.canTransitTo` 校验，且 UPDATE 语句一律带上 `AND status = 原状态`。并发场景下（比如学生点签到的同一秒定时任务判了违约），条件更新影响行数为 0，后到的操作直接放弃，不会把"使用中"改成"违约"这种脏数据。

### 4. 座位表状态 vs 预约表

座位表里的 `status` 只服务于座位图渲染；**能否预约永远以 `booking` 表的重叠查询为准**。两者不一致时以预约表为准——这条边界定清楚，能避免大量"座位显示空闲但订不上"的困惑。

### 5. 为什么不建时间片表

| 方案 | 数据量 | 逻辑 | 高并发性能 |
| --- | --- | --- | --- |
| 时间片（座位 × 半小时格子） | 5000 座 × 28 格 × 7 天 ≈ 98 万行 | 需定时预生成，漏生成就出错 | 好 |
| 起止时间 + 重叠 SQL（本项目） | 与真实预约数同量级 | 一条 SQL，直观可排查 | 够用 |

校园场景每天几百次预约，后者在正确性和可维护性上的收益远大于性能损失。

### 6. 自习室列表缓存：Cache-Aside + 延迟双删

列表页是全站最频繁的读接口，自习室数据却几天才改一次，所以整页结果按查询条件缓存成 JSON：

```
room:list:page:{page}:size:{size}:status:{status}:kw:{keyword}   TTL 10 分钟
```

- **读**：先 `GET`，命中直接返回；未命中查库后回填。空结果也回填，挡住"手快打错关键字"造成的重复穿透
- **写**：`createRoom` / `updateRoom` / `deleteRoom` / `generateSeats` 改完数据库，**事务提交后**才删缓存
- **为什么要等提交**：提交前删的话，读线程可能在新数据落库前回源、把旧值又写回缓存，缓存会一直脏到 TTL 过期
- **为什么删两次**：第一次删之后，仍可能有请求拿着删之前读到的旧数据回填，500 毫秒后再删一次兜底
- **为什么用 SCAN 不用 KEYS**：一个房间变动会波及"全部页 / 按状态筛 / 按关键字筛"一批 key，`KEYS` 会阻塞整个 Redis
- **兜底**：Redis 读写异常一律降级为未命中，列表接口退化为直查数据库，不会因为缓存挂了就不可用

座位布局和空闲座位接口**不缓存**——它们带实时占用状态，宁可多查一次库也不能返回过期的"空位"。

### 7. 通知为什么走 MQ，而不是在业务方法里直接写库

直接在 `create()` 里 `notificationMapper.insert()` 有两个绕不开的问题：

- **跟着业务事务走**：通知表任何异常都会把预约一起回滚，一个"附属功能"能拖垮主流程；
- **开新事务也一样**：`REQUIRES_NEW` 只是把回滚隔开，"写通知"的耗时仍然压在 HTTP 请求线程上。

走 MQ 之后，业务方法只负责把消息交给交换机然后立刻返回，落库、渲染文案、失败重试全在消费者线程完成。三个关键细节：

1. **提交后才发**：`NotifyProducer.publishAfterCommit()` 用 `TransactionSynchronization#afterCommit` 把投递挂在事务上。事务回滚时 `afterCommit` 根本不执行，不会发出"数据库里没有、学生却收到"的幽灵通知。
2. **投递失败不抛**：`convertAndSend` 外面套了 try-catch，只记 error 日志。RabbitMQ 挂掉时预约照样成功——通知是"尽力而为"，不是"必须成功"。
3. **消费端幂等**：RabbitMQ 是**至少一次**投递，消费者 ack 前宕机会重投。用 `messageId` 做 Redis `SET NX` 占位，重复消息直接跳过；若落库失败，会把刚写的标记删掉再抛异常，否则重投那次会被自己刚写的标记挡住，通知永久丢失。

**失败兜底**：消费抛异常 → 容器按 `spring.rabbitmq.listener.simple.retry` 重试（首次 + 2 次，1s/2s 退避）→ 仍失败则 reject 且不重回队列 → 按队列上的 `dead-letter-exchange` 转进 `study.notify.dlq`，管理台里能看到堆积，人工处理而不是悄悄丢掉。

**为什么"即将开始"提醒用定时扫描，不用延迟队列**：

- TTL + 死信只检查队头：先投"明天上午"（TTL 20h）、再投"今天下午"（TTL 2h），后者会被前者堵住，提醒直接迟到十几个小时；
- 延迟插件要额外装 `rabbitmq_delayed_message_exchange`，换台机器部署就得再装一遍。

定时扫描每分钟取 `[now+15min, now+16min)` 这一个左闭右开区间，把 `now` 截断到整分钟，相邻两轮首尾相接、不重不漏；重复执行的风险用 Redis 的 `notify:remind:{bookingId}` 标记兜住。

---

## 接口清单

统一前缀 `/api`，除注册和登录外均需 `Authorization: Bearer <token>`。

### 账号

| 方法 | 路径 | 说明 | 权限 |
| --- | --- | --- | --- |
| POST | `/api/register` | 学号注册 | 公开 |
| POST | `/api/login` | 登录，返回 token | 公开 |
| POST | `/api/logout` | 退出，清除登录态使令牌立即失效 | 登录 |
| GET | `/api/users/me` | 查看本人资料 | 登录 |
| PUT | `/api/users/me` | 修改昵称 / 邮箱 / 手机号 | 登录 |
| PUT | `/api/users/me/password` | 修改密码（需原密码，改后旧令牌失效、需重新登录） | 登录 |

### 自习室与座位

| 方法 | 路径 | 说明 | 权限 |
| --- | --- | --- | --- |
| GET | `/api/rooms?page=&size=&status=&keyword=` | 自习室列表（分页） | 登录 |
| GET | `/api/rooms/{id}` | 自习室详情 | 登录 |
| POST | `/api/rooms` | 新增自习室 | 管理员 |
| PUT | `/api/rooms/{id}` | 修改自习室 | 管理员 |
| DELETE | `/api/rooms/{id}` | 删除自习室 | 管理员 |
| GET | `/api/rooms/{id}/seats` | 座位布局与实时状态 | 登录 |
| POST | `/api/rooms/{id}/seats/batch` | 按行列批量生成座位 | 管理员 |
| GET | `/api/rooms/{id}/free-seats?date=&startTime=&endTime=` | 查询指定时段空闲座位 | 登录 |
| GET | `/api/rooms/{roomId}/recommended-seats?date=&startTime=&endTime=&limit=5` | 查询指定时段座位推荐 | 登录 |
| GET | `/api/admin/statistics?days=30` | 使用数据统计（1-90 天） | 管理员 |

### 预约

| 方法 | 路径 | 说明 | 权限 |
| --- | --- | --- | --- |
| POST | `/api/bookings` | 创建预约 | 登录 |
| GET | `/api/bookings?page=&size=&status=` | 我的预约（分页） | 登录 |
| GET | `/api/bookings/{id}` | 预约详情 | 本人 / 管理员 |
| DELETE | `/api/bookings/{id}?reason=` | 取消预约 | 本人 / 管理员 |

### 签到签退

| 方法 | 路径 | 说明 | 权限 |
| --- | --- | --- | --- |
| GET | `/api/bookings/{id}/check-in-code` | 获取签到码与窗口倒计时 | 本人 / 管理员 |
| POST | `/api/bookings/{id}/check-in` | 签到（需提交签到码） | 本人 |
| POST | `/api/bookings/{id}/check-out` | 签退 | 本人 |

### 违约与信用分

| 方法 | 路径 | 说明 | 权限 |
| --- | --- | --- | --- |
| GET | `/api/violations/me/credit` | 查看信用分、禁约状态与可预约提示 | 登录 |
| GET | `/api/violations/me?page=&size=&type=` | 我的违约记录（分页） | 登录 |
| GET | `/api/violations?page=&size=&type=&revoked=&keyword=` | 全量违约记录（可搜学号 / 昵称） | 管理员 |
| POST | `/api/violations/{id}/revoke` | 撤销违约并返还信用分 | 管理员 |
| POST | `/api/violations/manual` | 管理员手动扣分 | 管理员 |

### 消息通知

| 方法 | 路径 | 说明 | 权限 |
| --- | --- | --- | --- |
| GET | `/api/notifications?page=&size=&type=&unreadOnly=` | 我的通知（分页，可按分类筛选、只看未读） | 登录 |
| GET | `/api/notifications/unread-count` | 未读条数（消息中心角标） | 登录 |
| PUT | `/api/notifications/{id}/read` | 单条标记已读 | 本人 |
| PUT | `/api/notifications/read-all` | 全部标记已读，返回本次处理条数 | 登录 |

> 通知**只能由 MQ 消费端产生**，没有"新建通知"接口，避免前端伪造系统消息。接收人一律从令牌取，看不到别人的通知。

### 响应示例

```json
{ "code": 0, "message": "预约成功", "data": { "id": 12, "bookingNo": "BK20261125093015" } }
{ "code": 3004, "message": "该座位在所选时段已被预约", "data": null }
```

---

## 快速开始

### 环境要求

- JDK 17 及以上（本项目在 JDK 25 上运行）
- Maven 3.9+
- MySQL 8.0+
- Redis 8.x（用于登录态与列表缓存；未启动无法登录，列表接口会降级为直查数据库）
- RabbitMQ 4.x（用于预约通知；**未启动时业务照常可用**，只是收不到站内通知，日志里会有投递失败记录）

### RabbitMQ 启动（便携版，无需安装服务）

本项目在 `D:\develop\RabbitMQ-4.4.1` 下放了一份免安装的 RabbitMQ + Erlang，双击即可：

```bat
D:\develop\RabbitMQ-4.4.1\start-rabbitmq.bat
```

- 服务地址：`amqp://localhost:5672`，账号 `guest / guest`
- 管理台：<http://localhost:15672>（同样 `guest / guest`），能在 Queues 里看到 `study.notify.queue` 的 ready / consumers，演示时很直观
- 首次启动若提示 `PRECONDITION_FAILED`，说明 broker 上留着属性不一致的旧队列，去管理台把 `study.notify.*` 删掉后重启即可

### 使用虚拟机上的 Redis / RabbitMQ

`application.yaml` 里这两个中间件的地址都写成「环境变量 + 默认值」形式，默认值指向虚拟机 `192.168.200.128`：

| 中间件 | 环境变量 | 默认值 |
| --- | --- | --- |
| Redis | `REDIS_HOST` / `REDIS_PORT` / `REDIS_DB` / `REDIS_PASSWORD` | `192.168.200.128` / `6379` / `0` / 空 |
| RabbitMQ | `RABBITMQ_HOST` / `RABBITMQ_PORT` / `RABBITMQ_USERNAME` / `RABBITMQ_PASSWORD` / `RABBITMQ_VHOST` | `192.168.200.128` / `5672` / `guest` / `guest` / `/` |

切换环境不用改代码，启动前设置变量即可：

```bash
# 连虚拟机（账号或密码与默认不同时）
REDIS_PASSWORD=study123 RABBITMQ_USERNAME=study RABBITMQ_PASSWORD=study123 \
java -jar target/study-space-0.0.1-SNAPSHOT.jar

# 切回本机
REDIS_HOST=127.0.0.1 RABBITMQ_HOST=127.0.0.1 java -jar target/study-space-0.0.1-SNAPSHOT.jar
```

**两个必踩的坑：**

1. **RabbitMQ 的 `guest` 只允许本机连接**。虚拟机上的 broker 若没额外建远程账号，从宿主机连 `guest` 会被拒，日志里是 `PLAIN login refused: user 'guest' can only connect via localhost`。解决办法二选一：
   - 在虚拟机上建远程账号（只需一次）：
     ```bash
     rabbitmqctl add_user study study123
     rabbitmqctl set_permissions -p / study ".*" ".*" ".*"
     ```
   - 不想动虚拟机配置，就走 SSH 端口转发，让连接在 broker 看来来自本机：
     ```bash
     ssh -L 6379:127.0.0.1:6379 -L 5672:127.0.0.1:5672 -L 15672:127.0.0.1:15672 root@192.168.200.128
     # 另开终端
     REDIS_HOST=127.0.0.1 RABBITMQ_HOST=127.0.0.1 java -jar target/study-space-0.0.1-SNAPSHOT.jar
     ```
     这个方式同时绕过 Redis 的 `bind 127.0.0.1` 与 `protected-mode`，虚拟机上什么都不用改。

2. **Redis 若开了 `requirepass`，必须设 `REDIS_PASSWORD`**，否则启动后第一次登录直接 500，日志里是 `NOAUTH Authentication required`。


### 1. 初始化数据库

```bash
mysql -u root -p < sql/init.sql
```

脚本会创建 `study_space` 库、6 张表和演示数据，**可重复执行**（先 DROP 再 CREATE）。

### 2. 修改本地配置

编辑 `src/main/resources/application.yaml`：

```yaml
spring:
  datasource:
    url: jdbc:mysql://127.0.0.1:3306/study_space?serverTimezone=Asia/Shanghai
    username: root
    password: 你的密码
  data:
    redis:
      host: 127.0.0.1
      port: 6379
  rabbitmq:
    host: 127.0.0.1
    port: 5672
    username: guest
    password: guest
    virtual-host: /
```

### 3. 启动

```bash
mvn spring-boot:run
# 或
mvn -DskipTests package && java -jar target/study-space-0.0.1-SNAPSHOT.jar
```

服务默认监听 `8080`。

### 快速启动（Docker Compose）

#### 前置条件

- Docker Desktop（Windows / macOS）或已安装 Compose 插件的 Docker Engine。

在仓库根目录执行：

```bash
# 构建镜像并启动所有服务
docker compose up -d --build

# 查看服务日志
docker compose logs -f

# 停止服务并删除容器、网络及命名数据卷（数据库和 RabbitMQ 数据会一并清除）
docker compose down -v
```

首次启动时 MySQL 会执行 `sql/init.sql`，应用会等待 MySQL、Redis 和 RabbitMQ 健康检查通过后启动。请等待 MySQL 初始化完成后再登录。

| 服务 | 访问地址 / 端口 | 说明 |
| --- | --- | --- |
| 前端 | <http://localhost:5173> | Nginx 托管页面并代理 `/api` |
| 后端 | <http://localhost:8080> | Spring Boot API |
| MySQL | `localhost:3306` | 数据库 `study_space` |
| Redis | `localhost:6379` | 未配置密码 |
| RabbitMQ | `localhost:5672` | AMQP，默认账号 `guest / guest` |
| RabbitMQ 管理台 | <http://localhost:15672> | 默认账号 `guest / guest` |

演示账号见下方「演示账号」表。MySQL root 密码默认是 `123456`，可通过 `MYSQL_ROOT_PASSWORD` 覆盖；覆盖时应用会使用同一个变量连接数据库。修改 `sql/init.sql` 后，已有 MySQL 数据卷不会重新执行初始化脚本，需要先运行 `docker compose down -v` 清除数据卷再启动。

### 并发抢座测试

测试文件：`src/test/java/com/studyspace/ConcurrentBookingTest.java`。测试创建 12 个用户、一个自习室和一个座位，使用线程池与 `CountDownLatch` 同时预约同一座位和时段；断言恰好 1 个请求成功，其余请求冲突，数据库中只有 1 条有效预约。测试数据由测试自行创建，并在结束后清理。

前置条件：本地 MySQL 和 Redis 已启动，且已导入 `sql/init.sql` 中的 `study_space` 数据库。运行命令：

```bash
mvn -Dtest=ConcurrentBookingTest -DargLine="-Duser.timezone=Asia/Shanghai -Djava.net.preferIPv4Stack=true" test
```

最近一次结果：并发 12，成功 1，失败 11；失败均为 `SEAT_ALREADY_BOOKED(3004)`。测试汇总为 `Tests run: 1, Failures: 0, Errors: 0`。

### 4. 验证

```bash
# 登录拿 token
curl -X POST http://localhost:8080/api/login \
  -H "Content-Type: application/json" \
  -d '{"studentNo":"20230101001","password":"123456"}'

# 查空闲座位
curl "http://localhost:8080/api/rooms/1/free-seats?date=2026-11-25&startTime=10:00&endTime=12:00" \
  -H "Authorization: Bearer <token>"

# 创建预约
curl -X POST http://localhost:8080/api/bookings \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d '{"seatId":1,"startTime":"2026-11-25 10:00:00","endTime":"2026-11-25 12:00:00"}'

# 查站内通知（创建后等 1 秒，消息经 RabbitMQ 异步落库）
curl "http://localhost:8080/api/notifications?page=1&size=5" \
  -H "Authorization: Bearer <token>"

# 未读角标
curl "http://localhost:8080/api/notifications/unread-count" \
  -H "Authorization: Bearer <token>"
```

---

## 前端界面（frontend）

前端在 `frontend/` 目录，Vue 3 + Vite + Element Plus，接口通过 5173 → 8080 的代理转发，无需额外配置跨域。

```bash
cd frontend
npm install
npm run dev      # http://localhost:5173
npm run build    # 产物在 frontend/dist
```

学生端：自习室列表（带实时空闲统计）、选座预约（日期 + 时段 + 座位图）、我的预约（签到 / 签退 / 取消）、签到页（倒计时 + 4 位签到码）、信用分、消息中心、个人中心。

管理端：数据概览（座位状态分布、各自习室入座率、最近违约）、自习室管理（增删改 + 批量生成座位）、违约管理（撤销、手动扣分）。

移动端（APP 端）：学生端的手机布局在 `/m` 下，手机浏览器打开站点根路径会自动进入，电脑上可在用户菜单里点「手机版预览」。包含登录注册、自习室列表、选座预约、我的预约、签到签退、信用分、消息、我的八个页面，底部标签栏导航，选座页用底部操作条和确认抽屉。

前端细节（目录结构、页面与接口对应关系、移动端说明、设计说明）见 [`frontend/README.md`](frontend/README.md)。

---

## 配置说明

业务阈值集中在 `application.yaml`，答辩演示改参数无需重新编译：

| 配置项 | 默认值 | 含义 |
| --- | --- | --- |
| `booking.daily-limit` | 3 | 每人每天最多预约次数 |
| `booking.min-duration-minutes` | 60 | 单次预约最短时长（分钟） |
| `booking.cancel-free-minutes` | 15 | 开始前多少分钟以外取消免费 |
| `booking.check-in-early-minutes` | 15 | 签到窗口：开始前多少分钟开放 |
| `booking.check-in-late-minutes` | 15 | 签到窗口：开始后多少分钟截止 |
| `booking.credit-limit` | 60 | 低于该信用分禁止预约 |
| `booking.ban-days` | 7 | 低信用分解禁所需天数 |
| `violation.no-show-deduct` | 10 | 超时未签到扣分 |
| `violation.late-cancel-deduct` | 10 | 临近开始取消扣分 |
| `violation.manual-max-points` | 100 | 管理员手动扣分单次上限 |
| `notify.remind-minutes` | 15 | 预约开始前多少分钟发"即将开始"提醒 |
| `notify.consumer.prefetch` | 10 | 消费者单次预取条数 |
| `notify.consumer.max-retries` | 2 | 消费失败重试次数（首次之外，总计最多 3 次） |
| `notify.consumer.initial-interval-ms` | 1000 | 首次重试间隔，之后按 `multiplier` 递增 |
| `login.max-fail-times` | 5 | 连续登录失败几次锁定 |
| `login.lock-minutes` | 15 | 锁定时长 |
| `login.single-session` | true | 是否只允许一个有效会话 |
| `jwt.expire-minutes` | 120 | 令牌有效期 |
| `cache.room-list-ttl-minutes` | 10 | 自习室列表缓存有效期（分钟） |

> 生产环境请把 `jwt.secret` 与数据库密码移到环境变量。

---

## 演示账号

| 学号 | 密码 | 角色 | 说明 |
| --- | --- | --- | --- |
| `A0001` | `123456` | ADMIN | 系统管理员 |
| `20230101001` | `123456` | STUDENT | 张三，信用分 100 |
| `20230101002` | `123456` | STUDENT | 李四，信用分 90 |
| `20230101003` | `123456` | STUDENT | 王五，信用分 50（禁约中，可演示信用分拦截） |

---

## 开发进度

| 模块 | 状态 |
| --- | --- |
| 注册 / 登录 / 退出、JWT + Redis 会话 | ✅ |
| 个人资料、信用分查询 | ✅ |
| 自习室 CRUD、批量生成座位、座位布局 | ✅ |
| 空闲座位查询 | ✅ |
| 创建预约（冲突 / 重复 / 次数 / 信用分校验） | ✅ |
| 取消预约与扣分规则 | ✅ |
| 签到（窗口 + 签到码）、签退 | ✅ |
| 超时未签到自动违约、到点自动完成 | ✅ |
| 管理端违约记录查询与撤销 | ✅ |
| 修改密码（校验原密码，改后旧令牌立即失效） | ✅ |
| 自习室列表 Redis 缓存 | ✅ |
| 站内通知：MQ 异步投递、消息中心、已读管理 | ✅ |
| 预约提醒（开始前 15 分钟定时扫描 + MQ） | ✅ |
| 座位推荐（加权评分） | ✅ |
| 使用数据统计图表 | ✅ |
| Vue 3 前端页面 | ✅ |

---

## 说明

本项目为个人毕业设计，用于完整实践「需求分析 → 表设计 → 接口实现 → 并发与状态治理」的后端开发全流程。代码按模块分包，每个 Service 实现类头部都写明了该模块的业务铁律与边界条件，便于后续维护与答辩讲解。

License: MIT
