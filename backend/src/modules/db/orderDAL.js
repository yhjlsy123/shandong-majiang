const { query } = require('../../config/database');

/**
 * 订单数据访问层 (Order DAL)
 */
const orderDAL = {
  /**
   * 创建订单
   */
  async create(orderData) {
    const sql = `
      INSERT INTO orders (user_id, type, package_id, package_name, amount, coins, bonus, payment_method, status)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *
    `;
    const values = [
      orderData.userId,
      orderData.type,
      orderData.packageId || null,
      orderData.packageName || null,
      orderData.amount,
      orderData.coins || 0,
      orderData.bonus || 0,
      orderData.paymentMethod || 'qrcode',
      orderData.status || 'pending'
    ];
    const result = await query(sql, values);
    return result.rows[0];
  },

  /**
   * 根据ID查找订单
   */
  async findById(id) {
    const sql = 'SELECT * FROM orders WHERE id = $1';
    const result = await query(sql, [id]);
    return result.rows[0] || null;
  },

  /**
   * 根据用户ID获取订单列表
   */
  async findByUserId(userId, limit = 50) {
    const sql = `
      SELECT id, user_id, type, package_name, amount, coins, bonus, 
             payment_method, status, created_at, paid_at
      FROM orders 
      WHERE user_id = $1
      ORDER BY created_at DESC
      LIMIT $2
    `;
    const result = await query(sql, [userId, limit]);
    return result.rows;
  },

  /**
   * 更新订单状态
   */
  async updateStatus(orderId, status, paidAt = null) {
    let sql, values;
    if (paidAt) {
      sql = 'UPDATE orders SET status = $1, paid_at = $2 WHERE id = $3 RETURNING *';
      values = [status, paidAt, orderId];
    } else {
      sql = 'UPDATE orders SET status = $1 WHERE id = $2 RETURNING *';
      values = [status, orderId];
    }
    const result = await query(sql, values);
    return result.rows[0];
  },

  /**
   * 获取用户的待支付订单
   */
  async findPendingByUserId(userId) {
    const sql = `
      SELECT * FROM orders 
      WHERE user_id = $1 AND status = 'pending'
      ORDER BY created_at DESC
    `;
    const result = await query(sql, [userId]);
    return result.rows;
  },

  /**
   * 获取订单统计
   */
  async getStats(userId) {
    const sql = `
      SELECT 
        COUNT(*) as total_orders,
        COUNT(CASE WHEN status = 'completed' THEN 1 END) as completed_orders,
        COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending_orders,
        SUM(CASE WHEN status = 'completed' THEN amount ELSE 0 END) as total_amount
      FROM orders 
      WHERE user_id = $1
    `;
    const result = await query(sql, [userId]);
    return result.rows[0];
  }
};

module.exports = orderDAL;
