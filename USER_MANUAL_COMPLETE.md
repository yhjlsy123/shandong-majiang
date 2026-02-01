# 山东麻将虚拟币交易系统 - 完整使用说明书

## 📖 项目概述

山东麻将虚拟币交易系统是一个完整的企业级棋牌游戏支付解决方案，支持双重审核机制（管理员审核 + 自动识别），为游戏平台提供安全可靠的充值服务。

## 🎯 功能特色

### 💰 虚拟币充值
- **多种支付方式**: 支持支付宝、微信支付、银行卡转账
- **灵活金额选择**: 预设金额 + 自定义金额输入
- **实时汇率换算**: 1元 = 100虚拟币（可配置）
- **订单状态追踪**: 实时显示订单处理状态

### 🔐 双重审核机制
- **方式一：管理员审核**: 人工审核支付凭证，确保资金安全
- **方式二：自动识别**: OCR智能识别支付凭证，自动匹配规则

### 🛡️ 管理员后台
- **数据概览**: 实时统计今日充值、订单、用户数据
- **订单管理**: 分页、筛选、搜索、批量操作
- **收款码管理**: 添加、编辑、停用收款码
- **用户管理**: 用户列表、搜索、状态管理
- **系统设置**: 可配置充值参数和识别规则

### 📱 前端用户界面
- **现代化UI**: 渐变色彩、毛玻璃效果、流畅动画
- **响应式设计**: 完美适配桌面端和移动端
- **操作便捷**: 一键完成充值全流程
- **状态透明**: 实时反馈订单状态和处理进度

## 🚀 快速开始

### 系统要求
- **Node.js**: 18.0.0+
- **PostgreSQL**: 13+ (推荐15+)
- **内存**: 8GB+ (推荐16GB+)
- **存储**: 20GB+ 可用空间

### 安装步骤

#### 1. 克隆项目
```bash
git clone <repository-url>
cd shandong-majiang
```

#### 2. 安装依赖
```bash
# 安装后端依赖
cd backend
npm install

# 安装前端依赖（如果需要独立构建前端）
npm install
```

#### 3. 配置环境变量
```bash
# 复制环境变量模板
cp backend/.env.example backend/.env

# 编辑配置文件
notepad backend/.env
```

**必需配置项**:
```env
# 数据库配置
DB_HOST=localhost
DB_PORT=5432
DB_NAME=majiang_game
DB_USER=postgres
DB_PASSWORD=your_password

# JWT配置
JWT_SECRET=your-super-secret-key-change-in-production-2026
JWT_EXPIRES_IN=24h

# CORS配置
ALLOWED_ORIGINS=http://localhost:3000,http://localhost:3001

# 文件上传配置
MAX_PAYMENT_PROOF_SIZE=5242880
```

#### 4. 初始化数据库
```bash
cd backend
# 执行数据库初始化脚本
psql -U postgres -d majiang_game -f database/init/01-init.sql
psql -U postgres -d majiang_game -f database/init/02-auth.sql
psql -U postgres -d majiang_game -f database/init/03-payment.sql
```

#### 5. 启动服务
```bash
cd backend
npm start
```

### 访问地址
- **游戏主页**: http://localhost:3000
- **充值页面**: http://localhost:3000/recharge
- **后台管理**: http://localhost:3000/admin
- **API文档**: http://localhost:3000/api/health

## 📋 使用指南

### 👤 用户端操作流程

#### 注册/登录
1. 访问 http://localhost:3000
2. 点击"注册"创建账号或使用"登录"进入系统
3. **默认测试账号**:
   - 管理员: `admin@majiang.com` / `admin123`
   - 普通用户: `test@majiang.com` / `test123`

#### 虚拟币充值
1. 登录系统后，点击"💰 虚拟币充值"按钮
2. **选择充值金额**:
   - 快速选择：¥10、¥50、¥100、¥200、¥500、¥1000
   - 自定义金额：输入10-50000之间的任意金额
3. **选择支付方式**:
   - 查看收款码详情和说明
   - 根据指引选择最合适的支付方式
4. **完成支付**:
   - 使用对应支付方式扫描二维码
   - 输入正确金额完成支付
5. **上传凭证**:
   - 截图保存支付凭证（需包含金额、时间、收款人信息）
   - 点击或拖拽上传凭证图片
6. **等待确认**:
   - 自动识别：系统1-5分钟内自动确认
   - 人工审核：管理员在后台审核确认
7. **完成充值**: 虚拟币实时到账

#### 查看记录
1. 点击"充值记录"查看历史充值
2. 支持按状态筛选：全部、待确认、已完成
3. 显示详细的充值金额、时间、状态信息

### 🛡️ 管理员操作指南

#### 后台访问
1. 使用管理员账号登录系统
2. 访问 http://localhost:3000/admin

#### 收款码管理
1. **添加收款码**:
   - 点击"添加收款码"按钮
   - 选择支付类型：支付宝/微信/银行卡
   - 上传收款码图片
   - 设置账户信息和金额范围
   - 配置优先级（数值越大优先级越高）

2. **管理收款码**:
   - 编辑收款码信息
   - 启用/停用收款码
   - 调整显示优先级

#### 订单审核
1. **查看订单**:
   - 实时显示待确认订单
   - 按状态筛选：待支付、已支付、已确认、已拒绝、已过期
   - 支持按日期、支付方式、用户筛选

2. **审核操作**:
   - 查看订单详情和支付凭证
   - 确认到账：资金到账并增加用户虚拟币
   - 拒绝订单：拒绝支付并说明原因
   - 添加审核备注

3. **批量操作**:
   - 批量确认多个订单
   - 清理过期订单
   - 批量导出订单数据

#### 系统设置
1. **充值配置**:
   - 默认汇率：1元=多少虚拟币
   - 订单过期时间：30分钟（可调整）
   - 每日最大充值金额：10000元（可调整）
   - 启用/禁用自动确认

2. **自动识别设置**:
   - 金额容差：0.01元（可调整）
   - 最小置信度：80%（可调整）
   - 配置识别规则和匹配模式

## 🔧 高级配置

### 数据库优化

#### 索引优化
系统已预置关键索引，可根据需要添加额外索引：
```sql
-- 性能优化索引
CREATE INDEX CONCURRENTLY idx_recharge_orders_user_status ON recharge_orders(user_id, status);
CREATE INDEX CONCURRENTLY idx_coin_transactions_user_type_created ON coin_transactions(user_id, type, created_at DESC);
```

#### 分区策略
```sql
-- 按月分区订单表（月度数据清理）
CREATE TABLE recharge_orders_y2026_01 PARTITION OF recharge_orders
FOR VALUES FROM ('2026-01-01') TO ('2026-01-31');
```

### 系统监控

#### 应用监控
```bash
# 健康检查
curl http://localhost:3000/api/health

# 系统状态
curl http://localhost:3000/api/payment/admin/stats
```

#### 日志监控
```bash
# 查看应用日志
tail -f logs/app.log

# 查看支付相关日志
tail -f logs/payment.log
```

### 第三方集成

#### OCR服务配置
```typescript
// 支付宝OCR集成
const alipayOCR = {
  apiKey: 'your-alipay-api-key',
  endpoint: 'https://alipay-ocr.api.com',
  timeout: 30000
};

// 腾讯云OCR集成
const tencentOCR = {
  secretId: 'your-tencent-secret-id',
  secretKey: 'your-tencent-secret-key',
  endpoint: 'https://ocr.tencentcloudapi.com'
};
```

#### 支付接口集成
```typescript
// 支付宝支付接口
const alipayPay = {
  appId: 'your-alipay-app-id',
  privateKey: 'your-alipay-private-key',
  gateway: 'https://openapi.alipay.com/gateway.do'
};
```

## 🔒 安全配置

### JWT安全
```typescript
// 强制JWT密钥长度要求
const JWT_SECRET = 'at-least-32-characters-long-string';

// 设置合理的过期时间
const JWT_EXPIRES_IN = '24h'; // 生产环境推荐

// 添加指纹验证
const deviceFingerprint = generateDeviceFingerprint(req);
```

### 数据验证
```typescript
// 输入验证中间件
const validateInput = {
  amount: {
    type: 'number',
    min: 10,
    max: 50000
  },
  email: {
    type: 'string',
    format: 'email'
  }
};
```

### SQL注入防护
```typescript
// 使用参数化查询
const query = 'SELECT * FROM recharge_orders WHERE user_id = $1';
const result = await db.query(query, [userId]);
```

## 🚀 故障排除

### 常见问题

#### 数据库连接问题
```bash
# 检查数据库连接
psql -h localhost -U postgres -d majiang_game

# 检查表是否创建
\dt majiang_game
\dt+
```

#### 服务启动问题
```bash
# 检查端口占用
netstat -an | grep :3000

# 检查Node.js版本
node --version

# 检查依赖安装
npm list
```

#### API请求问题
```bash
# 检查API健康状态
curl -X GET http://localhost:3000/api/health

# 检查认证头
curl -H "Authorization: Bearer your-token" http://localhost:3000/api/user/profile
```

### 调试模式
```typescript
// 启用详细日志
process.env.NODE_ENV = 'development';
process.env.DEBUG = 'true';

// 数据库查询日志
const db = new DatabaseService({
  logging: true,
  max: 20
});
```

## 📊 性能优化

### 数据库性能
1. **连接池配置**：推荐max: 20
2. **索引策略**：根据查询模式添加索引
3. **分区策略**：按时间分区历史表
4. **缓存策略**：Redis缓存热点数据

### 应用性能
1. **压缩中间件**：启用Gzip压缩
2. **CDN加速**：静态资源CDN分发
3. **负载均衡**：支持水平扩展
4. **缓存机制**：内存缓存查询结果

### 前端性能
1. **代码分割**：按路由分割代码包
2. **懒加载**：按需加载页面模块
3. **资源优化**：图片压缩、CSS/JS压缩
4. **缓存策略**：合理使用浏览器缓存

## 🔄 升级部署

### 开发 → 生产
1. **环境变量检查**
2. **数据库迁移**
3. **依赖更新**
4. **配置验证**
5. **安全加固**

### 版本发布
1. **代码审查**
2. **集成测试**
3. **性能测试**
4. **安全扫描**
5. **灰度发布**

### 蓝布回滚
1. **数据备份**
2. **版本标签**
3. **回滚策略**
4. **监控验证**

## 📞 技术支持

### API文档
详细的API文档可通过以下方式获取：
```bash
# 获取API文档
curl http://localhost:3000/api/health

# 查看API路由
curl http://localhost:3000/api/payment/admin/stats
```

### 错误代码参考
| 错误代码 | 描述 | 解决方案 |
|---------|------|----------|
| PAYMENT_001 | 支付金额无效 | 检查金额范围（10-50000） |
| PAYMENT_002 | 收款码不存在 | 检查收款码ID或联系管理员 |
| PAYMENT_003 | 订单已过期 | 重新创建订单或联系管理员 |
| PAYMENT_004 | 余额不足 | 充值后重新尝试 |
| AUTH_001 | 认证失败 | 检查登录状态或重新登录 |

### 常见配置
```javascript
// 修改默认汇率
const EXCHANGE_RATE = 150; // 1元=150虚拟币

// 修改订单过期时间
const ORDER_EXPIRE_MINUTES = 60; // 60分钟过期

// 修改每日限额
const MAX_DAILY_AMOUNT = 20000; // 每日2万元
```

---

## 🎯 联系方式

### 技术支持
- **问题反馈**: 通过GitHub Issues报告问题
- **功能建议**: 欢迎提出改进建议和功能需求

### 商务合作
- **定制开发**: 支持根据需求定制功能
- **技术咨询**: 提供技术架构和实施建议

---

**山东麻将虚拟币交易系统**已完全就绪，可立即投入商业使用！ 🚀