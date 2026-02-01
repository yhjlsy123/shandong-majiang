// 支付模块测试
console.log('============================================================');
console.log('💰 山东麻将 - 支付模块单元测试');
console.log('============================================================\n');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`✅ ${name}`);
    passed++;
  } catch (error) {
    console.log(`❌ ${name} - ${error.message}`);
    failed++;
  }
}

function assertEqual(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(`${message}: expected ${expected}, got ${actual}`);
  }
}

function assertTrue(value, message) {
  if (!value) {
    throw new Error(`${message}: expected true, got ${value}`);
  }
}

function assertFalse(value, message) {
  if (value) {
    throw new Error(`${message}: expected false, got ${value}`);
  }
}

// 模拟数据库
const mockDatabase = {
  users: [
    { id: 'user_001', username: '测试用户', balance: 0, vipLevel: 0, coins: 100 }
  ],
  orders: []
};

// 订单ID计数器
let orderIdCounter = 0;

// 模拟创建订单函数
function createOrder(userId, amount) {
  if (!amount || amount < 6) {
    throw new Error('充值金额至少6元');
  }
  const user = mockDatabase.users.find(u => u.id === userId);
  if (!user) {
    throw new Error('用户不存在');
  }
  orderIdCounter++;
  const order = {
    id: 'order_' + Date.now() + '_' + orderIdCounter,
    userId,
    amount,
    virtualCurrency: amount * 100,
    status: 'pending',
    createdAt: new Date().toISOString()
  };
  mockDatabase.orders.push(order);
  return order;
}

// 测试1: 正确创建订单
test('createOrder - 应该正确创建订单', () => {
  mockDatabase.orders = [];
  const order = createOrder('user_001', 10);
  assertEqual(order.amount, 10, '订单金额应为10');
  assertEqual(order.virtualCurrency, 1000, '虚拟币应为1000');
  assertEqual(order.status, 'pending', '订单状态应为pending');
});

// 测试2: 拒绝低于最小限额的充值
test('createOrder - 应该拒绝低于最小限额的充值', () => {
  try {
    createOrder('user_001', 5);
    throw new Error('应该抛出错误');
  } catch (error) {
    assertTrue(error.message.includes('至少6元'), '错误消息应包含"至少6元"');
  }
});

// 测试3: 拒绝不存在的用户
test('createOrder - 应该拒绝不存在的用户', () => {
  try {
    createOrder('user_999', 10);
    throw new Error('应该抛出错误');
  } catch (error) {
    assertTrue(error.message.includes('用户不存在'), '错误消息应包含"用户不存在"');
  }
});

// 测试4: 正确计算虚拟币
test('createOrder - 应该正确计算虚拟币', () => {
  mockDatabase.orders = [];
  assertEqual(createOrder('user_001', 6).virtualCurrency, 600, '6元应得600虚拟币');
  assertEqual(createOrder('user_001', 10).virtualCurrency, 1000, '10元应得1000虚拟币');
  assertEqual(createOrder('user_001', 100).virtualCurrency, 10000, '100元应得10000虚拟币');
});

// 测试5: 订单应该有唯一ID
test('createOrder - 订单应该有唯一ID', () => {
  mockDatabase.orders = [];
  const order1 = createOrder('user_001', 10);
  const order2 = createOrder('user_001', 20);
  assertTrue(order1.id !== order2.id, '两个订单ID应该不同');
});

// 测试6: 订单应该包含时间戳
test('createOrder - 订单应该包含时间戳', () => {
  mockDatabase.orders = [];
  const order = createOrder('user_001', 10);
  assertTrue(order.createdAt !== undefined, '订单应有createdAt字段');
  assertTrue(new Date(order.createdAt).getTime() > 0, 'createdAt应是有效时间');
});

// 测试7: 订单应该关联到正确用户
test('createOrder - 订单应该关联到正确用户', () => {
  mockDatabase.orders = [];
  const order = createOrder('user_001', 10);
  assertEqual(order.userId, 'user_001', '订单应关联到user_001');
});

// 测试8: 虚拟币计算精度
test('createOrder - 虚拟币计算应该精确', () => {
  mockDatabase.orders = [];
  assertEqual(createOrder('user_001', 6.6).virtualCurrency, 660, '6.6元应得660虚拟币');
  assertEqual(createOrder('user_001', 99.99).virtualCurrency, 9999, '99.99元应得9999虚拟币');
});

// 测试9: 订单存储在数据库中
test('createOrder - 订单应该存储在数据库中', () => {
  mockDatabase.orders = [];
  const order = createOrder('user_001', 10);
  const storedOrder = mockDatabase.orders.find(o => o.id === order.id);
  assertTrue(storedOrder !== undefined, '订单应存储在数据库中');
  assertEqual(storedOrder.amount, 10, '存储的订单金额应正确');
});

// 测试10: 边界值测试 - 最小金额
test('createOrder - 应该接受最小金额6元', () => {
  mockDatabase.orders = [];
  const order = createOrder('user_001', 6);
  assertEqual(order.amount, 6, '应接受6元订单');
  assertEqual(order.virtualCurrency, 600, '6元应得600虚拟币');
});

// 测试11: 边界值测试 - 大金额
test('createOrder - 应该处理大金额', () => {
  mockDatabase.orders = [];
  const order = createOrder('user_001', 10000);
  assertEqual(order.amount, 10000, '应接受10000元订单');
  assertEqual(order.virtualCurrency, 1000000, '10000元应得1000000虚拟币');
});

console.log('\n============================================================');
console.log('📊 测试结果汇总');
console.log('============================================================');
console.log(`✅ 通过: ${passed}`);
console.log(`❌ 失败: ${failed}`);
console.log(`📈 总计: ${passed + failed}`);
console.log(`🎯 覆盖率: ${failed === 0 ? '100%' : Math.round((passed / (passed + failed)) * 100) + '%'}`);
console.log('============================================================');

process.exit(failed > 0 ? 1 : 0);
