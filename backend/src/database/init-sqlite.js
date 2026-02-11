/**
 * 数据库Schema创建脚本 - SQLite版本
 */

const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');

const DB_PATH = path.join(__dirname, '..', '..', '..', 'database', 'shandong-majiang.db');

console.log('🔄 创建数据库Schema...');
console.log('数据库路径:', DB_PATH);
console.log();

// 确保目录存在
const dbDir = path.dirname(DB_PATH);
if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
    console.log('✅ 创建数据库目录:', dbDir);
}

// 连接数据库
const db = new Database(DB_PATH);
console.log('✅ 数据库连接成功');
console.log();

// 启用外键约束
db.pragma('foreign_keys = ON');

try {
    // ==================== 创建表 ====================
    console.log('🔄 创建数据表...');
    
    // 用户表
    db.exec(`
        CREATE TABLE IF NOT EXISTS users (
            id TEXT PRIMARY KEY,
            username TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            password_salt TEXT NOT NULL,
            phone TEXT UNIQUE,
            email TEXT UNIQUE,
            avatar TEXT DEFAULT 'default_avatar.png',
            balance INTEGER DEFAULT 0,
            coins INTEGER DEFAULT 0,
            level TEXT DEFAULT 'normal',
            vip_level TEXT DEFAULT 'none',
            vip_expiry DATETIME,
            score INTEGER DEFAULT 1000,
            games_played INTEGER DEFAULT 0,
            win_rate REAL DEFAULT 0,
            invite_code TEXT,
            achievements TEXT DEFAULT '[]',
            tiles TEXT DEFAULT '[]',
            status TEXT DEFAULT 'active',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            last_login_at DATETIME
        )
    `);
    
    // 游戏记录表
    db.exec(`
        CREATE TABLE IF NOT EXISTS game_records (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id TEXT NOT NULL,
            game_type TEXT NOT NULL,
            room_id TEXT,
            score INTEGER DEFAULT 0,
            win INTEGER DEFAULT 0,
            rank INTEGER,
            details TEXT DEFAULT '{}',
            played_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id)
        )
    `);
    
    // 订单表
    db.exec(`
        CREATE TABLE IF NOT EXISTS orders (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            type TEXT NOT NULL,
            package_id TEXT,
            package_name TEXT,
            amount REAL NOT NULL,
            coins INTEGER DEFAULT 0,
            bonus INTEGER DEFAULT 0,
            status TEXT DEFAULT 'pending',
            payment_method TEXT,
            payment_proof TEXT,
            paid_at DATETIME,
            confirmed_at DATETIME,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id)
        )
    `);
    
    // 好友关系表
    db.exec(`
        CREATE TABLE IF NOT EXISTS friendships (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id TEXT NOT NULL,
            friend_id TEXT NOT NULL,
            status TEXT DEFAULT 'pending',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id),
            FOREIGN KEY (friend_id) REFERENCES users(id),
            UNIQUE(user_id, friend_id)
        )
    `);
    
    // 公会表
    db.exec(`
        CREATE TABLE IF NOT EXISTS guilds (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL UNIQUE,
            description TEXT,
            icon TEXT DEFAULT 'default_guild.png',
            leader_id TEXT NOT NULL,
            member_count INTEGER DEFAULT 1,
            max_members INTEGER DEFAULT 50,
            contribution_pool INTEGER DEFAULT 0,
            status TEXT DEFAULT 'active',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (leader_id) REFERENCES users(id)
        )
    `);
    
    // 公会成员表
    db.exec(`
        CREATE TABLE IF NOT EXISTS guild_members (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            guild_id TEXT NOT NULL,
            user_id TEXT NOT NULL,
            role TEXT DEFAULT 'member',
            contribution INTEGER DEFAULT 0,
            joined_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (guild_id) REFERENCES guilds(id),
            FOREIGN KEY (user_id) REFERENCES users(id),
            UNIQUE(guild_id, user_id)
        )
    `);
    
    // 房间表
    db.exec(`
        CREATE TABLE IF NOT EXISTS rooms (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            type TEXT NOT NULL,
            game_type TEXT NOT NULL,
            status TEXT DEFAULT 'waiting',
            max_players INTEGER DEFAULT 4,
            current_players INTEGER DEFAULT 0,
            creator_id TEXT,
            bet_amount INTEGER DEFAULT 0,
            level_required TEXT DEFAULT 'normal',
            password TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);
    
    // 房间玩家表
    db.exec(`
        CREATE TABLE IF NOT EXISTS room_players (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            room_id TEXT NOT NULL,
            user_id TEXT NOT NULL,
            seat_position INTEGER,
            status TEXT DEFAULT 'waiting',
            score INTEGER DEFAULT 0,
            joined_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (room_id) REFERENCES rooms(id),
            FOREIGN KEY (user_id) REFERENCES users(id),
            UNIQUE(room_id, user_id)
        )
    `);
    
    // 赛事表
    db.exec(`
        CREATE TABLE IF NOT EXISTS tournaments (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            description TEXT,
            game_type TEXT NOT NULL,
            status TEXT DEFAULT 'registration',
            max_participants INTEGER DEFAULT 64,
            current_participants INTEGER DEFAULT 0,
            entry_fee INTEGER DEFAULT 0,
            prize_pool INTEGER DEFAULT 0,
            start_time DATETIME,
            end_time DATETIME,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);
    
    // 赛事报名表
    db.exec(`
        CREATE TABLE IF NOT EXISTS tournament_participants (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            tournament_id TEXT NOT NULL,
            user_id TEXT NOT NULL,
            status TEXT DEFAULT 'registered',
            score INTEGER DEFAULT 0,
            rank INTEGER,
            registered_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (tournament_id) REFERENCES tournaments(id),
            FOREIGN KEY (user_id) REFERENCES users(id),
            UNIQUE(tournament_id, user_id)
        )
    `);

    // 赛事奖励表
    db.exec(`
        CREATE TABLE IF NOT EXISTS tournament_prizes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            tournament_id TEXT NOT NULL,
            user_id TEXT NOT NULL,
            prize INTEGER DEFAULT 0,
            rank INTEGER,
            claimed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (tournament_id) REFERENCES tournaments(id),
            FOREIGN KEY (user_id) REFERENCES users(id),
            UNIQUE(tournament_id, user_id)
        )
    `);

    // 好友私聊消息表
    db.exec(`
        CREATE TABLE IF NOT EXISTS private_messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            sender_id TEXT NOT NULL,
            receiver_id TEXT NOT NULL,
            message TEXT NOT NULL,
            type TEXT DEFAULT 'text',
            is_read INTEGER DEFAULT 0,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (sender_id) REFERENCES users(id),
            FOREIGN KEY (receiver_id) REFERENCES users(id)
        )
    `);

    // 公会聊天消息表
    db.exec(`
        CREATE TABLE IF NOT EXISTS guild_chat_messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            guild_id TEXT NOT NULL,
            sender_id TEXT NOT NULL,
            message TEXT NOT NULL,
            type TEXT DEFAULT 'text',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (guild_id) REFERENCES guilds(id),
            FOREIGN KEY (sender_id) REFERENCES users(id)
        )
    `);

    // 游戏录像回放表
    db.exec(`
        CREATE TABLE IF NOT EXISTS game_recordings (
            id TEXT PRIMARY KEY,
            game_type TEXT NOT NULL,
            room_id TEXT,
            recording_data TEXT NOT NULL,
            duration INTEGER DEFAULT 0,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);

    // 管理员操作日志表
    db.exec(`
        CREATE TABLE IF NOT EXISTS admin_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            admin_id TEXT NOT NULL,
            action TEXT NOT NULL,
            target_type TEXT,
            target_id TEXT,
            details TEXT,
            ip_address TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (admin_id) REFERENCES users(id)
        )
    `);

    // 够级游戏状态表
    db.exec(`
        CREATE TABLE IF NOT EXISTS gouji_games (
            id TEXT PRIMARY KEY,
            room_id TEXT NOT NULL,
            status TEXT DEFAULT 'waiting',
            current_player_id TEXT,
            deck TEXT DEFAULT '[]',
            discard_pile TEXT DEFAULT '[]',
            current_turn INTEGER DEFAULT 1,
            round INTEGER DEFAULT 1,
            federal_a_score INTEGER DEFAULT 0,
            federal_b_score INTEGER DEFAULT 0,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);
    
    // 够级玩家手牌表
    db.exec(`
        CREATE TABLE IF NOT EXISTS gouji_players (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            game_id TEXT NOT NULL,
            user_id TEXT NOT NULL,
            hand TEXT DEFAULT '[]',
            cards_played TEXT DEFAULT '[]',
            status TEXT DEFAULT 'waiting',
            is_revolution INTEGER DEFAULT 0,
            score INTEGER DEFAULT 0,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (game_id) REFERENCES gouji_games(id),
            FOREIGN KEY (user_id) REFERENCES users(id)
        )
    `);
    
    // 麻将游戏状态表
    db.exec(`
        CREATE TABLE IF NOT EXISTS mahjong_games (
            id TEXT PRIMARY KEY,
            room_id TEXT NOT NULL,
            status TEXT DEFAULT 'waiting',
            current_player_id TEXT,
            deck TEXT DEFAULT '[]',
            discard_pile TEXT DEFAULT '[]',
            river TEXT DEFAULT '[]',
            current_turn INTEGER DEFAULT 1,
            dealer INTEGER DEFAULT 1,
            remaining_tiles INTEGER DEFAULT 136,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);
    
    // 麻将玩家手牌表
    db.exec(`
        CREATE TABLE IF NOT EXISTS mahjong_players (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            game_id TEXT NOT NULL,
            user_id TEXT NOT NULL,
            hand TEXT DEFAULT '[]',
            discarded TEXT DEFAULT '[]',
            melds TEXT DEFAULT '[]',
            status TEXT DEFAULT 'waiting',
            score INTEGER DEFAULT 0,
            is_dealer INTEGER DEFAULT 0,
            has_melded INTEGER DEFAULT 0,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (game_id) REFERENCES mahjong_games(id),
            FOREIGN KEY (user_id) REFERENCES users(id)
        )
    `);
    
    console.log('✅ 所有表创建成功');
    console.log();
    
    // 验证表创建
    const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all();
    console.log('已创建的表:');
    for (const table of tables) {
        console.log('  -', table.name);
    }
    console.log();
    
    // ==================== 插入测试数据 ====================
    console.log('🔄 插入测试数据...');
    
    // 检查是否已有测试用户
    const existingUser = db.prepare("SELECT id FROM users WHERE id = ?").get('user_001');
    
    if (!existingUser) {
        // 插入测试用户
        db.prepare(`
            INSERT INTO users (id, username, password_hash, password_salt, phone, email, balance, coins, level, vip_level, score, games_played, win_rate, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
            'user_001',
            '测试玩家',
            'password123',
            'salt123',
            '13800138000',
            'test@example.com',
            15000,
            2500,
            'normal',
            'vip',
            15000,
            328,
            0.42,
            'active'
        );
        
        db.prepare(`
            INSERT INTO users (id, username, password_hash, password_salt, phone, email, balance, coins, level, vip_level, score, games_played, win_rate, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
            'user_002',
            '普通玩家',
            'password123',
            'salt123',
            '13900139000',
            'player2@example.com',
            5000,
            100,
            'normal',
            'none',
            5000,
            50,
            0.35,
            'active'
        );
        
        db.prepare(`
            INSERT INTO users (id, username, password_hash, password_salt, phone, email, balance, coins, level, vip_level, score, games_played, win_rate, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
            'user_003',
            'VIP会员',
            'password123',
            'salt123',
            '13700137000',
            'vip@example.com',
            50000,
            5000,
            'normal',
            'svip',
            25000,
            150,
            0.55,
            'active'
        );
        
        console.log('✅ 插入3个测试用户');
        
        // 插入测试游戏记录
        const gameTypes = ['gouji', 'majiang'];
        for (let i = 0; i < 10; i++) {
            const gameType = gameTypes[Math.floor(Math.random() * gameTypes.length)];
            const score = Math.floor(Math.random() * 5000);
            const win = Math.random() > 0.5;
            const rank = Math.floor(Math.random() * 4) + 1;
            
            db.prepare(`
                INSERT INTO game_records (user_id, game_type, room_id, score, win, rank, details)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            `).run(
                'user_001',
                gameType,
                `room_${i}`,
                score,
                win ? 1 : 0,
                rank,
                JSON.stringify({ duration: `${Math.floor(Math.random() * 30)}:${Math.floor(Math.random() * 60).toString().padStart(2, '0')}` })
            );
        }
        
        console.log('✅ 插入10条测试游戏记录');
        
        // 插入测试订单
        const orderTypes = ['coins', 'vip'];
        const orderStatuses = ['pending', 'paid', 'confirmed'];
        
        for (let i = 0; i < 5; i++) {
            const type = orderTypes[Math.floor(Math.random() * orderTypes.length)];
            const status = orderStatuses[Math.floor(Math.random() * orderStatuses.length)];
            
            db.prepare(`
                INSERT INTO orders (id, user_id, type, package_id, package_name, amount, coins, status)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            `).run(
                `order_${i}_${Date.now()}`,
                'user_001',
                type,
                type === 'coins' ? 'coins_1000' : 'vip_month',
                type === 'coins' ? '1000金币' : 'VIP月卡',
                type === 'coins' ? 8 : 30,
                type === 'coins' ? 1050 : 0,
                status
            );
        }
        
        console.log('✅ 插入5条测试订单');
        
    } else {
        console.log('ℹ️  测试数据已存在，跳过插入');
    }
    
    // 关闭数据库
    db.close();
    
    console.log();
    console.log('='.repeat(60));
    console.log('🎉 数据库Schema创建完成!');
    console.log('='.repeat(60));
    console.log();
    console.log('数据库文件:', DB_PATH);
    console.log('表数量:', tables.length);
    console.log();
    console.log('下一步:');
    console.log('1. 运行数据查询测试: node test.js');
    console.log('2. 启动服务器: cd ../../ && node ../../server.js');
    console.log();
    
} catch (error) {
    console.error('❌ Schema创建失败:', error);
    db.close();
    process.exit(1);
}
