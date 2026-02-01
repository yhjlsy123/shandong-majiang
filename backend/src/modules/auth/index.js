const crypto = require('crypto');

// 密码加密配置
const PASSWORD_CONFIG = {
  iterations: 100000,
  keyLength: 64,
  saltLength: 32,
  algorithm: 'sha512'
};

/**
 * 生成随机盐
 */
function generateSalt(length = PASSWORD_CONFIG.saltLength) {
  return crypto.randomBytes(length).toString('hex');
}

/**
 * 使用PBKDF2加密密码
 */
function hashPassword(password, salt = null) {
  if (!salt) {
    salt = generateSalt();
  }

  const hash = crypto.pbkdf2Sync(
    password,
    salt,
    PASSWORD_CONFIG.iterations,
    PASSWORD_CONFIG.keyLength,
    PASSWORD_CONFIG.algorithm
  );

  return {
    hash: hash.toString('hex'),
    salt: salt
  };
}

/**
 * 验证密码
 */
function verifyPassword(password, hashedPassword, salt) {
  const { hash } = hashPassword(password, salt);
  return crypto.timingSafeEqual(
    Buffer.from(hash, 'hex'),
    Buffer.from(hashedPassword, 'hex')
  );
}

/**
 * 从Token中解析用户ID
 */
function getUserIdFromToken(authHeader) {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.substring(7);
  try {
    const decoded = Buffer.from(token, 'base64').toString('utf-8');
    const parts = decoded.split('.');
    if (parts.length !== 2) return null;
    return parts[0] || null;
  } catch {
    return null;
  }
}

/**
 * 生成Token
 */
function generateToken(userId) {
  const payload = `${userId}.${Date.now()}`;
  return Buffer.from(payload).toString('base64');
}

/**
 * 用户注册
 */
function register(req, res, database) {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({
      success: false,
      message: '用户名和密码都是必填项'
    });
  }

  if (username.length < 3) {
    return res.status(400).json({
      success: false,
      message: '用户名至少需要3个字符'
    });
  }

  if (password.length < 8) {
    return res.status(400).json({
      success: false,
      message: '密码至少需要8个字符'
    });
  }

  const existingUser = database.users.find(u => u.username === username);
  if (existingUser) {
    return res.status(400).json({
      success: false,
      message: '用户名已被注册'
    });
  }

  // 使用PBKDF2加密密码
  const { hash, salt } = hashPassword(password);

  const newUser = {
    id: crypto.randomUUID(),
    username,
    password: hash,
    passwordSalt: salt,
    balance: 0,
    vipLevel: 0,
    inviteCode: crypto.randomUUID().substring(0, 8).toUpperCase(),
    createdAt: new Date().toISOString()
  };

  database.users.push(newUser);
  const token = generateToken(newUser.id);

  res.json({
    success: true,
    message: '注册成功',
    data: {
      token,
      user: {
        id: newUser.id,
        username: newUser.username,
        balance: newUser.balance,
        vipLevel: newUser.vipLevel
      }
    }
  });
}

/**
 * 用户登录
 */
function login(req, res, database) {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({
      success: false,
      message: '用户名和密码都是必填项'
    });
  }

  const user = database.users.find(u => u.username === username);
  if (!user) {
    return res.status(401).json({
      success: false,
      message: '用户名或密码错误'
    });
  }

  // 验证密码（兼容旧版明文密码）
  let isValidPassword = false;
  if (user.passwordSalt) {
    // 新版：使用盐值验证
    isValidPassword = verifyPassword(password, user.password, user.passwordSalt);
  } else {
    // 旧版：明文密码（向后兼容）
    isValidPassword = (user.password === password);
  }

  if (!isValidPassword) {
    return res.status(401).json({
      success: false,
      message: '用户名或密码错误'
    });
  }

  const token = generateToken(user.id);

  res.json({
    success: true,
    message: '登录成功',
    data: {
      token,
      user: {
        id: user.id,
        username: user.username,
        balance: user.balance,
        vipLevel: user.vipLevel
      }
    }
  });
}

module.exports = {
  getUserIdFromToken,
  generateToken,
  register,
  login,
  hashPassword,
  verifyPassword,
  generateSalt
};
