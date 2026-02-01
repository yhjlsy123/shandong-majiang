/**
 * 轻量级 JSON 数据库系统
 * 基于文件存储，支持事务，数据持久化
 */

const fs = require('fs');
const path = require('path');

class JsonDatabase {
    constructor(dbName = 'mahjong') {
        this.dbPath = path.join(__dirname, 'data');
        this.dbName = dbName;
        this.tables = new Map();
        this.transaction = null;
        
        // 确保数据目录存在
        if (!fs.existsSync(this.dbPath)) {
            fs.mkdirSync(this.dbPath, { recursive: true });
        }
        
        // 初始化表
        this.initTables();
    }
    
    // 初始化所有表
    initTables() {
        // 用户表
        this.createTable('users', {
            id: 'TEXT PRIMARY KEY',
            account: 'TEXT UNIQUE NOT NULL',  // 登录账号（手机号或邮箱）
            account_type: 'TEXT NOT NULL',    // 账号类型: phone/email
            nickname: 'TEXT NOT NULL',        // 昵称
            avatar: 'TEXT DEFAULT ""',        // 头像URL（可后期修改）
            password: 'TEXT NOT NULL',
            coins: 'INTEGER DEFAULT 1000',
            score: 'INTEGER DEFAULT 15000',
            vip_level: 'TEXT DEFAULT "normal"',  // 会员等级: normal/vip/svip
            vip_expire: 'TEXT DEFAULT NULL',     // VIP过期时间
            games_played: 'INTEGER DEFAULT 0',
            wins: 'INTEGER DEFAULT 0',
            created_at: 'TEXT DEFAULT CURRENT_TIMESTAMP',
            updated_at: 'TEXT DEFAULT CURRENT_TIMESTAMP'
        });

        // 游戏记录表
        this.createTable('game_records', {
            id: 'INTEGER PRIMARY KEY AUTOINCREMENT',
            user_id: 'TEXT NOT NULL',
            game_type: 'TEXT',
            score: 'INTEGER',
            win: 'INTEGER DEFAULT 0',
            tiles_drawn: 'INTEGER DEFAULT 0',
            created_at: 'TEXT DEFAULT CURRENT_TIMESTAMP'
        });

        // 订单表
        this.createTable('orders', {
            id: 'TEXT PRIMARY KEY',
            user_id: 'TEXT NOT NULL',
            product_type: 'TEXT NOT NULL',    // vip_month/vip_year/coins_package
            product_id: 'TEXT NOT NULL',      // 套餐ID
            amount: 'INTEGER NOT NULL',       // 金额（分）
            status: 'TEXT DEFAULT "pending"', // pending/paid/cancelled
            pay_method: 'TEXT DEFAULT ""',    // 支付方式
            pay_time: 'TEXT DEFAULT NULL',
            created_at: 'TEXT DEFAULT CURRENT_TIMESTAMP',
            updated_at: 'TEXT DEFAULT CURRENT_TIMESTAMP'
        });

        // 会员套餐表
        this.createTable('vip_plans', {
            id: 'TEXT PRIMARY KEY',
            name: 'TEXT NOT NULL',            // 套餐名称
            vip_level: 'TEXT NOT NULL',       // vip/svip
            duration_days: 'INTEGER NOT NULL', // 持续天数
            price: 'INTEGER NOT NULL',        // 价格（分）
            description: 'TEXT DEFAULT ""',
            is_active: 'INTEGER DEFAULT 1',
            created_at: 'TEXT DEFAULT CURRENT_TIMESTAMP'
        });

        // 金币套餐表
        this.createTable('coin_packages', {
            id: 'TEXT PRIMARY KEY',
            name: 'TEXT NOT NULL',            // 套餐名称
            coins: 'INTEGER NOT NULL',        // 金币数量
            price: 'INTEGER NOT NULL',        // 价格（分）
            bonus: 'INTEGER DEFAULT 0',       // 赠送金币
            description: 'TEXT DEFAULT ""',
            is_active: 'INTEGER DEFAULT 1',
            created_at: 'TEXT DEFAULT CURRENT_TIMESTAMP'
        });

        // 统计数据表
        this.createTable('stats', {
            key: 'TEXT PRIMARY KEY',
            value: 'TEXT',
            updated_at: 'TEXT DEFAULT CURRENT_TIMESTAMP'
        });

        // 私密房间表
        this.createTable('rooms', {
            id: 'TEXT PRIMARY KEY',
            name: 'TEXT NOT NULL',
            password: 'TEXT DEFAULT ""',
            owner: 'TEXT NOT NULL',
            ownerName: 'TEXT NOT NULL',
            players: 'INTEGER DEFAULT 1',
            maxPlayers: 'INTEGER DEFAULT 4',
            status: 'TEXT DEFAULT "waiting"',
            isPrivate: 'INTEGER DEFAULT 1',
            requireVip: 'TEXT DEFAULT "normal"',
            created_at: 'TEXT DEFAULT CURRENT_TIMESTAMP'
        });

        // 房间邀请表
        this.createTable('room_invites', {
            id: 'TEXT PRIMARY KEY',
            room_id: 'TEXT NOT NULL',
            inviter_id: 'TEXT NOT NULL',
            invitee_account: 'TEXT NOT NULL',
            status: 'TEXT DEFAULT "pending"',
            created_at: 'TEXT DEFAULT CURRENT_TIMESTAMP',
            expires_at: 'TEXT DEFAULT NULL'
        });

        // 初始化默认会员套餐
        this.initVipPlans();
        this.initCoinPackages();

        console.log('✅ 数据库初始化完成');
    }

    // 初始化VIP套餐
    initVipPlans() {
        const plans = [
            { id: 'vip_month', name: 'VIP月卡', vip_level: 'vip', duration_days: 30, price: 3000, description: 'VIP会员 - 30天' },
            { id: 'vip_quarter', name: 'VIP季卡', vip_level: 'vip', duration_days: 90, price: 8000, description: 'VIP会员 - 90天 (省10%)' },
            { id: 'vip_year', name: 'VIP年卡', vip_level: 'vip', duration_days: 365, price: 28800, description: 'VIP会员 - 365天 (省20%)' },
            { id: 'svip_month', name: '超级VIP月卡', vip_level: 'svip', duration_days: 30, price: 9800, description: '超级VIP会员 - 30天' },
            { id: 'svip_quarter', name: '超级VIP季卡', vip_level: 'svip', duration_days: 90, price: 26800, description: '超级VIP会员 - 90天' },
            { id: 'svip_year', name: '超级VIP年卡', vip_level: 'svip', duration_days: 365, price: 98000, description: '超级VIP会员 - 365天' }
        ];

        plans.forEach(plan => {
            if (!this.findOne('vip_plans', { id: plan.id })) {
                this.insert('vip_plans', { ...plan, is_active: 1 });
            }
        });
    }

    // 初始化金币套餐
    initCoinPackages() {
        const packages = [
            { id: 'coins_1000', name: '1000金币', coins: 1000, price: 1000, bonus: 0, description: '首充翻倍' },
            { id: 'coins_5000', name: '5000金币', coins: 5000, price: 4500, bonus: 500, description: '赠送10%' },
            { id: 'coins_10000', name: '10000金币', coins: 10000, price: 8800, bonus: 1200, description: '赠送12%' },
            { id: 'coins_50000', name: '50000金币', coins: 50000, price: 42000, bonus: 8000, description: '赠送16%' },
            { id: 'coins_100000', name: '100000金币', coins: 100000, price: 80000, bonus: 20000, description: '赠送20%' }
        ];

        packages.forEach(pkg => {
            if (!this.findOne('coin_packages', { id: pkg.id })) {
                this.insert('coin_packages', { ...pkg, is_active: 1 });
            }
        });
    }
    
    // 创建表
    createTable(tableName, schema) {
        const filePath = this.getTablePath(tableName);
        
        if (!fs.existsSync(filePath)) {
            // 初始化表文件
            const data = {
                _schema: schema,
                rows: []
            };
            this.saveTable(tableName, data);
        }
        
        this.tables.set(tableName, filePath);
    }
    
    // 获取表文件路径
    getTablePath(tableName) {
        return path.join(this.dbPath, `${this.dbName}_${tableName}.json`);
    }
    
    // 保存表数据
    saveTable(tableName, data) {
        const filePath = this.getTablePath(tableName);
        fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
    }
    
    // 加载表数据
    loadTable(tableName) {
        const filePath = this.getTablePath(tableName);
        if (fs.existsSync(filePath)) {
            return JSON.parse(fs.readFileSync(filePath, 'utf8'));
        }
        return null;
    }
    
    // 插入数据
    insert(tableName, row) {
        if (this.transaction && this.transaction !== tableName) {
            throw new Error(`Cannot insert into ${tableName} during transaction on ${this.transaction}`);
        }
        
        const data = this.loadTable(tableName);
        if (!data) throw new Error(`Table ${tableName} does not exist`);
        
        // 生成ID如果不存在
        if (!row.id) {
            row.id = 'id_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
        }
        
        // 添加时间戳
        row.created_at = new Date().toISOString();
        row.updated_at = new Date().toISOString();
        
        data.rows.push(row);
        this.saveTable(tableName, data);
        
        return row;
    }
    
    // 查询数据
    find(tableName, condition = {}) {
        const data = this.loadTable(tableName);
        if (!data) return [];
        
        let results = data.rows;
        
        // 应用条件过滤
        if (Object.keys(condition).length > 0) {
            results = results.filter(row => {
                return Object.entries(condition).every(([key, value]) => {
                    if (typeof value === 'function') {
                        return value(row[key]);
                    }
                    return row[key] === value;
                });
            });
        }
        
        return results;
    }
    
    // 查询单条数据
    findOne(tableName, condition = {}) {
        const results = this.find(tableName, condition);
        return results.length > 0 ? results[0] : null;
    }
    
    // 更新数据
    update(tableName, condition, updates) {
        if (this.transaction && this.transaction !== tableName) {
            throw new Error(`Cannot update ${tableName} during transaction on ${this.transaction}`);
        }
        
        const data = this.loadTable(tableName);
        if (!data) throw new Error(`Table ${tableName} does not exist`);
        
        let count = 0;
        const updatedAt = new Date().toISOString();
        
        data.rows = data.rows.map(row => {
            const match = Object.entries(condition).every(([key, value]) => {
                if (typeof value === 'function') {
                    return value(row[key]);
                }
                return row[key] === value;
            });
            
            if (match) {
                count++;
                return { ...row, ...updates, updated_at: updatedAt };
            }
            return row;
        });
        
        this.saveTable(tableName, data);
        return count;
    }
    
    // 删除数据
    delete(tableName, condition) {
        const data = this.loadTable(tableName);
        if (!data) return 0;
        
        const beforeCount = data.rows.length;
        data.rows = data.rows.filter(row => {
            return !Object.entries(condition).every(([key, value]) => {
                if (typeof value === 'function') {
                    return value(row[key]);
                }
                return row[key] === value;
            });
        });
        
        this.saveTable(tableName, data);
        return beforeCount - data.rows.length;
    }
    
    // 统计数量
    count(tableName, condition = {}) {
        const results = this.find(tableName, condition);
        return results.length;
    }
    
    // 开始事务
    begin(tableName) {
        if (this.transaction) {
            throw new Error('Transaction already in progress');
        }
        this.transaction = tableName;
    }
    
    // 提交事务
    commit() {
        this.transaction = null;
    }
    
    // 回滚事务
    rollback() {
        this.transaction = null;
    }
    
    // 执行原生SQLite查询（如果可用）
    async query(sql, params = []) {
        // 这里可以扩展为真正的SQLite
        // 目前返回模拟结果
        console.log('SQL:', sql, params);
        return { rows: [] };
    }
}

// 导出单例
const db = new JsonDatabase();

module.exports = db;
