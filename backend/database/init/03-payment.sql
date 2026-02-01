-- 山东麻将虚拟币交易系统数据库初始化脚本
-- 创建时间: 2026-01-28
-- 版本: v1.0.0

-- 收款码表
CREATE TABLE IF NOT EXISTS payment_qr_codes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    type VARCHAR(20) NOT NULL CHECK (type IN ('alipay', 'wechat', 'bank')),
    name VARCHAR(100) NOT NULL,
    qr_code_url VARCHAR(500) NOT NULL,
    account_number VARCHAR(100),
    account_holder VARCHAR(100),
    min_amount DECIMAL(10,2) DEFAULT 10.00,
    max_amount DECIMAL(10,2) DEFAULT 50000.00,
    description TEXT,
    is_active BOOLEAN DEFAULT true,
    priority INTEGER DEFAULT 0, -- 优先级，数值越大优先级越高
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 充值订单表
CREATE TABLE IF NOT EXISTS recharge_orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_number VARCHAR(32) UNIQUE NOT NULL, -- 订单号
    user_id UUID NOT NULL REFERENCES users(id),
    payment_qr_code_id UUID NOT NULL REFERENCES payment_qr_codes(id),
    amount DECIMAL(10,2) NOT NULL, -- 充值金额（人民币）
    coins INTEGER NOT NULL, -- 获得的虚拟币数量
    exchange_rate DECIMAL(8,4) NOT NULL DEFAULT 1.0000, -- 汇率：1元=多少虚拟币
    payment_method VARCHAR(20) NOT NULL CHECK (payment_method IN ('alipay', 'wechat', 'bank')),
    status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN (
        'pending',    -- 待支付
        'paid',       -- 已支付待确认
        'confirmed',  -- 已确认到账
        'rejected',   -- 已拒绝
        'cancelled',  -- 已取消
        'expired',    -- 已过期
        'auto_confirmed' -- 自动确认到账
    )),
    payment_proof_url VARCHAR(500), -- 支付凭证图片URL
    payment_proof_data JSONB, -- 支付凭证数据（自动识别结果）
    payment_time TIMESTAMP WITH TIME ZONE, -- 支付时间
    confirm_time TIMESTAMP WITH TIME ZONE, -- 确认时间
    confirm_by UUID REFERENCES users(id), -- 确认人
    confirm_note TEXT, -- 确认备注
    auto_match_amount DECIMAL(10,2), -- 自动匹配的金额
    auto_match_time TIMESTAMP WITH TIME ZONE, -- 自动匹配时间
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL, -- 订单过期时间
    notes TEXT, -- 用户备注
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 虚拟币交易记录表
CREATE TABLE IF NOT EXISTS coin_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id),
    order_id UUID REFERENCES recharge_orders(id), -- 关联的充值订单
    type VARCHAR(20) NOT NULL CHECK (type IN (
        'recharge',    -- 充值
        'spend',       -- 消费
        'refund',      -- 退款
        'reward',      -- 奖励
        'transfer',    -- 转账
        'withdraw',    -- 提现
        'admin_adjust' -- 管理员调整
    )),
    amount INTEGER NOT NULL, -- 交易虚拟币数量
    balance_before INTEGER NOT NULL, -- 交易前余额
    balance_after INTEGER NOT NULL, -- 交易后余额
    description TEXT NOT NULL,
    reference_id VARCHAR(100), -- 关联ID（如订单号）
    reference_type VARCHAR(50), -- 关联类型
    metadata JSONB DEFAULT '{}'::jsonb, -- 额外数据
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    created_by UUID REFERENCES users(id) -- 操作人（系统调整时需要）
);

-- 自动匹配规则表
CREATE TABLE IF NOT EXISTS auto_match_rules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    payment_qr_code_id UUID NOT NULL REFERENCES payment_qr_codes(id),
    account_identifier VARCHAR(200) NOT NULL, -- 账户标识（如部分手机号、姓名等）
    match_pattern VARCHAR(500) NOT NULL, -- 匹配模式（正则表达式）
    amount_match_type VARCHAR(20) DEFAULT 'exact' CHECK (amount_match_type IN (
        'exact',     -- 精确匹配
        'fuzzy',     -- 模糊匹配
        'range'      -- 范围匹配
    )),
    amount_tolerance DECIMAL(5,2) DEFAULT 0.01, -- 金额容差
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 支付凭证识别日志表
CREATE TABLE IF NOT EXISTS payment_recognition_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID REFERENCES recharge_orders(id),
    recognition_type VARCHAR(20) NOT NULL CHECK (recognition_type IN (
        'manual',     -- 人工识别
        'auto',       -- 自动识别
        'import'      -- 导入数据
    )),
    raw_data JSONB NOT NULL, -- 原始数据
    recognized_amount DECIMAL(10,2), -- 识别出的金额
    recognized_account VARCHAR(200), -- 识别出的账户信息
    recognized_time TIMESTAMP WITH TIME ZONE, -- 识别出的时间
    confidence_score DECIMAL(5,2), -- 识别置信度（0-100）
    match_rule_id UUID REFERENCES auto_match_rules(id), -- 匹配的规则
    status VARCHAR(20) DEFAULT 'processed' CHECK (status IN (
        'pending',   -- 待处理
        'processed', -- 已处理
        'failed'     -- 处理失败
    )),
    error_message TEXT, -- 错误信息
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 创建索引以提高查询性能
CREATE INDEX IF NOT EXISTS idx_payment_qr_codes_type ON payment_qr_codes(type);
CREATE INDEX IF NOT EXISTS idx_payment_qr_codes_is_active ON payment_qr_codes(is_active);
CREATE INDEX IF NOT EXISTS idx_payment_qr_codes_priority ON payment_qr_codes(priority DESC);

CREATE INDEX IF NOT EXISTS idx_recharge_orders_user_id ON recharge_orders(user_id);
CREATE INDEX IF NOT EXISTS idx_recharge_orders_order_number ON recharge_orders(order_number);
CREATE INDEX IF NOT EXISTS idx_recharge_orders_status ON recharge_orders(status);
CREATE INDEX IF NOT EXISTS idx_recharge_orders_payment_qr_code_id ON recharge_orders(payment_qr_code_id);
CREATE INDEX IF NOT EXISTS idx_recharge_orders_created_at ON recharge_orders(created_at);
CREATE INDEX IF NOT EXISTS idx_recharge_orders_expires_at ON recharge_orders(expires_at);
CREATE INDEX IF NOT EXISTS idx_recharge_orders_payment_time ON recharge_orders(payment_time);

CREATE INDEX IF NOT EXISTS idx_coin_transactions_user_id ON coin_transactions(user_id);
CREATE INDEX IF NOT EXISTS idx_coin_transactions_type ON coin_transactions(type);
CREATE INDEX IF NOT EXISTS idx_coin_transactions_order_id ON coin_transactions(order_id);
CREATE INDEX IF NOT EXISTS idx_coin_transactions_created_at ON coin_transactions(created_at);

CREATE INDEX IF NOT EXISTS idx_auto_match_rules_payment_qr_code_id ON auto_match_rules(payment_qr_code_id);
CREATE INDEX IF NOT EXISTS idx_auto_match_rules_is_active ON auto_match_rules(is_active);

CREATE INDEX IF NOT EXISTS idx_payment_recognition_logs_order_id ON payment_recognition_logs(order_id);
CREATE INDEX IF NOT EXISTS idx_payment_recognition_logs_recognition_type ON payment_recognition_logs(recognition_type);
CREATE INDEX IF NOT EXISTS idx_payment_recognition_logs_created_at ON payment_recognition_logs(created_at);

-- 创建更新时间触发器
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- 为相关表添加更新时间触发器
CREATE TRIGGER update_payment_qr_codes_updated_at BEFORE UPDATE ON payment_qr_codes
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_recharge_orders_updated_at BEFORE UPDATE ON recharge_orders
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_auto_match_rules_updated_at BEFORE UPDATE ON auto_match_rules
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- 生成唯一订单号的函数
CREATE OR REPLACE FUNCTION generate_order_number()
RETURNS TRIGGER AS $$
DECLARE
    prefix VARCHAR(8) := 'MJ';
    timestamp_part VARCHAR(10);
    random_part VARCHAR(6);
    order_number VARCHAR(32);
BEGIN
    -- 生成时间部分（年月日时分秒）
    timestamp_part := TO_CHAR(CURRENT_TIMESTAMP, 'YYMMDDHH24MISS');
    
    -- 生成随机部分（6位数字）
    random_part := LPAD(FLOOR(RANDOM() * 1000000)::TEXT, 6, '0');
    
    -- 组合订单号
    order_number := prefix || timestamp_part || random_part;
    
    -- 检查是否重复，如果重复则重新生成
    WHILE EXISTS (SELECT 1 FROM recharge_orders WHERE order_number = order_number) LOOP
        random_part := LPAD(FLOOR(RANDOM() * 1000000)::TEXT, 6, '0');
        order_number := prefix || timestamp_part || random_part;
    END LOOP;
    
    NEW.order_number := order_number;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 添加订单号生成触发器
CREATE TRIGGER generate_recharge_order_number
    BEFORE INSERT ON recharge_orders
    FOR EACH ROW EXECUTE FUNCTION generate_order_number();

-- 生成虚拟币交易的函数
CREATE OR REPLACE FUNCTION create_coin_transaction(
    p_user_id UUID,
    p_type VARCHAR(20),
    p_amount INTEGER,
    p_description TEXT,
    p_order_id UUID DEFAULT NULL,
    p_reference_id VARCHAR(100) DEFAULT NULL,
    p_reference_type VARCHAR(50) DEFAULT NULL,
    p_metadata JSONB DEFAULT '{}'::jsonb,
    p_created_by UUID DEFAULT NULL
) RETURNS INTEGER AS $$
DECLARE
    current_balance INTEGER;
    new_balance INTEGER;
    transaction_id UUID;
BEGIN
    -- 获取当前用户余额
    SELECT coins INTO current_balance 
    FROM users 
    WHERE id = p_user_id AND is_active = true;
    
    IF current_balance IS NULL THEN
        RAISE EXCEPTION '用户不存在或未激活';
    END IF;
    
    -- 计算新余额
    new_balance := current_balance + p_amount;
    
    -- 检查余额是否足够（消费类型时）
    IF p_type IN ('spend', 'withdraw') AND new_balance < 0 THEN
        RAISE EXCEPTION '余额不足';
    END IF;
    
    -- 更新用户余额
    UPDATE users 
    SET coins = new_balance, updated_at = CURRENT_TIMESTAMP
    WHERE id = p_user_id;
    
    -- 创建交易记录
    INSERT INTO coin_transactions (
        user_id, order_id, type, amount, balance_before, balance_after, 
        description, reference_id, reference_type, metadata, created_by
    ) VALUES (
        p_user_id, p_order_id, p_type, p_amount, current_balance, new_balance,
        p_description, p_reference_id, p_reference_type, p_metadata, p_created_by
    ) RETURNING id INTO transaction_id;
    
    RETURN new_balance;
END;
$$ LANGUAGE plpgsql;

-- 清理过期订单的函数
CREATE OR REPLACE FUNCTION cleanup_expired_orders()
RETURNS INTEGER AS $$
DECLARE
    expired_count INTEGER;
BEGIN
    -- 更新过期订单状态
    UPDATE recharge_orders 
    SET status = 'expired', updated_at = CURRENT_TIMESTAMP
    WHERE status IN ('pending', 'paid') 
    AND expires_at < CURRENT_TIMESTAMP;
    
    GET DIAGNOSTICS expired_count = ROW_COUNT;
    RETURN expired_count;
END;
$$ LANGUAGE plpgsql;

-- 插入默认收款码
INSERT INTO payment_qr_codes (type, name, qr_code_url, account_number, account_holder, description, priority)
VALUES 
    ('alipay', '支付宝收款码', '/images/alipay-qr-default.png', '186****1234', '张三', '支付宝扫码支付，1元=100虚拟币', 100),
    ('wechat', '微信收款码', '/images/wechat-qr-default.png', '138****5678', '李四', '微信扫码支付，1元=100虚拟币', 90),
    ('bank', '银行卡转账', '/images/bank-qr-default.png', '622****8888', '王五', '银行转账，1元=100虚拟币', 80)
ON CONFLICT DO NOTHING;

-- 插入默认自动匹配规则
INSERT INTO auto_match_rules (payment_qr_code_id, account_identifier, match_pattern, amount_match_type)
SELECT 
    pqc.id,
    '支付宝转账',
    '支付宝转账.*?([\d,]+\.\d{2})元.*?收款人.*?张三',
    'fuzzy'
FROM payment_qr_codes pqc 
WHERE pqc.type = 'alipay' AND pqc.account_holder = '张三'
LIMIT 1
ON CONFLICT DO NOTHING;

-- 创建视图：充值订单统计
CREATE OR REPLACE VIEW recharge_order_stats AS
SELECT 
    DATE_TRUNC('day', created_at) as order_date,
    COUNT(*) as total_orders,
    COUNT(CASE WHEN status = 'confirmed' THEN 1 END) as confirmed_orders,
    COUNT(CASE WHEN status = 'auto_confirmed' THEN 1 END) as auto_confirmed_orders,
    COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending_orders,
    COUNT(CASE WHEN status = 'expired' THEN 1 END) as expired_orders,
    SUM(CASE WHEN status IN ('confirmed', 'auto_confirmed') THEN amount ELSE 0 END) as confirmed_amount,
    SUM(CASE WHEN status IN ('confirmed', 'auto_confirmed') THEN coins ELSE 0 END) as confirmed_coins,
    AVG(CASE WHEN status IN ('confirmed', 'auto_confirmed') THEN amount END) as avg_amount
FROM recharge_orders
GROUP BY DATE_TRUNC('day', created_at)
ORDER BY order_date DESC;

-- 创建视图：用户充值统计
CREATE OR REPLACE VIEW user_recharge_stats AS
SELECT 
    u.id as user_id,
    u.username,
    u.email,
    COUNT(ro.id) as total_orders,
    COUNT(CASE WHEN ro.status IN ('confirmed', 'auto_confirmed') THEN 1 END) as confirmed_orders,
    SUM(CASE WHEN ro.status IN ('confirmed', 'auto_confirmed') THEN ro.amount ELSE 0 END) as total_amount,
    SUM(CASE WHEN ro.status IN ('confirmed', 'auto_confirmed') THEN ro.coins ELSE 0 END) as total_coins,
    MAX(ro.created_at) as last_recharge_at,
    AVG(CASE WHEN ro.status IN ('confirmed', 'auto_confirmed') THEN ro.amount END) as avg_amount
FROM users u
LEFT JOIN recharge_orders ro ON u.id = ro.user_id
WHERE u.is_active = true
GROUP BY u.id, u.username, u.email
ORDER BY total_amount DESC;

-- 权限设置（根据实际需要调整）
-- GRANT SELECT, INSERT, UPDATE, DELETE ON payment_qr_codes TO majiang_user;
-- GRANT SELECT, INSERT, UPDATE, DELETE ON recharge_orders TO majiang_user;
-- GRANT SELECT, INSERT, UPDATE, DELETE ON coin_transactions TO majiang_user;
-- GRANT SELECT, INSERT, UPDATE, DELETE ON auto_match_rules TO majiang_user;
-- GRANT SELECT, INSERT, UPDATE, DELETE ON payment_recognition_logs TO majiang_user;

-- GRANT EXECUTE ON FUNCTION generate_order_number() TO majiang_user;
-- GRANT EXECUTE ON FUNCTION create_coin_transaction(...) TO majiang_user;
-- GRANT EXECUTE ON FUNCTION cleanup_expired_orders() TO majiang_user;

-- 数据库初始化完成
COMMENT ON TABLE payment_qr_codes IS '收款码管理表';
COMMENT ON TABLE recharge_orders IS '充值订单表';
COMMENT ON TABLE coin_transactions IS '虚拟币交易记录表';
COMMENT ON TABLE auto_match_rules IS '自动匹配规则表';
COMMENT ON TABLE payment_recognition_logs IS '支付凭证识别日志表';

COMMENT ON VIEW recharge_order_stats IS '充值订单统计视图';
COMMENT ON VIEW user_recharge_stats IS '用户充值统计视图';

COMMENT ON FUNCTION create_coin_transaction(...) IS '创建虚拟币交易记录并更新余额';
COMMENT ON FUNCTION cleanup_expired_orders() IS '清理过期订单';