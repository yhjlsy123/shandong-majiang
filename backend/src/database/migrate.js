const fs = require('fs');
const path = require('path');
const { query, getClient } = require('../config/database');

/**
 * 数据迁移工具
 */
const migrate = {
  /**
   * 执行Schema创建
   */
  async runSchema() {
    console.log('🔄 执行数据库Schema创建...');
    const schemaPath = path.join(__dirname, 'schema.sql');
    const schema = fs.readFileSync(schemaPath, 'utf8');
    
    // 分割SQL语句并逐条执行
    const statements = schema.split(';').filter(s => s.trim());
    
    for (const statement of statements) {
      if (statement.trim()) {
        try {
          await query(statement + ';');
        } catch (error) {
          // 忽略"已存在"错误
          if (!error.message.includes('already exists')) {
            console.warn('⚠️  Schema执行警告:', error.message);
          }
        }
      }
    }
    
    console.log('✅ 数据库Schema创建完成');
  },

  /**
   * 从内存数据库迁移到PostgreSQL
   */
  async migrateFromMemory(memoryDB) {
    console.log('🔄 开始数据迁移...');
    const client = await getClient();
    
    try {
      await client.query('BEGIN');
      
      // 迁移用户
      let userCount = 0;
      for (const user of memoryDB.users || []) {
        try {
          await client.query(`
            INSERT INTO users (id, username, password_hash, password_salt, phone, email, 
              balance, coins, level, score, games_played, win_rate, invite_code, created_at)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
            ON CONFLICT (id) DO NOTHING
          `, [
            user.id,
            user.username,
            user.password,
            user.passwordSalt || 'legacy',
            user.phone || null,
            user.email || null,
            user.balance || 0,
            user.coins || 0,
            user.level || 'normal',
            user.score || 1000,
            user.gamesPlayed || 0,
            user.winRate || 0,
            user.inviteCode || null,
            user.createdAt || new Date().toISOString()
          ]);
          userCount++;
        } catch (error) {
          console.warn(`⚠️  用户 ${user.username} 迁移失败:`, error.message);
        }
      }
      console.log(`✅ 迁移了 ${userCount} 个用户`);

      // 迁移订单
      let orderCount = 0;
      for (const order of memoryDB.orders || []) {
        try {
          await client.query(`
            INSERT INTO orders (id, user_id, type, package_id, package_name, amount, 
              coins, status, created_at)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
            ON CONFLICT (id) DO NOTHING
          `, [
            order.id,
            order.userId,
            order.type || 'coins',
            order.packageId || null,
            order.package?.name || null,
            order.amount || 0,
            order.virtualCurrency || 0,
            order.status || 'pending',
            order.createdAt || new Date().toISOString()
          ]);
          orderCount++;
        } catch (error) {
          console.warn(`⚠️  订单 ${order.id} 迁移失败:`, error.message);
        }
      }
      console.log(`✅ 迁移了 ${orderCount} 个订单`);

      await client.query('COMMIT');
      console.log('✅ 数据迁移完成');
      
      return { users: userCount, orders: orderCount };
    } catch (error) {
      await client.query('ROLLBACK');
      console.error('❌ 数据迁移失败:', error);
      throw error;
    } finally {
      client.release();
    }
  },

  /**
   * 检查数据库是否已初始化
   */
  async isInitialized() {
    try {
      const result = await query(`
        SELECT EXISTS (
          SELECT FROM information_schema.tables 
          WHERE table_name = 'users'
        )
      `);
      return result.rows[0].exists;
    } catch (error) {
      return false;
    }
  },

  /**
   * 重置数据库（危险操作！）
   */
  async reset() {
    console.log('⚠️  正在重置数据库...');
    const tables = ['invites', 'orders', 'games', 'rooms', 'users'];
    
    for (const table of tables) {
      try {
        await query(`DROP TABLE IF EXISTS ${table} CASCADE`);
        console.log(`  已删除表: ${table}`);
      } catch (error) {
        console.warn(`  删除表 ${table} 失败:`, error.message);
      }
    }
    
    console.log('✅ 数据库重置完成');
  }
};

module.exports = migrate;
