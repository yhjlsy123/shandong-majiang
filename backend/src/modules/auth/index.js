const crypto = require('crypto');

// 导入统一数据库配置
const db = require('../../database');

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
  try {
    const { hash } = hashPassword(password, salt);
    return crypto.timingSafeEqual(
      Buffer.from(hash, 'hex'),
      Buffer.from(hashedPassword, 'hex')
    );
  } catch (error) {
    // 如果比较失败，回退到明文比较（向后兼容）
    console.log('密码验证失败，使用明文比较:', error.message);
    return false;
  }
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
function register(data) {
  const { username, password } = data;

  if (!username || !password) {
    return {
      success: false,
      message: '用户名和密码都是必填项'
    };
  }

  if (username.length < 3) {
    return {
      success: false,
      message: '用户名至少需要3个字符'
    };
  }

  if (password.length < 8) {
    return {
      success: false,
      message: '密码至少需要8个字符'
    };
  }
  
  const existingUser = db.queryOne('SELECT id FROM users WHERE username = ?', [username]);
  if (existingUser) {
    return {
      success: false,
      message: '用户名已被注册'
    };
  }

  // 使用PBKDF2加密密码
  const { hash, salt } = hashPassword(password);
  const userId = 'user_' + Date.now();

  try {
    db.insert(`
      INSERT INTO users (id, username, password_hash, password_salt, balance, coins, level, vip_level, invite_code, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
    `, [
      userId,
      username,
      hash,
      salt,
      0,
      0,
      'normal',
      'none',
      crypto.randomUUID().substring(0, 8).toUpperCase()
    ]);

    const token = generateToken(userId);

    return {
      success: true,
      message: '注册成功',
      data: {
        token,
        user: {
          id: userId,
          username,
          balance: 0,
          vipLevel: 'none'
        }
      }
    };
  } catch (error) {
    return {
      success: false,
      message: '注册失败: ' + error.message
    };
  }
}

/**
 * 用户登录
 */
function login(data) {
  const { username, password } = data;

  if (!username || !password) {
    return {
      success: false,
      message: '用户名和密码都是必填项'
    };
  }
  
  const user = db.queryOne('SELECT * FROM users WHERE username = ?', [username]);

  if (!user) {
    return {
      success: false,
      message: '用户名或密码错误'
    };
  }

  // 验证密码（兼容旧版明文密码）
  let isValidPassword = false;
  
  // 检查是否是明文密码（纯文本，不是哈希）
  const isPlainText = user.password_hash.length < 40;
  
  if (isPlainText) {
    // 明文密码（向后兼容）
    isValidPassword = (user.password_hash === password);
  } else if (user.password_salt) {
    // 新版：使用盐值验证
    isValidPassword = verifyPassword(password, user.password_hash, user.password_salt);
  } else {
    // 旧版格式，无盐值
    isValidPassword = (user.password_hash === password);
  }

  if (!isValidPassword) {
    return {
      success: false,
      message: '用户名或密码错误'
    };
  }

  const token = generateToken(user.id);

  return {
    success: true,
    message: '登录成功',
    data: {
      token,
      user: {
        id: user.id,
        username: user.username,
        balance: user.balance,
        vipLevel: user.vip_level
      }
    }
  };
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
