/**
 * VIP特权服务
 * 包含：每日救济金、专属客服等VIP特权
 */

const db = require('../../database');

class VIPService {
    constructor() {
        this.db = db.getDatabase();
        console.log('✅ VIP特权服务初始化完成');
        
        // VIP特权配置
        this.vipBenefits = {
            'none': {
                name: '普通用户',
                canCreatePrivateRoom: false,
                roomLimit: 3,
                reliefGold: 0,
                customerServicePriority: false,
                discount: 1.0
            },
            'vip': {
                name: 'VIP会员',
                canCreatePrivateRoom: true,
                roomLimit: 10,
                reliefGold: 500,
                customerServicePriority: true,
                discount: 0.9
            },
            'svip': {
                name: '超级VIP',
                canCreatePrivateRoom: true,
                roomLimit: 20,
                reliefGold: 1000,
                customerServicePriority: true,
                discount: 0.8
            }
        };
    }

    /**
     * 获取用户VIP等级
     */
    getUserVIPLevel(userId) {
        const user = this.db.prepare(`
            SELECT vip_level, vip_expire_at FROM users WHERE id = ?
        `).get(userId);
        
        if (!user) {
            return { level: 'none', expired: true };
        }
        
        // 检查VIP是否过期
        let expired = true;
        if (user.vip_expire_at) {
            const expireDate = new Date(user.vip_expire_at);
            expired = expireDate < new Date();
        }
        
        return {
            level: user.vip_level || 'none',
            expired: expired,
            expireAt: user.vip_expire_at
        };
    }

    /**
     * 获取VIP特权
     */
    getVIPBenefits(userId) {
        const vipInfo = this.getUserVIPLevel(userId);
        const benefits = this.vipBenefits[vipInfo.level] || this.vipBenefits['none'];
        
        return {
            ...benefits,
            level: vipInfo.level,
            expired: vipInfo.expired,
            expireAt: vipInfo.expireAt
        };
    }

    /**
     * 检查是否可以创建私密房间
     */
    canCreatePrivateRoom(userId) {
        const benefits = this.getVIPBenefits(userId);
        return benefits.canCreatePrivateRoom && !benefits.expired;
    }

    /**
     * 检查救济金是否可以领取
     */
    canClaimReliefGold(userId) {
        const benefits = this.getVIPBenefits(userId);
        
        if (benefits.reliefGold <= 0) {
            return { canClaim: false, reason: '非VIP会员无法领取救济金' };
        }
        
        if (benefits.expired) {
            return { canClaim: false, reason: 'VIP已过期' };
        }
        
        // 检查今天是否已领取
        const today = new Date().toISOString().slice(0, 10);
        const record = this.db.prepare(`
            SELECT * FROM relief_gold_records 
            WHERE user_id = ? AND DATE(claimed_at) = ?
        `).get(userId, today);
        
        if (record) {
            return { 
                canClaim: false, 
                reason: '今日救济金已领取',
                claimedAt: record.claimed_at 
            };
        }
        
        return { 
            canClaim: true, 
            amount: benefits.reliefGold 
        };
    }

    /**
     * 领取救济金
     */
    claimReliefGold(userId) {
        const canClaim = this.canClaimReliefGold(userId);
        
        if (!canClaim.canClaim) {
            return {
                success: false,
                message: canClaim.reason
            };
        }
        
        // 领取救济金
        const amount = canClaim.amount;
        
        // 记录领取
        this.db.prepare(`
            INSERT INTO relief_gold_records (user_id, amount, claimed_at)
            VALUES (?, ?, datetime('now'))
        `).run(userId, amount);
        
        // 增加用户金币
        this.db.prepare(`
            UPDATE users SET coins = coins + ? WHERE id = ?
        `).run(amount, userId);
        
        return {
            success: true,
            message: `成功领取 ${amount} 金币救济金！`,
            amount: amount
        };
    }

    /**
     * 获取救济金记录
     */
    getReliefGoldRecords(userId, limit = 10) {
        const records = this.db.prepare(`
            SELECT * FROM relief_gold_records 
            WHERE user_id = ?
            ORDER BY claimed_at DESC
            LIMIT ?
        `).all(userId, limit);
        
        return {
            success: true,
            data: records
        };
    }

    /**
     * 获取专属客服链接
     */
    getCustomerServiceLink(userId) {
        const benefits = this.getVIPBenefits(userId);
        
        if (!benefits.customerServicePriority) {
            return {
                available: false,
                reason: 'VIP会员专享'
            };
        }
        
        return {
            available: true,
            link: 'https://vip.example.com/customer-service',
            priority: 'VIP优先通道'
        };
    }

    /**
     * 创建私密房间（带权限检查）
     */
    canCreatePrivateRoomWithCheck(userId) {
        const canCreate = this.canCreatePrivateRoom(userId);
        
        if (!canCreate) {
            const benefits = this.getVIPBenefits(userId);
            return {
                canCreate: false,
                reason: benefits.level === 'none' 
                    ? 'VIP会员才能创建私密房间' 
                    : 'VIP已过期，请续费'
            };
        }
        
        return { canCreate: true };
    }

    /**
     * 获取房间数量限制
     */
    getRoomLimit(userId) {
        const benefits = this.getVIPBenefits(userId);
        return benefits.roomLimit;
    }

    /**
     * 检查房间数量限制
     */
    checkRoomLimit(userId) {
        const limit = this.getRoomLimit(userId);
        
        const currentRooms = this.db.prepare(`
            SELECT COUNT(*) as count FROM rooms 
            WHERE creator_id = ? AND status != 'finished'
        `).get(userId);
        
        return {
            current: currentRooms.count,
            limit: limit,
            canCreate: currentRooms.count < limit
        };
    }
}

// 导出单例
module.exports = new VIPService();
