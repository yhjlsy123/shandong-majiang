// 山东麻将 - 主应用程序

// 全局错误边界处理
window.addEventListener('error', (event) => {
    console.error('🚨 全局错误捕获:', event.error);
    if (window.majiangApp) {
        window.majiangApp.showNotification('系统错误，请刷新页面重试', 'error');
    }
});

// 未处理的Promise拒绝
window.addEventListener('unhandledrejection', (event) => {
    console.error('🚨 未处理的Promise错误:', event.reason);
    if (window.majiangApp) {
        window.majiangApp.showNotification('网络请求失败，请检查网络连接', 'error');
    }
});

class MajiangApp {
    constructor() {
        this.initialized = false;
        this.authManager = window.authManager;
        this.gameManager = window.gameManager;
        this.currentUser = null;
        this.init();
    }

    async init() {
        if (this.initialized) return;

        try {
            console.log('🀄 山东麻将应用启动中...');

            // 检查URL参数中的redirect
            const urlParams = new URLSearchParams(window.location.search);
            const redirect = urlParams.get('redirect');

            // 重新加载authManager的认证状态
            this.authManager = window.authManager;
            const isLoggedIn = this.authManager?.checkAuthStatus();
            const currentUser = this.authManager?.getCurrentUser();
            
            console.log('认证状态:', isLoggedIn, '用户:', currentUser);

            if (isLoggedIn && currentUser) {
                this.currentUser = currentUser;
                
                // 如果有redirect参数且已登录，跳转回去
                if (redirect) {
                    console.log('已登录，重定向到:', redirect);
                    // 延迟跳转确保控制台日志输出
                    setTimeout(() => {
                        window.location.href = redirect;
                    }, 300);
                    return;
                }
                
                this.showGameInterface(currentUser);
            } else {
                // 未登录或认证已过期
                console.log('未登录或认证已过期');
                
                // 如果有redirect参数，显示登录界面
                if (redirect) {
                    // 存储redirect参数用于登录后跳转
                    sessionStorage.setItem('redirectAfterLogin', redirect);
                    console.log('存储重定向参数:', redirect);
                }
                
                this.showAuthInterface();
                
                // 如果有redirect参数，显示提示
                if (redirect) {
                    setTimeout(() => {
                        this.showNotification('请先登录后继续', 'warning');
                    }, 300);
                }
            }

            this.gameManager?.startPeriodicUpdates();
            this.setupKeyboardShortcuts();
            this.setupVisibilityChange();

            this.initialized = true;
            console.log('✅ 山东麻将应用启动完成');

        } catch (error) {
            console.error('❌ 应用初始化失败:', error);
            this.showNotification('应用启动失败，请刷新页面重试', 'error');
        }
    }

    // 显示认证界面
    showAuthInterface() {
        document.getElementById('auth-container').style.display = 'flex';
        document.getElementById('game-container').style.display = 'none';
    }

    // 显示游戏界面
    showGameInterface(user) {
        this.currentUser = user;
        document.getElementById('auth-container').style.display = 'none';
        document.getElementById('game-container').style.display = 'flex';

        // 更新用户信息
        this.updateUserDisplay(user);

        // 显示欢迎消息
        setTimeout(() => {
            this.showNotification(`🎮 欢迎回来，${user.username || '玩家'}！祝您游戏愉快！`);
        }, 500);

        // 根据用户等级显示功能
        this.updateUIByUserLevel(user.level);
    }

    // 根据用户等级更新UI
    updateUIByUserLevel(level) {
        const createRoomBtn = document.getElementById('create-room-btn');
        const privateRoomsTab = document.getElementById('private-rooms-tab');
        const levelBadge = document.getElementById('level-badge');
        const headerLevelBadge = document.getElementById('header-level-badge');

        // 显示/隐藏VIP功能
        if (level === 'vip' || level === 'svip') {
            if (createRoomBtn) createRoomBtn.style.display = 'inline-flex';
            if (privateRoomsTab) privateRoomsTab.style.display = 'inline-block';
        } else {
            if (createRoomBtn) createRoomBtn.style.display = 'none';
            if (privateRoomsTab) privateRoomsTab.style.display = 'none';
        }

        // 更新等级徽章
        if (levelBadge) {
            levelBadge.className = `level-badge ${level}`;
            levelBadge.textContent = this.getLevelName(level);
        }

        if (headerLevelBadge) {
            headerLevelBadge.className = `user-level-badge ${level}`;
            headerLevelBadge.textContent = this.getLevelName(level);
        }
    }

    getLevelName(level) {
        const names = { normal: '普通用户', vip: 'VIP会员', svip: '超级VIP' };
        return names[level] || '普通用户';
    }

    // 更新用户显示
    updateUserDisplay(user) {
        if (!user) return;

        // 头部
        const headerUsername = document.getElementById('header-username');
        const headerCoins = document.getElementById('header-coins');
        
        if (headerUsername) headerUsername.textContent = user.username || '玩家';
        if (headerCoins) headerCoins.textContent = `💰 ${user.coins || 0}`;

        // 用户信息卡片
        const displayUsername = document.getElementById('display-username');
        const miniScore = document.getElementById('mini-score');
        const miniWinrate = document.getElementById('mini-winrate');
        const miniGames = document.getElementById('mini-games');

        if (displayUsername) displayUsername.textContent = user.username || '玩家';
        if (miniScore) miniScore.textContent = (user.score || 0).toLocaleString();
        if (miniWinrate) miniWinrate.textContent = ((user.winRate || 0) * 100).toFixed(1) + '%';
        if (miniGames) miniGames.textContent = user.gamesPlayed || 0;

        // VIP到期时间
        const vipExpiry = document.getElementById('vip-expiry');
        if (vipExpiry && user.vipExpiry) {
            const expiryDate = new Date(user.vipExpiry);
            vipExpiry.textContent = `到期: ${expiryDate.toLocaleDateString()}`;
        }

        // 统计
        const scoreEl = document.getElementById('user-score');
        const levelEl = document.getElementById('user-level');
        const winRateEl = document.getElementById('user-win-rate');
        const gamesPlayedEl = document.getElementById('user-games-played');

        if (scoreEl) scoreEl.textContent = (user.score || 0).toLocaleString();
        if (levelEl) levelEl.textContent = user.level === 'svip' ? 'SVIP' : (user.level === 'vip' ? 'VIP' : '1');
        if (winRateEl) winRateEl.textContent = ((user.winRate || 0) * 100).toFixed(1) + '%';
        if (gamesPlayedEl) gamesPlayedEl.textContent = user.gamesPlayed || 0;
    }

    // 显示通知
    showNotification(message, type = 'success', duration = 3000) {
        const notification = document.getElementById('notification');
        if (!notification) return;

        notification.textContent = message;
        notification.className = 'notification';
        if (type === 'error') notification.classList.add('error');
        else if (type === 'warning') notification.classList.add('warning');

        notification.style.display = 'block';

        setTimeout(() => {
            notification.style.display = 'none';
        }, duration);

        notification.onclick = () => {
            notification.style.display = 'none';
        };
    }

    // 设置键盘快捷键
    setupKeyboardShortcuts() {
        document.addEventListener('keydown', (e) => {
            if (document.getElementById('game-container').style.display === 'none') return;
            if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

            switch(e.key) {
                case '1': this.gameManager?.quickStart(); break;
                case '2': this.showRoomsSection(); break;
                case '3': this.showProfileSection(); break;
                case '4': this.showRechargeModal(); break;
                case ' ': e.preventDefault(); this.gameManager?.drawTile(); break;
            }
        });
    }

    setupVisibilityChange() {
        document.addEventListener('visibilitychange', () => {
            if (!document.hidden) {
                this.gameManager?.updateServerStatus();
            }
        });
    }

    // 显示房间列表
    async showRoomsSection() {
        const roomsSection = document.getElementById('rooms-section');
        const profileSection = document.getElementById('profile-section');
        
        if (roomsSection.style.display === 'block') {
            roomsSection.style.display = 'none';
            return;
        }

        profileSection.style.display = 'none';
        roomsSection.style.display = 'block';

        await this.loadRooms();
    }

    // 加载房间列表
    async loadRooms() {
        try {
            const response = await fetch('/api/games');
            const data = await response.json();
            
            if (data.success) {
                this.renderRooms(data.data.games);
            }
        } catch (error) {
            console.error('加载房间失败:', error);
            this.showNotification('加载房间失败', 'error');
        }
    }

    // 渲染房间列表
    renderRooms(games) {
        const roomsList = document.getElementById('rooms-list');
        if (!roomsList) return;

        if (!games || games.length === 0) {
            roomsList.innerHTML = '<p style="text-align: center; color: var(--text-muted);">暂无房间</p>';
            return;
        }

        roomsList.innerHTML = games.map(game => `
            <div class="room-card" onclick="window.gameApp.joinRoom('${game.id}')">
                <div class="room-info">
                    <h4>${game.name}</h4>
                    <div class="room-meta">
                        <span>👥 ${game.players}/${game.maxPlayers}人</span>
                        <span>💰 底注:${game.betAmount}</span>
                    </div>
                </div>
                <div style="display: flex; align-items: center; gap: 10px;">
                    <span class="room-level-required ${game.levelRequired || 'normal'}">
                        ${this.getLevelName(game.levelRequired)}
                    </span>
                    <button class="btn btn-primary" style="padding: 8px 16px;">加入</button>
                </div>
            </div>
        `).join('');
    }

    // 加入房间
    async joinRoom(roomId) {
        try {
            // 使用正确的API端点 /api/game/join
            const response = await fetch('/api/game/join', {
                method: 'POST',
                headers: { 
                    'Content-Type': 'application/json',
                    ...this.authManager?.getAuthHeaders()
                },
                credentials: 'include',
                mode: 'cors',
                body: JSON.stringify({ 
                    roomId
                })
            });
            const data = await response.json();
            
            if (data.success) {
                this.showNotification('✅ ' + data.message);
                // 跳转到游戏房间页面
                setTimeout(() => {
                    window.location.href = `game-room.html?roomId=${roomId}`;
                }, 1500);
            } else {
                this.showNotification(data.error || '加入房间失败', 'error');
            }
        } catch (error) {
            this.showNotification('加入房间失败', 'error');
        }
    }

    // 快速开始 - 使用后端 /api/game/match 端点
    async quickStart() {
        if (!this.authManager?.isLoggedIn()) {
            this.showNotification('请先登录再开始游戏', 'error');
            return;
        }

        try {
            // 使用正确的快速匹配API端点
            const response = await fetch('/api/game/match', {
                method: 'POST',
                headers: { 
                    'Content-Type': 'application/json',
                    ...this.authManager?.getAuthHeaders()
                },
                credentials: 'include',
                mode: 'cors',
                body: JSON.stringify({ gameType: 'mahjong' })
            });
            const data = await response.json();
            
            if (data.success) {
                this.showNotification('🎉 ' + data.message);
                // 跳转到游戏房间页面
                setTimeout(() => {
                    window.location.href = `game-room.html?roomId=${data.data?.roomId || 'game_001'}`;
                }, 1500);
            } else {
                this.showNotification(data.error || '匹配失败', 'error');
            }
        } catch (error) {
            console.error('快速开始错误:', error);
            this.showNotification('网络错误，请重试', 'error');
        }
    }

    // 显示个人中心
    async showProfileSection() {
        const profileSection = document.getElementById('profile-section');
        const roomsSection = document.getElementById('rooms-section');
        
        if (profileSection.style.display === 'block') {
            profileSection.style.display = 'none';
            return;
        }

        roomsSection.style.display = 'none';
        profileSection.style.display = 'block';

        await this.loadRechargeOptions();
        await this.loadOrderHistory();
    }

    // 加载充值选项
    async loadRechargeOptions() {
        try {
            const [coinsRes, vipRes] = await Promise.all([
                fetch('/api/payment/coin-packages', { credentials: 'include', mode: 'cors' }),
                fetch('/api/payment/vip-plans', { credentials: 'include', mode: 'cors' })
            ]);

            const coinsData = await coinsRes.json();
            const vipData = await vipRes.json();

            this.renderCoinPackages(coinsData.data || []);
            this.renderVIPPlans(vipData.data || []);
        } catch (error) {
            console.error('加载充值选项失败:', error);
        }
    }

    // 渲染虚拟币套餐
    renderCoinPackages(packages) {
        const container = document.getElementById('coin-packages');
        if (!container) return;

        container.innerHTML = packages.map(pkg => `
            <div class="package-item" onclick="window.gameApp.selectPackage(this, 'coins', '${pkg.id}')">
                <div class="package-name">${pkg.name}</div>
                <div class="package-coins">💰 ${pkg.coins}</div>
                <div class="package-price">¥${pkg.price}</div>
                ${pkg.bonus > 0 ? `<div class="package-bonus">送${pkg.bonus}金币</div>` : ''}
            </div>
        `).join('');
    }

    // 渲染VIP套餐
    renderVIPPlans(plans) {
        const container = document.getElementById('vip-plans');
        if (!container) return;

        container.innerHTML = plans.map(plan => `
            <div class="package-item" onclick="window.gameApp.selectPackage(this, 'vip', '${plan.id}')">
                <div class="package-name">${plan.name}</div>
                <div class="package-coins">👑 ${plan.level.toUpperCase()}</div>
                <div class="package-price">¥${plan.price}</div>
                <div class="package-bonus">${plan.duration}天</div>
            </div>
        `).join('');
    }

    // 选择套餐
    selectedPackage = null;
    selectPackage(element, type, packageId) {
        document.querySelectorAll('.package-item').forEach(el => el.classList.remove('selected'));
        element.classList.add('selected');
        this.selectedPackage = { type, packageId };
    }

    // 加载订单历史
    async loadOrderHistory() {
        try {
            const response = await fetch('/api/payment/orders', {
                headers: this.authManager?.getAuthHeaders(),
                credentials: 'include',
                mode: 'cors'
            });
            const data = await response.json();

            if (data.success) {
                this.renderOrderHistory(data.data || []);
            }
        } catch (error) {
            console.error('加载订单历史失败:', error);
        }
    }

    renderOrderHistory(orders) {
        const container = document.getElementById('order-history');
        if (!container) return;

        if (!orders.length) {
            container.innerHTML = '<p style="color: var(--text-muted);">暂无充值记录</p>';
            return;
        }

        container.innerHTML = orders.slice(0, 10).map(order => `
            <div class="order-item">
                <span>${order.package?.name || '未知'} - ¥${order.amount}</span>
                <span class="order-status ${order.status}">${order.status === 'completed' ? '已完成' : order.status}</span>
            </div>
        `).join('');
    }

    // 显示充值弹窗
    showRechargeModal() {
        document.getElementById('recharge-modal').style.display = 'flex';
        this.loadRechargeOptions();
    }

    // 创建房间 - 使用正确的API端点 /api/rooms/create
    async createRoom(name, type, password, maxPlayers, betAmount) {
        try {
            const response = await fetch('/api/rooms/create', {
                method: 'POST',
                headers: { 
                    'Content-Type': 'application/json',
                    ...this.authManager?.getAuthHeaders()
                },
                credentials: 'include',
                mode: 'cors',
                body: JSON.stringify({ 
                    name, 
                    type: type || 'mahjong', 
                    maxPlayers: maxPlayers || 4, 
                    bet: betAmount || 100,
                    password: password || ''
                })
            });
            const data = await response.json();
            
            if (data.success) {
                this.showNotification('✅ ' + data.message);
                document.getElementById('create-room-modal').style.display = 'none';
                
                // 显示邀请码
                if (data.data?.inviteCode) {
                    this.showNotification(`邀请码: ${data.data.inviteCode}`, 'success', 10000);
                }
            } else {
                this.showNotification(data.error || '创建房间失败', 'error');
            }
        } catch (error) {
            this.showNotification('创建房间失败', 'error');
        }
    }

    // 发起充值
    async initiatePayment() {
        if (!this.selectedPackage) {
            this.showNotification('请选择充值套餐', 'error');
            return;
        }

        try {
            const response = await fetch('/api/payment/create-order', {
                method: 'POST',
                headers: { 
                    'Content-Type': 'application/json',
                    ...this.authManager?.getAuthHeaders()
                },
                credentials: 'include',
                mode: 'cors',
                body: JSON.stringify({
                    type: this.selectedPackage.type,
                    packageId: this.selectedPackage.packageId,
                    paymentMethod: 'qrcode'
                })
            });
            const data = await response.json();
            
            if (data.success) {
                this.showNotification('✅ 订单创建成功，请扫码支付', 'success', 5000);
                // 模拟支付
                setTimeout(() => {
                    this.simulatePayment(data.order.id);
                }, 3000);
            } else {
                this.showNotification(data.error || '创建订单失败', 'error');
            }
        } catch (error) {
            this.showNotification('创建订单失败', 'error');
        }
    }

    // 模拟支付回调 - 使用正确的 /api/payment/simulate-pay 端点
    async simulatePayment(orderId) {
        try {
            const response = await fetch('/api/payment/simulate-pay', {
                method: 'POST',
                headers: { 
                    'Content-Type': 'application/json',
                    ...this.authManager?.getAuthHeaders()
                },
                credentials: 'include',
                mode: 'cors',
                body: JSON.stringify({ orderId })
            });
            const data = await response.json();
            
            if (data.success) {
                this.showNotification('🎉 支付成功！', 'success');
                // 刷新用户信息
                const profileRes = await fetch('/api/user/profile', {
                    headers: this.authManager?.getAuthHeaders(),
                    credentials: 'include',
                    mode: 'cors'
                });
                const profileData = await profileRes.json();
                if (profileData.success) {
                    this.updateUserDisplay(profileData.data);
                    this.currentUser = profileData.data;
                    this.updateUIByUserLevel(profileData.data.level);
                }
            }
        } catch (error) {
            console.error('支付回调失败:', error);
        }
    }

    // 应用启动
    async start() {
        console.log('🚀 启动山东麻将应用...');
        await this.init();
        console.log('🎉 山东麻将应用启动完成！');
    }
}

// 创建全局应用实例
window.gameApp = new MajiangApp();

// DOM加载完成后启动应用
    document.addEventListener('DOMContentLoaded', () => {
        window.gameApp?.start();

        // 绑定事件
        document.getElementById('recharge-header-btn')?.addEventListener('click', () => {
            window.gameApp?.showRechargeModal();
        });

        // 快速开始按钮
        document.getElementById('quick-start-btn')?.addEventListener('click', () => {
            window.gameApp?.quickStart();
        });

        // 游戏房间按钮
        document.getElementById('game-rooms-btn')?.addEventListener('click', () => {
            window.gameApp?.showRoomsSection();
        });

        // 摸牌按钮
        document.getElementById('draw-tile-btn')?.addEventListener('click', () => {
            window.gameApp?.gameManager?.drawTile();
        });

        // 个人中心按钮 - 跳转到独立页面
        document.getElementById('profile-btn')?.addEventListener('click', () => {
            window.location.href = 'profile.html';
        });

        // 社交功能导航
        document.querySelectorAll('.nav-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                const url = btn.getAttribute('data-url');
                if (url) {
                    window.location.href = url;
                }
            });
        });

    document.getElementById('close-create-room')?.addEventListener('click', () => {
        document.getElementById('create-room-modal').style.display = 'none';
    });

    document.getElementById('close-recharge')?.addEventListener('click', () => {
        document.getElementById('recharge-modal').style.display = 'none';
    });

    document.getElementById('create-room-btn')?.addEventListener('click', () => {
        document.getElementById('create-room-modal').style.display = 'flex';
    });

    document.getElementById('room-type')?.addEventListener('change', (e) => {
        const passwordGroup = document.getElementById('room-password-group');
        if (passwordGroup) {
            passwordGroup.style.display = e.target.value === 'private' ? 'block' : 'none';
        }
    });

    document.getElementById('create-room-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        window.gameApp?.createRoom(
            document.getElementById('room-name').value,
            document.getElementById('room-type').value,
            document.getElementById('room-password').value,
            parseInt(document.getElementById('room-max-players').value),
            parseInt(document.getElementById('room-bet').value)
        );
    });

    // 标签页切换
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
        });
    });
});

// 导出
if (typeof module !== 'undefined' && module.exports) {
    module.exports = MajiangApp;
}
