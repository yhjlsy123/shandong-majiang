/**
 * 麻将游戏服务 - 真实数据库实现
 * 包含游戏状态管理、吃碰杠胡逻辑、胡牌算法
 */

const crypto = require('crypto');

// 导入统一数据库配置
const db = require('../../../database');

// 麻将牌类型
const TILE_TYPES = {
  WAN: 'wan',    // 万子 1-9
  TIAO: 'tiao',  // 条子 1-9
  TONG: 'tong',  // 筒子 1-9
  WIND: 'wind',  // 风牌 东南西北
  DRAGON: 'dragon' // 箭牌 中发白
};

// 风牌
const WINDS = ['东', '南', '西', '北'];
// 箭牌
const DRAGONS = ['中', '发', '白'];

class MahjongService {
  constructor() {
    this.db = db.getDatabase();
    console.log('✅ 麻将游戏服务数据库连接成功');
  }

  /**
   * 创建136张麻将牌
   */
  createDeck() {
    const deck = [];
    let id = 0;

    // 万子、条子、筒子 (各4张x9种=108张)
    const suits = [
      { type: TILE_TYPES.WAN, prefix: '万' },
      { type: TILE_TYPES.TIAO, prefix: '条' },
      { type: TILE_TYPES.TONG, prefix: '筒' }
    ];

    for (const suit of suits) {
      for (let num = 1; num <= 9; num++) {
        for (let i = 0; i < 4; i++) {
          deck.push({
            id: `tile_${id++}`,
            type: suit.type,
            value: num,
            display: `${num}${suit.prefix}`
          });
        }
      }
    }

    // 风牌 (4张x4种=16张)
    for (const wind of WINDS) {
      for (let i = 0; i < 4; i++) {
        deck.push({
          id: `tile_${id++}`,
          type: TILE_TYPES.WIND,
          value: wind,
          display: wind
        });
      }
    }

    // 箭牌 (4张x3种=12张)
    for (const dragon of DRAGONS) {
      for (let i = 0; i < 4; i++) {
        deck.push({
          id: `tile_${id++}`,
          type: TILE_TYPES.DRAGON,
          value: dragon,
          display: dragon
        });
      }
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
   * 创建麻将游戏
   */
  createGame(roomId, playerIds) {
    const gameId = 'mahjong_' + crypto.randomUUID();

    // 验证玩家数量
    if (playerIds.length !== 4) {
      throw new Error('麻将游戏需要4名玩家');
    }

    // 创建牌组
    const deck = this.createDeck();

    // 保存游戏状态
    const stmt = this.db.prepare(`
      INSERT INTO mahjong_games (id, room_id, status, current_player_index, wall_tiles, discard_pile, prevailing_wind, round, created_at)
      VALUES (?, ?, 'waiting', 0, ?, '[]', '东', 1, datetime('now'))
    `);
    stmt.run(gameId, roomId, JSON.stringify(deck.slice(56))); // 剩余牌墙

    // 发牌：庄家14张，其他13张
    const playerStmt = this.db.prepare(`
      INSERT INTO mahjong_players (game_id, user_id, player_index, hand_tiles, exposed_sets, discarded_tiles, is_ready, seat_wind, score)
      VALUES (?, ?, ?, ?, '[]', '[]', 0, ?, 0)
    `);

    const seatWinds = ['东', '南', '西', '北'];
    for (let i = 0; i < 4; i++) {
      const tileCount = i === 0 ? 14 : 13; // 庄家14张
      const startIndex = i === 0 ? 0 : (13 + (i - 1) * 13);
      const playerTiles = deck.slice(startIndex, startIndex + tileCount);
      
      playerStmt.run(gameId, playerIds[i], i, JSON.stringify(playerTiles), seatWinds[i]);
    }

    return {
      success: true,
      message: '麻将游戏创建成功',
      data: {
        gameId,
        roomId,
        status: 'waiting',
        players: playerIds.map((id, index) => ({
          userId: id,
          index,
          cardCount: index === 0 ? 14 : 13,
          seatWind: seatWinds[index]
        }))
      }
    };
  }

  /**
   * 开始游戏
   */
  startGame(gameId) {
    const game = this.db.prepare('SELECT * FROM mahjong_games WHERE id = ?').get(gameId);
    if (!game) {
      throw new Error('游戏不存在');
    }

    this.db.prepare(`UPDATE mahjong_games SET status = 'playing', updated_at = datetime('now') WHERE id = ?`).run(gameId);

    return {
      success: true,
      message: '麻将游戏开始',
      data: { gameId, status: 'playing' }
    };
  }

  /**
   * 获取游戏状态
   */
  getGameState(gameId, userId) {
    const game = this.db.prepare('SELECT * FROM mahjong_games WHERE id = ?').get(gameId);
    if (!game) {
      throw new Error('游戏不存在');
    }

    const players = this.db.prepare('SELECT * FROM mahjong_players WHERE game_id = ?').all(gameId);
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
        prevailingWind: game.prevailing_wind,
        round: game.round,
        wallTileCount: JSON.parse(game.wall_tiles || '[]').length,
        discardPile: JSON.parse(game.discard_pile || '[]'),
        myTiles: JSON.parse(currentPlayer.hand_tiles || '[]'),
        myExposedSets: JSON.parse(currentPlayer.exposed_sets || '[]'),
        myIndex: currentPlayer.player_index,
        mySeatWind: currentPlayer.seat_wind,
        isReady: currentPlayer.is_ready,
        players: players.map(p => ({
          userId: p.user_id,
          index: p.player_index,
          cardCount: JSON.parse(p.hand_tiles || '[]').length,
          exposedSets: JSON.parse(p.exposed_sets || '[]').length,
          seatWind: p.seat_wind,
          score: p.score
        }))
      }
    };
  }

  /**
   * 摸牌
   */
  drawTile(gameId, userId) {
    const game = this.db.prepare('SELECT * FROM mahjong_games WHERE id = ?').get(gameId);
    if (!game || game.status !== 'playing') {
      throw new Error('游戏未在进行中');
    }

    const player = this.db.prepare('SELECT * FROM mahjong_players WHERE game_id = ? AND user_id = ?').get(gameId, userId);
    if (!player) {
      throw new Error('玩家不在游戏中');
    }

    // 检查是否轮到该玩家
    if (player.player_index !== game.current_player_index) {
      throw new Error('还没轮到您');
    }

    // 从牌墙摸牌
    const wallTiles = JSON.parse(game.wall_tiles || '[]');
    if (wallTiles.length === 0) {
      throw new Error('牌墙已空');
    }

    const drawnTile = wallTiles.pop();
    const handTiles = JSON.parse(player.hand_tiles || '[]');
    handTiles.push(drawnTile);

    // 更新数据库
    this.db.prepare(`UPDATE mahjong_players SET hand_tiles = ? WHERE game_id = ? AND user_id = ?`)
      .run(JSON.stringify(handTiles), gameId, userId);
    
    this.db.prepare(`UPDATE mahjong_games SET wall_tiles = ? WHERE id = ?`)
      .run(JSON.stringify(wallTiles), gameId);

    // 检查是否可以胡牌
    const canWin = this.checkWin(handTiles);

    return {
      success: true,
      message: '摸牌成功',
      data: {
        drawnTile,
        handTileCount: handTiles.length,
        wallTileCount: wallTiles.length,
        canWin
      }
    };
  }

  /**
   * 出牌
   */
  playTile(gameId, userId, tileId) {
    const game = this.db.prepare('SELECT * FROM mahjong_games WHERE id = ?').get(gameId);
    if (!game || game.status !== 'playing') {
      throw new Error('游戏未在进行中');
    }

    const player = this.db.prepare('SELECT * FROM mahjong_players WHERE game_id = ? AND user_id = ?').get(gameId, userId);
    if (!player) {
      throw new Error('玩家不在游戏中');
    }

    if (player.player_index !== game.current_player_index) {
      throw new Error('还没轮到您');
    }

    // 找到并移除手牌
    const handTiles = JSON.parse(player.hand_tiles || '[]');
    const tileIndex = handTiles.findIndex(t => t.id === tileId);
    
    if (tileIndex === -1) {
      throw new Error('手牌中没有这张牌');
    }

    const playedTile = handTiles.splice(tileIndex, 1)[0];

    // 更新手牌和牌河
    const discardPile = JSON.parse(game.discard_pile || '[]');
    discardPile.push({
      tile: playedTile,
      playerIndex: player.player_index
    });

    const nextPlayerIndex = (game.current_player_index + 1) % 4;

    this.db.prepare(`UPDATE mahjong_players SET hand_tiles = ? WHERE game_id = ? AND user_id = ?`)
      .run(JSON.stringify(handTiles), gameId, userId);
    
    this.db.prepare(`UPDATE mahjong_games SET discard_pile = ?, current_player_index = ?, updated_at = datetime('now') WHERE id = ?`)
      .run(JSON.stringify(discardPile), nextPlayerIndex, gameId);

    return {
      success: true,
      message: '出牌成功',
      data: {
        playedTile,
        nextPlayerIndex
      }
    };
  }

  /**
   * 吃牌
   */
  chi(gameId, userId, tileId, combination) {
    // combination: [tile1, tile2] 与出的牌组成顺子
    const game = this.db.prepare('SELECT * FROM mahjong_games WHERE id = ?').get(gameId);
    const player = this.db.prepare('SELECT * FROM mahjong_players WHERE game_id = ? AND user_id = ?').get(gameId, userId);
    
    // 获取牌河最后一张
    const discardPile = JSON.parse(game.discard_pile || '[]');
    if (discardPile.length === 0) {
      throw new Error('牌河为空');
    }

    const lastDiscard = discardPile[discardPile.length - 1];
    if (lastDiscard.playerIndex === player.player_index) {
      throw new Error('不能吃自己的牌');
    }

    // 验证组合
    const handTiles = JSON.parse(player.hand_tiles || '[]');
    const combinationTiles = combination.map(id => handTiles.find(t => t.id === id));
    
    if (combinationTiles.some(t => !t)) {
      throw new Error('手牌中没有指定的牌');
    }

    // 验证是否为顺子
    const allTiles = [...combinationTiles, lastDiscard.tile];
    if (!this.isSequence(allTiles)) {
      throw new Error('不是有效的顺子');
    }

    // 执行吃牌
    const newHandTiles = handTiles.filter(t => !combination.includes(t.id));
    const exposedSets = JSON.parse(player.exposed_sets || '[]');
    exposedSets.push({
      type: 'chi',
      tiles: allTiles,
      from: lastDiscard.playerIndex
    });

    // 移除牌河的最后一张
    discardPile.pop();

    this.db.prepare(`UPDATE mahjong_players SET hand_tiles = ?, exposed_sets = ? WHERE game_id = ? AND user_id = ?`)
      .run(JSON.stringify(newHandTiles), JSON.stringify(exposedSets), gameId, userId);
    
    this.db.prepare(`UPDATE mahjong_games SET discard_pile = ?, current_player_index = ? WHERE id = ?`)
      .run(JSON.stringify(discardPile), player.player_index, gameId);

    return {
      success: true,
      message: '吃牌成功',
      data: { exposedSet: exposedSets[exposedSets.length - 1] }
    };
  }

  /**
   * 碰牌
   */
  peng(gameId, userId, tileId) {
    const game = this.db.prepare('SELECT * FROM mahjong_games WHERE id = ?').get(gameId);
    const player = this.db.prepare('SELECT * FROM mahjong_players WHERE game_id = ? AND user_id = ?').get(gameId, userId);

    const discardPile = JSON.parse(game.discard_pile || '[]');
    if (discardPile.length === 0) {
      throw new Error('牌河为空');
    }

    const lastDiscard = discardPile[discardPile.length - 1];
    const handTiles = JSON.parse(player.hand_tiles || '[]');

    // 找出手牌中相同的两张
    const sameTiles = handTiles.filter(t => 
      t.type === lastDiscard.tile.type && t.value === lastDiscard.tile.value
    );

    if (sameTiles.length < 2) {
      throw new Error('没有足够的牌碰');
    }

    // 执行碰牌
    const tilesToRemove = sameTiles.slice(0, 2).map(t => t.id);
    const newHandTiles = handTiles.filter(t => !tilesToRemove.includes(t.id));
    
    const exposedSets = JSON.parse(player.exposed_sets || '[]');
    exposedSets.push({
      type: 'peng',
      tiles: [sameTiles[0], sameTiles[1], lastDiscard.tile],
      from: lastDiscard.playerIndex
    });

    discardPile.pop();

    this.db.prepare(`UPDATE mahjong_players SET hand_tiles = ?, exposed_sets = ? WHERE game_id = ? AND user_id = ?`)
      .run(JSON.stringify(newHandTiles), JSON.stringify(exposedSets), gameId, userId);
    
    this.db.prepare(`UPDATE mahjong_games SET discard_pile = ?, current_player_index = ? WHERE id = ?`)
      .run(JSON.stringify(discardPile), player.player_index, gameId);

    return {
      success: true,
      message: '碰牌成功',
      data: { exposedSet: exposedSets[exposedSets.length - 1] }
    };
  }

  /**
   * 杠牌
   */
  gang(gameId, userId, tileId, type = 'ming') {
    // type: ming(明杠), an(暗杠), jia(加杠)
    const game = this.db.prepare('SELECT * FROM mahjong_games WHERE id = ?').get(gameId);
    const player = this.db.prepare('SELECT * FROM mahjong_players WHERE game_id = ? AND user_id = ?').get(gameId, userId);
    const handTiles = JSON.parse(player.hand_tiles || '[]');

    let gangTiles = [];
    let fromPlayer = -1;

    if (type === 'ming') {
      // 明杠：牌河最后一张
      const discardPile = JSON.parse(game.discard_pile || '[]');
      const lastDiscard = discardPile[discardPile.length - 1];
      const sameTiles = handTiles.filter(t => 
        t.type === lastDiscard.tile.type && t.value === lastDiscard.tile.value
      );
      if (sameTiles.length < 3) {
        throw new Error('没有足够的牌明杠');
      }
      gangTiles = [sameTiles[0], sameTiles[1], sameTiles[2], lastDiscard.tile];
      fromPlayer = lastDiscard.playerIndex;
      discardPile.pop();
      this.db.prepare(`UPDATE mahjong_games SET discard_pile = ? WHERE id = ?`).run(JSON.stringify(discardPile), gameId);
    } else if (type === 'an') {
      // 暗杠：手牌中有4张相同的
      const tile = handTiles.find(t => t.id === tileId);
      const sameTiles = handTiles.filter(t => 
        t.type === tile.type && t.value === tile.value
      );
      if (sameTiles.length < 4) {
        throw new Error('没有足够的牌暗杠');
      }
      gangTiles = sameTiles;
    }

    // 执行杠牌
    const tilesToRemove = gangTiles.map(t => t.id);
    const newHandTiles = handTiles.filter(t => !tilesToRemove.includes(t.id));
    
    const exposedSets = JSON.parse(player.exposed_sets || '[]');
    exposedSets.push({
      type: 'gang',
      gangType: type,
      tiles: gangTiles,
      from: fromPlayer
    });

    this.db.prepare(`UPDATE mahjong_players SET hand_tiles = ?, exposed_sets = ? WHERE game_id = ? AND user_id = ?`)
      .run(JSON.stringify(newHandTiles), JSON.stringify(exposedSets), gameId, userId);
    
    this.db.prepare(`UPDATE mahjong_games SET current_player_index = ? WHERE id = ?`)
      .run(player.player_index, gameId);

    // 杠后摸牌（从牌墙末尾摸，实际是补花位置）
    const wallTiles = JSON.parse(game.wall_tiles || '[]');
    if (wallTiles.length > 0) {
      const drawnTile = wallTiles.pop();
      newHandTiles.push(drawnTile);
      this.db.prepare(`UPDATE mahjong_players SET hand_tiles = ? WHERE game_id = ? AND user_id = ?`)
        .run(JSON.stringify(newHandTiles), gameId, userId);
      this.db.prepare(`UPDATE mahjong_games SET wall_tiles = ? WHERE id = ?`)
        .run(JSON.stringify(wallTiles), gameId);
    }

    return {
      success: true,
      message: '杠牌成功',
      data: { 
        exposedSet: exposedSets[exposedSets.length - 1],
        gangType: type
      }
    };
  }

  /**
   * 胡牌检查
   */
  checkWin(tiles) {
    if (tiles.length !== 14 && tiles.length !== 13) {
      return false;
    }

    // 简化版胡牌检查：检查是否为常规胡牌（4面子+1对将）
    // 实际项目中需要更复杂的胡牌算法
    
    // 七对检查
    if (this.isSevenPairs([...tiles])) {
      return { canWin: true, type: 'seven_pairs' };
    }

    // 常规胡牌检查
    if (this.isStandardWin([...tiles])) {
      return { canWin: true, type: 'standard' };
    }

    return { canWin: false };
  }

  /**
   * 是否是顺子
   */
  isSequence(tiles) {
    if (tiles.length !== 3) return false;
    
    // 排序
    tiles.sort((a, b) => {
      if (a.type !== b.type) return false;
      return a.value - b.value;
    });

    // 必须是同花色数字牌
    const types = new Set(tiles.map(t => t.type));
    if (types.size !== 1) return false;
    
    const type = tiles[0].type;
    if (type === TILE_TYPES.WIND || type === TILE_TYPES.DRAGON) {
      return false;
    }

    // 检查是否为连续数字
    const values = tiles.map(t => t.value).sort((a, b) => a - b);
    return values[1] === values[0] + 1 && values[2] === values[1] + 1;
  }

  /**
   * 是否是刻子（三张相同）
   */
  isTriplet(tiles) {
    if (tiles.length !== 3) return false;
    return tiles.every(t => t.type === tiles[0].type && t.value === tiles[0].value);
  }

  /**
   * 是否是对子
   */
  isPair(tiles) {
    if (tiles.length !== 2) return false;
    return tiles[0].type === tiles[1].type && tiles[0].value === tiles[1].value;
  }

  /**
   * 七对检查
   */
  isSevenPairs(tiles) {
    if (tiles.length !== 14) return false;
    
    const tileCounts = {};
    for (const tile of tiles) {
      const key = `${tile.type}_${tile.value}`;
      tileCounts[key] = (tileCounts[key] || 0) + 1;
    }

    const counts = Object.values(tileCounts);
    return counts.length === 7 && counts.every(c => c === 2);
  }

  /**
   * 常规胡牌检查（简化版）
   */
  isStandardWin(tiles) {
    if (tiles.length % 3 !== 2) return false;

    // 使用递归回溯检查
    return this.tryWin([...tiles]);
  }

  tryWin(tiles) {
    if (tiles.length === 0) return true;
    if (tiles.length === 2) return this.isPair(tiles);

    // 尝试找将
    for (let i = 0; i < tiles.length - 1; i++) {
      for (let j = i + 1; j < tiles.length; j++) {
        if (this.isPair([tiles[i], tiles[j]])) {
          const remaining = tiles.filter((_, idx) => idx !== i && idx !== j);
          if (this.tryCompleteSets(remaining)) {
            return true;
          }
        }
      }
    }

    return false;
  }

  tryCompleteSets(tiles) {
    if (tiles.length === 0) return true;

    // 尝试刻子
    if (tiles.length >= 3 && this.isTriplet(tiles.slice(0, 3))) {
      if (this.tryCompleteSets(tiles.slice(3))) return true;
    }

    // 尝试顺子
    // 简化为找三张连续的牌
    for (let i = 0; i < tiles.length - 2; i++) {
      for (let j = i + 1; j < tiles.length - 1; j++) {
        for (let k = j + 1; k < tiles.length; k++) {
          if (this.isSequence([tiles[i], tiles[j], tiles[k]])) {
            const remaining = tiles.filter((_, idx) => idx !== i && idx !== j && idx !== k);
            if (this.tryCompleteSets(remaining)) return true;
          }
        }
      }
    }

    return false;
  }

  /**
   * 结束游戏
   */
  endGame(gameId, winnerId, winType) {
    const game = this.db.prepare('SELECT * FROM mahjong_games WHERE id = ?').get(gameId);
    if (!game) {
      throw new Error('游戏不存在');
    }

    const players = this.db.prepare('SELECT * FROM mahjong_players WHERE game_id = ?').all(gameId);

    // 计算分数
    const results = players.map(p => ({
      userId: p.user_id,
      isWinner: p.user_id === winnerId,
      score: p.user_id === winnerId ? 100 : -30,
      exposedSets: JSON.parse(p.exposed_sets || '[]').length
    }));

    this.db.prepare(`UPDATE mahjong_games SET status = 'finished', ended_at = datetime('now') WHERE id = ?`).run(gameId);

    return {
      success: true,
      message: '麻将游戏结束',
      data: {
        winnerId,
        winType,
        results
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
module.exports = new MahjongService();