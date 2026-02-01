import { Request, Response } from 'express';
import { PaymentService } from '../services/payment.service';
import { AuthMiddlewareRequest } from '../types/auth';
import { 
  CreateRechargeOrderRequest,
  UploadPaymentProofRequest,
  ConfirmRechargeOrderRequest,
  AdminRechargeOrderQuery,
  CreateQRCodeRequest,
  RechargeOrderResponse,
  RechargeOrderListResponse,
  PaymentStatsResponse,
  ApiResponse
} from '../types/payment';

export class PaymentController {
  private paymentService: PaymentService;

  constructor() {
    this.paymentService = new PaymentService();
  }

  /**
   * 获取所有收款码
   */
  async getQRCodes(req: Request, res: Response): Promise<void> {
    try {
      const qrCodes = await this.paymentService.getActiveQRCodes();
      
      const response: ApiResponse = {
        success: true,
        data: qrCodes,
        timestamp: new Date().toISOString()
      };
      
      res.status(200).json(response);
    } catch (error) {
      console.error('获取收款码失败:', error);
      
      const response: ApiResponse = {
        success: false,
        error: '获取收款码失败',
        timestamp: new Date().toISOString()
      };
      
      res.status(500).json(response);
    }
  }

  /**
   * 创建充值订单
   */
  async createRechargeOrder(req: AuthMiddlewareRequest, res: Response): Promise<void> {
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

      const requestData: CreateRechargeOrderRequest = req.body;
      
      // 验证请求数据
      if (!requestData.paymentQRCodeId || !requestData.amount) {
        const response: ApiResponse = {
          success: false,
          error: '缺少必要参数',
          timestamp: new Date().toISOString()
        };
        res.status(400).json(response);
        return;
      }

      if (requestData.amount < 10 || requestData.amount > 50000) {
        const response: ApiResponse = {
          success: false,
          error: '充值金额必须在10-50000元之间',
          timestamp: new Date().toISOString()
        };
        res.status(400).json(response);
        return;
      }

      const order = await this.paymentService.createRechargeOrder(req.user.id, requestData);
      
      if (!order) {
        const response: ApiResponse = {
          success: false,
          error: '创建充值订单失败',
          timestamp: new Date().toISOString()
        };
        res.status(500).json(response);
        return;
      }

      const response: RechargeOrderResponse = {
        success: true,
        data: order,
        message: '充值订单创建成功，请及时完成支付'
      };
      
      res.status(201).json(response);
    } catch (error) {
      console.error('创建充值订单失败:', error);
      
      const response: ApiResponse = {
        success: false,
        error: error.message || '创建充值订单失败',
        timestamp: new Date().toISOString()
      };
      
      res.status(500).json(response);
    }
  }

  /**
   * 获取用户充值订单列表
   */
  async getUserRechargeOrders(req: AuthMiddlewareRequest, res: Response): Promise<void> {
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

      const { status, page = 1, limit = 20 } = req.query;
      
      const orders = await this.paymentService.getUserRechargeOrders(
        req.user.id,
        status as string,
        parseInt(limit as string),
        (parseInt(page as string) - 1) * parseInt(limit as string)
      );

      const response: RechargeOrderListResponse = {
        success: true,
        data: {
          orders,
          total: orders.length,
          page: parseInt(page as string),
          limit: parseInt(limit as string)
        }
      };
      
      res.status(200).json(response);
    } catch (error) {
      console.error('获取用户充值订单失败:', error);
      
      const response: ApiResponse = {
        success: false,
        error: '获取充值订单失败',
        timestamp: new Date().toISOString()
      };
      
      res.status(500).json(response);
    }
  }

  /**
   * 获取充值订单详情
   */
  async getRechargeOrderDetail(req: AuthMiddlewareRequest, res: Response): Promise<void> {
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

      const { orderId } = req.params;
      
      if (!orderId) {
        const response: ApiResponse = {
          success: false,
          error: '缺少订单ID',
          timestamp: new Date().toISOString()
        };
        res.status(400).json(response);
        return;
      }

      const order = await this.paymentService.getRechargeOrderById(orderId);
      
      if (!order) {
        const response: ApiResponse = {
          success: false,
          error: '订单不存在',
          timestamp: new Date().toISOString()
        };
        res.status(404).json(response);
        return;
      }

      // 检查订单是否属于当前用户
      if (order.userId !== req.user.id) {
        const response: ApiResponse = {
          success: false,
          error: '无权访问此订单',
          timestamp: new Date().toISOString()
        };
        res.status(403).json(response);
        return;
      }

      const response: RechargeOrderResponse = {
        success: true,
        data: order
      };
      
      res.status(200).json(response);
    } catch (error) {
      console.error('获取充值订单详情失败:', error);
      
      const response: ApiResponse = {
        success: false,
        error: '获取订单详情失败',
        timestamp: new Date().toISOString()
      };
      
      res.status(500).json(response);
    }
  }

  /**
   * 上传支付凭证
   */
  async uploadPaymentProof(req: AuthMiddlewareRequest, res: Response): Promise<void> {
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

      const { orderId, proofUrl, proofData } = req.body as UploadPaymentProofRequest;
      
      if (!orderId || !proofUrl) {
        const response: ApiResponse = {
          success: false,
          error: '缺少订单ID或支付凭证URL',
          timestamp: new Date().toISOString()
        };
        res.status(400).json(response);
        return;
      }

      // 验证订单是否属于当前用户
      const order = await this.paymentService.getRechargeOrderById(orderId);
      if (!order || order.userId !== req.user.id) {
        const response: ApiResponse = {
          success: false,
          error: '订单不存在或无权访问',
          timestamp: new Date().toISOString()
        };
        res.status(404).json(response);
        return;
      }

      const success = await this.paymentService.uploadPaymentProof(orderId, proofUrl, proofData);
      
      if (success) {
        const response: ApiResponse = {
          success: true,
          message: '支付凭证上传成功，等待确认',
          timestamp: new Date().toISOString()
        };
        res.status(200).json(response);
      } else {
        const response: ApiResponse = {
          success: false,
          error: '上传支付凭证失败，请检查订单状态',
          timestamp: new Date().toISOString()
        };
        res.status(400).json(response);
      }
    } catch (error) {
      console.error('上传支付凭证失败:', error);
      
      const response: ApiResponse = {
        success: false,
        error: error.message || '上传支付凭证失败',
        timestamp: new Date().toISOString()
      };
      
      res.status(500).json(response);
    }
  }

  /**
   * 获取用户充值统计
   */
  async getUserRechargeStats(req: AuthMiddlewareRequest, res: Response): Promise<void> {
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

      const stats = await this.paymentService.getUserRechargeStats(req.user.id);
      
      const response: ApiResponse = {
        success: true,
        data: stats,
        timestamp: new Date().toISOString()
      };
      
      res.status(200).json(response);
    } catch (error) {
      console.error('获取用户充值统计失败:', error);
      
      const response: ApiResponse = {
        success: false,
        error: '获取充值统计失败',
        timestamp: new Date().toISOString()
      };
      
      res.status(500).json(response);
    }
  }

  // ==================== 管理员功能 ====================

  /**
   * 管理员获取所有充值订单
   */
  async adminGetRechargeOrders(req: AuthMiddlewareRequest, res: Response): Promise<void> {
    try {
      if (!req.user || req.user.username !== 'admin') {
        const response: ApiResponse = {
          success: false,
          error: '需要管理员权限',
          timestamp: new Date().toISOString()
        };
        res.status(403).json(response);
        return;
      }

      const query: AdminRechargeOrderQuery = req.query;
      
      // 这里应该实现更复杂的查询逻辑
      const orders = await this.paymentService.getUserRechargeOrders(
        query.userId || '',
        query.status,
        parseInt(query.limit?.toString() || '20'),
        (parseInt(query.page?.toString() || '1') - 1) * parseInt(query.limit?.toString() || '20')
      );

      const response: RechargeOrderListResponse = {
        success: true,
        data: {
          orders,
          total: orders.length,
          page: parseInt(query.page?.toString() || '1'),
          limit: parseInt(query.limit?.toString() || '20')
        }
      };
      
      res.status(200).json(response);
    } catch (error) {
      console.error('管理员获取充值订单失败:', error);
      
      const response: ApiResponse = {
        success: false,
        error: '获取订单列表失败',
        timestamp: new Date().toISOString()
      };
      
      res.status(500).json(response);
    }
  }

  /**
   * 管理员确认充值订单
   */
  async adminConfirmRechargeOrder(req: AuthMiddlewareRequest, res: Response): Promise<void> {
    try {
      if (!req.user || req.user.username !== 'admin') {
        const response: ApiResponse = {
          success: false,
          error: '需要管理员权限',
          timestamp: new Date().toISOString()
        };
        res.status(403).json(response);
        return;
      }

      const { orderId, confirm, confirmNote, actualAmount } = req.body as ConfirmRechargeOrderRequest;
      
      if (!orderId) {
        const response: ApiResponse = {
          success: false,
          error: '缺少订单ID',
          timestamp: new Date().toISOString()
        };
        res.status(400).json(response);
        return;
      }

      const success = await this.paymentService.confirmRechargeOrder(
        orderId, 
        confirm, 
        req.user.id, 
        confirmNote, 
        actualAmount
      );
      
      if (success) {
        const response: ApiResponse = {
          success: true,
          message: confirm ? '订单已确认到账' : '订单已拒绝',
          timestamp: new Date().toISOString()
        };
        res.status(200).json(response);
      } else {
        const response: ApiResponse = {
          success: false,
          error: '确认订单失败，请检查订单状态',
          timestamp: new Date().toISOString()
        };
        res.status(400).json(response);
      }
    } catch (error) {
      console.error('管理员确认订单失败:', error);
      
      const response: ApiResponse = {
        success: false,
        error: error.message || '确认订单失败',
        timestamp: new Date().toISOString()
      };
      
      res.status(500).json(response);
    }
  }

  /**
   * 管理员创建收款码
   */
  async adminCreateQRCode(req: AuthMiddlewareRequest, res: Response): Promise<void> {
    try {
      if (!req.user || req.user.username !== 'admin') {
        const response: ApiResponse = {
          success: false,
          error: '需要管理员权限',
          timestamp: new Date().toISOString()
        };
        res.status(403).json(response);
        return;
      }

      const qrCodeData: CreateQRCodeRequest = req.body;
      
      // 验证请求数据
      if (!qrCodeData.type || !qrCodeData.name || !qrCodeData.qrCodeUrl) {
        const response: ApiResponse = {
          success: false,
          error: '缺少必要参数',
          timestamp: new Date().toISOString()
        };
        res.status(400).json(response);
        return;
      }

      const qrCode = await this.paymentService.createQRCode(qrCodeData, req.user.id);
      
      if (!qrCode) {
        const response: ApiResponse = {
          success: false,
          error: '创建收款码失败',
          timestamp: new Date().toISOString()
        };
        res.status(500).json(response);
        return;
      }

      const response: ApiResponse = {
        success: true,
        data: qrCode,
        message: '收款码创建成功'
      };
      
      res.status(201).json(response);
    } catch (error) {
      console.error('管理员创建收款码失败:', error);
      
      const response: ApiResponse = {
        success: false,
        error: error.message || '创建收款码失败',
        timestamp: new Date().toISOString()
      };
      
      res.status(500).json(response);
    }
  }

  /**
   * 管理员更新收款码
   */
  async adminUpdateQRCode(req: AuthMiddlewareRequest, res: Response): Promise<void> {
    try {
      if (!req.user || req.user.username !== 'admin') {
        const response: ApiResponse = {
          success: false,
          error: '需要管理员权限',
          timestamp: new Date().toISOString()
        };
        res.status(403).json(response);
        return;
      }

      const { qrCodeId } = req.params;
      const updates = req.body;
      
      if (!qrCodeId) {
        const response: ApiResponse = {
          success: false,
          error: '缺少收款码ID',
          timestamp: new Date().toISOString()
        };
        res.status(400).json(response);
        return;
      }

      const success = await this.paymentService.updateQRCode(qrCodeId, updates);
      
      if (success) {
        const response: ApiResponse = {
          success: true,
          message: '收款码更新成功'
        };
        res.status(200).json(response);
      } else {
        const response: ApiResponse = {
          success: false,
          error: '更新收款码失败',
          timestamp: new Date().toISOString()
        };
        res.status(400).json(response);
      }
    } catch (error) {
      console.error('管理员更新收款码失败:', error);
      
      const response: ApiResponse = {
        success: false,
        error: error.message || '更新收款码失败',
        timestamp: new Date().toISOString()
      };
      
      res.status(500).json(response);
    }
  }

  /**
   * 管理员获取支付统计
   */
  async adminGetPaymentStats(req: AuthMiddlewareRequest, res: Response): Promise<void> {
    try {
      if (!req.user || req.user.username !== 'admin') {
        const response: ApiResponse = {
          success: false,
          error: '需要管理员权限',
          timestamp: new Date().toISOString()
        };
        res.status(403).json(response);
        return;
      }

      const stats = await this.paymentService.getAdminPaymentStats();
      
      const response: PaymentStatsResponse = {
        success: true,
        data: stats
      };
      
      res.status(200).json(response);
    } catch (error) {
      console.error('管理员获取支付统计失败:', error);
      
      const response: ApiResponse = {
        success: false,
        error: '获取支付统计失败',
        timestamp: new Date().toISOString()
      };
      
      res.status(500).json(response);
    }
  }

  /**
   * 管理员清理过期订单
   */
  async adminCleanupExpiredOrders(req: AuthMiddlewareRequest, res: Response): Promise<void> {
    try {
      if (!req.user || req.user.username !== 'admin') {
        const response: ApiResponse = {
          success: false,
          error: '需要管理员权限',
          timestamp: new Date().toISOString()
        };
        res.status(403).json(response);
        return;
      }

      const cleanedCount = await this.paymentService.cleanupExpiredOrders();
      
      const response: ApiResponse = {
        success: true,
        data: { cleanedCount },
        message: `已清理 ${cleanedCount} 个过期订单`
      };
      
      res.status(200).json(response);
    } catch (error) {
      console.error('清理过期订单失败:', error);
      
      const response: ApiResponse = {
        success: false,
        error: '清理过期订单失败',
        timestamp: new Date().toISOString()
      };
      
      res.status(500).json(response);
    }
  }
}