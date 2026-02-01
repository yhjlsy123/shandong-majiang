import { Pool } from 'pg';
import { 
  PaymentQRCode, 
  RechargeOrder, 
  CoinTransaction, 
  AutoMatchRule,
  PaymentRecognitionLog,
  CreateRechargeOrderRequest,
  PaymentConfig,
  UserRechargeStats,
  AdminPaymentStats,
  AutoMatchResult,
  PaymentError
} from '../types/payment';

export class PaymentService {
  private pool: Pool;
  private config: PaymentConfig;

  constructor() {
    this.pool = new Pool({
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '5432'),
      database: process.env.DB_NAME || 'majiang_game',
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || 'password',
      max: 20,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 2000,
    });

    this.config = {
      defaultExchangeRate: 100, // 1元=100虚拟币
      orderExpireMinutes: 30, // 30分钟过期
      maxDailyAmount: 10000, // 每日最大充值10000元
      maxOrderAmount: 50000, // 单笔最大50000元
      minOrderAmount: 10, // 单笔最小10元
      autoConfirmEnabled: true,
      autoMatchTolerance: 0.01, // 1分钱容差
      maxPaymentProofSize: 5 * 1024 * 1024, // 5MB
      allowedImageTypes: ['image/jpeg', 'image/png', 'image/gif']
    };

    this.pool.on('connect', () => {
      console.log('支付数据库连接已建立');
    });

    this.pool.on('error', (err) => {
      console.error('支付数据库连接错误:', err);
    });
  }

  /**
   * 执行查询
   */
  private async query(text: string, params?: any[]): Promise<any> {
    const start = Date.now();
    try {
      const res = await this.pool.query(text, params);
      const duration = Date.now() - start;
      console.log('支付数据库查询执行', { text, duration, rows: res.rowCount });
      return res;
    } catch (error) {
      console.error('支付数据库查询失败:', { text, error });
      throw error;
    }
  }

  /**
   * 获取所有活跃的收款码
   */
  async getActiveQRCodes(): Promise<PaymentQRCode[]> {
    const text = `
      SELECT * FROM payment_qr_codes 
      WHERE is_active = true 
      ORDER BY priority DESC, created_at ASC
    `;
    
    try {
      const result = await this.query(text);
      return result.rows.map(row => this.mapRowToQRCode(row));
    } catch (error) {
      console.error('获取收款码失败:', error);
      throw error;
    }
  }

  /**
   * 根据ID获取收款码
   */
  async getQRCodeById(id: string): Promise<PaymentQRCode | null> {
    const text = 'SELECT * FROM payment_qr_codes WHERE id = $1 AND is_active = true';
    
    try {
      const result = await this.query(text, [id]);
      if (result.rows.length > 0) {
        return this.mapRowToQRCode(result.rows[0]);
      }
      return null;
    } catch (error) {
      console.error('获取收款码失败:', error);
      throw error;
    }
  }

  /**
   * 创建收款码（管理员功能）
   */
  async createQRCode(qrCodeData: Partial<PaymentQRCode>, createdBy: string): Promise<PaymentQRCode | null> {
    const text = `
      INSERT INTO payment_qr_codes (type, name, qr_code_url, account_number, account_holder, 
                                   min_amount, max_amount, description, priority, created_by)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING *
    `;
    
    const values = [
      qrCodeData.type,
      qrCodeData.name,
      qrCodeData.qrCodeUrl,
      qrCodeData.accountNumber,
      qrCodeData.accountHolder,
      qrCodeData.minAmount || this.config.minOrderAmount,
      qrCodeData.maxAmount || this.config.maxOrderAmount,
      qrCodeData.description,
      qrCodeData.priority || 0,
      createdBy
    ];

    try {
      const result = await this.query(text, values);
      if (result.rows.length > 0) {
        return this.mapRowToQRCode(result.rows[0]);
      }
      return null;
    } catch (error) {
      console.error('创建收款码失败:', error);
      throw error;
    }
  }

  /**
   * 更新收款码（管理员功能）
   */
  async updateQRCode(id: string, updates: Partial<PaymentQRCode>): Promise<boolean> {
    const fields = [];
    const values = [];
    let paramIndex = 1;

    // 构建动态更新语句
    if (updates.name) {
      fields.push(`name = $${paramIndex++}`);
      values.push(updates.name);
    }
    if (updates.qrCodeUrl) {
      fields.push(`qr_code_url = $${paramIndex++}`);
      values.push(updates.qrCodeUrl);
    }
    if (updates.accountNumber) {
      fields.push(`account_number = $${paramIndex++}`);
      values.push(updates.accountNumber);
    }
    if (updates.accountHolder) {
      fields.push(`account_holder = $${paramIndex++}`);
      values.push(updates.accountHolder);
    }
    if (updates.minAmount !== undefined) {
      fields.push(`min_amount = $${paramIndex++}`);
      values.push(updates.minAmount);
    }
    if (updates.maxAmount !== undefined) {
      fields.push(`max_amount = $${paramIndex++}`);
      values.push(updates.maxAmount);
    }
    if (updates.description !== undefined) {
      fields.push(`description = $${paramIndex++}`);
      values.push(updates.description);
    }
    if (updates.priority !== undefined) {
      fields.push(`priority = $${paramIndex++}`);
      values.push(updates.priority);
    }
    if (updates.isActive !== undefined) {
      fields.push(`is_active = $${paramIndex++}`);
      values.push(updates.isActive);
    }

    if (fields.length === 0) {
      return true; // 没有需要更新的字段
    }

    values.push(id);
    const text = `UPDATE payment_qr_codes SET ${fields.join(', ')} WHERE id = $${paramIndex}`;
    
    try {
      const result = await this.query(text, values);
      return result.rowCount > 0;
    } catch (error) {
      console.error('更新收款码失败:', error);
      throw error;
    }
  }

  /**
   * 创建充值订单
   */
  async createRechargeOrder(userId: string, requestData: CreateRechargeOrderRequest): Promise<RechargeOrder | null> {
    // 验证收款码
    const qrCode = await this.getQRCodeById(requestData.paymentQRCodeId);
    if (!qrCode) {
      throw new Error(PaymentError.QR_CODE_NOT_FOUND);
    }

    // 验证金额
    if (requestData.amount < qrCode.minAmount || requestData.amount > qrCode.maxAmount) {
      throw new Error(PaymentError.INVALID_AMOUNT);
    }

    // 检查每日充值限额
    const todayAmount = await this.getUserTodayRechargeAmount(userId);
    if (todayAmount + requestData.amount > this.config.maxDailyAmount) {
      throw new Error(PaymentError.INVALID_AMOUNT);
    }

    // 计算虚拟币数量
    const coins = Math.floor(requestData.amount * this.config.defaultExchangeRate);
    const expiresAt = new Date();
    expiresAt.setMinutes(expiresAt.getMinutes() + this.config.orderExpireMinutes);

    const text = `
      INSERT INTO recharge_orders (user_id, payment_qr_code_id, amount, coins, exchange_rate, 
                                  payment_method, expires_at, notes)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *
    `;
    
    const values = [
      userId,
      requestData.paymentQRCodeId,
      requestData.amount,
      coins,
      this.config.defaultExchangeRate,
      qrCode.type,
      expiresAt,
      requestData.notes
    ];

    try {
      const result = await this.query(text, values);
      if (result.rows.length > 0) {
        return this.mapRowToOrder(result.rows[0]);
      }
      return null;
    } catch (error) {
      console.error('创建充值订单失败:', error);
      throw error;
    }
  }

  /**
   * 获取用户充值订单
   */
  async getUserRechargeOrders(userId: string, status?: string, limit: number = 20, offset: number = 0): Promise<RechargeOrder[]> {
    let text = `
      SELECT * FROM recharge_orders 
      WHERE user_id = $1
    `;
    const values = [userId];

    if (status) {
      text += ` AND status = $${values.length + 1}`;
      values.push(status);
    }

    text += ` ORDER BY created_at DESC LIMIT $${values.length + 1} OFFSET $${values.length + 2}`;
    values.push(limit, offset);
    
    try {
      const result = await this.query(text, values);
      return result.rows.map(row => this.mapRowToOrder(row));
    } catch (error) {
      console.error('获取用户充值订单失败:', error);
      throw error;
    }
  }

  /**
   * 根据订单号获取订单
   */
  async getRechargeOrderById(orderId: string): Promise<RechargeOrder | null> {
    const text = 'SELECT * FROM recharge_orders WHERE id = $1';
    
    try {
      const result = await this.query(text, [orderId]);
      if (result.rows.length > 0) {
        return this.mapRowToOrder(result.rows[0]);
      }
      return null;
    } catch (error) {
      console.error('获取充值订单失败:', error);
      throw error;
    }
  }

  /**
   * 上传支付凭证
   */
  async uploadPaymentProof(orderId: string, proofUrl: string, proofData?: any): Promise<boolean> {
    const text = `
      UPDATE recharge_orders 
      SET status = 'paid', payment_proof_url = $2, payment_proof_data = $3, payment_time = CURRENT_TIMESTAMP
      WHERE id = $1 AND status = 'pending'
    `;
    
    try {
      const result = await this.query(text, [orderId, proofUrl, JSON.stringify(proofData || {})]);
      
      if (result.rowCount > 0) {
        // 如果启用了自动确认，尝试自动匹配
        if (this.config.autoConfirmEnabled && proofData) {
          await this.tryAutoConfirm(orderId, proofData);
        }
        return true;
      }
      return false;
    } catch (error) {
      console.error('上传支付凭证失败:', error);
      throw error;
    }
  }

  /**
   * 管理员确认订单
   */
  async confirmRechargeOrder(orderId: string, confirm: boolean, confirmBy: string, confirmNote?: string, actualAmount?: number): Promise<boolean> {
    const order = await this.getRechargeOrderById(orderId);
    if (!order) {
      throw new Error(PaymentError.ORDER_NOT_FOUND);
    }

    if (order.status !== 'paid') {
      throw new Error(PaymentError.ORDER_CANNOT_BE_CONFIRMED);
    }

    if (confirm) {
      // 确认订单，增加用户虚拟币
      const text = `
        UPDATE recharge_orders 
        SET status = 'confirmed', confirm_time = CURRENT_TIMESTAMP, confirm_by = $2, confirm_note = $3
        WHERE id = $1
      `;
      
      try {
        await this.query(text, [orderId, confirmBy, confirmNote]);
        
        // 创建虚拟币交易记录
        await this.createCoinTransaction(
          order.userId,
          'recharge',
          order.coins,
          `充值订单 ${order.orderNumber} 确认到账`,
          orderId,
          order.orderNumber,
          'recharge_order',
          { paymentMethod: order.paymentMethod, amount: order.amount }
        );
        
        return true;
      } catch (error) {
        console.error('确认订单失败:', error);
        throw error;
      }
    } else {
      // 拒绝订单
      const text = `
        UPDATE recharge_orders 
        SET status = 'rejected', confirm_time = CURRENT_TIMESTAMP, confirm_by = $2, confirm_note = $3
        WHERE id = $1
      `;
      
      try {
        const result = await this.query(text, [orderId, confirmBy, confirmNote]);
        return result.rowCount > 0;
      } catch (error) {
        console.error('拒绝订单失败:', error);
        throw error;
      }
    }
  }

  /**
   * 尝试自动确认订单
   */
  async tryAutoConfirm(orderId: string, proofData: any): Promise<AutoMatchResult> {
    const order = await this.getRechargeOrderById(orderId);
    if (!order) {
      return { success: false, message: '订单不存在' };
    }

    // 获取自动匹配规则
    const rules = await this.getAutoMatchRules(order.paymentQRCodeId);
    
    for (const rule of rules) {
      try {
        const matchResult = await this.matchPaymentData(proofData, rule);
        if (matchResult.success) {
          // 检查金额是否匹配
          const amountDiff = Math.abs(matchResult.matchedAmount! - order.amount);
          if (amountDiff <= rule.amountTolerance) {
            // 自动确认订单
            await this.autoConfirmOrder(orderId, matchResult, rule.id);
            
            return {
              success: true,
              matchedAmount: matchResult.matchedAmount,
              matchedAccount: matchResult.matchedAccount,
              matchedTime: matchResult.matchedTime,
              confidence: matchResult.confidence,
              ruleId: rule.id,
              message: '自动确认成功'
            };
          }
        }
      } catch (error) {
        console.error('自动匹配规则执行失败:', error);
        continue;
      }
    }

    return { success: false, message: '未找到匹配的自动确认规则' };
  }

  /**
   * 自动确认订单
   */
  private async autoConfirmOrder(orderId: string, matchResult: any, ruleId: string): Promise<void> {
    const order = await this.getRechargeOrderById(orderId);
    if (!order) return;

    const text = `
      UPDATE recharge_orders 
      SET status = 'auto_confirmed', confirm_time = CURRENT_TIMESTAMP, 
          auto_match_amount = $2, auto_match_time = CURRENT_TIMESTAMP,
          payment_proof_data = payment_proof_data || $3::jsonb
      WHERE id = $1
    `;
    
    try {
      await this.query(text, [
        orderId, 
        matchResult.matchedAmount, 
        JSON.stringify({
          autoMatch: true,
          ruleId: ruleId,
          confidence: matchResult.confidence,
          matchedAccount: matchResult.matchedAccount,
          matchedTime: matchResult.matchedTime
        })
      ]);
      
      // 创建虚拟币交易记录
      await this.createCoinTransaction(
        order.userId,
        'recharge',
        order.coins,
        `充值订单 ${order.orderNumber} 自动确认到账`,
        orderId,
        order.orderNumber,
        'recharge_order',
        { 
          paymentMethod: order.paymentMethod, 
          amount: order.amount,
          autoConfirmed: true,
          autoMatchAmount: matchResult.matchedAmount
        }
      );
      
      // 记录识别日志
      await this.createRecognitionLog(orderId, 'auto', matchResult.rawData, matchResult, ruleId);
      
    } catch (error) {
      console.error('自动确认订单失败:', error);
      throw error;
    }
  }

  /**
   * 匹配支付数据
   */
  private async matchPaymentData(proofData: any, rule: AutoMatchRule): Promise<any> {
    try {
      // 这里应该实现具体的匹配逻辑
      // 可以使用正则表达式、OCR识别结果等
      
      // 简化示例：假设proofData包含识别结果
      if (proofData.recognizedAmount && proofData.recognizedAccount) {
        const accountMatch = proofData.recognizedAccount.includes(rule.accountIdentifier);
        const amountMatch = Math.abs(proofData.recognizedAmount - rule.amountTolerance) <= rule.amountTolerance;
        
        if (accountMatch && amountMatch) {
          return {
            success: true,
            matchedAmount: proofData.recognizedAmount,
            matchedAccount: proofData.recognizedAccount,
            matchedTime: proofData.recognizedTime || new Date(),
            confidence: 85,
            rawData: proofData
          };
        }
      }
      
      return { success: false, rawData: proofData };
    } catch (error) {
      console.error('匹配支付数据失败:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * 获取自动匹配规则
   */
  async getAutoMatchRules(paymentQRCodeId: string): Promise<AutoMatchRule[]> {
    const text = `
      SELECT * FROM auto_match_rules 
      WHERE payment_qr_code_id = $1 AND is_active = true
      ORDER BY created_at ASC
    `;
    
    try {
      const result = await this.query(text, [paymentQRCodeId]);
      return result.rows.map(row => this.mapRowToAutoMatchRule(row));
    } catch (error) {
      console.error('获取自动匹配规则失败:', error);
      throw error;
    }
  }

  /**
   * 创建虚拟币交易记录
   */
  async createCoinTransaction(
    userId: string,
    type: string,
    amount: number,
    description: string,
    orderId?: string,
    referenceId?: string,
    referenceType?: string,
    metadata?: Record<string, any>,
    createdBy?: string
  ): Promise<CoinTransaction | null> {
    const text = `
      SELECT create_coin_transaction($1, $2, $3, $4, $5, $6, $7, $8, $9) as new_balance
    `;
    
    try {
      const result = await this.query(text, [
        userId, type, amount, description, orderId, referenceId, referenceType, 
        JSON.stringify(metadata || {}), createdBy
      ]);
      
      // 获取新余额
      const newBalance = result.rows[0].new_balance;
      
      // 返回交易记录（这里简化处理，实际应该查询刚创建的记录）
      return {
        id: '',
        userId,
        orderId,
        type: type as any,
        amount,
        balanceBefore: newBalance - amount,
        balanceAfter: newBalance,
        description,
        referenceId,
        referenceType,
        metadata,
        createdAt: new Date(),
        createdBy
      };
    } catch (error) {
      console.error('创建虚拟币交易失败:', error);
      throw error;
    }
  }

  /**
   * 获取用户今日充值金额
   */
  private async getUserTodayRechargeAmount(userId: string): Promise<number> {
    const text = `
      SELECT COALESCE(SUM(amount), 0) as total_amount
      FROM recharge_orders 
      WHERE user_id = $1 
        AND DATE(created_at) = CURRENT_DATE
        AND status IN ('confirmed', 'auto_confirmed')
    `;
    
    try {
      const result = await this.query(text, [userId]);
      return parseFloat(result.rows[0].total_amount) || 0;
    } catch (error) {
      console.error('获取用户今日充值金额失败:', error);
      return 0;
    }
  }

  /**
   * 创建识别日志
   */
  private async createRecognitionLog(
    orderId: string, 
    recognitionType: string, 
    rawData: any, 
    matchResult: any, 
    ruleId?: string
  ): Promise<void> {
    const text = `
      INSERT INTO payment_recognition_logs (
        order_id, recognition_type, raw_data, recognized_amount, 
        recognized_account, recognized_time, confidence_score, 
        match_rule_id, status
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'processed')
    `;
    
    try {
      await this.query(text, [
        orderId,
        recognitionType,
        JSON.stringify(rawData),
        matchResult.matchedAmount,
        matchResult.matchedAccount,
        matchResult.matchedTime,
        matchResult.confidence,
        ruleId
      ]);
    } catch (error) {
      console.error('创建识别日志失败:', error);
    }
  }

  /**
   * 获取用户充值统计
   */
  async getUserRechargeStats(userId: string): Promise<UserRechargeStats | null> {
    const text = `
      SELECT 
        COUNT(*) as total_orders,
        COUNT(CASE WHEN status IN ('confirmed', 'auto_confirmed') THEN 1 END) as confirmed_orders,
        COALESCE(SUM(CASE WHEN status IN ('confirmed', 'auto_confirmed') THEN amount ELSE 0 END), 0) as total_amount,
        COALESCE(SUM(CASE WHEN status IN ('confirmed', 'auto_confirmed') THEN coins ELSE 0 END), 0) as total_coins,
        MAX(created_at) as last_recharge_at,
        COALESCE(AVG(CASE WHEN status IN ('confirmed', 'auto_confirmed') THEN amount END), 0) as avg_amount
      FROM recharge_orders 
      WHERE user_id = $1
    `;
    
    try {
      const result = await this.query(text, [userId]);
      if (result.rows.length > 0) {
        const row = result.rows[0];
        return {
          totalOrders: parseInt(row.total_orders),
          confirmedOrders: parseInt(row.confirmed_orders),
          totalAmount: parseFloat(row.total_amount),
          totalCoins: parseInt(row.total_coins),
          lastRechargeAt: row.last_recharge_at,
          avgAmount: parseFloat(row.avg_amount)
        };
      }
      return null;
    } catch (error) {
      console.error('获取用户充值统计失败:', error);
      throw error;
    }
  }

  /**
   * 获取管理员支付统计
   */
  async getAdminPaymentStats(): Promise<AdminPaymentStats | null> {
    const text = `
      SELECT 
        COUNT(CASE WHEN DATE(created_at) = CURRENT_DATE THEN 1 END) as today_orders,
        COALESCE(SUM(CASE WHEN DATE(created_at) = CURRENT_DATE THEN amount ELSE 0 END), 0) as today_amount,
        COALESCE(SUM(CASE WHEN DATE(created_at) = CURRENT_DATE THEN coins ELSE 0 END), 0) as today_coins,
        COUNT(CASE WHEN status = 'paid' THEN 1 END) as pending_orders,
        COUNT(CASE WHEN status = 'auto_confirmed' THEN 1 END) * 100.0 / NULLIF(COUNT(CASE WHEN status IN ('confirmed', 'auto_confirmed') THEN 1 END), 0) as auto_confirm_rate,
        COUNT(*) as active_qr_code_count
      FROM recharge_orders
      CROSS JOIN payment_qr_codes
      WHERE payment_qr_codes.is_active = true
    `;
    
    try {
      const result = await this.query(text);
      if (result.rows.length > 0) {
        const row = result.rows[0];
        return {
          todayOrders: parseInt(row.today_orders),
          todayAmount: parseFloat(row.today_amount),
          todayCoins: parseInt(row.today_coins),
          pendingOrders: parseInt(row.pending_orders),
          autoConfirmRate: parseFloat(row.auto_confirm_rate) || 0,
          avgConfirmTime: 0, // 需要额外计算
          activeQRCodeCount: parseInt(row.active_qr_code_count)
        };
      }
      return null;
    } catch (error) {
      console.error('获取管理员支付统计失败:', error);
      throw error;
    }
  }

  /**
   * 清理过期订单
   */
  async cleanupExpiredOrders(): Promise<number> {
    const text = 'SELECT cleanup_expired_orders() as cleaned_count';
    
    try {
      const result = await this.query(text);
      return parseInt(result.rows[0].cleaned_count) || 0;
    } catch (error) {
      console.error('清理过期订单失败:', error);
      return 0;
    }
  }

  /**
   * 关闭数据库连接池
   */
  async close(): Promise<void> {
    await this.pool.end();
    console.log('支付数据库连接池已关闭');
  }

  // 数据映射方法
  private mapRowToQRCode(row: any): PaymentQRCode {
    return {
      id: row.id,
      type: row.type,
      name: row.name,
      qrCodeUrl: row.qr_code_url,
      accountNumber: row.account_number,
      accountHolder: row.account_holder,
      minAmount: parseFloat(row.min_amount),
      maxAmount: parseFloat(row.max_amount),
      description: row.description,
      isActive: row.is_active,
      priority: row.priority,
      createdBy: row.created_by,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    };
  }

  private mapRowToOrder(row: any): RechargeOrder {
    return {
      id: row.id,
      orderNumber: row.order_number,
      userId: row.user_id,
      paymentQRCodeId: row.payment_qr_code_id,
      amount: parseFloat(row.amount),
      coins: row.coins,
      exchangeRate: parseFloat(row.exchange_rate),
      paymentMethod: row.payment_method,
      status: row.status,
      paymentProofUrl: row.payment_proof_url,
      paymentProofData: row.payment_proof_data,
      paymentTime: row.payment_time,
      confirmTime: row.confirm_time,
      confirmBy: row.confirm_by,
      confirmNote: row.confirm_note,
      autoMatchAmount: row.auto_match_amount ? parseFloat(row.auto_match_amount) : undefined,
      autoMatchTime: row.auto_match_time,
      expiresAt: row.expires_at,
      notes: row.notes,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    };
  }

  private mapRowToAutoMatchRule(row: any): AutoMatchRule {
    return {
      id: row.id,
      paymentQRCodeId: row.payment_qr_code_id,
      accountIdentifier: row.account_identifier,
      matchPattern: row.match_pattern,
      amountMatchType: row.amount_match_type,
      amountTolerance: parseFloat(row.amount_tolerance),
      isActive: row.is_active,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    };
  }
}