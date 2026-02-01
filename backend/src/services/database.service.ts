import { Pool } from 'pg';
import { 
  User, 
  UserProfile, 
  UserSession, 
  UserStats,
  GameHistory,
  UserPreferences,
  ApiResponse 
} from '../types/auth';

export class DatabaseService {
  private pool: Pool;

  constructor() {
    this.pool = new Pool({
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '5432'),
      database: process.env.DB_NAME || 'majiang_game',
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || 'password',
      max: 20, // 最大连接数
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 2000,
    });

    // 监听连接事件
    this.pool.on('connect', () => {
      console.log('数据库连接已建立');
    });

    this.pool.on('error', (err) => {
      console.error('数据库连接错误:', err);
    });
  }

  /**
   * 执行查询
   */
  async query(text: string, params?: any[]): Promise<any> {
    const start = Date.now();
    try {
      const res = await this.pool.query(text, params);
      const duration = Date.now() - start;
      console.log('数据库查询执行', { text, duration, rows: res.rowCount });
      return res;
    } catch (error) {
      console.error('数据库查询失败:', { text, error });
      throw error;
    }
  }

  /**
   * 创建用户
   */
  async createUser(userData: Partial<User>): Promise<User | null> {
    const text = `
      INSERT INTO users (username, email, password_hash, avatar, score, level, coins, achievements)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *
    `;
    
    const values = [
      userData.username,
      userData.email,
      userData.passwordHash,
      userData.avatar || 'default_avatar.png',
      userData.score || 0,
      userData.level || 1,
      userData.coins || 1000,
      JSON.stringify(userData.achievements || [])
    ];

    try {
      const result = await this.query(text, values);
      if (result.rows.length > 0) {
        return this.mapRowToUser(result.rows[0]);
      }
      return null;
    } catch (error) {
      if (error.code === '23505') { // 唯一约束违反
        if (error.constraint?.includes('email')) {
          throw new Error('EMAIL_ALREADY_EXISTS');
        } else if (error.constraint?.includes('username')) {
          throw new Error('USERNAME_ALREADY_EXISTS');
        }
      }
      throw error;
    }
  }

  /**
   * 根据邮箱查找用户
   */
  async findUserByEmail(email: string): Promise<User | null> {
    const text = 'SELECT * FROM users WHERE email = $1 AND is_active = true';
    
    try {
      const result = await this.query(text, [email]);
      if (result.rows.length > 0) {
        return this.mapRowToUser(result.rows[0]);
      }
      return null;
    } catch (error) {
      console.error('查找用户失败:', error);
      throw error;
    }
  }

  /**
   * 根据用户名查找用户
   */
  async findUserByUsername(username: string): Promise<User | null> {
    const text = 'SELECT * FROM users WHERE username = $1 AND is_active = true';
    
    try {
      const result = await this.query(text, [username]);
      if (result.rows.length > 0) {
        return this.mapRowToUser(result.rows[0]);
      }
      return null;
    } catch (error) {
      console.error('查找用户失败:', error);
      throw error;
    }
  }

  /**
   * 根据ID查找用户
   */
  async findUserById(userId: string): Promise<User | null> {
    const text = 'SELECT * FROM users WHERE id = $1 AND is_active = true';
    
    try {
      const result = await this.query(text, [userId]);
      if (result.rows.length > 0) {
        return this.mapRowToUser(result.rows[0]);
      }
      return null;
    } catch (error) {
      console.error('查找用户失败:', error);
      throw error;
    }
  }

  /**
   * 获取用户资料（不包含敏感信息）
   */
  async getUserProfile(userId: string): Promise<UserProfile | null> {
    const text = `
      SELECT id, username, email, avatar, score, level, games_played, win_rate, coins, achievements
      FROM users 
      WHERE id = $1 AND is_active = true
    `;
    
    try {
      const result = await this.query(text, [userId]);
      if (result.rows.length > 0) {
        const row = result.rows[0];
        return {
          id: row.id,
          username: row.username,
          email: row.email,
          avatar: row.avatar,
          score: row.score,
          level: row.level,
          gamesPlayed: row.games_played,
          winRate: parseFloat(row.win_rate),
          coins: row.coins,
          achievements: row.achievements || []
        };
      }
      return null;
    } catch (error) {
      console.error('获取用户资料失败:', error);
      throw error;
    }
  }

  /**
   * 更新用户最后登录时间
   */
  async updateLastLogin(userId: string): Promise<boolean> {
    const text = 'UPDATE users SET last_login_at = CURRENT_TIMESTAMP WHERE id = $1';
    
    try {
      const result = await this.query(text, [userId]);
      return result.rowCount > 0;
    } catch (error) {
      console.error('更新最后登录时间失败:', error);
      throw error;
    }
  }

  /**
   * 更新用户资料
   */
  async updateUser(userId: string, updates: Partial<User>): Promise<boolean> {
    const fields = [];
    const values = [];
    let paramIndex = 1;

    // 构建动态更新语句
    if (updates.username) {
      fields.push(`username = $${paramIndex++}`);
      values.push(updates.username);
    }
    if (updates.avatar) {
      fields.push(`avatar = $${paramIndex++}`);
      values.push(updates.avatar);
    }
    if (updates.score !== undefined) {
      fields.push(`score = $${paramIndex++}`);
      values.push(updates.score);
    }
    if (updates.level !== undefined) {
      fields.push(`level = $${paramIndex++}`);
      values.push(updates.level);
    }
    if (updates.gamesPlayed !== undefined) {
      fields.push(`games_played = $${paramIndex++}`);
      values.push(updates.gamesPlayed);
    }
    if (updates.winRate !== undefined) {
      fields.push(`win_rate = $${paramIndex++}`);
      values.push(updates.winRate);
    }
    if (updates.coins !== undefined) {
      fields.push(`coins = $${paramIndex++}`);
      values.push(updates.coins);
    }
    if (updates.achievements) {
      fields.push(`achievements = $${paramIndex++}`);
      values.push(JSON.stringify(updates.achievements));
    }

    if (fields.length === 0) {
      return true; // 没有需要更新的字段
    }

    values.push(userId);
    const text = `UPDATE users SET ${fields.join(', ')} WHERE id = $${paramIndex}`;
    
    try {
      const result = await this.query(text, values);
      return result.rowCount > 0;
    } catch (error) {
      if (error.code === '23505') { // 唯一约束违反
        if (error.constraint?.includes('username')) {
          throw new Error('USERNAME_ALREADY_EXISTS');
        }
      }
      console.error('更新用户资料失败:', error);
      throw error;
    }
  }

  /**
   * 创建用户会话
   */
  async createUserSession(session: Partial<UserSession>): Promise<UserSession | null> {
    const text = `
      INSERT INTO user_sessions (user_id, token_hash, expires_at, ip_address, user_agent)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *
    `;
    
    const values = [
      session.userId,
      session.tokenHash,
      session.expiresAt,
      session.ipAddress,
      session.userAgent
    ];

    try {
      const result = await this.query(text, values);
      if (result.rows.length > 0) {
        return this.mapRowToSession(result.rows[0]);
      }
      return null;
    } catch (error) {
      console.error('创建会话失败:', error);
      throw error;
    }
  }

  /**
   * 查找有效的用户会话
   */
  async findValidSession(tokenHash: string): Promise<UserSession | null> {
    const text = `
      SELECT * FROM user_sessions 
      WHERE token_hash = $1 AND is_active = true AND expires_at > CURRENT_TIMESTAMP
    `;
    
    try {
      const result = await this.query(text, [tokenHash]);
      if (result.rows.length > 0) {
        return this.mapRowToSession(result.rows[0]);
      }
      return null;
    } catch (error) {
      console.error('查找会话失败:', error);
      throw error;
    }
  }

  /**
   * 更新会话活动时间
   */
  async updateSessionActivity(tokenHash: string): Promise<boolean> {
    const text = `
      UPDATE user_sessions 
      SET last_activity = CURRENT_TIMESTAMP 
      WHERE token_hash = $1
    `;
    
    try {
      const result = await this.query(text, [tokenHash]);
      return result.rowCount > 0;
    } catch (error) {
      console.error('更新会话活动时间失败:', error);
      throw error;
    }
  }

  /**
   * 使用户会话失效
   */
  async invalidateUserSessions(userId: string): Promise<boolean> {
    const text = 'UPDATE user_sessions SET is_active = false WHERE user_id = $1';
    
    try {
      const result = await this.query(text, [userId]);
      return result.rowCount > 0;
    } catch (error) {
      console.error('使用户会话失效失败:', error);
      throw error;
    }
  }

  /**
   * 添加游戏历史记录
   */
  async addGameHistory(gameHistory: Partial<GameHistory>): Promise<GameHistory | null> {
    const text = `
      INSERT INTO game_history (user_id, game_id, result, score, coins_change, duration, opponents)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *
    `;
    
    const values = [
      gameHistory.userId,
      gameHistory.gameId,
      gameHistory.result,
      gameHistory.score,
      gameHistory.coinsChange,
      gameHistory.duration,
      JSON.stringify(gameHistory.opponents || [])
    ];

    try {
      const result = await this.query(text, values);
      if (result.rows.length > 0) {
        return this.mapRowToGameHistory(result.rows[0]);
      }
      return null;
    } catch (error) {
      console.error('添加游戏历史失败:', error);
      throw error;
    }
  }

  /**
   * 获取用户游戏历史
   */
  async getUserGameHistory(userId: string, limit: number = 50, offset: number = 0): Promise<GameHistory[]> {
    const text = `
      SELECT * FROM game_history 
      WHERE user_id = $1 
      ORDER BY played_at DESC 
      LIMIT $2 OFFSET $3
    `;
    
    try {
      const result = await this.query(text, [userId, limit, offset]);
      return result.rows.map(row => this.mapRowToGameHistory(row));
    } catch (error) {
      console.error('获取游戏历史失败:', error);
      throw error;
    }
  }

  /**
   * 获取用户统计信息
   */
  async getUserStats(): Promise<UserStats | null> {
    const text = `
      SELECT 
        COUNT(*) as total_users,
        COUNT(CASE WHEN last_login_at >= CURRENT_DATE THEN 1 END) as active_users,
        COUNT(CASE WHEN created_at >= CURRENT_DATE THEN 1 END) as new_users,
        (SELECT ARRAY_AGG(row_to_json(t.*)) FROM (
          SELECT id, username, score, level, win_rate 
          FROM users 
          WHERE is_active = true 
          ORDER BY score DESC, win_rate DESC 
          LIMIT 10
        ) t) as top_players
      FROM users 
      WHERE is_active = true
    `;
    
    try {
      const result = await this.query(text);
      if (result.rows.length > 0) {
        const row = result.rows[0];
        return {
          totalUsers: parseInt(row.total_users),
          activeUsers: parseInt(row.active_users),
          newUsersToday: parseInt(row.new_users),
          topPlayers: row.top_players || []
        };
      }
      return null;
    } catch (error) {
      console.error('获取用户统计失败:', error);
      throw error;
    }
  }

  /**
   * 清理过期会话
   */
  async cleanupExpiredSessions(): Promise<number> {
    const text = `
      DELETE FROM user_sessions 
      WHERE expires_at < CURRENT_TIMESTAMP OR is_active = false
    `;
    
    try {
      const result = await this.query(text);
      return result.rowCount || 0;
    } catch (error) {
      console.error('清理过期会话失败:', error);
      throw error;
    }
  }

  /**
   * 关闭数据库连接池
   */
  async close(): Promise<void> {
    await this.pool.end();
    console.log('数据库连接池已关闭');
  }

  /**
   * 数据库行映射为User对象
   */
  private mapRowToUser(row: any): User {
    return {
      id: row.id,
      username: row.username,
      email: row.email,
      passwordHash: row.password_hash,
      avatar: row.avatar,
      score: row.score,
      level: row.level,
      gamesPlayed: row.games_played,
      winRate: parseFloat(row.win_rate),
      coins: row.coins,
      achievements: row.achievements || [],
      isActive: row.is_active,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      lastLoginAt: row.last_login_at
    };
  }

  /**
   * 数据库行映射为Session对象
   */
  private mapRowToSession(row: any): UserSession {
    return {
      userId: row.user_id,
      loginTime: row.login_time,
      lastActivity: row.last_activity,
      isActive: row.is_active
    };
  }

  /**
   * 数据库行映射为GameHistory对象
   */
  private mapRowToGameHistory(row: any): GameHistory {
    return {
      id: row.id,
      userId: row.user_id,
      gameId: row.game_id,
      result: row.result,
      score: row.score,
      coinsChange: row.coins_change,
      duration: row.duration,
      playedAt: row.played_at,
      opponents: row.opponents || []
    };
  }
}