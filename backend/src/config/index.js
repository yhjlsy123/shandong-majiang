module.exports = {
  // 服务器配置
  server: {
    port: process.env.PORT || 80,
    host: process.env.HOST || '0.0.0.0'
  },

  // JWT配置
  jwt: {
    secret: process.env.JWT_SECRET || 'your-secret-key',
    expiresIn: '24h'
  },

  // 数据库配置（内存数据库）
  database: {
    type: 'memory',
    users: [],
    rooms: [],
    games: [],
    orders: [],
    invites: []
  },

  // 游戏配置
  game: {
    maxPlayersPerRoom: 4,
    defaultRoomLimit: 8,
    vipRoomLimit: 50
  },

  // 支付配置
  payment: {
    currency: 'CNY',
    minRecharge: 6,
    exchangeRate: 100
  },

  // 安全配置
  security: {
    rateLimitWindow: 60 * 1000,
    rateLimitMax: 100,
    corsOrigins: [
      'http://localhost:3000',
      'http://localhost:80',
      'http://127.0.0.1:80'
    ]
  }
};
