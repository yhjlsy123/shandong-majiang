import express from 'express';
import { PaymentController } from '../controllers/payment.controller';
import { AuthMiddleware } from '../middleware/auth.middleware';

const router = express.Router();
const paymentController = new PaymentController();
const authMiddleware = new AuthMiddleware();

// ==================== 用户接口 ====================

/**
 * @route   GET /api/payment/qr-codes
 * @desc    获取所有收款码
 * @access  Public
 */
router.get('/qr-codes', paymentController.getQRCodes.bind(paymentController));

/**
 * @route   POST /api/payment/orders
 * @desc    创建充值订单
 * @access  Private
 */
router.post('/orders', 
  authMiddleware.authenticate(),
  paymentController.createRechargeOrder.bind(paymentController)
);

/**
 * @route   GET /api/payment/orders
 * @desc    获取用户充值订单列表
 * @access  Private
 */
router.get('/orders', 
  authMiddleware.authenticate(),
  paymentController.getUserRechargeOrders.bind(paymentController)
);

/**
 * @route   GET /api/payment/orders/:orderId
 * @desc    获取充值订单详情
 * @access  Private
 */
router.get('/orders/:orderId', 
  authMiddleware.authenticate(),
  paymentController.getRechargeOrderDetail.bind(paymentController)
);

/**
 * @route   POST /api/payment/orders/upload-proof
 * @desc    上传支付凭证
 * @access  Private
 */
router.post('/orders/upload-proof', 
  authMiddleware.authenticate(),
  paymentController.uploadPaymentProof.bind(paymentController)
);

/**
 * @route   GET /api/payment/stats/user
 * @desc    获取用户充值统计
 * @access  Private
 */
router.get('/stats/user', 
  authMiddleware.authenticate(),
  paymentController.getUserRechargeStats.bind(paymentController)
);

// ==================== 管理员接口 ====================

/**
 * @route   GET /api/payment/admin/orders
 * @desc    管理员获取所有充值订单
 * @access  Private (Admin)
 */
router.get('/admin/orders', 
  authMiddleware.authenticate(),
  authMiddleware.requireAdmin(),
  paymentController.adminGetRechargeOrders.bind(paymentController)
);

/**
 * @route   POST /api/payment/admin/orders/confirm
 * @desc    管理员确认充值订单
 * @access  Private (Admin)
 */
router.post('/admin/orders/confirm', 
  authMiddleware.authenticate(),
  authMiddleware.requireAdmin(),
  paymentController.adminConfirmRechargeOrder.bind(paymentController)
);

/**
 * @route   POST /api/payment/admin/qr-codes
 * @desc    管理员创建收款码
 * @access  Private (Admin)
 */
router.post('/admin/qr-codes', 
  authMiddleware.authenticate(),
  authMiddleware.requireAdmin(),
  paymentController.adminCreateQRCode.bind(paymentController)
);

/**
 * @route   PUT /api/payment/admin/qr-codes/:qrCodeId
 * @desc    管理员更新收款码
 * @access  Private (Admin)
 */
router.put('/admin/qr-codes/:qrCodeId', 
  authMiddleware.authenticate(),
  authMiddleware.requireAdmin(),
  paymentController.adminUpdateQRCode.bind(paymentController)
);

/**
 * @route   GET /api/payment/admin/stats
 * @desc    管理员获取支付统计
 * @access  Private (Admin)
 */
router.get('/admin/stats', 
  authMiddleware.authenticate(),
  authMiddleware.requireAdmin(),
  paymentController.adminGetPaymentStats.bind(paymentController)
);

/**
 * @route   POST /api/payment/admin/cleanup
 * @desc    管理员清理过期订单
 * @access  Private (Admin)
 */
router.post('/admin/cleanup', 
  authMiddleware.authenticate(),
  authMiddleware.requireAdmin(),
  paymentController.adminCleanupExpiredOrders.bind(paymentController)
);

export default router;