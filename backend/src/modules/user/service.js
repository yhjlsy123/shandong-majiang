const crypto = require('crypto');

/**
 * 获取用户资料
 */
function getProfile(req, res, database) {
  const userId = req.userId;

  if (!userId) {
    return res.status(401).json({
      success: false,
      message: '未授权访问'
    });
  }

  const user = database.users.find(u => u.id === userId);
  if (!user) {
    return res.status(404).json({
      success: false,
      message: '用户不存在'
    });
  }

  res.json({
    success: true,
    data: {
      id: user.id,
      username: user.username,
      balance: user.balance,
      vipLevel: user.vipLevel,
      inviteCode: user.inviteCode,
      createdAt: user.createdAt
    }
  });
}

/**
 * 更新用户余额
 */
function updateBalance(userId, amount, database) {
  const user = database.users.find(u => u.id === userId);
  if (!user) {
    return false;
  }

  user.balance += amount;
  return true;
}

/**
 * 检查用户权限
 */
function hasPermission(userId, permission, database) {
  const user = database.users.find(u => u.id === userId);
  if (!user) {
    return false;
  }

  switch (permission) {
    case 'create_room':
      return user.vipLevel > 0;
    case 'vip_room':
      return user.vipLevel >= 1;
    default:
      return false;
  }
}

module.exports = {
  getProfile,
  updateBalance,
  hasPermission
};
