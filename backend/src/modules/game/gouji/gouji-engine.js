/**
 * 山东够级游戏引擎
 * 6人4副牌 - 符合大多用户使用习惯的标准够级规则
 */

const crypto = require('crypto');

// 牌面大小顺序 (从小到大)
const CARD_RANK = {
    '3': 1, '4': 2, '5': 3, '6': 4, '7': 5, '8': 6, '9': 7,
    '10': 8, 'J': 9, 'Q': 10, 'K': 11, 'A': 12,
    '2': 13, '小王': 14, '大王': 15
};

// 够级牌定义
const GOUJI_THRESHOLDS = {
    '10': 5,   // 5个或以上10
    'J': 4,    // 4个或以上J
    'Q': 3,    // 3个或以上Q
    'K': 2,    // 2个或以上K
    'A': 2,    // 2个或以上A
    '2': 1,    // 1个或以上2
    '小王': 1, // 1个或以上小王
    '大王': 1  // 1个或以上大王
};

/**
 * 够级游戏引擎主类
 */
class GoujiEngine {
    constructor() {
        this.gameId = null;
        this.players = [];           // 6个玩家
        this.deck = [];              // 牌堆 (4副牌)
        this.currentPlayerIndex = 0; // 当前出牌玩家索引
        this.tableCards = [];        // 桌面上的牌
        this.lastPlayType = null;    // 上家出牌类型
        this.lastPlayCards = [];     // 上家出的牌
        this.federalStates = {};     // 联邦状态
        this.gameState = 'idle';     // idle, dealing, playing, scoring
        this.closedPlayers = [];     // 已走科玩家
        this.currentRound = 1;       // 当前轮次
        this.burnedThrees = [];      // 闷的三
        this.isFourPlayerChaos = false; // 四人乱缠状态

        // 联邦配置 (6人围坐, 1-4, 2-5, 3-6 为对家)
        // 联邦A: 1, 3, 5 (上手联邦+1)
        // 联邦B: 2, 4, 6 (上手联邦+2)
        this.federations = {
            A: [0, 2, 4], // 玩家索引 0,2,4
            B: [1, 3, 5]  // 玩家索引 1,3,5
        };
    }

    /**
     * 初始化游戏
     */
    initGame(gameId, playerIds) {
        this.gameId = gameId;
        this.players = playerIds.map((id, index) => ({
            id: id,
            index: index, // 座位号 0-5
            cards: [],
            isClosed: false, // 是否已走科
            closedRank: null, // 走科排名
            openedPoint: false, // 是否开点
            burnedThree: false, // 是否被闷三
            isRevolution: false, // 是否革命
            points: 0, // 本局点数
            hasSpoken: false, // 本轮是否已发言
            lastPlayCards: null // 上一次出的牌
        }));

        this.resetGame();
    }

    /**
     * 重置游戏状态
     */
    resetGame() {
        this.deck = this.createDeck();
        this.tableCards = [];
        this.currentPlayerIndex = 0;
        this.lastPlayType = null;
        this.lastPlayCards = [];
        this.gameState = 'idle';
        this.closedPlayers = [];
        this.currentRound = 1;
        this.burnedThrees = [];
        this.isFourPlayerChaos = false;

        this.players.forEach(p => {
            p.cards = [];
            p.isClosed = false;
            p.closedRank = null;
            p.openedPoint = false;
            p.burnedThree = false;
            p.isRevolution = false;
            p.points = 0;
            p.hasSpoken = false;
            p.lastPlayCards = null;
        });
    }

    /**
     * 创建4副牌
     */
    createDeck() {
        const deck = [];
        const suits = ['♠', '♥', '♦', '♣'];
        const ranks = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2', '小王', '大王'];

        // 每副牌
        for (let i = 0; i < 4; i++) {
            for (const suit of suits) {
                for (const rank of ranks.slice(0, 13)) {
                    deck.push({ suit, rank, id: `${suit}${rank}_${i}` });
                }
            }
            // 每副牌有大小王
            deck.push({ suit: '', rank: '小王', id: `小王_${i}` });
            deck.push({ suit: '', rank: '大王', id: `大王_${i}` });
        }

        return this.shuffle(deck);
    }

    /**
     * 洗牌
     */
    shuffle(deck) {
        const shuffled = [...deck];
        for (let i = shuffled.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
        }
        return shuffled;
    }

    /**
     * 发牌 - 每人36张
     */
    dealCards() {
        this.gameState = 'dealing';

        // 洗牌
        this.deck = this.shuffle(this.deck);

        // 发牌 - 每人36张
        for (let round = 0; round < 36; round++) {
            for (let i = 0; i < 6; i++) {
                if (this.deck.length > 0) {
                    this.players[i].cards.push(this.deck.pop());
                }
            }
        }

        // 整理手牌并排序
        this.players.forEach(p => {
            p.cards.sort((a, b) => CARD_RANK[a.rank] - CARD_RANK[b.rank]);
        });

        return this.players.map(p => ({
            playerId: p.id,
            cardCount: p.cards.length,
            hasThree: p.cards.some(c => c.rank === '3'),
            hasFour: p.cards.some(c => c.rank === '4')
        }));
    }

    /**
     * 检查是否为够级牌
     */
    isGoujiCard(cards) {
        if (!cards || cards.length === 0) return false;

        // 统计每种牌的个数
        const rankCount = {};
        cards.forEach(card => {
            rankCount[card.rank] = (rankCount[card.rank] || 0) + 1;
        });

        // 检查是否达到够级标准
        for (const [rank, threshold] of Object.entries(GOUJI_THRESHOLDS)) {
            if (rankCount[rank] >= threshold) {
                return true;
            }
        }

        // 检查是否挂王（带王或小王的任何牌都是够级牌）
        if (cards.some(c => c.rank === '大王' || c.rank === '小王')) {
            return true;
        }

        return false;
    }

    /**
     * 获取够级牌的级别点数
     */
    getGoujiLevel(cards) {
        if (!this.isGoujiCard(cards)) return null;

        const rankCount = {};
        cards.forEach(card => {
            rankCount[card.rank] = (rankCount[card.rank] || 0) + 1;
        });

        // 按牌面大小和数量计算级别
        let maxLevel = 0;
        const levelOrder = ['大王', '小王', '2', 'A', 'K', 'Q', 'J', '10'];

        for (const rank of levelOrder) {
            const count = rankCount[rank] || 0;
            if (rankCount['大王'] || rankCount['小王']) {
                // 带王的牌直接返回最高级别
                return 100;
            }
            if (count > 0) {
                const level = count * (CARD_RANK[rank] || 0);
                if (level > maxLevel) maxLevel = level;
            }
        }

        return maxLevel;
    }

    /**
     * 验证出牌是否合法
     */
    validatePlay(playerId, cards) {
        const player = this.players.find(p => p.id === playerId);
        if (!player) return { valid: false, error: '玩家不存在' };

        if (player.isClosed) return { valid: false, error: '已走科不能再出牌' };

        if (player.hasSpoken && this.gameState === 'playing' && !this.isFourPlayerChaos) {
            return { valid: false, error: '本轮已过牌' };
        }

        if (cards.length === 0) {
            return { valid: false, error: '请选择要出的牌' };
        }

        // 验证玩家是否拥有这些牌
        const cardIds = cards.map(c => c.id);
        const playerCardIds = player.cards.map(c => c.id);
        for (const id of cardIds) {
            if (!playerCardIds.includes(id)) {
                return { valid: false, error: '您没有这些牌' };
            }
        }

        // 验证牌型是否合法
        const playType = this.getPlayType(cards);
        if (!playType.valid) {
            return playType;
        }

        // 如果不是首次出牌，需要跟上家牌型相同
        if (this.lastPlayCards.length > 0) {
            const lastType = this.getPlayType(this.lastPlayCards);

            // 检查是否是够级牌
            const isGouji = this.isGoujiCard(cards);
            const lastIsGouji = this.isGoujiCard(this.lastPlayCards);

            if (isGouji && !lastIsGouji) {
                // 非够级牌不能直接出够级牌
                return { valid: false, error: '不能直接出够级牌回应非够级牌' };
            }

            // 检查是否需要对家接牌
            if (lastIsGouji) {
                const lastPlayer = this.players[this.lastPlayerIndex];
                const playerIndex = this.players.findIndex(p => p.id === playerId);
                const isOpponent = this.isOpponent(playerIndex, this.lastPlayerIndex);

                // 非对家不能接够级牌（除非烧牌）
                if (!this.canBurnCard(playerId) && isOpponent) {
                    return { valid: false, error: '够级牌只能由对家接' };
                }
            }

            // 检查是否需要更大
            if (playType.type !== lastType.type) {
                return { valid: false, error: '牌型不匹配' };
            }

            if (!this.compareCards(cards, this.lastPlayCards)) {
                return { valid: false, error: '点数不够' };
            }
        }

        return { valid: true, type: playType.type };
    }

    /**
     * 判断是否为对家
     */
    isOpponent(index1, index2) {
        // 对家关系: 0-3, 1-4, 2-5
        const opponents = { 0: 3, 1: 4, 2: 5, 3: 0, 4: 1, 5: 2 };
        return opponents[index1] === index2;
    }

    /**
     * 判断是否为同一联邦
     */
    isSameFederal(index1, index2) {
        for (const fed of Object.values(this.federations)) {
            if (fed.includes(index1) && fed.includes(index2)) {
                return true;
            }
        }
        return false;
    }

    /**
     * 检查是否可以烧牌
     */
    canBurnCard(playerId) {
        // 四人乱缠时不能烧牌
        if (this.isFourPlayerChaos) return false;

        const playerIndex = this.players.findIndex(p => p.id === playerId);
        const lastPlayerIndex = this.lastPlayerIndex;

        // 对家可以烧牌
        if (this.isOpponent(playerIndex, lastPlayerIndex)) return false;

        // 检查是否已开点
        const player = this.players[playerIndex];
        if (!player.openedPoint) return false;

        // 检查是否还有足够的王
        const kingCount = player.cards.filter(c => c.rank === '大王' || c.rank === '小王').length;
        return kingCount >= 2; // 烧牌需要至少2个王
    }

    /**
     * 获取出牌类型
     */
    getPlayType(cards) {
        if (!cards || cards.length === 0) {
            return { valid: false, error: '请选择要出的牌' };
        }

        const ranks = cards.map(c => c.rank);

        // 单张
        if (cards.length === 1) {
            return { valid: true, type: 'single' };
        }

        // 检查是否为对子
        const isPair = ranks.every(r => r === ranks[0]) && cards.length === 2;
        if (isPair) {
            return { valid: true, type: 'pair' };
        }

        // 检查是否为顺子（同点数多张）
        const isSameRank = ranks.every(r => r === ranks[0]);
        if (isSameRank) {
            return { valid: true, type: 'multiple' };
        }

        // 检查是否带王/小王（挂王）
        const hasKing = cards.some(c => c.rank === '大王' || c.rank === '小王');
        const nonKingCards = cards.filter(c => c.rank !== '大王' && c.rank !== '小王');

        if (hasKing && nonKingCards.length > 0) {
            // 检查非王部分是否同点数
            const nonKingRanks = nonKingCards.map(c => c.rank);
            const isSameNonKing = nonKingRanks.every(r => r === nonKingRanks[0]);
            if (isSameNonKing) {
                return { valid: true, type: 'king-attached' };
            }
        }

        return { valid: false, error: '无效的牌型' };
    }

    /**
     * 比较牌大小
     */
    compareCards(cards1, cards2) {
        // 牌型必须相同
        const type1 = this.getPlayType(cards1).type;
        const type2 = this.getPlayType(cards2).type;

        if (type1 !== type2) return false;

        // 计算每手牌的大小
        const value1 = this.calculateCardsValue(cards1);
        const value2 = this.calculateCardsValue(cards2);

        return value1 > value2;
    }

    /**
     * 计算牌面价值
     */
    calculateCardsValue(cards) {
        const ranks = cards.map(c => c.rank);

        // 带王/小王的牌，王决定大小
        const hasBigKing = ranks.includes('大王');
        const hasSmallKing = ranks.includes('小王');

        if (hasBigKing) return 1000 + CARD_RANK[ranks.find(r => r !== '大王')] || 0;
        if (hasSmallKing) return 500 + CARD_RANK[ranks.find(r => r !== '小王')] || 0;

        // 普通牌取最大点数
        const maxRank = ranks.reduce((max, r) => {
            return CARD_RANK[r] > CARD_RANK[max] ? r : max;
        }, ranks[0]);

        return CARD_RANK[maxRank] * 100 + cards.length;
    }

    /**
     * 玩家出牌
     */
    playCards(playerId, cards) {
        const player = this.players.find(p => p.id === playerId);
        if (!player) return { success: false, error: '玩家不存在' };

        // 验证出牌
        const validation = this.validatePlay(playerId, cards);
        if (!validation.valid) {
            return { success: false, error: validation.error };
        }

        // 检查是否是烧牌
        const isBurning = this.isGoujiCard(cards) &&
                          this.lastPlayCards.length > 0 &&
                          this.isGoujiCard(this.lastPlayCards) &&
                          !this.isOpponent(this.players.findIndex(p => p.id === playerId), this.lastPlayerIndex);

        // 移除玩家手中的牌
        cards.forEach(card => {
            const index = player.cards.findIndex(c => c.id === card.id);
            if (index > -1) {
                player.cards.splice(index, 1);
            }
        });

        // 更新桌面牌
        this.tableCards = cards;
        this.lastPlayCards = cards;
        this.lastPlayerIndex = this.players.findIndex(p => p.id === playerId);
        player.hasSpoken = false; // 重置发言状态

        // 检查是否走科
        if (player.cards.length === 0) {
            player.isClosed = true;
            player.closedRank = this.closedPlayers.length + 1;
            this.closedPlayers.push(player);

            // 检查是否是闷三
            if (this.burnedThrees.includes(playerId)) {
                player.burnedThree = true;
            }

            // 检查是否开点
            if (this.isGoujiCard(cards)) {
                player.openedPoint = true;
            }
        }

        // 检查是否进入四人乱缠状态
        if (this.closedPlayers.length >= 2) {
            this.isFourPlayerChaos = true;
        }

        // 返回出牌结果
        return {
            success: true,
            data: {
                playerId: playerId,
                cards: cards.map(c => ({ suit: c.suit, rank: c.rank })),
                cardCount: player.cards.length,
                isClosed: player.isClosed,
                closedRank: player.closedRank,
                isBurning: isBurning,
                isFourPlayerChaos: this.isFourPlayerChaos,
                nextPlayerIndex: (this.lastPlayerIndex + 1) % 6
            }
        };
    }

    /**
     * 玩家过牌
     */
    passCard(playerId) {
        const player = this.players.find(p => p.id === playerId);
        if (!player) return { success: false, error: '玩家不存在' };

        if (player.isClosed) return { success: false, error: '已走科不能再过牌' };

        player.hasSpoken = true;

        // 检查是否所有人都过牌了
        const allPassed = this.players
            .filter(p => !p.isClosed && p.id !== this.lastPlayCards[0]?.id)
            .every(p => p.hasSpoken);

        if (allPassed) {
            // 本轮结束，开始新轮
            this.lastPlayCards = [];
            this.lastPlayType = null;
            this.players.forEach(p => p.hasSpoken = false);

            // 活牌处理 - 出牌者继续出牌
            const lastPlayer = this.players[this.lastPlayerIndex];
            if (!lastPlayer.isClosed) {
                return {
                    success: true,
                    data: {
                        action: 'new_round',
                        nextPlayerIndex: this.lastPlayerIndex,
                        message: `${lastPlayer.id} 获得重新出牌权`
                    }
                };
            }
        }

        return {
            success: true,
            data: {
                action: 'passed',
                nextPlayerIndex: (this.players.findIndex(p => p.id === playerId) + 1) % 6
            }
        };
    }

    /**
     * 买3/买4
     */
    buyThree(playerId) {
        const player = this.players.find(p => p.id === playerId);
        if (!player) return { success: false, error: '玩家不存在' };

        // 检查是否有3
        if (player.cards.some(c => c.rank === '3')) {
            return { success: false, error: '您已经有3，不需要买' };
        }

        // 向对家买3
        const opponentIndex = { 0: 3, 1: 4, 2: 5, 3: 0, 4: 1, 5: 2 }[player.index];
        const opponent = this.players[opponentIndex];

        const threeInHand = player.cards.filter(c => c.rank === '3');

        if (opponent.cards.some(c => c.rank === '3')) {
            // 对家有3，给玩家
            const three = opponent.cards.find(c => c.rank === '3');
            const threeIndex = opponent.cards.indexOf(three);
            opponent.cards.splice(threeIndex, 1);
            player.cards.push(three);
        } else if (player.cards.some(c => c.rank === '2') || player.cards.some(c => c.rank === '大王') || player.cards.some(c => c.rank === '小王')) {
            // 用2或王向对家买
            // 这里简化处理，实际应该让玩家选择用哪张买
        }

        player.cards.sort((a, b) => CARD_RANK[a.rank] - CARD_RANK[b.rank]);

        return {
            success: true,
            data: {
                playerId: playerId,
                cardCount: player.cards.length,
                hasThree: player.cards.some(c => c.rank === '3')
            }
        };
    }

    /**
     * 申请接风
     */
    requestWind(playerId) {
        const player = this.players.find(p => p.id === playerId);
        if (!player) return { success: false, error: '玩家不存在' };

        // 检查是否是下家
        const currentPlayerIndex = this.players.findIndex(p => p.id === playerId);
        const lastPlayerIndex = this.lastPlayerIndex;
        const nextPlayerIndex = (lastPlayerIndex + 1) % 6;

        if (currentPlayerIndex !== nextPlayerIndex) {
            return { success: false, error: '只有下家可以申请接风' };
        }

        // 返回接风申请信息
        return {
            success: true,
            data: {
                action: 'request_wind',
                applicant: playerId,
                message: `${playerId} 申请接风`
            }
        };
    }

    /**
     * 同意接风
     */
    agreeWind(playerId, agree) {
        // 所有玩家同意后才能接风
        return {
            success: true,
            data: {
                action: agree ? 'wind_granted' : 'wind_denied',
                granted: playerId
            }
        };
    }

    /**
     * 获取当前游戏状态
     */
    getGameState() {
        return {
            gameId: this.gameId,
            state: this.gameState,
            players: this.players.map(p => ({
                id: p.id,
                index: p.index,
                cardCount: p.cards.length,
                isClosed: p.isClosed,
                closedRank: p.closedRank,
                hasThree: p.cards.some(c => c.rank === '3'),
                hasFour: p.cards.some(c => c.rank === '4')
            })),
            lastPlay: this.lastPlayCards.length > 0 ? {
                cards: this.lastPlayCards.map(c => ({ suit: c.suit, rank: c.rank })),
                playerIndex: this.lastPlayerIndex
            } : null,
            isFourPlayerChaos: this.isFourPlayerChaos,
            currentRound: this.currentRound
        };
    }

    /**
     * 计算本局结算
     */
    calculateScore() {
        // 基础排名积分
        const rankPoints = {
            1: 100, // 头科
            2: 80,  // 二科
            3: 60,  // 三科
            4: 40,  // 四科
            5: 20,  // 二落
            6: 0    // 大落
        };

        const results = this.players.map(p => {
            let totalPoints = rankPoints[p.closedRank] || 0;

            // 点贡
            if (!p.openedPoint && p.closedRank <= 4) {
                // 未开点需要进点贡
            }

            // 烧贡
            // 闷贡

            return {
                playerId: p.id,
                rank: p.closedRank,
                points: totalPoints,
                openedPoint: p.openedPoint,
                burnedThree: p.burnedThree
            };
        });

        return {
            success: true,
            data: {
                results: results,
                federationA: {
                    totalPoints: results.filter((_, i) => this.federations.A.includes(i))
                        .reduce((sum, r) => sum + r.points, 0)
                },
                federationB: {
                    totalPoints: results.filter((_, i) => this.federations.B.includes(i))
                        .reduce((sum, r) => sum + r.points, 0)
                }
            }
        };
    }
}

module.exports = GoujiEngine;
