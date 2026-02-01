-- 初始化山东麻将游戏数据库
-- 创建数据库和用户
CREATE DATABASE majiang_db;
CREATE USER majiang WITH PASSWORD 'password123';
GRANT ALL PRIVILEGES ON DATABASE majiang_db TO majiang;

-- 连接到majiang_db数据库
\c majiang_db;

-- 创建扩展
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_stat_statements";

-- 用户表
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    avatar_url VARCHAR(255),
    score INTEGER DEFAULT 0,
    level INTEGER DEFAULT 1,
    games_played INTEGER DEFAULT 0,
    games_won INTEGER DEFAULT 0,
    win_rate DECIMAL(3,2) DEFAULT 0.0,
    coins INTEGER DEFAULT 1000,
    is_active BOOLEAN DEFAULT true,
    is_admin BOOLEAN DEFAULT false,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    last_login TIMESTAMP
);

-- 游戏表
CREATE TABLE IF NOT EXISTS games (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL,
    creator_id UUID REFERENCES users(id),
    max_players INTEGER NOT NULL DEFAULT 4,
    current_players INTEGER DEFAULT 0,
    status VARCHAR(20) NOT NULL DEFAULT 'waiting', -- waiting, playing, finished
    bet_amount INTEGER DEFAULT 100,
    game_type VARCHAR(50) DEFAULT 'shandong', -- shandong, classic, etc.
    room_settings JSONB,
    started_at TIMESTAMP,
    finished_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 游戏玩家表
CREATE TABLE IF NOT EXISTS game_players (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    game_id UUID REFERENCES games(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id),
    position INTEGER NOT NULL, -- 1-4 player positions
    score INTEGER DEFAULT 0,
    is_ready BOOLEAN DEFAULT false,
    tiles JSONB, -- player's tiles
    status VARCHAR(20) DEFAULT 'active', -- active, disconnected, finished
    joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(game_id, position)
);

-- 游戏记录表
CREATE TABLE IF NOT EXISTS game_moves (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    game_id UUID REFERENCES games(id) ON DELETE CASCADE,
    player_id UUID REFERENCES users(id),
    move_type VARCHAR(50) NOT NULL, -- draw, discard, pong, kong, chow, win
    tile VARCHAR(10),
    from_position INTEGER, -- for chow/pong/kong moves
    score_change INTEGER DEFAULT 0,
    game_state JSONB, -- snapshot of game state after move
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 钱包表
CREATE TABLE IF NOT EXISTS wallets (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) UNIQUE NOT NULL,
    balance INTEGER DEFAULT 0,
    frozen_balance INTEGER DEFAULT 0,
    total_deposit INTEGER DEFAULT 0,
    total_withdraw INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 交易记录表
CREATE TABLE IF NOT EXISTS wallet_transactions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    wallet_id UUID REFERENCES wallets(id),
    transaction_type VARCHAR(50) NOT NULL, -- deposit, withdraw, game_bet, game_win, purchase
    amount INTEGER NOT NULL,
    balance_before INTEGER NOT NULL,
    balance_after INTEGER NOT NULL,
    reference_id UUID, -- reference to game, purchase, etc.
    reference_type VARCHAR(50), -- game, purchase, etc.
    status VARCHAR(20) DEFAULT 'completed', -- pending, completed, failed
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 房间表
CREATE TABLE IF NOT EXISTS rooms (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL,
    description TEXT,
    min_bet INTEGER NOT NULL DEFAULT 100,
    max_bet INTEGER NOT NULL DEFAULT 5000,
    max_rooms INTEGER DEFAULT 10,
    current_games INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    sort_order INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 成就表
CREATE TABLE IF NOT EXISTS achievements (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL,
    description TEXT,
    icon_url VARCHAR(255),
    condition_type VARCHAR(50), -- games_played, games_won, win_streak, etc.
    condition_value INTEGER,
    reward_coins INTEGER DEFAULT 0,
    reward_exp INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 用户成就表
CREATE TABLE IF NOT EXISTS user_achievements (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id),
    achievement_id UUID REFERENCES achievements(id),
    progress INTEGER DEFAULT 0,
    completed BOOLEAN DEFAULT false,
    completed_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, achievement_id)
);

-- 游戏统计表
CREATE TABLE IF NOT EXISTS game_statistics (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id),
    date DATE NOT NULL,
    games_played INTEGER DEFAULT 0,
    games_won INTEGER DEFAULT 0,
    total_score INTEGER DEFAULT 0,
    best_score INTEGER DEFAULT 0,
    longest_win_streak INTEGER DEFAULT 0,
    total_time_played INTEGER DEFAULT 0, -- in seconds
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, date)
);

-- 系统日志表
CREATE TABLE IF NOT EXISTS system_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    level VARCHAR(20) NOT NULL, -- info, warning, error
    message TEXT NOT NULL,
    context JSONB,
    user_id UUID REFERENCES users(id),
    ip_address INET,
    user_agent TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 创建索引
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);
CREATE INDEX IF NOT EXISTS idx_users_created_at ON users(created_at);

CREATE INDEX IF NOT EXISTS idx_games_status ON games(status);
CREATE INDEX IF NOT EXISTS idx_games_creator_id ON games(creator_id);
CREATE INDEX IF NOT EXISTS idx_games_created_at ON games(created_at);
CREATE INDEX IF NOT EXISTS idx_games_type ON games(game_type);

CREATE INDEX IF NOT EXISTS idx_game_players_game_id ON game_players(game_id);
CREATE INDEX IF NOT EXISTS idx_game_players_user_id ON game_players(user_id);
CREATE INDEX IF NOT EXISTS idx_game_players_status ON game_players(status);

CREATE INDEX IF NOT EXISTS idx_game_moves_game_id ON game_moves(game_id);
CREATE INDEX IF NOT EXISTS idx_game_moves_player_id ON game_moves(player_id);
CREATE INDEX IF NOT EXISTS idx_game_moves_timestamp ON game_moves(timestamp);

CREATE INDEX IF NOT EXISTS idx_wallets_user_id ON wallets(user_id);
CREATE INDEX IF NOT EXISTS idx_wallet_transactions_wallet_id ON wallet_transactions(wallet_id);
CREATE INDEX IF NOT EXISTS idx_wallet_transactions_created_at ON wallet_transactions(created_at);
CREATE INDEX IF NOT EXISTS idx_wallet_transactions_type ON wallet_transactions(transaction_type);

CREATE INDEX IF NOT EXISTS idx_rooms_is_active ON rooms(is_active);
CREATE INDEX IF NOT EXISTS idx_rooms_sort_order ON rooms(sort_order);

CREATE INDEX IF NOT EXISTS idx_user_achievements_user_id ON user_achievements(user_id);
CREATE INDEX IF NOT EXISTS idx_user_achievements_completed ON user_achievements(completed);

CREATE INDEX IF NOT EXISTS idx_game_statistics_user_date ON game_statistics(user_id, date);
CREATE INDEX IF NOT EXISTS idx_system_logs_created_at ON system_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_system_logs_level ON system_logs(level);

-- 创建更新时间触发器函数
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- 为需要的表创建更新时间触发器
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_games_updated_at BEFORE UPDATE ON games
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_wallets_updated_at BEFORE UPDATE ON wallets
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_rooms_updated_at BEFORE UPDATE ON rooms
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_game_statistics_updated_at BEFORE UPDATE ON game_statistics
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- 插入初始数据
INSERT INTO rooms (name, description, min_bet, max_bet, sort_order) VALUES
('新手练习房', '适合新手玩家的练习房间，低门槛，轻松体验', 10, 100, 1),
('标准娱乐房', '标准娱乐房间，适中的赌注，享受游戏乐趣', 100, 1000, 2),
('高手竞技房', '高手竞技房间，较高赌注，挑战真实水平', 500, 5000, 3),
('VIP豪华房', 'VIP专属豪华房间，高额赌注，尊贵体验', 1000, 10000, 4);

INSERT INTO achievements (name, description, icon_url, condition_type, condition_value, reward_coins, reward_exp) VALUES
('初次游戏', '完成第一场游戏', '/achievements/first_game.png', 'games_played', 1, 100, 50),
('游戏达人', '累计完成100场游戏', '/achievements/game_master.png', 'games_played', 100, 1000, 500),
('连胜新手', '连续获胜3场', '/achievements/win_streak_3.png', 'win_streak', 3, 500, 200),
('连胜高手', '连续获胜10场', '/achievements/win_streak_10.png', 'win_streak', 10, 2000, 1000),
('胜利专家', '累计获胜50场', '/achievements/win_expert.png', 'games_won', 50, 1500, 750),
('胜利传奇', '累计获胜200场', '/achievements/win_legend.png', 'games_won', 200, 5000, 2500),
('积分新手', '单局得分超过1000', '/achievements/score_1000.png', 'high_score', 1000, 200, 100),
('积分高手', '单局得分超过5000', '/achievements/score_5000.png', 'high_score', 5000, 1000, 500),
('积分传奇', '单局得分超过10000', '/achievements/score_10000.png', 'high_score', 10000, 2000, 1000);

COMMIT;