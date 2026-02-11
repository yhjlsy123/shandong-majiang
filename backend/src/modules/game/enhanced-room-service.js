/**
 * 增强版房间服务 - 真人对打功能
 * 包含：房间数据库同步、玩家匹配队列、真人/AI检测
 */

const db = require('../../database');

class EnhancedRoomService {
    constructor() {
        this.db = db.getDatabase();
        this.matchQueues = {
            mahjong: [],  // 麻将匹配队列
            gouji: []     // 够级匹配队列
        };
        this.aiPlayers = new Map(); // AI玩家配置
        console.log('✅ 增强版房间服务初始化完成');
        this.initAIPlayers();
    }

    /**
     * 初始化AI玩家配置
     */
    initAIPlayers() {
        const aiConfigs = [
            { id: 'ai_zhangsan', username: 'AI-张三', avatar: '🐲', level: 5 },
            { id: 'ai_lisi', username: 'AI-李四', avatar: '🦅', level: 4 },
            { id: 'ai_wangwu', username: 'AI-王五', avatar: '🦊', level: 4 },
            { id: 'ai_liu', username: 'AI-刘六', avatar: '🐯', level: 3 },
            { id: 'ai_qi', username: 'AI-七七', avatar: '🐰', level: 3 },
            { id: 'ai_bajiu', username: 'AI-八九', avatar: '🐻', level: 2 }
        ];
        
        aiConfigs.forEach(ai => {
            this.aiPlayers.set(ai.id, ai);
        });
    }

    /**
     * 检查是否为AI玩家
     */
    isAIPlayer(userId) {
        return this.aiPlayers.has(userId);
    }

    /**
     * 获取AI玩家信息
     */
    getAIPlayer(userId) {
        return this.aiPlayers.get(userId) || null;
    }

    /**
     * 获取所有AI玩家
     */
    getAllAIPlayers() {
        return Array.from(this.aiPlayers.values());
    }

    /**
     * 获取随机AI玩家
     */
    getRandomAIPlayer(excludeIds = []) {
        const available = this.aiPlayers.values().filter(ai => !excludeIds.includes(ai.id));
        const aibyIndex = Array.from(available);
        if (aibyIndex.length === 0) return null;
        return aibyIndex[Math.floor(Math.random() * aibyIndex.length)];
    }

    /**
     * 获取房间列表 - 增强版
     */
    getEnhancedRooms(query = {}) {
        const { type, status = 'waiting', includeAI = false } = query;
        
        let sql = `
            SELECT r.*, u.username as creator_name,
                   COUNT(rp.user_id) as current_players
            FROM rooms r
            LEFT JOIN users u ON r.creator_id = u.id
            LEFT JOIN room_players rp ON r.id = rp.room_id
            WHERE r.status = ?
        `;
        const params = [status];

        if (type) {
            sql += ` AND r.game_type = ?`;
            params.push(type);
        }

        sql += ` GROUP BY r.id ORDER BY r.created_at DESC`;

        const rooms = this.db.prepare(sql).all(...params);

        // 获取每个房间的玩家详情
        const enhancedRooms = rooms.map(room => {
            const players = this.db.prepare(`
                SELECT rp.*, u.username, u.avatar, u.nickname
                FROM room_players rp
                LEFT JOIN users u ON rp.user_id = u.id
                WHERE rp.room_id = ?
            `).all(room.id);

            // 标记AI玩家
            const enhancedPlayers = players.map(p => ({
                ...p,
                isAI: this.isAIPlayer(p.user_id),
                aiInfo: this.isAIPlayer(p.user_id) ? this.getAIPlayer(p.user_id) : null
            }));

            return {
                id: room.id,
                name: room.name,
                type: room.type,
                gameType: room.game_type,
                status: room.status,
                maxPlayers: room.max_players,
                currentPlayers: room.current_players,
                creatorId: room.creator_id,
                creatorName: room.creator_name,
                betAmount: room.bet_amount,
                createdAt: room.created_at,
                players: enhancedPlayers,
                hasRealPlayers: enhancedPlayers.some(p => !p.isAI),
                hasAIPlayers: enhancedPlayers.some(p => p.isAI)
            };
        });

        return {
            success: true,
            data: enhancedRooms,
            meta: {
                totalRooms: enhancedRooms.length,
                roomsWithRealPlayers: enhancedRooms.filter(r => r.hasRealPlayers).length,
                roomsWithAI: enhancedRooms.filter(r => r.hasAIPlayers).length
            }
        };
    }

    /**
     * 创建房间 - 增强版
     */
    createEnhancedRoom(userId, options = {}) {
        const {
            name,
            type = 'mahjong',
            maxPlayers = 4,
            bet = 100,
            isPrivate = false,
            password = null,
            levelRequired = 'normal'
        } = options;

        // 验证用户
        const user = this.db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
        if (!user) {
            throw new Error('用户不存在');
        }

        // VIP检查
        if (isPrivate && user.vip_level === 'none') {
            throw new Error('VIP会员才能创建私密房间');
        }

        // 检查用户创建的房间数量
        const userRoomCount = this.db.prepare(`
            SELECT COUNT(*) as count FROM rooms WHERE creator_id = ? AND status != 'finished'
        `).get(userId);

        const roomLimit = user.vip_level > 0 ? 10 : 3;
        if (userRoomCount.count >= roomLimit) {
            throw new Error(`已达到房间数量上限（${roomLimit}个）`);
        }

        const roomId = 'room_' + Date.now();
        const inviteCode = Math.random().toString(36).substring(2, 8).toUpperCase();

        // 创建房间
        this.db.prepare(`
            INSERT INTO rooms (id, name, type, game_type, status, max_players, creator_id, bet_amount, level_required, is_private, password, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
        `).run(roomId, name, type, type, 'waiting', maxPlayers, userId, bet, levelRequired, isPrivate ? 1 : 0, password);

        // 创建者加入房间
        this.db.prepare(`
            INSERT INTO room_players (room_id, user_id, seat_position, status, is_ready, joined_at)
            VALUES (?, ?, 0, 'ready', 1, datetime('now'))
        `).run(roomId, userId);

        // 更新房间人数
        this.db.prepare(`UPDATE rooms SET current_players = 1 WHERE id = ?`).run(roomId);

        // 保存邀请码
        this.db.prepare(`UPDATE rooms SET invite_code = ? WHERE id = ?`).run(inviteCode, roomId);

        return {
            success: true,
            message: '房间创建成功',
            data: {
                roomId,
                name,
                type,
                maxPlayers,
                creatorId: userId,
                inviteCode,
                isPrivate,
                betAmount: bet,
                players: [{
                    userId: userId,
                    username: user.username,
                    avatar: user.avatar,
                    seatPosition: 0,
                    isAI: false,
                    status: 'ready'
                }]
            }
        };
    }

    /**
     * 加入房间 - 增强版（支持真人加入）
     */
    joinEnhancedRoom(roomId, userId, password = null) {
        // 检查房间
        const room = this.db.prepare('SELECT * FROM rooms WHERE id = ?').get(roomId);
        if (!room) {
            throw new Error('房间不存在');
        }

        if (room.status !== 'waiting') {
            throw new Error('房间已开始游戏');
        }

        // 检查私密房间密码
        if (room.is_private && room.password && room.password !== password) {
            throw new Error('房间密码错误');
        }

        // 检查是否已在房间中
        const existing = this.db.prepare(`
            SELECT * FROM room_players WHERE room_id = ? AND user_id = ?
        `).get(roomId, userId);

        if (existing) {
            throw new Error('您已经在房间中');
        }

        // 检查房间是否已满
        const playerCount = this.db.prepare(`
            SELECT COUNT(*) as count FROM room_players WHERE room_id = ?
        `).get(roomId);

        if (playerCount.count >= room.max_players) {
            throw new Error('房间已满');
        }

        // 获取用户信息
        const user = this.db.prepare('SELECT * FROM users WHERE id = ?').get(userId);

        // 加入房间
        const seatPosition = playerCount.count;
        this.db.prepare(`
            INSERT INTO room_players (room_id, user_id, seat_position, status, is_ready, joined_at)
            VALUES (?, ?, ?, 'waiting', 0, datetime('now'))
        `).run(roomId, userId, seatPosition);

        // 更新房间人数
        this.db.prepare(`
            UPDATE rooms SET current_players = current_players + 1, updated_at = datetime('now') WHERE id = ?
        `).run(roomId);

        return {
            success: true,
            message: '加入房间成功',
            data: {
                roomId,
                roomName: room.name,
                gameType: room.game_type,
                currentPlayers: playerCount.count + 1,
                maxPlayers: room.max_players,
                yourSeatPosition: seatPosition,
                isRealPlayer: !this.isAIPlayer(userId)
            }
        };
    }

    /**
     * AI加入房间
     */
    joinAIToRoom(roomId, aiId = null) {
        const room = this.db.prepare('SELECT * FROM rooms WHERE id = ?').get(roomId);
        if (!room) {
            throw new Error('房间不存在');
        }

        if (room.status !== 'waiting') {
            return { success: false, message: '房间已开始游戏' };
        }

        const playerCount = this.db.prepare(`
            SELECT COUNT(*) as count FROM room_players WHERE room_id = ?
        `).get(roomId);

        if (playerCount.count >= room.max_players) {
            return { success: false, message: '房间已满' };
        }

        // 获取AI玩家
        const aiPlayer = aiId ? this.getAIPlayer(aiId) : this.getRandomAIPlayer();
        if (!aiPlayer) {
            return { success: false, message: '没有可用的AI玩家' };
        }

        // 检查AI是否已在房间
        const existing = this.db.prepare(`
            SELECT * FROM room_players WHERE room_id = ? AND user_id = ?
        `).get(roomId, aiPlayer.id);

        if (existing) {
            return { success: false, message: 'AI已在房间中' };
        }

        const seatPosition = playerCount.count;
        this.db.prepare(`
            INSERT INTO room_players (room_id, user_id, seat_position, status, is_ready, joined_at)
            VALUES (?, ?, ?, 'ready', 1, datetime('now'))
        `).run(roomId, aiPlayer.id, seatPosition);

        this.db.prepare(`
            UPDATE rooms SET current_players = current_players + 1, updated_at = datetime('now') WHERE id = ?
        `).run(roomId);

        return {
            success: true,
            message: 'AI加入房间成功',
            data: {
                roomId,
                aiPlayer: {
                    ...aiPlayer,
                    seatPosition,
                    isAI: true
                }
            }
        };
    }

    /**
     * 添加真人到房间（用于测试）
     */
    addRealPlayerToRoom(roomId, userId, seatPosition = null) {
        const room = this.db.prepare('SELECT * FROM rooms WHERE id = ?').get(roomId);
        if (!room) {
            throw new Error('房间不存在');
        }

        const playerCount = this.db.prepare(`
            SELECT COUNT(*) as count FROM room_players WHERE room_id = ?
        `).get(roomId);

        if (playerCount.count >= room.max_players) {
            throw new Error('房间已满');
        }

        const user = this.db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
        if (!user) {
            throw new Error('用户不存在');
        }

        const position = seatPosition !== null ? seatPosition : playerCount.count;
        
        this.db.prepare(`
            INSERT INTO room_players (room_id, user_id, seat_position, status, is_ready, joined_at)
            VALUES (?, ?, ?, 'waiting', 1, datetime('now'))
        `).run(roomId, userId, position);

        this.db.prepare(`
            UPDATE rooms SET current_players = current_players + 1, updated_at = datetime('now') WHERE id = ?
        `).run(roomId);

        return {
            success: true,
            message: '玩家加入房间成功',
            data: {
                roomId,
                player: {
                    userId: user.id,
                    username: user.username,
                    avatar: user.avatar,
                    seatPosition: position,
                    isAI: false
                }
            }
        };
    }

    /**
     * 玩家匹配队列管理
     */
    addToMatchQueue(userId, gameType) {
        if (!this.matchQueues[gameType]) {
            this.matchQueues[gameType] = [];
        }

        // 检查是否已在队列中
        const index = this.matchQueues[gameType].findIndex(q => q.userId === userId);
        if (index === -1) {
            this.matchQueues[gameType].push({
                userId,
                gameType,
                timestamp: Date.now()
            });
        }

        return {
            success: true,
            message: '已加入匹配队列',
            queueLength: this.matchQueues[gameType].length
        };
    }

    /**
     * 从匹配队列移除
     */
    removeFromMatchQueue(userId, gameType) {
        if (this.matchQueues[gameType]) {
            this.matchQueues[gameType] = this.matchQueues[gameType].filter(q => q.userId !== userId);
        }
    }

    /**
     * 获取匹配队列
     */
    getMatchQueue(gameType) {
        return this.matchQueues[gameType] || [];
    }

    /**
     * 处理匹配队列 - 自动配对或添加AI
     */
    processMatchQueue(gameType) {
        const queue = this.matchQueues[gameType];
        if (!queue || queue.length < 2) {
            return { matched: false, reason: '队列人数不足' };
        }

        // 尝试配对前两个玩家
        const player1 = queue[0];
        const player2 = queue[1];

        // 移除已配对的玩家
        this.matchQueues[gameType] = queue.slice(2);

        return {
            matched: true,
            players: [player1, player2]
        };
    }

    /**
     * 获取房间状态 - 增强版
     */
    getEnhancedRoomState(roomId) {
        const room = this.db.prepare(`
            SELECT r.*, u.username as creator_name
            FROM rooms r
            LEFT JOIN users u ON r.creator_id = u.id
            WHERE r.id = ?
        `).get(roomId);

        if (!room) {
            throw new Error('房间不存在');
        }

        const players = this.db.prepare(`
            SELECT rp.*, u.username, u.avatar, u.nickname, u.level as user_level
            FROM room_players rp
            LEFT JOIN users u ON rp.user_id = u.id
            WHERE rp.room_id = ?
            ORDER BY rp.seat_position
        `).all(roomId);

        const enhancedPlayers = players.map(p => ({
            userId: p.user_id,
            username: p.username,
            avatar: p.avatar,
            nickname: p.nickname,
            seatPosition: p.seat_position,
            status: p.status,
            score: p.score,
            isReady: p.is_ready === 1,
            isAI: this.isAIPlayer(p.user_id),
            aiInfo: this.isAIPlayer(p.user_id) ? this.getAIPlayer(p.user_id) : null,
            userLevel: p.user_level
        }));

        return {
            success: true,
            data: {
                room: {
                    id: room.id,
                    name: room.name,
                    type: room.type,
                    gameType: room.game_type,
                    status: room.status,
                    maxPlayers: room.max_players,
                    currentPlayers: enhancedPlayers.length,
                    creatorId: room.creator_id,
                    creatorName: room.creator_name,
                    betAmount: room.bet_amount,
                    createdAt: room.created_at
                },
                players: enhancedPlayers,
                realPlayerCount: enhancedPlayers.filter(p => !p.isAI).length,
                aiPlayerCount: enhancedPlayers.filter(p => p.isAI).length,
                canStart: enhancedPlayers.length >= (room.game_type === 'gouji' ? 6 : 4)
            }
        };
    }

    /**
     * 离开房间
     */
    leaveRoom(roomId, userId) {
        const room = this.db.prepare('SELECT * FROM rooms WHERE id = ?').get(roomId);
        if (!room) {
            throw new Error('房间不存在');
        }

        const player = this.db.prepare(`
            SELECT * FROM room_players WHERE room_id = ? AND user_id = ?
        `).get(roomId, userId);

        if (!player) {
            throw new Error('您不在此房间中');
        }

        // 如果是AI离开，尝试寻找真人替代
        if (this.isAIPlayer(userId)) {
            console.log(`AI玩家 ${userId} 离开房间 ${roomId}`);
        }

        this.db.prepare(`DELETE FROM room_players WHERE room_id = ? AND user_id = ?`).run(roomId, userId);

        const remainingPlayers = this.db.prepare(`
            SELECT COUNT(*) as count FROM room_players WHERE room_id = ?
        `).get(roomId);

        if (remainingPlayers.count === 0) {
            this.db.prepare(`DELETE FROM rooms WHERE id = ?`).run(roomId);
        } else {
            this.db.prepare(`
                UPDATE rooms SET current_players = ?, updated_at = datetime('now') WHERE id = ?
            `).run(remainingPlayers.count, roomId);

            if (room.creator_id === userId) {
                const newCreator = this.db.prepare(`
                    SELECT user_id FROM room_players WHERE room_id = ? ORDER BY joined_at ASC LIMIT 1
                `).get(roomId);
                
                if (newCreator) {
                    this.db.prepare(`UPDATE rooms SET creator_id = ? WHERE id = ?`).run(newCreator.user_id, roomId);
                }
            }
        }

        return { success: true, message: '离开房间成功' };
    }
}

// 导出单例
module.exports = new EnhancedRoomService();
