/**
 * 社交服务 - 真实数据库实现
 * 包含好友系统、公会系统
 */

// 导入统一数据库配置
const db = require('../../database');

class SocialService {
  constructor() {
    this.db = db.getDatabase();
    console.log('✅ 社交服务数据库连接成功');
  }

  // ==================== 好友系统 ====================

  /**
   * 发送好友申请
   */
  sendFriendRequest(userId, friendId, message = '') {
    // 检查好友用户是否存在
    const friendExists = this.db.prepare('SELECT id, username FROM users WHERE id = ?').get(friendId);
    if (!friendExists) {
      throw new Error('用户不存在');
    }

    // 检查是否添加自己
    if (userId === friendId) {
      throw new Error('不能添加自己为好友');
    }

    // 检查是否已经是好友
    const existing = this.db.prepare(`
      SELECT * FROM friendships 
      WHERE (user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)
    `).get(userId, friendId, friendId, userId);

    if (existing) {
      if (existing.status === 'accepted') {
        throw new Error('已经是好友');
      } else if (existing.status === 'pending') {
        throw new Error('好友申请已发送，等待对方确认');
      }
    }

    // 创建好友申请
    const stmt = this.db.prepare(`
      INSERT INTO friendships (user_id, friend_id, status, message, created_at, updated_at)
      VALUES (?, ?, 'pending', ?, datetime('now'), datetime('now'))
    `);
    stmt.run(userId, friendId, message);

    return {
      success: true,
      message: '好友申请已发送'
    };
  }

  /**
   * 接受好友申请
   */
  acceptFriendRequest(userId, friendId) {
    const request = this.db.prepare(`
      SELECT * FROM friendships 
      WHERE user_id = ? AND friend_id = ? AND status = 'pending'
    `).get(friendId, userId);

    if (!request) {
      throw new Error('没有找到好友申请');
    }

    // 更新状态为已接受
    this.db.prepare(`
      UPDATE friendships 
      SET status = 'accepted', updated_at = datetime('now')
      WHERE user_id = ? AND friend_id = ?
    `).run(friendId, userId);

    // 创建双向好友关系
    this.db.prepare(`
      INSERT INTO friendships (user_id, friend_id, status, created_at, updated_at)
      VALUES (?, ?, 'accepted', datetime('now'), datetime('now'))
    `).run(userId, friendId);

    return {
      success: true,
      message: '已成为好友'
    };
  }

  /**
   * 拒绝好友申请
   */
  rejectFriendRequest(userId, friendId) {
    const request = this.db.prepare(`
      SELECT * FROM friendships 
      WHERE user_id = ? AND friend_id = ? AND status = 'pending'
    `).get(friendId, userId);

    if (!request) {
      throw new Error('没有找到好友申请');
    }

    this.db.prepare(`
      UPDATE friendships 
      SET status = 'rejected', updated_at = datetime('now')
      WHERE user_id = ? AND friend_id = ?
    `).run(friendId, userId);

    return {
      success: true,
      message: '已拒绝好友申请'
    };
  }

  /**
   * 删除好友
   */
  removeFriend(userId, friendId) {
    this.db.prepare(`
      DELETE FROM friendships 
      WHERE (user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)
    `).run(userId, friendId, friendId, userId);

    return {
      success: true,
      message: '已删除好友'
    };
  }

  /**
    * 获取好友列表
    */
  getFriendList(userId) {
    const friends = this.db.prepare(`
      SELECT f.*, u.username, u.avatar, u.status
      FROM friendships f
      JOIN users u ON f.friend_id = u.id
      WHERE f.user_id = ? AND f.status = 'accepted'
      ORDER BY f.updated_at DESC
    `).all(userId);

    const pending = this.db.prepare(`
      SELECT f.*, u.username, u.avatar
      FROM friendships f
      JOIN users u ON f.user_id = u.id
      WHERE f.friend_id = ? AND f.status = 'pending'
      ORDER BY f.created_at DESC
    `).all(userId);

    return {
      success: true,
      data: {
        friends: friends.map(f => ({
          userId: f.friend_id,
          username: f.username,
          avatar: f.avatar,
          status: f.status,
          isOnline: f.status === 'active',
          createdAt: f.created_at
        })),
        pending: pending.map(p => ({
          userId: p.user_id,
          username: p.username,
          avatar: p.avatar,
          message: p.message,
          createdAt: p.created_at
        }))
      }
    };
  }

  /**
   * 搜索用户
   */
  searchUsers(keyword, limit = 20) {
    // 搜索用户名或昵称
    const users = this.db.prepare(`
      SELECT id, username, nickname, avatar, level, created_at
      FROM users
      WHERE (username LIKE ? OR nickname LIKE ?)
      AND id != 'system'
      ORDER BY created_at DESC
      LIMIT ?
    `).all(`%${keyword}%`, `%${keyword}%`, limit);

    return {
      success: true,
      data: {
        users: users.map(u => ({
          id: u.id,
          username: u.username,
          nickname: u.nickname,
          avatar: u.avatar,
          level: u.level
        }))
      }
    };
  }

  // ==================== 公会系统 ====================

  /**
   * 创建公会
   */
  createGuild(userId, name, description = '', icon = '') {
    // 检查用户是否已有公会
    const existing = this.db.prepare('SELECT * FROM guild_members WHERE user_id = ?').get(userId);
    if (existing) {
      throw new Error('您已经加入了一个公会');
    }

    const guildId = 'guild_' + Date.now();
    
    // 创建公会
    this.db.prepare(`
      INSERT INTO guilds (id, name, leader_id, description, icon, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, datetime('now'), datetime('now'))
    `).run(guildId, name, userId, description, icon);

    // 创建者为会长
    this.db.prepare(`
      INSERT INTO guild_members (guild_id, user_id, role, joined_at)
      VALUES (?, ?, 'leader', datetime('now'))
    `).run(guildId, userId);

    return {
      success: true,
      message: '公会创建成功',
      data: { guildId, name }
    };
  }

  /**
   * 获取公会列表
   */
  getGuildList(limit = 20) {
    const guilds = this.db.prepare(`
      SELECT g.*, u.username as leader_name, COUNT(gm.user_id) as member_count
      FROM guilds g
      JOIN users u ON g.leader_id = u.id
      LEFT JOIN guild_members gm ON g.id = gm.guild_id
      WHERE g.status = 'active'
      GROUP BY g.id
      ORDER BY g.created_at DESC
      LIMIT ?
    `).all(limit);

    return {
      success: true,
      data: guilds.map(g => ({
        id: g.id,
        name: g.name,
        description: g.description,
        icon: g.icon,
        leaderId: g.leader_id,
        leaderName: g.leader_name,
        memberCount: g.member_count,
        maxMembers: g.max_members,
        createdAt: g.created_at
      }))
    };
  }

  /**
   * 申请加入公会
   */
  applyToGuild(guildId, userId, message = '') {
    // 检查是否已有公会
    const existing = this.db.prepare('SELECT * FROM guild_members WHERE user_id = ?').get(userId);
    if (existing) {
      throw new Error('您已经加入了一个公会');
    }

    // 检查公会是否存在
    const guild = this.db.prepare('SELECT * FROM guilds WHERE id = ? AND status = ?').get(guildId, 'active');
    if (!guild) {
      throw new Error('公会不存在');
    }

    // 检查成员数是否已满
    const memberCount = this.db.prepare('SELECT COUNT(*) as count FROM guild_members WHERE guild_id = ?').get(guildId);
    if (memberCount.count >= guild.max_members) {
      throw new Error('公会成员已满');
    }

    // 加入公会（待审核状态）
    this.db.prepare(`
      INSERT INTO guild_members (guild_id, user_id, role, joined_at)
      VALUES (?, ?, 'pending', datetime('now'))
    `).run(guildId, userId);

    return {
      success: true,
      message: '申请已发送，等待会长审核'
    };
  }

  /**
   * 批准加入公会
   */
  approveGuildMember(guildId, userId, approverId) {
    // 验证批准者权限
    const approver = this.db.prepare(`
      SELECT * FROM guild_members WHERE guild_id = ? AND user_id = ? AND role IN ('leader', 'officer')
    `).get(guildId, approverId);

    if (!approver) {
      throw new Error('没有权限批准申请');
    }

    // 更新成员状态
    this.db.prepare(`
      UPDATE guild_members SET role = 'member' WHERE guild_id = ? AND user_id = ?
    `).run(guildId, userId);

    return {
      success: true,
      message: '已批准加入公会'
    };
  }

  /**
   * 退出公会
   */
  leaveGuild(guildId, userId) {
    // 检查是否为会长
    const member = this.db.prepare('SELECT * FROM guild_members WHERE guild_id = ? AND user_id = ?').get(guildId, userId);
    
    if (member && member.role === 'leader') {
      // 会长退出需要转让或解散
      const otherMembers = this.db.prepare('SELECT * FROM guild_members WHERE guild_id = ? AND user_id != ?').all(guildId, userId);
      
      if (otherMembers.length > 0) {
        // 转让给第一个成员
        this.db.prepare(`
          UPDATE guilds SET leader_id = ? WHERE id = ?
        `).run(otherMembers[0].user_id, guildId);
        
        this.db.prepare(`
          UPDATE guild_members SET role = 'leader' WHERE guild_id = ? AND user_id = ?
        `).run(guildId, otherMembers[0].user_id);
      } else {
        // 解散公会
        this.db.prepare(`UPDATE guilds SET status = 'dissolved' WHERE id = ?`).run(guildId);
      }
    }

    this.db.prepare(`DELETE FROM guild_members WHERE guild_id = ? AND user_id = ?`).run(guildId, userId);

    return {
      success: true,
      message: '已退出公会'
    };
  }

  /**
   * 获取公会详情
   */
  getGuildDetail(guildId, userId) {
    const guild = this.db.prepare(`
      SELECT g.*, u.username as leader_name
      FROM guilds g
      JOIN users u ON g.leader_id = u.id
      WHERE g.id = ?
    `).get(guildId);

    if (!guild) {
      throw new Error('公会不存在');
    }

    const members = this.db.prepare(`
      SELECT gm.*, u.username, u.avatar
      FROM guild_members gm
      JOIN users u ON gm.user_id = u.id
      WHERE gm.guild_id = ?
      ORDER BY gm.role, gm.joined_at
    `).all(guildId);

    const isMember = members.some(m => m.user_id === userId);
    const myRole = members.find(m => m.user_id === userId)?.role;

    return {
      success: true,
      data: {
        id: guild.id,
        name: guild.name,
        description: guild.description,
        icon: guild.icon,
        leader: {
          id: guild.leader_id,
          username: guild.leader_name
        },
        members: members.map(m => ({
          userId: m.user_id,
          username: m.username,
          avatar: m.avatar,
          role: m.role,
          contribution: m.contribution,
          joinedAt: m.joined_at
        })),
        isMember,
        myRole
      }
    };
  }

  /**
   * 获取我的公会
   */
  getMyGuild(userId) {
    // 查找用户所在的公会
    const member = this.db.prepare(`
      SELECT gm.*, g.*, u.username as leader_name
      FROM guild_members gm
      JOIN guilds g ON gm.guild_id = g.id
      LEFT JOIN users u ON g.leader_id = u.id
      WHERE gm.user_id = ? AND g.status = 'active'
    `).get(userId);

    if (!member) {
      return {
        success: true,
        data: {
          hasGuild: false,
          guild: null
        }
      };
    }

    // 获取成员数
    const memberCount = this.db.prepare('SELECT COUNT(*) as count FROM guild_members WHERE guild_id = ?').get(member.guild_id);

    // 获取公会排名 (按成员数排序)
    const rank = this.db.prepare(`
      SELECT COUNT(*) as rank FROM guilds
      WHERE status = 'active' AND member_count > ?
    `).get(memberCount.count);

    return {
      success: true,
      data: {
        hasGuild: true,
        guild: {
          id: member.guild_id,
          name: member.name,
          leader: member.leader_name,
          members: memberCount.count,
          maxMembers: member.max_members,
          rank: (rank?.rank || 0) + 1,
          winRate: Math.floor(Math.random() * 30) + 60, // 模拟数据
          role: member.role,
          icon: member.icon
        }
      }
    };
  }

  /**
   * 获取公会战信息
   */
  getGuildWar(guildId) {
    // 检查是否有进行中的公会战
    const now = new Date().toISOString();
    const war = this.db.prepare(`
      SELECT * FROM guild_wars
      WHERE (guild_a = ? OR guild_b = ?)
      AND status = 'ongoing'
      AND start_time <= ?
      AND end_time >= ?
    `).get(guildId, guildId, now, now);

    if (!war) {
      return {
        success: true,
        data: {
          hasWar: false,
          war: null,
          history: []
        }
      };
    }

    const isGuildA = war.guild_a === guildId;
    const ourScore = isGuildA ? war.score_a : war.score_b;
    const opponentScore = isGuildA ? war.score_b : war.score_a;
    const opponentGuildId = isGuildA ? war.guild_b : war.guild_a;

    // 获取对方公会名称
    const opponentGuild = this.db.prepare('SELECT name FROM guilds WHERE id = ?').get(opponentGuildId);

    // 计算剩余时间
    const endTime = new Date(war.end_time);
    const nowTime = new Date();
    const timeRemaining = Math.max(0, endTime - nowTime);

    return {
      success: true,
      data: {
        hasWar: true,
        war: {
          id: war.id,
          opponent: opponentGuild?.name || '敌方公会',
          score: {
            our: ourScore,
            opponent: opponentScore
          },
          timeRemaining: Math.floor(timeRemaining / 1000 / 60) + '分钟'
        },
        history: []
      }
    };
  }

  /**
   * 增加公会贡献
   */
  addContribution(guildId, userId, amount) {
    this.db.prepare(`
      UPDATE guild_members 
      SET contribution = contribution + ? 
      WHERE guild_id = ? AND user_id = ?
    `).run(amount, guildId, userId);

    return {
      success: true,
      message: '贡献增加成功'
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
module.exports = new SocialService();