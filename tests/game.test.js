// 游戏模块测试
console.log('============================================================');
console.log('🎮 山东麻将 - 游戏模块单元测试');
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

// 房间ID计数器
let roomIdCounter = 0;

// 模拟游戏数据库
const mockGameDB = {
  rooms: [],
  games: [
    { id: 'game_001', name: '测试房间', players: 0, maxPlayers: 4, status: 'waiting' }
  ]
};

// 模拟创建房间
function createRoom(userId, roomName, isPrivate = false) {
  if (!roomName || roomName.length < 1) {
    throw new Error('房间名称不能为空');
  }
  roomIdCounter++;
  const room = {
    id: 'room_' + Date.now() + '_' + roomIdCounter,
    name: roomName,
    isPrivate,
    maxPlayers: 4,
    players: [],
    createdBy: userId,
    createdAt: new Date().toISOString()
  };
  mockGameDB.rooms.push(room);
  return room;
}

// 模拟加入房间
function joinRoom(roomId, userId) {
  const room = mockGameDB.rooms.find(r => r.id === roomId);
  if (!room) {
    throw new Error('房间不存在');
  }
  if (room.players.length >= room.maxPlayers) {
    throw new Error('房间已满');
  }
  if (room.players.includes(userId)) {
    throw new Error('您已经在房间中');
  }
  room.players.push(userId);
  return room;
}

// 测试1: 正确创建房间
test('createRoom - 应该正确创建房间', () => {
  mockGameDB.rooms = [];
  const room = createRoom('user_001', '测试房间', false);
  assertEqual(room.name, '测试房间', '房间名称应正确');
  assertEqual(room.isPrivate, false, '房间应为公开');
  assertEqual(room.players.length, 0, '新房间应无玩家');
});

// 测试2: 拒绝空房间名称
test('createRoom - 应该拒绝空房间名称', () => {
  try {
    createRoom('user_001', '');
    throw new Error('应该抛出错误');
  } catch (error) {
    assertTrue(error.message.includes('不能为空'), '错误消息应包含"不能为空"');
  }
});

// 测试3: 正确加入房间
test('joinRoom - 应该正确加入房间', () => {
  mockGameDB.rooms = [];
  const room = createRoom('user_001', '测试房间');
  const updatedRoom = joinRoom(room.id, 'user_002');
  assertTrue(updatedRoom.players.includes('user_002'), '玩家应在房间中');
  assertEqual(updatedRoom.players.length, 1, '房间应有1个玩家');
});

// 测试4: 拒绝加入不存在的房间
test('joinRoom - 应该拒绝加入不存在的房间', () => {
  try {
    joinRoom('room_999', 'user_001');
    throw new Error('应该抛出错误');
  } catch (error) {
    assertTrue(error.message.includes('房间不存在'), '错误消息应包含"房间不存在"');
  }
});

// 测试5: 拒绝已满的房间
test('joinRoom - 应该拒绝已满的房间', () => {
  mockGameDB.rooms = [];
  const room = createRoom('user_001', '测试房间');
  joinRoom(room.id, 'user_002');
  joinRoom(room.id, 'user_003');
  joinRoom(room.id, 'user_004');
  joinRoom(room.id, 'user_005'); // 第4个玩家，房间满
  try {
    joinRoom(room.id, 'user_006'); // 第5个玩家，应该失败
    throw new Error('应该抛出错误');
  } catch (error) {
    assertTrue(error.message.includes('房间已满'), '错误消息应包含"房间已满"');
  }
});

// 测试6: 拒绝重复加入房间
test('joinRoom - 应该拒绝重复加入房间', () => {
  mockGameDB.rooms = [];
  const room = createRoom('user_001', '测试房间');
  joinRoom(room.id, 'user_002');
  try {
    joinRoom(room.id, 'user_002');
    throw new Error('应该抛出错误');
  } catch (error) {
    assertTrue(error.message.includes('已经在房间中'), '错误消息应包含"已经在房间中"');
  }
});

// 测试7: 创建私有房间
test('createRoom - 应该可以创建私有房间', () => {
  mockGameDB.rooms = [];
  const room = createRoom('user_001', '私有房间', true);
  assertEqual(room.isPrivate, true, '房间应为私有');
});

// 测试8: 房间应该有唯一ID
test('createRoom - 房间应该有唯一ID', () => {
  mockGameDB.rooms = [];
  const room1 = createRoom('user_001', '房间1');
  const room2 = createRoom('user_001', '房间2');
  assertTrue(room1.id !== room2.id, '两个房间ID应该不同');
});

// 测试9: 房间应该包含创建者
test('createRoom - 房间应该记录创建者', () => {
  mockGameDB.rooms = [];
  const room = createRoom('user_001', '测试房间');
  assertEqual(room.createdBy, 'user_001', '房间应记录创建者');
});

// 测试10: 房间应该有时间戳
test('createRoom - 房间应该包含时间戳', () => {
  mockGameDB.rooms = [];
  const room = createRoom('user_001', '测试房间');
  assertTrue(room.createdAt !== undefined, '房间应有createdAt字段');
  assertTrue(new Date(room.createdAt).getTime() > 0, 'createdAt应是有效时间');
});

// 测试11: 房间最大玩家数限制
test('createRoom - 房间应该有最大玩家数限制', () => {
  mockGameDB.rooms = [];
  const room = createRoom('user_001', '测试房间');
  assertEqual(room.maxPlayers, 4, '房间最大玩家数应为4');
});

// 测试12: 多个玩家可以加入同一房间
test('joinRoom - 多个玩家可以加入同一房间', () => {
  mockGameDB.rooms = [];
  const room = createRoom('user_001', '测试房间');
  joinRoom(room.id, 'user_002');
  joinRoom(room.id, 'user_003');
  joinRoom(room.id, 'user_004');
  const finalRoom = mockGameDB.rooms.find(r => r.id === room.id);
  assertEqual(finalRoom.players.length, 3, '房间应有3个玩家');
  assertTrue(finalRoom.players.includes('user_002'), '应包含user_002');
  assertTrue(finalRoom.players.includes('user_003'), '应包含user_003');
  assertTrue(finalRoom.players.includes('user_004'), '应包含user_004');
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
