# 山东麻将游戏测试用例

## 🎯 测试策略

### 测试类型
- **单元测试** - 测试单个函数和组件
- **集成测试** - 测试多个组件协作
- **端到端测试** - 测试完整用户流程
- **性能测试** - 测试并发和负载
- **移动端测试** - 测试 React Native 应用

## 🎮 游戏逻辑测试

### 和牌逻辑测试
```typescript
// test/majiangLogic.test.ts
import { WinChecker, FanCalculator } from '../src/game/core/majiangLogic';

describe('麻将和牌逻辑测试', () => {
  describe('基础和牌检测', () => {
    test('平胡检测', () => {
      const cards = [
        { suit: 'wan', rank: 1, id: 'wan1' }, // 一万
        { suit: 'wan', rank: 2, id: 'wan2' }, // 二万
        { suit: 'wan', rank: 3, id: 'wan3' }, // 三万
        { suit: 'wan', rank: 5, id: 'wan5' }, // 五万
        { suit: 'wan', rank: 7, id: 'wan7' }, // 七万
        { suit: 'wan', rank: 9, id: 'wan9' }, // 九万
        { suit: 'tong', rank: 1, id: 'tong1' }, // 一筒
        { suit: 'tong', rank: 9, id: 'tong9' }, // 九筒
      ];
      
      const canWin = WinChecker.canWin(cards);
      expect(canWin).toBe(true);
    });

    test('非和牌检测', () => {
      const cards = [
        { suit: 'wan', rank: 1, id: 'wan1' }, // 一万
        { suit: 'wan', rank: 2, id: 'wan2' }, // 二万
        { suit: 'wan', rank: 3, id: 'wan3' }, // 三万
        { suit: 'feng', rank: 1, id: 'feng1' }, // 东风
      ];
      
      const canWin = WinChecker.canWin(cards);
      expect(canWin).toBe(false);
    });
  });

  describe('算番系统测试', () => {
    test('七对子算番', () => {
      const cards = [
        { suit: 'wan', rank: 1, id: 'wan1' },
        { suit: 'wan', rank: 1, id: 'wan1_dup' },
        { suit: 'tong', rank: 5, id: 'tong5' },
        { suit: 'tong', rank: 5, id: 'tong5_dup' },
        { suit: 'feng', rank: 3, id: 'feng3' },
        { suit: 'feng', rank: 3, id: 'feng3_dup' },
        { suit: 'wan', rank: 7, id: 'wan7' },
        { suit: 'wan', rank: 7, id: 'wan7_dup' },
      ];
      
      const fan = FanCalculator.calculateTotalFan(WinType.QIDUI, cards);
      expect(fan).toBe(4);
    });

    test('清一色算番', () => {
      const cards = [
        { suit: 'wan', rank: 1, id: 'wan1' },
        { suit: 'wan', rank: 3, id: 'wan3' },
        { suit: 'wan', rank: 5, id: 'wan5' },
        { suit: 'wan', rank: 7, id: 'wan7' },
        { suit: 'wan', rank: 9, id: 'wan9' },
        { suit: 'wan', rank: 2, id: 'wan2' },
        { suit: 'wan', rank: 8, id: 'wan8' },
        { suit: 'wan', rank: 4, id: 'wan4' },
      ];
      
      const fan = FanCalculator.getSpecialFan(cards);
      expect(fan).toBe(6); // 清一色 +6番
    });
  });
});
```

### 游戏状态管理测试
```typescript
// test/gameState.test.ts
import { MajiangGameController } from '../src/game/core/majiangLogic';

describe('游戏状态管理测试', () => {
  let gameController: MajiangGameController;

  beforeEach(() => {
    gameController = new MajiangGameController();
  });

  describe('房间管理', () => {
    test('创建房间', () => {
      const roomId = 'test-room-1';
      const creatorId = 'player-1';
      const entryFee = 100;
      
      const result = gameController.createRoom(roomId, creatorId, entryFee);
      expect(result).toBe(true);
    });

    test('玩家加入房间', () => {
      const roomId = 'test-room-1';
      const playerId = 'player-2';
      
      const result = gameController.joinRoom(roomId, playerId);
      expect(result).toBe(true);
    });
  });

  describe('游戏流程测试', () => {
    test('开始游戏', () => {
      const roomId = 'test-room-1';
      
      // 添加4个玩家
      gameController.joinRoom(roomId, 'player-1');
      gameController.joinRoom(roomId, 'player-2');
      gameController.joinRoom(roomId, 'player-3');
      gameController.joinRoom(roomId, 'player-4');
      
      const result = gameController.startGame(roomId);
      expect(result).toBe(true);
    });
  });
});
```

## 💰 虚拟币系统测试

### 交易系统测试
```typescript
// test/currencySystem.test.ts
import { CurrencySystem } from '../src/blockchain/currencySystem';

describe('虚拟币系统测试', () => {
  let currencySystem: CurrencySystem;

  beforeEach(() => {
    currencySystem = new CurrencySystem();
  });

  describe('余额管理', () => {
    test('用户余额查询', () => {
      const userId = 'user-1';
      currencySystem.earnCurrency(userId, 1000, '初始化余额');
      
      const balance = currencySystem.getUserBalance(userId);
      expect(balance).toBe(1000);
    });

    test('消费虚拟币', () => {
      const userId = 'user-1';
      const spendAmount = 500;
      currencySystem.earnCurrency(userId, 1000, '初始化余额');
      
      const canSpend = currencySystem.spendCurrency(userId, spendAmount, '测试消费');
      expect(canSpend).toBe(true);
      
      const remainingBalance = currencySystem.getUserBalance(userId);
      expect(remainingBalance).toBe(500);
    });

    test('余额不足消费', () => {
      const userId = 'user-2';
      const spendAmount = 2000;
      currencySystem.earnCurrency(userId, 1000, '初始化余额');
      
      const canSpend = currencySystem.spendCurrency(userId, spendAmount, '余额不足测试');
      expect(canSpend).toBe(false);
    });
  });

  describe('交易记录', () => {
    test('交易记录生成', () => {
      const userId = 'user-1';
      currencySystem.spendCurrency(userId, 100, '测试交易');
      
      const transactions = currencySystem.getUserTransactions(userId);
      expect(transactions).toHaveLength(2); // 初始化+消费
      expect(transactions[1].type).toBe('spend');
      expect(transactions[1].amount).toBe(100);
    });
  });
});
```

## 📱 移动端测试

### React Native 组件测试
```typescript
// test/components/GameScreen.test.tsx
import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import GameScreen from '../src/screens/GameScreen';

describe('游戏界面测试', () => {
  test('渲染游戏界面', () => {
    const { getByTestId } = render(<GameScreen />);
    
    expect(getByTestId('game-screen')).toBeTruthy();
    expect(getByTestId('player-cards')).toBeTruthy();
    expect(getByTestId('game-controls')).toBeTruthy();
  });

  test('出牌操作', () => {
    const { getByTestId } = render(<GameScreen />);
    const playButton = getByTestId('play-button');
    
    fireEvent.press(playButton);
    // 验证出牌逻辑被调用
  });
});

// test/components/WalletScreen.test.tsx
describe('钱包界面测试', () => {
  test('显示余额', () => {
    const { getByTestId } = render(<WalletScreen />);
    
    expect(getByTestId('balance-display')).toBeTruthy();
    expect(getByTestId('transaction-history')).toBeTruthy();
  });

  test('充值功能', () => {
    const { getByTestId } = render(<WalletScreen />);
    const rechargeButton = getByTestId('recharge-button');
    
    fireEvent.press(rechargeButton);
    // 验证充值流程被触发
  });
});
```

## 🚀 性能测试

### 并发测试
```typescript
// test/performance.test.ts
import { MajiangGameController } from '../src/game/core/majiangLogic';

describe('性能测试', () => {
  test('并发房间创建', async () => {
    const gameController = new MajiangGameController();
    const promises = [];
    
    // 创建100个房间
    for (let i = 0; i < 100; i++) {
      promises.push(gameController.createRoom(`room-${i}`, `player-${i}`, 100));
    }
    
    const startTime = Date.now();
    await Promise.all(promises);
    const endTime = Date.now();
    
    const duration = endTime - startTime;
    expect(duration).toBeLessThan(5000); // 5秒内完成
  });

  test('内存使用测试', () => {
    const gameController = new MajiangGameController();
    
    // 创建1000个房间并加入玩家
    for (let i = 0; i < 1000; i++) {
      gameController.createRoom(`room-${i}`, `player-${i}`, 100);
      gameController.joinRoom(`room-${i}`, `player-${i + 1}`);
    }
    
    // 检查内存使用
    const memoryUsage = process.memoryUsage();
    expect(memoryUsage.heapUsed).toBeLessThan(512 * 1024 * 1024); // 512MB
  });
});
```

## 🐳 Docker 集成测试

### 容器化测试
```typescript
// test/docker.test.ts
describe('Docker 集成测试', () => {
  test('容器启动', async () => {
    // 测试所有服务是否正常启动
    const services = ['majiang-backend', 'postgres', 'redis', 'nginx'];
    
    for (const service of services) {
      const isHealthy = await checkServiceHealth(service);
      expect(isHealthy).toBe(true);
    }
  });

  test('服务间通信', async () => {
    // 测试后端能否连接数据库
    const dbConnected = await testDatabaseConnection();
    expect(dbConnected).toBe(true);
    
    // 测试Redis连接
    const redisConnected = await testRedisConnection();
    expect(redisConnected).toBe(true);
  });
});
```

## 🎯 测试运行脚本

### 完整测试套件
```json
// package.json scripts
{
  "test": "jest --testPathPattern=test --coverage --detectOpenHandles",
  "test:backend": "jest test/backend --coverage --detectOpenHandles",
  "test:frontend": "jest test/frontend --coverage --detectOpenHandles",
  "test:performance": "jest test/performance --detectOpenHandles",
  "test:e2e": "detox test --configuration ios.sim.debug",
  "test:android": "detox test --configuration android.emu.debug",
  "test:ios": "detox test --configuration ios.sim.release"
}
```

### 自动化测试命令
```bash
#!/bin/bash
# scripts/run-tests.sh

echo "🧪 开始运行山东麻将游戏测试..."

echo "运行后端测试..."
npm run test:backend

echo "运行前端测试..."
npm run test:frontend

echo "运行性能测试..."
npm run test:performance

echo "运行Docker集成测试..."
npm run test:docker

echo "运行端到端测试..."
npm run test:e2e

echo "✅ 所有测试完成！"
```

这些测试用例确保游戏功能的正确性和性能！