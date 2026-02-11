/**
 * 够级游戏服务 - 真实数据库实现
 * 包含游戏状态管理、出牌逻辑、够级规则判断
 */

const crypto = require('crypto');

// 导入统一数据库配置
const db = require('../../../database');

// 牌面大小顺序
const CARD_RANK = {
    '3': 1, '4': 2, '5': 3, '6': 4, '7': 5, '8': 6, '9': 7,
    '10': 8, 'J': 9, 'Q': 10, 'K': 11, 'A': 12,
    '2': 13, '小王': 14, '大王': 15
};

// 够级牌定义
const GOUJI_THRESHOLDS = {
    '10': 5, 'J': 4, 'Q': 3, 'K': 2, 'A': 2, '2': 1, '小王': 1, '大王': 1
};

class GoujiService {
    constructor() {
        this.db = db.getDatabase();
        console.log('✅ 够级游戏服务数据库连接成功');
    }

    /**
     * 创建4副牌
     */
    createDeck() {
        const suits = ['♠', '♥', '♣', '♦'];
        const ranks = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2'];
        const deck = [];
        
        // 4副牌
        for (let i = 0; i < 4; i++) {
            for (let suit of suits) {
                for (let rank of ranks) {
                    deck.push({ suit, rank, id: `${suit}${rank}_${i}` });
                }
            }
        }
        
        // 添加大小王 (每副牌2张，4副牌共8张)
        for (let i = 0; i < 4; i++) {
            deck.push({ suit: 'joker', rank: '小王', id: `joker小王_${i}` });
            deck.push({ suit: 'joker', rank: '大王', id: `joker大王_${i}` });
        }
        
        return this.shuffleDeck(deck);
    }

    /**
     * 洗牌
     */
    shuffleDeck(deck) {
        const shuffled = [...deck];
        for (let i = shuffled.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
        }
        return shuffled;
    }

    /**
     * 创建游戏
     */
    createGame(roomId, playerIds) {
        const gameId = 'gouji_' + crypto.randomUUID();
        
        // 验证玩家数量
        if (playerIds.length !== 6) {
            throw new Error('够级游戏需要6名玩家');
        }

        // 创建牌组
        const deck = this.createDeck();
        
        // 保存游戏状态
        const stmt = this.db.prepare(`
            INSERT INTO gouji_games (id, room_id, status, current_player_index, table_cards, current_round, created_at)
            VALUES (?, ?, 'waiting', 0, '[]', 1, datetime('now'))
        `);
        stmt.run(gameId, roomId);

        // 为每个玩家分配手牌 (每人36张)
        const playerStmt = this.db.prepare(`
            INSERT INTO gouji_players (game_id, user_id, player_index, cards, is_closed, opened_point, burned_three, is_revolution, points)
            VALUES (?, ?, ?, ?, 0, 0, 0, 0, 0)
        `);

        for (let i = 0; i < 6; i++) {
            const playerCards = deck.slice(i * 36, (i + 1) * 36);
            playerStmt.run(gameId, playerIds[i], i, JSON.stringify(playerCards));
        }

        return {
            success: true,
            message: '游戏创建成功',
            data: {
                gameId,
                roomId,
                status: 'waiting',
                players: playerIds.map((id, index) => ({
                    userId: id,
                    index,
                    cardCount: 36
                }))
            }
        };
    }

    /**
     * 开始游戏
     */
    startGame(gameId) {
        const game = this.db.prepare('SELECT * FROM gouji_games WHERE id = ?').get(gameId);
        if (!game) {
            throw new Error('游戏不存在');
        }

        this.db.prepare(`UPDATE gouji_games SET status = 'playing', updated_at = datetime('now') WHERE id = ?`).run(gameId);

        return {
            success: true,
            message: '游戏开始',
            data: { gameId, status: 'playing' }
        };
    }

    /**
     * 获取游戏状态
     */
    getGameState(gameId, userId) {
        const game = this.db.prepare('SELECT * FROM gouji_games WHERE id = ?').get(gameId);
        if (!game) {
            throw new Error('游戏不存在');
        }

        // 获取所有玩家信息
        const players = this.db.prepare('SELECT * FROM gouji_players WHERE game_id = ?').all(gameId);
        
        // 获取当前玩家手牌
        const currentPlayer = players.find(p => p.user_id === userId);
        if (!currentPlayer) {
            throw new Error('您不在此游戏中');
        }

        return {
            success: true,
            data: {
                gameId,
                status: game.status,
                currentPlayerIndex: game.current_player_index,
                tableCards: JSON.parse(game.table_cards || '[]'),
                lastPlayType: game.last_play_type,
                currentRound: game.current_round,
                myCards: JSON.parse(currentPlayer.cards || '[]'),
                myIndex: currentPlayer.player_index,
                players: players.map(p => ({
                    userId: p.user_id,
                    index: p.player_index,
                    cardCount: JSON.parse(p.cards || '[]').length,
                    isClosed: p.is_closed,
                    openedPoint: p.opened_point
                }))
            }
        };
    }

    /**
     * 出牌
     */
    playCards(gameId, userId, cardIds) {
        // 检查游戏状态
        const game = this.db.prepare('SELECT * FROM gouji_games WHERE id = ?').get(gameId);
        if (!game || game.status !== 'playing') {
            throw new Error('游戏未在进行中');
        }

        // 获取玩家信息
        const player = this.db.prepare('SELECT * FROM gouji_players WHERE game_id = ? AND user_id = ?').get(gameId, userId);
        if (!player) {
            throw new Error('玩家不在游戏中');
        }

        // 检查是否轮到该玩家
        if (player.player_index !== game.current_player_index) {
            throw new Error('还没轮到您出牌');
        }

        // 获取手牌
        const cards = JSON.parse(player.cards || '[]');
        
        // 验证卡牌是否在手牌中
        const playedCards = [];
        for (const cardId of cardIds) {
            const cardIndex = cards.findIndex(c => c.id === cardId);
            if (cardIndex === -1) {
                throw new Error(`卡牌 ${cardId} 不在手牌中`);
            }
            playedCards.push(cards[cardIndex]);
            cards.splice(cardIndex, 1);
        }

        // 验证出牌类型和大小
        const playType = this.getPlayType(playedCards);
        if (!playType) {
            throw new Error('无效的牌型');
        }

        // 如果是跟牌，验证是否大于上家
        if (game.last_play_type && game.last_play_cards) {
            const lastCards = JSON.parse(game.last_play_cards);
            if (!this.canBeat(playedCards, lastCards)) {
                throw new Error('出牌必须大于上家');
            }
        }

        // 更新玩家手牌
        this.db.prepare(`UPDATE gouji_players SET cards = ? WHERE game_id = ? AND user_id = ?`)
            .run(JSON.stringify(cards), gameId, userId);

        // 更新桌面和轮次
        const nextPlayerIndex = (game.current_player_index + 1) % 6;
        this.db.prepare(`
            UPDATE gouji_games 
            SET table_cards = ?, last_play_type = ?, last_play_cards = ?, current_player_index = ?, updated_at = datetime('now')
            WHERE id = ?
        `).run(
            JSON.stringify([...JSON.parse(game.table_cards || '[]'), ...playedCards]),
            playType,
            JSON.stringify(playedCards),
            nextPlayerIndex,
            gameId
        );

        // 检查是否走科
        if (cards.length === 0) {
            this.db.prepare(`UPDATE gouji_players SET is_closed = 1 WHERE game_id = ? AND user_id = ?`).run(gameId, userId);
        }

        return {
            success: true,
            message: '出牌成功',
            data: {
                playedCards,
                remainingCards: cards.length,
                nextPlayerIndex,
                isClosed: cards.length === 0
            }
        };
    }

    /**
     * 过牌
     */
    pass(gameId, userId) {
        const game = this.db.prepare('SELECT * FROM gouji_games WHERE id = ?').get(gameId);
        if (!game || game.status !== 'playing') {
            throw new Error('游戏未在进行中');
        }

        const player = this.db.prepare('SELECT * FROM gouji_players WHERE game_id = ? AND user_id = ?').get(gameId, userId);
        if (!player) {
            throw new Error('玩家不在游戏中');
        }

        if (player.player_index !== game.current_player_index) {
            throw new Error('还没轮到您');
        }

        const nextPlayerIndex = (game.current_player_index + 1) % 6;
        this.db.prepare(`UPDATE gouji_games SET current_player_index = ?, updated_at = datetime('now') WHERE id = ?`)
            .run(nextPlayerIndex, gameId);

        return {
            success: true,
            message: '过牌成功',
            data: { nextPlayerIndex }
        };
    }

    /**
     * 获取牌型
     */
    getPlayType(cards) {
        if (cards.length === 0) return null;
        
        // 单张
        if (cards.length === 1) {
            return 'single';
        }
        
        // 对子
        if (cards.length === 2 && cards[0].rank === cards[1].rank) {
            return 'pair';
        }
        
        // 三张
        if (cards.length === 3 && cards.every(c => c.rank === cards[0].rank)) {
            return 'triple';
        }
        
        // 四张（炸弹）
        if (cards.length === 4 && cards.every(c => c.rank === cards[0].rank)) {
            return 'bomb4';
        }
        
        return 'combination';
    }

    /**
     * 判断是否能压过上家
     */
    canBeat(currentCards, lastCards) {
        if (!lastCards || lastCards.length === 0) return true;
        
        const currentType = this.getPlayType(currentCards);
        const lastType = this.getPlayType(lastCards);
        
        // 炸弹可以压任何牌
        if (currentType === 'bomb4') {
            if (lastType !== 'bomb4') return true;
            // 都是炸弹，比较大小
            return CARD_RANK[currentCards[0].rank] > CARD_RANK[lastCards[0].rank];
        }
        
        // 牌型必须相同
        if (currentType !== lastType) return false;
        if (currentCards.length !== lastCards.length) return false;
        
        // 比较最大牌的点数
        const currentMax = Math.max(...currentCards.map(c => CARD_RANK[c.rank]));
        const lastMax = Math.max(...lastCards.map(c => CARD_RANK[c.rank]));
        
        return currentMax > lastMax;
    }

    /**
     * AI自动出牌
     */
    aiPlay(gameId, userId) {
        const game = this.db.prepare('SELECT * FROM gouji_games WHERE id = ?').get(gameId);
        const player = this.db.prepare('SELECT * FROM gouji_players WHERE game_id = ? AND user_id = ?').get(gameId, userId);
        
        if (!player) {
            throw new Error('玩家不存在');
        }

        const cards = JSON.parse(player.cards || '[]');
        
        // AI策略：尝试出最小的单张，如果不行则过牌
        if (cards.length > 0) {
            try {
                cards.sort((a, b) => CARD_RANK[a.rank] - CARD_RANK[b.rank]);
                const cardToPlay = [cards[0]];
                return this.playCards(gameId, userId, cardToPlay.map(c => c.id));
            } catch (e) {
                // 如果出牌失败（如不够大），则过牌
                return this.pass(gameId, userId);
            }
        }
        
        return { success: false, message: '没有手牌' };
    }

    /**
     * 判断是否为够级牌
     */
    isGoujiCard(cards) {
        const rankCounts = {};
        for (const card of cards) {
            rankCounts[card.rank] = (rankCounts[card.rank] || 0) + 1;
        }
        
        for (const [rank, count] of Object.entries(rankCounts)) {
            const threshold = GOUJI_THRESHOLDS[rank];
            if (threshold && count >= threshold) {
                return { isGouji: true, rank, count };
            }
        }
        
        return { isGouji: false };
    }

    /**
     * 初始化游戏（重新发牌）
     */
    initGame(gameId) {
        const game = this.db.prepare('SELECT * FROM gouji_games WHERE id = ?').get(gameId);
        if (!game) {
            throw new Error('游戏不存在');
        }

        // 创建新牌组
        const deck = this.createDeck();

        // 重新分配手牌
        const players = this.db.prepare('SELECT * FROM gouji_players WHERE game_id = ?').all(gameId);
        for (let i = 0; i < players.length; i++) {
            const player = players[i];
            const playerCards = deck.slice(i * 36, (i + 1) * 36);
            this.db.prepare(`UPDATE gouji_players SET cards = ? WHERE game_id = ? AND user_id = ?`)
                .run(JSON.stringify(playerCards), gameId, player.user_id);
        }

        // 重置游戏状态
        this.db.prepare(`
            UPDATE gouji_games 
            SET status = 'waiting', table_cards = '[]', current_round = 1, current_player_index = 0,
                last_play_type = NULL, last_play_cards = NULL, updated_at = datetime('now')
            WHERE id = ?
        `).run(gameId);

        return {
            success: true,
            message: '游戏已重新初始化',
            data: { gameId, status: 'waiting', currentRound: 1 }
        };
    }

    /**
     * 发牌（指定玩家）
     */
    dealCards(gameId, userId, cardIds) {
        const game = this.db.prepare('SELECT * FROM gouji_games WHERE id = ?').get(gameId);
        if (!game) {
            throw new Error('游戏不存在');
        }

        const player = this.db.prepare('SELECT * FROM gouji_players WHERE game_id = ? AND user_id = ?').get(gameId, userId);
        if (!player) {
            throw new Error('玩家不在游戏中');
        }

        // 获取当前手牌
        const cards = JSON.parse(player.cards || '[]');

        // 添加新卡牌
        const newCards = [];
        for (const card of cardIds) {
            newCards.push(card);
            cards.push(card);
        }

        // 更新手牌
        this.db.prepare(`UPDATE gouji_players SET cards = ? WHERE game_id = ? AND user_id = ?`)
            .run(JSON.stringify(cards), gameId, userId);

        return {
            success: true,
            message: '发牌成功',
            data: { addedCards: newCards.length, totalCards: cards.length }
        };
    }

    /**
     * 结束游戏
     */
    endGame(gameId) {
        const game = this.db.prepare('SELECT * FROM gouji_games WHERE id = ?').get(gameId);
        if (!game) {
            throw new Error('游戏不存在');
        }

        // 获取所有玩家
        const players = this.db.prepare('SELECT * FROM gouji_players WHERE game_id = ?').all(gameId);
        
        // 计算积分（简化版）
        const results = players.map(p => ({
            userId: p.user_id,
            isClosed: p.is_closed,
            points: p.points
        }));

        // 更新游戏状态
        this.db.prepare(`UPDATE gouji_games SET status = 'finished', ended_at = datetime('now') WHERE id = ?`).run(gameId);

        return {
            success: true,
            message: '游戏结束',
            data: { results }
        };
    }

    /**
     * 获取游戏列表
     */
    getActiveGames(limit = 20) {
        const games = this.db.prepare(`
            SELECT g.*, r.name as room_name, COUNT(gp.user_id) as player_count
            FROM gouji_games g
            LEFT JOIN rooms r ON g.room_id = r.id
            LEFT JOIN gouji_players gp ON g.id = gp.game_id
            WHERE g.status = 'playing'
            GROUP BY g.id
            ORDER BY g.created_at DESC
            LIMIT ?
        `).all(limit);

        return {
            success: true,
            data: games.map(g => ({
                gameId: g.id,
                roomId: g.room_id,
                roomName: g.room_name,
                status: g.status,
                playerCount: g.player_count,
                currentRound: g.current_round,
                createdAt: g.created_at
            }))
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
module.exports = new GoujiService();