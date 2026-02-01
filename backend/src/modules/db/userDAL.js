const { query } = require('../../config/database');

/**
 * 用户数据访问层 (User DAL)
 */
const userDAL = {
  /**
   * 创建新用户
   */
  async create(userData) {
    const sql = `
      INSERT INTO users (username, password_hash, password_salt, phone, email, invite_code)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING id, username, phone, email, balance, coins, level, score, invite_code, created_at
    `;
    const values = [
      userData.username,
      userData.password,
      userData.passwordSalt,
      userData.phone || null,
      userData.email || null,
      userData.inviteCode || null
    ];
    const result = await query(sql, values);
    return result.rows[0];
  },

  /**
   * 根据ID查找用户
   */
  async findById(id) {
    const sql = `
      SELECT id, username, phone, email, avatar, balance, coins, level, 
             vip_expiry, score, games_played, win_rate, invite_code, 
             last_login, created_at
      FROM users WHERE id = $1
    `;
    const result = await query(sql, [id]);
    return result.rows[0] || null;
  },

  /**
   * 根据用户名查找用户（包含密码信息）
   */
  async findByUsername(username) {
    const sql = 'SELECT * FROM users WHERE username = $1';
    const result = await query(sql, [username]);
    return result.rows[0] || null;
  },

  /**
   * 根据手机号查找用户
   */
  async findByPhone(phone) {
    const sql = 'SELECT * FROM users WHERE phone = $1';
    const result = await query(sql, [phone]);
    return result.rows[0] || null;
  },

  /**
   * 根据邮箱查找用户
   */
  async findByEmail(email) {
    const sql = 'SELECT * FROM users WHERE email = $1';
    const result = await query(sql, [email]);
    return result.rows[0] || null;
  },

  /**
   * 更新用户信息
   */
  async update(id, userData) {
    const sql = `
      UPDATE users 
      SET balance = COALESCE($2, balance),
          coins = COALESCE($3, coins),
          level = COALESCE($4, level),
          vip_expiry = COALESCE($5, vip_expiry),
          score = COALESCE($6, score),
          games_played = COALESCE($7, games_played),
          win_rate = COALESCE($8, win_rate),
          last_login = CURRENT_TIMESTAMP
      WHERE id = $1
      RETURNING id, username, balance, coins, level, score, last_login
    `;
    const result = await query(sql, [
      id,
      userData.balance,
      userData.coins,
      userData.level,
      userData.vipExpiry,
      userData.score,
      userData.gamesPlayed,
      userData.winRate
    ]);
    return result.rows[0];
  },

  /**
   * 更新用户密码
   */
  async updatePassword(id, passwordHash, passwordSalt) {
    const sql = `
      UPDATE users 
      SET password_hash = $2, password_salt = $3
      WHERE id = $1
      RETURNING id
    `;
    const result = await query(sql, [id, passwordHash, passwordSalt]);
    return result.rows[0];
  },

  /**
   * 获取所有用户（用于排行榜）
   */
  async findAll(limit = 100) {
    const sql = `
      SELECT id, username, avatar, score, level, games_played, win_rate
      FROM users
      ORDER BY score DESC
      LIMIT $1
    `;
    const result = await query(sql, [limit]);
    return result.rows;
  },

  /**
   * 删除用户
   */
  async delete(id) {
    const sql = 'DELETE FROM users WHERE id = $1 RETURNING id';
    const result = await query(sql, [id]);
    return result.rows[0];
  }
};

module.exports = userDAL;
