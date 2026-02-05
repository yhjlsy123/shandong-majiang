/**
 * 山东够级游戏服务模块
 * 提供够级游戏的API接口
 */

const crypto = require('crypto');
const GoujiEngine = require('./gouji-engine');

// 游戏引擎实例管理
const gameInstances = new Map();

/**
 * 获取够级游戏列表
 */
function getGoujiGames(req, res) {
    res.writeHead(200, {"Content-Type": "application/json; charset=utf-8"});
    res.end(JSON.stringify({
        success: true,
        data: {
            games: [
                {
                    id: 'shandong-gouji',
                    name: '山东够级',
                    description: '经典山东够级游戏，6人4副牌',
                    minPlayers: 6,
                    maxPlayers: 6,
                    features: ['标准规则', '联邦对战', '烧牌开点', '进贡结算'],
                    rules: {
                        cardCount: '4副牌共216张',
                        playerCount: '6人，每人36张',
                        federation: '3人一组，分两个联邦',
                        goujiCard: '5个10/4个J/3个Q/2个K或A/1个2或王',
                        burning: '非对家可抢够级牌，需每手挂王',
                        points: '开点需出够级牌并让对家无法管'
                    }
                }
            ]
        }
    });
}

/**
 * 创建够级房间
 */
function createGoujiRoom(req, res, database) {
    const userId = req.userId;
    const { roomName, isPrivate = false, maxPlayers = 6 } = req.body;

    // 验证用户
    const user = database.users.find(u => u.id === userId);
    if (!user) {
        res.writeHead(404, {"Content-Type": "application/json; charset=utf-8"});
        res.end(JSON.stringify({
            success: false,
            message: '用户不存在'
        }));
    }

    const newRoom = {
        id: 'gouji_' + crypto.randomUUID(),
        gameType: 'shandong-gouji',
        name: roomName || `${user.nickname || user.username}的够级房间`,
        isPrivate,
        maxPlayers: Math.min(maxPlayers, 6),
        players: [{
            id: userId,
            nickname: user.nickname || user.username,
            avatar: user.avatar || '🎮',
            isReady: true,
            isOwner: true
        }],
        createdBy: userId,
        createdAt: new Date().toISOString(),
        gameState: 'waiting',
        settings: {
            withPoints: true,      // 开启点贡
            withBurning: true,     // 开启烧牌
            withThreeBuy: true,    // 开启买三
            withFourBuy: true      // 开启买四
        }
    };

    database.goujiRooms = database.goujiRooms || [];
    database.goujiRooms.push(newRoom);
    res.writeHead(200, {"Content-Type": "application/json; charset=utf-8"});
    res.end(JSON.stringify({
        success: true,
        message: '够级房间创建成功',
        data: {
            roomId: newRoom.id,
            roomName: newRoom.name,
            maxPlayers: newRoom.maxPlayers,
            gameType: 'shandong-gouji'
        }
    });
}

/**
 * 获取够级房间列表
 */
function getGoujiRooms(req, res, database) {
    database.goujiRooms = database.goujiRooms || [];

    const availableRooms = database.goujiRooms.filter(room => {
        if (room.gameState !== 'waiting') return false;
        if (room.isPrivate) {
            // 私有房间需要验证是否是房主或被邀请
            const userId = req.userId;
            return room.players.some(p => p.id === userId) || room.createdBy === userId;
        }
        return true;
    });
    res.writeHead(200, {"Content-Type": "application/json; charset=utf-8"});
    res.end(JSON.stringify({
        success: true,
        data: {
            rooms: availableRooms.map(room => ({
                id: room.id,
                name: room.name,
                players: room.players.length,
                maxPlayers: room.maxPlayers,
                isPrivate: room.isPrivate,
                createdBy: room.createdBy,
                gameType: room.gameType,
                settings: room.settings
            })),
            total: availableRooms.length
        }
    });
}

/**
 * 加入够级房间
 */
function joinGoujiRoom(req, res, database) {
    const userId = req.userId;
    const { roomId } = req.body;

    if (!roomId) {
        res.writeHead(400, {"Content-Type": "application/json; charset=utf-8"});
        res.end(JSON.stringify({
            success: false,
            message: '房间ID不能为空'
        }));
    }

    database.goujiRooms = database.goujiRooms || [];
    const room = database.goujiRooms.find(r => r.id === roomId);

    if (!room) {
        res.writeHead(404, {"Content-Type": "application/json; charset=utf-8"});
        res.end(JSON.stringify({
            success: false,
            message: '房间不存在'
        }));
    }

    if (room.gameState !== 'waiting') {
        res.writeHead(400, {"Content-Type": "application/json; charset=utf-8"});
        res.end(JSON.stringify({
            success: false,
            message: '游戏已开始，无法加入'
        }));
    }

    if (room.players.length >= room.maxPlayers) {
        res.writeHead(403, {"Content-Type": "application/json; charset=utf-8"});
        res.end(JSON.stringify({
            success: false,
            message: '房间已满'
        }));
    }

    if (room.players.some(p => p.id === userId)) {
        res.writeHead(400, {"Content-Type": "application/json; charset=utf-8"});
        res.end(JSON.stringify({
            success: false,
            message: '您已经在房间中'
        }));
    }

    const user = database.users.find(u => u.id === userId);
    if (!user) {
        res.writeHead(404, {"Content-Type": "application/json; charset=utf-8"});
        res.end(JSON.stringify({
            success: false,
            message: '用户不存在'
        }));
    }

    // 加入房间
    room.players.push({
        id: userId,
        nickname: user.nickname || user.username,
        avatar: user.avatar || '🎮',
        isReady: false,
        isOwner: false
    });
    res.writeHead(200, {"Content-Type": "application/json; charset=utf-8"});
    res.end(JSON.stringify({
        success: true,
        message: '加入房间成功',
        data: {
            roomId: room.id,
            roomName: room.name,
            players: room.players.map((p, i) => ({
                id: p.id,
                nickname: p.nickname,
                avatar: p.avatar,
                position: i, // 座位号 0-5
                isReady: p.isReady,
                isOwner: p.isOwner
            })),
            maxPlayers: room.maxPlayers,
            gameType: room.gameType
        }
    });
}

/**
 * 准备/取消准备
 */
function readyGoujiRoom(req, res, database) {
    const userId = req.userId;
    const { roomId, ready } = req.body;

    database.goujiRooms = database.goujiRooms || [];
    const room = database.goujiRooms.find(r => r.id === roomId);

    if (!room) {
        res.writeHead(404, {"Content-Type": "application/json; charset=utf-8"});
        res.end(JSON.stringify({
            success: false,
            message: '房间不存在'
        }));
    }

    const player = room.players.find(p => p.id === userId);
    if (!player) {
        res.writeHead(403, {"Content-Type": "application/json; charset=utf-8"});
        res.end(JSON.stringify({
            success: false,
            message: '您不在房间中'
        }));
    }

    player.isReady = ready;

    // 检查是否所有人都准备了
    const allReady = room.players.length >= 6 && room.players.every(p => p.isReady);
    res.writeHead(200, {"Content-Type": "application/json; charset=utf-8"});
    res.end(JSON.stringify({
        success: true,
        message: ready ? '已准备' : '已取消准备',
        data: {
            roomId: room.id,
            allReady: allReady,
            players: room.players.map(p => ({
                id: p.id,
                nickname: p.nickname,
                isReady: p.isReady
            }))
        }
    });
}

/**
 * 开始够级游戏
 */
function startGoujiGame(req, res, database) {
    const userId = req.userId;
    const { roomId } = req.body;

    database.goujiRooms = database.goujiRooms || [];
    const room = database.goujiRooms.find(r => r.id === roomId);

    if (!room) {
        res.writeHead(404, {"Content-Type": "application/json; charset=utf-8"});
        res.end(JSON.stringify({
            success: false,
            message: '房间不存在'
        }));
    }

    if (room.createdBy !== userId) {
        res.writeHead(403, {"Content-Type": "application/json; charset=utf-8"});
        res.end(JSON.stringify({
            success: false,
            message: '只有房主可以开始游戏'
        }));
    }

    if (room.players.length < 6) {
        res.writeHead(400, {"Content-Type": "application/json; charset=utf-8"});
        res.end(JSON.stringify({
            success: false,
            message: '需要6人才能开始游戏'
        }));
    }

    // 创建游戏引擎实例
    const playerIds = room.players.map(p => p.id);
    const engine = new GoujiEngine();
    engine.initGame(roomId, playerIds);

    // 发牌
    const dealResult = engine.dealCards();

    // 保存游戏实例
    gameInstances.set(roomId, {
        engine: engine,
        room: room,
        startTime: new Date()
    });

    // 更新房间状态
    room.gameState = 'playing';
    room.startTime = new Date().toISOString();
    res.writeHead(200, {"Content-Type": "application/json; charset=utf-8"});
    res.end(JSON.stringify({
        success: true,
        message: '游戏开始！',
        data: {
            gameId: roomId,
            players: dealResult,
            firstPlayer: playerIds[0], // 亮3者先出牌（这里简化为1号位）
            settings: room.settings
        }
    });
}

/**
 * 出牌
 */
function playGoujiCards(req, res, database) {
    const userId = req.userId;
    const { roomId, cards } = req.body;

    if (!roomId || !cards || !Array.isArray(cards)) {
        res.writeHead(400, {"Content-Type": "application/json; charset=utf-8"});
        res.end(JSON.stringify({
            success: false,
            message: '参数不完整'
        }));
    }

    const gameData = gameInstances.get(roomId);
    if (!gameData) {
        res.writeHead(404, {"Content-Type": "application/json; charset=utf-8"});
        res.end(JSON.stringify({
            success: false,
            message: '游戏不存在或已结束'
        }));
    }

    const { engine } = gameData;

    // 验证是否是该玩家的回合
    const gameState = engine.getGameState();
    const currentPlayer = gameState.players[gameState.players.findIndex(p => p.cardCount > 0 && !p.isClosed)];

    if (currentPlayer.id !== userId) {
        res.writeHead(400, {"Content-Type": "application/json; charset=utf-8"});
        res.end(JSON.stringify({
            success: false,
            message: '现在不是您的回合'
        }));
    }

    // 出牌
    const result = engine.playCards(userId, cards);

    if (!result.success) {
        res.writeHead(400, {"Content-Type": "application/json; charset=utf-8"});
        res.end(JSON.stringify({
            success: false,
            message: result.error
        }));
    }

    // 检查游戏是否结束
    const newState = engine.getGameState();
    const closedCount = newState.players.filter(p => p.isClosed).length;

    if (closedCount >= 6) {
        // 游戏结束
        const scoreResult = engine.calculateScore();
        gameInstances.delete(roomId);

        const room = database.goujiRooms?.find(r => r.id === roomId);
        if (room) {
            room.gameState = 'finished';
            room.endTime = new Date().toISOString();
            room.result = scoreResult.data;
        }

        return res.json({
            success: true,
            message: '游戏结束',
            data: {
                ...result.data,
                gameOver: true,
                finalResult: scoreResult.data
            }
        });
    }
    res.writeHead(200, {"Content-Type": "application/json; charset=utf-8"});
    res.end(JSON.stringify({
        success: true,
        data: result.data
    });
}

/**
 * 过牌
 */
function passGoujiCard(req, res, database) {
    const userId = req.userId;
    const { roomId } = req.body;

    const gameData = gameInstances.get(roomId);
    if (!gameData) {
        res.writeHead(404, {"Content-Type": "application/json; charset=utf-8"});
        res.end(JSON.stringify({
            success: false,
            message: '游戏不存在或已结束'
        }));
    }

    const { engine } = gameData;
    const result = engine.passCard(userId);
    res.writeHead(200, {"Content-Type": "application/json; charset=utf-8"});
    res.end(JSON.stringify({
        success: true,
        data: result.data
    });
}

/**
 * 获取游戏状态
 */
function getGoujiGameState(req, res, database) {
    const { roomId } = req.query;

    const gameData = gameInstances.get(roomId);
    if (!gameData) {
        // 检查房间是否存在
        const room = database.goujiRooms?.find(r => r.id === roomId);
        if (room) {
            return res.json({
                success: true,
                data: {
                    room: room,
                    state: room.gameState
                }
            });
        }

        res.writeHead(404, {"Content-Type": "application/json; charset=utf-8"});
        res.end(JSON.stringify({
            success: false,
            message: '游戏不存在'
        }));
    }

    const { engine } = gameData;
    const state = engine.getGameState();

    // 获取玩家手牌（只返回数量，不返回具体牌）
    const players = state.players.map((p, i) => ({
        ...p,
        cards: undefined,
        cardCount: gameData.engine.players[i].cards.length,
        handInfo: {
            hasThree: gameData.engine.players[i].cards.some(c => c.rank === '3'),
            hasFour: gameData.engine.players[i].cards.some(c => c.rank === '4'),
            goujiCards: gameData.engine.players[i].cards.filter(c => engine.isGoujiCard([c])).length
        }
    }));
    res.writeHead(200, {"Content-Type": "application/json; charset=utf-8"});
    res.end(JSON.stringify({
        success: true,
        data: {
            gameId: roomId,
            state: state.state,
            players: players,
            lastPlay: state.lastPlay,
            isFourPlayerChaos: state.isFourPlayerChaos,
            currentRound: state.currentRound
        }
    });
}

/**
 * 买3
 */
function buyThree(req, res, database) {
    const userId = req.userId;
    const { roomId } = req.body;

    const gameData = gameInstances.get(roomId);
    if (!gameData) {
        res.writeHead(404, {"Content-Type": "application/json; charset=utf-8"});
        res.end(JSON.stringify({
            success: false,
            message: '游戏不存在'
        }));
    }

    const { engine } = gameData;
    const result = engine.buyThree(userId);
    res.writeHead(200, {"Content-Type": "application/json; charset=utf-8"});
    res.end(JSON.stringify({
        success: true,
        data: result.data
    });
}

/**
 * 获取规则说明
 */
function getGoujiRules(req, res) {
    res.writeHead(200, {"Content-Type": "application/json; charset=utf-8"});
    res.end(JSON.stringify({
        success: true,
        data: {
            name: '山东够级',
            description: '山东传统扑克游戏，6人4副牌对战',
            basics: {
                players: '6人',
                cards: '4副扑克牌，共216张',
                deal: '每人发36张牌'
            },
            federations: {
                description: '6人围坐，分成两个联邦（3人/联邦）',
                positions: '正三角形为一个联邦，倒三角形为另一个联邦',
                opponents: '对门为各自的够级对象'
            },
            cardOrder: {
                fromSmall: '3, 4, 5, 6, 7, 8, 9, 10, J, Q, K, A, 2, 小王, 大王',
                note: '除小王和大王外没有花色之分'
            },
            goujiCards: {
                definition: '能够发起够级攻击的牌',
                thresholds: {
                    '10': '5个或以上',
                    'J': '4个或以上',
                    'Q': '3个或以上',
                    'K': '2个或以上',
                    'A': '2个或以上',
                    '2': '1个或以上',
                    '王': '1个或以上（任何带王的牌）'
                }
            },
            keyConcepts: {
                opening: {
                    name: '开点',
                    description: '出够级牌后对家管不住，即为开点'
                },
                burning: {
                    name: '烧牌',
                    description: '非对家可抢够级牌，需每手都挂王（最后一把除外）'
                },
                fried: {
                    name: '被烧',
                    description: '被烧牌后，如果对家无法解烧，需要进烧贡'
                },
                three: {
                    name: '买三/闷三',
                    description: '没有3需要向对家买；出3前被管住为被闷，需进闷贡'
                },
                four: {
                    name: '买四/开点4',
                    description: '开点后才能出4'
                }
            },
            ranking: {
                first: '头科 - 第一个出完所有牌',
                second: '二科 - 第二个出完所有牌',
                third: '三科 - 第三个出完所有牌',
                fourth: '四科 - 第四个出完所有牌',
                fifth: '二落 - 倒数第二',
                last: '大落 - 最后一名'
            },
            tribute: {
                types: [
                    { name: '点贡', condition: '对家未开点', amount: '1张' },
                    { name: '烧贡', condition: '被烧牌', amount: '1张' },
                    { name: '闷贡', condition: '被闷三', amount: '1张' },
                    { name: '落贡', condition: '大落/二落', amount: '2张/1张' }
                ]
            }
        }
    });
}

module.exports = {
    getGoujiGames,
    createGoujiRoom,
    getGoujiRooms,
    joinGoujiRoom,
    readyGoujiRoom,
    startGoujiGame,
    playGoujiCards,
    passGoujiCard,
    getGoujiGameState,
    buyThree,
    getGoujiRules
};
