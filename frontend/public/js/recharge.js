// 山东麻将 - 虚拟币充值模块

class RechargeManager {
    constructor() {
        this.baseURL = '/api/payment';
        this.currentOrder = null;
        this.selectedQRCode = null;
        this.selectedAmount = 1000;
        this.uploadedFile = null;
        this.setupEventListeners();
    }

    // 设置事件监听器
    setupEventListeners() {
        // 返回游戏按钮
        document.getElementById('back-to-game')?.addEventListener('click', () => {
            window.location.href = '/';
        });

        // 查看充值记录
        document.getElementById('view-history')?.addEventListener('click', () => {
            this.showHistoryModal();
        });

        // 金额选择按钮
        document.querySelectorAll('.preset-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                this.selectAmount(e.target);
            });
        });

        // 自定义金额输入
        document.getElementById('custom-amount')?.addEventListener('input', (e) => {
            this.updateCustomAmount(e.target.value);
        });

        // 支付方式选择
        document.addEventListener('click', (e) => {
            if (e.target.closest('.payment-method-card')) {
                this.selectPaymentMethod(e.target.closest('.payment-method-card'));
            }
        });

        // 文件上传
        document.getElementById('select-file-btn')?.addEventListener('click', () => {
            document.getElementById('proof-file-input')?.click();
        });

        document.getElementById('proof-file-input')?.addEventListener('change', (e) => {
            this.handleFileSelect(e.target.files[0]);
        });

        // 拖拽上传
        const uploadArea = document.getElementById('upload-area');
        if (uploadArea) {
            uploadArea.addEventListener('dragover', (e) => {
                e.preventDefault();
                uploadArea.classList.add('dragover');
            });

            uploadArea.addEventListener('dragleave', () => {
                uploadArea.classList.remove('dragover');
            });

            uploadArea.addEventListener('drop', (e) => {
                e.preventDefault();
                uploadArea.classList.remove('dragover');
                const file = e.dataTransfer.files[0];
                if (file) {
                    this.handleFileSelect(file);
                }
            });
        }

        // 更换文件
        document.getElementById('change-file')?.addEventListener('click', () => {
            document.getElementById('proof-file-input')?.click();
        });

        // 删除文件
        document.getElementById('remove-file')?.addEventListener('click', () => {
            this.removeFile();
        });

        // 提交支付凭证
        document.getElementById('submit-proof-btn')?.addEventListener('click', () => {
            this.submitPaymentProof();
        });

        // 取消订单
        document.getElementById('cancel-order-btn')?.addEventListener('click', () => {
            this.cancelOrder();
        });

        // 创建新订单
        document.getElementById('create-new-order-btn')?.addEventListener('click', () => {
            this.createNewOrder();
        });

        // 历史记录模态框
        document.getElementById('close-history-modal')?.addEventListener('click', () => {
            this.hideHistoryModal();
        });

        // 历史记录标签切换
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                this.switchHistoryTab(e.target);
            });
        });
    }

    // 初始化
    async init() {
        try {
            // 获取用户信息
            await this.loadUserInfo();
            
            // 加载收款码
            await this.loadQRCodes();
            
            // 更新时间显示
            this.updateTimeDisplay();
            setInterval(() => this.updateTimeDisplay(), 1000);
            
        } catch (error) {
            console.error('充值页面初始化失败:', error);
            this.showNotification('页面初始化失败，请刷新重试', 'error');
        }
    }

    // 加载用户信息
    async loadUserInfo() {
        try {
            const response = await fetch('/api/user/profile', {
                headers: window.authManager?.getAuthHeaders()
            });
            
            if (response.ok) {
                const data = await response.json();
                if (data.success && data.data) {
                    this.updateUserDisplay(data.data);
                }
            }
        } catch (error) {
            console.error('加载用户信息失败:', error);
        }
    }

    // 更新用户显示
    updateUserDisplay(user) {
        const coinsDisplay = document.getElementById('user-coins-display');
        if (coinsDisplay) {
            coinsDisplay.textContent = `💰 ${user.coins || 0}`;
        }
    }

    // 加载收款码
    async loadQRCodes() {
        try {
            this.showLoading(true);
            
            const response = await fetch(`${this.baseURL}/qr-codes`);
            const data = await response.json();
            
            if (data.success && data.data) {
                this.renderQRCodes(data.data);
            } else {
                throw new Error('获取收款码失败');
            }
        } catch (error) {
            console.error('加载收款码失败:', error);
            this.showNotification('加载收款码失败', 'error');
        } finally {
            this.showLoading(false);
        }
    }

    // 渲染收款码
    renderQRCodes(qrCodes) {
        const container = document.getElementById('payment-methods');
        if (!container) return;

        container.innerHTML = '';
        
        qrCodes.forEach(qrCode => {
            const card = document.createElement('div');
            card.className = 'payment-method-card';
            card.dataset.qrCodeId = qrCode.id;
            
            const icons = {
                'alipay': '💰',
                'wechat': '💚',
                'bank': '🏦'
            };
            
            const names = {
                'alipay': '支付宝',
                'wechat': '微信支付',
                'bank': '银行卡'
            };
            
            card.innerHTML = `
                <span class="payment-icon">${icons[qrCode.type]}</span>
                <div class="payment-name">${names[qrCode.type]}</div>
                <div class="payment-desc">${qrCode.description || '扫码支付'}</div>
                <div class="payment-range">¥${qrCode.minAmount} - ¥${qrCode.maxAmount}</div>
            `;
            
            container.appendChild(card);
        });
    }

    // 选择金额
    selectAmount(button) {
        // 移除所有active类
        document.querySelectorAll('.preset-btn').forEach(btn => {
            btn.classList.remove('active');
        });
        
        // 添加active类
        button.classList.add('active');
        
        // 更新选中金额
        this.selectedAmount = parseFloat(button.dataset.amount);
        
        // 更新自定义金额输入
        const customInput = document.getElementById('custom-amount');
        if (customInput) {
            customInput.value = '';
        }
        
        // 更新虚拟币显示
        this.updateCoinsDisplay();
    }

    // 更新自定义金额
    updateCustomAmount(value) {
        if (!value) {
            this.selectedAmount = 0;
        } else {
            this.selectedAmount = parseFloat(value);
            
            // 移除预设按钮的active类
            document.querySelectorAll('.preset-btn').forEach(btn => {
                btn.classList.remove('active');
            });
        }
        
        // 更新虚拟币显示
        this.updateCoinsDisplay();
    }

    // 更新虚拟币显示
    updateCoinsDisplay() {
        const coinsDisplay = document.getElementById('coins-calculated');
        if (coinsDisplay) {
            const coins = Math.floor(this.selectedAmount * 100); // 1元=100虚拟币
            coinsDisplay.textContent = `${coins.toLocaleString()} 虚拟币`;
        }
    }

    // 选择支付方式
    selectPaymentMethod(card) {
        // 移除所有selected类
        document.querySelectorAll('.payment-method-card').forEach(c => {
            c.classList.remove('selected');
        });
        
        // 添加selected类
        card.classList.add('selected');
        
        // 获取收款码信息
        const qrCodeId = card.dataset.qrCodeId;
        this.selectedQRCode = qrCodeId;
        
        // 显示支付详情
        this.showPaymentDetails(qrCodeId);
    }

    // 显示支付详情
    async showPaymentDetails(qrCodeId) {
        try {
            const response = await fetch(`${this.baseURL}/qr-codes`);
            const data = await response.json();
            
            if (data.success && data.data) {
                const qrCode = data.data.find(qr => qr.id === qrCodeId);
                if (qrCode) {
                    this.renderPaymentDetails(qrCode);
                }
            }
        } catch (error) {
            console.error('获取支付详情失败:', error);
        }
    }

    // 渲染支付详情
    renderPaymentDetails(qrCode) {
        const detailsSection = document.getElementById('payment-details');
        if (!detailsSection) return;

        detailsSection.style.display = 'block';
        
        // 更新收款码图片
        const qrImage = document.getElementById('selected-qr-code');
        if (qrImage) {
            qrImage.src = qrCode.qrCodeUrl;
        }
        
        // 更新收款码信息
        const title = document.getElementById('qr-code-title');
        const desc = document.getElementById('qr-code-description');
        const accountNumber = document.getElementById('account-number');
        const accountHolder = document.getElementById('account-holder');
        
        if (title) title.textContent = qrCode.name;
        if (desc) desc.textContent = qrCode.description || '请使用对应支付方式扫描二维码完成支付';
        if (accountNumber) accountNumber.textContent = qrCode.accountNumber || '';
        if (accountHolder) accountHolder.textContent = qrCode.accountHolder || '';
        
        // 更新支付金额显示
        const amountDisplay = document.getElementById('payment-amount-display');
        if (amountDisplay) {
            amountDisplay.textContent = `¥${this.selectedAmount}`;
        }
    }

    // 处理文件选择
    handleFileSelect(file) {
        if (!file) return;
        
        // 验证文件类型
        const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
        if (!allowedTypes.includes(file.type)) {
            this.showNotification('只支持 JPG、PNG、GIF、WebP 格式的图片', 'error');
            return;
        }
        
        // 验证文件大小
        const maxSize = 5 * 1024 * 1024; // 5MB
        if (file.size > maxSize) {
            this.showNotification('图片文件大小不能超过5MB', 'error');
            return;
        }
        
        this.uploadedFile = file;
        this.showFilePreview(file);
    }

    // 显示文件预览
    showFilePreview(file) {
        const uploadContent = document.querySelector('.upload-content');
        const previewContainer = document.getElementById('preview-container');
        const preview = document.getElementById('proof-preview');
        
        if (uploadContent) uploadContent.style.display = 'none';
        if (previewContainer) previewContainer.style.display = 'block';
        if (preview) {
            const reader = new FileReader();
            reader.onload = (e) => {
                preview.src = e.target.result;
            };
            reader.readAsDataURL(file);
        }
    }

    // 删除文件
    removeFile() {
        this.uploadedFile = null;
        
        const uploadContent = document.querySelector('.upload-content');
        const previewContainer = document.getElementById('preview-container');
        const fileInput = document.getElementById('proof-file-input');
        
        if (uploadContent) uploadContent.style.display = 'block';
        if (previewContainer) previewContainer.style.display = 'none';
        if (fileInput) fileInput.value = '';
    }

    // 创建充值订单
    async createOrder() {
        if (!this.selectedQRCode || !this.selectedAmount) {
            this.showNotification('请选择支付方式和充值金额', 'warning');
            return;
        }
        
        try {
            this.showLoading(true);
            
            const response = await fetch(`${this.baseURL}/orders`, {
                method: 'POST',
                headers: {
                    ...window.authManager?.getAuthHeaders(),
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    paymentQRCodeId: this.selectedQRCode,
                    amount: this.selectedAmount,
                    notes: '网页端充值'
                })
            });
            
            const data = await response.json();
            
            if (data.success && data.data) {
                this.currentOrder = data.data;
                this.showOrderSection();
                this.showProofSection();
                this.showNotification('订单创建成功，请完成支付并上传凭证', 'success');
            } else {
                throw new Error(data.error || '创建订单失败');
            }
        } catch (error) {
            console.error('创建订单失败:', error);
            this.showNotification(error.message || '创建订单失败', 'error');
        } finally {
            this.showLoading(false);
        }
    }

    // 显示订单信息
    showOrderSection() {
        const orderSection = document.getElementById('order-section');
        if (!orderSection || !this.currentOrder) return;
        
        orderSection.style.display = 'block';
        
        // 更新订单信息
        document.getElementById('order-number').textContent = this.currentOrder.orderNumber;
        document.getElementById('order-amount').textContent = `¥${this.currentOrder.amount}`;
        document.getElementById('order-coins').textContent = `${this.currentOrder.coins.toLocaleString()} 虚拟币`;
        document.getElementById('order-method').textContent = this.getPaymentMethodName(this.currentOrder.paymentMethod);
        document.getElementById('order-status').textContent = this.getStatusText(this.currentOrder.status);
        document.getElementById('order-status').className = `order-value status-badge ${this.currentOrder.status}`;
        document.getElementById('order-time').textContent = this.formatDateTime(this.currentOrder.createdAt);
        document.getElementById('order-expire').textContent = this.formatDateTime(this.currentOrder.expiresAt);
        
        // 显示提交按钮
        const submitBtn = document.getElementById('submit-proof-btn');
        if (submitBtn) {
            submitBtn.style.display = 'inline-flex';
        }
    }

    // 显示支付凭证上传区域
    showProofSection() {
        const proofSection = document.getElementById('proof-section');
        if (proofSection) {
            proofSection.style.display = 'block';
        }
    }

    // 提交支付凭证
    async submitPaymentProof() {
        if (!this.currentOrder || !this.uploadedFile) {
            this.showNotification('请先上传支付凭证', 'warning');
            return;
        }
        
        try {
            this.showLoading(true);
            
            // 上传文件（这里简化处理，实际应该先上传到服务器）
            const proofUrl = await this.uploadFile(this.uploadedFile);
            
            // 提交支付凭证
            const response = await fetch(`${this.baseURL}/orders/upload-proof`, {
                method: 'POST',
                headers: {
                    ...window.authManager?.getAuthHeaders(),
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    orderId: this.currentOrder.id,
                    proofUrl: proofUrl,
                    proofData: {
                        fileName: this.uploadedFile.name,
                        fileSize: this.uploadedFile.size,
                        fileType: this.uploadedFile.type,
                        uploadTime: new Date().toISOString()
                    }
                })
            });
            
            const data = await response.json();
            
            if (data.success) {
                this.showNotification('支付凭证上传成功，等待确认', 'success');
                
                // 隐藏提交按钮
                const submitBtn = document.getElementById('submit-proof-btn');
                if (submitBtn) {
                    submitBtn.style.display = 'none';
                }
                
                // 更新订单状态
                this.currentOrder.status = 'paid';
                this.showOrderSection();
                
                // 开始轮询订单状态
                this.startOrderStatusPolling();
            } else {
                throw new Error(data.error || '上传支付凭证失败');
            }
        } catch (error) {
            console.error('提交支付凭证失败:', error);
            this.showNotification(error.message || '上传支付凭证失败', 'error');
        } finally {
            this.showLoading(false);
        }
    }

    // 上传文件（模拟）
    async uploadFile(file) {
        // 这里应该实现真实的文件上传逻辑
        // 返回上传后的URL
        return `/uploads/proofs/${Date.now()}_${file.name}`;
    }

    // 开始轮询订单状态
    startOrderStatusPolling() {
        if (!this.currentOrder) return;
        
        const pollInterval = setInterval(async () => {
            try {
                const response = await fetch(`${this.baseURL}/orders/${this.currentOrder.id}`, {
                    headers: window.authManager?.getAuthHeaders()
                });
                
                const data = await response.json();
                
                if (data.success && data.data) {
                    const order = data.data;
                    
                    // 如果订单状态已确认，停止轮询
                    if (order.status === 'confirmed' || order.status === 'auto_confirmed') {
                        clearInterval(pollInterval);
                        this.handleOrderConfirmed(order);
                    } else if (order.status === 'rejected') {
                        clearInterval(pollInterval);
                        this.handleOrderRejected(order);
                    } else if (order.status === 'expired') {
                        clearInterval(pollInterval);
                        this.handleOrderExpired(order);
                    } else {
                        // 更新订单状态显示
                        this.currentOrder = order;
                        this.showOrderSection();
                    }
                }
            } catch (error) {
                console.error('轮询订单状态失败:', error);
            }
        }, 5000); // 每5秒轮询一次
        
        // 30分钟后停止轮询
        setTimeout(() => {
            clearInterval(pollInterval);
        }, 30 * 60 * 1000);
    }

    // 处理订单确认
    handleOrderConfirmed(order) {
        this.showNotification(`🎉 充值成功！获得 ${order.coins.toLocaleString()} 虚拟币`, 'success');
        
        // 更新用户信息
        this.loadUserInfo();
        
        // 显示创建新订单按钮
        const createBtn = document.getElementById('create-new-order-btn');
        const cancelBtn = document.getElementById('cancel-order-btn');
        if (createBtn) createBtn.style.display = 'inline-flex';
        if (cancelBtn) cancelBtn.style.display = 'none';
        
        // 更新订单状态
        this.currentOrder = order;
        this.showOrderSection();
    }

    // 处理订单拒绝
    handleOrderRejected(order) {
        this.showNotification('订单已被拒绝，请联系客服', 'error');
        
        // 显示创建新订单按钮
        const createBtn = document.getElementById('create-new-order-btn');
        const cancelBtn = document.getElementById('cancel-order-btn');
        if (createBtn) createBtn.style.display = 'inline-flex';
        if (cancelBtn) cancelBtn.style.display = 'none';
        
        // 更新订单状态
        this.currentOrder = order;
        this.showOrderSection();
    }

    // 处理订单过期
    handleOrderExpired(order) {
        this.showNotification('订单已过期，请重新创建订单', 'warning');
        
        // 显示创建新订单按钮
        const createBtn = document.getElementById('create-new-order-btn');
        const cancelBtn = document.getElementById('cancel-order-btn');
        if (createBtn) createBtn.style.display = 'inline-flex';
        if (cancelBtn) cancelBtn.style.display = 'none';
        
        // 更新订单状态
        this.currentOrder = order;
        this.showOrderSection();
    }

    // 取消订单
    async cancelOrder() {
        if (!this.currentOrder) return;
        
        try {
            this.showLoading(true);
            
            // 这里应该调用取消订单的API
            // 暂时直接重置状态
            this.resetOrder();
            
            this.showNotification('订单已取消', 'info');
        } catch (error) {
            console.error('取消订单失败:', error);
            this.showNotification('取消订单失败', 'error');
        } finally {
            this.showLoading(false);
        }
    }

    // 创建新订单
    createNewOrder() {
        this.resetOrder();
        this.showNotification('请重新选择支付方式和金额', 'info');
    }

    // 重置订单状态
    resetOrder() {
        this.currentOrder = null;
        this.uploadedFile = null;
        
        // 隐藏相关区域
        document.getElementById('order-section').style.display = 'none';
        document.getElementById('proof-section').style.display = 'none';
        
        // 重置文件上传
        this.removeFile();
        
        // 重置支付方式选择
        document.querySelectorAll('.payment-method-card').forEach(card => {
            card.classList.remove('selected');
        });
        this.selectedQRCode = null;
    }

    // 显示历史记录模态框
    async showHistoryModal() {
        try {
            this.showLoading(true);
            
            const response = await fetch(`${this.baseURL}/orders`, {
                headers: window.authManager?.getAuthHeaders()
            });
            
            const data = await response.json();
            
            if (data.success && data.data) {
                this.renderHistory(data.data.orders);
                document.getElementById('history-modal').classList.add('active');
            } else {
                throw new Error('获取充值记录失败');
            }
        } catch (error) {
            console.error('获取充值记录失败:', error);
            this.showNotification('获取充值记录失败', 'error');
        } finally {
            this.showLoading(false);
        }
    }

    // 渲染历史记录
    renderHistory(orders) {
        const historyList = document.getElementById('history-list');
        if (!historyList) return;
        
        historyList.innerHTML = '';
        
        if (orders.length === 0) {
            historyList.innerHTML = '<p style="text-align: center; color: #6c757d;">暂无充值记录</p>';
            return;
        }
        
        orders.forEach(order => {
            const item = document.createElement('div');
            item.className = 'history-item';
            
            item.innerHTML = `
                <div class="history-info">
                    <h4>订单号：${order.orderNumber}</h4>
                    <p>充值金额：¥${order.amount} | 获得虚拟币：${order.coins.toLocaleString()}</p>
                    <p>支付方式：${this.getPaymentMethodName(order.paymentMethod)} | 状态：<span class="status-badge ${order.status}">${this.getStatusText(order.status)}</span></p>
                    <p>创建时间：${this.formatDateTime(order.createdAt)}</p>
                    ${order.confirmTime ? `<p>确认时间：${this.formatDateTime(order.confirmTime)}</p>` : ''}
                </div>
            `;
            
            historyList.appendChild(item);
        });
    }

    // 隐藏历史记录模态框
    hideHistoryModal() {
        document.getElementById('history-modal').classList.remove('active');
    }

    // 切换历史记录标签
    switchHistoryTab(tabBtn) {
        // 移除所有active类
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.classList.remove('active');
        });
        
        // 添加active类
        tabBtn.classList.add('active');
        
        // 根据标签过滤历史记录
        const tab = tabBtn.dataset.tab;
        this.filterHistory(tab);
    }

    // 过滤历史记录
    filterHistory(tab) {
        // 这里应该实现过滤逻辑
        console.log('切换到标签:', tab);
    }

    // 显示通知
    showNotification(message, type = 'info', duration = 3000) {
        const notification = document.getElementById('recharge-notification');
        if (!notification) return;

        notification.textContent = message;
        notification.className = `notification ${type}`;
        notification.style.display = 'block';

        setTimeout(() => {
            notification.style.display = 'none';
        }, duration);
    }

    // 显示/隐藏加载状态
    showLoading(show) {
        const loadingOverlay = document.getElementById('loading-overlay');
        if (loadingOverlay) {
            loadingOverlay.style.display = show ? 'flex' : 'none';
        }
    }

    // 更新时间显示
    updateTimeDisplay() {
        const timeElement = document.getElementById('current-time');
        if (timeElement) {
            timeElement.textContent = new Date().toLocaleString('zh-CN');
        }
    }

    // 获取支付方式名称
    getPaymentMethodName(method) {
        const names = {
            'alipay': '支付宝',
            'wechat': '微信支付',
            'bank': '银行卡'
        };
        return names[method] || method;
    }

    // 获取状态文本
    getStatusText(status) {
        const texts = {
            'pending': '待支付',
            'paid': '已支付',
            'confirmed': '已确认',
            'auto_confirmed': '自动确认',
            'rejected': '已拒绝',
            'cancelled': '已取消',
            'expired': '已过期'
        };
        return texts[status] || status;
    }

    // 格式化日期时间
    formatDateTime(dateString) {
        if (!dateString) return '-';
        const date = new Date(dateString);
        return date.toLocaleString('zh-CN');
    }
}

// 创建全局充值管理器实例
window.rechargeManager = new RechargeManager();

// DOM加载完成后初始化
document.addEventListener('DOMContentLoaded', () => {
    window.rechargeManager?.init();
});