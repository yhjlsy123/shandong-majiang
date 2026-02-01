import { Request, Response, NextFunction } from 'express';
import { AuthService } from '../services/auth.service';
import { AuthMiddlewareRequest, AuthError, ApiResponse } from '../types/auth';

export class AuthMiddleware {
  private authService: AuthService;

  constructor() {
    this.authService = new AuthService();
  }

  /**
   * JWT认证中间件
   */
  authenticate() {
    return async (req: AuthMiddlewareRequest, res: Response, next: NextFunction) => {
      try {
        // 从请求头获取token
        const authHeader = req.headers.authorization;
        if (!authHeader) {
          return this.sendErrorResponse(res, 401, AuthError.INVALID_TOKEN, '缺少认证令牌');
        }

        const token = this.extractTokenFromHeader(authHeader);
        if (!token) {
          return this.sendErrorResponse(res, 401, AuthError.INVALID_TOKEN, '认证令牌格式错误');
        }

        // 验证token
        const payload = this.authService.verifyToken(token);
        if (!payload) {
          return this.sendErrorResponse(res, 401, AuthError.INVALID_TOKEN, '无效的认证令牌');
        }

        // 将用户信息添加到请求对象
        req.user = {
          id: payload.userId,
          username: payload.username,
          email: payload.email,
          score: 0, // 这些信息需要从数据库获取
          level: 1,
          gamesPlayed: 0,
          winRate: 0,
          coins: 0,
          achievements: []
        };

        next();
      } catch (error) {
        console.error('认证中间件错误:', error);
        
        if (error.message === AuthError.TOKEN_EXPIRED) {
          return this.sendErrorResponse(res, 401, AuthError.TOKEN_EXPIRED, '认证令牌已过期');
        }
        
        return this.sendErrorResponse(res, 401, AuthError.INVALID_TOKEN, '认证失败');
      }
    };
  }

  /**
   * 可选认证中间件（用户可能登录也可能未登录）
   */
  optionalAuthenticate() {
    return async (req: AuthMiddlewareRequest, res: Response, next: NextFunction) => {
      try {
        const authHeader = req.headers.authorization;
        if (!authHeader) {
          return next(); // 没有token，继续执行，但req.user为undefined
        }

        const token = this.extractTokenFromHeader(authHeader);
        if (!token) {
          return next();
        }

        const payload = this.authService.verifyToken(token);
        if (payload) {
          req.user = {
            id: payload.userId,
            username: payload.username,
            email: payload.email,
            score: 0,
            level: 1,
            gamesPlayed: 0,
            winRate: 0,
            coins: 0,
            achievements: []
          };
        }

        next();
      } catch (error) {
        // 可选认证失败时不阻止请求，继续执行
        next();
      }
    };
  }

  /**
   * 管理员权限中间件
   */
  requireAdmin() {
    return async (req: AuthMiddlewareRequest, res: Response, next: NextFunction) => {
      try {
        // 首先进行认证
        await this.authenticate()(req, res, async (err) => {
          if (err) return next(err);

          // 检查是否为管理员（这里需要从数据库获取用户信息）
          if (!req.user || req.user.username !== 'admin') {
            return this.sendErrorResponse(res, 403, 'INSUFFICIENT_PERMISSIONS', '需要管理员权限');
          }

          next();
        });
      } catch (error) {
        return this.sendErrorResponse(res, 500, 'INTERNAL_ERROR', '权限验证失败');
      }
    };
  }

  /**
   * 速率限制中间件
   */
  rateLimit(maxRequests: number = 100, windowMs: number = 15 * 60 * 1000) {
    const requests = new Map<string, { count: number; resetTime: number }>();

    return (req: Request, res: Response, next: NextFunction) => {
      const key = this.getClientKey(req);
      const now = Date.now();
      const windowStart = now - windowMs;

      // 清理过期记录
      for (const [k, v] of requests.entries()) {
        if (v.resetTime < windowStart) {
          requests.delete(k);
        }
      }

      // 获取或创建客户端记录
      let client = requests.get(key);
      if (!client || client.resetTime < windowStart) {
        client = { count: 0, resetTime: now + windowMs };
        requests.set(key, client);
      }

      client.count++;

      // 设置响应头
      res.set({
        'X-RateLimit-Limit': maxRequests.toString(),
        'X-RateLimit-Remaining': Math.max(0, maxRequests - client.count).toString(),
        'X-RateLimit-Reset': client.resetTime.toString()
      });

      // 检查是否超过限制
      if (client.count > maxRequests) {
        return this.sendErrorResponse(res, 429, 'RATE_LIMIT_EXCEEDED', '请求过于频繁，请稍后再试');
      }

      next();
    };
  }

  /**
   * 登录相关API的速率限制
   */
  authRateLimit() {
    return this.rateLimit(5, 15 * 60 * 1000); // 15分钟内最多5次尝试
  }

  /**
   * 注册相关API的速率限制
   */
  registerRateLimit() {
    return this.rateLimit(3, 60 * 60 * 1000); // 1小时内最多3次注册
  }

  /**
   * CORS中间件
   */
  cors() {
    return (req: Request, res: Response, next: NextFunction) => {
      const origin = req.headers.origin;
      const allowedOrigins = [
        'http://localhost:3000',
        'http://localhost:3001',
        'https://majiang.example.com'
      ];

      if (allowedOrigins.includes(origin)) {
        res.setHeader('Access-Control-Allow-Origin', origin);
      }

      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Max-Age', '86400'); // 24小时

      if (req.method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
      }

      next();
    };
  }

  /**
   * 安全头中间件
   */
  securityHeaders() {
    return (req: Request, res: Response, next: NextFunction) => {
      // 防止点击劫持
      res.setHeader('X-Frame-Options', 'DENY');
      
      // 防止MIME类型嗅探
      res.setHeader('X-Content-Type-Options', 'nosniff');
      
      // XSS保护
      res.setHeader('X-XSS-Protection', '1; mode=block');
      
      // 强制HTTPS（生产环境）
      if (process.env.NODE_ENV === 'production') {
        res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
      }
      
      // 内容安全策略
      res.setHeader('Content-Security-Policy', 
        "default-src 'self'; " +
        "script-src 'self' 'unsafe-inline' 'unsafe-eval'; " +
        "style-src 'self' 'unsafe-inline'; " +
        "img-src 'self' data: https:; " +
        "font-src 'self'; " +
        "connect-src 'self' ws: wss:;"
      );

      next();
    };
  }

  /**
   * 请求日志中间件
   */
  requestLogger() {
    return (req: Request, res: Response, next: NextFunction) => {
      const start = Date.now();
      const { method, url, ip } = req;
      const userAgent = req.headers['user-agent'] || '';
      
      // 记录请求开始
      console.log(`[${new Date().toISOString()}] ${method} ${url} - ${ip} - ${userAgent.substring(0, 50)}`);

      // 监听响应完成
      res.on('finish', () => {
        const duration = Date.now() - start;
        const { statusCode } = res;
        console.log(`[${new Date().toISOString()}] ${method} ${url} - ${statusCode} - ${duration}ms`);
      });

      next();
    };
  }

  /**
   * 错误处理中间件
   */
  errorHandler() {
    return (err: Error, req: Request, res: Response, next: NextFunction) => {
      console.error('未处理的错误:', err);

      // 不要在生产环境暴露错误详情
      const isDevelopment = process.env.NODE_ENV !== 'production';
      
      const response: ApiResponse = {
        success: false,
        error: isDevelopment ? err.message : '服务器内部错误',
        timestamp: new Date().toISOString()
      };

      if (isDevelopment) {
        (response as any).stack = err.stack;
      }

      res.status(500).json(response);
    };
  }

  /**
   * 404处理中间件
   */
  notFoundHandler() {
    return (req: Request, res: Response) => {
      const response: ApiResponse = {
        success: false,
        error: `接口 ${req.method} ${req.path} 未找到`,
        timestamp: new Date().toISOString()
      };

      res.status(404).json(response);
    };
  }

  /**
   * 从Authorization头提取token
   */
  private extractTokenFromHeader(authHeader: string): string | null {
    if (!authHeader.startsWith('Bearer ')) {
      return null;
    }
    return authHeader.substring(7);
  }

  /**
   * 获取客户端标识
   */
  private getClientKey(req: Request): string {
    const ip = req.ip || req.connection.remoteAddress || req.socket.remoteAddress || '';
    const userAgent = req.headers['user-agent'] || '';
    return `${ip}-${this.hashString(userAgent)}`;
  }

  /**
   * 字符串哈希
   */
  private hashString(str: string): string {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // 转换为32位整数
    }
    return Math.abs(hash).toString();
  }

  /**
   * 发送错误响应
   */
  private sendErrorResponse(res: Response, statusCode: number, errorCode: string, message: string) {
    const response: ApiResponse = {
      success: false,
      error: message,
      timestamp: new Date().toISOString()
    };

    res.status(statusCode).json(response);
  }
}