const http = require('http');
const url = require('url');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

// 引入模块
const authModule = require('./modules/auth');
const userService = require('./modules/user/service');
const gameService = require('./modules/game/service');
const paymentService = require('./modules/payment/service');
const config = require('./config');

// ==================== 用户等级系统 ====================
const USER_LEVELS = {
    NORMAL: { id: 'normal', name: '普通用户', color: '#95a5a6', privileges: ['join_public_room'] },
    VIP: { id: 'vip', name: 'VIP会员', color: '#f39c12', privileges: ['join_public_room', 'create_room', 'invite_player', 'larger_room'] },
    SVIP: { id: 'svip', name: '超级VIP', color: '#9b59b6', privileges: ['join_public_room', 'create_room', 'invite_player', 'larger_room', 'custom_room', 'priority_queue'] }
};

// 会员套餐
const VIP_PLANS = [
    { id: 'vip_month', name: 'VIP月卡', price: 30, duration: 30, level: 'vip' },
    { id: 'vip_quarter', name: 'VIP季卡', price: 88, duration: 90, level: 'vip' },
    { id: 'vip_year', name: 'VIP年卡', price: 288, duration: 365, level: 'vip' },
    { id: 'svip_month', name: '超级VIP月卡', price: 98, duration: 30, level: 'svip' },
    { id: 'svip_quarter', name: '超级VIP季卡', price: 268, duration: 90, level: 'svip' },
    { id: 'svip_year', name: '超级VIP年卡', price: 988, duration: 365, level: 'svip' }
];

// 虚拟币充值套餐
const COIN_PACKAGES = [
    { id: 'coins_100', name: '100金币', coins: 100, price: 1, bonus: 0 },
    { id: 'coins_1000', name: '1000金币', coins: 1000, price: 8, bonus: 50 },
    { id: 'coins_5000', name: '5000金币', coins: 5000, price: 38, bonus: 300 },
    { id: 'coins_10000', name: '10000金币', coins: 10000, price: 68, bonus: 800 },
    { id: 'coins_50000', name: '50000金币', coins: 50000, price: 298, bonus: 5000 }
];

// 模拟数据库
const database = {
    users: [],
    rooms: [],
    games: [],
    orders: [],
    invites: []
};

// 数据库查询性能监控
const dbMetrics = {
    queryCount: 0,
    queryTimes: [],
    slowQueries: []
};

// 添加测试用户
const testUser = {
    id: 'user_001',
    username: '测试玩家',
    phone: '13800138000',
    email: 'test@example.com',
    password: 'password123',
    avatar: 'default_avatar.png',
    score: 15000,
    level: 'svip',
    vipExpiry: null,
    coins: 2500,
    gamesPlayed: 328,
    winRate: 0.42,
    achievements: ['新手玩家', '连胜达人', '游戏达人'],
    tiles: ['万1', '万2', '万3', '条1', '条2', '条3', '筒1', '筒2', '筒3', '东', '南', '西', '北', '中'],
    createdAt: new Date().toISOString()
};
database.users.push(testUser);

const testUser2 = {
    id: 'user_002',
    username: '普通玩家',
    phone: '13900139000',
    email: 'player2@example.com',
    password: 'password123',
    avatar: 'default_avatar.png',
    score: 5000,
    level: 'normal',
    vipExpiry: null,
    coins: 100,
    gamesPlayed: 50,
    winRate: 0.35,
    achievements: [],
    tiles: [],
    createdAt: new Date().toISOString()
};
database.users.push(testUser2);

// 预设房间
const gameData = {
    games: [
        { id: 'game_001', name: '新手练习房', type: 'public', status: 'waiting', players: 1, maxPlayers: 4, creator: 'system', betAmount: 10, levelRequired: 'normal', createdAt: new Date().toISOString() },
        { id: 'game_002', name: 'VIP专属房间', type: 'public', status: 'waiting', players: 2, maxPlayers: 4, creator: 'system', betAmount: 100, levelRequired: 'vip', createdAt: new Date().toISOString() },
        { id: 'game_003', name: '高级竞技场', type: 'public', status: 'playing', players: 4, maxPlayers: 4, creator: 'system', betAmount: 500, levelRequired: 'vip', createdAt: new Date().toISOString() }
    ],
    userProfile: testUser,
    rooms: [
        { id: 'room_001', name: '新手房', minBet: 10, maxBet: 100, players: 8, status: 'active', minLevel: 'normal' },
        { id: 'room_002', name: '高手房', minBet: 500, maxBet: 5000, players: 12, status: 'active', minLevel: 'vip' },
        { id: 'room_003', name: 'VIP房', minBet: 1000, maxBet: 10000, players: 6, status: 'active', minLevel: 'vip' }
    ]
};

// 麻将游戏逻辑
const mahjongLogic = {
    canWin: function(tiles) {
        return tiles.length === 14 && Math.random() > 0.7;
    },
    calculateFan: function(tiles) {
        return Math.floor(Math.random() * 8) + 1;
    },
    drawTile: function() {
        const allTiles = ['万1', '万2', '万3', '万4', '万5', '万6', '万7', '万8', '万9',
                         '条1', '条2', '条3', '条4', '条5', '条6', '条7', '条8', '条9',
                         '筒1', '筒2', '筒3', '筒4', '筒5', '筒6', '筒7', '筒8', '筒9',
                         '东', '南', '西', '北', '中', '发', '白'];
        return allTiles[Math.floor(Math.random() * allTiles.length)];
    }
};

// 生成房间ID
function generateRoomId() {
    return 'room_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
}

// 请求频率限制存储
const requestLimits = new Map();
const RATE_LIMIT = 100;
const RATE_WINDOW = 60000;

// 清理过期的请求记录
setInterval(() => {
    const now = Date.now();
    for (const [ip, data] of requestLimits.entries()) {
        if (now - data.resetTime > RATE_WINDOW) {
            requestLimits.delete(ip);
        }
    }
}, RATE_WINDOW);

// 创建HTTP服务器
const server = http.createServer((req, res) => {
    const parsedUrl = url.parse(req.url, true);
    const pathname = parsedUrl.pathname;
    const method = req.method;

    // 获取客户端IP
    const clientIp = req.headers['x-forwarded-for'] || req.connection.remoteAddress || 'unknown';
    
    // 请求频率限制检查
    const now = Date.now();
    const limitData = requestLimits.get(clientIp) || { count: 0, resetTime: now + RATE_WINDOW };
    
    if (now > limitData.resetTime) {
        limitData.count = 0;
        limitData.resetTime = now + RATE_WINDOW;
    }
    
    limitData.count++;
    requestLimits.set(clientIp, limitData);
    
    if (limitData.count > RATE_LIMIT) {
        res.writeHead(429, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: '请求过于频繁，请稍后再试' }));
        return;
    }

    // CORS配置
    const allowedOrigins = config.security.corsOrigins;
    const origin = req.headers.origin;
    if (allowedOrigins.includes(origin)) {
        res.setHeader('Access-Control-Allow-Origin', origin);
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    
    // 安全响应头
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');

    if (method === 'OPTIONS') {
        res.writeHead(200);
        res.end();
        return;
    }

    // ==================== 静态文件服务 ====================
    const htmlPages = ['/', '/index.html', '/login.html', '/register.html', '/game.html', 
                       '/game-room.html', '/recharge.html', '/vip.html', '/profile.html', '/frontend-web.html'];
    
    if (htmlPages.includes(pathname) && method === 'GET') {
        const fileName = pathname === '/' ? 'index.html' : pathname.substring(1);
        const filePath = path.join(__dirname, '..', '..', fileName);
        
        fs.readFile(filePath, (err, content) => {
            if (err) {
                res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ error: '页面未找到' }));
                return;
            }
            res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
            res.end(content);
        });
        return;
    }

    // ==================== 认证API (使用模块) ====================
    
    // 用户注册
    if (pathname === '/api/auth/register' && method === 'POST') {
        let body = '';
        req.on('data', chunk => body += chunk.toString());
        req.on('end', () => {
            req.body = JSON.parse(body);
            authModule.register(req, res, database);
        });
        return;
    }

    // 用户登录
    if (pathname === '/api/auth/login' && method === 'POST') {
        l
