// 山东麻将 - 虚拟币充值模块

class RechargeManager {
    constructor() {
        this.baseURL = '/api/payment'; // API基础URL
        this.currentOrder = null;
        this.selectedQRCode = null;
        this.selectedAmount = 1000;
        this.uploadedFile = null;
    }

    // ============ UI辅助方法 ============
    
    // 显示加载状态
    showLoading(show) {
        const overlay = document.getElementById('loading-overlay');
        if (overlay) {
            overlay.style.display = show ? 'flex' : 'none';
        }
    }
    
    // 显示通知
    showNotification(message, type = 'info') {
        // 创建通知元素
        const existing = document.getElementById('recharge-notification');
        if (existing) existing.remove();
        
        const notification = document.createElement('div');
        notification.id = 'recharge-notification';
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            left: 50%;
            transform: translateX(-50%);
            padding: 12px 24px;
            border-radius: 8px;
            color: white;
            font-size: 14px;
            z-index: 10000;
            animation: slideIn 0.3s ease;
            background: ${type === 'success' ? '#27ae60' : type === 'error' ? '#e74c3c' : type === 'warning' ? '#f39c12' : '#3498db'};
            box-shadow: 0 4px 12px rgba(0,0,0,0.3);
        `;
        notification.textContent = message;
        document.body.appendChild(notification);
        
        setTimeout(() => {
            notification.remove();
        }, 3000);
    }
    
    // 更新时间显示
    updateTimeDisplay() {
        // 可选：添加时间相关的UI更新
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
            
            // 检查URL参数（从VIP页面跳转过来）
            this.checkUrlParams();
            
            // 更新时间显示
            this.updateTimeDisplay();
            setInterval(() => this.updateTimeDisplay(), 1000);
            
        } catch (error) {
            console.error('充值页面初始化失败:', error);
            this.showNotification('页面初始化失败，请刷新重试', 'error');
        }
    }

    // 检查URL参数（支持从VIP页面跳转）
    checkUrlParams() {
        const urlParams = new URLSearchParams(window.location.search);
        const type = urlParams.get('type');
        const price = urlParams.get('price');
        
        if (type && price) {
            // 设置充值金额
            this.selectedAmount = parseFloat(price);
            
            // 更新金额显示
            const customInput = document.getElementById('custom-amount');
            if (customInput) {
                customInput.value = price;
            }
            
            // 移除预设按钮的active类
            document.querySelectorAll('.preset-btn').forEach(btn => {
                btn.classList.remove('active');
            });
            
            // 更新虚拟币显示
            this.updateCoinsDisplay();
            
            // 显示提示
            const productName = urlParams.get('planName') || urlParams.get('packageName') || 'VIP套餐';
            this.showNotification(`即将为 "${decodeURIComponent(productName)}" 充值 ¥${price}`, 'info');
            
            // 清理URL参数
            setTimeout(() => {
                window.history.replaceState({}, document.title, window.location.pathname);
            }, 2000);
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

            // 使用本地收款码图片
            const qrCodes = [
                {
                    id: 'alipay',
                    name: '支付宝',
                    type: 'alipay',
                    qrCodeUrl: '/alipay.jpg',
                    description: '支付宝扫码支付',
                    accountNumber: '请扫描上方二维码',
                    accountHolder: '山东麻将官方',
                    minAmount: 10,
                    maxAmount: 50000
                },
                {
                    id: 'wechat',
                    name: '微信支付',
                    type: 'wechat',
                    qrCodeUrl: '/wechatpay.jpg',
                    description: '微信扫码支付',
                    accountNumber: '请扫描上方二维码',
                    accountHolder: '山东麻将官方',
                    minAmount: 10,
                    maxAmount: 50000
                }
            ];

            this.renderQRCodes(qrCodes);
            this.showLoading(false);

        } catch (error) {
            console.error('加载收款码失败:', error);
            this.showNotification('加载收款码失败', 'error');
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
                'alipay': '<img src="/alipay.jpg" style="width: 40px; height: 40px;" alt="支付宝">',
                'wechat': '<img src="/wechatpay.jpg" style="width: 40px; height: 40px;" alt="微信">'
            };

            card.innerHTML = `
                <span class="payment-icon">${icons[qrCode.type] || '💰'}</span>
                <div class="payment-name">${qrCode.name}</div>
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
        if (!this.selectedAmount || this.selectedAmount < 10) {
            this.showNotification('请选择正确的充值金额（最低10元）', 'warning');
            return;
        }

        try {
            this.showLoading(true);

            // 调用后端 API 创建订单
            const response = await fetch('/api/payment/create-order', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...this.getAuthHeaders()
                },
                body: JSON.stringify({
                    packageId: this.selectedQRCode === 'vip' ? 'vip_month' : 'coins_' + this.selectedAmount,
                    paymentMethod: this.selectedQRCode || 'alipay'
                })
            });

            const result = await response.json();

            if (result.success) {
                // 创建本地订单对象
                const orderNumber = result.data.orderId;
                const coins = Math.floor(this.selectedAmount * 100);
                
                const order = {
                    id: orderNumber,
                    orderNumber: orderNumber,
                    userId: this.getUserId(),
                    paymentMethod: this.selectedQRCode || 'alipay',
                    amount: this.selectedAmount,
                    coins: coins,
                    bonus: coins >= 10000 ? Math.floor(coins * 0.1) : (coins >= 5000 ? Math.floor(coins * 0.05) : 0),
                    status: 'pending',
                    createdAt: new Date().toISOString(),
                    expiresAt: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
                    proofUrl: null,
                    proofData: null,
                    confirmTime: null
                };

                // 保存订单到本地存储
                this.saveOrder(order);
                this.currentOrder = order;

                // 更新显示
                this.showOrderSection();
                this.showProofSection();

                // 显示成功通知
                this.showNotification('订单创建成功！请使用' + this.getPaymentMethodName(this.selectedQRCode) + '完成支付', 'success');

                // 更新用户金币显示（乐观更新）
                this.updateUserCoinsOptimistic(coins);

            } else {
                this.showNotification(result.message || '创建订单失败', 'error');
            }

        } catch (error) {
            console.error('创建订单失败:', error);
            this.showNotification('创建订单失败，请重试', 'error');
        } finally {
            this.showLoading(false);
        }
    }

    // 获取认证头
    getAuthHeaders() {
        const token = localStorage.getItem('authToken');
        return token ? { 'Authorization': 'Bearer ' + token } : {};
    }

    // 获取用户ID
    getUserId() {
        const saved = localStorage.getItem('userInfo');
        if (saved) {
            const userInfo = JSON.parse(saved);
            return userInfo.id || userInfo.user_id || 'guest_' + Date.now();
        }
        return 'guest_' + Date.now();
    }

    // 乐观更新用户金币
    updateUserCoinsOptimistic(coinsToAdd) {
        const saved = localStorage.getItem('userInfo');
        if (saved) {
            const userInfo = JSON.parse(saved);
            userInfo.coins = (userInfo.coins || 0) + coinsToAdd;
            localStorage.setItem('userInfo', JSON.stringify(userInfo));
            
            // 更新显示
            const coinsDisplay = document.getElementById('user-coins-display');
            if (coinsDisplay) {
                coinsDisplay.textContent = `💰 ${userInfo.coins.toLocaleString()}`;
            }
        }
    }

    // 保存订单到本地存储
    saveOrder(order) {
        const orders = this.getOrders();
        orders.unshift(order);
        localStorage.setItem('rechargeOrders', JSON.stringify(orders));
    }

    // 从本地存储获取订单
    getOrders() {
        try {
            const orders = localStorage.getItem('rechargeOrders');
            return orders ? JSON.parse(orders) : [];
        } catch (e) {
            console.error('获取订单失败:', e);
            return [];
        }
    }

    // 更新订单
    updateOrder(orderId, updates) {
        const orders = this.getOrders();
        const index = orders.findIndex(o => o.id === orderId);
        if (index !== -1) {
            orders[index] = { ...orders[index], ...updates };
            localStorage.setItem('rechargeOrders', JSON.stringify(orders));
            
            // 如果是当前订单，更新内存中的对象
            if (this.currentOrder && this.currentOrder.id === orderId) {
                this.currentOrder = orders[index];
            }
        }
    }

    // 删除订单
    deleteOrder(orderId) {
        const orders = this.getOrders().filter(o => o.id !== orderId);
        localStorage.setItem('rechargeOrders', JSON.stringify(orders));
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
        if (!this.currentOrder) {
            this.showNotification('请先创建订单', 'warning');
            return;
        }

        if (!this.uploadedFile) {
            this.showNotification('请先上传支付凭证', 'warning');
            return;
        }

        try {
            this.showLoading(true);

            // 读取文件为Base64
            const proofUrl = await this.fileToBase64(this.uploadedFile);

            // 更新本地订单状态
            this.currentOrder.status = 'paid';
            this.currentOrder.proofUrl = proofUrl;
            this.currentOrder.proofData = {
                fileName: this.uploadedFile.name,
                fileSize: this.uploadedFile.size,
                fileType: this.uploadedFile.type,
                uploadTime: new Date().toISOString()
            };

            // 调用后端模拟支付
            const payResponse = await fetch('/api/payment/simulate-pay', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...this.getAuthHeaders()
                },
                body: JSON.stringify({
                    orderId: this.currentOrder.orderNumber
                })
            });

            const payResult = await payResponse.json();

            if (payResult.success) {
                // 更新订单状态为已确认
                this.currentOrder.status = 'confirmed';
                this.currentOrder.confirmTime = new Date().toISOString();

                // 保存到本地存储
                this.updateOrder(this.currentOrder.id, {
                    status: 'confirmed',
                    proofUrl: proofUrl,
                    proofData: this.currentOrder.proofData,
                    confirmTime: this.currentOrder.confirmTime
                });

                this.showNotification('🎉 充值成功！虚拟币已到账', 'success');

                // 更新用户金币
                this.updateUserBalance();

            } else {
                // 保存到本地存储（待审核状态）
                this.updateOrder(this.currentOrder.id, {
                    status: 'paid',
                    proofUrl: proofUrl,
                    proofData: this.currentOrder.proofData
                });

                this.showNotification('支付凭证上传成功！订单已提交审核', 'success');
            }

            // 隐藏提交按钮
            const submitBtn = document.getElementById('submit-proof-btn');
            if (submitBtn) {
                submitBtn.style.display = 'none';
            }

            // 更新订单显示
            this.showOrderSection();

            // 显示创建新订单按钮
            const createBtn = document.getElementById('create-new-order-btn');
            const cancelBtn = document.getElementById('cancel-order-btn');
            if (createBtn) createBtn.style.display = 'inline-flex';
            if (cancelBtn) cancelBtn.style.display = 'none';

        } catch (error) {
            console.error('提交支付凭证失败:', error);
            this.showNotification('处理失败，请重试', 'error');
        } finally {
            this.showLoading(false);
        }
    }

    // 更新用户余额
    async updateUserBalance() {
        try {
            const response = await fetch('/api/user/profile', {
                headers: this.getAuthHeaders()
            });
            if (response.ok) {
                const data = await response.json();
                if (data.success && data.data) {
                    this.updateUserDisplay(data.data);
                }
            }
        } catch (error) {
            console.error('更新用户余额失败:', error);
        }
    }

    // 文件转Base64
    fileToBase64(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = reject;
            reader.readAsDataURL(file);
        });
    }

    // 模拟订单审核流程（演示用）
    simulateOrderReview() {
        // 3秒后自动确认订单（实际应用中由管理员审核）
        setTimeout(() => {
            if (this.currentOrder && this.currentOrder.status === 'paid') {
                this.currentOrder.status = 'confirmed';
                this.currentOrder.confirmTime = new Date().toISOString();
                
                // 更新本地存储
                this.updateOrder(this.currentOrder.id, {
                    status: 'confirmed',
                    confirmTime: this.currentOrder.confirmTime
                });
                
                // 更新显示
                this.showOrderSection();
                
                // 显示成功通知
                this.showNotification('🎉 充值成功！虚拟币已到账', 'success');
                
                // 显示创建新订单按钮
                const createBtn = document.getElementById('create-new-order-btn');
                const cancelBtn = document.getElementById('cancel-order-btn');
                if (createBtn) createBtn.style.display = 'inline-flex';
                if (cancelBtn) cancelBtn.style.display = 'none';
            }
        }, 5000); // 5秒后自动确认（模拟）
    }

    // 文件转Base64
    fileToBase64(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = reject;
            reader.readAsDataURL(file);
        });
    }

    // 模拟订单审核流程（演示用）
    simulateOrderReview() {
        // 3秒后自动确认订单（实际应用中由管理员审核）
        setTimeout(() => {
            if (this.currentOrder && this.currentOrder.status === 'paid') {
                this.currentOrder.status = 'confirmed';
                this.currentOrder.confirmTime = new Date().toISOString();
                
                // 更新本地存储
                this.updateOrder(this.currentOrder.id, {
                    status: 'confirmed',
                    confirmTime: this.currentOrder.confirmTime
                });
                
                // 更新显示
                this.showOrderSection();
                
                // 显示成功通知
                this.showNotification('🎉 充值成功！虚拟币已到账', 'success');
                
                // 显示创建新订单按钮
                const createBtn = document.getElementById('create-new-order-btn');
                const cancelBtn = document.getElementById('cancel-order-btn');
                if (createBtn) createBtn.style.display = 'inline-flex';
                if (cancelBtn) cancelBtn.style.display = 'none';
            }
        }, 5000); // 5秒后自动确认（模拟）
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

    // ============ 订单本地存储功能 ============

    // 获取用户ID
    getUserId() {
        const saved = localStorage.getItem('userInfo');
        if (saved) {
            const userInfo = JSON.parse(saved);
            return userInfo.id || userInfo.user_id || 'guest_' + Date.now();
        }
        return 'guest_' + Date.now();
    }

    // 乐观更新用户金币
    updateUserCoinsOptimistic(coinsToAdd) {
        const saved = localStorage.getItem('userInfo');
        if (saved) {
            const userInfo = JSON.parse(saved);
            userInfo.coins = (userInfo.coins || 0) + coinsToAdd;
            localStorage.setItem('userInfo', JSON.stringify(userInfo));
            
            // 更新显示
            const coinsDisplay = document.getElementById('user-coins-display');
            if (coinsDisplay) {
                coinsDisplay.textContent = `💰 ${userInfo.coins.toLocaleString()}`;
            }
        }
    }

    // 保存订单到本地存储
    saveOrder(order) {
        const orders = this.getOrders();
        orders.unshift(order);
        localStorage.setItem('rechargeOrders', JSON.stringify(orders));
    }

    // 从本地存储获取订单
    getOrders() {
        try {
            const orders = localStorage.getItem('rechargeOrders');
            return orders ? JSON.parse(orders) : [];
        } catch (e) {
            console.error('获取订单失败:', e);
            return [];
        }
    }

    // 更新订单
    updateOrder(orderId, updates) {
        const orders = this.getOrders();
        const index = orders.findIndex(o => o.id === orderId);
        if (index !== -1) {
            orders[index] = { ...orders[index], ...updates };
            localStorage.setItem('rechargeOrders', JSON.stringify(orders));
            
            // 如果是当前订单，更新内存中的对象
            if (this.currentOrder && this.currentOrder.id === orderId) {
                this.currentOrder = orders[index];
            }
        }
    }

    // 删除订单
    deleteOrder(orderId) {
        const orders = this.getOrders().filter(o => o.id !== orderId);
        localStorage.setItem('rechargeOrders', JSON.stringify(orders));
    }

    // ============ 订单历史功能 ============

    // 显示历史记录模态框
    async showHistoryModal() {
        try {
            this.showLoading(true);
            
            // 从本地存储获取订单
            const orders = this.getOrders();
            
            // 渲染历史记录
            this.renderHistory(orders);
            document.getElementById('history-modal').classList.add('active');
            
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
        
        if (!orders || orders.length === 0) {
            historyList.innerHTML = `
                <div style="text-align: center; padding: 3rem; color: #bdc3c7;">
                    <i class="fas fa-receipt" style="font-size: 3rem; margin-bottom: 1rem;"></i>
                    <p>暂无充值记录</p>
                    <a href="/recharge.html" style="color: #ffd700; margin-top: 1rem; display: inline-block;">去充值</a>
                </div>
            `;
            return;
        }
        
        // 按时间倒序排列
        const sortedOrders = [...orders].sort((a, b) => 
            new Date(b.createdAt) - new Date(a.createdAt)
        );
        
        sortedOrders.forEach(order => {
            const item = document.createElement('div');
            item.className = 'history-item';
            
            const statusClass = order.status === 'confirmed' ? 'confirmed' : 
                               order.status === 'paid' ? 'paid' : 
                               order.status === 'rejected' ? 'rejected' : 'pending';
            
            const totalCoins = order.coins + (order.bonus || 0);
            
            item.innerHTML = `
                <div class="history-info">
                    <h4 style="color: #ffd700; margin-bottom: 0.5rem;">订单号：${order.orderNumber}</h4>
                    <p style="margin: 0.25rem 0;">💰 充值金额：¥${order.amount}</p>
                    <p style="margin: 0.25rem 0;">🪙 获得虚拟币：${order.coins.toLocaleString()}${order.bonus > 0 ? ` (+${order.bonus.toLocaleString()} bonus)` : ''}</p>
                    <p style="margin: 0.25rem 0;">💳 支付方式：${this.getPaymentMethodName(order.paymentMethod)}</p>
                    <p style="margin: 0.25rem 0;">
                        📊 状态：
                        <span class="status-badge ${statusClass}">
                            ${this.getStatusText(order.status)}
                        </span>
                    </p>
                    <p style="margin: 0.25rem 0; font-size: 0.85rem; color: #888;">
                        🕐 创建时间：${this.formatDateTime(order.createdAt)}
                    </p>
                    ${order.confirmTime ? `
                        <p style="margin: 0.25rem 0; font-size: 0.85rem; color: #27ae60;">
                            ✅ 确认时间：${this.formatDateTime(order.confirmTime)}
                        </p>
                    ` : ''}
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
        const orders = this.getOrders();
        let filteredOrders = orders;
        
        if (tab !== 'all') {
            filteredOrders = orders.filter(order => order.status === tab);
        }
        
        this.renderHistory(filteredOrders);
    }

    // ============ 订单操作功能 ============

    // 取消订单
    async cancelOrder() {
        if (!this.currentOrder) return;
        
        try {
            this.showLoading(true);
            
            // 更新订单状态为已取消
            this.updateOrder(this.currentOrder.id, { status: 'cancelled' });
            
            // 重置状态
            this.resetOrder();
            
            this.showNotification('订单已取消', 'info');
        } catch (error) {
            console.error('取消订单失败:', error);
            this.showNotification('取消订单失败', 'error');
        } finally {
            this.showLoading(false);
        }
    }

    // 重置订单状态
    resetOrder() {
        this.currentOrder = null;
        this.uploadedFile = null;
        
        // 隐藏相关区域
        const orderSection = document.getElementById('order-section');
        const proofSection = document.getElementById('proof-section');
        if (orderSection) orderSection.style.display = 'none';
        if (proofSection) proofSection.style.display = 'none';
        
        // 重置文件上传
        this.removeFile();
        
        // 重置支付方式选择
        document.querySelectorAll('.payment-method-card').forEach(card => {
            card.classList.remove('selected');
        });
        this.selectedQRCode = null;
        
        // 隐藏提交按钮
        const submitBtn = document.getElementById('submit-proof-btn');
        const createBtn = document.getElementById('create-new-order-btn');
        const cancelBtn = document.getElementById('cancel-order-btn');
        if (submitBtn) submitBtn.style.display = 'none';
        if (createBtn) createBtn.style.display = 'none';
        if (cancelBtn) cancelBtn.style.display = 'inline-block';
    }

    // 创建新订单
    createNewOrder() {
        this.resetOrder();
        this.showNotification('请重新选择支付方式和金额', 'info');
    }
}

    // 创建全局充值管理器实例
    window.rechargeManager = new RechargeManager();
    
    // 初始化事件监听和页面
    document.addEventListener('DOMContentLoaded', () => {
        if (window.rechargeManager) {
            window.rechargeManager.setupEventListeners();
            window.rechargeManager.init();
        }
    });