# 山东够级游戏 - 业务明细与实现详细说明

**文档版本**: 1.0  
**生成日期**: 2026年2月5日  
**项目**: shandong-majiang (gouji.html)

---

## 目录

1. [项目概述](#1-项目概述)
2. [核心数据结构](#2-核心数据结构)
3. [游戏规则实现](#3-游戏规则实现)
4. [进贡与烧牌系统](#4-进贡与烧牌系统)
5. [联邦与积分系统](#5-联邦与积分系统)
6. [AI系统](#6-ai系统)
7. [UI渲染系统](#7-ui渲染系统)
8. [用户交互系统](#8-用户交互系统)
9. [配置与持久化](#9-配置与持久化)
10. [音效系统](#10-音效系统)

---

## 1. 项目概述

### 1.1 游戏简介

山东够级是山东省流行的6人纸牌游戏，使用4-6副扑克牌（216-324张），玩家分为两个联邦（A联邦vs B联邦），通过出完手牌的顺序决定排名。

### 1.2 技术架构

| 组件 | 技术实现 |
|------|----------|
| 前端 | 原生HTML/CSS/JavaScript |
| UI框架 | Font Awesome 6.4图标库 |
| 字体 | Noto Sans SC |
| 音频 | Web Audio API |
| 持久化 | localStorage |
| 代码规模 | 4,584行 |

### 1.3 玩家布局

```
位置布局图:
        玩家5 (AI-钱七)
            ↑
玩家4 (AI-赵六) ← → 玩家0 (AI-张三)
            ↓
        玩家3 (我) ← 中心出牌区
            ↓
        玩家2 (AI-王五)
        玩家1 (AI-李四)

联邦分配:
- A联邦: 玩家0, 2, 5
- B联邦: 玩家1, 3, 4

对头关系:
- 玩家0 ↔ 玩家3
- 玩家1 ↔ 玩家3
- 玩家2 ↔ 玩家3
- 玩家3 ↔ 玩家0, 1, 2
- 玩家4 ↔ 玩家0, 1, 2
- 玩家5 ↔ 玩家0, 1, 2
```

---

## 2. 核心数据结构

### 2.1 常量定义

```javascript
// 花色定义
const SUITS = ['♠', '♥', '♣', '♦'];

// 牌面等级 (从3到2)
const RANKS = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2'];

// 牌面权重 (用于比较大小)
const RANK_WEIGHT = {
    '3': 1, '4': 2, '5': 3, '6': 4, '7': 5, '8': 6, '9': 7,
    '10': 8, 'J': 9, 'Q': 10, 'K': 11, 'A': 12, '2': 13,
    '小王': 14, '大王': 15
};

// 够级牌配置 (需要几张才能成为够级牌)
const GOUJI_CONFIG = {
    '5': 5,  // 需要5张10才能成为够级牌
    'J': 4,  // 需要4张J
    'Q': 3,  // 需要3张Q
    'K': 2,  // 需要2张K
    'A': 2,  // 需要2张A
    '2': 1   // 需要1张2
};

// 玩家名称
const PLAYER_NAMES = ['AI-张三', 'AI-李四', 'AI-王五', '我', 'AI-赵六', 'AI-钱七'];

// 玩家头像
const AVATARS = ['🐲', '🦊', '🐯', '🎮', '🐻', '🐺'];
```

### 2.2 游戏状态 (gameState)

```javascript
let gameState = {
    // 牌堆
    deck: [],                    // 当前牌堆
    
    // 玩家手牌 [[], [], [], [], [], []]
    playerCards: [[], [], [], [], [], []],
    
    // 联邦分配: 0,2,4=A联邦; 1,3,5=B联邦
    federations: [0, 1, 0, 1, 0, 1],
    
    // 对头关系: 玩家i的对头是opponent[i]
    opponents: [3, 3, 3, 0, 0, 0],
    
    // 游戏状态
    gameStarted: false,          // 游戏是否开始
    roundNumber: 0,              // 当前轮数
    currentPlayer: 3,            // 当前出牌玩家 (0-5)
    lastPlayer: null,            // 上一个出牌玩家
    lastPlay: null,              // 上一次出的牌
    lastPlayerIndex: null,       // 上次出牌玩家的索引
    
    // 阶段
    phase: 'idle',               // idle, deal, buy3, play, chaos, end
    hasKing: false,              // 是否有王
    
    // 出局和排名
    finishedPlayers: [],         // 已出局的玩家
    ranks: [null, null, null, null, null, null],  // 玩家排名
    
    // 积分
    scores: [0, 0, 0, 0, 0, 0],        // 个人积分
    fedScores: [0, 0],                  // 联邦积分
    stats: { wins: 0, second: 0, fall: 0, rounds: 0 },  // 统计
    
    // 状态锁 (防止重复操作)
    isProcessing: false,
    
    // 选牌
    selectedCards: [],           // 当前选中的牌
    
    // 够级和烧牌
    lastGoujiPlayer: null,      // 最后打出够级牌的玩家
    burnActive: false,           // 是否正在烧牌
    burnPlayer: null,           // 正在烧牌的玩家
    burnRound: 0,               // 烧牌轮次
    canBurn: false,             // 是否可以烧牌
    
    // 乱缠
    isChaos: false,             // 是否进入乱缠阶段
    chaosPlayers: [],           // 乱缠阶段的玩家
    
    // 开点
    openedPoint: [false, false, false, false, false, false],
    
    // 买3
    buy3Options: []             // 买3选项
};
```

### 2.3 游戏配置 (gameConfig)

```javascript
let gameConfig = {
    use憋三: true,           // 憋三规则（3只能最后出）
    use进贡: true,            // 进贡系统（第二局起）
    use点贡: true,            // 点贡（未开点需进贡）
    use闷贡: true,            // 闷贡（3被封需进贡）
    use烧贡: true,            // 烧贡（被烧需进贡）
    use落贡: true,            // 落贡（大落/二落进贡）
    use串三户: true,          // 串三户翻倍
    deckCount: 4,             // 牌副数: 4或6
    串三户翻倍: true          // 串三户是否积分翻倍
};
```

### 2.4 用户信息 (userInfo)

```javascript
let userInfo = {
    username: '玩家',
    nickname: '玩家',
    score: 0,           // 积分
    coins: 1000        // 金币
};
```

---

## 3. 游戏规则实现

### 3.1 牌型分析 (analyzeCardType)

**位置**: 第3212-3250行

**功能**: 分析选中牌的牌型，判断是否为合法牌

```javascript
function analyzeCardType(cards) {
    // 0张牌
    if (cards.length === 0) return { valid: false };
    
    const ranks = cards.map(c => c.rank);
    const hasKing = cards.some(c => c.isKing);
    const kingCount = cards.filter(c => c.isKing).length;
    
    // 1. 单张检测
    if (cards.length === 1) {
        return { valid: true, type: 'single', cards, 
                 mainRank: cards[0].rank, isKing: cards[0].isKing };
    }
    
    // 2. 够级牌检测
    const rankCount = {};
    ranks.forEach(r => rankCount[r] = (rankCount[r] || 0) + 1);
    
    for (const [rank, count] of Object.entries(rankCount)) {
        if (GOUJI_CONFIG[rank] && count >= GOUJI_CONFIG[rank]) {
            let goujiTotal = count;
            if (hasKing) goujiTotal += kingCount;
            
            if (goujiTotal >= GOUJI_CONFIG[rank]) {
                return {
                    valid: true, type: 'gouji', cards,
                    mainRank: rank, baseCount: count,
                    kingCount: kingCount, isGouji: true
                };
            }
        }
    }
    
    // 3. 一手牌检测（同点，可挂王）
    if (Object.keys(rankCount).length === 1) {
        const mainRank = ranks[0];
        return { valid: true, type: 'yishou', cards, 
                 mainRank, kingCount, isGouji: false };
    }
    
    return { valid: false };
}
```

**够级牌判定规则**:
- 5张10 = 够级牌
- 4张J = 够级牌
- 3张Q = 够级牌
- 2张K/A = 够级牌
- 1张2 = 够级牌
- 王可以计入够级牌数量

### 3.2 牌面比较 (compareCards)

**位置**: 第3252-3270行

**功能**: 比较两组牌的大小

```javascript
function compareCards(cards1, cards2) {
    const type1 = analyzeCardType(cards1);
    const type2 = analyzeCardType(cards2);
    
    // 牌型不同则无法比较
    if (type1.type !== type2.type) return -1;
    
    const w1 = RANK_WEIGHT[type1.mainRank] || 0;
    const w2 = RANK_WEIGHT[type2.mainRank] || 0;
    
    if (type1.type === 'gouji') {
        // 够级牌比较：张数优先，然后主牌大小
        const c1 = type1.kingCount + type1.baseCount;
        const c2 = type2.kingCount + type2.baseCount;
        if (c1 !== c2) return c1 - c2;
        return w1 - w2;
    }
    
    return w1 - w2;
}
```

### 3.3 出牌验证 (validatePlay)

**位置**: 第3273-3332行

**功能**: 验证玩家出牌是否合法

**验证逻辑**:
1. **乱缠阶段**: 任意大于上家的牌都可出
2. **够级牌**:
   - 首次出够级牌无需比较
   - 后续需大于上家够级牌（张数优先 > 牌面大小）
3. **非够级牌**:
   - 首次出牌任意合法
   - 后续需大于上家非够级牌
4. **憋三规则**: 3只能最后出

### 3.4 发牌流程 (startNewRound)

**位置**: 第2982-3027行

**流程**:
1. 检查是否需要进贡（第二轮起）
2. 创建牌堆（4副=216张，6副=324张）
3. 洗牌
4. 发牌（每人36张）
5. 进入买3/革命阶段

```javascript
function startNewRound() {
    // 清理上一局数据
    gameState.roundNumber++;
    gameState.stats.rounds++;
    gameState.currentPlayer = 3;
    gameState.lastPlayer = null;
    gameState.lastPlay = null;
    gameState.finishedPlayers = [];
    gameState.ranks = [null, null, null, null, null, null];
    gameState.phase = 'buy3';
    gameState.selectedCards = [];
    
    // 检查进贡
    if (gameConfig.use进贡 && gameState.roundNumber >= 2) {
        processTributes();
        gameState.phase = 'play';
    }
    
    // 发牌
    createDeck();
    shuffleDeck(gameState.deck);
    
    // 发给6个玩家
    for (let i = 0; i < 6; i++) {
        gameState.playerCards[i] = gameState.deck.splice(0, 36);
    }
    
    gameState.gameStarted = true;
    updateUI();
    updateActionButtons();
}
```

### 3.5 买3与革命机制

**买3 (checkBuy3 / showBuy3Panel)**
- 位置: 第3028-3106行
- 功能: 检测是否需要买3（3被对头封住）
- 流程:
  1. 检测玩家是否有3被对头封住
  2. 显示买3面板
  3. 玩家选择是否买3或革命

**革命 (revolution)**
- 位置: 第3127-3154行
- 功能: 选择革命（不出3，最后出）
- 效果:
  - 最后一个出完手牌
  - 获得二科（+2分）
  - 不需要进贡

---

## 4. 进贡与烧牌系统

### 4.1 进贡记录 (tributeRecord)

```javascript
let tributeRecord = {
    点贡: [],       // [player1, player2, ...] - 欠点贡的玩家
    闷贡: [],       // [player1, player2, ...] - 欠闷贡的玩家
    烧贡: [],       // [player1, player2, ...] - 欠烧贡的玩家
    落贡: []        // {from: player, to: player, count: 1}
};
```

### 4.2 点贡机制 (record点贡)

**位置**: 第4484-4490行

**触发条件**:
- 玩家打了非够级牌被对头封住
- 下一局需要进一张最大的非王牌给对头

```javascript
function record点贡(player) {
    if (!gameConfig.use点贡) return;
    if (!tributeRecord.点贡.includes(player)) {
        tributeRecord.点贡.push(player);
    }
}
```

### 4.3 闷贡机制 (record闷贡)

**位置**: 第4491-4497行

**触发条件**:
- 玩家有3被对头封住没打出
- 下一局需要进贡

```javascript
function record闷贡(player) {
    if (!gameConfig.use闷贡) return;
    if (!tributeRecord.闷贡.includes(player)) {
        tributeRecord.闷贡.push(player);
    }
}
```

### 4.4 烧贡机制 (record烧贡)

**位置**: 第4498-4504行

**触发条件**:
- 玩家被烧牌且烧牌失败
- 下一局需要进贡

```javascript
function record烧贡(player) {
    if (!gameConfig.use烧贡) return;
    if (!tributeRecord.烧贡.includes(player)) {
        tributeRecord.烧贡.push(player);
    }
}
```

### 4.5 落贡机制 (record落贡)

**位置**: 第4505-4516行

**触发条件**:
- 大落（第5-6名）→ 给头科2张
- 二落（第4名）→ 给二科1张

```javascript
function record落贡(from, to, count) {
    if (!gameConfig.use落贡) return;
    tributeRecord.落贡.push({ from, to, count });
}
```

### 4.6 进贡处理 (processTributes)

**位置**: 第4517-4606行

**功能**: 处理进贡结算

```javascript
function processTributes() {
    if (!gameConfig.use进贡 || gameState.roundNumber < 2) return;
    
    let tributeMsg = [];
    const cardsPerPlayer = gameConfig.deckCount === 6 ? 54 : 36;
    
    // 计算各种进贡数量
    const 点贡Count = tributeRecord.点贡.length;
    const 闷贡Count = tributeRecord.闷贡.length;
    const 烧贡Count = tributeRecord.烧贡.length;
    const 落贡Count = tributeRecord.落贡.filter(i => i.to !== null).length;
    
    // 显示进贡面板
    if (点贡Count + 闷贡Count + 烧贡Count + 落贡Count > 0) {
        // 显示进贡信息HTML
        showTributePanel();
    }
}
```

### 4.7 烧牌机制 (checkBurnAbility / confirmBurn)

**触发条件**:
- 打出的牌是够级牌
- 对头不是同联邦
- 可以选择烧牌

**烧牌规则**:
1. 同联邦不能烧
2. 烧牌后每手需带王（最后除外）
3. 失败直接大落

```javascript
function checkBurnAbility(cardType) {
    if (!gameState.lastPlay || !gameState.lastPlay.isGouji) return;
    if (gameState.currentPlayer !== 3) return;
    if (gameState.burnActive) return;
    
    const myFed = gameState.federations[3];
    const lastFed = gameState.federations[gameState.lastPlayerIndex];
    
    // 同联邦不能烧
    if (myFed === lastFed) return;
    
    // 可以烧牌
    gameState.canBurn = true;
}
```

---

## 5. 联邦与积分系统

### 5.1 联邦结构

```
A联邦: 玩家0, 2, 5
B联邦: 玩家1, 3, 4

对头关系:
- 玩家3的对头是: 0, 1, 2
- 玩家0的对头是: 3
- 玩家1的对头是: 3
- 玩家2的对头是: 3
```

### 5.2 排名积分 (baseScores)

**位置**: 第3854行

```javascript
const baseScores = [4, 2, 0, 0, -2, -4];
```

**积分规则**:
| 排名 | 名称 | 积分 | 说明 |
|------|------|------|------|
| 1 | 头科 | +4 | 第一个出完 |
| 2 | 二科 | +2 | 第二个出完 |
| 3 | 三科 | 0 | 第三个出完 |
| 4 | 四科 | 0 | 第四个出完 |
| 5 | 二落 | -2 | 第五个出完 |
| 6 | 大落 | -4 | 最后出完 |

### 5.3 联邦积分

```javascript
// 联邦A总积分 = 0,2,5玩家积分之和
// 联邦B总积分 = 1,3,4玩家积分之和
fedScores[0] = scores[0] + scores[2] + scores[5];
fedScores[1] = scores[1] + scores[3] + scores[4];
```

### 5.4 串三户检测 (checkChuanSanHu)

**位置**: 第4613-4646行

**触发条件**: 一个联邦包揽前三名（头科、二科、三科）

```javascript
function checkChuanSanHu() {
    if (!gameConfig.use串三户) return false;
    
    const fedA_players = [0, 2, 5];
    const fedB_players = [1, 3, 4];
    
    // 检查联邦A是否包揽前三
    const aTop3 = fedA_players.filter(p => {
        const rank = gameState.ranks[p];
        return rank && rank <= 3;
    });
    
    if (aTop3.length === 3) {
        addChatMessage('🎉 联邦A包揽头科、二科、三科 - 串三户！', 'important');
        gameState.fedScores[0] *= 2; // 积分翻倍
        return true;
    }
    
    // 检查联邦B是否包揽前三（同理）
    // ...
}
```

**效果**: 联邦积分翻倍

### 5.5 回合结束判定 (checkRoundEnd)

**位置**: 第3816-3853行

**判定逻辑**:
1. 5个玩家出局 → 回合结束
2. 剩余2个玩家且属于不同联邦 → 乱缠阶段
3. 计算积分和排名

---

## 6. AI系统

### 6.1 AI出牌逻辑 (simulateAIMove)

**位置**: 第3552-3709行

**AI策略**:
1. **够级优先**: 有够级牌则打
2. **联邦策略**: 帮联邦队友过牌
3. **保守出牌**: 避免过早出完
4. **随机性**: 40%概率让牌

```javascript
function simulateAIMove() {
    const ai = gameState.currentPlayer;
    const aiFed = gameState.federations[ai];
    const cardCount = gameState.playerCards[ai].length;
    const cards = gameState.playerCards[ai];
    
    // 策略1: 买3/革命
    if (gameState.phase === 'buy3' && !gameState.openedPoint[ai]) {
        // 买3或革命逻辑
    }
    
    // 策略2: 够级优先
    // 查找所有够级牌并选择最优
    
    // 策略3: 联邦队友让牌
    // 40%概率让联邦队友先出
    
    // 策略4: 过牌策略
    // 基于牌力和联邦策略决定是否过牌
}
```

### 6.2 AI过牌概率 (calculateAIPassChance)

**位置**: 第3711-3736行

**过牌策略**:
- 有大小王/2时不轻易过
- 牌很多时谨慎过
- 联邦队友在后面可能过

### 6.3 AI选牌 (selectAICards)

**位置**: 第3738-3814行

**选牌逻辑**:
1. 按权重排序手牌
2. 选择最优够级牌组合
3. 避免打出弱点牌

---

## 7. UI渲染系统

### 7.1 卡片渲染 (createCardElement)

**位置**: 第4007-4025行

**功能**: 创建卡片DOM元素

```javascript
function createCardElement(card, showFace) {
    const el = document.createElement('div');
    el.className = 'card';
    
    if (card.isKing) {
        // 王牌渲染
        el.classList.add('king');
        el.textContent = card.rank;
    } else if (showFace) {
        // 显示正面
        el.textContent = `${card.suit}${card.rank}`;
        el.classList.add(card.suit === '♥' || card.suit === '♦' ? 'red' : 'black');
    } else {
        // 背面
        el.classList.add('back');
    }
    
    return el;
}
```

### 7.2 手牌渲染 (renderMyHand / renderHand)

**位置**: 第3963-4006行

**功能**: 渲染玩家手牌

**特点**:
- 扇形排列效果
- 选中状态动画
- 点击选择功能

### 7.3 玩家区域渲染

**位置**: 第3911-4067行

**渲染内容**:
- `renderHand(playerIndex)` - 渲染手牌
- `renderCardCount(playerIndex)` - 渲染剩余牌数
- `renderPlayerStatus(playerIndex)` - 渲染玩家状态

### 7.4 中央出牌区 (renderTableCenter)

**位置**: 第4069-4100行

**功能**: 渲染中央出牌区域

```javascript
function renderTableCenter() {
    const container = document.getElementById('tableCards');
    const infoEl = document.getElementById('playInfo');
    const hintEl = document.getElementById('goujiHint');
    
    if (!container || !infoEl) return;
    
    container.innerHTML = '';
    
    if (gameState.lastPlay) {
        // 显示上家的出牌
        gameState.lastPlay.cards.forEach(card => {
            const el = createCardElement(card, true);
            el.style.width = '20px';
            el.style.height = '13px';
            container.appendChild(el);
        });
        
        const name = gameState.lastPlayerIndex === 3 ? '我' : PLAYER_NAMES[gameState.lastPlayerIndex];
        infoEl.textContent = `${name}的`;
        
        if (gameState.lastPlay.isGouji) {
            hintEl.style.display = 'block';
            hintEl.innerHTML = `<i class="fas fa-crown"></i> ${gameState.lastPlay.mainRank}够级`;
        }
    } else {
        infoEl.textContent = '等待出牌';
        hintEl.style.display = 'none';
    }
}
```

### 7.5 玩家Turn显示 (updatePlayerTurnDisplay)

**位置**: 第4236-4253行

**功能**: 显示当前出牌玩家的高亮效果

**效果**:
- 金色发光边框
- 脉冲动画
- "出牌中"标签
- 动态三点加载指示器

---

## 8. 用户交互系统

### 8.1 选牌 (selectCard)

**位置**: 第3189-3211行

**功能**: 选中/取消选中卡片

```javascript
function selectCard(cardIndex) {
    const idx = gameState.selectedCards.indexOf(cardIndex);
    if (idx > -1) {
        gameState.selectedCards.splice(idx, 1);
    } else {
        gameState.selectedCards.push(cardIndex);
    }
    renderMyHand();
    updateActionButtons();
    SoundSystem.play('select');
}
```

### 8.2 出牌操作 (playCards)

**位置**: 第3367-3481行

**流程**:
1. 验证出牌合法性
2. 从手牌移除选中的牌
3. 渲染出牌区域
4. 检查是否烧牌
5. 记录点贡/闷贡
6. 检查是否买3
7. 进入下一回合

### 8.3 过牌操作 (passPlay)

**位置**: 第3504-3528行

**功能**: 选择过牌（不出牌）

**效果**:
- 记录进贡（点贡/闷贡）
- 进入下一回合

### 8.4 让牌操作 (letCard)

**位置**: 第3155-3188行

**功能**: 让对头先出够级牌

**条件**:
- 对头出了够级牌
- 同一联邦

### 8.5 烧牌操作 (confirmBurn)

**位置**: 第3347-3366行

**功能**: 确认烧牌

**规则**:
- 烧牌失败直接大落
- 烧牌成功后每手需带王

### 8.6 按钮系统

| 按钮 | 显示条件 | 功能 |
|------|----------|------|
| dealBtn | 游戏未开始 | 发牌 |
| playBtn | 有合法选牌 | 出牌 |
| passBtn | 我回合 | 过牌 |
| burnBtn | 可烧牌 | 烧牌 |
| revolutionBtn | 买3阶段 | 革命 |
| letBtn | 对头出够级 | 让牌 |

### 8.7 键盘快捷键

**位置**: 第2904-2951行

| 快捷键 | 功能 |
|--------|------|
| 空格 | 发牌 |
| 回车 | 出牌 |
| P | 过牌 |
| B | 烧牌 |
| L | 让牌 |
| R | 显示规则 |
| C | 设置 |
| ESC | 关闭弹窗 |

---

## 9. 配置与持久化

### 9.1 本地存储键

```javascript
// 用户信息
'userInfo'

// 游戏配置
'goujiConfig'
```

### 9.2 配置加载 (loadConfig)

**位置**: 第2892-2901行

```javascript
function loadConfig() {
    try {
        const saved = localStorage.getItem('goujiConfig');
        if (saved) {
            const parsed = JSON.parse(saved);
            gameConfig = { ...gameConfig, ...parsed };
        }
    } catch (e) {
        console.warn('加载配置失败:', e);
    }
}
```

### 9.3 配置保存 (updateConfig)

**位置**: 第4422-4455行

```javascript
function updateConfig() {
    // 更新各配置项
    gameConfig.use憋三 = document.getElementById('config憋三').checked;
    gameConfig.use进贡 = document.getElementById('config进贡').checked;
    // ... 其他配置
    
    // 保存到localStorage
    localStorage.setItem('goujiConfig', JSON.stringify(gameConfig));
    showNotification('⚙️ 设置已保存', 'info');
}
```

---

## 10. 音效系统

### 10.1 SoundSystem结构

**位置**: 第2584-2752行

```javascript
const SoundSystem = {
    ctx: null,
    enabled: true,
    
    init() {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    },
    
    play(type) {
        // 发牌:轻柔纸牌声
        // 选牌:清脆点击声
        // 出牌:沉稳放置声
        // 过牌:轻柔滑过声
        // 烧牌:激烈火焰声
        // 够级:荣耀号角声
        // 胜利:欢快旋律
        // 失败:低沉音调
        // 通知:清脆提示音
        // 错误:警示蜂鸣声
    }
};
```

### 10.2 音效类型

| 音效 | 触发场景 |
|------|----------|
| deal | 发牌时 |
| select | 选牌时 |
| play | 出牌时 |
| pass | 过牌时 |
| burn | 烧牌时 |
| gouji | 够级时 |
| win | 胜利时 |
| lose | 失败时 |
| notification | 通知时 |
| error | 错误时 |

---

## 附录

### A. 文件统计

| 文件 | 行数 | 说明 |
|------|------|------|
| gouji.html | 4,584 | 够级游戏主文件 |
| mahjong.html | 1,902 | 麻将房间 |
| game.html | 2,936 | 游戏大厅 |

### B. 函数统计

| 分类 | 数量 |
|------|------|
| 核心游戏逻辑 | 20+ |
| UI渲染 | 15+ |
| 用户交互 | 10+ |
| AI系统 | 5+ |
| 辅助功能 | 10+ |
| **总计** | **60+** |

### C. CSS动画统计

| 动画 | 用途 |
|------|------|
| playerActivePulse | 当前玩家高亮 |
| turnLabelBounce | 出牌标签弹跳 |
| turnDotsPulse | 加载点动画 |
| cardDrop | 落牌动画 |
| toastSlideIn | Toast滑入 |
| goujiSuccess | 够级成功 |
| fedScoreAnimate | 联邦积分更新 |
| roundPulse | 回合提示 |
| ... | 60+ 动画 |

---

**文档结束**
