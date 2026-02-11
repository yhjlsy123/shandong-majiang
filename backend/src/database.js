/**
 * shandong-majiang 统一数据库配置模块
 * 
 * 数据库类型: SQLite (better-sqlite3)
 * 
 * 使用方法:
 * const db = require('./database');
 * db.prepare('SELECT * FROM users').all();
 */

const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');

// ==================== 配置 ====================

// 数据库类型常量
const DB_TYPE = {
    SQLITE: 'sqlite',
    POSTGRESQL: 'postgresql'
};

// 当前使用的数据库类型
const CURRENT_DB_TYPE = DB_TYPE.SQLITE;

// 数据库路径配置
function getDatabasePath() {
    // 方式1: 环境变量
    if (process.env.DB_PATH) {
        return process.env.DB_PATH;
    }
    
    // 方式2: 从项目根目录计算
    const projectRoot = findProjectRoot(__dirname);
    return path.join(projectRoot, 'database', 'shandong-majiang.db');
}

// 查找项目根目录
function findProjectRoot(startPath) {
    let currentPath = startPath;
    
    // 向上查找直到找到项目根目录（包含 database 目录）
    for (let i = 0; i < 10; i++) {
        const parentPath = path.dirname(currentPath);
        const databasePath = path.join(parentPath, 'database');
        
        if (fs.existsSync(databasePath)) {
            return parentPath;
        }
        
        if (parentPath === currentPath) {
            break;
        }
        
        currentPath = parentPath;
    }
    
    // 回退: 使用默认路径
    return path.join(__dirname, '..', '..');
}

// 数据库连接选项
const DB_OPTIONS = {
    readonly: false,
    fileMustExist: false,
    timeout: 5000
};

// ==================== 单例数据库实例 ====================

let dbInstance = null;
let dbType = CURRENT_DB_TYPE;

/**
 * 获取数据库实例（单例模式）
 */
function getDatabase() {
    if (!dbInstance) {
        const dbPath = getDatabasePath();
        
        // 确保数据库目录存在
        const dbDir = path.dirname(dbPath);
        if (!fs.existsSync(dbDir)) {
            fs.mkdirSync(dbDir, { recursive: true });
            console.log('✅ 创建数据库目录:', dbDir);
        }
        
        // 连接数据库
        dbInstance = new Database(dbPath, DB_OPTIONS);
        
        // 启用外键约束
        dbInstance.pragma('foreign_keys = ON');
        
        // 设置超时时间
        dbInstance.pragma('timeout = 5000');
        
        console.log('✅ 数据库连接成功:', dbPath);
    }
    
    return dbInstance;
}

/**
 * 关闭数据库连接
 */
function closeDatabase() {
    if (dbInstance) {
        dbInstance.close();
        dbInstance = null;
        console.log('数据库连接已关闭');
    }
}

/**
 * 重新连接数据库
 */
function reconnectDatabase() {
    closeDatabase();
    return getDatabase();
}

/**
 * 获取数据库类型
 */
function getDbType() {
    return dbType;
}

/**
 * 检查数据库是否SQLite
 */
function isSqlite() {
    return dbType === DB_TYPE.SQLITE;
}

/**
 * 检查数据库是否PostgreSQL
 */
function isPostgresql() {
    return dbType === DB_TYPE.POSTGRESQL;
}

// ==================== 统一查询接口 ====================

/**
 * 执行查询（SELECT）- 返回所有结果
 */
function queryAll(sql, params = []) {
    const db = getDatabase();
    return db.prepare(sql).all(...params);
}

/**
 * 执行查询（SELECT）- 返回单个结果
 */
function queryOne(sql, params = []) {
    const db = getDatabase();
    return db.prepare(sql).get(...params);
}

/**
 * 执行插入（INSERT）
 */
function insert(sql, params = []) {
    const db = getDatabase();
    const stmt = db.prepare(sql);
    const info = stmt.run(...params);
    return {
        success: true,
        lastInsertRowid: info.lastInsertRowid,
        changes: info.changes
    };
}

/**
 * 执行更新（UPDATE/DELETE）
 */
function update(sql, params = []) {
    const db = getDatabase();
    const stmt = db.prepare(sql);
    const info = stmt.run(...params);
    return {
        success: true,
        changes: info.changes
    };
}

/**
 * 执行事务
 */
function transaction(callback) {
    const db = getDatabase();
    return db.transaction(callback);
}

/**
 * 批量执行
 */
function exec(sql) {
    const db = getDatabase();
    db.exec(sql);
}

// ==================== 初始化数据库Schema ====================

/**
 * 初始化数据库表结构
 */
function initSchema() {
    const db = getDatabase();
    
    console.log('🔄 初始化数据库Schema...');
    
    // 启用外键约束
    db.pragma('foreign_keys = ON');
    
    // 创建表SQL
    const schema = `
        -- 用户表
        CREATE TABLE IF NOT EXISTS users (
            id TEXT PRIMARY KEY,
            username TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            password_salt TEXT NOT NULL,
            phone TEXT UNIQUE,
            email TEXT UNIQUE,
            nickname TEXT,
            avatar TEXT DEFAULT 'default_avatar.png',
            balance INTEGER DEFAULT 0,
            coins INTEGER DEFAULT 0,
            level TEXT DEFAULT 'normal',
            vip_level TEXT DEFAULT 'none',
            vip_expire_at DATETIME,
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
        );

        -- 游戏记录表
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
        );

        -- 订单表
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
        );

        -- 好友关系表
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
        );

        -- 公会表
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
        );

        -- 公会成员表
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
        );

        -- 房间表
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
        );

        -- 房间玩家表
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
        );

        -- 赛事表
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
        );

        -- 赛事报名表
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
        );

        -- 够级游戏状态表
        CREATE TABLE IF NOT EXISTS gouji_games (
            id TEXT PRIMARY KEY,
            room_id TEXT NOT NULL,
            status TEXT DEFAULT 'waiting',
            current_player_index INTEGER DEFAULT 0,
            table_cards TEXT DEFAULT '[]',
            last_play_type TEXT,
            last_play_cards TEXT DEFAULT '[]',
            current_round INTEGER DEFAULT 1,
            federal_a_score INTEGER DEFAULT 0,
            federal_b_score INTEGER DEFAULT 0,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        -- 够级玩家手牌表
        CREATE TABLE IF NOT EXISTS gouji_players (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            game_id TEXT NOT NULL,
            user_id TEXT NOT NULL,
            player_index INTEGER NOT NULL,
            cards TEXT DEFAULT '[]',
            is_closed INTEGER DEFAULT 1,
            opened_point INTEGER DEFAULT 0,
            burned_three INTEGER DEFAULT 0,
            is_revolution INTEGER DEFAULT 0,
            points INTEGER DEFAULT 0,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (game_id) REFERENCES gouji_games(id),
            FOREIGN KEY (user_id) REFERENCES users(id)
        );

        -- 麻将游戏状态表
        CREATE TABLE IF NOT EXISTS mahjong_games (
            id TEXT PRIMARY KEY,
            room_id TEXT NOT NULL,
            status TEXT DEFAULT 'waiting',
            current_player_index INTEGER DEFAULT 0,
            wall_tiles TEXT DEFAULT '[]',
            discard_pile TEXT DEFAULT '[]',
            prevailing_wind TEXT DEFAULT 'east',
            round INTEGER DEFAULT 1,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        -- 麻将玩家手牌表
        CREATE TABLE IF NOT EXISTS mahjong_players (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            game_id TEXT NOT NULL,
            user_id TEXT NOT NULL,
            player_index INTEGER NOT NULL,
            hand_tiles TEXT DEFAULT '[]',
            exposed_sets TEXT DEFAULT '[]',
            discarded_tiles TEXT DEFAULT '[]',
            is_ready INTEGER DEFAULT 0,
            seat_wind TEXT DEFAULT 'east',
            score INTEGER DEFAULT 0,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (game_id) REFERENCES mahjong_games(id),
            FOREIGN KEY (user_id) REFERENCES users(id)
        );

        -- 聊天消息表
        CREATE TABLE IF NOT EXISTS chat_messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            room_id TEXT NOT NULL,
            user_id TEXT NOT NULL,
            username TEXT NOT NULL,
            nickname TEXT,
            avatar TEXT,
            message TEXT NOT NULL,
            type TEXT DEFAULT 'text',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id)
        );

        -- 游戏动作记录表
        CREATE TABLE IF NOT EXISTS game_actions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            game_id TEXT NOT NULL,
            game_type TEXT NOT NULL,
            user_id TEXT NOT NULL,
            action_type TEXT NOT NULL,
            action_data TEXT DEFAULT '{}',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id)
        );

        -- 文件上传记录表
        CREATE TABLE IF NOT EXISTS uploads (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id TEXT NOT NULL,
            file_name TEXT NOT NULL,
            file_path TEXT NOT NULL,
            file_type TEXT NOT NULL,
            file_size INTEGER,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id)
        );
    `;
    
    // 执行Schema
    const statements = schema.split(';').filter(s => s.trim());
    for (const statement of statements) {
        if (statement.trim()) {
            try {
                db.exec(statement + ';');
            } catch (error) {
                if (!error.message.includes('already exists')) {
                    console.warn('⚠️  Schema执行警告:', error.message);
                }
            }
        }
    }
    
    // 创建索引
    const indexes = [
        'CREATE INDEX IF NOT EXISTS idx_game_records_user_id ON game_records(user_id)',
        'CREATE INDEX IF NOT EXISTS idx_game_records_game_type ON game_records(game_type)',
        'CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders(user_id)',
        'CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status)',
        'CREATE INDEX IF NOT EXISTS idx_friendships_user_id ON friendships(user_id)',
        'CREATE INDEX IF NOT EXISTS idx_rooms_status ON rooms(status)',
        'CREATE INDEX IF NOT EXISTS idx_tournament_participants_tournament_id ON tournament_participants(tournament_id)',
        'CREATE INDEX IF NOT EXISTS idx_chat_messages_room_id ON chat_messages(room_id)',
        'CREATE INDEX IF NOT EXISTS idx_chat_messages_created_at ON chat_messages(created_at)',
        'CREATE INDEX IF NOT EXISTS idx_game_actions_game_id ON game_actions(game_id)',
        'CREATE INDEX IF NOT EXISTS idx_uploads_user_id ON uploads(user_id)'
    ];
    
    for (const indexSql of indexes) {
        try {
            db.exec(indexSql);
        } catch (error) {
            // 忽略索引已存在错误
        }
    }
    
    console.log('✅ 数据库Schema初始化完成');
    
    return true;
}

/**
 * 检查数据库是否已初始化
 */
function isInitialized() {
    const db = getDatabase();
    try {
        const result = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='users'").get();
        return !!result;
    } catch {
        return false;
    }
}

/**
 * 获取数据库信息
 */
function getDatabaseInfo() {
    const dbPath = getDatabasePath();
    const db = getDatabase();
    
    const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all();
    const size = fs.statSync(dbPath).size;
    
    return {
        path: dbPath,
        type: dbType,
        tables: tables.map(t => t.name),
        size: size,
        sizeFormatted: formatBytes(size)
    };
}

/**
 * 格式化字节大小
 */
function formatBytes(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// ==================== 导出 ====================

module.exports = {
    // 配置
    DB_TYPE,
    CURRENT_DB_TYPE,
    getDatabasePath,
    getDbType,
    isSqlite,
    isPostgresql,
    
    // 连接管理
    getDatabase,
    closeDatabase,
    reconnectDatabase,
    
    // 查询接口
    queryAll,
    queryOne,
    insert,
    update,
    transaction,
    exec,
    
    // Schema管理
    initSchema,
    isInitialized,
    getDatabaseInfo
};
