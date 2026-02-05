/**
 * 山东麻将 - 进入房间功能修复验证测试
 * 验证 server.ts 中的 bug 是否已修复
 */

const fs = require('fs');
const path = require('path');

console.log('='.repeat(60));
console.log('🀄 山东麻将 - 进入房间功能修复验证');
console.log('='.repeat(60));

// 读取 server.ts 文件
const serverFilePath = path.join(__dirname, '..', 'backend', 'src', 'server.ts');
let serverContent;

try {
  serverContent = fs.readFileSync(serverFilePath, 'utf-8');
  console.log('✅ 成功读取 server.ts 文件\n');
} catch (e) {
  console.log('❌ 无法读取 server.ts 文件:', e.message);
  process.exit(1);
}

// 测试结果
const results = [];

// 辅助函数：记录测试结果
function test(name, condition, message) {
  results.push({ name, passed: condition, message });
  if (condition) {
    console.log(`✅ ${name}`);
  } else {
    console.log(`❌ ${name}: ${message}`);
  }
}

console.log('🔍 验证变量名修复:');
console.log('-'.repeat(40));

// 1. 检查不再有错误的 'app.post' 模式（除了 this.app.post）
const appPostLines = serverContent.split('\n').filter((line, index) => {
  return line.includes("app.post('") || line.includes('app.post("');
});

test(
  '无错误的 app.post 调用',
  appPostLines.length === 0,
  `发现 ${appPostLines.length} 处使用 'app.post' 而非 'this.app.post' 的代码`
);

// 2. 检查计算番数路由使用正确的变量名
test(
  '计算番数路由使用 this.app.post',
  serverContent.includes("this.app.post('/api/game/calculate-fan',"),
  '计算番数路由未使用 this.app.post'
);

// 3. 检查支付创建路由使用正确的变量名
test(
  '支付创建路由使用 this.app.post',
  serverContent.includes("this.app.post('/api/payment/create',"),
  '支付创建路由未使用 this.app.post'
);

console.log('\n📋 验证新增API路由:');
console.log('-'.repeat(40));

// 4. 检查加入房间路由
test(
  '加入房间路由 /api/game/join-room 已定义',
  serverContent.includes("this.app.post('/api/game/join-room',"),
  '加入房间路由未定义'
);

// 5. 检查快速开始路由
test(
  '快速开始路由 /api/game/quick-start 已定义',
  serverContent.includes("this.app.post('/api/game/quick-start',"),
  '快速开始路由未定义'
);

// 6. 检查创建房间路由
test(
  '创建房间路由 /api/game/create-room 已定义',
  serverContent.includes("this.app.post('/api/game/create-room',"),
  '创建房间路由未定义'
);

// 7. 检查虚拟币套餐路由
test(
  '虚拟币套餐路由 /api/payment/coin-packages 已定义',
  serverContent.includes("this.app.get('/api/payment/coin-packages',"),
  '虚拟币套餐路由未定义'
);

// 8. 检查VIP套餐路由
test(
  'VIP套餐路由 /api/payment/vip-plans 已定义',
  serverContent.includes("this.app.get('/api/payment/vip-plans',"),
  'VIP套餐路由未定义'
);

// 9. 检查订单历史路由
test(
  '订单历史路由 /api/payment/orders 已定义',
  serverContent.includes("this.app.get('/api/payment/orders',"),
  '订单历史路由未定义'
);

console.log('\n🔗 验证前端API调用匹配:');
console.log('-'.repeat(40));

// 读取前端文件
const appJsPath = path.join(__dirname, '..', 'frontend', 'public', 'js', 'app.js');
let appJsContent;

try {
  appJsContent = fs.readFileSync(appJsPath, 'utf-8');
  console.log('✅ 成功读取 app.js 文件\n');
} catch (e) {
  console.log('⚠️ 无法读取 app.js 文件:', e.message);
  appJsContent = '';
}

// 10. 检查前端调用的API在后端是否定义
const apiCalls = [
  { name: 'join-room API调用', pattern: /['"]\/api\/game\/join-room['"]/ },
  { name: 'quick-start API调用', pattern: /['"]\/api\/game\/quick-start['"]/ },
  { name: 'create-room API调用', pattern: /['"]\/api\/game\/create-room['"]/ },
  { name: 'coin-packages API调用', pattern: /['"]\/api\/payment\/coin-packages['"]/ },
  { name: 'vip-plans API调用', pattern: /['"]\/api\/payment\/vip-plans['"]/ },
  { name: 'orders API调用', pattern: /['"]\/api\/payment\/orders['"]/ }
];

apiCalls.forEach(api => {
  test(
    `前端${api.name}已定义`,
    api.pattern.test(appJsContent),
    `前端${api.name}未找到`
  );
});

// 11. 检查前端调用与后端定义是否匹配
test(
  'join-room 前端后端匹配',
  serverContent.includes("'/api/game/join-room'") && appJsContent.includes("'/api/game/join-room'"),
  'join-room API 前后端不匹配'
);

test(
  'quick-start 前端后端匹配',
  serverContent.includes("'/api/game/quick-start'") && appJsContent.includes("'/api/game/quick-start'"),
  'quick-start API 前后端不匹配'
);

test(
  'create-room 前端后端匹配',
  serverContent.includes("'/api/game/create-room'") && appJsContent.includes("'/api/game/create-room'"),
  'create-room API 前后端不匹配'
);

// 输出汇总
console.log('\n' + '='.repeat(60));
console.log('📊 修复验证结果汇总');
console.log('='.repeat(60));

const passed = results.filter(r => r.passed).length;
const failed = results.filter(r => !r.passed).length;

console.log(`✅ 通过: ${passed}`);
console.log(`❌ 失败: ${failed}`);
console.log(`📈 总计: ${results.length}`);

if (failed > 0) {
  console.log('\n❌ 失败的验证:');
  results.filter(r => !r.passed).forEach(r => {
    console.log(`  - ${r.name}: ${r.message}`);
  });
}

console.log('\n📝 修复内容摘要:');
console.log('-'.repeat(40));
console.log('1. ✅ 修复 server.ts 中第263行: app.post -> this.app.post');
console.log('2. ✅ 修复 server.ts 中第283行: app.post -> this.app.post');
console.log('3. ✅ 新增 /api/game/join-room 加入房间API');
console.log('4. ✅ 新增 /api/game/quick-start 快速开始API');
console.log('5. ✅ 新增 /api/game/create-room 创建房间API');
console.log('6. ✅ 新增 /api/payment/coin-packages 虚拟币套餐API');
console.log('7. ✅ 新增 /api/payment/vip-plans VIP套餐API');
console.log('8. ✅ 新增 /api/payment/orders 订单历史API');

// 返回退出码
process.exit(failed > 0 ? 1 : 0);
