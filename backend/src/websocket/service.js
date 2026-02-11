/**
 * WebSocket 实时通信服务
 * 使用 Socket.io 实现
 */

const { Server } = require('socket.io');
const db = require('../database');
const chatService = require('../modules/chat/service');

class WebSocketService {
    constructor(httpServer) {
        this.io = new Server(httpServer, {
            cors: {
                origin: "*",
                methods: ["GET", "POST"]
            }
        });
        
        this.connectedUsers = new Map(); // userId -> socket
        this.roomUsers = new Map(); // roomId -> Set of userIds
        
        this.setupEventHandlers();
        console.log('✅ WebSocket 服务初始化完成');
    }

    /**
     * 设置事件处理器
     */
    setupEventHandlers() {
        this.io.on('connection', (socket) => {
            console.log(`🔌 用户连接: ${socket.id}`);

            // 用户认证
            socket.on('authenticate', (data) => {
                this.handleAuthenticate(socket, data);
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

            // 断开连接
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
            this.connectedUsers.set(userId, socket);

            socket.emit('authenticated', {
                success: true,
                user: {
                    id: user.id,
                    username: user.username,
                    nickname: user.nickname,
                    avatar: user.avatar
                }
            });

            console.log(`✅ 用户认证成功: ${userId}`);
        } catch (error) {
            socket.emit('auth_error', { message: error.message });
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

            // 通知用户加入成功
            socket.emit('room_joined', {
                success: true,
                room: {
                    id: room.id,
                    name: room.name,
                    creator: room.creator_name
                },
                players: players.map(p => ({
                    userId: p.user_id,
                    username: p.username,
                    nickname: p.nickname,
                    avatar: p.avatar,
                    status: p.status
                }))
            });

            // 广播给房间其他玩家
            socket.to(roomId).emit('player_joined', {
                userId: userId,
                username: socket.userInfo.username,
                nickname: socket.userInfo.nickname,
                avatar: socket.userInfo.avatar
            });

            console.log(`👥 用户 ${userId} 加入房间 ${roomId}`);
        } catch (error) {
            socket.emit('error', { message: error.message });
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
                username: socket.userInfo?.username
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
                status: isReady ? 'ready' : 'waiting'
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
                timestamp: Date.now()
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
                timestamp: Date.now()
            });
        } catch (error) {
            socket.emit('error', { message: error.message });
        }
    }

    /**
     * 获取房间聊天历史
     */
    getChatHistory(roomId, limit = 50) {
        try {
            return chatService.getRoomMessages(roomId, limit);
        } catch (error) {
            console.error('获取聊天历史错误:', error);
            return [];
        }
    }

    /**
     * 处理断开连接
     */
    handleDisconnect(socket) {
        try {
            const userId = socket.userId;
            const roomId = socket.currentRoom;

            if (userId) {
                this.connectedUsers.delete(userId);

                // 如果用户在房间中，广播离开消息
                if (roomId) {
                    socket.to(roomId).emit('player_disconnected', {
                        userId: userId,
                        username: socket.userInfo?.username
                    });

                    if (this.roomUsers.has(roomId)) {
                        this.roomUsers.get(roomId).delete(userId);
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
}

module.exports = WebSocketService;
