/**
 * 支付服务 - 真实数据库实现
 * 包含订单管理、充值处理、余额管理
 */

// 导入统一数据库配置
const db = require('../../database');

class PaymentService {
    constructor() {
        this.db = db.getDatabase();
        console.log('✅ 支付服务数据库连接成功');
    }

    /**
     * 生成订单ID
     */
    generateOrderId() {
        const timestamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
        const random = Math.random().toString(36).substr(2, 6).toUpperCase();
        return `ORD${timestamp}${random}`;
    }

    /**
     * 充值套餐配置
     */
    getCoinPackages() {
        return [
            { id: 'coins_100', name: '100金币', coins: 100, price: 1, bonus: 0 },
            { id: 'coins_1000', name: '1000金币', coins: 1000, price: 8, bonus: 50 },
            { id: 'coins_5000', name: '5000金币', coins: 5000, price: 38, bonus: 300 },
            { id: 'coins_10000', name: '10000金币', coins: 10000, price: 68, bonus: 800 },
            { id: 'coins_50000', name: '50000金币', coins: 50000, price: 288, bonus: 5000 }
        ];
    }

    /**
     * VIP套餐配置
     */
    getVIPPackages() {
        return [
            { id: 'vip_month', name: 'VIP月卡', price: 30, duration: 30, vipLevel: 1, benefits: ['每日登录奖励加成', '金币加成10%'] },
            { id: 'vip_quarter', name: 'VIP季卡', price: 88, duration: 90, vipLevel: 2, benefits: ['每日登录奖励加成', '金币加成15%', '专属房间'] },
            { id: 'vip_year', name: 'VIP年卡', price: 288, duration: 365, vipLevel: 3, benefits: ['每日登录奖励加成', '金币加成20%', '专属房间', '客服优先'] }
        ];
    }

    /**
     * 创建充值订单
     */
    createOrder(userId, packageId, paymentMethod = 'alipay') {
        // 查找套餐
        const coinPackages = this.getCoinPackages();
        const vipPackages = this.getVIPPackages();
        const coinPackage = coinPackages.find(p => p.id === packageId);
        const vipPackage = vipPackages.find(p => p.id === packageId);
        
        let orderData;
        if (coinPackage) {
            orderData = {
                type: 'coins',
                amount: coinPackage.price,
                coins: coinPackage.coins,
                bonus: coinPackage.bonus,
                packageName: coinPackage.name
            };
        } else if (vipPackage) {
            orderData = {
                type: 'vip',
                amount: vipPackage.price,
                coins: 0,
                bonus: 0,
                packageName: vipPackage.name
            };
        } else {
            throw new Error('无效的套餐ID');
        }

        const orderId = this.generateOrderId();
        
        // 创建订单 - 使用正确的列名
        const stmt = this.db.prepare(`
            INSERT INTO orders (id, user_id, type, package_id, package_name, amount, coins, bonus, status, payment_method, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, datetime('now'))
        `);
        
        stmt.run(orderId, userId, orderData.type, packageId, orderData.packageName, orderData.amount, orderData.coins, orderData.bonus, paymentMethod);

        return {
            success: true,
            message: '订单创建成功',
            data: {
                orderId,
                type: orderData.type,
                amount: orderData.amount,
                virtualCurrency: orderData.virtualCurrency,
                status: 'pending',
                paymentMethod,
                description: orderData.description,
                createdAt: new Date().toISOString()
            }
        };
    }

    /**
     * 获取用户订单列表
     */
    getUserOrders(userId, limit = 20) {
        const stmt = this.db.prepare(`
            SELECT * FROM orders 
            WHERE user_id = ? 
            ORDER BY created_at DESC 
            LIMIT ?
        `);
        
        const orders = stmt.all(userId, limit);
        
        return {
            success: true,
            data: orders.map(order => ({
                id: order.id,
                type: order.type,
                amount: order.amount,
                coins: order.coins,
                bonus: order.bonus,
                status: order.status,
                paymentMethod: order.payment_method,
                packageName: order.package_name,
                createdAt: order.created_at,
                paidAt: order.paid_at,
                confirmedAt: order.confirmed_at
            }))
        };
    }

    /**
     * 模拟支付（实际项目中对接支付网关）
     */
    simulatePayment(orderId, userId) {
        const order = this.db.prepare('SELECT * FROM orders WHERE id = ? AND user_id = ?').get(orderId, userId);
        
        if (!order) {
            throw new Error('订单不存在');
        }

        if (order.status !== 'pending') {
            throw new Error('订单状态不允许支付');
        }

        this.db.prepare(`
            UPDATE orders 
            SET status = 'paid', paid_at = datetime('now') 
            WHERE id = ?
        `).run(orderId);

        return {
            success: true,
            message: '支付成功',
            data: {
                orderId,
                status: 'paid',
                paidAt: new Date().toISOString()
            }
        };
    }

    /**
     * 确认订单并更新余额
     */
    confirmOrder(orderId) {
        const order = this.db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
        
        if (!order) {
            throw new Error('订单不存在');
        }

        if (order.status !== 'paid') {
            throw new Error('订单状态不允许确认');
        }

        const transaction = this.db.transaction(() => {
            this.db.prepare(`
                UPDATE orders 
                SET status = 'confirmed', confirmed_at = datetime('now')
                WHERE id = ?
            `).run(orderId);

            // 充值金币：coins + bonus
            if (order.type === 'coins') {
                const totalCoins = (order.coins || 0) + (order.bonus || 0);
                if (totalCoins > 0) {
                    this.db.prepare(`
                        UPDATE users 
                        SET balance = balance + ?, updated_at = datetime('now')
                        WHERE id = ?
                    `).run(totalCoins, order.user_id);
                }
            }

            // VIP购买
            if (order.type === 'vip') {
                const vipPackage = this.getVIPPackages().find(p => order.package_name && order.package_name.includes(p.name));
                if (vipPackage) {
                    const expireDate = new Date();
                    expireDate.setDate(expireDate.getDate() + vipPackage.duration);
                    
                    this.db.prepare(`
                        UPDATE users 
                        SET vip_level = ?, vip_expiry = ?, updated_at = datetime('now')
                        WHERE id = ?
                    `).run(vipPackage.vipLevel, expireDate.toISOString(), order.user_id);
                }
            }
        });

        transaction();

        return {
            success: true,
            message: '订单确认成功，余额已更新'
        };
    }

    /**
     * 获取用户余额
     */
    getUserBalance(userId) {
        const user = this.db.prepare('SELECT balance, vip_level, vip_expire_at FROM users WHERE id = ?').get(userId);
        
        if (!user) {
            throw new Error('用户不存在');
        }

        let vipStatus = {
            level: user.vip_level,
            isActive: false,
            expireAt: user.vip_expire_at
        };

        if (user.vip_expire_at) {
            const expireDate = new Date(user.vip_expire_at);
            vipStatus.isActive = expireDate > new Date();
        }

        return {
            success: true,
            data: {
                balance: user.balance,
                vip: vipStatus
            }
        };
    }

    /**
     * 关闭数据库连接
     */
    close() {
        if (this.db) {
            this.db.close();
        }
    }
}

// 导出单例
module.exports = new PaymentService();