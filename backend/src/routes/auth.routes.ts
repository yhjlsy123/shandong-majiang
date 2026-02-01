import express from 'express';
import { AuthController } from '../controllers/auth.controller';
import { AuthMiddleware } from '../middleware/auth.middleware';
import { DatabaseService } from '../services/database.service';

const router = express.Router();
const authController = new AuthController();
const authMiddleware = new AuthMiddleware();
const databaseService = new DatabaseService();

/**
 * @route   POST /api/auth/register
 * @desc    用户注册
 * @access  Public
 */
router.post('/register', 
  authMiddleware.registerRateLimit(),
  authController.register.bind(authController)
);

/**
 * @route   POST /api/auth/login
 * @desc    用户登录
 * @access  Public
 */
router.post('/login',
  authMiddleware.authRateLimit(),
  authController.login.bind(authController)
);

/**
 * @route   POST /api/auth/logout
 * @desc    用户登出
 * @access  Private
 */
router.post('/logout',
  authMiddleware.authenticate(),
  authController.logout.bind(authController)
);

/**
 * @route   POST /api/auth/refresh
 * @desc    刷新令牌
 * @access  Public
 */
router.post('/refresh',
  authController.refreshToken.bind(authController)
);

/**
 * @route   GET /api/auth/me
 * @desc    获取当前用户信息
 * @access  Private
 */
router.get('/me',
  authMiddleware.authenticate(),
  authController.getCurrentUser.bind(authController)
);

/**
 * @route   GET /api/auth/check-username
 * @desc    检查用户名是否可用
 * @access  Public
 */
router.get('/check-username',
  authMiddleware.rateLimit(10, 60000), // 1分钟内最多10次
  authController.checkUsernameAvailability.bind(authController)
);

/**
 * @route   GET /api/auth/check-email
 * @desc    检查邮箱是否可用
 * @access  Public
 */
router.get('/check-email',
  authMiddleware.rateLimit(10, 60000), // 1分钟内最多10次
  authController.checkEmailAvailability.bind(authController)
);

/**
 * @route   GET /api/auth/stats
 * @desc    获取用户统计信息
 * @access  Private (Admin)
 */
router.get('/stats',
  authMiddleware.authenticate(),
  authMiddleware.requireAdmin(),
  async (req: express.Request, res: express.Response) => {
    try {
      const stats = await databaseService.getUserStats();
      res.json({
        success: true,
        data: stats,
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      console.error('获取统计信息失败:', error);
      res.status(500).json({
        success: false,
        error: '获取统计信息失败',
        timestamp: new Date().toISOString()
      });
    }
  }
);

export default router;