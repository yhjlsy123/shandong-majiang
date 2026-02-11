# 🀄 山东麻将游戏系统

<div align="center">

![License](https://img.shields.io/badge/License-MIT-green.svg)
![Node.js](https://img.shields.io/badge/Node.js-20+-green.svg)
![Status](https://img.shields.io/badge/Status-Active-green.svg)

**作者**: yhjlsy123

一个完整的棋牌游戏平台，包含够级、麻将等多种游戏。

</div>

## ✨ 功能特性

### 🎮 游戏模块
- **够级房间** (gouji.html) - 6人扑克游戏
- **麻将房间** (mahjong.html) - 4人麻将游戏
- **游戏房间** (game-room.html) - 游戏对战

### 👥 社交系统
- **好友系统** (friends.html) - 好友添加、搜索、聊天
- **公会系统** (guild.html) - 公会创建、公会战、聊天

### 💰 会员与充值
- **充值页面** (recharge.html) - 支付宝/微信支付
- **VIP中心** (vip.html) - VIP会员体系
- **个人中心** (profile.html) - 用户资料、游戏统计

### 📊 数据管理
- **游戏记录** (game-records.html) - 对局历史
- **订单历史** (order-history.html) - 充值记录
- **排行榜** (rankings.html) - 玩家排行

### 🎯 赛事系统
- **赛事中心** (tournament.html) - 比赛活动

## 📁 项目结构

```
shandong-majiang/
├── 🎯 核心文件
│   ├── server.js                    # 主服务器 (Express + Socket.IO)
│   ├── backend/src/server.js        # 模块化后端服务器 v4.0
│   ├── backend/src/websocket/       # WebSocket实时通信
│   ├── backend/src/database.js      # 数据库连接
│   ├── package.json                # 项目配置
│   ├── docker-compose.yml          # Docker部署
│   ├── README.md                   # 本文档
│   ├── alipay.jpg                  # 支付宝收款码
│   ├── wechatpay.jpg               # 微信收款码
│   └── favicon.ico                 # 网站图标
│
├── 📁 frontend/public/              # 前端静态资源 ⭐
│   ├── index.html                  # 首页
│   ├── admin.html                  # 管理后台
│   │
│   ├── 🎮 游戏页面
│   │   ├── game-room.html         # 游戏房间
│   │   ├── gouji.html             # 够级游戏
│   │   └── mahjong.html           # 麻将游戏
│   │
│   ├── 👥 社交页面
│   │   ├── friends.html           # 好友系统
│   │   └── guild.html             # 公会系统
│   │
│   ├── 💰 会员页面
│   │   ├── profile.html           # 个人中心
│   │   ├── recharge.html          # 充值页面
│   │   ├── vip.html               # VIP中心
│   │   ├── game-records.html      # 游戏记录
│   │   └── order-history.html     # 订单历史
│   │
│   ├── 🎯 赛事页面
│   │   ├── tournament.html        # 赛事中心
│   │   └── rankings.html          # 排行榜
│   │
│   └── 📁 js/                     # 前端脚本
│       ├── websocket.js           # WebSocket通信
│       ├── api-client.js          # API客户端
│       ├── auth.js               # 认证模块
│       ├── game.js               # 游戏逻辑
│       ├── recharge.js           # 充值模块
│       ├── app.js                # 主应用
│       ├── admin.js              # 管理模块
│       ├── performance.js        # 性能监控
│       └── speech-service.js      # 语音服务
│
├── 📁 backend/src/                 # 后端源码
│   ├── server.js                  # 主服务器入口
│   ├── database.js               # 数据库配置
│   ├── websocket/service.js      # WebSocket服务
│   ├── test-db.js               # 数据库测试
│   │
│   └── 📁 modules/               # 业务模块
│       ├── auth/                 # 认证模块
│       │   ├── index.js
│       │   └── service.js
│       │
│       ├── user/                  # 用户模块
│       │   └── service.js
│       │
│       ├── game/                  # 游戏模块
│       │   ├── service.js        # 游戏服务
│       │   ├── gouji/            # 够级游戏
│       │   │   ├── service.js
│       │   │   ├── gouji-service.js
│       │   │   └── gouji-engine.js
│       │   └── mahjong/          # 麻将游戏
│       │       └── service.js
│       │
│       ├── payment/               # 支付模块
│       │   └── service.js
│       │
│       ├── chat/                 # 聊天模块
│       │   └── service.js
│       │
│       ├── social/               # 社交模块
│       │   └── service.js
│       │
│       ├── data/                 # 数据统计
│       │   ├── index.js
│       │   ├── service.js
│       │   └── test.js
│       │
│       ├── db/                   # 数据访问
│       │   ├── userDAL.js
│       │   └── orderDAL.js
│       │
│       └── upload/               # 文件上传
│           └── service.js
│
│   └── 📁 database/             # 数据库
│       └── init-sqlite.js       # SQLite初始化
│
├── 📁 docker/                   # Docker配置
├── 📁 data/                     # 数据目录
├── 📁 logs/                     # 日志目录
├── 📁 uploads/                  # 上传文件
└── 📁 tests/                    # 测试脚本
```

## 🚀 快速开始

### 环境要求
- Node.js 20+
- npm 或 pnpm

### 启动方式

**方式一：使用模块化后端**
```bash
cd shandong-majiang/backend/src
node server.js
```

**方式二：使用Docker**
```bash
docker-compose up -d
```

### 访问地址

| 页面 | 地址 |
|------|------|
| 首页 | http://localhost:3000/ |
| 游戏房间 | http://localhost:3000/game-room.html |
| 够级游戏 | http://localhost:3000/gouji.html |
| 麻将游戏 | http://localhost:3000/mahjong.html |
| 好友系统 | http://localhost:3000/friends.html |
| 公会系统 | http://localhost:3000/guild.html |
| 个人中心 | http://localhost:3000/profile.html |
| 充值页面 | http://localhost:3000/recharge.html |
| VIP中心 | http://localhost:3000/vip.html |
| 排行榜 | http://localhost:3000/rankings.html |
| 赛事中心 | http://localhost:3000/tournament.html |

## 🔧 技术栈

| 类别 | 技术 |
|------|------|
| 前端 | HTML5, CSS3, JavaScript, TailwindCSS |
| 后端 | Node.js, Express, Socket.IO |
| 数据库 | SQLite, Better-SQLite3 |
| 认证 | JWT, bcryptjs |
| 部署 | Docker, Docker Compose |
| 实时通信 | WebSocket (Socket.IO) |

## 📱 响应式适配

| 断点 | 设备 | 布局 |
|------|------|------|
| ≤360px | 超小屏 | 紧凑布局 |
| 361-480px | 小屏 | 标准布局 |
| 481-767px | 中屏 | 优化布局 |
| ≥768px | 大屏 | 完整布局 |

## 🎨 设计系统

### 颜色变量
```css
:root {
    --bg-dark: #1a1a2e;
    --accent-color: #4ecdc4;
    --gold-color: #ffd700;
    --primary-color: #c0392b;
    --success-color: #27ae60;
    --danger-color: #e74c3c;
}
```

## 💰 打赏支持

如果这个项目对您有帮助，欢迎打赏支持！

| 支付宝 | 微信支付 |
|--------|----------|
| ![支付宝](alipay.jpg) | ![微信支付](wechatpay.jpg) |

## 📄 许可证

MIT License

---

**项目状态**: ✅ 完成
**最后更新**: 2026年2月11日
