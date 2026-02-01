import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { createServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import * as dotenv from 'dotenv';

// 导入路由
import authRoutes from './routes/auth.routes';
import paymentRoutes from './routes/payment.routes';

// 导入中间件
import { AuthMiddleware } from './middleware/auth.middleware';

// 导入服务
import { DatabaseService } from './services/database.service';

// 加载环境变量
dotenv.config();

class MajiangServer {
  private app: express.Application;
  private server: any;
  private io: SocketIOServer;
  private authMiddleware: AuthMiddleware;
  private databaseService: DatabaseService;

  constructor() {
    this.app = express();
    this.server = createServer(this.app);
    this.io = new SocketIOServer(this.server, {
      cors: {
        origin: function(origin, callback) {
          // 允许无 origin 的请求
          if (!origin) return callback(null, true);
          
          const allowedOrigins = process.env.ALLOWED_ORIGINS?.split(',') || [
            'http://localhost:3000',
            'http://localhost:3001',
            'http://localhost:8080',
            'http://localhost:5500',
            'http://127.0.0.1:3000',
            'http://127.0.0.1:8080',
            'http://127.0.0.1:5500'
          ];
          
          if (allowedOrigins.includes(origin)) {
            callback(null, true);
          } else {
            if (process.env.NODE_ENV !== 'production') {
              callback(null, true);
            } else {
              callback(new Error('Not allowed by CORS'));
            }
          }
        },
        methods: ['GET', 'POST'],
        credentials: true
      }
    });

    this.authMiddleware = new AuthMiddleware();
    this.databaseService = new DatabaseService();

    this.setupMiddleware();
    this.setupRoutes();
    this.setupErrorHandling();
    this.setupSocketIO();
  }

  /**
   * 设置中间件
   */
  private setupMiddleware(): void {
    // 安全头
    const isDevelopment = process.env.NODE_ENV !== 'production';
    
    this.app.use(helmet({
      contentSecurityPolicy: isDevelopment ? false : {
        directives: {
          defaultSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'", "https://cdn.tailwindcss.com", "https://cdnjs.cloudflare.com"],
          scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'", "https://cdn.tailwindcss.com", "https://cdnjs.cloudflare.com", "https://cdn.jsdelivr.net"],
          imgSrc: ["'self'", "data:", "https:", "http:"],
          fontSrc: ["'self'", "https://fonts.googleapis.com", "https://cdnjs.cloudflare.com"],
          connectSrc: ["'self'", "ws:", "wss:", "http://localhost:*", "http://127.0.0.1:*"],
          frameSrc: ["'self'"],
          objectSrc: ["'none'"],
          upgradeInsecureRequests: []
        }
      },
      crossOriginEmbedderPolicy: false
    }));

    // CORS - 允许所有开发环境来源
    const allowedOrigins = process.env.ALLOWED_ORIGINS?.split(',') || [
      'http://localhost:3000',
      'http://localhost:3001',
      'http://localhost:8080',
      'http://localhost:5500',
      'http://127.0.0.1:3000',
      'http://127.0.0.1:8080',
      'http://127.0.0.1:5500'
    ];

    this.app.use(cors({
      origin: function(origin, callback) {
        // 允许无 origin 的请求（移动端应用、Postman等）
        if (!origin) return callback(null, true);
        
        if (allowedOrigins.includes(origin)) {
          callback(null, true);
        } else {
          // 开发环境允许所有来源，生产环境拒绝
          if (process.env.NODE_ENV === 'production') {
            callback(new Error('Not allowed by CORS'));
          } else {
            callback(null, true);
          }
        }
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept', 'Origin'],
      exposedHeaders: ['X-RateLimit-Limit', 'X-RateLimit-Remaining', 'X-RateLimit-Reset'],
      maxAge: 86400 // 24小时
    }));

    // 解析JSON和URL编码的请求体
    this.app.use(express.json({ limit: '10mb' }));
    this.app.use(express.urlencoded({ extended: true, limit: '10mb' }));

    // 请求日志
    this.app.use(this.authMiddleware.requestLogger());

    // 信任代理（用于获取真实IP）
    this.app.set('trust proxy', 1);
  }

  /**
   * 设置路由
   */
  private setupRoutes(): void {
    // 认证路由
    this.app.use('/api/auth', authRoutes);
    
    // 支付路由
    this.app.use('/api/payment', paymentRoutes);

    // 健康检查
    this.app.get('/api/health', (req, res) => {
      res.json({
        success: true,
        data: {
          status: 'healthy',
          timestamp: new Date().toISOString(),
          game: '山东麻将',
          version: '2.0.0',
          environment: process.env.NODE_ENV || 'development'
        }
      });
    });

    // 游戏数据路由（需要认证）
    this.app.get('/api/games', 
      this.authMiddleware.optionalAuthenticate(),
      (req, res) => {
        const games = [
          {
            id: 'game_001',
            name: '山东麻将房间1',
            status: 'waiting',
            players: 2,
            maxPlayers: 4,
            creator: 'player001',
            betAmount: 100,
            createdAt: new Date().toISOString()
          },
          {
            id: 'game_002', 
            name: '山东麻将房间2',
            status: 'playing',
            players: 4,
            maxPlayers: 4,
            creator: 'player002',
            betAmount: 500,
            createdAt: new Date().toISOString()
          },
          {
            id: 'game_003',
            name: '新手练习房',
            status: 'waiting',
            players: 1,
            maxPlayers: 4,
            creator: 'system',
            betAmount: 10,
            createdAt: new Date().toISOString()
          }
        ];

        res.json({
          success: true,
          data: {
            games,
            total: games.length,
            active: games.filter(g => g.status === 'playing').length,
            waiting: games.filter(g => g.status === 'waiting').length
          },
          timestamp: new Date().toISOString()
        });
      }
    );

    // 用户资料路由（需要认证）
    this.app.get('/api/user/profile',
      this.authMiddleware.authenticate(),
      async (req, res) => {
        try {
          const userId = (req as any).user.id;
          const userProfile = await this.databaseService.getUserProfile(userId);
          
          if (!userProfile) {
            return res.status(404).json({
              success: false,
              error: '用户不存在',
              timestamp: new Date().toISOString()
            });
          }

          // 添加一些示例牌数据
          const profileWithTiles = {
            ...userProfile,
            tiles: ['万1', '万2', '万3', '条1', '条2', '条3', '筒1', '筒2', '筒3', '东', '南', '西', '北', '中']
          };

          res.json({
            success: true,
            data: profileWithTiles,
            timestamp: new Date().toISOString()
          });
        } catch (error) {
          console.error('获取用户资料失败:', error);
          res.status(500).json({
            success: false,
            error: '获取用户资料失败',
            timestamp: new Date().toISOString()
          });
        }
      }
    );

    // 游戏房间路由
    this.app.get('/api/rooms',
      this.authMiddleware.optionalAuthenticate(),
      (req, res) => {
        const rooms = [
          {
            id: 'room_001',
            name: '新手房',
            minBet: 10,
            maxBet: 100,
            players: 8,
            status: 'active'
          },
          {
            id: 'room_002',
            name: '高手房',
            minBet: 500,
            maxBet: 5000,
            players: 12,
            status: 'active'
          },
          {
            id: 'room_003',
            name: 'VIP房',
            minBet: 1000,
            maxBet: 10000,
            players: 6,
            status: 'active'
          }
        ];

        res.json({
          success: true,
          data: {
            rooms,
            total: rooms.length
          },
          timestamp: new Date().toISOString()
        });
      }
    );

    // 游戏操作路由（需要认证）
    this.app.post('/api/game/draw',
      this.authMiddleware.authenticate(),
      (req, res) => {
        const allTiles = ['万1', '万2', '万3', '万4', '万5', '万6', '万7', '万8', '万9',
                         '条1', '条2', '条3', '条4', '条5', '条6', '条7', '条8', '条9',
                         '筒1', '筒2', '筒3', '筒4', '筒5', '筒6', '筒7', '筒8', '筒9',
                         '东', '南', '西', '北', '中', '发', '白'];
        const tile = allTiles[Math.floor(Math.random() * allTiles.length)];
        const canWin = Math.random() > 0.7;

        res.json({
          success: true,
          data: {
            tile,
            message: `您摸到了 ${tile}`,
            canWin
          },
          timestamp: new Date().toISOString()
        });
      }
    );

    // 计算番数路由（需要认证）
    this.app.post('/api/game/calculate-fan',
      this.authMiddleware.authenticate(),
      (req, res) => {
        const baseFan = 1;
        const additionalFan = Math.floor(Math.random() * 5);
        const fan = baseFan + additionalFan;

        res.json({
          success: true,
          data: {
            fan,
            score: fan * 100,
            message: `恭喜！您获得了 ${fan} 番，积分 ${fan * 100}`
          },
          timestamp: new Date().toISOString()
        });
      }
    );

    // 兼容旧的充值API端点
    this.app.post('/api/payment/create',
      this.authMiddleware.authenticate(),
      async (req, res) => {
        const { amount, coins } = req.body;
        
        // 获取可用收款码
        const qrCodes = await new (require('../services/payment.service')).PaymentService().getActiveQRCodes();
        const defaultQRCode = qrCodes.length > 0 ? qrCodes[0] : { id: 'default', name: '默认收款' };
        
        res.json({
          success: true,
          data: {
            orderId: 'order_' + Date.now(),
            amount: amount,
            coins: coins,
            qrCodeId: defaultQRCode.id,
            qrCodeUrl: defaultQRCode.qrCodeUrl,
            message: '充值订单创建成功，请扫描二维码支付'
          },
          timestamp: new Date().toISOString()
        });
      }
    );

    // 加入游戏路由（需要认证）
    this.app.post('/join-game',
      this.authMiddleware.authenticate(),
      (req, res) => {
        const { gameId } = req.query;

        res.json({
          success: true,
          data: {
            message: `成功加入游戏 ${gameId || 'game_001'}！`,
            gameId: gameId || 'game_001',
            action: 'redirect',
            target: `/game/${gameId || 'game_001'}`
          },
          timestamp: new Date().toISOString()
        });
      }
    );

    // ========== 新增进入房间相关API路由 ==========

    // 加入房间路由（需要认证）
    this.app.post('/api/game/join-room',
      this.authMiddleware.authenticate(),
      (req, res) => {
        const { roomId, password } = req.body;
        const gameId = roomId || 'game_001';

        res.json({
          success: true,
          data: {
            message: `成功加入房间 ${gameId}！`,
            gameId: gameId,
            roomName: `山东麻将房间 ${gameId}`,
            action: 'redirect',
            target: `/game-room.html?roomId=${gameId}`
          },
          timestamp: new Date().toISOString()
        });
      }
    );

    // 快速开始游戏路由（需要认证）
    this.app.post('/api/game/quick-start',
      this.authMiddleware.authenticate(),
      (req, res) => {
        // 随机选择一个可用的游戏房间
        const games = [
          { id: 'game_001', name: '山东麻将房间1', players: 2, maxPlayers: 4, betAmount: 100 },
          { id: 'game_002', name: '山东麻将房间2', players: 4, maxPlayers: 4, betAmount: 500 },
          { id: 'game_003', name: '新手练习房', players: 1, maxPlayers: 4, betAmount: 10 }
        ];

        // 选择人数未满的房间
        const availableGame = games.find(g => g.players < g.maxPlayers) || games[0];

        res.json({
          success: true,
          data: {
            message: `匹配成功！正在进入房间 ${availableGame.name}`,
            room: availableGame,
            action: 'redirect',
            target: `/game-room.html?roomId=${availableGame.id}`
          },
          timestamp: new Date().toISOString()
        });
      }
    );

    // 创建房间路由（需要认证）
    this.app.post('/api/game/create-room',
      this.authMiddleware.authenticate(),
      (req, res) => {
        const { name, type, password, maxPlayers, betAmount } = req.body;
        const roomId = 'room_' + Date.now().toString(36);
        const inviteCode = Math.random().toString(36).substring(2, 8).toUpperCase();

        const newRoom = {
          id: roomId,
          name: name || '自定义房间',
          type: type || 'public',
          maxPlayers: maxPlayers || 4,
          betAmount: betAmount || 100,
          status: 'waiting',
          players: 1,
          creator: (req as any).user?.id || 'unknown',
          createdAt: new Date().toISOString()
        };

        res.json({
          success: true,
          data: {
            message: `房间创建成功！`,
            room: newRoom,
            inviteCode: type === 'private' ? inviteCode : null,
            action: 'redirect',
            target: `/game-room.html?roomId=${roomId}`
          },
          timestamp: new Date().toISOString()
        });
      }
    );

    // 虚拟币套餐路由
    this.app.get('/api/payment/coin-packages',
      this.authMiddleware.authenticate(),
      (req, res) => {
        const packages = [
          { id: 'pkg_001', name: '小试牛刀', coins: 1000, price: 10, bonus: 0 },
          { id: 'pkg_002', name: '渐入佳境', coins: 5000, price: 45, bonus: 500 },
          { id: 'pkg_003', name: '势如破竹', coins: 10000, price: 88, bonus: 1500 },
          { id: 'pkg_004', name: '一掷千金', coins: 50000, price: 418, bonus: 10000 },
          { id: 'pkg_005', name: '富甲一方', coins: 100000, price: 828, bonus: 25000 }
        ];

        res.json({
          success: true,
          data: packages,
          timestamp: new Date().toISOString()
        });
      }
    );

    // VIP套餐路由
    this.app.get('/api/payment/vip-plans',
      this.authMiddleware.authenticate(),
      (req, res) => {
        const plans = [
          { id: 'vip_001', name: '月度VIP', level: 'vip', price: 30, duration: 30 },
          { id: 'vip_002', name: '季度VIP', level: 'vip', price: 80, duration: 90 },
          { id: 'vip_003', name: '年度VIP', level: 'vip', price: 280, duration: 365 },
          { id: 'svip_001', name: '月度SVIP', level: 'svip', price: 50, duration: 30 },
          { id: 'svip_002', name: '季度SVIP', level: 'svip', price: 130, duration: 90 },
          { id: 'svip_003', name: '年度SVIP', level: 'svip', price: 480, duration: 365 }
        ];

        res.json({
          success: true,
          data: plans,
          timestamp: new Date().toISOString()
        });
      }
    );

    // 订单历史路由
    this.app.get('/api/payment/orders',
      this.authMiddleware.authenticate(),
      (req, res) => {
        // 返回示例订单数据
        const orders = [
          {
            id: 'order_001',
            package: { name: '小试牛刀' },
            amount: 10,
            status: 'completed',
            createdAt: new Date(Date.now() - 86400000).toISOString()
          },
          {
            id: 'order_002',
            package: { name: '月度VIP' },
            amount: 30,
            status: 'completed',
            createdAt: new Date(Date.now() - 172800000).toISOString()
          }
        ];

        res.json({
          success: true,
          data: orders,
          timestamp: new Date().toISOString()
        });
      }
    );

    // 主页路由（服务HTML页面）
    this.app.get('/', (req, res) => {
      res.sendFile(process.cwd() + '/game.html');
    });

    // 登录页面
    this.app.get('/login.html', (req, res) => {
      res.sendFile(process.cwd() + '/login.html');
    });

    // 注册页面
    this.app.get('/register.html', (req, res) => {
      res.sendFile(process.cwd() + '/register.html');
    });

    // 游戏房间页面
    this.app.get('/game-room.html', (req, res) => {
      res.sendFile(process.cwd() + '/game-room.html');
    });

    // 充值页面
    this.app.get('/recharge.html', (req, res) => {
      res.sendFile(process.cwd() + '/recharge.html');
    });

    // 登录页面路由（精确匹配，避免被API路由影响）
    this.app.get('/login', (req, res) => {
      res.sendFile(process.cwd() + '/login.html');
    });

    // 注册页面路由（精确匹配）
    this.app.get('/register', (req, res) => {
      res.sendFile(process.cwd() + '/register.html');
    });

    // 确保登录和注册页面扩展名路由也可用
    this.app.get('/login.html', (req, res) => {
      res.sendFile(process.cwd() + '/login.html');
    });

    this.app.get('/register.html', (req, res) => {
      res.sendFile(process.cwd() + '/register.html');
    });

    // 注册页面路由
    this.app.get('/register', (req, res) => {
      res.sendFile(process.cwd() + '/register.html');
    });

    // 静态文件服务（放在页面路由之后）
    this.app.use(express.static('public'));

    // 404处理
    this.app.use(this.authMiddleware.notFoundHandler());
  }

  /**
   * 设置错误处理
   */
  private setupErrorHandling(): void {
    this.app.use(this.authMiddleware.errorHandler());
  }

  /**
   * 设置Socket.IO
   */
  private setupSocketIO(): void {
    this.io.on('connection', (socket) => {
      console.log(`新的Socket.IO连接: ${socket.id}`);

      // 发送欢迎消息
      socket.emit('welcome', {
        type: 'welcome',
        message: '欢迎来到山东麻将游戏！',
        timestamp: new Date().toISOString()
      });

      // 加入游戏房间
      socket.on('join_game', async (data) => {
        try {
          // 这里可以验证用户身份和加入游戏的权限
          socket.join(data.gameId);
          
          socket.emit('game_joined', {
            type: 'game_joined',
            gameId: data.gameId,
            message: '成功加入游戏房间！',
            timestamp: new Date().toISOString()
          });

          // 通知房间内其他玩家
          socket.to(data.gameId).emit('player_joined', {
            type: 'player_joined',
            playerId: socket.id,
            message: '有新玩家加入房间！',
            timestamp: new Date().toISOString()
          });
        } catch (error) {
          console.error('加入游戏失败:', error);
          socket.emit('error', {
            type: 'error',
            message: '加入游戏失败',
            timestamp: new Date().toISOString()
          });
        }
      });

      // 游戏操作
      socket.on('game_action', (data) => {
        try {
          // 处理游戏操作
          socket.emit('action_result', {
            type: 'action_result',
            result: 'success',
            action: data.action,
            message: '操作成功！',
            timestamp: new Date().toISOString()
          });

          // 广播给房间内其他玩家
          if (data.gameId) {
            socket.to(data.gameId).emit('game_update', {
              type: 'game_update',
              playerId: socket.id,
              action: data.action,
              timestamp: new Date().toISOString()
            });
          }
        } catch (error) {
          console.error('游戏操作失败:', error);
          socket.emit('error', {
            type: 'error',
            message: '游戏操作失败',
            timestamp: new Date().toISOString()
          });
        }
      });

      // 断开连接
      socket.on('disconnect', () => {
        console.log(`Socket.IO连接断开: ${socket.id}`);
      });
    });
  }

  /**
   * 启动服务器
   */
  public start(port: number = 3000): void {
    this.server.listen(port, '0.0.0.0', () => {
      const startTime = new Date().toLocaleString('zh-CN');
      console.log(`
╔══════════════════════════════════════════════════════════════╗
║                                                              ║
║   🎉 山东麻将游戏服务器启动成功！                             ║
║                                                              ║
    ║   📍 访问地址: http://localhost:${port}                        ║
    ║   🎮 游戏主页: http://localhost:${port}/                       ║
    ║   💰 充值页面: http://localhost:${port}/charge              ║
    ║   🔧 后台管理: http://localhost:${port}/admin                  ║
    ║   📊 健康检查: http://localhost:${port}/api/health              ║
    ║   🔗 认证API: http://localhost:${port}/api/auth               ║
    ║   💳 支付API: http://localhost:${port}/api/payment            ║
║                                                              ║
║   🀄 游戏特色:                                               ║
    ║      • 完整用户认证系统                                        ║
    ║      • 智能虚拟币支付系统                                      ║
    ║      • 后台收款码管理                                          ║
    ║      • 自动到账识别系统                                        ║
    ║      • 管理员审核机制                                          ║
    ║      • 正宗山东地方规则                                        ║
    ║      • 3D空间音效体验                                          ║
    ║      • 跨平台移动支持                                          ║
║                                                              ║
║   🔐 安全特性:                                               ║
║      • JWT Token认证                                          ║
║      • 密码加密存储                                           ║
║      • 请求速率限制                                           ║
║      • CORS安全策略                                           ║
║                                                              ║
║   ⏰ 启动时间: ${startTime.padStart(20)}                      ║
║   🌍 环境: ${(process.env.NODE_ENV || 'development').padStart(17)}     ║
║                                                              ║
║   💡 提示:                                                   ║
║      • 按 Ctrl+C 停止服务器                                    ║
║      • 查看API文档: /api/health                                ║
║      • 新用户默认获得1000虚拟币                                ║
║                                                              ║
╚══════════════════════════════════════════════════════════════╝

🎊 山东麻将 - 传统与现代的完美融合！
🚀 现代化棋牌游戏平台已准备就绪！
🔐 用户认证系统已部署完成！
      `);
    });
  }

  /**
   * 优雅关闭
   */
  public async shutdown(): Promise<void> {
    console.log('正在关闭服务器...');
    
    // 关闭数据库连接
    await this.databaseService.close();
    
    // 关闭HTTP服务器
    this.server.close(() => {
      console.log('服务器已关闭');
      process.exit(0);
    });
  }
}

// 创建并启动服务器
const server = new MajiangServer();

// 处理进程信号
process.on('SIGTERM', async () => {
  console.log('收到SIGTERM信号，开始优雅关闭...');
  await server.shutdown();
});

process.on('SIGINT', async () => {
  console.log('收到SIGINT信号，开始优雅关闭...');
  await server.shutdown();
});

// 未捕获异常处理
process.on('uncaughtException', (error) => {
  console.error('未捕获的异常:', error);
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('未处理的Promise拒绝:', reason);
  console.error('Promise:', promise);
  process.exit(1);
});

// 启动服务器
const PORT = parseInt(process.env.PORT || '3000');
server.start(PORT);