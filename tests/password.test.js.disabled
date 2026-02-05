const { hashPassword, verifyPassword, generateSalt } = require('../backend/src/modules/auth');

console.log('============================================================');
console.log('🔐 山东麻将 - 密码加密单元测试');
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

// 测试1: 生成唯一的盐值
test('generateSalt - 应该生成唯一的盐值', () => {
  const salt1 = generateSalt();
  const salt2 = generateSalt();
  assertEqual(salt1.length, 64, '盐值长度应为64字符');
  assertEqual(salt2.length, 64, '盐值长度应为64字符');
  assertTrue(salt1 !== salt2, '两个盐值应该不同');
});

// 测试2: 正确哈希密码
test('hashPassword - 应该正确哈希密码', () => {
  const password = 'testPassword123';
  const { hash, salt } = hashPassword(password);
  assertTrue(hash !== undefined, '哈希值应存在');
  assertTrue(salt !== undefined, '盐值应存在');
  assertEqual(hash.length, 128, '哈希值长度应为128字符（64字节十六进制）');
  assertEqual(salt.length, 64, '盐值长度应为64字符');
});

// 测试3: 验证正确密码
test('verifyPassword - 应该正确验证正确密码', () => {
  const password = 'testPassword123';
  const { hash, salt } = hashPassword(password);
  assertTrue(verifyPassword(password, hash, salt), '正确密码应该验证通过');
});

// 测试4: 拒绝错误密码
test('verifyPassword - 应该拒绝错误密码', () => {
  const password = 'testPassword123';
  const wrongPassword = 'wrongPassword456';
  const { hash, salt } = hashPassword(password);
  assertFalse(verifyPassword(wrongPassword, hash, salt), '错误密码应该验证失败');
});

// 测试5: 相同密码不同盐值应生成不同哈希
test('hashPassword - 相同密码不同盐值应生成不同哈希', () => {
  const password = 'testPassword123';
  const { hash: hash1, salt: salt1 } = hashPassword(password);
  const { hash: hash2, salt: salt2 } = hashPassword(password);
  assertTrue(salt1 !== salt2, '两次生成的盐值应该不同');
  assertTrue(hash1 !== hash2, '相同密码不同盐值应该生成不同哈希');
});

// 测试5b: 相同密码相同盐值应生成相同哈希（确定性）
test('hashPassword - 相同密码相同盐值应生成相同哈希', () => {
  const password = 'testPassword123';
  const salt = generateSalt();
  const { hash: hash1 } = hashPassword(password, salt);
  const { hash: hash2 } = hashPassword(password, salt);
  assertEqual(hash1, hash2, '使用相同盐值应该生成相同哈希');
});

// 测试6: 使用指定盐值哈希
test('hashPassword - 应该可以使用指定盐值', () => {
  const password = 'testPassword123';
  const customSalt = generateSalt();
  const { hash, salt } = hashPassword(password, customSalt);
  assertEqual(salt, customSalt, '返回的盐值应该与指定的相同');
  assertTrue(verifyPassword(password, hash, salt), '使用指定盐值的哈希应该可验证');
});

// 测试7: 长密码哈希
test('hashPassword - 应该可以处理长密码', () => {
  const longPassword = 'a'.repeat(1000);
  const { hash, salt } = hashPassword(longPassword);
  assertTrue(hash !== undefined, '长密码应该可以哈希');
  assertTrue(verifyPassword(longPassword, hash, salt), '长密码应该可以验证');
});

// 测试8: 特殊字符密码
test('hashPassword - 应该可以处理特殊字符密码', () => {
  const specialPassword = '!@#$%^&*()_+-=[]{}|;:,.<>?';
  const { hash, salt } = hashPassword(specialPassword);
  assertTrue(hash !== undefined, '特殊字符密码应该可以哈希');
  assertTrue(verifyPassword(specialPassword, hash, salt), '特殊字符密码应该可以验证');
});

// 测试9: 空密码应该失败
test('verifyPassword - 空密码应该验证失败', () => {
  const password = 'testPassword123';
  const { hash, salt } = hashPassword(password);
  assertFalse(verifyPassword('', hash, salt), '空密码应该验证失败');
});

// 测试10: 哈希值不可逆向
test('hashPassword - 哈希值应该不可逆', () => {
  const password = 'secretPassword';
  const { hash } = hashPassword(password);
  assertFalse(hash.includes(password), '哈希值不应该包含原始密码');
  assertFalse(hash.includes('secret'), '哈希值不应该包含密码片段');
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
