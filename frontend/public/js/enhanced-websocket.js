/**
 * 增强版 WebSocket 客户端服务
 * 功能：断线重连、真人/AI检测、房间状态同步
 */

class EnhancedWebSocket {
    constructor() {
        this.socket = null;
        this.userId = null;
        this.currentRoom = null;
        this.isReconnecting = false;
        this.reconnectAttempts = 0;
        this.maxReconnectAttempts = 5;
        this.reconnectDelay = 1000;
        this.listeners = new Map();
        this.isConnected = false;
    }

    /**
     * 连接服务器
     */
    connect(serverUrl = '') {
        return new Promise((resolve, reject) => {
            try {
                // 获取当前origin
                const url = serverUrl || window.location.origin;
                this.socket = io(url, {
                    transports: ['websocket', 'polling'],
                    reconnection: false, // 使用自定义重连逻辑
                    timeout: 10000
                });

                this.socket.on('connect', () => {
                    console.log('✅ WebSocket已连接:', this.socket.id);
                    this.isConnected = true;
                    this.reconnectAttempts = 0;
                    resolve(this.socket);
                });

                this.socket.on('connect_error', (error) => {
                    console.error('❌ WebSocket连接失败:', error);
                    this.isConnected = false;
                    reject(error);
                });

                this.socket.on('disconnect', (reason) => {
                    console.log('🔌 WebSocket断开:', reason);
                    this.isConnected = false;
                    this.emit('disconnected', { reason });
                });

                // 设置事件监听
                this.setupEventListeners();
            } catch (error) {
                reject(error);
            }
        });
    }

    /**
     * 设置事件监听器
     */
    setupEventListeners() {
        // 认证成功
        this.socket.on('authenticated', (data) => {
            console.log('✅ 认证成功:', data);
            this.userId = data.user?.id;
            this.emit('authenticated', data);

            // 检查是否有未完成的断线重连
            if (data.hasPendingReconnect && data.pendingRoomId) {
                this.requestReconnect(data.pendingRoomId);
            }
        });

        // 认证错误
        this.socket.on('auth_error', (data) => {
            console.error('❌ 认证失败:', data.message);
            this.emit('authError', data);
        });

        // 加入房间成功
        this.socket.on('room_joined', (data) => {
            console.log('🚪 加入房间成功:', data);
            if (data.success) {
                this.currentRoom = data.room?.id;
            }
            this.emit('roomJoined', data);
        });

        // 玩家加入
        this.socket.on('player_joined', (data) => {
            console.log('👥 新玩家加入:', data.username, 'AI:', data.isAI);
            this.emit('playerJoined', data);
        });

        // 玩家离开
        this.socket.on('player_left', (data) => {
            console.log('👋 玩家离开:', data.username);
            this.emit('playerLeft', data);
        });

        // 玩家断线
        this.socket.on('player_disconnected', (data) => {
            console.log('⚠️ 玩家断线:', data.username);
            this.emit('playerDisconnected', data);
        });

        // 玩家重连
        this.socket.on('player_reconnected', (data) => {
            console.log('🔄 玩家重连:', data.username);
            this.emit('playerReconnected', data);
        });

        // 玩家超时
        this.socket.on('player_timeout', (data) => {
            console.log('⏰ 玩家超时:', data.userId);
            this.emit('playerTimeout', data);
        });

        // 玩家状态变化
        this.socket.on('player_status_changed', (data) => {
            this.emit('playerStatusChanged', data);
        });

        // 所有玩家准备
        this.socket.on('all_players_ready', (data) => {
            console.log('🎮 所有玩家准备完成:', data.message);
            this.emit('allPlayersReady', data);
        });

        // 游戏动作
        this.socket.on('game_action', (data) => {
            this.emit('gameAction', data);
        });

        // 聊天消息
        this.socket.on('chat_message', (data) => {
            console.log('💬 消息:', data.username, ':', data.message);
            this.emit('chatMessage', data);
        });

        // 房间状态
        this.socket.on('room_state', (data) => {
            this.emit('roomState', data);
        });

        // 重连结果
        this.socket.on('reconnect_result', (data) => {
            console.log('🔄 重连结果:', data);
            if (data.success) {
                this.currentRoom = data.roomState?.room?.id;
            }
            this.emit('reconnectResult', data);
        });

        // 游戏状态更新
        this.socket.on('game_state_update', (data) => {
            this.emit('gameStateUpdate', data);
        });

        // 系统消息
        this.socket.on('system_message', (data) => {
            console.log('📢 系统消息:', data.message);
            this.emit('systemMessage', data);
        });

        // 错误
        this.socket.on('error', (data) => {
            console.error('❌ WebSocket错误:', data.message);
            this.emit('error', data);
        });
    }

    /**
     * 用户认证
     */
    authenticate(userId, token) {
        if (!this.socket?.connected) {
            console.error('❌ WebSocket未连接');
            return false;
        }

        this.socket.emit('authenticate', { userId, token });
        return true;
    }

    /**
     * 重新连接
     */
    requestReconnect(roomId) {
        if (!this.userId || !roomId) return false;

        console.log('🔄 请求重新连接:', roomId);
        this.socket.emit('reconnect_user', {
            userId: this.userId,
            roomId: roomId
        });
        return true;
    }

    /**
     * 加入房间
     */
    joinRoom(roomId) {
        if (!this.socket?.connected) {
            console.error('❌ WebSocket未连接');
            return false;
        }

        this.socket.emit('join_room', { roomId });
        return true;
    }

    /**
     * 离开房间
     */
    leaveRoom(roomId) {
        if (!this.socket?.connected) return false;

        this.socket.emit('leave_room', { roomId });
        this.currentRoom = null;
        return true;
    }

    /**
     * 设置准备状态
     */
    setReady(roomId, isReady) {
        if (!this.socket?.connected) return false;

        this.socket.emit('player_ready', { roomId, isReady });
        return true;
    }

    /**
     * 发送游戏动作
     */
    sendGameAction(roomId, action, payload) {
        if (!this.socket?.connected) return false;

        this.socket.emit('game_action', { roomId, action, payload });
        return true;
    }

    /**
     * 发送聊天消息
     */
    sendChatMessage(roomId, message, type = 'text') {
        if (!this.socket?.connected) return false;

        this.socket.emit('chat_message', { roomId, message, type });
        return true;
    }

    /**
     * 获取房间状态
     */
    getRoomState(roomId) {
        if (!this.socket?.connected) return false;

        this.socket.emit('get_room_state', { roomId });
        return true;
    }

    /**
     * 断开连接
     */
    disconnect() {
        if (this.socket) {
            this.socket.disconnect();
            this.socket = null;
            this.isConnected = false;
            this.currentRoom = null;
        }
    }

    /**
     * 事件监听
     */
    on(event, callback) {
        if (!this.listeners.has(event)) {
            this.listeners.set(event, []);
        }
        this.listeners.get(event).push(callback);
    }

    /**
     * 事件触发
     */
    emit(event, data) {
        if (this.listeners.has(event)) {
            this.listeners.get(event).forEach(callback => callback(data));
        }
    }

    /**
     * 移除事件监听
     */
    off(event, callback) {
        if (this.listeners.has(event)) {
            const callbacks = this.listeners.get(event);
            const index = callbacks.indexOf(callback);
            if (index !== -1) {
                callbacks.splice(index, 1);
            }
        }
    }

    /**
     * 获取连接状态
     */
    getConnectionStatus() {
        return {
            isConnected: this.isConnected,
            socketId: this.socket?.id,
            userId: this.userId,
            currentRoom: this.currentRoom
        };
    }
}

// 导出单例
window.EnhancedWebSocket = EnhancedWebSocket;
