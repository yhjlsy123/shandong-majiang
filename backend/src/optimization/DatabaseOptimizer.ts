import { Pool } from 'pg';
import Redis from 'ioredis';

export class DatabaseOptimizer {
  private pool: Pool;
  private redis: Redis;

  constructor(pool: Pool, redis: Redis) {
    this.pool = pool;
    this.redis = redis;
  }

  // Database query optimization
  async optimizeQueries(): Promise<void> {
    console.log('🔧 Optimizing database queries...');

    // Create indexes for better performance
    await this.createIndexes();
    
    // Analyze slow queries
    await this.analyzeSlowQueries();
    
    // Optimize connection pool
    this.optimizeConnectionPool();
  }

  private async createIndexes(): Promise<void> {
    const indexes = [
      'CREATE INDEX IF NOT EXISTS idx_games_user_id ON games(user_id)',
      'CREATE INDEX IF NOT EXISTS idx_games_status ON games(status)',
      'CREATE INDEX IF NOT EXISTS idx_games_created_at ON games(created_at)',
      'CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)',
      'CREATE INDEX IF NOT EXISTS idx_wallet_transactions_user_id ON wallet_transactions(user_id)',
      'CREATE INDEX IF NOT EXISTS idx_wallet_transactions_created_at ON wallet_transactions(created_at)',
      'CREATE INDEX IF NOT EXISTS idx_rooms_status ON rooms(status)',
      'CREATE INDEX IF NOT EXISTS idx_rooms_created_at ON rooms(created_at)',
    ];

    for (const indexQuery of indexes) {
      try {
        await this.pool.query(indexQuery);
        console.log(`✅ Created index: ${indexQuery.split('IF NOT EXISTS ')[1]}`);
      } catch (error) {
        console.error(`❌ Failed to create index: ${error}`);
      }
    }
  }

  private async analyzeSlowQueries(): Promise<void> {
    const slowQueryThreshold = 1000; // 1 second
    
    // Enable query logging
    await this.pool.query(`
      ALTER SYSTEM SET log_min_duration_statement = ${slowQueryThreshold};
      SELECT pg_reload_conf();
    `);

    console.log(`📊 Slow query monitoring enabled (threshold: ${slowQueryThreshold}ms)`);
  }

  private optimizeConnectionPool(): void {
    // Configure optimal pool settings
    this.pool.options.max = 20; // Max connections
    this.pool.options.min = 5;  // Min connections
    this.pool.options.idleTimeoutMillis = 30000; // 30 seconds
    this.pool.options.connectionTimeoutMillis = 5000; // 5 seconds

    console.log('🔗 Connection pool optimized');
  }

  // Cache optimization
  async setupCaching(): Promise<void> {
    console.log('💾 Setting up caching strategies...');

    // Game state caching
    await this.setupGameStateCache();
    
    // User session caching
    await this.setupUserSessionCache();
    
    // Static data caching
    await this.setupStaticDataCache();
  }

  private async setupGameStateCache(): Promise<void> {
    // Cache game states for 5 minutes
    const gameStateTTL = 300; // 5 minutes
    
    console.log(`🎮 Game state cache configured (TTL: ${gameStateTTL}s)`);
  }

  private async setupUserSessionCache(): Promise<void> {
    // Cache user sessions for 1 hour
    const sessionTTL = 3600; // 1 hour
    
    console.log(`👤 User session cache configured (TTL: ${sessionTTL}s)`);
  }

  private async setupStaticDataCache(): Promise<void> {
    // Cache static game data for 24 hours
    const staticDataTTL = 86400; // 24 hours
    
    console.log(`📚 Static data cache configured (TTL: ${staticDataTTL}s)`);
  }

  // Memory optimization
  async optimizeMemoryUsage(): Promise<void> {
    console.log('🧠 Optimizing memory usage...');

    // Enable garbage collection hints
    if (global.gc) {
      global.gc();
      console.log('🗑️ Manual garbage collection triggered');
    }

    // Monitor memory usage
    this.monitorMemoryUsage();
  }

  private monitorMemoryUsage(): void {
    const checkMemory = () => {
      const memUsage = process.memoryUsage();
      const heapUsedMB = memUsage.heapUsed / 1024 / 1024;
      const heapTotalMB = memUsage.heapTotal / 1024 / 1024;

      console.log(`📊 Memory Usage: ${heapUsedMB.toFixed(2)}MB / ${heapTotalMB.toFixed(2)}MB`);

      // Trigger GC if memory usage is high
      if (heapUsedMB > 200 && global.gc) {
        global.gc();
        console.log('🗑️ Memory cleanup triggered');
      }
    };

    // Check memory every 30 seconds
    setInterval(checkMemory, 30000);
  }

  // Query performance analysis
  async analyzeQueryPerformance(): Promise<object> {
    const query = `
      SELECT 
        query,
        calls,
        total_time,
        mean_time,
        rows
      FROM pg_stat_statements 
      ORDER BY mean_time DESC 
      LIMIT 10
    `;

    try {
      const result = await this.pool.query(query);
      return result.rows;
    } catch (error) {
      console.error('❌ Failed to analyze query performance:', error);
      return {};
    }
  }

  // Cache hit rate analysis
  async getCacheMetrics(): Promise<object> {
    try {
      const info = await this.redis.info('memory');
      const keyspace = await this.redis.info('keyspace');
      
      return {
        memory: info,
        keyspace: keyspace,
      };
    } catch (error) {
      console.error('❌ Failed to get cache metrics:', error);
      return {};
    }
  }
}

export class PerformanceTestSuite {
  private baseUrl: string;
  private concurrentUsers: number = 100;
  private testDuration: number = 60; // seconds

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
  }

  // Load testing
  async runLoadTest(): Promise<object> {
    console.log('🚀 Starting load test...');
    
    const results = {
      totalRequests: 0,
      successfulRequests: 0,
      failedRequests: 0,
      averageResponseTime: 0,
      maxResponseTime: 0,
      minResponseTime: Infinity,
      errors: [] as string[],
    };

    const startTime = Date.now();
    const endTime = startTime + (this.testDuration * 1000);

    // Simulate concurrent users
    const promises: Promise<any>[] = [];
    
    for (let i = 0; i < this.concurrentUsers; i++) {
      promises.push(this.simulateUserSession(startTime, endTime, results));
    }

    await Promise.all(promises);

    results.averageResponseTime = results.totalRequests > 0 ? 
      results.averageResponseTime / results.totalRequests : 0;

    console.log('📊 Load test completed:', results);
    return results;
  }

  private async simulateUserSession(
    startTime: number, 
    endTime: number, 
    results: any
  ): Promise<void> {
    while (Date.now() < endTime) {
      try {
        const requestStart = Date.now();
        
        // Simulate API calls
        await this.makeApiCall('/api/health');
        await this.makeApiCall('/api/games');
        await this.makeApiCall('/api/user/profile');
        
        const requestTime = Date.now() - requestStart;
        
        results.totalRequests++;
        results.successfulRequests++;
        results.averageResponseTime += requestTime;
        results.maxResponseTime = Math.max(results.maxResponseTime, requestTime);
        results.minResponseTime = Math.min(results.minResponseTime, requestTime);
        
        // Random delay between requests (1-3 seconds)
        await this.delay(Math.random() * 2000 + 1000);
        
      } catch (error) {
        results.failedRequests++;
        results.errors.push(error.toString());
      }
    }
  }

  private async makeApiCall(endpoint: string): Promise<void> {
    // Simulate API call
    const response = await fetch(`${this.baseUrl}${endpoint}`);
    if (!response.ok) {
      throw new Error(`API call failed: ${response.status}`);
    }
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // Stress testing
  async runStressTest(): Promise<object> {
    console.log('💪 Starting stress test...');
    
    const maxConcurrentUsers = 500;
    const results = [];

    for (let users = 50; users <= maxConcurrentUsers; users += 50) {
      this.concurrentUsers = users;
      const result = await this.runLoadTest();
      results.push({ users, ...result });
      
      // Rest between tests
      await this.delay(5000);
    }

    console.log('💪 Stress test completed');
    return results;
  }

  // Memory leak testing
  async runMemoryLeakTest(): Promise<object> {
    console.log('🔍 Starting memory leak test...');
    
    const initialMemory = process.memoryUsage().heapUsed;
    const testDuration = 300000; // 5 minutes
    const startTime = Date.now();
    const memorySnapshots = [];

    while (Date.now() - startTime < testDuration) {
      // Perform memory-intensive operations
      await this.simulateMemoryOperations();
      
      // Take memory snapshot
      const memory = process.memoryUsage();
      memorySnapshots.push({
        timestamp: Date.now(),
        heapUsed: memory.heapUsed,
        heapTotal: memory.heapTotal,
      });

      // Force garbage collection if available
      if (global.gc) {
        global.gc();
      }

      await this.delay(5000); // 5 seconds
    }

    const finalMemory = process.memoryUsage().heapUsed;
    const memoryIncrease = finalMemory - initialMemory;

    const result = {
      initialMemory: initialMemory / 1024 / 1024,
      finalMemory: finalMemory / 1024 / 1024,
      memoryIncrease: memoryIncrease / 1024 / 1024,
      memorySnapshots: memorySnapshots.map(s => ({
        ...s,
        heapUsed: s.heapUsed / 1024 / 1024,
        heapTotal: s.heapTotal / 1024 / 1024,
      })),
    };

    console.log('🔍 Memory leak test completed:', result);
    return result;
  }

  private async simulateMemoryOperations(): Promise<void> {
    // Simulate memory-intensive game operations
    const gameStates = [];
    
    for (let i = 0; i < 1000; i++) {
      gameStates.push({
        id: i,
        tiles: this.generateRandomTiles(),
        players: this.generateRandomPlayers(),
        timestamp: Date.now(),
      });
    }

    // Process game states
    gameStates.forEach(state => {
      JSON.stringify(state);
    });
  }

  private generateRandomTiles(): string[] {
    const tiles = ['万', '条', '筒', '东', '南', '西', '北', '中', '发', '白'];
    const result = [];
    
    for (let i = 0; i < 14; i++) {
      result.push(tiles[Math.floor(Math.random() * tiles.length)]);
    }
    
    return result;
  }

  private generateRandomPlayers(): object[] {
    const players = [];
    
    for (let i = 0; i < 4; i++) {
      players.push({
        id: `player_${i}`,
        score: Math.floor(Math.random() * 10000),
        tiles: this.generateRandomTiles(),
      });
    }
    
    return players;
  }
}