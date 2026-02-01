const crypto = require('crypto');
const config = require('../../config');

/**
 * 获取游戏列表
 */
function getGames(req, res) {
  res.json({
    success: true,
    data: [
      {
        id: 'shandong-majiang',
        name: '山东麻将',
        description: '经典山东麻将游戏',
        minPlayers: 2,
        maxPlayers: 4,
        features: ['经典玩法', '番数计算', '房间系统']
      }
    ]
  });
}

/**
 * 获取房间列表
 */
function getRooms(req, res, database) {
  const userId = req.userId;
  const user = database.users.find(u => u.id === userId);

  const availableRooms = database.rooms.filter(room => {
    if (!room.isPrivate) return true;
    return user && user.vipLevel > 0;
  });

  res.json({
    success: true,
    data: availableRooms.map(room => ({
      id: room.id,
      name: room.name,
      players: room.players.length,
      maxPlayers: room.maxPlayers,
      isPrivate: room.isPrivate,
      createdBy: room.createdBy
    }))
  });
}

/**
 * 创建房间
 */
function createRoom(req, res, database) {
  const userId = req.userId;
  const { roomName, isPrivate = false } = req.body;

  const user = database.users.find(u => u.id === userId);
  if (!user) {
    return res.status(404).json({
      success: false,
      message: '用户不存在'
    });
  }

  const roomLimit = user.vipLevel > 0 ?
    config.game.vipRoomLimit :
    config.game.defaultRoomLimit;

  const userRoomCount = database.rooms.filter(r => r.createdBy === userId).length;
  if (userRoomCount >= roomLimit) {
    return res.status(403).json({
      success: false,
      message: `已达到房间数量上限（${roomLimit}个）`
    });
  }

  const newRoom = {
    id: crypto.randomUUID(),
    name: roomName || `${user.username}的房间`,
    isPrivate,
    maxPlayers: config.game.maxPlayersPerRoom,
    players: [],
    createdBy: userId,
    createdAt: new Date().toISOString()
  };

  database.rooms.push(newRoom);

  res.json({
    success: true,
    message: '房间创建成功',
    data: {
      roomId: newRoom.id,
      roomName: newRoom.name
    }
  });
}

/**
 * 加入房间
 */
function joinRoom(req, res, database) {
  const userId = req.userId;
  const { roomId } = req.body;

  if (!roomId) {
    return res.status(400).json({
      success: false,
      message: '房间ID不能为空'
    });
  }

  const room = database.rooms.find(r => r.id === roomId);
  if (!room) {
    return res.status(404).json({
      success: false,
      message: '房间不存在'
    });
  }

  if (room.players.length >= room.maxPlayers) {
    return res.status(403).json({
      success: false,
      message: '房间已满'
    });
  }

  if (room.players.includes(userId)) {
    return res.status(400).json({
      success: false,
      message: '您已经在房间中'
    });
  }

  room.players.push(userId);

  res.json({
    success: true,
    message: '加入房间成功',
    data: {
      roomId: room.id,
      roomName: room.name,
      players: room.players.length,
      maxPlayers: room.maxPlayers
    }
  });
}

module.exports = {
  getGames,
  getRooms,
  createRoom,
  joinRoom
};
