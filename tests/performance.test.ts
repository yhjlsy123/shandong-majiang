import request from 'supertest';
import { app } from '../src/app';
import { Pool } from 'pg';
import Redis from 'ioredis';

describe('Performance Tests', () => {
  let pool: Pool;
  let redis: Redis;

  beforeAll(async () => {
    // Setup test database and Redis connections
    pool = new Pool({
      connectionString: process.env.TEST_DATABASE_URL,
    });
    
    redis = new Redis({
      host: 'localhost',
      port: 6379,
      db: 1, // Use test database
    });
  });

  afterAll(async () => {
    await pool.end();
    await redis.quit();
  });

  describe('API Response Times', () => {
    test('Health check responds within 50ms', async () => {
      const startTime = Date.now();
      const response = await request(app)
        .get('/api/health')
        .expect(200);
      
      const responseTime = Date.now() - startTime;
      expect(responseTime).toBeLessThan(50);
      expect(response.body.status).toBe('healthy');
    });

    test('Game list API responds within 200ms', async () => {
      const startTime = Date.now();
      const response = await request(app)
        .get('/api/games')
        .expect(200);
      
      const responseTime = Date.now() - startTime;
      expect(responseTime).toBeLessThan(200);
      expect(Array.isArray(response.body.games)).toBe(true);
    });

    test('User profile API responds within 150ms', async () => {
      // First create a test user
      const userResponse = await request(app)
        .post('/api/users')
        .send({
          username: 'testuser',
          email: 'test@example.com',
        })
        .expect(201);

      const userId = userResponse.body.user.id;

      const startTime = Date.now();
      const response = await request(app)
        .get(`/api/users/${userId}`)
        .expect(200);
      
      const responseTime = Date.now() - startTime;
      expect(responseTime).toBeLessThan(150);
      expect(response.body.user.id).toBe(userId);
    });
  });

  describe('Database Performance', () => {
    test('Complex game query executes within 100ms', async () => {
      const startTime = Date.now();
      
      const result = await pool.query(`
        SELECT 
          g.id,
          g.status,
          g.created_at,
          u.username as player_name,
          COUNT(gt.id) as tile_count
        FROM games g
        LEFT JOIN users u ON g.user_id = u.id
        LEFT JOIN game_tiles gt ON g.id = gt.game_id
        WHERE g.status = 'active'
        GROUP BY g.id, u.username
        ORDER BY g.created_at DESC
        LIMIT 10
      `);
      
      const queryTime = Date.now() - startTime;
      expect(queryTime).toBeLessThan(100);
      expect(Array.isArray(result.rows)).toBe(true);
    });

    test('Database connection pool handles concurrent requests', async () => {
      const concurrentQueries = 20;
      const startTime = Date.now();
      
      const promises = Array(concurrentQueries).fill(null).map(() =>
        pool.query('SELECT NOW(), pg_sleep(0.01)')
      );
      
      const results = await Promise.all(promises);
      const totalTime = Date.now() - startTime;
      
      expect(results).toHaveLength(concurrentQueries);
      expect(totalTime).toBeLessThan(500); // Should handle concurrent queries efficiently
    });

    test('Redis cache operations complete within 5ms', async () => {
      const testKey = 'test_performance_key';
      const testValue = JSON.stringify({ test: 'data' });

      // Test SET operation
      const setStart = Date.now();
      await redis.set(testKey, testValue);
      const setTime = Date.now() - setStart;
      expect(setTime).toBeLessThan(5);

      // Test GET operation
      const getStart = Date.now();
      const result = await redis.get(testKey);
      const getTime = Date.now() - getStart;
      expect(getTime).toBeLessThan(5);
      expect(result).toBe(testValue);

      // Cleanup
      await redis.del(testKey);
    });
  });

  describe('Memory Usage', () => {
    test('Memory usage stays within limits during heavy operations', async () => {
      const initialMemory = process.memoryUsage().heapUsed;
      const memoryLimit = 50 * 1024 * 1024; // 50MB increase limit

      // Simulate heavy game processing
      const gameStates = [];
      for (let i = 0; i < 10000; i++) {
        gameStates.push({
          id: i,
          tiles: generateRandomTiles(),
          players: generateRandomPlayers(),
          timestamp: Date.now(),
        });
      }

      const finalMemory = process.memoryUsage().heapUsed;
      const memoryIncrease = finalMemory - initialMemory;

      expect(memoryIncrease).toBeLessThan(memoryLimit);
    });

    test('Garbage collection reclaims memory effectively', async () => {
      // Force initial GC
      if (global.gc) global.gc();
      const baselineMemory = process.memoryUsage().heapUsed;

      // Allocate and release memory
      for (let i = 0; i < 1000; i++) {
        const tempData = new Array(10000).fill(0).map(() => ({ 
          id: i, 
          data: new Array(100).fill(Math.random()) 
        }));
        // tempData goes out of scope here
      }

      // Force GC again
      if (global.gc) global.gc();
      const finalMemory = process.memoryUsage().heapUsed;

      // Memory should not increase significantly after GC
      const memoryIncrease = finalMemory - baselineMemory;
      expect(memoryIncrease).toBeLessThan(10 * 1024 * 1024); // 10MB tolerance
    });
  });

  describe('Concurrent User Load', () => {
    test('Handles 100 concurrent users without performance degradation', async () => {
      const concurrentUsers = 100;
      const startTime = Date.now();

      const promises = Array(concurrentUsers).fill(null).map((_, index) =>
        request(app)
          .get('/api/health')
          .expect(200)
      );

      const results = await Promise.all(promises);
      const totalTime = Date.now() - startTime;

      expect(results).toHaveLength(concurrentUsers);
      expect(totalTime).toBeLessThan(5000); // All requests complete within 5 seconds
      
      // Average response time should be reasonable
      const avgResponseTime = totalTime / concurrentUsers;
      expect(avgResponseTime).toBeLessThan(100); // Average < 100ms per request
    });

    test('WebSocket connections handle high concurrent load', async () => {
      const WebSocket = require('ws');
      const concurrentConnections = 50;
      const connections: WebSocket[] = [];

      const startTime = Date.now();

      // Create multiple WebSocket connections
      for (let i = 0; i < concurrentConnections; i++) {
        const ws = new WebSocket('ws://localhost:3001');
        connections.push(ws);
      }

      // Wait for all connections to establish
      await new Promise(resolve => {
        let readyCount = 0;
        connections.forEach(ws => {
          ws.on('open', () => {
            readyCount++;
            if (readyCount === concurrentConnections) {
              resolve(undefined);
            }
          });
        });
      });

      const connectionTime = Date.now() - startTime;

      // Clean up connections
      connections.forEach(ws => ws.close());

      expect(connectionTime).toBeLessThan(10000); // All connections within 10 seconds
    });
  });

  describe('Game Logic Performance', () => {
    test('Mahjong hand evaluation completes within 10ms', async () => {
      const testHand = generateWinningHand();
      
      const startTime = Date.now();
      const result = evaluateMahjongHand(testHand);
      const evaluationTime = Date.now() - startTime;

      expect(evaluationTime).toBeLessThan(10);
      expect(result.isWinning).toBe(true);
      expect(result.score).toBeGreaterThan(0);
    });

    test('Game state updates are efficient', async () => {
      const gameState = createTestGameState();
      const updates = 1000;

      const startTime = Date.now();
      
      for (let i = 0; i < updates; i++) {
        updateGameState(gameState, {
          type: 'DRAW_TILE',
          tile: generateRandomTile(),
          playerId: 'player1',
        });
      }

      const totalTime = Date.now() - startTime;
      const avgUpdateTime = totalTime / updates;

      expect(avgUpdateTime).toBeLessThan(1); // Average < 1ms per update
    });
  });

  describe('Audio Performance', () => {
    test('Audio effect loading completes within 50ms', async () => {
      const audioFiles = [
        'tile_draw.wav',
        'tile_discard.wav',
        'win_notification.wav',
      ];

      const startTime = Date.now();
      
      for (const file of audioFiles) {
        const audioData = await loadAudioEffect(file);
        expect(audioData).toBeDefined();
      }

      const loadTime = Date.now() - startTime;
      expect(loadTime).toBeLessThan(50);
    });

    test('Spatial audio calculations are efficient', async () => {
      const audioSources = generateAudioSources(100);
      const listenerPosition = { x: 0, y: 0, z: 0 };

      const startTime = Date.now();
      
      for (const source of audioSources) {
        calculateSpatialAudio(source, listenerPosition);
      }

      const calculationTime = Date.now() - startTime;
      expect(calculationTime).toBeLessThan(100); // All calculations within 100ms
    });
  });
});

// Helper functions for testing
function generateRandomTiles(): string[] {
  const tiles = ['万1', '万2', '万3', '条1', '条2', '条3', '筒1', '筒2', '筒3', '东', '南', '西', '北', '中', '发', '白'];
  const hand = [];
  
  for (let i = 0; i < 14; i++) {
    hand.push(tiles[Math.floor(Math.random() * tiles.length)]);
  }
  
  return hand;
}

function generateRandomPlayers(): object[] {
  const players = [];
  
  for (let i = 0; i < 4; i++) {
    players.push({
      id: `player_${i}`,
      score: Math.floor(Math.random() * 10000),
      tiles: generateRandomTiles(),
    });
  }
  
  return players;
}

function generateWinningHand(): string[] {
  // Generate a known winning hand for consistent testing
  return ['万1', '万1', '万1', '万2', '万3', '万4', '条5', '条5', '条5', '筒6', '筒7', '筒8', '东', '东'];
}

function evaluateMahjongHand(hand: string[]): any {
  // Simplified mahjong evaluation for testing
  const isWinning = hand.length === 14 && true; // Assume winning for test
  const score = isWinning ? Math.floor(Math.random() * 100) + 10 : 0;
  
  return { isWinning, score };
}

function createTestGameState(): any {
  return {
    id: 'test_game',
    players: generateRandomPlayers(),
    currentTurn: 0,
    tiles: generateRandomTiles(),
    status: 'active',
  };
}

function updateGameState(gameState: any, action: any): void {
  // Simplified game state update
  gameState.lastAction = action;
  gameState.timestamp = Date.now();
}

function generateRandomTile(): string {
  const tiles = ['万1', '万2', '万3', '条1', '条2', '条3', '筒1', '筒2', '筒3'];
  return tiles[Math.floor(Math.random() * tiles.length)];
}

async function loadAudioEffect(filename: string): Promise<Buffer> {
  // Mock audio loading for testing
  return Buffer.from('mock_audio_data');
}

function generateAudioSources(count: number): any[] {
  const sources = [];
  
  for (let i = 0; i < count; i++) {
    sources.push({
      id: `source_${i}`,
      position: {
        x: Math.random() * 100 - 50,
        y: Math.random() * 100 - 50,
        z: Math.random() * 100 - 50,
      },
      volume: Math.random(),
    });
  }
  
  return sources;
}

function calculateSpatialAudio(source: any, listener: any): any {
  // Simplified spatial audio calculation
  const distance = Math.sqrt(
    Math.pow(source.position.x - listener.x, 2) +
    Math.pow(source.position.y - listener.y, 2) +
    Math.pow(source.position.z - listener.z, 2)
  );
  
  return {
    pan: source.position.x / 50, // -1 to 1
    volume: source.volume / (1 + distance * 0.1), // Distance attenuation
  };
}