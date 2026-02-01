-- 山东麻将用户数据库初始化脚本
-- 创建时间: 2026-01-28
-- 版本: v1.0.0

-- 创建数据库（如果不存在）
-- CREATE DATABASE majiang_game;
-- USE majiang_game;

-- 用户表
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    avatar VARCHAR(255) DEFAULT 'default_avatar.png',
    score INTEGER DEFAULT 0,
    level INTEGER DEFAULT 1,
    games_played INTEGER DEFAULT 0,
    win_rate DECIMAL(5,4) DEFAULT 0.0000,
    coins INTEGER DEFAULT 1000,
    achievements JSONB DEFAULT '[]'::jsonb,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    last_login_at TIMESTAMP WITH TIME ZONE
);

-- 用户会话表
CREATE TABLE IF NOT EXISTS user_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash VARCHAR(255) NOT NULL,
    login_time TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    last_activity TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    is_active BOOLEAN DEFAULT true,
    ip_address INET,
    user_agent TEXT,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL
);

-- 游戏历史记录表
CREATE TABLE IF NOT EXISTS game_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    game_id UUID NOT NULL,
    result VARCHAR(10) NOT NULL CHECK (result IN ('win', 'lose', 'draw')),
    score INTEGER NOT NULL,
    coins_change INTEGER NOT NULL,
    duration INTEGER NOT NULL, -- 游戏时长（秒）
    played_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    opponents JSONB DEFAULT '[]'::jsonb,
    game_data JSONB DEFAULT '{}'::jsonb
);

-- 用户偏好设置表
CREATE TABLE IF NOT EXISTS user_preferences (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    sound_enabled BOOLEAN DEFAULT true,
    music_volume INTEGER DEFAULT 80 CHECK (music_volume >= 0 AND music_volume <= 100),
    effects_volume INTEGER DEFAULT 80 CHECK (effects_volume >= 0 AND effects_volume <= 100),
    language VARCHAR(10) DEFAULT 'zh-CN' CHECK (language IN ('zh-CN', 'en-US')),
    theme VARCHAR(10) DEFAULT 'auto' CHECK (theme IN ('light', 'dark', 'auto')),
    notifications JSONB DEFAULT '{
        "game_invites": true,
        "friend_requests": true,
        "promotions": false
    }'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 密码重置表
CREATE TABLE IF NOT EXISTS password_resets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    reset_token VARCHAR(255) UNIQUE NOT NULL,
    token_hash VARCHAR(255) NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    is_used BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    used_at TIMESTAMP WITH TIME ZONE
);

-- 用户统计表
CREATE TABLE IF NOT EXISTS user_stats (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    date DATE UNIQUE NOT NULL,
    total_users INTEGER DEFAULT 0,
    active_users INTEGER DEFAULT 0,
    new_users INTEGER DEFAULT 0,
    games_played INTEGER DEFAULT 0,
    total_coins_earned INTEGER DEFAULT 0,
    total_coins_spent INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 创建索引以提高查询性能
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);
CREATE INDEX IF NOT EXISTS idx_users_is_active ON users(is_active);
CREATE INDEX IF NOT EXISTS idx_users_created_at ON users(created_at);

CREATE INDEX IF NOT EXISTS idx_user_sessions_user_id ON user_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_user_sessions_token_hash ON user_sessions(token_hash);
CREATE INDEX IF NOT EXISTS idx_user_sessions_is_active ON user_sessions(is_active);
CREATE INDEX IF NOT EXISTS idx_user_sessions_expires_at ON user_sessions(expires_at);

CREATE INDEX IF NOT EXISTS idx_game_history_user_id ON game_history(user_id);
CREATE INDEX IF NOT EXISTS idx_game_history_game_id ON game_history(game_id);
CREATE INDEX IF NOT EXISTS idx_game_history_played_at ON game_history(played_at);
CREATE INDEX IF NOT EXISTS idx_game_history_result ON game_history(result);

CREATE INDEX IF NOT EXISTS idx_user_preferences_user_id ON user_preferences(user_id);

CREATE INDEX IF NOT EXISTS idx_password_resets_user_id ON password_resets(user_id);
CREATE INDEX IF NOT EXISTS idx_password_resets_reset_token ON password_resets(reset_token);
CREATE INDEX IF NOT EXISTS idx_password_resets_token_hash ON password_resets(token_hash);
CREATE INDEX IF NOT EXISTS idx_password_resets_expires_at ON password_resets(expires_at);
CREATE INDEX IF NOT EXISTS idx_password_resets_is_used ON password_resets(is_used);

CREATE INDEX IF NOT EXISTS idx_user_stats_date ON user_stats(date);

-- 创建更新时间触发器
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- 为相关表添加更新时间触发器
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_user_preferences_updated_at BEFORE UPDATE ON user_preferences
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- 创建用户统计更新函数
CREATE OR REPLACE FUNCTION update_user_stats()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO user_stats (date, total_users, active_users, new_users)
    VALUES (
        CURRENT_DATE,
        (SELECT COUNT(*) FROM users WHERE is_active = true),
        (SELECT COUNT(*) FROM users WHERE last_login_at >= CURRENT_DATE),
        CASE WHEN TG_OP = 'INSERT' THEN 1 ELSE 0 END
    )
    ON CONFLICT (date) DO UPDATE SET
        total_users = EXCLUDED.total_users,
        active_users = EXCLUDED.active_users,
        new_users = user_stats.new_users + EXCLUDED.new_users;
    
    RETURN COALESCE(NEW, OLD);
END;
$$ language 'plpgsql';

-- 添加用户统计触发器
CREATE TRIGGER update_user_stats_trigger
    AFTER INSERT OR UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_user_stats();

-- 创建清理过期会话的函数
CREATE OR REPLACE FUNCTION cleanup_expired_sessions()
RETURNS INTEGER AS $$
DECLARE
    deleted_count INTEGER;
BEGIN
    DELETE FROM user_sessions 
    WHERE expires_at < CURRENT_TIMESTAMP OR is_active = false;
    
    GET DIAGNOSTICS deleted_count = ROW_COUNT;
    RETURN deleted_count;
END;
$$ LANGUAGE plpgsql;

-- 创建清理已使用密码重置令牌的函数
CREATE OR REPLACE FUNCTION cleanup_used_password_resets()
RETURNS INTEGER AS $$
DECLARE
    deleted_count INTEGER;
BEGIN
    DELETE FROM password_resets 
    WHERE is_used = true OR expires_at < CURRENT_TIMESTAMP;
    
    GET DIAGNOSTICS deleted_count = ROW_COUNT;
    RETURN deleted_count;
END;
$$ LANGUAGE plpgsql;

-- 插入默认管理员用户（密码：admin123）
INSERT INTO users (username, email, password_hash, score, level, coins, achievements)
VALUES (
    'admin',
    'admin@majiang.com',
    '$2b$10$rOzJqQjQjQjQjQjQjQjQjOzJqQjQjQjQjQjQjQjQjQjQjQjQjQjQjQ',
    999999,
    99,
    999999,
    '["系统管理员", "游戏达人", "超级玩家"]'::jsonb
) ON CONFLICT (email) DO NOTHING;

-- 插入测试用户（密码：test123）
INSERT INTO users (username, email, password_hash, score, level, coins, achievements)
VALUES (
    'testuser',
    'test@majiang.com',
    '$2b$10$rOzJqQjQjQjQjQjQjQjQjOzJqQjQjQjQjQjQjQjQjQjQjQjQjQjQjQ',
    15000,
    15,
    2500,
    '["新手玩家", "游戏达人"]'::jsonb
) ON CONFLICT (email) DO NOTHING;

-- 创建视图：用户概览
CREATE OR REPLACE VIEW user_overview AS
SELECT 
    u.id,
    u.username,
    u.email,
    u.avatar,
    u.score,
    u.level,
    u.games_played,
    u.win_rate,
    u.coins,
    u.achievements,
    u.is_active,
    u.created_at,
    u.last_login_at,
    COALESCE(gh.total_games, 0) as total_games,
    COALESCE(gh.wins, 0) as total_wins,
    COALESCE(gh.losses, 0) as total_losses,
    COALESCE(gh.total_duration, 0) as total_playtime
FROM users u
LEFT JOIN (
    SELECT 
        user_id,
        COUNT(*) as total_games,
        COUNT(CASE WHEN result = 'win' THEN 1 END) as wins,
        COUNT(CASE WHEN result = 'lose' THEN 1 END) as losses,
        SUM(duration) as total_duration
    FROM game_history
    GROUP BY user_id
) gh ON u.id = gh.user_id;

-- 创建视图：每日统计
CREATE OR REPLACE VIEW daily_stats AS
SELECT 
    date,
    total_users,
    active_users,
    new_users,
    games_played,
    total_coins_earned,
    total_coins_spent,
    CASE 
        WHEN total_users > 0 THEN ROUND((active_users::DECIMAL / total_users) * 100, 2)
        ELSE 0 
    END as active_rate_percent
FROM user_stats
ORDER BY date DESC;

-- 授权（根据实际需要调整）
-- GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO majiang_user;
-- GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO majiang_user;

-- 数据库初始化完成
COMMENT ON TABLE users IS '用户基本信息表';
COMMENT ON TABLE user_sessions IS '用户登录会话表';
COMMENT ON TABLE game_history IS '游戏历史记录表';
COMMENT ON TABLE user_preferences IS '用户偏好设置表';
COMMENT ON TABLE password_resets IS '密码重置令牌表';
COMMENT ON TABLE user_stats IS '用户统计信息表';

COMMENT ON VIEW user_overview IS '用户概览视图，包含用户基本信息和游戏统计';
COMMENT ON VIEW daily_stats IS '每日统计视图，包含用户活跃度和游戏数据';