/**
 * WebSocket 客户端服务
 * 提供实时通信功能
 */

class WebSocketClient {
    constructor() {
        this.socket = null;
        this.connected = false;
        this.reconnectAttempts = 0;
        this.maxReconnectAttempts = 5;
        this.listeners = new Map();
    }

    /**
     * 连接 WebSocket 服务器
     */
    connect() {
        if (this.socket?.connected) {
            console.log('WebSocket 已连接');
            return;
        }

        // 使用与HTTP服务器相同的端口
        const wsUrl = `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.hostname}:${window.location.port}`;

        console.log('🔌 正在连接 WebSocket:', wsUrl);

        try {
            this.socket = io(wsUrl, {
                transports: ['websocket', 'polling'],
                reconnection: true,
                reconnectionAttempts: this.maxReconnectAttempts,
                reconnectionDelay: 1000
            });

            this.socket.on('connect', () => {
                console.log('✅ WebSocket 连接成功');
                this.connected = true;
                this.reconnectAttempts = 0;
                this.emit('connected', {});
            });

            this.socket.on('disconnect', (reason) => {
                console.log('❌ WebSocket 断开:', reason);
                this.connected = false;
                this.emit('disconnected', { reason });
            });

            this.socket.on('connect_error', (error) => {
                console.warn('WebSocket 连接失败，将自动重试...');
                this.reconnectAttempts++;
            });

            // 监听认证结果
            this.socket.on('authenticated', (data) => {
                console.log('✅ WebSocket 认证成功');
                this.emit('authenticated', data);
            });

            this.socket.on('auth_error', (data) => {
                console.error('WebSocket 认证失败:', data.message);
                this.emit('auth_error', data);
            });

            // 监听房间事件
            this.socket.on('room_joined', (data) => {
                console.log('加入房间成功:', data);
                this.emit('room_joined', data);
            });

            this.socket.on('player_joined', (data) => {
                console.log('玩家加入:', data);
                this.emit('player_joined', data);
            });

            this.socket.on('player_left', (data) => {
                console.log('玩家离开:', data);
                this.emit('player_left', data);
            });

            this.socket.on('player_ready', (data) => {
                console.log('玩家准备:', data);
                this.emit('player_ready', data);
            });

            // 监听游戏事件
            this.socket.on('game_started', (data) => {
                console.log('游戏开始:', data);
                this.emit('game_started', data);
            });

            this.socket.on('game_state', (data) => {
                this.emit('game_state', data);
            });

            this.socket.on('player_action', (data) => {
                this.emit('player_action', data);
            });

            this.socket.on('card_played', (data) => {
                this.emit('card_played', data);
            });

            this.socket.on('round_result', (data) => {
                this.emit('round_result', data);
            });

            this.socket.on('game_over', (data) => {
                this.emit('game_over', data);
            });

            // 监听聊天消息
            this.socket.on('chat_message', (data) => {
                console.log('收到聊天消息:', data);
                this.emit('chat_message', data);
            });

            // 监听好友状态
            this.socket.on('friend_online', (data) => {
                this.emit('friend_online', data);
            });

            this.socket.on('friend_offline', (data) => {
                this.emit('friend_offline', data);
            });

            // 监听错误
            this.socket.on('error', (data) => {
                console.error('WebSocket 错误:', data);
                this.emit('error', data);
            });

        } catch (error) {
            console.error('WebSocket 连接失败:', error);
        }
    }

    /**
     * 用户认证
     */
    authenticate(userId, token) {
        if (!this.socket?.connected) {
            console.warn('WebSocket 未连接，无法认证');
            return;
        }

        this.socket.emit('authenticate', { userId, token });
    }

    /**
     * 加入房间
     */
    joinRoom(roomId) {
        if (!this.socket?.connected) {
            console.warn('WebSocket 未连接，无法加入房间');
            return;
        }

        this.socket.emit('join_room', { roomId });
    }

    /**
     * 离开房间
     */
    leaveRoom(roomId) {
        if (!this.socket?.connected) {
            return;
        }

        this.socket.emit('leave_room', { roomId });
    }

    /**
     * 玩家准备
     */
    playerReady(roomId, ready) {
        if (!this.socket?.connected) {
            return;
        }

        this.socket.emit('player_ready', { roomId, ready });
    }

    /**
     * 发送游戏动作
     */
    sendGameAction(roomId, action) {
        if (!this.socket?.connected) {
            return;
        }

        this.socket.emit('game_action', { roomId, ...action });
    }

    /**
     * 发送聊天消息
     */
    sendChatMessage(roomId, message, type = 'room') {
        if (!this.socket?.connected) {
            return;
        }

        this.socket.emit('chat_message', {
            roomId,
            message,
            type,
            timestamp: Date.now()
        });
    }

    /**
     * 断开连接
     */
    disconnect() {
        if (this.socket) {
            this.socket.disconnect();
            this.socket = null;
            this.connected = false;
        }
    }

    /**
     * 添加事件监听器
     */
    on(event, callback) {
        if (!this.listeners.has(event)) {
            this.listeners.set(event, []);
        }
        this.listeners.get(event).push(callback);
    }

    /**
     * 移除事件监听器
     */
    off(event, callback) {
        if (this.listeners.has(event)) {
            const callbacks = this.listeners.get(event);
            const index = callbacks.indexOf(callback);
            if (index > -1) {
                callbacks.splice(index, 1);
            }
        }
    }

    /**
     * 触发事件
     */
    emit(event, data) {
        if (this.listeners.has(event)) {
            this.listeners.get(event).forEach(callback => callback(data));
        }
    }

    /**
     * 获取连接状态
     */
    isConnected() {
        return this.connected && this.socket?.connected;
    }
}

// 创建全局实例
window.wsClient = new WebSocketClient();
