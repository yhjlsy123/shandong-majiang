/**
 * 增强版游戏管理器
 * 功能：房间管理、真人对打、匹配队列、AI玩家管理
 */

class EnhancedGameManager {
    constructor() {
        this.ws = null;
        this.currentRoom = null;
        this.gameState = null;
        this.isAIPlayer = false;
        this.listeners = new Map();
        this.matchQueue = null;
        this.AIPlayers = [];
        this.init();
    }

    /**
     * 初始化
     */
    init() {
        console.log('🎮 增强版游戏管理器初始化');
    }

    /**
     * 连接WebSocket
     */
    async connect() {
        try {
            this.ws = new EnhancedWebSocket();
            await this.ws.connect();
            this.setupEventListeners();
            return true;
        } catch (error) {
            console.error('❌ WebSocket连接失败:', error);
            return false;
        }
    }

    /**
     * 设置事件监听
     */
    setupEventListeners() {
        if (!this.ws) return;

        // 认证成功
        this.ws.on('authenticated', (data) => {
            this.emit('authenticated', data);
            if (data.hasPendingReconnect) {
                this.emit('pendingReconnect', data);
            }
        });

        // 房间事件
        this.ws.on('roomJoined', (data) => {
            if (data.success) {
                this.currentRoom = data.room.id;
            }
            this.emit('roomJoined', data);
        });

        this.ws.on('playerJoined', (data) => {
            this.emit('playerJoined', data);
        });

        this.ws.on('playerLeft', (data) => {
            this.emit('playerLeft', data);
        });

        this.ws.on('playerDisconnected', (data) => {
            this.emit('playerDisconnected', data);
        });

        this.ws.on('playerReconnected', (data) => {
            this.emit('playerReconnected', data);
        });

        // 游戏状态
        this.ws.on('gameStateUpdate', (data) => {
            this.gameState = data;
            this.emit('gameStateUpdate', data);
        });

        this.ws.on('roomState', (data) => {
            this.emit('roomState', data);
        });

        this.ws.on('allPlayersReady', (data) => {
            this.emit('allPlayersReady', data);
        });

        // 聊天
        this.ws.on('chatMessage', (data) => {
            this.emit('chatMessage', data);
        });
    }

    /**
     * 用户认证
     */
    authenticate(userId, token) {
        return this.ws?.authenticate(userId, token);
    }

    /**
     * 获取增强版房间列表
     */
    async getEnhancedRooms(options = {}) {
        try {
            const params = new URLSearchParams(options).toString();
            const response = await fetch(`/api/enhanced/rooms?${params}`, {
                headers: authManager.getAuthHeaders()
            });
            const data = await response.json();
            return data;
        } catch (error) {
            console.error('获取房间列表失败:', error);
            return { success: false, data: [] };
        }
    }

    /**
     * 创建增强版房间
     */
    async createEnhancedRoom(options = {}) {
        try {
            const response = await fetch('/api/enhanced/rooms/create', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...authManager.getAuthHeaders()
                },
                body: JSON.stringify(options)
            });
            const data = await response.json();
            return data;
        } catch (error) {
            console.error('创建房间失败:', error);
            return { success: false, message: error.message };
        }
    }

    /**
     * 加入增强版房间
     */
    async joinEnhancedRoom(roomId, password = null) {
        try {
            const response = await fetch('/api/enhanced/rooms/join', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...authManager.getAuthHeaders()
                },
                body: JSON.stringify({ roomId, password })
            });
            const data = await response.json();
            return data;
        } catch (error) {
            console.error('加入房间失败:', error);
            return { success: false, message: error.message };
        }
    }

    /**
     * 添加AI到房间
     */
    async joinAIToRoom(roomId, aiId = null) {
        try {
            const response = await fetch('/api/enhanced/rooms/ai-join', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...authManager.getAuthHeaders()
                },
                body: JSON.stringify({ roomId, aiId })
            });
            const data = await response.json();
            return data;
        } catch (error) {
            console.error('AI加入房间失败:', error);
            return { success: false, message: error.message };
        }
    }

    /**
     * 获取AI玩家列表
     */
    async getAIPlayers() {
        try {
            const response = await fetch('/api/enhanced/ai-players', {
                headers: authManager.getAuthHeaders()
            });
            const data = await response.json();
            if (data.success) {
                this.AIPlayers = data.data;
            }
            return data;
        } catch (error) {
            console.error('获取AI玩家列表失败:', error);
            return { success: false, data: [] };
        }
    }

    /**
     * 获取匹配队列
     */
    async getMatchQueue(gameType) {
        try {
            const response = await fetch(`/api/enhanced/match/queue?gameType=${gameType}`, {
                headers: authManager.getAuthHeaders()
            });
            const data = await response.json();
            return data;
        } catch (error) {
            console.error('获取匹配队列失败:', error);
            return { success: false, queue: [] };
        }
    }

    /**
     * 加入匹配队列
     */
    async addToMatchQueue(gameType) {
        try {
            const response = await fetch('/api/enhanced/match/add', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...authManager.getAuthHeaders()
                },
                body: JSON.stringify({ gameType })
            });
            const data = await response.json();
            return data;
        } catch (error) {
            console.error('加入匹配队列失败:', error);
            return { success: false, message: error.message };
        }
    }

    /**
     * 离开匹配队列
     */
    async leaveMatchQueue(gameType) {
        try {
            const response = await fetch('/api/enhanced/match/remove', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...authManager.getAuthHeaders()
                },
                body: JSON.stringify({ gameType })
            });
            const data = await response.json();
            return data;
        } catch (error) {
            console.error('离开匹配队列失败:', error);
            return { success: false, message: error.message };
        }
    }

    /**
     * 加入房间（WebSocket）
     */
    joinRoom(roomId) {
        return this.ws?.joinRoom(roomId);
    }

    /**
     * 离开房间（WebSocket）
     */
    leaveRoom(roomId) {
        return this.ws?.leaveRoom(roomId);
    }

    /**
     * 设置准备状态
     */
    setReady(roomId, isReady) {
        return this.ws?.setReady(roomId, isReady);
    }

    /**
     * 发送游戏动作
     */
    sendGameAction(roomId, action, payload) {
        return this.ws?.sendGameAction(roomId, action, payload);
    }

    /**
     * 发送聊天消息
     */
    sendChatMessage(roomId, message) {
        return this.ws?.sendChatMessage(roomId, message);
    }

    /**
     * 请求重连
     */
    requestReconnect(roomId) {
        return this.ws?.requestReconnect(roomId);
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
    getStatus() {
        return {
            ws: this.ws?.getConnectionStatus(),
            currentRoom: this.currentRoom,
            gameState: this.gameState
        };
    }

    /**
     * 断开连接
     */
    disconnect() {
        if (this.ws) {
            this.ws.disconnect();
            this.ws = null;
        }
        this.currentRoom = null;
        this.gameState = null;
    }
}

// 导出单例
window.enhancedGameManager = new EnhancedGameManager();
