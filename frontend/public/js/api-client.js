/**
 * 山东麻将游戏 - 前端API客户端
 * 所有后端API的封装
 */

class GameAPI {
  constructor(baseURL = '') {
    this.baseURL = baseURL;
    this.token = localStorage.getItem('auth_token') || null;
  }

  // 设置Token
  setToken(token) {
    this.token = token;
    localStorage.setItem('auth_token', token);
  }

  // 清除Token
  clearToken() {
    this.token = null;
    localStorage.removeItem('auth_token');
  }

  // 通用请求方法
  async request(endpoint, options = {}) {
    const url = `${this.baseURL}/api${endpoint}`;
    const config = {
      headers: {
        'Content-Type': 'application/json',
        ...options.headers
      },
      ...options
    };

    if (this.token) {
      config.headers['Authorization'] = `Bearer ${this.token}`;
    }

    try {
      const response = await fetch(url, config);
      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.message || '请求失败');
      }
      
      return data;
    } catch (error) {
      console.error('API请求失败:', error);
      throw error;
    }
  }

  // ==================== 认证API ====================
  
  async register(username, password, email) {
    const data = await this.request('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ username, password, email })
    });
    
    if (data.data && data.data.token) {
      this.setToken(data.data.token);
    }
    
    return data;
  }

  async login(username, password) {
    const data = await this.request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password })
    });
    
    if (data.data && data.data.token) {
      this.setToken(data.data.token);
    }
    
    return data;
  }

  async logout() {
    this.clearToken();
    return { success: true, message: '已退出登录' };
  }

  async getProfile() {
    return this.request('/user/profile');
  }

  async updateProfile(updates) {
    return this.request('/user/profile', {
      method: 'PUT',
      body: JSON.stringify(updates)
    });
  }

  // ==================== 支付API ====================

  async createOrder(packageId, paymentMethod = 'alipay') {
    return this.request('/payment/create-order', {
      method: 'POST',
      body: JSON.stringify({ packageId, paymentMethod })
    });
  }

  async getOrders() {
    return this.request('/payment/orders');
  }

  async simulatePayment(orderId) {
    return this.request('/payment/simulate-pay', {
      method: 'POST',
      body: JSON.stringify({ orderId })
    });
  }

  async getBalance() {
    return this.request('/payment/balance');
  }

  async getCoinPackages() {
    return this.request('/payment/coin-packages');
  }

  async getVIPPackages() {
    return this.request('/payment/vip-plans');
  }

  // ==================== 够级游戏API ====================

  async createGoujiGame(roomId, playerIds) {
    return this.request('/game/gouji/create', {
      method: 'POST',
      body: JSON.stringify({ roomId, playerIds })
    });
  }

  async startGoujiGame(gameId) {
    return this.request('/game/gouji/start', {
      method: 'POST',
      body: JSON.stringify({ gameId })
    });
  }

  async getGoujiGameState(gameId) {
    return this.request(`/game/gouji/state?gameId=${gameId}`);
  }

  async playGoujiCards(gameId, cardIds) {
    return this.request('/game/gouji/play', {
      method: 'POST',
      body: JSON.stringify({ gameId, cardIds })
    });
  }

  async passGouji(gameId) {
    return this.request('/game/gouji/pass', {
      method: 'POST',
      body: JSON.stringify({ gameId })
    });
  }

  // ==================== 够级游戏操作API ====================

  async getGoujiGameState(gameId) {
    return this.request(`/game/gouji/state?gameId=${gameId}`);
  }

  async goujiPlay(gameId, cardIds) {
    return this.request('/game/gouji/play', {
      method: 'POST',
      body: JSON.stringify({ gameId, cardIds })
    });
  }

  async goujiPass(gameId) {
    return this.request('/game/gouji/pass', {
      method: 'POST',
      body: JSON.stringify({ gameId })
    });
  }

  // ==================== 麻将游戏操作API ====================

  async mahjongChi(gameId, tileIds) {
    return this.request('/game/mahjong/chi', {
      method: 'POST',
      body: JSON.stringify({ gameId, tileIds })
    });
  }

  async mahjongPeng(gameId, tileId) {
    return this.request('/game/mahjong/peng', {
      method: 'POST',
      body: JSON.stringify({ gameId, tileId })
    });
  }

  async mahjongGang(gameId, tileId, type = 'ming') {
    return this.request('/game/mahjong/gang', {
      method: 'POST',
      body: JSON.stringify({ gameId, tileId, type })
    });
  }

  async mahjongHu(gameId) {
    return this.request('/game/mahjong/hu', {
      method: 'POST',
      body: JSON.stringify({ gameId })
    });
  }

  // ==================== 聊天API ====================

  async getChatHistory(roomId, limit = 50) {
    return this.request(`/chat/history?roomId=${roomId}&limit=${limit}`);
  }

  async sendChatMessage(roomId, message, type = 'text') {
    return this.request('/chat/send', {
      method: 'POST',
      body: JSON.stringify({ roomId, message, type })
    });
  }

  // ==================== 排行榜API ====================

  async getWealthLeaderboard(limit = 100) {
    return this.request(`/rankings/wealth?limit=${limit}`);
  }

  async getComprehensiveLeaderboard(limit = 100) {
    return this.request(`/rankings/comprehensive?limit=${limit}`);
  }

  async getSystemStats() {
    return this.request('/system/stats');
  }

  // ==================== 赛事API ====================

  async getTournamentList() {
    return this.request('/tournaments/list');
  }

  async registerTournament(tournamentId) {
    return this.request('/tournaments/register', {
      method: 'POST',
      body: JSON.stringify({ tournamentId })
    });
  }

  async cancelTournament(tournamentId) {
    return this.request('/tournaments/cancel', {
      method: 'POST',
      body: JSON.stringify({ tournamentId })
    });
  }

  async getTournamentRank(tournamentId) {
    return this.request(`/tournaments/rank?tournamentId=${tournamentId}`);
  }

  async claimTournamentPrize(tournamentId) {
    return this.request('/tournaments/prize', {
      method: 'POST',
      body: JSON.stringify({ tournamentId })
    });
  }

  // ==================== 房间管理API ====================

  async setRoomReady(roomId, ready) {
    return this.request('/rooms/ready', {
      method: 'POST',
      body: JSON.stringify({ roomId, ready })
    });
  }

  async dissolveRoom(roomId) {
    return this.request('/rooms/dissolve', {
      method: 'POST',
      body: JSON.stringify({ roomId })
    });
  }

  // ==================== 够级游戏操作API ====================

  async goujiHint(gameId) {
    return this.request(`/game/gouji/hint?gameId=${gameId}`);
  }

  async goujiInit(gameId) {
    return this.request('/game/gouji/init', {
      method: 'POST',
      body: JSON.stringify({ gameId })
    });
  }

  async goujiDeal(gameId) {
    return this.request('/game/gouji/deal', {
      method: 'POST',
      body: JSON.stringify({ gameId })
    });
  }

  // ==================== 麻将游戏操作API ====================

  async mahjongTing(gameId) {
    return this.request(`/game/mahjong/ting?gameId=${gameId}`);
  }

  // ==================== 支付凭证API ====================

  async uploadPaymentProof(orderId, proofType, proofData, remark = '') {
    return this.request('/payment/upload-proof', {
      method: 'POST',
      body: JSON.stringify({ orderId, proofType, proofData, remark })
    });
  }

  // ==================== 用户管理API ====================

  async changePassword(oldPassword, newPassword) {
    return this.request('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ oldPassword, newPassword })
    });
  }

  async updateUsername(username) {
    return this.request('/user/username', {
      method: 'PUT',
      body: JSON.stringify({ username })
    });
  }

  async bindPhone(phone, code) {
    return this.request('/user/bind-phone', {
      method: 'POST',
      body: JSON.stringify({ phone, code })
    });
  }

  async verifyIdentity(realName, idCard) {
    return this.request('/user/verify-identity', {
      method: 'POST',
      body: JSON.stringify({ realName, idCard })
    });
  }

  async getVIPStatus() {
    return this.request('/user/vip-status');
  }

  async healthCheck() {
    return this.request('/health');
  }
}

// 创建全局API实例
const api = new GameAPI();

// 导出
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { GameAPI, api };
}