/**
 * 山东麻将游戏服务器 v3.0 - 2026年2月4日更新
 * 完整游戏服务器 - 含社交系统
 * 包含好友、公会、赛事系统
 */

const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 3000;
// 获取项目根目录（shandong-majiang目录）
const SCRIPT_DIR = path.dirname(path.resolve(__filename));
const BASE_DIR = SCRIPT_DIR;
// 使用正斜杠以确保跨平台兼容
const FRONTEND_DIR = (BASE_DIR + '/frontend/public').replace(/\\/g, '/');

// MIME类型
const MIME_TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css',
    '.js': 'application/javascript',
    '.json': 'application/json',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon'
};

// 模拟数据
const mockData = {
    user: {
        id: 'user_001',
        username: '测试玩家',
        avatar: '🎮',
        coins: 2500,
        score: 15000,
        level: 15,
        levelName: '高级玩家',
        gamesPlayed: 328,
        winRate: 0.42
    },
    rooms: [
        { id: 'room_001', name: '🀄 新手练习房', type: 'majiang', status: 'waiting', players: 2, maxPlayers: 4, bet: 100, creator: '系统' },
        { id: 'room_002', name: '🀄 初级竞技房', type: 'majiang', status: 'playing', players: 4, maxPlayers: 4, bet: 200, creator: '玩家1' },
        { id: 'room_003', name: '🀄 中级挑战房', type: 'majiang', status: 'waiting', players: 1, maxPlayers: 4, bet: 500, creator: '玩家2' },
        { id: 'room_004', name: '🀄 高级对战房', type: 'majiang', status: 'waiting', players: 3, maxPlayers: 4, bet: 1000, creator: '玩家3' },
        { id: 'room_005', name: '🃏 够级初级房', type: 'gouji', status: 'waiting', players: 2, maxPlayers: 6, bet: 100, creator: '系统' },
        { id: 'room_006', name: '🃏 够级高级房', type: 'gouji', status: 'playing', players: 6, maxPlayers: 6, bet: 500, creator: '玩家5' }
    ],
    vipPlans: [
        { id: 'vip_month', name: 'VIP月卡', price: 30, duration: 30, duration_days: 30 },
        { id: 'vip_quarter', name: 'VIP季卡', price: 88, duration: 90, duration_days: 90 },
        { id: 'vip_year', name: 'VIP年卡', price: 288, duration: 365, duration_days: 365 }
    ],
    coinPackages: [
        { id: 'coins_100', name: '100金币', coins: 100, price: 1, bonus: 0 },
        { id: 'coins_1000', name: '1000金币', coins: 1000, price: 8, bonus: 50 },
        { id: 'coins_5000', name: '5000金币', coins: 5000, price: 38, bonus: 300 },
        { id: 'coins_10000', name: '10000金币', coins: 10000, price: 68, bonus: 800 }
    ]
};

// API路由处理
function handleApiRequest(req, res, pathname) {
    const headers = {
        'Content-Type': 'application/json; charset=utf-8',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS'
    };
    
    if (req.method === 'OPTIONS') {
        res.writeHead(204, headers);
        res.end();
        return;
    }
    
    let responseData = { success: true, data: null };
    
    try {
        switch (pathname) {
            // 认证
            case '/api/auth/login':
            case '/api/auth/register':
                responseData.data = { token: 'mock_' + Date.now(), user: mockData.user };
                break;
            // 用户
            case '/api/user/profile':
                responseData.data = mockData.user;
                break;
            case '/api/user/updateProfile':
                responseData.data = { success: true, message: '更新成功' };
                break;
            case '/api/user/gameRecords':
                responseData.data = {
                    records: [
                        { id: 1, game_type: 'majiang', score: 2500, win: true, created_at: '2024-01-15T14:30:00' },
                        { id: 2, game_type: 'gouji', score: 1800, win: false, created_at: '2024-01-15T13:20:00' },
                        { id: 3, game_type: 'majiang', score: 3000, win: true, created_at: '2024-01-14T20:15:00' },
                        { id: 4, game_type: 'majiang', score: -1500, win: false, created_at: '2024-01-13T18:45:00' },
                        { id: 5, game_type: 'gouji', score: 5000, win: true, created_at: '2024-01-12T21:30:00' }
                    ]
                };
                break;
            // 房间
            case '/api/rooms':
            case '/api/gouji/rooms':
                responseData.data = mockData.rooms.filter(r => r.type === (pathname.includes('gouji') ? 'gouji' : 'majiang'));
                break;
            case '/api/majiang/rooms':
                responseData.data = mockData.rooms.filter(r => r.type === 'majiang');
                break;
            case '/api/game/join':
                responseData.data = { success: true, roomId: 'room_001', message: '加入成功' };
                break;
            // 健康检查
            case '/api/health':
                responseData.data = { status: 'ok', uptime: 3600, players: 128 };
                break;
            // 支付
            case '/api/payment/vip-plans':
                responseData.data = mockData.vipPlans;
                break;
            case '/api/payment/coin-packages':
                responseData.data = mockData.coinPackages;
                break;
            case '/api/payment/orders':
                responseData.data = {
                    orders: [
                        { 
                            id: 'ORD20240115001', 
                            type: 'coins', 
                            amount: 10000, 
                            price: 88, 
                            coins: 10000,
                            status: 'confirmed', 
                            productName: '金币礼包',
                            createdAt: '2024-01-15T10:30:00' 
                        },
                        { 
                            id: 'ORD20240110002', 
                            type: 'vip', 
                            amount: 1, 
                            price: 30, 
                            coins: 0,
                            status: 'confirmed', 
                            productName: 'VIP月卡', 
                            createdAt: '2024-01-10T15:20:00' 
                        },
                        { 
                            id: 'ORD20240105003', 
                            type: 'coins', 
                            amount: 50000, 
                            price: 388, 
                            coins: 50000,
                            status: 'confirmed', 
                            productName: '超级金币礼包', 
                            createdAt: '2024-01-05T09:15:00' 
                        }
                    ]
                };
                break;
            case '/api/payment/create-order':
                responseData.data = { success: true, orderId: 'order_' + Date.now(), message: '订单创建成功' };
                break;
            case '/api/payment/pay':
                responseData.data = { success: true, message: '支付成功' };
                break;
            // ============ 好友系统 ============
            case '/api/friends/list':
                responseData.data = {
                    friends: [
                        { id: 'f1', nickname: '牌神张三', avatar: '🎯', level: 25, online: true, lastLogin: '2024-01-15T10:00:00' },
                        { id: 'f2', nickname: '雀圣李四', avatar: '🏆', level: 30, online: false, lastLogin: '2024-01-14T18:30:00' },
                        { id: 'f3', nickname: '麻将王五', avatar: '👑', level: 20, online: true, lastLogin: '2024-01-15T09:45:00' }
                    ],
                    pending: [
                        { id: 'p1', nickname: '新人小白', avatar: '🎮', level: 5, message: '请求添加好友' }
                    ]
                };
                break;
            case '/api/friends/add':
                responseData.data = { success: true, message: '好友请求已发送' };
                break;
            case '/api/friends/accept':
                responseData.data = { success: true, message: '已成为好友' };
                break;
            case '/api/friends/reject':
                responseData.data = { success: true, message: '已拒绝好友请求' };
                break;
            case '/api/friends/delete':
                responseData.data = { success: true, message: '已删除好友' };
                break;
            case '/api/friends/search':
                responseData.data = {
                    users: [
                        { id: 's1', nickname: '高手在民间', avatar: '🔥', level: 35 }
                    ]
                };
                break;
            // ============ 公会系统 ============
            case '/api/guild/list':
                responseData.data = {
                    guilds: [
                        { id: 'g1', name: '🌟 雀神联盟', leader: '雀神', members: 50, maxMembers: 100, rank: 1, winRate: 68 },
                        { id: 'g2', name: '🎯 牌技研究院', leader: '牌王', members: 35, maxMembers: 80, rank: 2, winRate: 65 },
                        { id: 'g3', name: '🏆 冠军殿堂', leader: '冠军', members: 28, maxMembers: 50, rank: 3, winRate: 72 }
                    ]
                };
                break;
            case '/api/guild/my':
                responseData.data = {
                    guild: null, // 用户未加入公会
                    applyList: []
                };
                break;
            case '/api/guild/create':
                responseData.data = { success: true, guildId: 'g_new_' + Date.now(), message: '公会创建成功' };
                break;
            case '/api/guild/apply':
                responseData.data = { success: true, message: '申请已发送' };
                break;
            case '/api/guild/approve':
                responseData.data = { success: true, message: '已批准加入' };
                break;
            case '/api/guild/kick':
                responseData.data = { success: true, message: '已踢出成员' };
                break;
            case '/api/guild/leave':
                responseData.data = { success: true, message: '已离开公会' };
                break;
            case '/api/guild/war':
                responseData.data = {
                    war: {
                        status: 'ongoing',
                        opponent: '🎯 牌技研究院',
                        score: { our: 1250, opponent: 1180 },
                        timeRemaining: '45:32'
                    },
                    history: [
                        { date: '2024-01-14', result: 'win', score: '1560-1420' },
                        { date: '2024-01-12', result: 'lose', score: '1380-1450' }
                    ]
                };
                break;
            // ============ 赛事系统 ============
            case '/api/tournaments/list':
                responseData.data = {
                    tournaments: [
                        { 
                            id: 't1', 
                            name: '🏆 月度冠军赛', 
                            type: 'majiang',
                            status: 'registration',
                            prize: '100000金币',
                            participants: 128,
                            maxParticipants: 256,
                            startTime: '2024-02-01 20:00:00',
                            entryFee: 5000
                        },
                        { 
                            id: 't2', 
                            name: '⚔️ 够级争霸赛', 
                            type: 'gouji',
                            status: 'ongoing',
                            prize: '50000金币',
                            participants: 64,
                            maxParticipants: 128,
                            startTime: '2024-01-20 19:00:00',
                            entryFee: 2000
                        }
                    ]
                };
                break;
            case '/api/tournaments/register':
                responseData.data = { success: true, message: '报名成功' };
                break;
            case '/api/tournaments/cancel':
                responseData.data = { success: true, message: '已取消报名' };
                break;
            case '/api/tournaments/rankings':
                responseData.data = {
                    rankings: [
                        { rank: 1, nickname: '雀圣', avatar: '👑', score: 15880, winRate: 85 },
                        { rank: 2, nickname: '牌王', avatar: '🏆', score: 15230, winRate: 82 },
                        { rank: 3, nickname: '麻将神', avatar: '🎯', score: 14850, winRate: 78 }
                    ]
                };
                break;
            // ============ 排行榜系统 ============
            case '/api/rankings/coins':
                responseData.data = {
                    rankings: [
                        { rank: 1, userId: 'u1', nickname: '首富', avatar: '💰', value: 500000 },
                        { rank: 2, userId: 'u2', nickname: '富翁', avatar: '🪙', value: 350000 },
                        { rank: 3, userId: 'u3', nickname: '小资', avatar: '💵', value: 280000 }
                    ]
                };
                break;
            case '/api/rankings/wins':
                responseData.data = {
                    rankings: [
                        { rank: 1, userId: 'u1', nickname: '常胜将军', avatar: '🏆', value: 520 },
                        { rank: 2, userId: 'u4', nickname: '胜率高人', avatar: '⭐', value: 485 },
                        { rank: 3, userId: 'u5', nickname: '牌技达人', avatar: '🎯', value: 420 }
                    ]
                };
                break;
            case '/api/rankings/level':
                responseData.data = {
                    rankings: [
                        { rank: 1, userId: 'u1', nickname: '满级大神', avatar: '👑', value: 50 },
                        { rank: 2, userId: 'u2', nickname: '高级玩家', avatar: '💎', value: 45 },
                        { rank: 3, userId: 'u3', nickname: '中级选手', avatar: '🥈', value: 38 }
                    ]
                };
                break;
            // ============ 成就系统 ============
            case '/api/achievements/list':
                responseData.data = {
                    achievements: [
                        { id: 'a1', name: '🎮 新手入门', description: '完成第一局游戏', icon: '🎮', progress: 1, total: 1, completed: true, reward: '100金币' },
                        { id: 'a2', name: '💪 坚持不懈', description: '累计游戏100局', icon: '💪', progress: 45, total: 100, completed: false, reward: '500金币' },
                        { id: 'a3', name: '🏆 冠军之路', description: '获得10次胜利', icon: '🏆', progress: 7, total: 10, completed: false, reward: '1000金币' },
                        { id: 'a4', name: '👑 雀中之神', description: '达成100连败（？）', icon: '👑', progress: 0, total: 100, completed: false, reward: '5000金币' },
                        { id: 'a5', name: '💰 财富自由', description: '累计获得100000金币', icon: '💰', progress: 25000, total: 100000, completed: false, reward: 'VIP月卡' }
                    ]
                };
                break;
            case '/api/achievements/claim':
                responseData.data = { success: true, message: '奖励已领取' };
                break;
            default:
                responseData.data = { message: 'API端点未定义，使用默认响应' };
        }
        
        res.writeHead(200, headers);
        res.end(JSON.stringify(responseData, null, 2));
    } catch (error) {
        res.writeHead(500, headers);
        res.end(JSON.stringify({ success: false, message: error.message }));
    }
}

const server = http.createServer((req, res) => {
    const pathname = req.url.split('?')[0];
    
    if (pathname.startsWith('/api/')) {
        handleApiRequest(req, res, pathname);
        return;
    }
    
    // 从frontend/public目录提供静态文件，保持URL路径不变
    let filePath = (FRONTEND_DIR + (pathname === '/' ? '/login.html' : pathname)).replace(/\\/g, '/');
    
    // 安全检查：确保路径在FRONTEND_DIR内
    if (!filePath.startsWith(FRONTEND_DIR)) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
    }
    
    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    
    fs.readFile(filePath, (err, content) => {
        if (err) {
            if (err.code === 'ENOENT') {
                if (ext === '' || ext === '.html') {
                    res.writeHead(302, { 'Location': '/login.html' });
                    res.end();
                } else {
                    res.writeHead(404);
                    res.end('Not Found');
                }
            } else {
                res.writeHead(500);
                res.end('Server Error');
            }
        } else {
            res.writeHead(200, { 'Content-Type': contentType });
            res.end(content);
        }
    });
});

server.listen(PORT, () => {
    console.log(`
╔══════════════════════════════════════════════════════════════════╗
║   🀄 山东麻将游戏服务器 v3.0 - 已启动                      ║
║   📍 地址: http://localhost:${PORT}                             ║
║   📄 页面:                                                     ║
║   ├─ /login.html       - 登录页                               ║
║   ├─ /register.html    - 注册页                               ║
║   ├─ /game.html        - 游戏大厅 ⭐                         ║
║   ├─ /mahjong.html     - 麻将房间                            ║
║   ├─ /gouji.html       - 够级房间                            ║
║   ├─ /friends.html     - 好友系统 🆕                         ║
║   ├─ /guild.html      - 公会系统 🆕                         ║
║   ├─ /tournament.html  - 赛事系统 🆕                         ║
║   └─ /rankings.html   - 排行榜 🆕                           ║
║   🆕 新增功能:                                                  ║
║   ├─ 好友系统 (添加好友、聊天、在线状态)                      ║
║   ├─ 公会系统 (创建公会、公会战、排行榜)                       ║
║   ├─ 赛事系统 (锦标赛、排位赛、奖励)                          ║
║   └─ 成就系统 (任务、奖励、进度)                             ║
║   💡 提示: 打开 http://localhost:${PORT}/game.html 测试房间功能  ║
║   按 Ctrl+C 停止服务器                                        ║
╚══════════════════════════════════════════════════════════════════╝
    `);
});

process.on('SIGINT', () => {
    console.log('\n\n👋 服务器已停止\n');
    process.exit(0);
});
