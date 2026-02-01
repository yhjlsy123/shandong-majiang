import { Request, Response } from 'express';
import { AuthService } from '../services/auth.service';
import { DatabaseService } from '../services/database.service';
import { AuthMiddlewareRequest, AuthResponse, RegisterRequest, LoginRequest, ApiResponse } from '../types/auth';

export class AuthController {
  private authService: AuthService;
  private databaseService: DatabaseService;

  constructor() {
    this.authService = new AuthService();
    this.databaseService = new DatabaseService();
  }

  /**
   * 用户注册
   */
  async register(req: Request, res: Response): Promise<void> {
    try {
      const registerData: RegisterRequest = req.body;

      // 验证输入数据
      const validation = this.authService.validateRegistration(registerData);
      if (!validation.isValid) {
        const response: ApiResponse = {
          success: false,
          error: validation.errors.join(', '),
          timestamp: new Date().toISOString()
        };
        res.status(400).json(response);
        return;
      }

      // 检查邮箱是否已存在
      const existingUserByEmail = await this.databaseService.findUserByEmail(registerData.email);
      if (existingUserByEmail) {
        const response: ApiResponse = {
          success: false,
          error: '该邮箱已被注册',
          timestamp: new Date().toISOString()
        };
        res.status(409).json(response);
        return;
      }

      // 检查用户名是否已存在
      const existingUserByUsername = await this.databaseService.findUserByUsername(registerData.username);
      if (existingUserByUsername) {
        const response: ApiResponse = {
          success: false,
          error: '该用户名已被使用',
          timestamp: new Date().toISOString()
        };
        res.status(409).json(response);
        return;
      }

      // 加密密码
      const passwordHash = await this.authService.hashPassword(registerData.password);

      // 创建用户
      const newUser = await this.databaseService.createUser({
        username: registerData.username,
        email: registerData.email,
        passwordHash: passwordHash,
        score: 0,
        level: 1,
        coins: 1000, // 新用户赠送1000虚拟币
        achievements: ['新手玩家']
      });

      if (!newUser) {
        const response: ApiResponse = {
          success: false,
          error: '注册失败，请稍后重试',
          timestamp: new Date().toISOString()
        };
        res.status(500).json(response);
        return;
      }

      // 生成JWT令牌
      const token = this.authService.generateToken(newUser);

      // 创建会话
      await this.createSession(newUser.id, token, req);

      // 获取用户资料
      const userProfile = await this.databaseService.getUserProfile(newUser.id);

      const authResponse: AuthResponse = {
        success: true,
        user: userProfile!,
        token: token,
        message: '注册成功！欢迎来到山东麻将！'
      };

      res.status(201).json(authResponse);

    } catch (error) {
      console.error('注册失败:', error);
      
      const response: ApiResponse = {
        success: false,
        error: '注册失败，请稍后重试',
        timestamp: new Date().toISOString()
      };
      
      res.status(500).json(response);
    }
  }

  /**
   * 用户登录
   */
  async login(req: Request, res: Response): Promise<void> {
    try {
      const loginData: any = req.body;

      // 验证输入数据
      if (!loginData.password) {
        const response: ApiResponse = {
          success: false,
          error: '请输入密码',
          timestamp: new Date().toISOString()
        };
        res.status(400).json(response);
        return;
      }

      // 支持 email 或 account (用户名) 登录
      const loginIdentifier = loginData.email || loginData.account;
      if (!loginIdentifier) {
        const response: ApiResponse = {
          success: false,
          error: '请输入邮箱或账号',
          timestamp: new Date().toISOString()
        };
        res.status(400).json(response);
        return;
      }

      // 查找用户 - 先尝试邮箱，再尝试用户名
      let user = await this.databaseService.findUserByEmail(loginIdentifier);
      if (!user) {
        user = await this.databaseService.findUserByUsername(loginIdentifier);
      }
      
      if (!user) {
        const response: ApiResponse = {
          success: false,
          error: '邮箱或密码错误',
          timestamp: new Date().toISOString()
        };
        res.status(401).json(response);
        return;
      }

      // 验证密码
      const isPasswordValid = await this.authService.verifyPassword(loginData.password, user.passwordHash);
      if (!isPasswordValid) {
        const response: ApiResponse = {
          success: false,
          error: '邮箱或密码错误',
          timestamp: new Date().toISOString()
        };
        res.status(401).json(response);
        return;
      }

      // 检查账户状态
      if (!user.isActive) {
        const response: ApiResponse = {
          success: false,
          error: '账户已被禁用，请联系客服',
          timestamp: new Date().toISOString()
        };
        res.status(403).json(response);
        return;
      }

      // 生成JWT令牌
      const token = this.authService.generateToken(user);

      // 创建会话
      await this.createSession(user.id, token, req);

      // 更新最后登录时间
      await this.databaseService.updateLastLogin(user.id);

      // 获取用户资料
      const userProfile = await this.databaseService.getUserProfile(user.id);

      const authResponse: AuthResponse = {
        success: true,
        user: userProfile!,
        token: token,
        message: '登录成功！欢迎回来！'
      };

      res.status(200).json(authResponse);

    } catch (error) {
      console.error('登录失败:', error);
      
      const response: ApiResponse = {
        success: false,
        error: '登录失败，请稍后重试',
        timestamp: new Date().toISOString()
      };
      
      res.status(500).json(response);
    }
  }

  /**
   * 用户登出
   */
  async logout(req: AuthMiddlewareRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        const response: ApiResponse = {
          success: false,
          error: '无效的会话',
          timestamp: new Date().toISOString()
        };
        res.status(401).json(response);
        return;
      }

      // 使用户所有会话失效
      await this.databaseService.invalidateUserSessions(req.user.id);

      const response: ApiResponse = {
        success: true,
        message: '登出成功',
        timestamp: new Date().toISOString()
      };

      res.status(200).json(response);

    } catch (error) {
      console.error('登出失败:', error);
      
      const response: ApiResponse = {
        success: false,
        error: '登出失败',
        timestamp: new Date().toISOString()
      };
      
      res.status(500).json(response);
    }
  }

  /**
   * 刷新令牌
   */
  async refreshToken(req: Request, res: Response): Promise<void> {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        const response: ApiResponse = {
          success: false,
          error: '缺少认证令牌',
          timestamp: new Date().toISOString()
        };
        res.status(401).json(response);
        return;
      }

      const oldToken = authHeader.substring(7);
      const newToken = this.authService.refreshToken(oldToken);

      if (!newToken) {
        const response: ApiResponse = {
          success: false,
          error: '令牌刷新失败',
          timestamp: new Date().toISOString()
        };
        res.status(401).json(response);
        return;
      }

      const response: ApiResponse = {
        success: true,
        data: { token: newToken },
        message: '令牌刷新成功',
        timestamp: new Date().toISOString()
      };

      res.status(200).json(response);

    } catch (error) {
      console.error('刷新令牌失败:', error);
      
      const response: ApiResponse = {
        success: false,
        error: '令牌刷新失败',
        timestamp: new Date().toISOString()
      };
      
      res.status(500).json(response);
    }
  }

  /**
   * 获取当前用户信息
   */
  async getCurrentUser(req: AuthMiddlewareRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        const response: ApiResponse = {
          success: false,
          error: '用户未登录',
          timestamp: new Date().toISOString()
        };
        res.status(401).json(response);
        return;
      }

      // 从数据库获取最新的用户资料
      const userProfile = await this.databaseService.getUserProfile(req.user.id);
      if (!userProfile) {
        const response: ApiResponse = {
          success: false,
          error: '用户不存在',
          timestamp: new Date().toISOString()
        };
        res.status(404).json(response);
        return;
      }

      const response: ApiResponse = {
        success: true,
        data: userProfile,
        timestamp: new Date().toISOString()
      };

      res.status(200).json(response);

    } catch (error) {
      console.error('获取用户信息失败:', error);
      
      const response: ApiResponse = {
        success: false,
        error: '获取用户信息失败',
        timestamp: new Date().toISOString()
      };
      
      res.status(500).json(response);
    }
  }

  /**
   * 检查用户名是否可用
   */
  async checkUsernameAvailability(req: Request, res: Response): Promise<void> {
    try {
      const { username } = req.query;

      if (!username || typeof username !== 'string') {
        const response: ApiResponse = {
          success: false,
          error: '用户名参数无效',
          timestamp: new Date().toISOString()
        };
        res.status(400).json(response);
        return;
      }

      // 验证用户名格式
      const validation = this.authService.validateUsername(username);
      if (!validation.isValid) {
        const response: ApiResponse = {
          success: false,
          error: validation.error,
          timestamp: new Date().toISOString()
        };
        res.status(400).json(response);
        return;
      }

      // 检查用户名是否已存在
      const existingUser = await this.databaseService.findUserByUsername(username);
      const isAvailable = !existingUser;

      const response: ApiResponse = {
        success: true,
        data: { available: isAvailable },
        message: isAvailable ? '用户名可用' : '用户名已被使用',
        timestamp: new Date().toISOString()
      };

      res.status(200).json(response);

    } catch (error) {
      console.error('检查用户名可用性失败:', error);
      
      const response: ApiResponse = {
        success: false,
        error: '检查失败',
        timestamp: new Date().toISOString()
      };
      
      res.status(500).json(response);
    }
  }

  /**
   * 检查邮箱是否可用
   */
  async checkEmailAvailability(req: Request, res: Response): Promise<void> {
    try {
      const { email } = req.query;

      if (!email || typeof email !== 'string') {
        const response: ApiResponse = {
          success: false,
          error: '邮箱参数无效',
          timestamp: new Date().toISOString()
        };
        res.status(400).json(response);
        return;
      }

      // 验证邮箱格式
      if (!this.authService.validateEmail(email)) {
        const response: ApiResponse = {
          success: false,
          error: '邮箱格式不正确',
          timestamp: new Date().toISOString()
        };
        res.status(400).json(response);
        return;
      }

      // 检查邮箱是否已存在
      const existingUser = await this.databaseService.findUserByEmail(email);
      const isAvailable = !existingUser;

      const response: ApiResponse = {
        success: true,
        data: { available: isAvailable },
        message: isAvailable ? '邮箱可用' : '邮箱已被注册',
        timestamp: new Date().toISOString()
      };

      res.status(200).json(response);

    } catch (error) {
      console.error('检查邮箱可用性失败:', error);
      
      const response: ApiResponse = {
        success: false,
        error: '检查失败',
        timestamp: new Date().toISOString()
      };
      
      res.status(500).json(response);
    }
  }

  /**
   * 创建用户会话
   */
  private async createSession(userId: string, token: string, req: Request): Promise<void> {
    const tokenHash = this.authService.createSessionTokenHash(token);
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + 24); // 24小时后过期

    await this.databaseService.createUserSession({
      userId: userId,
      tokenHash: tokenHash,
      expiresAt: expiresAt,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent']
    });
  }
}