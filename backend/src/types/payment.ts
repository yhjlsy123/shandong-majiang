// 虚拟币支付系统相关类型定义

export interface PaymentQRCode {
  id: string;
  type: 'alipay' | 'wechat' | 'bank';
  name: string;
  qrCodeUrl: string;
  accountNumber?: string;
  accountHolder?: string;
  minAmount: number;
  maxAmount: number;
  description?: string;
  isActive: boolean;
  priority: number;
  createdBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface RechargeOrder {
  id: string;
  orderNumber: string;
  userId: string;
  paymentQRCodeId: string;
  amount: number; // 充值金额（人民币）
  coins: number; // 获得的虚拟币数量
  exchangeRate: number; // 汇率：1元=多少虚拟币
  paymentMethod: 'alipay' | 'wechat' | 'bank';
  status: 'pending' | 'paid' | 'confirmed' | 'rejected' | 'cancelled' | 'expired' | 'auto_confirmed';
  paymentProofUrl?: string;
  paymentProofData?: PaymentProofData;
  paymentTime?: Date;
  confirmTime?: Date;
  confirmBy?: string;
  confirmNote?: string;
  autoMatchAmount?: number;
  autoMatchTime?: Date;
  expiresAt: Date;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface PaymentProofData {
  recognizedAmount?: number;
  recognizedAccount?: string;
  recognizedTime?: Date;
  confidenceScore?: number;
  matchRuleId?: string;
  rawData?: any; // 原始识别数据
}

export interface CoinTransaction {
  id: string;
  userId: string;
  orderId?: string;
  type: 'recharge' | 'spend' | 'refund' | 'reward' | 'transfer' | 'withdraw' | 'admin_adjust';
  amount: number; // 交易虚拟币数量
  balanceBefore: number;
  balanceAfter: number;
  description: string;
  referenceId?: string;
  referenceType?: string;
  metadata?: Record<string, any>;
  createdAt: Date;
  createdBy?: string;
}

export interface AutoMatchRule {
  id: string;
  paymentQRCodeId: string;
  accountIdentifier: string;
  matchPattern: string;
  amountMatchType: 'exact' | 'fuzzy' | 'range';
  amountTolerance: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface PaymentRecognitionLog {
  id: string;
  orderId?: string;
  recognitionType: 'manual' | 'auto' | 'import';
  rawData: any;
  recognizedAmount?: number;
  recognizedAccount?: string;
  recognizedTime?: Date;
  confidenceScore?: number;
  matchRuleId?: string;
  status: 'pending' | 'processed' | 'failed';
  errorMessage?: string;
  createdAt: Date;
}

// 请求类型
export interface CreateRechargeOrderRequest {
  paymentQRCodeId: string;
  amount: number;
  notes?: string;
}

export interface UploadPaymentProofRequest {
  orderId: string;
  proofUrl: string;
  proofData?: PaymentProofData;
}

export interface ConfirmRechargeOrderRequest {
  orderId: string;
  confirm: boolean;
  confirmNote?: string;
  actualAmount?: number;
}

export interface AdminRechargeOrderQuery {
  status?: string;
  userId?: string;
  startDate?: string;
  endDate?: string;
  paymentMethod?: string;
  page?: number;
  limit?: number;
}

export interface CreateQRCodeRequest {
  type: 'alipay' | 'wechat' | 'bank';
  name: string;
  qrCodeUrl: string;
  accountNumber?: string;
  accountHolder?: string;
  minAmount?: number;
  maxAmount?: number;
  description?: string;
  priority?: number;
}

// 响应类型
export interface RechargeOrderResponse {
  success: boolean;
  data?: RechargeOrder;
  message?: string;
  error?: string;
}

export interface RechargeOrderListResponse {
  success: boolean;
  data?: {
    orders: RechargeOrder[];
    total: number;
    page: number;
    limit: number;
  };
  message?: string;
  error?: string;
}

export interface PaymentStatsResponse {
  success: boolean;
  data?: {
    totalOrders: number;
    confirmedOrders: number;
    autoConfirmedOrders: number;
    pendingOrders: number;
    expiredOrders: number;
    totalAmount: number;
    totalCoins: number;
    avgAmount: number;
    dailyStats: Array<{
      date: string;
      orders: number;
      amount: number;
      coins: number;
    }>;
  };
  message?: string;
  error?: string;
}

// 错误类型
export enum PaymentError {
  INVALID_AMOUNT = 'INVALID_AMOUNT',
  QR_CODE_NOT_FOUND = 'QR_CODE_NOT_FOUND',
  ORDER_NOT_FOUND = 'ORDER_NOT_FOUND',
  ORDER_EXPIRED = 'ORDER_EXPIRED',
  INSUFFICIENT_BALANCE = 'INSUFFICIENT_BALANCE',
  PAYMENT_PROOF_REQUIRED = 'PAYMENT_PROOF_REQUIRED',
  INVALID_PAYMENT_PROOF = 'INVALID_PAYMENT_PROOF',
  ORDER_CANNOT_BE_CONFIRMED = 'ORDER_CANNOT_BE_CONFIRMED',
  INSUFFICIENT_PERMISSIONS = 'INSUFFICIENT_PERMISSIONS',
  DUPLICATE_ORDER = 'DUPLICATE_ORDER',
  PAYMENT_FAILED = 'PAYMENT_FAILED',
  AUTO_MATCH_FAILED = 'AUTO_MATCH_FAILED'
}

// 成功类型
export enum PaymentSuccess {
  ORDER_CREATED = 'ORDER_CREATED',
  PAYMENT_PROOF_UPLOADED = 'PAYMENT_PROOF_UPLOADED',
  ORDER_CONFIRMED = 'ORDER_CONFIRMED',
  ORDER_AUTO_CONFIRMED = 'ORDER_AUTO_CONFIRMED',
  ORDER_REJECTED = 'ORDER_REJECTED',
  QR_CODE_CREATED = 'QR_CODE_CREATED',
  QR_CODE_UPDATED = 'QR_CODE_UPDATED',
  AUTO_MATCH_SUCCESS = 'AUTO_MATCH_SUCCESS'
}

// 配置类型
export interface PaymentConfig {
  defaultExchangeRate: number; // 默认汇率：1元=多少虚拟币
  orderExpireMinutes: number; // 订单过期时间（分钟）
  maxDailyAmount: number; // 每日最大充值金额
  maxOrderAmount: number; // 单笔最大充值金额
  minOrderAmount: number; // 单笔最小充值金额
  autoConfirmEnabled: boolean; // 是否启用自动确认
  autoMatchTolerance: number; // 自动匹配金额容差（元）
  maxPaymentProofSize: number; // 支付凭证最大大小（字节）
  allowedImageTypes: string[]; // 允许的图片类型
}

// 用户充值统计
export interface UserRechargeStats {
  totalOrders: number;
  confirmedOrders: number;
  totalAmount: number;
  totalCoins: number;
  lastRechargeAt?: Date;
  avgAmount: number;
}

// 管理员统计数据
export interface AdminPaymentStats {
  todayOrders: number;
  todayAmount: number;
  todayCoins: number;
  pendingOrders: number;
  autoConfirmRate: number;
  avgConfirmTime: number; // 平均确认时间（分钟）
  activeQRCodeCount: number;
}

// 支付方式配置
export interface PaymentMethodConfig {
  name: string;
  displayName: string;
  icon: string;
  description: string;
  color: string;
  enabled: boolean;
  priority: number;
}

// 自动匹配结果
export interface AutoMatchResult {
  success: boolean;
  matchedAmount?: number;
  matchedAccount?: string;
  matchedTime?: Date;
  confidence?: number;
  ruleId?: string;
  message?: string;
}

// 批量操作结果
export interface BulkOperationResult {
  total: number;
  success: number;
  failed: number;
  errors: Array<{
    index: number;
    error: string;
  }>;
}

// 导出数据类型
export interface RechargeExportData {
  id: string;
  orderNumber: string;
  username: string;
  email: string;
  amount: number;
  coins: number;
  paymentMethod: string;
  status: string;
  createdAt: string;
  confirmTime?: string;
  confirmBy?: string;
}