/**
 * 数据查询服务 - 统一数据库配置
 * 包含游戏记录、排行榜、统计数据
 */

// 导入统一数据库配置
const db = require('../../database');

class DataService {
  constructor() {
    this.db = db.getDatabase();
    console.log('✅ 数据查询服务初始化完成');
  }

  // ==================== 游戏记录 ====================

  /**
   * 保存游戏记录
   */
  saveGameRecord(userId, gameType, roomId, score, win, rank, details = {}) {
    const stmt = this.db.prepare(`
      INSERT INTO game_records (user_id, game_type, room_id, score, win, rank, details, played_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))
    `);
    
    stmt.run(userId, gameType, roomId, score, win ? 1 : 0, rank, JSON.stringify(details));

    return {
      success: true,
      message: '游戏记录保存成功'
    };
  }

  /**
   * 获取用户游戏记录
   */
  getUserGameRecords(userId, options = {}) {
    const { gameType, limit = 20, offset = 0, startDate, endDate } = options;
    
    let sql = `
      SELECT * FROM game_records 
      WHERE user_id = ?
    `;
    const params = [userId];

    if (gameType) {
      sql += ` AND game_type = ?`;
      params.push(gameType);
    }

    if (startDate) {
      sql += ` AND played_at >= ?`;
      params.push(startDate);
    }

    if (endDate) {
      sql += ` AND played_at <= ?`;
      params.push(endDate);
    }

    sql += ` ORDER BY played_at DESC LIMIT ? OFFSET ?`;
    params.push(limit, offset);

    const records = db.queryAll(sql, params);

    // 获取总记录数
    let countSql = `SELECT COUNT(*) as total FROM game_records WHERE user_id = ?`;
    const countParams = [userId];
    
    if (gameType) {
      countSql += ` AND game_type = ?`;
      countParams.push(gameType);
    }

    const { total } = this.db.prepare(countSql).get(...countParams);

    return {
      success: true,
      data: {
        records: records.map(r => ({
          id: r.id,
          gameType: r.game_type,
          roomId: r.room_id,
          score: r.score,
          win: r.win === 1,
          rank: r.rank,
          details: JSON.parse(r.details || '{}'),
          playedAt: r.played_at
        })),
        pagination: {
          total,
          limit,
          offset,
          hasMore: offset + records.length < total
        }
      }
    };
  }

  /**
   * 获取用户游戏统计
   */
  getUserGameStats(userId, gameType = null) {
    let sql = `
      SELECT 
        COUNT(*) as total_games,
        SUM(CASE WHEN win = 1 THEN 1 ELSE 0 END) as win_count,
        SUM(score) as total_score,
        AVG(score) as avg_score,
        MAX(score) as max_score,
        MIN(score) as min_score
      FROM game_records 
      WHERE user_id = ?
    `;
    const params = [userId];

    if (gameType) {
      sql += ` AND game_type = ?`;
      params.push(gameType);
    }

    const stats = this.db.prepare(sql).get(...params);

    // 计算胜率
    const winRate = stats.total_games > 0 ? (stats.win_count / stats.total_games * 100).toFixed(2) : 0;

    // 获取最近7天游戏数据
    const recentSql = `
      SELECT 
        date(played_at) as date,
        COUNT(*) as games,
        SUM(CASE WHEN win = 1 THEN 1 ELSE 0 END) as wins
      FROM game_records 
      WHERE user_id = ? AND played_at >= date('now', '-7 days')
      GROUP BY date(played_at)
      ORDER BY date DESC
    `;
    const recentData = this.db.prepare(recentSql).all(userId);

    return {
      success: true,
      data: {
        totalGames: stats.total_games,
        winCount: stats.win_count,
        winRate: parseFloat(winRate),
        totalScore: stats.total_score || 0,
        averageScore: parseFloat(stats.avg_score || 0).toFixed(2),
        maxScore: stats.max_score || 0,
        minScore: stats.min_score || 0,
        recent7Days: recentData.map(d => ({
          date: d.date,
          games: d.games,
          wins: d.wins
        }))
      }
    };
  }

  // ==================== 排行榜 ====================

  /**
   * 财富排行榜
   */
  getWealthLeaderboard(limit = 100) {
    const users = this.db.prepare(`
      SELECT id, username, avatar, balance, vip_level
      FROM users
      WHERE status = 'active'
      ORDER BY balance DESC
      LIMIT ?
    `).all(limit);

    return {
      success: true,
      data: users.map((u, index) => ({
        rank: index + 1,
        userId: u.id,
        username: u.username,
        avatar: u.avatar,
        balance: u.balance,
        vipLevel: u.vip_level
      }))
    };
  }

  /**
   * 胜率排行榜
   */
  getWinRateLeaderboard(gameType = null, limit = 100) {
    let sql = `
      SELECT 
        u.id,
        u.username,
        u.avatar,
        COUNT(gr.id) as total_games,
        SUM(CASE WHEN gr.win = 1 THEN 1 ELSE 0 END) as win_count
      FROM users u
      LEFT JOIN game_records gr ON u.id = gr.user_id
      WHERE u.status = 'active'
    `;
    const params = [];

    if (gameType) {
      sql += ` AND gr.game_type = ?`;
      params.push(gameType);
    }

    sql += `
      GROUP BY u.id
      HAVING total_games >= 10
      ORDER BY (win_count * 1.0 / total_games) DESC
      LIMIT ?
    `;
    params.push(limit);

    const users = this.db.prepare(sql).all(...params);

    return {
      success: true,
      data: users.map((u, index) => ({
        rank: index + 1,
        userId: u.id,
        username: u.username,
        avatar: u.avatar,
        totalGames: u.total_games,
        winCount: u.win_count,
        winRate: parseFloat((u.win_count / u.total_games * 100).toFixed(2))
      }))
    };
  }

  /**
   * 场次排行榜
   */
  getGamesPlayedLeaderboard(gameType = null, limit = 100) {
    let sql = `
      SELECT 
        u.id,
        u.username,
        u.avatar,
        COUNT(gr.id) as total_games
      FROM users u
      LEFT JOIN game_records gr ON u.id = gr.user_id
      WHERE u.status = 'active'
    `;
    const params = [];

    if (gameType) {
      sql += ` AND gr.game_type = ?`;
      params.push(gameType);
    }

    sql += `
      GROUP BY u.id
      ORDER BY total_games DESC
      LIMIT ?
    `;
    params.push(limit);

    const users = this.db.prepare(sql).all(...params);

    return {
      success: true,
      data: users.map((u, index) => ({
        rank: index + 1,
        userId: u.id,
        username: u.username,
        avatar: u.avatar,
        totalGames: u.total_games
      }))
    };
  }

  /**
   * 连胜排行榜
   */
  getStreakLeaderboard(limit = 100) {
    // 获取所有用户的最近游戏记录
    const users = this.db.prepare(`
      SELECT id, username, avatar
      FROM users
      WHERE status = 'active'
    `).all();

    const results = [];

    for (const user of users) {
      const records = this.db.prepare(`
        SELECT win
        FROM game_records
        WHERE user_id = ?
        ORDER BY played_at DESC
        LIMIT 100
      `).all(user.id);

      // 计算当前连胜
      let currentStreak = 0;
      for (const record of records) {
        if (record.win === 1) {
          currentStreak++;
        } else {
          break;
        }
      }

      // 计算最大连胜
      let maxStreak = 0;
      let tempStreak = 0;
      for (const record of records) {
        if (record.win === 1) {
          tempStreak++;
          maxStreak = Math.max(maxStreak, tempStreak);
        } else {
          tempStreak = 0;
        }
      }

      if (maxStreak > 0) {
        results.push({
          userId: user.id,
          username: user.username,
          avatar: user.avatar,
          currentStreak,
          maxStreak
        });
      }
    }

    // 按最大连胜排序
    results.sort((a, b) => b.maxStreak - a.maxStreak);

    return {
      success: true,
      data: results.slice(0, limit).map((r, index) => ({
        rank: index + 1,
        ...r
      }))
    };
  }

  /**
   * 获取综合排行榜（多维度）
   */
  getComprehensiveLeaderboard(limit = 100) {
    const users = this.db.prepare(`
      SELECT 
        u.id,
        u.username,
        u.avatar,
        u.balance,
        COUNT(gr.id) as total_games,
        SUM(CASE WHEN gr.win = 1 THEN 1 ELSE 0 END) as win_count
      FROM users u
      LEFT JOIN game_records gr ON u.id = gr.user_id
      WHERE u.status = 'active'
      GROUP BY u.id
      ORDER BY balance DESC, total_games DESC
      LIMIT ?
    `).all(limit);

    return {
      success: true,
      data: users.map((u, index) => ({
        rank: index + 1,
        userId: u.id,
        username: u.username,
        avatar: u.avatar,
        balance: u.balance,
        totalGames: u.total_games,
        winCount: u.win_count,
        winRate: u.total_games > 0 ? parseFloat((u.win_count / u.total_games * 100).toFixed(2)) : 0
      }))
    };
  }

  /**
   * 获取用户在排行榜中的位置
   */
  getUserRank(userId) {
    // 财富排名
    const wealthRank = this.db.prepare(`
      SELECT COUNT(*) + 1 as rank
      FROM users
      WHERE status = 'active' AND balance > (
        SELECT balance FROM users WHERE id = ?
      )
    `).get(userId);

    // 总场次
    const totalGames = this.db.prepare(`
      SELECT COUNT(*) as count FROM game_records WHERE user_id = ?
    `).get(userId);

    // 胜场
    const winCount = this.db.prepare(`
      SELECT COUNT(*) as count FROM game_records WHERE user_id = ? AND win = 1
    `).get(userId);

    return {
      success: true,
      data: {
        wealthRank: wealthRank.rank,
        totalGames: totalGames.count,
        winCount: winCount.count,
        winRate: totalGames.count > 0 ? parseFloat((winCount.count / totalGames.count * 100).toFixed(2)) : 0
      }
    };
  }

  // ==================== 系统统计 ====================

  /**
   * 获取系统整体统计
   */
  getSystemStats() {
    // 用户统计
    const userStats = this.db.prepare(`
      SELECT 
        COUNT(*) as total_users,
        COUNT(CASE WHEN last_login_at >= date('now', '-1 day') THEN 1 END) as active_today,
        COUNT(CASE WHEN last_login_at >= date('now', '-7 days') THEN 1 END) as active_week
      FROM users
      WHERE status = 'active'
    `).get();

    // 游戏统计
    const gameStats = this.db.prepare(`
      SELECT 
        COUNT(*) as total_games,
        COUNT(CASE WHEN date(played_at) = date('now') THEN 1 END) as games_today
      FROM game_records
    `).get();

    // 充值统计
    const rechargeStats = this.db.prepare(`
      SELECT 
        COUNT(*) as total_orders,
        SUM(CASE WHEN status = 'confirmed' THEN amount ELSE 0 END) as total_recharge
      FROM orders
      WHERE type = 'coins'
    `).get();

    return {
      success: true,
      data: {
        users: {
          total: userStats.total_users,
          activeToday: userStats.active_today,
          activeWeek: userStats.active_week
        },
        games: {
          total: gameStats.total_games,
          today: gameStats.games_today
        },
        recharge: {
          totalOrders: rechargeStats.total_orders,
          totalAmount: rechargeStats.total_recharge || 0
        }
      }
    };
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
module.exports = new DataService();