const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const os = require('os');

// 导入数据库模块
const db = require('./database');

const PORT = process.env.PORT || 3000;
const HOST = '0.0.0.0';

// 获取本机局域网IP
function getLocalIP() {
    const interfaces = os.networkInterfaces();
    for (const name of Object.keys(interfaces)) {
        for (const iface of interfaces[name]) {
            if (iface.family === 'IPv4' && !iface.internal) {
                return iface.address;
            }
        }
    }
    return '127.0.0.1';
}

const LOCAL_IP = getLocalIP();

// 服务器配置优化
const SERVER_CONFIG = {
    // 请求超时时间（毫秒）
    requestTimeout: 30000,
    // Keep-Alive超时时间（毫秒）
    keepAliveTimeout: 5000,
    // 最大请求体大小（字节）
    maxBodySize: 10 * 1024 * 1024, // 10MB
    // 并发请求限制
    maxConcurrentRequests: 100
};

// 活跃请求计数
let activeRequests = 0;

// 路由配置
const routes = {
    '/': 'frontend-web.html',
    '/login': 'login.html',
    '/register': 'register.html',
    '/game': 'game.html',
    '/game-room': 'game-room.html',
    '/recharge': 'recharge.html',
    '/vip': 'vip.html',
    '/profile': 'profile.html'
};

// API 路由处理
function handleAPI(req, res) {
    const url = new URL(req.url, `http://localhost:${PORT}`);
    const pathname = url.pathname;
    const method = req.method;

    // 设置 CORS
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
    }

    // 健康检查
    if (pathname === '/api/health' && method === 'GET') {
        const userCount = db.count('users');
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({
            success: true,
            message: '服务器运行正常',
            timestamp: new Date().toISOString(),
            onlineUsers: userCount,
            database: 'connected'
        }));
        return;
    }

    // ==================== 用户认证 ====================

    // 用户注册 - 使用手机号或邮箱
    if (pathname === '/api/auth/register' && method === 'POST') {
        let body = '';
        req.on('data', chunk => body += chunk);
        req.on('end', () => {
            console.log('注册请求原始数据:', body); // 调试日志
            try {
                const data = JSON.parse(body);
                console.log('解析后的数据:', JSON.stringify(data)); // 调试日志
                const { account, account_type, password, nickname } = data;

                // 验证必填字段 (nickname可选)
                if (!account || !account_type || !password) {
                    console.log('验证失败: account=' + account + ', account_type=' + account_type + ', password=' + password);
                    res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
                    res.end(JSON.stringify({ success: false, message: '账号、账号类型和密码都是必填的' }));
                    return;
                }

                // 自动生成昵称（如果未提供）
                let finalNickname = nickname || '';
                if (!finalNickname) {
                    if (account_type === 'phone') {
                        finalNickname = '玩家' + account.substring(account.length - 4);
                    } else {
                        finalNickname = account.split('@')[0];
                    }
                }
                console.log('最终昵称:', finalNickname);

                // 验证账号类型
                if (!['phone', 'email'].includes(account_type)) {
                    res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
                    res.end(JSON.stringify({ success: false, message: '账号类型无效' }));
                    return;
                }

                // 验证手机号格式
                if (account_type === 'phone' && !/^1[3-9]\d{9}$/.test(account)) {
                    res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
                    res.end(JSON.stringify({ success: false, message: '手机号格式不正确' }));
                    return;
                }

                // 验证邮箱格式
                if (account_type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(account)) {
                    res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
                    res.end(JSON.stringify({ success: false, message: '邮箱格式不正确' }));
                    return;
                }

                // 检查账号是否已存在
                const existingUser = db.findOne('users', { account });
                if (existingUser) {
                    res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
                    res.end(JSON.stringify({ success: false, message: '该账号已被注册' }));
                    return;
                }

                // 创建新用户
                const newUser = {
                    id: 'user_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
                    account: account,
                    account_type: account_type,
                    nickname: finalNickname,
                    avatar: '🎮', // 默认头像
                    password: password, // 实际应用中应该加密
                    coins: 1000, // 初始金币
                    score: 15000,
                    vip_level: 'normal',
                    vip_expire: null,
                    games_played: 0,
                    wins: 0
                };

                db.insert('users', newUser);

                console.log(`新用户注册: ${nickname} (${account_type}: ${account})`);

                res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({
                    success: true,
                    message: '注册成功',
                    data: {
                        userId: newUser.id,
                        nickname: newUser.nickname,
                        coins: newUser.coins
                    }
                }));
            } catch (e) {
                console.error('注册错误:', e);
                res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ success: false, message: '请求数据格式错误' }));
            }
        });
        return;
    }

    // 用户登录 - 支持手机号或邮箱
    if (pathname === '/api/auth/login' && method === 'POST') {
        let body = '';
        req.on('data', chunk => body += chunk);
        req.on('end', () => {
            try {
                const data = JSON.parse(body);
                const { account, password } = data;

                if (!account || !password) {
                    res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
                    res.end(JSON.stringify({ success: false, message: '请输入账号和密码' }));
                    return;
                }

                // 支持手机号或邮箱登录
                const user = db.findOne('users', { account, password });

                if (user) {
                    // 检查VIP是否过期
                    if (user.vip_level !== 'normal' && user.vip_expire) {
                        const now = new Date();
                        const expireDate = new Date(user.vip_expire);
                        if (now > expireDate) {
                            // VIP已过期，降级为普通用户
                            db.update('users', { id: user.id }, { vip_level: 'normal', vip_expire: null });
                            user.vip_level = 'normal';
                            user.vip_expire = null;
                        }
                    }

                    const token = 'token_' + Date.now() + '_' + crypto.randomBytes(16).toString('hex');

                    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
                    res.end(JSON.stringify({
                        success: true,
                        message: '登录成功',
                        data: {
                            user: {
                                id: user.id,
                                nickname: user.nickname,
                                avatar: user.avatar || '',
                                account: user.account,
                                account_type: user.account_type,
                                coins: user.coins,
                                score: user.score,
                                vip_level: user.vip_level,
                                vip_expire: user.vip_expire,
                                games_played: user.games_played,
                                wins: user.wins
                            },
                            token: token
                        }
                    }));
                } else {
                    res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
                    res.end(JSON.stringify({ success: false, message: '账号或密码错误' }));
                }
            } catch (e) {
                console.error('登录错误:', e);
                res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ success: false, message: '请求数据格式错误' }));
            }
        });
        return;
    }

    // ==================== 用户资料 ====================

    // 获取用户资料
    if (pathname === '/api/user/profile' && method === 'GET') {
        const userId = url.searchParams.get('userId') || url.searchParams.get('id');

        if (userId) {
            const user = db.findOne('users', { id: userId });
            if (user) {
                res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({
                    success: true,
                    data: {
                        id: user.id,
                        nickname: user.nickname,
                        avatar: user.avatar || '',
                        account: user.account,
                        account_type: user.account_type,
                        coins: user.coins,
                        score: user.score,
                        vip_level: user.vip_level,
                        vip_expire: user.vip_expire,
                        games_played: user.games_played,
                        wins: user.wins,
                        win_rate: user.games_played > 0 ? (user.wins / user.games_played).toFixed(2) : 0,
                        created_at: user.created_at
                    }
                }));
                return;
            }
        }

        // 默认返回游客数据
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({
            success: true,
            data: {
                nickname: '山东玩家',
                coins: 2500,
                score: 15000,
                vip_level: 'normal',
                games_played: 328,
                win_rate: 0.42
            }
        }));
        return;
    }

    // 更新用户资料（昵称、头像）
    if (pathname === '/api/user/updateProfile' && method === 'POST') {
        let body = '';
        req.on('data', chunk => body += chunk);
        req.on('end', () => {
            try {
                const data = JSON.parse(body);
                const { userId, nickname, avatar } = data;

                if (!userId) {
                    res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
                    res.end(JSON.stringify({ success: false, message: '缺少用户ID' }));
                    return;
                }

                const user = db.findOne('users', { id: userId });
                if (!user) {
                    res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
                    res.end(JSON.stringify({ success: false, message: '用户不存在' }));
                    return;
                }

                const updates = {};
                if (nickname) updates.nickname = nickname;
                if (avatar !== undefined) updates.avatar = avatar;

                db.update('users', { id: userId }, updates);

                res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({
                    success: true,
                    message: '资料更新成功',
                    data: { nickname: updates.nickname || user.nickname, avatar: updates.avatar || user.avatar }
                }));
            } catch (e) {
                console.error('更新资料错误:', e);
                res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ success: false, message: '更新失败' }));
            }
        });
        return;
    }

    // ==================== 会员与充值 ====================

    // 获取VIP套餐列表
    if (pathname === '/api/vip/plans' && method === 'GET') {
        const plans = db.find('vip_plans', { is_active: 1 });
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({
            success: true,
            data: plans
        }));
        return;
    }

    // 获取金币套餐列表
    if (pathname === '/api/coins/packages' && method === 'GET') {
        const packages = db.find('coin_packages', { is_active: 1 });
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({
            success: true,
            data: packages
        }));
        return;
    }

    // 创建订单
    if (pathname === '/api/orders/create' && method === 'POST') {
        let body = '';
        req.on('data', chunk => body += chunk);
        req.on('end', () => {
            try {
                const data = JSON.parse(body);
                const { userId, product_type, product_id } = data;

                if (!userId || !product_type || !product_id) {
                    res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
                    res.end(JSON.stringify({ success: false, message: '参数不完整' }));
                    return;
                }

                // 获取产品信息
                let product = null;
                let amount = 0;

                if (product_type === 'vip') {
                    product = db.findOne('vip_plans', { id: product_id });
                } else if (product_type === 'coins') {
                    product = db.findOne('coin_packages', { id: product_id });
                }

                if (!product) {
                    res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
                    res.end(JSON.stringify({ success: false, message: '产品不存在' }));
                    return;
                }

                amount = product.price;

                // 创建订单
                const order = {
                    id: 'order_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
                    user_id: userId,
                    product_type: product_type,
                    product_id: product_id,
                    amount: amount,
                    status: 'pending',
                    pay_method: '',
                    pay_time: null
                };

                db.insert('orders', order);

                console.log(`创建订单: ${order.id} - ${product_type} - ${amount}分`);

                res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({
                    success: true,
                    message: '订单创建成功',
                    data: {
                        orderId: order.id,
                        amount: amount,
                        productName: product.name,
                        qrCode: `支付${amount / 100}元`, // 预留收款码
                        status: 'pending'
                    }
                }));
            } catch (e) {
                console.error('创建订单错误:', e);
                res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ success: false, message: '创建订单失败' }));
            }
        });
        return;
    }

    // 支付订单（模拟）
    if (pathname === '/api/orders/pay' && method === 'POST') {
        let body = '';
        req.on('data', chunk => body += chunk);
        req.on('end', () => {
            try {
                const data = JSON.parse(body);
                const { orderId, pay_method } = data;

                if (!orderId) {
                    res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
                    res.end(JSON.stringify({ success: false, message: '缺少订单ID' }));
                    return;
                }

                const order = db.findOne('orders', { id: orderId });
                if (!order) {
                    res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
                    res.end(JSON.stringify({ success: false, message: '订单不存在' }));
                    return;
                }

                if (order.status !== 'pending') {
                    res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
                    res.end(JSON.stringify({ success: false, message: '订单已支付或已取消' }));
                    return;
                }

                // 更新订单状态
                const now = new Date().toISOString();
                db.update('orders', { id: orderId }, {
                    status: 'paid',
                    pay_method: pay_method || 'manual',
                    pay_time: now
                });

                // 处理支付结果
                const user = db.findOne('users', { id: order.user_id });
                if (user) {
                    const updates = {};

                    if (order.product_type === 'vip') {
                        const plan = db.findOne('vip_plans', { id: order.product_id });
                        if (plan) {
                            const currentExpire = user.vip_expire ? new Date(user.vip_expire) : new Date();
                            const newExpire = new Date(currentExpire.getTime() + plan.duration_days * 24 * 60 * 60 * 1000);

                            updates.vip_level = plan.vip_level;
                            updates.vip_expire = newExpire.toISOString();
                        }
                    } else if (order.product_type === 'coins') {
                        const pkg = db.findOne('coin_packages', { id: order.product_id });
                        if (pkg) {
                            updates.coins = (user.coins || 0) + pkg.coins + (pkg.bonus || 0);
                        }
                    }

                    if (Object.keys(updates).length > 0) {
                        db.update('users', { id: order.user_id }, updates);
                    }
                }

                console.log(`订单支付成功: ${orderId}`);

                res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({
                    success: true,
                    message: '支付成功',
                    data: {
                        orderId: order.id,
                        status: 'paid'
                    }
                }));
            } catch (e) {
                console.error('支付错误:', e);
                res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ success: false, message: '支付失败' }));
            }
        });
        return;
    }

    // 获取用户订单列表
    if (pathname === '/api/orders' && method === 'GET') {
        const userId = url.searchParams.get('userId');
        const status = url.searchParams.get('status');

        if (!userId) {
            res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ success: false, message: '缺少用户ID' }));
            return;
        }

        let orders = db.find('orders', { user_id: userId });
        if (status) {
            orders = orders.filter(o => o.status === status);
        }

        // 获取产品名称
        orders = orders.map(order => {
            let productName = '';
            if (order.product_type === 'vip') {
                const plan = db.findOne('vip_plans', { id: order.product_id });
                productName = plan?.name || 'VIP套餐';
            } else if (order.product_type === 'coins') {
                const pkg = db.findOne('coin_packages', { id: order.product_id });
                productName = pkg?.name || '金币套餐';
            }
            return { ...order, productName };
        }).reverse();

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({
            success: true,
            data: orders
        }));
        return;
    }

    // ==================== 游戏功能 ====================

    // 加入游戏
    if (pathname === '/join-game' && method === 'POST') {
        const gameId = url.searchParams.get('gameId');
        const authHeader = req.headers.authorization;
        
        if (!gameId) {
            res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ success: false, message: '缺少游戏ID' }));
            return;
        }
        
        // 获取用户信息
        let userId = null;
        if (authHeader && authHeader.startsWith('Bearer ')) {
            const token = authHeader.substring(7);
            // 从token解析用户ID（简化处理）
            userId = 'user_' + token.substring(0, 20);
        }
        
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({
            success: true,
            message: '加入游戏成功',
            data: {
                gameId: gameId,
                roomId: 'room_' + gameId,
                userId: userId
            }
        }));
        return;
    }

    // 更新用户积分
    if (pathname === '/api/user/updateScore' && method === 'POST') {
        let body = '';
        req.on('data', chunk => body += chunk);
        req.on('end', () => {
            try {
                const data = JSON.parse(body);
                const { userId, coins, score, isWin, gameType } = data;

                if (!userId) {
                    res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
                    res.end(JSON.stringify({ success: false, message: '缺少用户ID' }));
                    return;
                }

                const user = db.findOne('users', { id: userId });
                if (!user) {
                    res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
                    res.end(JSON.stringify({ success: false, message: '用户不存在' }));
                    return;
                }

                // 更新用户数据
                const updates = {
                    coins: (user.coins || 0) + (coins || 0),
                    score: (user.score || 0) + (score || 0),
                    games_played: (user.games_played || 0) + 1,
                    wins: (user.wins || 0) + (isWin ? 1 : 0)
                };

                db.update('users', { id: userId }, updates);

                // 记录游戏
                db.insert('game_records', {
                    user_id: userId,
                    game_type: gameType || 'mahjong',
                    score: score || 0,
                    win: isWin ? 1 : 0
                });

                console.log(`用户 ${user.nickname} 积分更新: coins=${updates.coins}, score=${updates.score}`);

                res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({
                    success: true,
                    message: '更新成功',
                    data: {
                        coins: updates.coins,
                        score: updates.score,
                        wins: updates.wins
                    }
                }));
            } catch (e) {
                console.error('更新积分错误:', e);
                res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ success: false, message: '更新失败' }));
            }
        });
        return;
    }

    // 获取游戏记录
    if (pathname === '/api/user/gameRecords' && method === 'GET') {
        const userId = url.searchParams.get('userId');

        if (userId) {
            const records = db.find('game_records', { user_id: userId });
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({
                success: true,
                data: records.slice(-20).reverse()
            }));
            return;
        }

        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ success: false, message: '缺少用户ID' }));
        return;
    }

    // 获取排行榜
    if (pathname === '/api/leaderboard' && method === 'GET') {
        const allUsers = db.find('users');
        const leaderboard = allUsers
            .sort((a, b) => (b.score || 0) - (a.score || 0))
            .slice(0, 10)
            .map((user, index) => ({
                rank: index + 1,
                nickname: user.nickname,
                avatar: user.avatar || '',
                score: user.score || 0,
                vip_level: user.vip_level,
                wins: user.wins || 0
            }));

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({
            success: true,
            data: leaderboard
        }));
        return;
    }

    // 获取游戏列表
    if (pathname === '/api/games' && method === 'GET') {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({
            success: true,
            data: [
                { id: 1, name: '山东麻将-初级场', players: 3, maxPlayers: 4, bet: 100, minScore: 0, isPrivate: false },
                { id: 2, name: '山东麻将-中级场', players: 2, maxPlayers: 4, bet: 500, minScore: 10000, isPrivate: false },
                { id: 3, name: '山东麻将-高级场', players: 1, maxPlayers: 4, bet: 1000, minScore: 50000, isPrivate: false },
                { id: 4, name: 'VIP私密房间', players: 0, maxPlayers: 4, bet: 0, minScore: 0, isPrivate: true, requireVip: 'vip' }
            ]
        }));
        return;
    }

    // 加入游戏
    if (pathname === '/api/join-game' && method === 'POST') {
        const gameId = url.searchParams.get('gameId');
        const authHeader = req.headers.authorization;
        
        if (!gameId) {
            res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ success: false, message: '缺少游戏ID' }));
            return;
        }
        
        // 获取用户信息
        let userId = null;
        if (authHeader && authHeader.startsWith('Bearer ')) {
            const token = authHeader.substring(7);
            userId = 'user_' + token.substring(0, 20);
        }
        
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({
            success: true,
            message: '加入游戏成功',
            data: {
                gameId: gameId,
                roomId: 'room_' + gameId,
                userId: userId
            }
        }));
        return;
    }

    // 获取房间列表
    if (pathname === '/api/rooms' && method === 'GET') {
        const includePrivate = url.searchParams.get('includePrivate') === 'true';
        const userId = url.searchParams.get('userId');

        let rooms = [
            { id: 'room_001', name: '新手房间', players: 2, maxPlayers: 4, status: 'waiting', bet: 100, isPrivate: false, owner: null },
            { id: 'room_002', name: '竞技房间', players: 3, maxPlayers: 4, status: 'playing', bet: 500, isPrivate: false, owner: null }
        ];

        // 如果是VIP用户，显示私密房间
        if (userId && includePrivate) {
            const user = db.findOne('users', { id: userId });
            if (user && (user.vip_level === 'vip' || user.vip_level === 'svip')) {
                rooms.push(
                    { id: 'vip_001', name: 'VIP专属房间', players: 0, maxPlayers: 4, status: 'waiting', bet: 0, isPrivate: true, owner: userId, requireVip: 'vip' }
                );
            }
        }

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({
            success: true,
            data: rooms
        }));
        return;
    }

    // 创建私密房间（VIP功能）
    if (pathname === '/api/rooms/create' && method === 'POST') {
        let body = '';
        req.on('data', chunk => body += chunk);
        req.on('end', () => {
            try {
                const data = JSON.parse(body);
                const { userId, roomName, password, maxPlayers } = data;

                if (!userId) {
                    res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
                    res.end(JSON.stringify({ success: false, message: '请先登录' }));
                    return;
                }

                const user = db.findOne('users', { id: userId });
                if (!user) {
                    res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
                    res.end(JSON.stringify({ success: false, message: '用户不存在' }));
                    return;
                }

                // 检查VIP权限
                if (user.vip_level === 'normal') {
                    res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
                    res.end(JSON.stringify({ success: false, message: 'VIP会员才能创建私密房间', requireVip: true }));
                    return;
                }

                const roomId = 'room_' + Date.now();
                const room = {
                    id: roomId,
                    name: roomName || `${user.nickname}的私密房间`,
                    password: password || '',
                    owner: userId,
                    ownerName: user.nickname,
                    players: 1,
                    maxPlayers: maxPlayers || 4,
                    status: 'waiting',
                    isPrivate: true,
                    requireVip: user.vip_level,
                    created_at: new Date().toISOString()
                };

                // 保存房间到数据库
                db.insert('rooms', room);

                console.log(`VIP用户 ${user.nickname} 创建私密房间: ${roomId}`);

                res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({
                    success: true,
                    message: '私密房间创建成功',
                    data: {
                        roomId: room.id,
                        roomName: room.name,
                        password: room.password,
                        maxPlayers: room.maxPlayers,
                        joinCode: password || null
                    }
                }));
            } catch (e) {
                console.error('创建房间错误:', e);
                res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ success: false, message: '创建房间失败' }));
            }
        });
        return;
    }

    // 加入私密房间
    if (pathname === '/api/rooms/join' && method === 'POST') {
        let body = '';
        req.on('data', chunk => body += chunk);
        req.on('end', () => {
            try {
                const data = JSON.parse(body);
                const { userId, roomId, password } = data;

                if (!userId || !roomId) {
                    res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
                    res.end(JSON.stringify({ success: false, message: '参数不完整' }));
                    return;
                }

                // 查找房间
                const room = db.findOne('rooms', { id: roomId });
                if (!room) {
                    res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
                    res.end(JSON.stringify({ success: false, message: '房间不存在' }));
                    return;
                }

                // 检查密码
                if (room.password && room.password !== password) {
                    res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
                    res.end(JSON.stringify({ success: false, message: '房间密码错误' }));
                    return;
                }

                // 检查VIP等级
                const user = db.findOne('users', { id: userId });
                if (!user) {
                    res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
                    res.end(JSON.stringify({ success: false, message: '用户不存在' }));
                    return;
                }

                const vipLevels = { normal: 0, vip: 1, svip: 2 };
                const roomVipLevel = vipLevels[room.requireVip] || 0;
                const userVipLevel = vipLevels[user.vip_level] || 0;

                if (userVipLevel < roomVipLevel) {
                    res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
                    res.end(JSON.stringify({
                        success: false,
                        message: `需要${room.requireVip}及以上会员才能加入`,
                        requireVip: room.requireVip
                    }));
                    return;
                }

                // 检查人数
                if (room.players >= room.maxPlayers) {
                    res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
                    res.end(JSON.stringify({ success: false, message: '房间已满' }));
                    return;
                }

                // 更新房间人数
                db.update('rooms', { id: roomId }, { players: room.players + 1 });

                res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({
                    success: true,
                    message: '加入成功',
                    data: {
                        roomId: room.id,
                        roomName: room.name,
                        players: room.players + 1,
                        maxPlayers: room.maxPlayers
                    }
                }));
            } catch (e) {
                console.error('加入房间错误:', e);
                res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ success: false, message: '加入房间失败' }));
            }
        });
        return;
    }

    // 未知 API
    res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ success: false, message: 'API 不存在' }));
}

const server = http.createServer((req, res) => {
    // 请求计数
    activeRequests++;
    if (activeRequests > SERVER_CONFIG.maxConcurrentRequests) {
        res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ success: false, message: '服务器繁忙，请稍后重试' }));
        activeRequests--;
        return;
    }

    // 设置超时
    req.setTimeout(SERVER_CONFIG.requestTimeout, () => {
        if (!res.headersSent) {
            res.writeHead(408, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ success: false, message: '请求超时' }));
        }
        activeRequests--;
    });

    // 解析URL获取路径
    const url = new URL(req.url, `http://localhost:${PORT}`);
    const pathname = url.pathname;
    
    console.log(`[${new Date().toLocaleTimeString()}] ${req.method} ${req.url} [活跃请求: ${activeRequests}]`);

    // API 路由处理
    if (pathname.startsWith('/api/')) {
        handleAPI(req, res);
        return;
    }

    let filePath = '.' + pathname;

    // 检查路由
    if (routes[pathname]) {
        filePath = './' + routes[pathname];
    }

    // 获取文件扩展名
    const extname = String(path.extname(filePath)).toLowerCase();
    const mimeTypes = {
        '.html': 'text/html',
        '.css': 'text/css',
        '.js': 'text/javascript',
        '.json': 'application/json',
        '.png': 'image/png',
        '.jpg': 'image/jpg',
        '.gif': 'image/gif',
        '.svg': 'image/svg+xml',
        '.ico': 'image/x-icon'
    };

    const contentType = mimeTypes[extname] || 'application/octet-stream';

    // 读取文件
    fs.readFile(filePath, (error, content) => {
        if (error) {
            if (error.code === 'ENOENT') {
                // 默认路由处理
                if (pathname === '/' || pathname === '/index.html' || pathname === '/frontend-web.html') {
                    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
                    res.end(fs.readFileSync('./frontend-web.html'));
                } else if (pathname === '/login' || pathname === '/login.html') {
                    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
                    res.end(fs.readFileSync('./login.html'));
                } else if (pathname === '/register' || pathname === '/register.html') {
                    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
                    res.end(fs.readFileSync('./register.html'));
                } else if (pathname === '/game' || pathname === '/game.html') {
                    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
                    res.end(fs.readFileSync('./game.html'));
                } else if (pathname === '/game-room' || pathname === '/game-room.html') {
                    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
                    res.end(fs.readFileSync('./game-room.html'));
                } else if (pathname === '/recharge' || pathname === '/recharge.html') {
                    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
                    res.end(fs.readFileSync('./recharge.html'));
                } else if (pathname === '/vip' || pathname === '/vip.html') {
                    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
                    res.end(fs.readFileSync('./vip.html'));
                } else if (pathname === '/profile' || pathname === '/profile.html') {
                    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
                    res.end(fs.readFileSync('./profile.html'));
                } else {
                    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
                    res.end('<h1>404 - 页面未找到</h1><p><a href="/">返回首页</a></p>');
                }
            } else {
                res.writeHead(500);
                res.end('服务器错误: ' + error.code);
            }
        } else {
            res.writeHead(200, {
                'Content-Type': contentType,
                'Access-Control-Allow-Origin': '*',
                'Cache-Control': 'no-cache'
            });
            res.end(content, 'utf-8');
        }
        activeRequests--;
    });
});

// 设置超时配置
server.keepAliveTimeout = SERVER_CONFIG.keepAliveTimeout;
server.headersTimeout = SERVER_CONFIG.requestTimeout + 1000;

server.listen(PORT, HOST, () => {
    const userCount = db.count('users');
    console.log(`
  ╔══════════════════════════════════════════════════════════════╗
  ║                                                              ║
  ║   🎉 山东麻将游戏系统 - 服务器启动成功！                      ║
  ║                                                              ║
  ║   📍 本地访问: http://localhost:${PORT}/                        ║
  ║   📱 局域网访问: http://${LOCAL_IP}:${PORT}/                    ║
  ║                                                              ║
  ║   💾 数据库: 已连接 (JSON文件存储)                            ║
  ║   👥 注册用户数: ${userCount}                                       ║
  ║                                                              ║
  ║   🎮 手机访问方法:                                            ║
  ║      1. 确保手机和电脑在同一WiFi网络                          ║
  ║      2. 手机浏览器输入: http://${LOCAL_IP}:${PORT}/             ║
  ║                                                              ║
  ║   ⚠️  如无法访问，请检查Windows防火墙:                        ║
  ║      运行命令(管理员): netsh advfirewall firewall add rule    ║
  ║      name="Majiang" dir=in action=allow protocol=tcp         ║
  ║      localport=${PORT}                                           ║
  ║                                                              ║
  ║   ⏰ 启动时间: ${new Date().toLocaleString('zh-CN')}           ║
  ║                                                              ║
  ╚══════════════════════════════════════════════════════════════╝
    `);
});
