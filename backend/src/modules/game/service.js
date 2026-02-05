const crypto = require('crypto');
const config = require('../../config');

/**
 * 获取游戏列表
 */
function getGames(req, res) {
  res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify({
    success: true,
    data: {
      games: [
        { id: 'mahjong', name: '山东麻将', players: 4, type: 'tile' },
        { id: 'gouji', name: '够级', players: 6, type: 'card' }
      ]
    }
  }));
}

/**
 * 获取房间列表
 */
function getRooms(req, res, database) {
  const userId = req.userId || 'guest';
  const user = database.users.find(u => u.id === userId);

  const availableRooms = database.rooms.filter(room => {
    if (!room.isPrivate) return true;
    return user && user.vipLevel > 0;
  });

  res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify({
    success: true,
    data: availableRooms.map(room => ({
      id: room.id,
      name: room.name,
      players: room.players.length,
      maxPlayers: room.maxPlayers,
      isPrivate: room.isPrivate,
      createdBy: room.createdBy
    }))
  }));
}

/**
 * 创建房间
 */
function createRoom(req, res, database) {
  const userId = req.userId || 'guest';
  const { roomName, isPrivate = false } = req.body || {};

  const user = database.users.find(u => u.id === userId);
  if (!user) {
    res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({
      success: false,
      message: '用户不存在'
    }));
    return;
  }

  const roomLimit = (user.vipLevel > 0) ?
    (config.game?.vipRoomLimit || 10) :
    (config.game?.defaultRoomLimit || 3);

  const userRoomCount = database.rooms.filter(r => r.createdBy === userId).length;
  if (userRoomCount >= roomLimit) {
    res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({
      success: false,
      message: `已达到房间数量上限（${roomLimit}个）`
    }));
    return;
  }

  const newRoom = {
    id: `room_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    name: roomName || `${user.username || '用户'}的房间`,
    isPrivate,
    maxPlayers: config.game?.maxPlayersPerRoom || 4,
    players: [userId],
    createdBy: userId,
    createdAt: new Date().toISOString()
  };

  database.rooms.push(newRoom);

  res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify({
    success: true,
    message: '房间创建成功',
    data: {
      roomId: newRoom.id,
      roomName: newRoom.name
    }
  }));
}

/**
 * 加入房间
 */
function joinRoom(req, res, database) {
  const userId = req.userId || 'guest';
  const { roomId } = req.body || {};

  if (!roomId) {
    res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({
      success: false,
      message: '缺少房间ID'
    }));
    return;
  }

  const room = database.rooms.find(r => r.id === roomId);
  if (!room) {
    res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({
      success: false,
      message: '房间不存在'
    }));
    return;
  }

  if (room.players.includes(userId)) {
    res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({
      success: false,
      message: '您已经在房间中'
    }));
    return;
  }

  if (room.players.length >= room.maxPlayers) {
    res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({
      success: false,
      message: '房间已满'
    }));
    return;
  }

  room.players.push(userId);

  res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify({
    success: true,
    message: '加入房间成功',
    data: {
      roomId: room.id,
      roomName: room.name,
      players: room.players.length,
      maxPlayers: room.maxPlayers
    }
  }));
}

module.exports = {
  getGames,
  getRooms,
  createRoom,
  joinRoom
};
