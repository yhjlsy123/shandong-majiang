/**
 * 增强版 WebSocket 实时通信服务
 * 功能：断线重连、真人对打支持、房间状态同步
 */

const { Server } = require('socket.io');
const db = require('../database');
const chatService = require('../modules/chat/service');
const enhancedRoomService = require('../modules/game/enhanced-room-service');

class EnhancedWebSocketService {
    constructor(httpServer) {
        this.io = new Server(httpServer, {
            cors: {
                origin: "*",
                methods: ["GET", "POST"],
                credentials: true
            },
            pingTimeout: 60000,
            pingInterval: 25000
        });
        
        this.connectedUsers = new Map(); // userId -> socket
        this.roomUsers = new Map(); // roomId -> Set of userIds
        this.reconnectQueue = new Map(); // userId -> {roomId, timestamp}
        this.userSockets = new Map(); // socketId -> userId (反向映射)
        
        this.setupEventHandlers();
        console.log('✅ 增强版 WebSocket 服务初始化完成 (支持断线重连)');
    }

    /**
     * 设置事件处理器
     */
    setupEventHandlers() {
        this.io.on('connection', (socket) => {
            console.log(`🔌 新连接: ${socket.id}`);

            // 用户认证 - 支持断线重连
            socket.on('authenticate', (data) => {
                this.handleAuthenticate(socket, data);
            });

            // 重新连接
            socket.on('reconnect_user', (data) => {
                this.handleReconnect(socket, data);
            });

            // 加入房间
            socket.on('join_room', (data) => {
                this.handleJoinRoom(socket, data);
            });

            // 离开房间
            socket.on('leave_room', (data) => {
                this.handleLeaveRoom(socket, data);
            });

            // 准备状态
            socket.on('player_ready', (data) => {
                this.handlePlayerReady(socket, data);
            });

            // 游戏动作
            socket.on('game_action', (data) => {
                this.handleGameAction(socket, data);
            });

            // 聊天消息
            socket.on('chat_message', (data) => {
                this.handleChatMessage(socket, data);
            });

            // 获取房间状态
            socket.on('get_room_state', (data) => {
                this.handleGetRoomState(socket, data);
            });

            // 断线
            socket.on('disconnect', () => {
                this.handleDisconnect(socket);
            });
        });
    }

    /**
     * 处理用户认证
     */
    handleAuthenticate(socket, data) {
        try {
            const { userId, token } = data;
            
            // 验证用户
            const user = db.getDatabase().prepare('SELECT id, username, nickname, avatar FROM users WHERE id = ?').get(userId);
            if (!user) {
                socket.emit('auth_error', { message: '用户不存在' });
                return;
            }

            // 保存用户连接
            socket.userId = userId;
            socket.userInfo = user;
            socket.isAuthenticated = true;
            this.connectedUsers.set(userId, socket);
            this.userSockets.set(socket.id, userId);

            // 检查是否有未完成的断线重连
            const pendingReconnect = this.reconnectQueue.get(userId);
            
            socket.emit('authenticated', {
                success: true,
                user: {
                    id: user.id,
                    username: user.username,
                    nickname: user.nickname,
                    avatar: user.avatar
                },
                hasPendingReconnect: !!pendingReconnect,
                pendingRoomId: pendingReconnect?.roomId || null
            });

            console.log(`✅ 用户认证成功: ${userId}`);
        } catch (error) {
            socket.emit('auth_error', { message: error.message });
        }
    }

    /**
     * 处理断线重连
     */
    handleReconnect(socket, data) {
        try {
            const { userId, roomId } = data;
            
            if (!userId || !roomId) {
                socket.emit('reconnect_result', { success: false, message: '参数不完整' });
                return;
            }

            // 验证用户
            const user = db.getDatabase().prepare('SELECT * FROM users WHERE id = ?').get(userId);
            if (!user) {
                socket.emit('reconnect_result', { success: false, message: '用户不存在' });
                return;
            }

            // 验证房间
            const room = db.getDatabase().prepare('SELECT * FROM rooms WHERE id = ?').get(roomId);
            if (!room) {
                socket.emit('reconnect_result', { success: false, message: '房间不存在' });
                this.reconnectQueue.delete(userId);
                return;
            }

            // 更新用户socket
            socket.userId = userId;
            socket.userInfo = user;
            socket.isAuthenticated = true;
            socket.currentRoom = roomId;
            this.connectedUsers.set(userId, socket);
            this.userSockets.set(socket.id, userId);

            // 重新加入房间
            socket.join(roomId);
            if (!this.roomUsers.has(roomId)) {
                this.roomUsers.set(roomId, new Set());
            }
            this.roomUsers.get(roomId).add(userId);

            // 获取房间状态
            const roomState = enhancedRoomService.getEnhancedRoomState(roomId);

            // 清除重连队列
            this.reconnectQueue.delete(userId);

            socket.emit('reconnect_result', {
                success: true,
                message: '重连成功',
                roomState: roomState.data
            });

            // 通知其他玩家
            socket.to(roomId).emit('player_reconnected', {
                userId: userId,
                username: user.username,
                nickname: user.nickname,
                avatar: user.avatar
            });

            console.log(`🔄 用户 ${userId} 断线重连成功，房间: ${roomId}`);
        } catch (error) {
            socket.emit('reconnect_result', { success: false, message: error.message });
        }
    }

    /**
     * 处理加入房间
     */
    handleJoinRoom(socket, data) {
        try {
            const { roomId } = data;
            const userId = socket.userId;

            if (!userId) {
                socket.emit('error', { message: '请先登录' });
                return;
            }

            // 加入 Socket.io 房间
            socket.join(roomId);
            socket.currentRoom = roomId;

            // 记录房间用户
            if (!this.roomUsers.has(roomId)) {
                this.roomUsers.set(roomId, new Set());
            }
            this.roomUsers.get(roomId).add(userId);

            // 获取房间信息
            const room = db.getDatabase().prepare(`
                SELECT r.*, u.username as creator_name 
                FROM rooms r 
                LEFT JOIN users u ON r.creator_id = u.id 
                WHERE r.id = ?
            `).get(roomId);

            // 获取房间玩家
            const players = db.getDatabase().prepare(`
                SELECT rp.*, u.username, u.nickname, u.avatar
                FROM room_players rp
                LEFT JOIN users u ON rp.user_id = u.id
                WHERE rp.room_id = ?
            `).all(roomId);

            // 标记AI玩家
            const markedPlayers = players.map(p => ({
                ...p,
                isAI: enhancedRoomService.isAIPlayer(p.user_id),
                aiInfo: enhancedRoomService.isAIPlayer(p.user_id) ? enhancedRoomService.getAIPlayer(p.user_id) : null
            }));

            // 通知用户加入成功
            socket.emit('room_joined', {
                success: true,
                room: {
                    id: room.id,
                    name: room.name,
                    creator: room.creator_name,
                    gameType: room.game_type,
                    status: room.status
                },
                players: markedPlayers.map(p => ({
                    userId: p.user_id,
                    username: p.username,
                    nickname: p.nickname,
                    avatar: p.avatar,
                    status: p.status,
                    isAI: p.isAI
                }))
            });

            // 广播给房间其他玩家
            socket.to(roomId).emit('player_joined', {
                userId: userId,
                username: socket.userInfo.username,
                nickname: socket.userInfo.nickname,
                avatar: socket.userInfo.avatar,
                isAI: enhancedRoomService.isAIPlayer(userId)
            });

            // 如果有真人玩家加入，尝试填充AI
            if (!enhancedRoomService.isAIPlayer(userId)) {
                this.tryFillRoomWithAI(roomId);
            }

            console.log(`👥 用户 ${userId} 加入房间 ${roomId}`);
        } catch (error) {
            socket.emit('error', { message: error.message });
        }
    }

    /**
     * 尝试用AI填充房间
     */
    tryFillRoomWithAI(roomId) {
        const room = db.getDatabase().prepare('SELECT * FROM rooms WHERE id = ?').get(roomId);
        if (!room || room.status !== 'waiting') return;

        const playerCount = db.getDatabase().prepare(`
            SELECT COUNT(*) as count FROM room_players WHERE room_id = ?
        `).get(roomId);

        if (playerCount.count >= room.max_players) return;

        // 计算需要的AI数量
        const aiNeeded = room.max_players - playerCount.count;
        const realPlayers = db.getDatabase().prepare(`
            SELECT user_id FROM room_players WHERE room_id = ?
        `).all(roomId);

        const excludeIds = realPlayers.map(p => p.user_id);

        for (let i = 0; i < aiNeeded; i++) {
            const result = enhancedRoomService.joinAIToRoom(roomId);
            if (result.success) {
                const aiPlayer = result.data.aiPlayer;
                // 广播AI加入
                this.io.to(roomId).emit('player_joined', {
                    userId: aiPlayer.id,
                    username: aiPlayer.username,
                    nickname: aiPlayer.username,
                    avatar: aiPlayer.avatar,
                    isAI: true
                });
            }
        }
    }

    /**
     * 处理离开房间
     */
    handleLeaveRoom(socket, data) {
        try {
            const { roomId } = data;
            const userId = socket.userId;

            if (!userId || !roomId) return;

            // 离开 Socket.io 房间
            socket.leave(roomId);

            // 更新房间用户记录
            if (this.roomUsers.has(roomId)) {
                this.roomUsers.get(roomId).delete(userId);
            }

            // 广播给房间其他玩家
            socket.to(roomId).emit('player_left', {
                userId: userId,
                username: socket.userInfo?.username,
                isAI: enhancedRoomService.isAIPlayer(userId)
            });

            socket.currentRoom = null;
            console.log(`👋 用户 ${userId} 离开房间 ${roomId}`);
        } catch (error) {
            console.error('离开房间错误:', error);
        }
    }

    /**
     * 处理玩家准备
     */
    handlePlayerReady(socket, data) {
        try {
            const { roomId, isReady } = data;
            const userId = socket.userId;

            if (!userId || !roomId) return;

            // 更新数据库
            db.getDatabase().prepare(`
                UPDATE room_players SET status = ? WHERE room_id = ? AND user_id = ?
            `).run(isReady ? 'ready' : 'waiting', roomId, userId);

            // 广播给房间所有玩家
            this.io.to(roomId).emit('player_status_changed', {
                userId: userId,
                username: socket.userInfo?.username,
                status: isReady ? 'ready' : 'waiting',
                isAI: enhancedRoomService.isAIPlayer(userId)
            });

            // 检查是否所有玩家都准备好了
            this.checkAllPlayersReady(roomId);
        } catch (error) {
            socket.emit('error', { message: error.message });
        }
    }

    /**
     * 检查所有玩家是否准备就绪
     */
    checkAllPlayersReady(roomId) {
        const players = db.getDatabase().prepare(`
            SELECT COUNT(*) as total,
                   SUM(CASE WHEN status = 'ready' THEN 1 ELSE 0 END) as ready
            FROM room_players WHERE room_id = ?
        `).get(roomId);

        if (players.total > 0 && players.total === players.ready) {
            this.io.to(roomId).emit('all_players_ready', {
                message: '所有玩家已准备，游戏即将开始',
                countdown: 5
            });
        }
    }

    /**
     * 处理游戏动作
     */
    handleGameAction(socket, data) {
        try {
            const { roomId, action, payload } = data;
            const userId = socket.userId;

            if (!userId || !roomId) return;

            // 广播游戏动作给房间其他玩家
            socket.to(roomId).emit('game_action', {
                userId: userId,
                username: socket.userInfo?.username,
                action: action,
                payload: payload,
                timestamp: Date.now(),
                isAI: enhancedRoomService.isAIPlayer(userId)
            });
        } catch (error) {
            socket.emit('error', { message: error.message });
        }
    }

    /**
     * 处理聊天消息
     */
    handleChatMessage(socket, data) {
        try {
            const { roomId, message, type = 'text' } = data;
            const userId = socket.userId;

            if (!userId || !roomId || !message) return;

            // 保存消息到数据库
            const savedMessage = chatService.saveMessage(
                roomId,
                userId,
                socket.userInfo?.username,
                socket.userInfo?.nickname,
                socket.userInfo?.avatar,
                message,
                type
            );

            // 广播消息给房间所有玩家
            this.io.to(roomId).emit('chat_message', {
                id: savedMessage.id,
                userId: userId,
                username: socket.userInfo?.username,
                nickname: socket.userInfo?.nickname,
                avatar: socket.userInfo?.avatar,
                message: message,
                type: type,
                timestamp: Date.now(),
                isAI: enhancedRoomService.isAIPlayer(userId)
            });
        } catch (error) {
            socket.emit('error', { message: error.message });
        }
    }

    /**
     * 获取房间状态
     */
    handleGetRoomState(socket, data) {
        try {
            const { roomId } = data;
            if (!roomId) return;

            const roomState = enhancedRoomService.getEnhancedRoomState(roomId);
            socket.emit('room_state', roomState);
        } catch (error) {
            socket.emit('error', { message: error.message });
        }
    }

    /**
     * 处理断开连接
     */
    handleDisconnect(socket) {
        try {
            const userId = socket.userId;
            const roomId = socket.currentRoom;

            // 标记断开时间
            const disconnectTime = Date.now();

            if (userId) {
                // 从连接列表移除
                this.connectedUsers.delete(userId);
                this.userSockets.delete(socket.id);

                // 如果用户在房间中
                if (roomId) {
                    const room = db.getDatabase().prepare('SELECT * FROM rooms WHERE id = ?').get(roomId);
                    
                    // 如果是游戏进行中，保存重连信息
                    if (room && room.status === 'playing') {
                        this.reconnectQueue.set(userId, {
                            roomId: roomId,
                            disconnectTime: disconnectTime
                        });

                        // 广播玩家离线
                        socket.to(roomId).emit('player_disconnected', {
                            userId: userId,
                            username: socket.userInfo?.username,
                            canReconnect: true,
                            reconnectDeadline: disconnectTime + 30000 // 30秒重连时间
                        });

                        // 设置重连超时
                        setTimeout(() => {
                            if (this.reconnectQueue.has(userId)) {
                                this.reconnectQueue.delete(userId);
                                socket.to(roomId).emit('player_timeout', {
                                    userId: userId,
                                    message: '玩家已离线超时'
                                });
                            }
                        }, 30000);

                        console.log(`⚠️ 用户 ${userId} 离线，已加入重连队列，房间: ${roomId}`);
                    } else {
                        // 游戏未开始，直接移除
                        if (this.roomUsers.has(roomId)) {
                            this.roomUsers.get(roomId).delete(userId);
                        }

                        socket.to(roomId).emit('player_left', {
                            userId: userId,
                            username: socket.userInfo?.username
                        });
                    }
                }

                console.log(`🔌 用户断开连接: ${userId}`);
            }
        } catch (error) {
            console.error('断开连接处理错误:', error);
        }
    }

    /**
     * 广播游戏状态更新
     */
    broadcastGameState(roomId, gameState) {
        this.io.to(roomId).emit('game_state_update', gameState);
    }

    /**
     * 发送系统消息
     */
    sendSystemMessage(roomId, message) {
        this.io.to(roomId).emit('system_message', {
            message: message,
            timestamp: Date.now()
        });
    }

    /**
     * 获取在线用户数
     */
    getOnlineCount() {
        return this.connectedUsers.size;
    }

    /**
     * 获取房间在线用户
     */
    getRoomOnlineUsers(roomId) {
        if (this.roomUsers.has(roomId)) {
            return Array.from(this.roomUsers.get(roomId));
        }
        return [];
    }
}

module.exports = EnhancedWebSocketService;
