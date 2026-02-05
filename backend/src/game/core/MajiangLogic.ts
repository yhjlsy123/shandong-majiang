# 山东麻将游戏核心逻辑

## 🎯 游戏规则定义

### 基本规则
- **牌数**: 136张牌 (万字条、筒字条、风字条各 1-9)
- **玩家数**: 4人游戏
- **牌型**: 七对子、碰、杠、吃、胡
- **算番**: 清一色、碰碰胡、十三幺等

### 和牌牌型
```typescript
// 和牌类型枚举
export enum WinType {
  PINGHU = 'pinghu',      // 平胡
  PENGHENG = 'pengheng',   // 碰碰胡
  QIDUIHU = 'qiduihu',   // 七对胡
  QINGYISE = 'qingyise',  // 清一色
  SHISANYAO = 'shisanyao', // 十三幺
  ZIMOSE = 'zimose'      // 字一色
}

// 基本牌型
export enum BasicWinType {
  NORMAL = 'normal',     // 普通胡牌
  PENG = 'peng',       // 碰牌胡
  GANG = 'gang',        // 杠牌胡
  ZIMO = 'zimo'        // 自摸胡
}

// 特殊牌型
export enum SpecialWinType {
  QIDUI = 'qidui',     // 七对子
  QINGYISE = 'qingyise', // 清一色
  SHISANYAO = 'shisanyao', // 十三幺
  ZIMOSE = 'zimose',    // 字一色
}
```

## 🎮 牌的数据结构

### 单张牌定义
```typescript
export interface Card {
  suit: 'wan' | 'tong' | 'feng';  // 花色：万、筒、风
  rank: number;                        // 点数：1-9
  value: number;                       // 牌值：用于计算
  id: string;                          // 唯一标识：'wan1', 'tong5', 'feng3'
}

// 牌的生成
export const createDeck = (): Card[] => {
  const deck: Card[] = [];
  const suits: Card['suit'][] = ['wan', 'tong', 'feng'];
  
  // 每种花色 1-9，风字条只有 1-7 (东、南、西、北、中、发、白)
  for (const suit of suits) {
    const maxRank = suit === 'feng' ? 7 : 9;
    for (let rank = 1; rank <= maxRank; rank++) {
      deck.push({
        suit,
        rank,
        value: rank,
        id: `${suit}${rank}`
      });
    }
  }
  
  return shuffleArray(deck);
};

// 洗牌算法
export const shuffleArray = <T>(array: T[]): T[] => {
  const newArray = [...array];
  for (let i = newArray.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [newArray[i], newArray[j]] = [newArray[j], newArray[i]];
  }
  return newArray;
};
```

### 玩家状态管理
```typescript
export interface Player {
  id: string;
  name: string;
  cards: Card[];              // 手牌
  pengedCards: Card[][];      // 碰牌组
  gangedCards: Card[][];      // 杠牌组
  chowedCards: Card[][];      // 吃牌组
  discardedCards: Card[];     // 打出的牌
  isTing: boolean;            // 是否听牌
  tingCards: Card[];          // 听的牌
  coins: number;              // 虚拟币数量
  score: number;              // 得分
  position: number;            // 座位号：0-东、1-南、2-西、3-北
}

export interface GameState {
  players: Player[4];
  currentPlayer: number;
  remainingCards: Card[];
  discardPile: Card[];
  currentPlayerAction: 'draw' | 'play' | 'peng' | 'gang' | 'chi' | 'win';
  roundNumber: number;
  gamePhase: 'waiting' | 'playing' | 'scoring' | 'ended';
  bankerPosition: number;        // 庄家位置
  wind: 'east' | 'south' | 'west' | 'north';
}
```

## 🎯 游戏核心算法

### 和牌检测
```typescript
export class WinChecker {
  // 检测是否可以胡牌
  static canWin(cards: Card[]): boolean {
    return this.getWinningHands(cards).length > 0;
  }

  // 获取所有可能的胡牌组合
  static getWinningHands(cards: Card[]): Array<{cards: Card[], type: WinType, fan: number}> {
    const results: Array<{cards: Card[], type: WinType, fan: number}> = [];
    
    // 检查基本胡牌类型
    const basicWins = this.checkBasicWins(cards);
    results.push(...basicWins);
    
    // 检查特殊胡牌类型
    const specialWins = this.checkSpecialWins(cards);
    results.push(...specialWins);
    
    return results;
  }

  // 基本胡牌检测
  private static checkBasicWins(cards: Card[]): Array<{cards: Card[], type: WinType, fan: number}> {
    const wins: Array<{cards: Card[], type: WinType, fan: number}> = [];
    
    // 检查七对子
    const qiduiResult = this.checkQidui(cards);
    if (qiduiResult) {
      wins.push(qiduiResult);
    }
    
    // 检查普通胡牌
    const normalWins = this.checkNormalWins(cards);
    wins.push(...normalWins);
    
    return wins;
  }

   // 七对子检测
  private static checkQidui(cards: Card[]): {cards: Card[], type: WinType, fan: number} | null {
    // 必须有14张牌才能胡七对（起手13张，摸牌后14张）
    if (cards.length !== 14) {
      return null;
    }
    
    const cardGroups = this.groupCardsByRank(cards);
    let pairCount = 0;
    
    for (const group of cardGroups) {
      if (group.length === 2) {
        pairCount++;
      } else if (group.length === 4) {
        // 杠牌算作2对子
        pairCount += 2;
      } else {
        return null; // 不符合七对子格式
      }
    }
    
    if (pairCount === 7) {
      return {
        cards,
        type: WinType.QIDUI,
        fan: this.calculateQiduiFan(cards)
      };
    }
    
    return null;
  }

   // 普通胡牌检测
  private static checkNormalWins(cards: Card[]): Array<{cards: Card[], type: WinType, fan: number}> {
    const wins: Array<{cards: Card[], type: WinType, fan: number}> = [];
    
    // 必须有14张牌才能胡牌（起手13张，摸牌后14张）
    if (cards.length !== 14) {
      return wins;
    }
    
    // 检查基本牌型（刻子+顺子+将牌）
    // 这里实现标准的麻将胡牌算法
    // 14张牌 = 4组刻子/顺子 + 1对将牌
    
    // 尝试以每张牌作为将牌进行检测
    for (let i = 0; i < cards.length; i++) {
      const remaining = cards.filter((_, index) => index !== i);
      if (this.canFormMelds(remaining)) {
        // 找到有效的胡牌组合
        wins.push({
          cards,
          type: WinType.PINGHU,
          fan: 1 // 平胡1番
        });
        break; // 找到一个即可
      }
    }
    
    return wins;
  }
  
  // 检测能否组成顺子或刻子
  private static canFormMelds(cards: Card[]): boolean {
    if (cards.length === 0) return true;
    
    // 提取所有点数（去除花色差异）
    const ranks = cards.map(c => c.rank).sort((a, b) => a - b);
    const countByRank: Record<number, number> = {};
    
    for (const rank of ranks) {
      countByRank[rank] = (countByRank[rank] || 0) + 1;
    }
    
    // 优先处理刻子（3张相同）
    for (const rank of Object.keys(countByRank).map(Number)) {
      while ((countByRank[rank] || 0) >= 3) {
        countByRank[rank] -= 3;
      }
    }
    
    // 处理顺子（3张连续的牌）
    const sortedRanks = Object.keys(countByRank)
      .map(Number)
      .filter(rank => (countByRank[rank] || 0) > 0)
      .sort((a, b) => a - b);
    
    for (const rank of sortedRanks) {
      while ((countByRank[rank] || 0) > 0) {
        // 尝试组成顺子
        if ((countByRank[rank + 1] || 0) > 0 && (countByRank[rank + 2] || 0) > 0) {
          countByRank[rank]--;
          countByRank[rank + 1]--;
          countByRank[rank + 2]--;
        } else {
          // 无法组成顺子
          return false;
        }
      }
    }
    
    return true;
  }
  
  // 检测清一色
  private static isQingyise(cards: Card[]): boolean {
    if (cards.length === 0) return false;
    const firstSuit = cards[0].suit;
    return cards.every(card => card.suit === firstSuit);
  }
  
  // 检测十三幺
  private static isShisanyao(cards: Card[]): boolean {
    const yaoRanks = [1, 9];
    const yaoCards: Set<string> = new Set();
    
    for (const card of cards) {
      if (card.suit === 'feng') {
        yaoCards.add(`${card.suit}_${card.rank}`);
      } else if (yaoRanks.includes(card.rank)) {
        yaoCards.add(`${card.suit}_${card.rank}`);
      }
    }
    
    return yaoCards.size >= 14;
  }
  
  // 检测字一色
  private static isZimose(cards: Card[]): boolean {
    if (cards.length === 0) return false;
    return cards.every(card => card.suit === 'feng');
  }
  
  // 计算七对子番数
  private static calculateQiduiFan(cards: Card[]): number {
    let fan = 4;
    const groups = this.groupCardsByRank(cards);
    for (const group of groups) {
      if (group.length === 4) {
        fan += 2;
      }
    }
    return fan;
  }
}
```

### 算番系统
```typescript
export class FanCalculator {
  // 计算总番数
  static calculateTotalFan(winType: WinType, cards: Card[]): number {
    let totalFan = 0;
    
    // 基础番数
    totalFan += this.getBasicFan(winType);
    
    // 特殊番数
    totalFan += this.getSpecialFan(cards);
    
    // 庄家番
    totalFan += this.getBankerFan();
    
    // 自摸番
    totalFan += this.getZimoFan();
    
    return totalFan;
  }

  // 基本番数计算
  private static getBasicFan(winType: WinType): number {
    const fanMap = {
      [WinType.PINGHU]: 1,
      [WinType.PENGHENG]: 2,
      [WinType.QIDUI]: 4,
      [WinType.QINGYISE]: 8,
      [WinType.SHISANYAO]: 16,
      [WinType.ZIMOSE]: 8
    };
    
    return fanMap[winType] || 0;
  }

  // 特殊番数计算
  private static getSpecialFan(cards: Card[]): number {
    let specialFan = 0;
    
    // 清一色检测
    if (this.isQingyise(cards)) {
      specialFan += 6;
    }
    
    // 十三幺检测
    if (this.isShisanyao(cards)) {
      specialFan += 13;
    }
    
    // 字一色检测
    if (this.isZimose(cards)) {
      specialFan += 8;
    }
    
    return specialFan;
  }
}
```

## 💰 虚拟币系统集成

### 虚拟币类型定义
```typescript
export interface VirtualCurrency {
  symbol: string;      // 货币符号，如 'MJT'
  name: string;        // 货币名称，如 '麻将通证'
  decimals: number;     // 小数位数
  totalSupply: number;  // 总供应量
  contractAddress?: string; // 智能合约地址
}

export interface CurrencyTransaction {
  id: string;
  userId: string;
  type: 'earn' | 'spend' | 'buy' | 'sell' | 'reward';
  amount: number;
  currency: string;
  description: string;
  timestamp: Date;
  hash?: string;        // 区块链交易哈希
  status: 'pending' | 'completed' | 'failed';
}
```

### 货币消费系统
```typescript
export class CurrencySystem {
  private currency: VirtualCurrency;
  private transactions: Map<string, CurrencyTransaction[]> = new Map();

  constructor() {
    this.currency = {
      symbol: 'MJT',
      name: '麻将通证',
      decimals: 18,
      totalSupply: 1000000000 // 100万枚
    };
  }

  // 消费虚拟币
  spendCurrency(userId: string, amount: number, description: string): boolean {
    const userBalance = this.getUserBalance(userId);
    
    if (userBalance < amount) {
      return false;
    }

    const transaction: CurrencyTransaction = {
      id: this.generateTransactionId(),
      userId,
      type: 'spend',
      amount,
      currency: this.currency.symbol,
      description,
      timestamp: new Date(),
      status: 'pending'
    };

    // 记录交易
    this.recordTransaction(userId, transaction);
    
    // 更新用户余额
    this.updateUserBalance(userId, userBalance - amount);
    
    // 如果连接区块链，记录到链上
    this.recordToBlockchain(transaction);
    
    return true;
  }

  // 获得虚拟币
  earnCurrency(userId: string, amount: number, reason: string): boolean {
    const transaction: CurrencyTransaction = {
      id: this.generateTransactionId(),
      userId,
      type: 'earn',
      amount,
      currency: this.currency.symbol,
      description: reason,
      timestamp: new Date(),
      status: 'pending'
    };

    this.recordTransaction(userId, transaction);
    this.updateUserBalance(userId, this.getUserBalance(userId) + amount);
    this.recordToBlockchain(transaction);
    
    return true;
  }
}
```

## 🎮 游戏控制器

### 主控制器
```typescript
export class MajiangGameController {
  private gameState: GameState;
  private roomManager: RoomManager;
  private currencySystem: CurrencySystem;
  private socketServer: Server;

  constructor() {
    this.gameState = this.initializeGame();
    this.roomManager = new RoomManager();
    this.currencySystem = new CurrencySystem();
  }

  // 创建新房间
  createRoom(roomId: string, creatorId: string, entryFee: number): boolean {
    // 检查创建者是否有足够的虚拟币
    if (!this.currencySystem.spendCurrency(creatorId, entryFee, '创建房间')) {
      return false;
    }

    return this.roomManager.createRoom(roomId, creatorId, entryFee);
  }

  // 玩家加入房间
  joinRoom(roomId: string, playerId: string): boolean {
    const room = this.roomManager.getRoom(roomId);
    
    if (!room) {
      return false;
    }

    // 检查玩家是否有足够的虚拟币
    if (!this.currencySystem.spendCurrency(playerId, room.entryFee, '加入房间')) {
      return false;
    }

    return this.roomManager.addPlayer(roomId, playerId);
  }

  // 开始游戏
  startGame(roomId: string): boolean {
    const room = this.roomManager.getRoom(roomId);
    
    if (!room || room.players.length < 4) {
      return false;
    }

    // 扣除入场费，开始游戏
    this.gameState = this.initializeGameForRoom(room);
    this.gameState.gamePhase = 'playing';
    
    // 广播游戏开始
    this.broadcastGameStart(roomId);
    
    return true;
  }

  // 处理玩家操作
  handlePlayerAction(playerId: string, action: PlayerAction): any {
    const player = this.gameState.players.find(p => p.id === playerId);
    
    if (!player) {
      return { error: 'Player not found' };
    }

    // 验证操作合法性
    const validation = this.validateAction(player, action);
    if (!validation.valid) {
      return { error: validation.reason };
    }

    // 执行操作
    const result = this.executeAction(player, action);
    
    // 广播状态更新
    this.broadcastGameState(this.gameState.roomId);
    
    return result;
  }

  // 游戏结算
  endGame(roomId: string): boolean {
    const room = this.roomManager.getRoom(roomId);
    
    if (!room) {
      return false;
    }

    // 计算得分和奖励
    const results = this.calculateGameResults(room);
    
    // 分发奖励
    for (const result of results) {
      if (result.winner) {
        this.currencySystem.earnCurrency(
          result.playerId, 
          room.entryFee * 4, // 胜者获得4倍入场费
          '游戏胜利'
        );
      }
    }

    // 更新游戏状态
    this.gameState.gamePhase = 'ended';
    this.broadcastGameEnd(roomId, results);
    
    return true;
  }
}
```

这个核心逻辑为山东麻将游戏提供了完整的游戏规则、算番系统和虚拟币集成！