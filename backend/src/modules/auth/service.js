/**
 * 用户认证服务 - 真实数据库实现
 * 包含注册、登录、Token管理
 */

const crypto = require('crypto');
const jwt = require('jsonwebtoken');
// 导入统一数据库配置
const db = require('../../database');

// JWT密钥（生产环境应该使用环境变量）
const JWT_SECRET = process.env.JWT_SECRET || 'shandong-majiang-secret-key-2026';
const JWT_EXPIRES_IN = '24h';

// 密码加密配置（与 auth/index.js 保持一致）
const PASSWORD_CONFIG = {
  iterations: 100000,
  keyLength: 64,
  saltLength: 32,
  algorithm: 'sha512'
};

class AuthService {
    constructor() {
        this.db = db.getDatabase();
        console.log('✅ 认证服务数据库连接成功');
    }

    /**
     * 生成唯一ID
     */
    generateId() {
        return 'usr_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    }

    /**
     * 生成邀请码
     */
    generateInviteCode() {
        return Math.random().toString(36).substr(2, 8).toUpperCase();
    }

    /**
     * 生成随机盐
     */
    generateSalt(length = PASSWORD_CONFIG.saltLength) {
        return crypto.randomBytes(length).toString('hex');
    }

    /**
     * 使用PBKDF2加密密码
     */
    hashPassword(password, salt = null) {
        if (!salt) {
            salt = this.generateSalt();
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
    verifyPassword(password, hashedPassword, salt) {
        try {
            const { hash } = this.hashPassword(password, salt);
            return crypto.timingSafeEqual(
                Buffer.from(hash, 'hex'),
                Buffer.from(hashedPassword, 'hex')
            );
        } catch (error) {
            // 如果比较失败，回退到明文比较（向后兼容）
            console.log('密码验证失败，使用明文比较:', error.message);
            return password === hashedPassword;
        }
    }

    /**
     * 生成JWT Token
     */
    generateToken(userId) {
        return jwt.sign({ userId }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
    }

    /**
      * 验证JWT Token
      */
    verifyToken(token) {
        try {
            return jwt.verify(token, JWT_SECRET);
        } catch (error) {
            return null;
        }
    }

    /**
      * 用户注册 - 支持手机号或邮箱作为用户名
      * @param {string} account - 手机号或邮箱（作为用户名）
      * @param {string} password - 密码
      * @param {string} nickname - 昵称（可选，默认使用账号前几位）
      * @param {string} avatar - 头像URL（可选）
      */
    async register(account, password, nickname = null, avatar = null) {
        // 验证参数
        if (!account) {
            throw new Error('手机号或邮箱不能为空');
        }

        if (!password || password.length < 8) {
            throw new Error('密码至少需要8个字符');
        }

        // 判断账号类型（手机号或邮箱）
        const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(account);
        const isPhone = /^1[3-9]\d{9}$/.test(account);
        
        if (!isEmail && !isPhone) {
            throw new Error('账号必须是有效的手机号或邮箱');
        }

        // 检查账号是否已存在
        const existingUser = this.db.prepare('SELECT id FROM users WHERE username = ?').get(account);
        if (existingUser) {
            throw new Error('该账号已被注册');
        }

        // 设置昵称（如果没有提供，使用账号前缀）
        if (!nickname) {
            nickname = isPhone ? `用户${account.slice(-4)}` : account.split('@')[0];
        }

        // 创建用户
        const userId = this.generateId();
        const { hash: passwordHash, salt } = this.hashPassword(password);
        const inviteCode = this.generateInviteCode();
        
        const email = isEmail ? account : null;
        const phone = isPhone ? account : null;

        const stmt = this.db.prepare(`
            INSERT INTO users (id, username, password_hash, password_salt, email, phone, nickname, avatar, invite_code, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
        `);

        stmt.run(userId, account, passwordHash, salt, email, phone, nickname, avatar || 'default_avatar.png', inviteCode);

        // 生成Token
        const token = this.generateToken(userId);

        return {
            success: true,
            message: '注册成功',
            data: {
                token,
                user: {
                    id: userId,
                    username: account,
                    nickname,
                    email,
                    phone,
                    avatar: avatar || 'default_avatar.png',
                    balance: 0,
                    vipLevel: 0
                }
            }
        };
    }

    /**
     * 用户登录 - 支持手机号或邮箱
     */
    async login(account, password) {
        if (!account || !password) {
            throw new Error('账号和密码都是必填项');
        }

        // 判断账号类型
        const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(account);
        const isPhone = /^1[3-9]\d{9}$/.test(account);
        
        if (!isEmail && !isPhone) {
            throw new Error('账号必须是有效的手机号或邮箱');
        }

        // 查找用户（通过用户名、邮箱或手机号）
        let user = this.db.prepare('SELECT * FROM users WHERE username = ? AND status = ?').get(account, 'active');
        
        if (!user && isEmail) {
            user = this.db.prepare('SELECT * FROM users WHERE email = ? AND status = ?').get(account, 'active');
        }
        
        if (!user && isPhone) {
            user = this.db.prepare('SELECT * FROM users WHERE phone = ? AND status = ?').get(account, 'active');
        }
        
        if (!user) {
            throw new Error('账号或密码错误');
        }

        // 验证密码（使用盐值）
        const isValid = this.verifyPassword(password, user.password_hash, user.password_salt);
        if (!isValid) {
            throw new Error('账号或密码错误');
        }

        // 更新最后登录时间
        this.db.prepare("UPDATE users SET last_login_at = datetime('now') WHERE id = ?").run(user.id);

        // 生成Token
        const token = this.generateToken(user.id);

        return {
            success: true,
            message: '登录成功',
            data: {
                token,
                user: {
                    id: user.id,
                    username: user.username,
                    nickname: user.nickname,
                    avatar: user.avatar,
                    email: user.email,
                    phone: user.phone,
                    balance: user.balance,
                    vipLevel: user.vip_level,
                    vipExpireAt: user.vip_expire_at,
                    inviteCode: user.invite_code
                }
            }
        };
    }

    /**
     * 获取用户信息
     */
    getUserProfile(userId) {
        const user = this.db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
        if (!user) {
            throw new Error('用户不存在');
        }

        return {
            success: true,
            data: {
                id: user.id,
                username: user.username,
                nickname: user.nickname,
                email: user.email,
                phone: user.phone,
                avatar: user.avatar,
                balance: user.balance,
                vipLevel: user.vip_level,
                vipExpireAt: user.vip_expire_at,
                inviteCode: user.invite_code,
                lastLoginAt: user.last_login_at,
                createdAt: user.created_at
            }
        };
    }

    /**
     * 更新用户信息
     */
    updateUserProfile(userId, updates) {
        const allowedFields = ['nickname', 'email', 'phone', 'avatar'];
        const fields = [];
        const values = [];

        for (const [key, value] of Object.entries(updates)) {
            if (allowedFields.includes(key)) {
                fields.push(`${key} = ?`);
                values.push(value);
            }
        }

        if (fields.length === 0) {
            throw new Error('没有可更新的字段');
        }

        fields.push("updated_at = datetime('now')");
        values.push(userId);

        const stmt = this.db.prepare(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`);
        const result = stmt.run(...values);

        if (result.changes === 0) {
            throw new Error('用户不存在或更新失败');
        }

        return {
            success: true,
            message: '更新成功'
        };
    }

    /**
     * 更新用户头像
     */
    updateUserAvatar(userId, avatarUrl) {
        // 获取旧头像
        const user = this.db.prepare('SELECT avatar FROM users WHERE id = ?').get(userId);
        const oldAvatar = user ? user.avatar : null;
        
        // 删除旧头像文件
        if (oldAvatar && oldAvatar !== 'default_avatar.png') {
            const uploadService = require('../upload/service');
            uploadService.deleteOldAvatar(oldAvatar);
        }
        
        // 更新数据库
        const stmt = this.db.prepare("UPDATE users SET avatar = ?, updated_at = datetime('now') WHERE id = ?");
        const result = stmt.run(avatarUrl, userId);

        if (result.changes === 0) {
            throw new Error('用户不存在或更新失败');
        }

        return {
            success: true,
            message: '头像更新成功',
            data: { avatarUrl }
        };
    }

    /**
     * 修改密码
     */
    async changePassword(userId, oldPassword, newPassword) {
        if (!newPassword || newPassword.length < 8) {
            throw new Error('新密码至少需要8个字符');
        }

        // 获取用户
        const user = this.db.prepare('SELECT password_hash FROM users WHERE id = ?').get(userId);
        if (!user) {
            throw new Error('用户不存在');
        }

        // 验证旧密码
        const isValid = await this.verifyPassword(oldPassword, user.password_hash, user.password_salt);
        if (!isValid) {
            throw new Error('原密码错误');
        }

        // 更新密码
        const newHash = await this.hashPassword(newPassword);
        this.db.prepare("UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?").run(newHash, userId);

        return {
            success: true,
            message: '密码修改成功'
        };
    }

    /**
     * 从请求头解析Token
     */
    getUserIdFromToken(authHeader) {
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return null;
        }

        const token = authHeader.substring(7);
        const decoded = this.verifyToken(token);
        return decoded ? decoded.userId : null;
    }

    /**
     * 验证用户是否存在
     */
    userExists(userId) {
        const user = this.db.prepare('SELECT id FROM users WHERE id = ? AND status = ?').get(userId, 'active');
        return !!user;
    }

    /**
     * 根据用户名检查用户是否存在
     */
    userExistsByUsername(username) {
        if (!username) return false;
        const user = this.db.prepare('SELECT id FROM users WHERE username = ?').get(username);
        return !!user;
    }

    /**
     * 根据邮箱检查用户是否存在
     */
    userExistsByEmail(email) {
        if (!email) return false;
        const user = this.db.prepare('SELECT id FROM users WHERE email = ?').get(email);
        return !!user;
    }

    /**
     * 关闭数据库连接
     */
    close() {
        if (this.db) {
            this.db.close();
        }
    }
}

// 导出单例
module.exports = new AuthService();