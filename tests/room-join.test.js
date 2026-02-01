/**
 * 山东麻将 - 进入房间功能测试
 * 测试进入房间的所有业务逻辑
 */

const http = require('http');

// 测试配置
const BASE_URL = 'http://localhost:3000';
const API_BASE = BASE_URL;

// 测试结果存储
const testResults = {
  passed: 0,
  failed: 0,
  tests: []
};

// 辅助函数：发起HTTP请求
function request(method, path, data = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, API_BASE);
    const options = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname,
      method: method,
      headers: {
        'Content-Type': 'application/json',
        ...headers
      }
    };

    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        try {
          resolve({
            statusCode: res.statusCode,
            body: JSON.parse(body)
          });
        } catch (e) {
          resolve({
            statusCode: res.statusCode,
            body: body
          });
        }
      });
    });

    req.on('error', reject);

    if (data) {
      req.write(JSON.stringify(data));
    }
    req.end();
  });
}

// 辅助函数：记录测试结果
function recordTest(name, passed, message = '') {
  const result = { name, passed, message };
  testResults.tests.push(result);
  if (passed) {
    testResults.passed++;
    console.log(`✅ ${name}`);
  } else {
    testResults.failed++;
    console.log(`❌ ${name}: ${message}`);
  }
}

// 测试：健康检查
async function testHealthCheck() {
  try {
    const res = await request('GET', '/api/health');
    recordTest('健康检查API', res.statusCode === 200 && res.body.success === true,
      `状态码: ${res.statusCode}, 响应: ${JSON.stringify(res.body)}`);
  } catch (e) {
    recordTest('健康检查API', false, e.message);
  }
}

// 测试：房间列表API
async function testRoomsList() {
  try {
    const res = await request('GET', '/api/rooms');
    const hasRooms = res.body.data && Array.isArray(res.body.data.rooms);
    recordTest('房间列表API', res.statusCode === 200 && hasRooms,
      `状态码: ${res.statusCode}, 响应: ${JSON.stringify(res.body)}`);
  } catch (e) {
    recordTest('房间列表API', false, e.message);
  }
}

// 测试：游戏列表API
async function testGamesList() {
  try {
    const res = await request('GET', '/api/games');
    const hasGames = res.body.data && Array.isArray(res.body.data.games);
    recordTest('游戏列表API', res.statusCode === 200 && hasGames,
      `状态码: ${res.statusCode}, 响应: ${JSON.stringify(res.body)}`);
  } catch (e) {
    recordTest('游戏列表API', false, e.message);
  }
}

// 测试：加入房间API - 未认证
async function testJoinRoomUnauthenticated() {
  try {
    const res = await request('POST', '/api/game/join-room', {
      roomId: 'game_001'
    });
    // 应该返回401未授权
    recordTest('加入房间API(未认证)', res.statusCode === 401,
      `状态码: ${res.statusCode}, 期望401, 实际响应: ${JSON.stringify(res.body)}`);
  } catch (e) {
    // 如果API不存在，也会失败
    recordTest('加入房间API(未认证)', false, `请求失败: ${e.message}`);
  }
}

// 测试：快速开始API - 未认证
async function testQuickStartUnauthenticated() {
  try {
    const res = await request('POST', '/api/game/quick-start');
    // 应该返回401未授权
    recordTest('快速开始API(未认证)', res.statusCode === 401,
      `状态码: ${res.statusCode}, 期望401`);
  } catch (e) {
    recordTest('快速开始API(未认证)', false, `请求失败: ${e.message}`);
  }
}

// 测试：创建房间API - 未认证
async function testCreateRoomUnauthenticated() {
  try {
    const res = await request('POST', '/api/game/create-room', {
      name: '测试房间',
      type: 'public',
      maxPlayers: 4,
      betAmount: 100
    });
    // 应该返回401未授权
    recordTest('创建房间API(未认证)', res.statusCode === 401,
      `状态码: ${res.statusCode}, 期望401`);
  } catch (e) {
    recordTest('创建房间API(未认证)', false, `请求失败: ${e.message}`);
  }
}

// 测试：支付相关API
async function testPaymentAPIs() {
  try {
    const res1 = await request('GET', '/api/payment/coin-packages');
    recordTest('虚拟币套餐API', res1.statusCode === 200,
      `状态码: ${res1.statusCode}`);
  } catch (e) {
    recordTest('虚拟币套餐API', false, `请求失败: ${e.message}`);
  }

  try {
    const res2 = await request('GET', '/api/payment/vip-plans');
    recordTest('VIP套餐API', res2.statusCode === 200,
      `状态码: ${res2.statusCode}`);
  } catch (e) {
    recordTest('VIP套餐API', false, `请求失败: ${e.message}`);
  }

  try {
    const res3 = await request('GET', '/api/payment/orders');
    recordTest('订单历史API', res3.statusCode === 200,
      `状态码: ${res3.statusCode}`);
  } catch (e) {
    recordTest('订单历史API', false, `请求失败: ${e.message}`);
  }
}

// 测试：页面路由
async function testPageRoutes() {
  const pages = [
    '/login.html',
    '/register.html',
    '/game-room.html',
    '/recharge.html'
  ];

  for (const page of pages) {
    try {
      const res = await request('GET', page);
      recordTest(`页面路由${page}`, res.statusCode === 200 && res.body.length > 0,
        `状态码: ${res.statusCode}`);
    } catch (e) {
      recordTest(`页面路由${page}`, false, e.message);
    }
  }
}

// 测试：旧版加入游戏API (兼容)
async function testLegacyJoinGame() {
  try {
    const res = await request('POST', '/join-game?gameId=game_001');
    recordTest('旧版加入游戏API', res.statusCode === 200,
      `状态码: ${res.statusCode}, 响应: ${JSON.stringify(res.body)}`);
  } catch (e) {
    recordTest('旧版加入游戏API', false, `请求失败: ${e.message}`);
  }
}

// 验证前端代码中的API调用是否存在
function validateFrontendAPICalls() {
  const fs = require('fs');
  const path = require('path');

  const frontendFiles = [
    path.join(__dirname, '..', 'frontend', 'public', 'js', 'app.js'),
    path.join(__dirname, '..', 'frontend', 'public', 'js', 'game.js')
  ];

  // 需要检查的API端点
  const requiredAPIs = [
    '/api/game/join-room',
    '/api/game/quick-start',
    '/api/game/create-room',
    '/api/payment/coin-packages',
    '/api/payment/vip-plans',
    '/api/payment/orders'
  ];

  console.log('\n📋 前端API调用验证:');

  for (const api of requiredAPIs) {
    let found = false;
    for (const file of frontendFiles) {
      try {
        const content = fs.readFileSync(file, 'utf-8');
        if (content.includes(api)) {
          found = true;
          break;
        }
      } catch (e) {
        // 文件不存在或无法读取
      }
    }
    recordTest(`前端调用API ${api}`, found,
      found ? '已调用' : '未调用（缺失）');
  }
}

// 验证server.ts中的API定义
function validateServerAPIDefinitions() {
  const fs = require('fs');
  const path = require('path');

  const serverFile = path.join(__dirname, '..', 'backend', 'src', 'server.ts');

  try {
    const content = fs.readFileSync(serverFile, 'utf-8');

    // 检查server.ts中是否定义了这些路由
    const apiDefinitions = [
      { name: '/api/game/join-room', pattern: /join-room|'join-room'/ },
      { name: '/api/game/quick-start', pattern: /quick-start|'quick-start'/ },
      { name: '/api/game/create-room', pattern: /create-room|'create-room'/ },
      { name: '/api/payment/coin-packages', pattern: /coin-packages|'coin-packages'/ },
      { name:/vip-plans '/api/payment', pattern: /vip-plans|'vip-plans'/ },
      { name: '/api/payment/orders', pattern: /payment\/orders|'payment\/orders'/ }
    ];

    console.log('\n📋 后端API定义验证:');

    for (const api of apiDefinitions) {
      const found = api.pattern.test(content);
      recordTest(`后端定义 ${api.name}`, found,
        found ? '已定义' : '未定义（缺失）');
    }

    // 检查变量名错误
    const appVariableBugs = [
      { name: 'app.post计算番数(第263行)', pattern: /app\.post\(['\"]\/api\/game\/calculate-fan/ },
      { name: 'app.post加入游戏(第283行)', pattern: /app\.post\(['\"]\/join-game['\"]/ },
      { name: 'app.post加入游戏2(第327行)', pattern: /app\.post\(['\"]\/join-game['\"]/ }
    ];

    console.log('\n🔍 变量名错误检查:');

    for (const bug of appVariableBugs) {
      const found = bug.pattern.test(content);
      recordTest(`检查${bug.name}`, !found,
        found ? '发现错误：使用app而非this.app' : '正常');
    }

  } catch (e) {
    console.log('无法读取server.ts:', e.message);
  }
}

// 主测试函数
async function runTests() {
  console.log('='.repeat(60));
  console.log('🀄 山东麻将 - 进入房间功能测试');
  console.log('='.repeat(60));

  // 第一部分：代码静态检查
  console.log('\n📁 代码静态检查');
  console.log('-'.repeat(40));
  validateFrontendAPICalls();
  validateServerAPIDefinitions();

  // 第二部分：API接口测试
  console.log('\n🌐 API接口测试');
  console.log('-'.repeat(40));
  await testHealthCheck();
  await testRoomsList();
  await testGamesList();
  await testLegacyJoinGame();
  await testJoinRoomUnauthenticated();
  await testQuickStartUnauthenticated();
  await testCreateRoomUnauthenticated();
  await testPaymentAPIs();
  await testPageRoutes();

  // 输出测试结果汇总
  console.log('\n' + '='.repeat(60));
  console.log('📊 测试结果汇总');
  console.log('='.repeat(60));
  console.log(`✅ 通过: ${testResults.passed}`);
  console.log(`❌ 失败: ${testResults.failed}`);
  console.log(`📈 总计: ${testResults.passed + testResults.failed}`);

  if (testResults.failed > 0) {
    console.log('\n❌ 失败的测试:');
    testResults.tests
      .filter(t => !t.passed)
      .forEach(t => console.log(`  - ${t.name}: ${t.message}`));
  }

  // 返回退出码
  process.exit(testResults.failed > 0 ? 1 : 0);
}

// 运行测试
runTests().catch(console.error);
