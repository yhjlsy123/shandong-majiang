-- 山东麻将数据库Schema
-- 创建时间: 2026-02-01
-- 数据库: PostgreSQL 14+

-- 启用UUID扩展
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 用户表
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    username VARCHAR(50) NOT NULL UNIQUE,
    password_hash VARCHAR(128) NOT NULL,
    password_salt VARCHAR(64) NOT NULL,
    phone VARCHAR(20),
    email VARCHAR(100),
    avatar VARCHAR(255) DEFAULT 'default_avatar.png',
    balance DECIMAL(10, 2) DEFAULT 0.00,
    coins INTEGER DEFAULT 0,
    level VARCHAR(20) DEFAULT 'normal',
    vip_expiry TIMESTAMP,
    score INTEGER DEFAULT 1000,
    games_played INTEGER DEFAULT 0,
    win_rate DECIMAL(4, 2) DEFAULT 0.00,
    invite_code VARCHAR(8) UNIQUE,
    last_login TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 房间表
CREATE TABLE IF NOT EXISTS rooms (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL,
    type VARCHAR(20) DEFAULT 'public',
    password VARCHAR(100),
    max_players INTEGER DEFAULT 4,
    current_players INTEGER DEFAULT 0,
    creator_id UUID REFERENCES users(id) ON DELETE SET NULL,
    creator_name VARCHAR(50),
    bet_amount DECIMAL(10, 2) DEFAULT 100,
    level_required VARCHAR(20) DEFAULT 'normal',
    status VARCHAR(20) DEFAULT 'waiting',
    invite_only BOOLEAN DEFAULT false,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 游戏表
CREATE TABLE IF NOT EXISTS games (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL,
    type VARCHAR(20) DEFAULT 'public',
    status VARCHAR(20) DEFAULT 'waiting',
    players INTEGER DEFAULT 0,
    max_players INTEGER DEFAULT 4,
    creator_id UUID REFERENCES users(id) ON DELETE SET NULL,
    bet_amount DECIMAL(10, 2) DEFAULT 100,
    level_required VARCHAR(20) DEFAULT 'normal',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 订单表
CREATE TABLE IF NOT EXISTS orders (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE NOT NULL,
    type VARCHAR(20) NOT NULL, -- 'vip' 或 'coins'
    package_id VARCHAR(50),
    package_name VARCHAR(100),
    amount DECIMAL(10, 2) NOT NULL,
    coins INTEGER DEFAULT 0,
    bonus INTEGER DEFAULT 0,
    payment_method VARCHAR(20) DEFAULT 'qrcode',
    status VARCHAR(20) DEFAULT 'pending', -- 'pending', 'completed', 'failed'
    qr_code VARCHAR(255),
    pay_url VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP,
    paid_at TIMESTAMP
);

-- 邀请表
CREATE TABLE IF NOT EXISTS invites (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    room_id UUID REFERENCES rooms(id) ON DELETE CASCADE NOT NULL,
    from_user_id UUID REFERENCES users(id) ON DELETE CASCADE NOT NULL,
    from_username VARCHAR(50),
    to_phone VARCHAR(20),
    to_email VARCHAR(100),
    invite_code VARCHAR(8) UNIQUE NOT NULL,
    status VARCHAR(20) DEFAULT 'pending', -- 'pending', 'accepted', 'expired'
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 索引优化
CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);
CREATE INDEX IF NOT EXISTS idx_users_phone ON users(phone);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_invite_code ON users(invite_code);
CREATE INDEX IF NOT EXISTS idx_rooms_creator ON rooms(creator_id);
CREATE INDEX IF NOT EXISTS idx_rooms_status ON rooms(status);
CREATE INDEX IF NOT EXISTS idx_rooms_type ON rooms(type);
CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at);
CREATE INDEX IF NOT EXISTS idx_invites_code ON invites(invite_code);
CREATE INDEX IF NOT EXISTS idx_invites_room ON invites(room_id);

-- 更新时间戳触发器
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- 注释
COMMENT ON TABLE users IS '用户表';
COMMENT ON TABLE rooms IS '游戏房间表';
COMMENT ON TABLE games IS '游戏表';
COMMENT ON TABLE orders IS '充值订单表';
COMMENT ON TABLE invites IS '邀请码表';
