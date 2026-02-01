const crypto = require('crypto');
const config = require('../../config');

/**
 * 创建充值订单
 */
function createOrder(req, res, database) {
  const userId = req.userId;
  const { amount } = req.body;

  if (!amount || amount < config.payment.minRecharge) {
    return res.status(400).json({
      success: false,
      message: `充值金额至少${config.payment.minRecharge}元`
    });
  }

  const user = database.users.find(u => u.id === userId);
  if (!user) {
    return res.status(404).json({
      success: false,
      message: '用户不存在'
    });
  }

  const virtualCurrency = amount * config.payment.exchangeRate;

  const order = {
    id: crypto.randomUUID(),
    userId,
    amount,
    virtualCurrency,
    status: 'pending',
    createdAt: new Date().toISOString()
  };

  database.orders.push(order);

  res.json({
    success: true,
    message: '订单创建成功',
    data: {
      orderId: order.id,
      amount: order.amount,
      virtualCurrency: order.virtualCurrency,
      status: order.status
    }
  });
}

/**
 * 获取用户订单列表
 */
function getOrders(req, res, database) {
  const userId = req.userId;

  const userOrders = database.orders
    .filter(o => o.userId === userId)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  res.json({
    success: true,
    data: userOrders
  });
}

/**
 * 模拟支付回调
 */
function simulatePayment(req, res, database) {
  const userId = req.userId;
  const { orderId } = req.body;

  const order = database.orders.find(o => o.id === orderId);
  if (!order) {
    return res.status(404).json({
      success: false,
      message: '订单不存在'
    });
  }

  if (order.userId !== userId) {
    return res.status(403).json({
      success: false,
      message: '无权操作此订单'
    });
  }

  if (order.status !== 'pending') {
    return res.status(400).json({
      success: false,
      message: '订单状态不允许支付'
    });
  }

  order.status = 'completed';
  order.paidAt = new Date().toISOString();

  const user = database.users.find(u => u.id === userId);
  if (user) {
    user.balance += order.virtualCurrency;
  }

  res.json({
    success: true,
    message: '支付成功',
    data: {
      orderId: order.id,
      newBalance: user ? user.balance : 0
    }
  });
}

module.exports = {
  createOrder,
  getOrders,
  simulatePayment
};
