// 山东麻将 - 游戏模块

class GameManager {
    constructor() {
        this.baseURL = '/api/game';
    }

    // 设置事件监听器
    setupEventListeners() {
        // 快速开始按钮
        document.getElementById('quick-start-btn')?.addEventListener('click', () => {
            this.quickStart();
        });

        // 虚拟币充值按钮
        document.getElementById('recharge-btn')?.addEventListener('click', () => {
            this.goToCharge();
        });

        // 游戏房间按钮
        document.getElementById('game-rooms-btn')?.addEventListener('click', () => {
            this.showGameRooms();
        });

        // 个人中心按钮
        document.getElementById('profile-btn')?.addEventListener('click', () => {
            this.showProfile();
        });

        // 摸牌按钮
        document.getElementById('draw-tile-btn')?.addEventListener('click', () => {
            this.drawTile();
        });
    }

    // 快速开始游戏
    async quickStart() {
        const token = localStorage.getItem('authToken');
        if (!token) {
            window.gameApp?.showNotification('请先登录再开始游戏', 'error');
            return;
        }

        window.gameApp?.showNotification('🎮 正在为您匹配游戏...');
        
        try {
            const response = await fetch('/api/game/quick-start', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': token
                },
                credentials: 'include',
                mode: 'cors'
            });
            const data = await response.json();
            
            if (data.success) {
                window.gameApp?.showNotification('✅ ' + data.message);
                // 跳转到游戏房间
                const roomId = data.room?.id || 'game_001';
                setTimeout(() => {
                    window.location.href = `game-room.html?roomId=${roomId}`;
                }, 1500);
            } else {
                window.gameApp?.showNotification(data.error || '匹配失败', 'error');
            }
        } catch (error) {
            console.error('快速开始失败:', error);
            window.gameApp?.showNotification('❌ 连接失败，请稍后重试', 'error');
        }
    }

    // 显示游戏房间
    async showGameRooms() {
        try {
            const response = await fetch('/api/games', { credentials: 'include', mode: 'cors' });
            const data = await response.json();
            
            if (data.success) {
                const rooms = data.data.games.map(g => 
                    `${g.name} - ${g.players}/${g.maxPlayers}人 - 底注:${g.betAmount}`
                ).join('\n');
                window.gameApp?.showNotification(`🏠 游戏房间:\n${rooms}`, 5000);
            }
        } catch (error) {
            console.error('获取房间失败:', error);
            window.gameApp?.showNotification('❌ 获取房间信息失败', 'error');
        }
    }

    // 显示个人资料
    async showProfile() {
        try {
            const response = await fetch('/api/user/profile', { credentials: 'include', mode: 'cors' });
            const data = await response.json();
            
            if (data.success) {
                const user = data.data;
                window.gameApp?.showNotification(
                    `👤 ${user.username}\n积分:${user.score}\n等级:${user.level}\n胜率:${(user.winRate * 100).toFixed(1)}%`,
                    5000
                );
            }
        } catch (error) {
            console.error('获取用户信息失败:', error);
            window.gameApp?.showNotification('❌ 获取用户信息失败', 'error');
        }
    }

    // 摸牌
    async drawTile() {
        try {
            // 使用正确的API端点 /api/game/mahjong/draw
            const response = await fetch('/api/game/mahjong/draw', { 
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ gameId: 'default' }),
                credentials: 'include',
                mode: 'cors'
            });
            const data = await response.json();
            
            if (data.success) {
                window.gameApp?.showNotification(`🎴 ${data.data?.message || '摸牌成功'}`);
                
                if (data.data?.canWin) {
                    setTimeout(() => {
                        window.gameApp?.showNotification('🎊 恭喜！可以和牌了！');
                    }, 1000);
                }
            }
        } catch (error) {
            console.error('摸牌失败:', error);
            window.gameApp?.showNotification('❌ 摸牌失败', 'error');
        }
    }

    // 更新用户统计信息
    updateUserStats(user) {
        if (!user) return;
        
        const scoreEl = document.getElementById('user-score');
        const levelEl = document.getElementById('user-level');
        const winRateEl = document.getElementById('user-win-rate');
        const gamesPlayedEl = document.getElementById('user-games-played');
        const headerUsername = document.getElementById('header-username');
        const headerCoins = document.getElementById('header-coins');

        if (scoreEl) scoreEl.textContent = user.score?.toLocaleString() || '0';
        if (levelEl) levelEl.textContent = user.level || '1';
        if (winRateEl) winRateEl.textContent = (user.winRate * 100).toFixed(1) + '%' || '0%';
        if (gamesPlayedEl) gamesPlayedEl.textContent = user.gamesPlayed || '0';
        
        if (headerUsername) headerUsername.textContent = user.username || '玩家';
        if (headerCoins) headerCoins.textContent = '💰 ' + (user.coins || '0');
    }

    // 启动定期更新
    startPeriodicUpdates() {
        // 每30秒更新一次服务器状态
        setInterval(() => {
            this.updateServerStatus();
        }, 30000);
    }

    // 更新服务器状态
    async updateServerStatus() {
        try {
            const response = await fetch('/api/health');
            const data = await response.json();
            
            const onlineCount = document.getElementById('online-count');
            const gameCount = document.getElementById('game-count');
            
            if (onlineCount) onlineCount.textContent = data.onlineUsers?.toLocaleString() || '0';
            if (gameCount) gameCount.textContent = data.activeGames || '0';
        } catch (error) {
            console.log('更新状态失败');
        }
    }

    // 语音朗读控制
    speechEnabled = true;

    toggleSpeech() {
        this.speechEnabled = !this.speechEnabled;
        if (window.speechTTSService) {
            window.speechTTSService.setEnabled(this.speechEnabled);
            window.gameApp?.showNotification(
                this.speechEnabled ? '🎤 语音朗读已开启' : '🔇 语音朗读已关闭',
                'success', 2000
            );
            if (this.speechEnabled) {
                window.speechTTSService.speak('语音朗读已开启');
            }
        }
        return this.speechEnabled;
    }

    testSpeech() {
        if (window.speechTTSService) {
            window.gameApp?.showNotification('🔊 正在测试语音...', 'success', 2000);
            window.speechTTSService.test();
        } else {
            window.gameApp?.showNotification('❌ 语音服务不可用', 'error', 2000);
        }
    }
}

// 创建全局游戏管理器实例
window.gameManager = new GameManager();

// 初始化语音按钮事件
document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('speech-toggle-btn')?.addEventListener('click', () => {
        window.gameManager?.toggleSpeech();
    });
    document.getElementById('speech-test-btn')?.addEventListener('click', () => {
        window.gameManager?.testSpeech();
    });
    
    // 游戏房间按钮
    document.getElementById('game-rooms-btn')?.addEventListener('click', () => {
        window.gameApp?.showRoomsSection();
    });
    
    // 个人中心按钮
    document.getElementById('profile-btn')?.addEventListener('click', () => {
        window.gameApp?.showProfileSection();
    });
});
