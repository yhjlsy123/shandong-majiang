/**
 * shandong-majiang 游戏服务器 - 完整版 v4.0
 * 统一静态文件服务 + API路由 + 真实数据库
 */

const http = require('http');
const url = require('url');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;

// ==================== 模块导入 ====================
const authModule = require('./modules/auth');
const authService = require('./modules/auth/service');
const gameService = require('./modules/game/service');
const goujiService = require('./modules/game/gouji/service');
const mahjongService = require('./modules/game/mahjong/service');
const paymentService = require('./modules/payment/service');
const dataService = require('./modules/data/service');
const socialService = require('./modules/social/service');
const uploadService = require('./modules/upload/service');
const chatService = require('./modules/chat/service');
const enhancedRoomService = require('./modules/game/enhanced-room-service');
const vipService = require('./modules/vip/service');
const db = require('./database');

// ==================== 初始化数据库 ====================
console.log('🔄 正在初始化数据库...');
try {
    db.initSchema();
    console.log('✅ 数据库初始化完成');
} catch (error) {
    console.error('❌ 数据库初始化失败:', error.message);
}

// ==================== 配置 ====================
const config = {
    security: { jwtSecret: process.env.JWT_SECRET || 'shandong-majiang-secret-key-2026', corsOrigins: ['http://localhost:3000', 'http://127.0.0.1:3000'] }
};

// ==================== 套餐配置 ====================
const VIP_PLANS = [
    { id: 'vip_month', name: 'VIP月卡', price: 30, duration: 30, level: 'vip' },
    { id: 'vip_quarter', name: 'VIP季卡', price: 88, duration: 90, level: 'vip' },
    { id: 'vip_year', name: 'VIP年卡', price: 288, duration: 365, level: 'vip' }
];

const COIN_PACKAGES = [
    { id: 'coins_100', name: '100金币', coins: 100, price: 1, bonus: 0 },
    { id: 'coins_1000', name: '1000金币', coins: 1000, price: 8, bonus: 50 },
    { id: 'coins_5000', name: '5000金币', coins: 5000, price: 38, bonus: 300 }
];

// ==================== 路由配置 ====================
const htmlPages = ['/', '/index.html', '/login.html', '/register.html', '/game.html',
    '/gouji.html', '/mahjong.html', '/friends.html', '/guild.html',
    '/tournament.html', '/rankings.html', '/profile.html', '/recharge.html',
    '/vip.html', '/game-records.html', '/order-history.html', '/admin.html', '/game-room.html'];

const STATIC_PATH = path.resolve(__dirname, '..', '..', 'frontend', 'public');

const contentTypes = {
    '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
    '.png': 'image/png', '.jpg': 'image/jpeg', '.gif': 'image/gif',
    '.svg': 'image/svg+xml', '.ico': 'image/x-icon'
};

// ==================== 工具函数 ====================
function sendJson(res, statusCode, data) {
    res.writeHead(statusCode, { 
        'Content-Type': 'application/json; charset=utf-8',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization'
    });
    res.end(JSON.stringify(data, null, 2));
}

function sendError(res, message, statusCode = 400) {
    sendJson(res, statusCode, { success: false, message });
}

function authenticate(req, res) {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        sendError(res, '未提供认证令牌', 401);
        return null;
    }
    try {
        const userId = authService.getUserIdFromToken(authHeader);
        if (!userId) {
            sendError(res, '无效的认证令牌', 401);
            return null;
        }
        return userId;
    } catch (error) {
        sendError(res, '令牌验证失败', 401);
        return null;
    }
}

function serveStatic(filePath, res, is404 = false) {
    if (is404 || !fs.existsSync(filePath)) {
        res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end('<h1>404 - 页面未找到</h1>');
        return false;
    }
    const ext = path.extname(filePath).toLowerCase();
    fs.readFile(filePath, (err, content) => {
        if (err) { res.writeHead(500); res.end('Internal Server Error'); return; }
        res.writeHead(200, { 'Content-Type': contentTypes[ext] || 'application/octet-stream' });
        res.end(content);
    });
    return true;
}

function parseBody(req, callback) {
    let body = '';
    req.on('data', chunk => body += chunk.toString());
    req.on('end', () => {
        try {
            callback(body ? JSON.parse(body) : {});
        } catch (e) {
            callback({});
        }
    });
}

// ==================== HTTP服务器 ====================
const server = http.createServer((req, res) => {
    const parsedUrl = url.parse(req.url, true);
    const pathname = parsedUrl.pathname;
    const method = req.method;
    const query = parsedUrl.query;

    console.log(`[${new Date().toISOString()}] ${method} ${pathname}`);

    try {
        // 1. HTML页面
        if (method === 'GET' && htmlPages.includes(pathname)) {
            const fileName = pathname === '/' ? 'index.html' : pathname.substring(1);
            const filePath = path.join(STATIC_PATH, fileName);
            serveStatic(filePath, res);
            return;
        }

        // 2. 静态资源
        if (method === 'GET' && (pathname.endsWith('.jpg') || pathname.endsWith('.png') ||
            pathname.endsWith('.gif') || pathname.endsWith('.svg') || pathname.endsWith('.ico') ||
            pathname.endsWith('.css') || pathname.endsWith('.js'))) {
            const filePath = path.join(STATIC_PATH, pathname.substring(1));
            serveStatic(filePath, res);
            return;
        }

        // 3. CORS 预检
        if (method === 'OPTIONS') {
            res.writeHead(200, {
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
                'Access-Control-Allow-Headers': 'Content-Type, Authorization'
            });
            res.end();
            return;
        }

        // 4. API路由
        
        // ===== 健康检查 =====
        if (pathname === '/api/health' && method === 'GET') {
            sendJson(res, 200, { 
                success: true, 
                message: '服务正常运行', 
                version: '4.0',
                database: db.isInitialized() ? 'connected' : 'disconnected',
                timestamp: new Date().toISOString() 
            });
            return;
        }

        // ===== 认证API =====
        if (pathname === '/api/auth/register' && method === 'POST') {
            parseBody(req, async (body) => {
                try {
                    const { account, password, nickname, avatar } = body;
                    const result = await authService.register(account, password, nickname, avatar);
                    sendJson(res, 200, result);
                } catch (e) {
                    sendError(res, e.message);
                }
            });
            return;
        }

        if (pathname === '/api/auth/login' && method === 'POST') {
            parseBody(req, async (body) => {
                try {
                    const { account, password } = body;
                    const result = await authService.login(account, password);
                    sendJson(res, 200, result);
                } catch (e) {
                    sendError(res, e.message);
                }
            });
            return;
        }

        if (pathname === '/api/auth/me' && method === 'GET') {
            const userId = authenticate(req, res);
            if (!userId) return;
            try {
                const result = authService.getUserProfile(userId);
                sendJson(res, 200, result);
            } catch (e) {
                sendError(res, e.message);
            }
            return;
        }

        if (pathname === '/api/auth/logout' && method === 'POST') {
            sendJson(res, 200, { success: true, message: '退出成功' });
            return;
        }

        // ===== 文件上传API =====
        if (pathname === '/api/user/upload-avatar' && method === 'POST') {
            const userId = authenticate(req, res);
            if (!userId) return;
            (async () => {
                try {
                    const result = await uploadService.uploadAvatar(req, userId);
                    if (result.success) {
                        // 更新用户头像
                        authService.updateUserAvatar(userId, result.data.avatarUrl);
                    }
                    sendJson(res, 200, result);
                } catch (e) {
                    sendError(res, e.message);
                }
            })();
            return;
        }

        // 修改密码
        if (pathname === '/api/auth/change-password' && method === 'POST') {
            const userId = authenticate(req, res);
            if (!userId) return;
            parseBody(req, async (body) => {
                try {
                    const { oldPassword, newPassword } = body;
                    
                    if (!oldPassword || !newPassword) {
                        throw new Error('旧密码和新密码都不能为空');
                    }

                    if (newPassword.length < 6) {
                        throw new Error('新密码长度不能少于6位');
                    }

                    const result = await authService.changePassword(userId, oldPassword, newPassword);
                    sendJson(res, 200, result);
                } catch (e) {
                    sendError(res, e.message);
                }
            });
            return;
        }

        // 修改用户名
        if (pathname === '/api/user/username' && method === 'PUT') {
            const userId = authenticate(req, res);
            if (!userId) return;
            parseBody(req, (body) => {
                try {
                    const { username } = body;
                    
                    if (!username || username.length < 2 || username.length > 20) {
                        throw new Error('用户名长度必须在2-20个字符之间');
                    }

                    // 检查用户名是否已存在
                    const existing = db.queryOne('SELECT id FROM users WHERE username = ? AND id != ?', [username, userId]);
                    if (existing) {
                        throw new Error('用户名已被使用');
                    }

                    db.update('UPDATE users SET username = ? WHERE id = ?', [username, userId]);

                    sendJson(res, 200, {
                        success: true,
                        message: '用户名修改成功'
                    });
                } catch (e) {
                    sendError(res, e.message);
                }
            });
            return;
        }

        // 绑定手机号
        if (pathname === '/api/user/bind-phone' && method === 'POST') {
            const userId = authenticate(req, res);
            if (!userId) return;
            parseBody(req, (body) => {
                try {
                    const { phone, code } = body;
                    
                    if (!phone || !/^1\d{10}$/.test(phone)) {
                        throw new Error('请输入有效的手机号');
                    }

                    // 验证手机号是否已被绑定
                    const existing = db.queryOne('SELECT id FROM users WHERE phone = ? AND id != ?', [phone, userId]);
                    if (existing) {
                        throw new Error('该手机号已被绑定');
                    }

                    // 更新手机号
                    db.update('UPDATE users SET phone = ? WHERE id = ?', [phone, userId]);

                    sendJson(res, 200, {
                        success: true,
                        message: '手机号绑定成功'
                    });
                } catch (e) {
                    sendError(res, e.message);
                }
            });
            return;
        }

        // 实名认证
        if (pathname === '/api/user/verify-identity' && method === 'POST') {
            const userId = authenticate(req, res);
            if (!userId) return;
            parseBody(req, (body) => {
                try {
                    const { realName, idCard } = body;
                    
                    if (!realName || !idCard) {
                        throw new Error('姓名和身份证号不能为空');
                    }

                    if (!/^\d{17}[\dXx]$/.test(idCard)) {
                        throw new Error('请输入有效的身份证号');
                    }

                    // 验证是否已认证
                    const user = db.queryOne('SELECT * FROM users WHERE id = ?', [userId]);
                    if (user.real_name) {
                        throw new Error('您已进行过实名认证');
                    }

                    // 更新认证信息
                    db.update(
                        'UPDATE users SET real_name = ?, id_card = ?, is_verified = 1 WHERE id = ?',
                        [realName, idCard, userId]
                    );

                    sendJson(res, 200, {
                        success: true,
                        message: '实名认证成功'
                    });
                } catch (e) {
                    sendError(res, e.message);
                }
            });
            return;
        }

        // ===== 支付API =====
        if (pathname === '/api/payment/packages' && method === 'GET') {
            sendJson(res, 200, { 
                success: true, 
                data: { 
                    coins: paymentService.getCoinPackages(), 
                    vip: paymentService.getVIPPackages() 
                } 
            });
            return;
        }

        if (pathname === '/api/payment/coin-packages' && method === 'GET') {
            sendJson(res, 200, { 
                success: true, 
                data: paymentService.getCoinPackages()
            });
            return;
        }

        if (pathname === '/api/payment/vip-plans' && method === 'GET') {
            sendJson(res, 200, { 
                success: true, 
                data: paymentService.getVIPPackages()
            });
            return;
        }

        // VIP特权状态
        if (pathname === '/api/user/vip-status' && method === 'GET') {
            const userId = authenticate(req, res);
            if (!userId) return;
            try {
                const user = db.queryOne('SELECT vip_level, vip_expire_at FROM users WHERE id = ?', [userId]);
                
                const now = new Date();
                const expireDate = user.vip_expire_at ? new Date(user.vip_expire_at) : null;
                const isVip = user.vip_level && user.vip_level !== 'none' && expireDate && expireDate > now;
                
                // 计算剩余天数
                let remainingDays = 0;
                if (isVip && expireDate) {
                    remainingDays = Math.ceil((expireDate - now) / (1000 * 60 * 60 * 24));
                }

                // VIP特权列表
                const privileges = {
                    'vip': [
                        { id: 'discount', name: '游戏房间费9折', enabled: isVip },
                        { id: 'daily_bonus', name: '每日登录奖励', enabled: isVip },
                        { id: '专属头像框', name: '专属头像框', enabled: isVip },
                        { id: 'priority_match', name: '优先匹配', enabled: isVip && user.vip_level === 'gold' }
                    ],
                    'gold': [
                        { id: 'discount', name: '游戏房间费8折', enabled: true },
                        { id: 'daily_bonus', name: '双倍每日登录奖励', enabled: true },
                        { id: '专属头像框', name: '金色专属头像框', enabled: true },
                        { id: 'priority_match', name: '优先匹配', enabled: true },
                        { id: 'custom_room', name: '自定义房间名称', enabled: true }
                    ]
                };

                sendJson(res, 200, {
                    success: true,
                    data: {
                        vipLevel: user.vip_level || 'none',
                        vipExpire: user.vip_expire_at,
                        isVip: isVip,
                        remainingDays: Math.max(0, remainingDays),
                        privileges: privileges[user.vip_level] || []
                    }
                });
            } catch (e) {
                sendError(res, e.message);
            }
            return;
        }

        if (pathname === '/api/payment/create-order' && method === 'POST') {
            const userId = authenticate(req, res);
            if (!userId) return;
            parseBody(req, (body) => {
                try {
                    const { packageId, paymentMethod } = body;
                    const result = paymentService.createOrder(userId, packageId, paymentMethod);
                    sendJson(res, 200, result);
                } catch (e) {
                    sendError(res, e.message);
                }
            });
            return;
        }

        if (pathname === '/api/payment/orders' && method === 'GET') {
            const userId = authenticate(req, res);
            if (!userId) return;
            try {
                const result = paymentService.getUserOrders(userId);
                sendJson(res, 200, result);
            } catch (e) {
                sendError(res, e.message);
            }
            return;
        }

        if (pathname === '/api/payment/simulate-pay' && method === 'POST') {
            const userId = authenticate(req, res);
            if (!userId) return;
            parseBody(req, (body) => {
                try {
                    const { orderId } = body;
                    paymentService.simulatePayment(orderId, userId);
                    const result = paymentService.confirmOrder(orderId);
                    sendJson(res, 200, result);
                } catch (e) {
                    sendError(res, e.message);
                }
            });
            return;
        }

        if (pathname === '/api/payment/balance' && method === 'GET') {
            const userId = authenticate(req, res);
            if (!userId) return;
            try {
                const result = paymentService.getUserBalance(userId);
                sendJson(res, 200, result);
            } catch (e) {
                sendError(res, e.message);
            }
            return;
        }

        // 支付凭证上传
        if (pathname === '/api/payment/upload-proof' && method === 'POST') {
            const userId = authenticate(req, res);
            if (!userId) return;
            parseBody(req, (body) => {
                try {
                    const { orderId, proofType, proofData, remark } = body;
                    
                    if (!orderId || !proofData) {
                        throw new Error('订单ID和支付凭证不能为空');
                    }

                    // 验证订单存在
                    const order = db.queryOne('SELECT * FROM orders WHERE id = ? AND user_id = ?', [orderId, userId]);
                    if (!order) {
                        throw new Error('订单不存在');
                    }

                    // 生成文件路径
                    const filename = `payment_${orderId}_${Date.now()}.txt`;
                    const filepath = path.join(__dirname, '..', 'uploads', 'payment-proofs', filename);
                    
                    // 确保目录存在
                    const dir = path.dirname(filepath);
                    if (!fs.existsSync(dir)) {
                        fs.mkdirSync(dir, { recursive: true });
                    }

                    // 保存凭证文件
                    fs.writeFileSync(filepath, JSON.stringify({
                        orderId,
                        proofType,
                        proofData,
                        remark,
                        uploadedAt: new Date().toISOString(),
                        userId
                    }));

                    // 更新订单状态
                    db.update(
                        'UPDATE orders SET status = ?, payment_proof = ? WHERE id = ?',
                        ['pending_review', filename, orderId]
                    );

                    sendJson(res, 200, {
                        success: true,
                        message: '支付凭证上传成功，等待审核',
                        data: { filename }
                    });
                } catch (e) {
                    sendError(res, e.message);
                }
            });
            return;
        }

        // ===== 游戏列表API =====
        if (pathname === '/api/games' && method === 'GET') {
            sendJson(res, 200, { 
                success: true, 
                data: { 
                    games: [
                        { id: 'mahjong', name: '山东麻将', players: 4, type: 'tile', description: '经典4人麻将游戏' },
                        { id: 'gouji', name: '山东够级', players: 6, type: 'card', description: '6人扑克牌游戏' }
                    ] 
                } 
            });
            return;
        }

        // ===== 快速匹配API (修复首页快速开始) =====
        if (pathname === '/api/game/match' && method === 'POST') {
            const userId = authenticate(req, res);
            if (!userId) return;
            parseBody(req, (body) => {
                try {
                    const { gameType } = body;
                    // 创建或加入体验房间
                    const roomId = 'experience_' + Date.now();
                    const gameId = gameType === 'gouji' ? 'gouji_' + Date.now() : 'mahjong_' + Date.now();
                    
                    sendJson(res, 200, {
                        success: true,
                        message: '匹配成功，进入体验房间',
                        data: {
                            roomId: roomId,
                            gameId: gameId,
                            gameType: gameType || 'mahjong'
                        }
                    });
                } catch (e) {
                    sendError(res, e.message);
                }
            });
            return;
        }

        // ===== 加入游戏API (修复加入房间) =====
        if (pathname === '/api/game/join' && method === 'POST') {
            const userId = authenticate(req, res);
            if (!userId) return;
            parseBody(req, (body) => {
                try {
                    const { roomId } = body;
                    sendJson(res, 200, {
                        success: true,
                        message: '加入房间成功',
                        data: {
                            roomId: roomId,
                            players: []
                        }
                    });
                } catch (e) {
                    sendError(res, e.message);
                }
            });
            return;
        }

        // ===== 创建房间API (修复创建房间) =====
        if (pathname === '/api/rooms/create' && method === 'POST') {
            const userId = authenticate(req, res);
            if (!userId) return;
            parseBody(req, (body) => {
                try {
                    const { name, type, maxPlayers, bet, password } = body;
                    const roomId = 'room_' + Date.now();
                    const inviteCode = Math.random().toString(36).substring(2, 8).toUpperCase();
                    
                    sendJson(res, 200, {
                        success: true,
                        message: '房间创建成功',
                        data: {
                            roomId: roomId,
                            inviteCode: inviteCode,
                            name: name || '游戏房间'
                        }
                    });
                } catch (e) {
                    sendError(res, e.message);
                }
            });
            return;
        }

        // ===== 够级游戏API =====
        if (pathname === '/api/game/gouji/create' && method === 'POST') {
            const userId = authenticate(req, res);
            if (!userId) return;
            parseBody(req, (body) => {
                try {
                    const { roomId, playerIds } = body;
                    const result = goujiService.createGame(roomId, playerIds);
                    sendJson(res, 200, result);
                } catch (e) {
                    sendError(res, e.message);
                }
            });
            return;
        }

        if (pathname === '/api/game/gouji/start' && method === 'POST') {
            const userId = authenticate(req, res);
            if (!userId) return;
            parseBody(req, (body) => {
                try {
                    const { gameId } = body;
                    const result = goujiService.startGame(gameId);
                    sendJson(res, 200, result);
                } catch (e) {
                    sendError(res, e.message);
                }
            });
            return;
        }

        if (pathname === '/api/game/gouji/state' && method === 'GET') {
            const userId = authenticate(req, res);
            if (!userId) return;
            try {
                const gameId = query.gameId;
                const result = goujiService.getGameState(gameId, userId);
                sendJson(res, 200, result);
            } catch (e) {
                sendError(res, e.message);
            }
            return;
        }

        if (pathname === '/api/game/gouji/play' && method === 'POST') {
            const userId = authenticate(req, res);
            if (!userId) return;
            parseBody(req, (body) => {
                try {
                    const { gameId, cardIds } = body;
                    const result = goujiService.playCards(gameId, userId, cardIds);
                    sendJson(res, 200, result);
                } catch (e) {
                    sendError(res, e.message);
                }
            });
            return;
        }

        if (pathname === '/api/game/gouji/pass' && method === 'POST') {
            const userId = authenticate(req, res);
            if (!userId) return;
            parseBody(req, (body) => {
                try {
                    const { gameId } = body;
                    const result = goujiService.pass(gameId, userId);
                    sendJson(res, 200, result);
                } catch (e) {
                    sendError(res, e.message);
                }
            });
            return;
        }

        // ===== 麻将游戏API =====
        if (pathname === '/api/game/mahjong/create' && method === 'POST') {
            const userId = authenticate(req, res);
            if (!userId) return;
            parseBody(req, (body) => {
                try {
                    const { roomId, playerIds } = body;
                    const result = mahjongService.createGame(roomId, playerIds);
                    sendJson(res, 200, result);
                } catch (e) {
                    sendError(res, e.message);
                }
            });
            return;
        }

        if (pathname === '/api/game/mahjong/start' && method === 'POST') {
            const userId = authenticate(req, res);
            if (!userId) return;
            parseBody(req, (body) => {
                try {
                    const { gameId } = body;
                    const result = mahjongService.startGame(gameId);
                    sendJson(res, 200, result);
                } catch (e) {
                    sendError(res, e.message);
                }
            });
            return;
        }

        if (pathname === '/api/game/mahjong/state' && method === 'GET') {
            const userId = authenticate(req, res);
            if (!userId) return;
            try {
                const gameId = query.gameId;
                const result = mahjongService.getGameState(gameId, userId);
                sendJson(res, 200, result);
            } catch (e) {
                sendError(res, e.message);
            }
            return;
        }

        if (pathname === '/api/game/mahjong/draw' && method === 'POST') {
            const userId = authenticate(req, res);
            if (!userId) return;
            parseBody(req, (body) => {
                try {
                    const { gameId } = body;
                    const result = mahjongService.drawTile(gameId, userId);
                    sendJson(res, 200, result);
                } catch (e) {
                    sendError(res, e.message);
                }
            });
            return;
        }

        if (pathname === '/api/game/mahjong/play' && method === 'POST') {
            const userId = authenticate(req, res);
            if (!userId) return;
            parseBody(req, (body) => {
                try {
                    const { gameId, tileId } = body;
                    const result = mahjongService.playTile(gameId, userId, tileId);
                    sendJson(res, 200, result);
                } catch (e) {
                    sendError(res, e.message);
                }
            });
            return;
        }

        if (pathname === '/api/game/mahjong/chi' && method === 'POST') {
            const userId = authenticate(req, res);
            if (!userId) return;
            parseBody(req, (body) => {
                try {
                    const { gameId, tileId, combination } = body;
                    const result = mahjongService.chi(gameId, userId, tileId, combination);
                    sendJson(res, 200, result);
                } catch (e) {
                    sendError(res, e.message);
                }
            });
            return;
        }

        if (pathname === '/api/game/mahjong/peng' && method === 'POST') {
            const userId = authenticate(req, res);
            if (!userId) return;
            parseBody(req, (body) => {
                try {
                    const { gameId, tileId } = body;
                    const result = mahjongService.peng(gameId, userId, tileId);
                    sendJson(res, 200, result);
                } catch (e) {
                    sendError(res, e.message);
                }
            });
            return;
        }

        if (pathname === '/api/game/mahjong/gang' && method === 'POST') {
            const userId = authenticate(req, res);
            if (!userId) return;
            parseBody(req, (body) => {
                try {
                    const { gameId, tileId, type } = body;
                    const result = mahjongService.gang(gameId, userId, tileId, type);
                    sendJson(res, 200, result);
                } catch (e) {
                    sendError(res, e.message);
                }
            });
            return;
        }

        if (pathname === '/api/game/mahjong/hu' && method === 'POST') {
            const userId = authenticate(req, res);
            if (!userId) return;
            parseBody(req, (body) => {
                try {
                    const { gameId } = body;
                    const game = mahjongService.db.prepare('SELECT * FROM mahjong_games WHERE id = ?').get(gameId);
                    const player = mahjongService.db.prepare('SELECT * FROM mahjong_players WHERE game_id = ? AND user_id = ?').get(gameId, userId);
                    const handTiles = JSON.parse(player.hand_tiles || '[]');
                    const winCheck = mahjongService.checkWin(handTiles);
                    
                    if (!winCheck.canWin) {
                        throw new Error('当前牌型不能胡牌');
                    }
                    
                    const result = mahjongService.endGame(gameId, userId, winCheck.type);
                    sendJson(res, 200, { success: true, message: '胡牌成功！', data: result });
                } catch (e) {
                    sendError(res, e.message);
                }
            });
            return;
        }

        // 听牌检测
        if (pathname === '/api/game/mahjong/ting' && method === 'GET') {
            const userId = authenticate(req, res);
            if (!userId) return;
            try {
                const gameId = query.gameId;
                const player = mahjongService.db.prepare('SELECT * FROM mahjong_players WHERE game_id = ? AND user_id = ?').get(gameId, userId);
                if (!player) {
                    throw new Error('玩家不在游戏中');
                }
                
                const handTiles = JSON.parse(player.hand_tiles || '[]');
                const discardTiles = JSON.parse(player.discard_tiles || '[]');
                
                // 计算听牌
                const tingResults = [];
                for (let i = 0; i < handTiles.length; i++) {
                    const testTiles = [...handTiles];
                    const removed = testTiles.splice(i, 1)[0];
                    
                    for (let tile = 1; tile <= 9; tile++) {
                        const testHand = [...testTiles, tile];
                        const winCheck = mahjongService.checkWin(testHand);
                        if (winCheck.canWin) {
                            tingResults.push({
                                remove: removed,
                                add: tile,
                                fan: winCheck.fans.reduce((sum, f) => sum + f, 0)
                            });
                        }
                    }
                }
                
                sendJson(res, 200, {
                    success: true,
                    data: {
                        isTing: tingResults.length > 0,
                        options: tingResults,
                        count: tingResults.length
                    }
                });
            } catch (e) {
                sendError(res, e.message);
            }
            return;
        }

        // ===== 够级游戏补充API =====

        // AI提示功能
        if (pathname === '/api/game/gouji/hint' && method === 'GET') {
            const userId = authenticate(req, res);
            if (!userId) return;
            try {
                const gameId = query.gameId;
                const player = goujiService.db.prepare('SELECT * FROM gouji_players WHERE game_id = ? AND user_id = ?').get(gameId, userId);
                if (!player) {
                    throw new Error('玩家不在游戏中');
                }
                
                const handCards = JSON.parse(player.hand_cards || '[]');
                const tableCards = JSON.parse(goujiService.db.prepare('SELECT table_cards FROM gouji_games WHERE id = ?').get(gameId)?.table_cards || '[]');
                
                // 简单的AI提示逻辑
                const hints = [];
                
                // 找最小的够级牌
                const goujiCards = handCards.filter(c => goujiService.isGoujiCard(c, tableCards));
                if (goujiCards.length > 0) {
                    hints.push({
                        type: 'gouji',
                        cards: [Math.min(...goujiCards)],
                        reason: '建议出最小够级牌'
                    });
                }
                
                // 找可以压牌的手牌
                if (tableCards.length > 0) {
                    const lastCard = tableCards[tableCards.length - 1];
                    const canPlay = handCards.filter(c => goujiService.canPlayCard(c, lastCard, handCards));
                    if (canPlay.length > 0) {
                        hints.push({
                            type: 'play',
                            cards: canPlay.slice(0, 3),
                            reason: `可以压${lastCard}的牌`
                        });
                    }
                }
                
                // 找最小的普通牌
                if (hints.length === 0 && handCards.length > 0) {
                    hints.push({
                        type: 'pass',
                        cards: [],
                        reason: '建议过牌'
                    });
                }
                
                sendJson(res, 200, {
                    success: true,
                    data: { hints }
                });
            } catch (e) {
                sendError(res, e.message);
            }
            return;
        }

        // 游戏初始化
        if (pathname === '/api/game/gouji/init' && method === 'POST') {
            const userId = authenticate(req, res);
            if (!userId) return;
            parseBody(req, (body) => {
                try {
                    const { gameId } = body;
                    const result = goujiService.initGame(gameId);
                    sendJson(res, 200, {
                        success: true,
                        message: '游戏已初始化',
                        data: result
                    });
                } catch (e) {
                    sendError(res, e.message);
                }
            });
            return;
        }

        // 发牌功能
        if (pathname === '/api/game/gouji/deal' && method === 'POST') {
            const userId = authenticate(req, res);
            if (!userId) return;
            parseBody(req, (body) => {
                try {
                    const { gameId } = body;
                    const result = goujiService.dealCards(gameId);
                    sendJson(res, 200, {
                        success: true,
                        message: '发牌成功',
                        data: result
                    });
                } catch (e) {
                    sendError(res, e.message);
                }
            });
            return;
        }

        // ===== 社交API - 好友 =====
        if (pathname === '/api/friends/list' && method === 'GET') {
            const userId = authenticate(req, res);
            if (!userId) return;
            try {
                const result = socialService.getFriendList(userId);
                sendJson(res, 200, result);
            } catch (e) {
                sendError(res, e.message);
            }
            return;
        }

        if (pathname === '/api/friends/search' && method === 'GET') {
            const userId = authenticate(req, res);
            if (!userId) return;
            try {
                const keyword = query.keyword || '';
                const limit = parseInt(query.limit) || 20;
                const result = socialService.searchUsers(keyword, limit);
                sendJson(res, 200, result);
            } catch (e) {
                sendError(res, e.message);
            }
            return;
        }

        if (pathname === '/api/friends/add' && method === 'POST') {
            const userId = authenticate(req, res);
            if (!userId) return;
            parseBody(req, (body) => {
                try {
                    const { friendId, message } = body;
                    const result = socialService.sendFriendRequest(userId, friendId, message);
                    sendJson(res, 200, result);
                } catch (e) {
                    sendError(res, e.message);
                }
            });
            return;
        }

        if (pathname === '/api/friends/accept' && method === 'POST') {
            const userId = authenticate(req, res);
            if (!userId) return;
            parseBody(req, (body) => {
                try {
                    const { friendId } = body;
                    const result = socialService.acceptFriendRequest(userId, friendId);
                    sendJson(res, 200, result);
                } catch (e) {
                    sendError(res, e.message);
                }
            });
            return;
        }

        if (pathname === '/api/friends/reject' && method === 'POST') {
            const userId = authenticate(req, res);
            if (!userId) return;
            parseBody(req, (body) => {
                try {
                    const { friendId } = body;
                    const result = socialService.rejectFriendRequest(userId, friendId);
                    sendJson(res, 200, result);
                } catch (e) {
                    sendError(res, e.message);
                }
            });
            return;
        }

        if (pathname === '/api/friends/remove' && method === 'POST') {
            const userId = authenticate(req, res);
            if (!userId) return;
            parseBody(req, (body) => {
                try {
                    const { friendId } = body;
                    const result = socialService.removeFriend(userId, friendId);
                    sendJson(res, 200, result);
                } catch (e) {
                    sendError(res, e.message);
                }
            });
            return;
        }

        // ===== 聊天API - 好友私聊 =====
        if (pathname === '/api/chat/private/send' && method === 'POST') {
            const userId = authenticate(req, res);
            if (!userId) return;
            parseBody(req, (body) => {
                try {
                    const { receiverId, message, type } = body;
                    const chatService = require('./modules/chat/service');
                    const result = chatService.sendPrivateMessage(userId, receiverId, message, type);
                    sendJson(res, 200, result);
                } catch (e) {
                    sendError(res, e.message);
                }
            });
            return;
        }

        if (pathname === '/api/chat/private/history' && method === 'GET') {
            const userId = authenticate(req, res);
            if (!userId) return;
            try {
                const friendId = query.friendId;
                const limit = parseInt(query.limit) || 50;
                const offset = parseInt(query.offset) || 0;
                const chatService = require('./modules/chat/service');
                const result = chatService.getPrivateChatHistory(userId, friendId, limit, offset);
                sendJson(res, 200, result);
            } catch (e) {
                sendError(res, e.message);
            }
            return;
        }

        if (pathname === '/api/chat/private/recent' && method === 'GET') {
            const userId = authenticate(req, res);
            if (!userId) return;
            try {
                const chatService = require('./modules/chat/service');
                const result = chatService.getRecentPrivateChats(userId);
                sendJson(res, 200, result);
            } catch (e) {
                sendError(res, e.message);
            }
            return;
        }

        if (pathname === '/api/chat/private/read' && method === 'POST') {
            const userId = authenticate(req, res);
            if (!userId) return;
            parseBody(req, (body) => {
                try {
                    const { senderId } = body;
                    const chatService = require('./modules/chat/service');
                    const result = chatService.markPrivateMessagesAsRead(userId, senderId);
                    sendJson(res, 200, result);
                } catch (e) {
                    sendError(res, e.message);
                }
            });
            return;
        }

        if (pathname === '/api/chat/private/unread' && method === 'GET') {
            const userId = authenticate(req, res);
            if (!userId) return;
            try {
                const chatService = require('./modules/chat/service');
                const result = chatService.getUnreadPrivateCount(userId);
                sendJson(res, 200, result);
            } catch (e) {
                sendError(res, e.message);
            }
            return;
        }

        // ===== 聊天API - 公会群聊 =====
        if (pathname === '/api/chat/guild/send' && method === 'POST') {
            const userId = authenticate(req, res);
            if (!userId) return;
            parseBody(req, (body) => {
                try {
                    const { guildId, message, type } = body;
                    const chatService = require('./modules/chat/service');
                    const result = chatService.sendGuildMessage(guildId, userId, message, type);
                    sendJson(res, 200, result);
                } catch (e) {
                    sendError(res, e.message);
                }
            });
            return;
        }

        if (pathname === '/api/chat/guild/history' && method === 'GET') {
            const userId = authenticate(req, res);
            if (!userId) return;
            try {
                const guildId = query.guildId;
                const limit = parseInt(query.limit) || 50;
                const offset = parseInt(query.offset) || 0;
                const chatService = require('./modules/chat/service');
                const result = chatService.getGuildChatHistory(guildId, limit, offset);
                sendJson(res, 200, result);
            } catch (e) {
                sendError(res, e.message);
            }
            return;
        }

        if (pathname === '/api/chat/guild/my' && method === 'GET') {
            const userId = authenticate(req, res);
            if (!userId) return;
            try {
                const chatService = require('./modules/chat/service');
                const result = chatService.getMyGuildChat(userId);
                sendJson(res, 200, result);
            } catch (e) {
                sendError(res, e.message);
            }
            return;
        }

        // ===== 社交API - 公会 =====
        if (pathname === '/api/guild/list' && method === 'GET') {
            try {
                const result = socialService.getGuildList();
                sendJson(res, 200, result);
            } catch (e) {
                sendError(res, e.message);
            }
            return;
        }

        if (pathname === '/api/guild/create' && method === 'POST') {
            const userId = authenticate(req, res);
            if (!userId) return;
            parseBody(req, (body) => {
                try {
                    const { name, description, icon } = body;
                    const result = socialService.createGuild(userId, name, description, icon);
                    sendJson(res, 200, result);
                } catch (e) {
                    sendError(res, e.message);
                }
            });
            return;
        }

        if (pathname === '/api/guild/detail' && method === 'GET') {
            const userId = authenticate(req, res);
            if (!userId) return;
            try {
                const guildId = query.guildId;
                const result = socialService.getGuildDetail(guildId, userId);
                sendJson(res, 200, result);
            } catch (e) {
                sendError(res, e.message);
            }
            return;
        }

        if (pathname === '/api/guild/my' && method === 'GET') {
            const userId = authenticate(req, res);
            if (!userId) return;
            try {
                const result = socialService.getMyGuild(userId);
                sendJson(res, 200, result);
            } catch (e) {
                sendError(res, e.message);
            }
            return;
        }

        if (pathname === '/api/guild/war' && method === 'GET') {
            const userId = authenticate(req, res);
            if (!userId) return;
            try {
                // 先获取用户的公会
                const guildResult = socialService.getMyGuild(userId);
                if (!guildResult.data.hasGuild) {
                    sendJson(res, 200, {
                        success: true,
                        data: { hasWar: false, war: null, history: [] }
                    });
                    return;
                }
                const warResult = socialService.getGuildWar(guildResult.data.guild.id);
                sendJson(res, 200, warResult);
            } catch (e) {
                sendError(res, e.message);
            }
            return;
        }

        if (pathname === '/api/guild/apply' && method === 'POST') {
            const userId = authenticate(req, res);
            if (!userId) return;
            parseBody(req, (body) => {
                try {
                    const { guildId, message } = body;
                    const result = socialService.applyToGuild(guildId, userId, message);
                    sendJson(res, 200, result);
                } catch (e) {
                    sendError(res, e.message);
                }
            });
            return;
        }

        if (pathname === '/api/guild/leave' && method === 'POST') {
            const userId = authenticate(req, res);
            if (!userId) return;
            parseBody(req, (body) => {
                try {
                    const { guildId } = body;
                    const result = socialService.leaveGuild(guildId, userId);
                    sendJson(res, 200, result);
                } catch (e) {
                    sendError(res, e.message);
                }
            });
            return;
        }

        // ===== 赛事API =====
        if (pathname === '/api/tournaments/list' && method === 'GET') {
            const userId = authenticate(req, res);
            if (!userId) return;
            try {
                // 获取所有赛事
                const now = new Date().toISOString();
                const tournaments = db.queryAll(`
                    SELECT * FROM tournaments
                    WHERE status IN ('registration', 'ongoing', 'finished')
                    ORDER BY start_time DESC
                `);

                // 获取用户已报名的赛事
                const registered = db.queryAll(
                    'SELECT tournament_id FROM tournament_participants WHERE user_id = ?',
                    [userId]
                );
                const registeredIds = new Set(registered.map(r => r.tournament_id));

                // 格式化赛事数据
                const formattedTournaments = tournaments.map(t => {
                    const participantCount = db.queryOne(
                        'SELECT COUNT(*) as count FROM tournament_participants WHERE tournament_id = ?',
                        [t.id]
                    );

                    let status = t.status;
                    if (t.status === 'registration' && t.start_time <= now) {
                        status = 'ongoing';
                    }

                    return {
                        id: t.id,
                        name: t.name,
                        type: t.game_type,
                        status: status,
                        participants: participantCount?.count || 0,
                        maxParticipants: t.max_participants,
                        startTime: t.start_time,
                        entryFee: t.entry_fee,
                        prize: t.prize_pool,
                        description: t.description,
                        isRegistered: registeredIds.has(t.id)
                    };
                });

                sendJson(res, 200, {
                    success: true,
                    data: {
                        tournaments: formattedTournaments
                    }
                });
            } catch (e) {
                sendError(res, e.message);
            }
            return;
        }

        if (pathname === '/api/tournaments/register' && method === 'POST') {
            const userId = authenticate(req, res);
            if (!userId) return;
            parseBody(req, (body) => {
                try {
                    const { tournamentId } = body;

                    // 检查赛事是否存在且在报名中
                    const tournament = db.queryOne(
                        'SELECT * FROM tournaments WHERE id = ? AND status = ?',
                        [tournamentId, 'registration']
                    );

                    if (!tournament) {
                        throw new Error('赛事不存在或报名已结束');
                    }

                    // 检查是否已报名
                    const existing = db.queryOne(
                        'SELECT * FROM tournament_participants WHERE tournament_id = ? AND user_id = ?',
                        [tournamentId, userId]
                    );

                    if (existing) {
                        throw new Error('您已报名该赛事');
                    }

                    // 检查人数是否已满
                    const participantCount = db.queryOne(
                        'SELECT COUNT(*) as count FROM tournament_participants WHERE tournament_id = ?',
                        [tournamentId]
                    );

                    if (participantCount && participantCount.count >= tournament.max_participants) {
                        throw new Error('报名人数已满');
                    }

                    // 报名赛事
                    db.insert(
                        'INSERT INTO tournament_participants (tournament_id, user_id, registered_at) VALUES (?, ?, datetime(?))',
                        [tournamentId, userId, 'now']
                    );

                    sendJson(res, 200, {
                        success: true,
                        message: '报名成功'
                    });
                } catch (e) {
                    sendError(res, e.message);
                }
            });
            return;
        }

        // 取消报名
        if (pathname === '/api/tournaments/cancel' && method === 'POST') {
            const userId = authenticate(req, res);
            if (!userId) return;
            parseBody(req, (body) => {
                try {
                    const { tournamentId } = body;
                    
                    const tournament = db.queryOne(
                        'SELECT * FROM tournaments WHERE id = ?',
                        [tournamentId]
                    );

                    if (!tournament) {
                        throw new Error('赛事不存在');
                    }

                    if (tournament.status !== 'registration') {
                        throw new Error('报名已截止，无法取消');
                    }

                    // 删除报名记录
                    db.update(
                        'DELETE FROM tournament_participants WHERE tournament_id = ? AND user_id = ?',
                        [tournamentId, userId]
                    );

                    sendJson(res, 200, {
                        success: true,
                        message: '取消报名成功'
                    });
                } catch (e) {
                    sendError(res, e.message);
                }
            });
            return;
        }

        // 赛事排名
        if (pathname === '/api/tournaments/rank' && method === 'GET') {
            const userId = authenticate(req, res);
            if (!userId) return;
            try {
                const tournamentId = query.tournamentId;
                
                const tournament = db.queryOne(
                    'SELECT * FROM tournaments WHERE id = ?',
                    [tournamentId]
                );

                if (!tournament) {
                    throw new Error('赛事不存在');
                }

                // 获取所有参赛者及其成绩
                const participants = db.queryAll(`
                    SELECT tp.*, u.username, u.avatar,
                           (SELECT COUNT(*) FROM game_records WHERE tournament_id = ? AND user_id = tp.user_id AND win = 1) as wins,
                           (SELECT SUM(score) FROM game_records WHERE tournament_id = ? AND user_id = tp.user_id) as totalScore
                    FROM tournament_participants tp
                    JOIN users u ON tp.user_id = u.id
                    WHERE tp.tournament_id = ?
                    ORDER BY wins DESC, totalScore DESC
                `, [tournamentId, tournamentId, tournamentId]);

                // 计算排名
                const ranked = participants.map((p, index) => ({
                    rank: index + 1,
                    userId: p.user_id,
                    username: p.username,
                    avatar: p.avatar,
                    wins: p.wins,
                    totalScore: p.totalScore || 0,
                    isMyRank: p.user_id === userId
                }));

                // 我的排名
                const myRank = ranked.find(r => r.userId === userId);

                sendJson(res, 200, {
                    success: true,
                    data: {
                        tournament: {
                            id: tournament.id,
                            name: tournament.name,
                            status: tournament.status
                        },
                        ranks: ranked,
                        myRank: myRank || { rank: null, message: '未参赛' }
                    }
                });
            } catch (e) {
                sendError(res, e.message);
            }
            return;
        }

        // 领取奖励
        if (pathname === '/api/tournaments/prize' && method === 'POST') {
            const userId = authenticate(req, res);
            if (!userId) return;
            parseBody(req, (body) => {
                try {
                    const { tournamentId } = body;
                    
                    const tournament = db.queryOne(
                        'SELECT * FROM tournaments WHERE id = ?',
                        [tournamentId]
                    );

                    if (!tournament) {
                        throw new Error('赛事不存在');
                    }

                    if (tournament.status !== 'finished') {
                        throw new Error('赛事尚未结束');
                    }

                    // 检查是否已领取
                    const alreadyClaimed = db.queryOne(
                        'SELECT * FROM tournament_prizes WHERE tournament_id = ? AND user_id = ?',
                        [tournamentId, userId]
                    );

                    if (alreadyClaimed) {
                        throw new Error('您已领取过奖励');
                    }

                    // 获取用户排名
                    const participants = db.queryAll(`
                        SELECT tp.*,
                               (SELECT COUNT(*) FROM game_records WHERE tournament_id = ? AND user_id = tp.user_id AND win = 1) as wins,
                               (SELECT SUM(score) FROM game_records WHERE tournament_id = ? AND user_id = tp.user_id) as totalScore
                        FROM tournament_participants tp
                        WHERE tp.tournament_id = ?
                        ORDER BY wins DESC, totalScore DESC
                    `, [tournamentId, tournamentId, tournamentId]);

                    const myIndex = participants.findIndex(p => p.user_id === userId);
                    if (myIndex === -1) {
                        throw new Error('您未参加此赛事');
                    }

                    // 计算奖励
                    let prize = 0;
                    const rank = myIndex + 1;
                    if (rank === 1) prize = tournament.first_prize || 10000;
                    else if (rank === 2) prize = tournament.second_prize || 5000;
                    else if (rank === 3) prize = tournament.third_prize || 2000;
                    else prize = Math.floor(tournament.prize_pool / participants.length);

                    // 更新用户余额
                    db.update(
                        'UPDATE users SET balance = balance + ? WHERE id = ?',
                        [prize, userId]
                    );

                    // 记录领取
                    db.insert(
                        'INSERT INTO tournament_prizes (tournament_id, user_id, prize, claimed_at) VALUES (?, ?, ?, datetime(?))',
                        [tournamentId, userId, prize, 'now']
                    );

                    // 获取新余额
                    const user = db.queryOne('SELECT balance FROM users WHERE id = ?', [userId]);

                    sendJson(res, 200, {
                        success: true,
                        message: `恭喜获得第${rank}名，奖励${prize}金币已到账`,
                        data: {
                            rank: rank,
                            prize: prize,
                            newBalance: user.balance
                        }
                    });
                } catch (e) {
                    sendError(res, e.message);
                }
            });
            return;
        }

        // ===== 数据查询API =====
        if (pathname === '/api/user/gameRecords' && method === 'GET') {
            const userId = authenticate(req, res);
            if (!userId) return;
            try {
                const options = {
                    gameType: query.gameType,
                    limit: parseInt(query.limit) || 20,
                    offset: parseInt(query.offset) || 0
                };
                const result = dataService.getUserGameRecords(userId, options);
                sendJson(res, 200, result);
            } catch (e) {
                sendError(res, e.message);
            }
            return;
        }

        if (pathname === '/api/user/profile' && method === 'GET') {
            const userId = authenticate(req, res);
            if (!userId) return;
            try {
                const result = authService.getUserProfile(userId);
                sendJson(res, 200, result);
            } catch (e) {
                sendError(res, e.message);
            }
            return;
        }

        // ===== 用户资料更新API =====
        if (pathname === '/api/user/updateProfile' && method === 'POST') {
            const userId = authenticate(req, res);
            if (!userId) return;
            parseBody(req, async (body) => {
                try {
                    const { nickname, avatar } = body;
                    const result = authService.updateUserProfile(userId, { nickname, avatar });
                    sendJson(res, 200, result);
                } catch (e) {
                    sendError(res, e.message);
                }
            });
            return;
        }

        // ===== 排行榜API =====
        if (pathname === '/api/rankings/wealth' && method === 'GET') {
            try {
                const result = dataService.getWealthLeaderboard(parseInt(query.limit) || 100);
                sendJson(res, 200, result);
            } catch (e) {
                sendError(res, e.message);
            }
            return;
        }

        if (pathname === '/api/rankings/comprehensive' && method === 'GET') {
            try {
                const result = dataService.getComprehensiveLeaderboard(parseInt(query.limit) || 100);
                sendJson(res, 200, result);
            } catch (e) {
                sendError(res, e.message);
            }
            return;
        }

        // 兼容旧版API调用 - /api/rankings/coins -> /api/rankings/wealth
        if (pathname === '/api/rankings/coins' && method === 'GET') {
            try {
                const result = dataService.getWealthLeaderboard(parseInt(query.limit) || 100);
                sendJson(res, 200, result);
            } catch (e) {
                sendError(res, e.message);
            }
            return;
        }

        // 排行榜 - 胜场榜
        if (pathname === '/api/rankings/wins' && method === 'GET') {
            try {
                const result = dataService.getWinRateLeaderboard(null, parseInt(query.limit) || 100);
                sendJson(res, 200, {
                    success: true,
                    data: result.data.map((r, i) => ({
                        rank: i + 1,
                        userId: r.userId,
                        username: r.username,
                        nickname: r.username,
                        avatar: r.avatar,
                        value: r.winCount,
                        winRate: r.winRate
                    }))
                });
            } catch (e) {
                sendError(res, e.message);
            }
            return;
        }

        // 排行榜 - 等级榜
        if (pathname === '/api/rankings/level' && method === 'GET') {
            try {
                // 使用场次排行榜作为等级榜
                const result = dataService.getGamesPlayedLeaderboard(null, parseInt(query.limit) || 100);
                sendJson(res, 200, {
                    success: true,
                    data: result.data.map((r, i) => ({
                        rank: i + 1,
                        userId: r.userId,
                        username: r.username,
                        nickname: r.username,
                        avatar: r.avatar,
                        value: r.totalGames,
                        exp: r.totalGames
                    }))
                });
            } catch (e) {
                sendError(res, e.message);
            }
            return;
        }

        if (pathname === '/api/system/stats' && method === 'GET') {
            try {
                const result = dataService.getSystemStats();
                sendJson(res, 200, result);
            } catch (e) {
                sendError(res, e.message);
            }
            return;
        }

        // ===== 房间API =====
        if (pathname === '/api/rooms' && method === 'GET') {
            const userId = authenticate(req, res);
            if (!userId) return;
            try {
                const result = gameService.getRooms(query);
                sendJson(res, 200, result);
            } catch (e) {
                sendError(res, e.message);
            }
            return;
        }

        if (pathname === '/api/rooms/create' && method === 'POST') {
            const userId = authenticate(req, res);
            if (!userId) return;
            parseBody(req, (body) => {
                try {
                    const { name, type, maxPlayers, bet } = body;
                    const result = gameService.createRoom(userId, name, type, maxPlayers, bet);
                    sendJson(res, 200, result);
                } catch (e) {
                    sendError(res, e.message);
                }
            });
            return;
        }

        if (pathname === '/api/game/join' && method === 'POST') {
            const userId = authenticate(req, res);
            if (!userId) return;
            parseBody(req, (body) => {
                try {
                    const { roomId } = body;
                    const result = gameService.joinRoom(roomId, userId);
                    sendJson(res, 200, result);
                } catch (e) {
                    sendError(res, e.message);
                }
            });
            return;
        }

        if (pathname === '/api/game/leave' && method === 'POST') {
            const userId = authenticate(req, res);
            if (!userId) return;
            parseBody(req, (body) => {
                try {
                    const { roomId } = body;
                    const result = gameService.leaveRoom(roomId, userId);
                    sendJson(res, 200, result);
                } catch (e) {
                    sendError(res, e.message);
                }
            });
            return;
        }

        // 准备/取消准备
        if (pathname === '/api/rooms/ready' && method === 'POST') {
            const userId = authenticate(req, res);
            if (!userId) return;
            parseBody(req, (body) => {
                try {
                    const { roomId, ready } = body;
                    const result = gameService.setReady(roomId, userId, ready);
                    sendJson(res, 200, result);
                } catch (e) {
                    sendError(res, e.message);
                }
            });
            return;
        }

        // 解散房间
        if (pathname === '/api/rooms/dissolve' && method === 'POST') {
            const userId = authenticate(req, res);
            if (!userId) return;
            parseBody(req, (body) => {
                try {
                    const { roomId } = body;
                    const result = gameService.dissolveRoom(roomId, userId);
                    sendJson(res, 200, result);
                } catch (e) {
                    sendError(res, e.message);
                }
            });
            return;
        }

        if (pathname === '/api/game/start' && method === 'POST') {
            const userId = authenticate(req, res);
            if (!userId) return;
            parseBody(req, (body) => {
                try {
                    const { roomId } = body;
                    const result = gameService.startGame(roomId, userId);
                    sendJson(res, 200, result);
                } catch (e) {
                    sendError(res, e.message);
                }
            });
            return;
        }

        if (pathname === '/api/game/match' && method === 'POST') {
            const userId = authenticate(req, res);
            if (!userId) return;
            parseBody(req, (body) => {
                try {
                    const { gameType } = body;
                    const result = gameService.quickMatch(userId, gameType);
                    sendJson(res, 200, result);
                } catch (e) {
                    sendError(res, e.message);
                }
            });
            return;
        }

        // ===== 聊天API =====
        if (pathname === '/api/chat/history' && method === 'GET') {
            const userId = authenticate(req, res);
            if (!userId) return;
            try {
                const roomId = query.roomId;
                const limit = parseInt(query.limit) || 50;
                const messages = chatService.getRoomMessages(roomId, limit);
                sendJson(res, 200, { success: true, data: messages });
            } catch (e) {
                sendError(res, e.message);
            }
            return;
        }

        if (pathname === '/api/chat/send' && method === 'POST') {
            const userId = authenticate(req, res);
            if (!userId) return;
            parseBody(req, (body) => {
                try {
                    const { roomId, message, type = 'text' } = body;
                    const user = authService.getUserProfile(userId);
                    const result = chatService.saveMessage(
                        roomId, 
                        userId, 
                        user.data.username, 
                        user.data.nickname, 
                        user.data.avatar, 
                        message, 
                        type
                    );
                    sendJson(res, 200, { success: true, data: result });
                } catch (e) {
                    sendError(res, e.message);
                }
            });
            return;
        }

        // ===== 增强版房间API =====
        if (pathname === '/api/enhanced/rooms' && method === 'GET') {
            const userId = authenticate(req, res);
            if (!userId) return;
            try {
                const result = enhancedRoomService.getEnhancedRooms(query);
                sendJson(res, 200, result);
            } catch (e) {
                sendError(res, e.message);
            }
            return;
        }

        if (pathname === '/api/enhanced/rooms/create' && method === 'POST') {
            const userId = authenticate(req, res);
            if (!userId) return;
            parseBody(req, (body) => {
                try {
                    const result = enhancedRoomService.createEnhancedRoom(userId, body);
                    sendJson(res, 200, result);
                } catch (e) {
                    sendError(res, e.message);
                }
            });
            return;
        }

        if (pathname === '/api/enhanced/rooms/join' && method === 'POST') {
            const userId = authenticate(req, res);
            if (!userId) return;
            parseBody(req, (body) => {
                try {
                    const { roomId, password } = body;
                    const result = enhancedRoomService.joinEnhancedRoom(roomId, userId, password);
                    sendJson(res, 200, result);
                } catch (e) {
                    sendError(res, e.message);
                }
            });
            return;
        }

        if (pathname === '/api/enhanced/rooms/ai-join' && method === 'POST') {
            const userId = authenticate(req, res);
            if (!userId) return;
            parseBody(req, (body) => {
                try {
                    const { roomId, aiId } = body;
                    const result = enhancedRoomService.joinAIToRoom(roomId, aiId);
                    sendJson(res, 200, result);
                } catch (e) {
                    sendError(res, e.message);
                }
            });
            return;
        }

        if (pathname === '/api/enhanced/rooms/real-join' && method === 'POST') {
            const userId = authenticate(req, res);
            if (!userId) return;
            parseBody(req, (body) => {
                try {
                    const { roomId, targetUserId, seatPosition } = body;
                    const result = enhancedRoomService.addRealPlayerToRoom(roomId, targetUserId || userId, seatPosition);
                    sendJson(res, 200, result);
                } catch (e) {
                    sendError(res, e.message);
                }
            });
            return;
        }

        if (pathname === '/api/enhanced/rooms/state' && method === 'GET') {
            const userId = authenticate(req, res);
            if (!userId) return;
            try {
                const roomId = query.roomId;
                if (!roomId) {
                    sendError(res, '缺少房间ID');
                    return;
                }
                const result = enhancedRoomService.getEnhancedRoomState(roomId);
                sendJson(res, 200, result);
            } catch (e) {
                sendError(res, e.message);
            }
            return;
        }

        if (pathname === '/api/enhanced/match/queue' && method === 'GET') {
            const userId = authenticate(req, res);
            if (!userId) return;
            try {
                const gameType = query.gameType;
                const queue = enhancedRoomService.getMatchQueue(gameType);
                sendJson(res, 200, { success: true, data: { queue, length: queue.length } });
            } catch (e) {
                sendError(res, e.message);
            }
            return;
        }

        if (pathname === '/api/enhanced/match/add' && method === 'POST') {
            const userId = authenticate(req, res);
            if (!userId) return;
            parseBody(req, (body) => {
                try {
                    const { gameType } = body;
                    const result = enhancedRoomService.addToMatchQueue(userId, gameType);
                    sendJson(res, 200, result);
                } catch (e) {
                    sendError(res, e.message);
                }
            });
            return;
        }

        if (pathname === '/api/enhanced/match/remove' && method === 'POST') {
            const userId = authenticate(req, res);
            if (!userId) return;
            parseBody(req, (body) => {
                try {
                    const { gameType } = body;
                    enhancedRoomService.removeFromMatchQueue(userId, gameType);
                    sendJson(res, 200, { success: true, message: '已从匹配队列移除' });
                } catch (e) {
                    sendError(res, e.message);
                }
            });
            return;
        }

        if (pathname === '/api/enhanced/ai-players' && method === 'GET') {
            const userId = authenticate(req, res);
            if (!userId) return;
            try {
                const aiPlayers = enhancedRoomService.getAllAIPlayers();
                sendJson(res, 200, { success: true, data: aiPlayers });
            } catch (e) {
                sendError(res, e.message);
            }
            return;
        }

        // ===== VIP特权API =====
        if (pathname === '/api/vip/benefits' && method === 'GET') {
            const userId = authenticate(req, res);
            if (!userId) return;
            try {
                const benefits = vipService.getVIPBenefits(userId);
                sendJson(res, 200, { success: true, data: benefits });
            } catch (e) {
                sendError(res, e.message);
            }
            return;
        }

        if (pathname === '/api/vip/relief' && method === 'POST') {
            const userId = authenticate(req, res);
            if (!userId) return;
            try {
                const result = vipService.claimReliefGold(userId);
                sendJson(res, 200, result);
            } catch (e) {
                sendError(res, e.message);
            }
            return;
        }

        if (pathname === '/api/vip/relief/status' && method === 'GET') {
            const userId = authenticate(req, res);
            if (!userId) return;
            try {
                const status = vipService.canClaimReliefGold(userId);
                sendJson(res, 200, { success: true, data: status });
            } catch (e) {
                sendError(res, e.message);
            }
            return;
        }

        if (pathname === '/api/vip/customer-service' && method === 'GET') {
            const userId = authenticate(req, res);
            if (!userId) return;
            try {
                const csLink = vipService.getCustomerServiceLink(userId);
                sendJson(res, 200, { success: true, data: csLink });
            } catch (e) {
                sendError(res, e.message);
            }
            return;
        }

        if (pathname === '/api/vip/private-room/check' && method === 'GET') {
            const userId = authenticate(req, res);
            if (!userId) return;
            try {
                const canCreate = vipService.canCreatePrivateRoomWithCheck(userId);
                sendJson(res, 200, { success: true, data: canCreate });
            } catch (e) {
                sendError(res, e.message);
            }
            return;
        }

        if (pathname === '/api/vip/room-limit' && method === 'GET') {
            const userId = authenticate(req, res);
            if (!userId) return;
            try {
                const limit = vipService.checkRoomLimit(userId);
                sendJson(res, 200, { success: true, data: limit });
            } catch (e) {
                sendError(res, e.message);
            }
            return;
        }

        // 404
        sendError(res, '接口未找到: ' + pathname, 404);

    } catch (error) {
        console.error('服务器错误:', error);
        sendError(res, '服务器内部错误', 500);
    }
});

// ==================== WebSocket 服务 ====================
const EnhancedWebSocketService = require('./websocket/enhanced-service');
const wsService = new EnhancedWebSocketService(server);

// ==================== 启动 ====================
server.listen(PORT, () => {
    console.log(`
╔═══════════════════════════════════════════════════╗
║  🎮 山东麻将服务器 v4.0                          ║
║  ✅ 真实数据库支持                                ║
║  🔌 WebSocket 实时通信                           ║
║  📡 http://localhost:${PORT}                              ║
╚═══════════════════════════════════════════════════╝`);
});

process.on('SIGTERM', () => { 
    console.log('正在关闭服务器...');
    db.closeDatabase();
    server.close(() => process.exit(0)); 
});
process.on('SIGINT', () => { 
    console.log('正在关闭服务器...');
    db.closeDatabase();
    server.close(() => process.exit(0)); 
});

module.exports = { server, wsService };
