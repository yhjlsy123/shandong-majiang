/**
 * 游戏服务 - 真实数据库实现
 * 包含房间管理、游戏列表
 */

// 导入统一数据库配置
const db = require('../../database');

class GameService {
    constructor() {
        this.db = db.getDatabase();
        console.log('✅ 游戏服务数据库连接成功');
    }

    /**
     * 获取游戏列表
     */
    getGames() {
        return {
            success: true,
            data: {
                games: [
                    { id: 'mahjong', name: '山东麻将', players: 4, type: 'tile', description: '经典4人麻将游戏' },
                    { id: 'gouji', name: '山东够级', players: 6, type: 'card', description: '6人扑克牌游戏' }
                ]
            }
        };
    }

    /**
     * 获取房间列表
     */
    getRooms(query = {}) {
        const { type, status = 'waiting' } = query;
        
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

        return {
            success: true,
            data: rooms.map(room => ({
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
                createdAt: room.created_at
            }))
        };
    }

    /**
     * 创建房间
     */
    createRoom(userId, name, type, maxPlayers = 4, bet = 100) {
        // 验证用户
        const user = this.db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
        if (!user) {
            throw new Error('用户不存在');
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
        
        // 创建房间
        this.db.prepare(`
            INSERT INTO rooms (id, name, type, game_type, max_players, creator_id, bet_amount, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
        `).run(roomId, name, type, type, maxPlayers, userId, bet);

        // 创建者加入房间
        this.db.prepare(`
            INSERT INTO room_players (room_id, user_id, seat_position, status, joined_at)
            VALUES (?, ?, 0, 'ready', datetime('now'))
        `).run(roomId, userId);

        // 更新房间人数
        this.db.prepare(`
            UPDATE rooms SET current_players = 1 WHERE id = ?
        `).run(roomId);

        return {
            success: true,
            message: '房间创建成功',
            data: {
                roomId,
                name,
                type,
                maxPlayers,
                creatorId: userId
            }
        };
    }

    /**
     * 加入房间
     */
    joinRoom(roomId, userId) {
        // 检查房间
        const room = this.db.prepare('SELECT * FROM rooms WHERE id = ?').get(roomId);
        if (!room) {
            throw new Error('房间不存在');
        }

        if (room.status !== 'waiting') {
            throw new Error('房间已开始游戏');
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

        // 加入房间
        this.db.prepare(`
            INSERT INTO room_players (room_id, user_id, seat_position, status, joined_at)
            VALUES (?, ?, ?, 'waiting', datetime('now'))
        `).run(roomId, userId, playerCount.count);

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
                currentPlayers: playerCount.count + 1,
                maxPlayers: room.max_players
            }
        };
    }

    /**
     * 离开房间
     */
    leaveRoom(roomId, userId) {
        // 检查房间
        const room = this.db.prepare('SELECT * FROM rooms WHERE id = ?').get(roomId);
        if (!room) {
            throw new Error('房间不存在');
        }

        // 检查是否在房间中
        const player = this.db.prepare(`
            SELECT * FROM room_players WHERE room_id = ? AND user_id = ?
        `).get(roomId, userId);

        if (!player) {
            throw new Error('您不在此房间中');
        }

        // 删除玩家
        this.db.prepare(`
            DELETE FROM room_players WHERE room_id = ? AND user_id = ?
        `).run(roomId, userId);

        // 更新房间人数
        const remainingPlayers = this.db.prepare(`
            SELECT COUNT(*) as count FROM room_players WHERE room_id = ?
        `).get(roomId);

        if (remainingPlayers.count === 0) {
            // 房间没人了，删除房间
            this.db.prepare(`DELETE FROM rooms WHERE id = ?`).run(roomId);
        } else {
            this.db.prepare(`
                UPDATE rooms SET current_players = ?, updated_at = datetime('now') WHERE id = ?
            `).run(remainingPlayers.count, roomId);

            // 如果离开的是房主，转让房主
            if (room.creator_id === userId) {
                const newCreator = this.db.prepare(`
                    SELECT user_id FROM room_players WHERE room_id = ? ORDER BY joined_at ASC LIMIT 1
                `).get(roomId);
                
                if (newCreator) {
                    this.db.prepare(`
                        UPDATE rooms SET creator_id = ? WHERE id = ?
                    `).run(newCreator.user_id, roomId);
                }
            }
        }

        return {
            success: true,
            message: '离开房间成功'
        };
    }

    /**
     * 解散房间（仅房主可操作）
     */
    dissolveRoom(roomId, userId) {
        // 检查房间
        const room = this.db.prepare('SELECT * FROM rooms WHERE id = ?').get(roomId);
        if (!room) {
            throw new Error('房间不存在');
        }

        // 检查是否是房主
        if (room.creator_id !== userId) {
            throw new Error('只有房主可以解散房间');
        }

        // 检查房间状态
        if (room.status === 'playing') {
            throw new Error('游戏进行中无法解散房间');
        }

        // 删除房间中的所有玩家记录
        this.db.prepare('DELETE FROM room_players WHERE room_id = ?').run(roomId);

        // 删除房间
        this.db.prepare('DELETE FROM rooms WHERE id = ?').run(roomId);

        return {
            success: true,
            message: '房间解散成功'
        };
    }

    /**
     * 设置准备状态
     */
    setReady(roomId, userId, ready = true) {
        // 检查房间
        const room = this.db.prepare('SELECT * FROM rooms WHERE id = ?').get(roomId);
        if (!room) {
            throw new Error('房间不存在');
        }

        // 检查是否在房间中
        const player = this.db.prepare('SELECT * FROM room_players WHERE room_id = ? AND user_id = ?').get(roomId, userId);
        if (!player) {
            throw new Error('您不在此房间中');
        }

        // 更新准备状态
        this.db.prepare('UPDATE room_players SET is_ready = ? WHERE room_id = ? AND user_id = ?').run(ready ? 1 : 0, roomId, userId);

        return {
            success: true,
            message: ready ? '准备完成' : '已取消准备'
        };
    }

    /**
     * 获取房间详情
     */
    getRoomDetail(roomId, userId) {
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
            SELECT rp.*, u.username, u.avatar
            FROM room_players rp
            LEFT JOIN users u ON rp.user_id = u.id
            WHERE rp.room_id = ?
            ORDER BY rp.seat_position
        `).all(roomId);

        const isInRoom = players.some(p => p.user_id === userId);

        return {
            success: true,
            data: {
                id: room.id,
                name: room.name,
                type: room.type,
                gameType: room.game_type,
                status: room.status,
                maxPlayers: room.max_players,
                currentPlayers: players.length,
                creatorId: room.creator_id,
                creatorName: room.creator_name,
                betAmount: room.bet_amount,
                isInRoom,
                players: players.map(p => ({
                    userId: p.user_id,
                    username: p.username,
                    avatar: p.avatar,
                    seatPosition: p.seat_position,
                    status: p.status,
                    score: p.score
                })),
                createdAt: room.created_at
            }
        };
    }

    /**
     * 准备/取消准备
     */
    setReady(roomId, userId, isReady) {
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

        const status = isReady ? 'ready' : 'waiting';
        this.db.prepare(`
            UPDATE room_players SET status = ? WHERE room_id = ? AND user_id = ?
        `).run(status, roomId, userId);

        return {
            success: true,
            message: isReady ? '已准备' : '已取消准备'
        };
    }

    /**
     * 检查是否所有玩家都准备就绪，可以开始游戏
     */
    checkCanStartGame(roomId) {
        const room = this.db.prepare('SELECT * FROM rooms WHERE id = ?').get(roomId);
        if (!room) {
            throw new Error('房间不存在');
        }

        if (room.status !== 'waiting') {
            throw new Error('房间状态不允许开始游戏');
        }

        const players = this.db.prepare(`
            SELECT COUNT(*) as total,
                   SUM(CASE WHEN status = 'ready' THEN 1 ELSE 0 END) as ready
            FROM room_players WHERE room_id = ?
        `).get(roomId);

        if (players.total === 0) {
            throw new Error('房间没有玩家');
        }

        // 检查是否达到最小玩家数
        const minPlayers = room.game_type === 'gouji' ? 6 : 4;
        if (players.total < minPlayers) {
            throw new Error(`需要至少 ${minPlayers} 名玩家才能开始游戏`);
        }

        if (players.ready < players.total) {
            throw new Error('还有玩家未准备');
        }

        return {
            canStart: true,
            totalPlayers: players.total,
            readyPlayers: players.ready
        };
    }

    /**
     * 开始游戏
     */
    startGame(roomId, userId) {
        const room = this.db.prepare('SELECT * FROM rooms WHERE id = ?').get(roomId);
        if (!room) {
            throw new Error('房间不存在');
        }

        // 只有房主可以开始游戏
        if (room.creator_id !== userId) {
            throw new Error('只有房主可以开始游戏');
        }

        // 检查是否可以开始
        this.checkCanStartGame(roomId);

        // 更新房间状态
        this.db.prepare(`
            UPDATE rooms SET status = 'playing', started_at = datetime('now'), updated_at = datetime('now') WHERE id = ?
        `).run(roomId);

        // 获取所有玩家信息
        const players = this.db.prepare(`
            SELECT rp.*, u.username, u.nickname, u.avatar
            FROM room_players rp
            LEFT JOIN users u ON rp.user_id = u.id
            WHERE rp.room_id = ?
            ORDER BY rp.seat_position
        `).all(roomId);

        return {
            success: true,
            message: '游戏开始',
            data: {
                roomId,
                players: players.map(p => ({
                    userId: p.user_id,
                    username: p.username,
                    nickname: p.nickname,
                    avatar: p.avatar,
                    seatPosition: p.seat_position
                }))
            }
        };
    }

    /**
     * 结束游戏
     */
    endGame(roomId, winnerId = null) {
        const room = this.db.prepare('SELECT * FROM rooms WHERE id = ?').get(roomId);
        if (!room) {
            throw new Error('房间不存在');
        }

        if (room.status !== 'playing') {
            throw new Error('房间不在游戏中');
        }

        // 更新房间状态
        this.db.prepare(`
            UPDATE rooms SET status = 'finished', ended_at = datetime('now'), updated_at = datetime('now') WHERE id = ?
        `).run(roomId);

        return {
            success: true,
            message: '游戏结束',
            data: {
                roomId,
                winnerId
            }
        };
    }

    /**
     * 快速匹配 - 自动加入或创建房间
     */
    quickMatch(userId, gameType) {
        // 1. 查找等待中的房间
        const availableRoom = this.db.prepare(`
            SELECT r.*, COUNT(rp.user_id) as current_players
            FROM rooms r
            LEFT JOIN room_players rp ON r.id = rp.room_id
            WHERE r.game_type = ? AND r.status = 'waiting'
            GROUP BY r.id
            HAVING current_players < r.max_players
            ORDER BY r.created_at ASC
            LIMIT 1
        `).get(gameType);

        if (availableRoom) {
            // 加入现有房间
            return this.joinRoom(availableRoom.id, userId);
        }

        // 2. 没有可用房间，创建新房间
        const gameNames = {
            'mahjong': '麻将房间',
            'gouji': '够级房间'
        };

        const maxPlayers = gameType === 'gouji' ? 6 : 4;

        return this.createRoom(
            userId,
            `${gameNames[gameType] || '游戏房间'} ${Date.now().toString().slice(-4)}`,
            gameType,
            maxPlayers,
            100
        );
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
module.exports = new GameService();
