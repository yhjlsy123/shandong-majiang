// 山东麻将 - 认证模块

class AuthManager {
    constructor() {
        this.baseURL = '/api/auth';
        this.token = localStorage.getItem('authToken') || null;
        this.user = null;
        this.setupEventListeners();
    }

    // 设置事件监听器
    setupEventListeners() {
        // 表单切换
        document.getElementById('switch-to-register')?.addEventListener('click', (e) => {
            e.preventDefault();
            this.showRegisterForm();
        });

        document.getElementById('switch-to-login')?.addEventListener('click', (e) => {
            e.preventDefault();
            this.showLoginForm();
        });

        // 登录表单
        const loginForm = document.getElementById('loginFormElement');
        if (loginForm) {
            loginForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.handleLogin();
            });
        }

        // 注册表单
        const registerForm = document.getElementById('registerFormElement');
        if (registerForm) {
            registerForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.handleRegister();
            });
        }

        // 登出按钮
        const logoutBtn = document.getElementById('logout-btn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', () => {
                this.handleLogout();
            });
        }

        // 实时验证
        this.setupRealTimeValidation();
    }

    // 设置实时验证
    setupRealTimeValidation() {
        // 用户名验证
        const usernameInput = document.getElementById('register-username');
        if (usernameInput) {
            let debounceTimer;
            usernameInput.addEventListener('input', (e) => {
                clearTimeout(debounceTimer);
                debounceTimer = setTimeout(() => {
                    this.validateUsername(e.target.value);
                }, 500);
            });
        }

        // 手机号验证
        const phoneInput = document.getElementById('register-phone');
        if (phoneInput) {
            let debounceTimer;
            phoneInput.addEventListener('input', (e) => {
                clearTimeout(debounceTimer);
                debounceTimer = setTimeout(() => {
                    this.validatePhone(e.target.value);
                }, 500);
            });
        }

        // 邮箱验证
        const emailInput = document.getElementById('register-email');
        if (emailInput) {
            let debounceTimer;
            emailInput.addEventListener('input', (e) => {
                clearTimeout(debounceTimer);
                debounceTimer = setTimeout(() => {
                    this.validateEmail(e.target.value);
                }, 500);
            });
        }

        // 密码强度检测
        const passwordInput = document.getElementById('register-password');
        if (passwordInput) {
            passwordInput.addEventListener('input', (e) => {
                this.checkPasswordStrength(e.target.value);
            });
        }

        // 确认密码验证
        const confirmPasswordInput = document.getElementById('register-confirm-password');
        if (confirmPasswordInput) {
            confirmPasswordInput.addEventListener('input', (e) => {
                this.validatePasswordConfirmation();
            });
        }
    }

    // 验证手机号
    validatePhone(phone) {
        const errorElement = document.getElementById('register-phone-error');
        const successElement = document.getElementById('register-phone-success');
        const inputElement = document.getElementById('register-phone');

        // 如果为空，跳过验证（手机号是选填的，如果填了就要验证格式）
        if (!phone) {
            this.hideFieldError(errorElement, inputElement);
            this.hideFieldSuccess(successElement, inputElement);
            return true;
        }

        // 验证手机号格式
        const phoneRegex = /^1[3-9]\d{9}$/;
        if (!phoneRegex.test(phone)) {
            this.showFieldError(errorElement, '请输入有效的手机号（11位，以1开头）', inputElement);
            this.hideFieldSuccess(successElement, inputElement);
            return false;
        }

        this.hideFieldError(errorElement, inputElement);
        this.showFieldSuccess(successElement, '手机号格式正确', inputElement);
        return true;
    }

    // 显示登录表单
    showLoginForm() {
        document.getElementById('login-form').style.display = 'block';
        document.getElementById('register-form').style.display = 'none';
        this.clearAllErrors();
    }

    // 显示注册表单
    showRegisterForm() {
        document.getElementById('login-form').style.display = 'none';
        document.getElementById('register-form').style.display = 'block';
        this.clearAllErrors();
    }

    // 验证用户名
    async validateUsername(username) {
        const errorElement = document.getElementById('register-username-error');
        const successElement = document.getElementById('register-username-success');
        const inputElement = document.getElementById('register-username');

        if (username.length < 3) {
            this.showFieldError(errorElement, '用户名至少需要3个字符', inputElement);
            this.hideFieldSuccess(successElement, inputElement);
            return false;
        }

        if (username.length > 20) {
            this.showFieldError(errorElement, '用户名不能超过20个字符', inputElement);
            this.hideFieldSuccess(successElement, inputElement);
            return false;
        }

        if (!/^[a-zA-Z0-9_\u4e00-\u9fa5]+$/.test(username)) {
            this.showFieldError(errorElement, '用户名只能包含字母、数字、下划线和中文', inputElement);
            this.hideFieldSuccess(successElement, inputElement);
            return false;
        }

        try {
            const response = await fetch(`${this.baseURL}/check-username?username=${encodeURIComponent(username)}`);
            const data = await response.json();
            
            if (data.success && !data.data.available) {
                this.showFieldError(errorElement, '该用户名已被使用', inputElement);
                this.hideFieldSuccess(successElement, inputElement);
                return false;
            } else {
                this.hideFieldError(errorElement, inputElement);
                this.showFieldSuccess(successElement, '用户名可用', inputElement);
                return true;
            }
        } catch (error) {
            this.showFieldError(errorElement, '验证用户名时出错', inputElement);
            this.hideFieldSuccess(successElement, inputElement);
            return false;
        }
    }

    // 验证邮箱
    async validateEmail(email) {
        const errorElement = document.getElementById('register-email-error');
        const successElement = document.getElementById('register-email-success');
        const inputElement = document.getElementById('register-email');

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
            this.showFieldError(errorElement, '邮箱格式不正确', inputElement);
            this.hideFieldSuccess(successElement, inputElement);
            return false;
        }

        try {
            const response = await fetch(`${this.baseURL}/check-email?email=${encodeURIComponent(email)}`);
            const data = await response.json();
            
            if (data.success && !data.data.available) {
                this.showFieldError(errorElement, '该邮箱已被注册', inputElement);
                this.hideFieldSuccess(successElement, inputElement);
                return false;
            } else {
                this.hideFieldError(errorElement, inputElement);
                this.showFieldSuccess(successElement, '邮箱可用', inputElement);
                return true;
            }
        } catch (error) {
            this.showFieldError(errorElement, '验证邮箱时出错', inputElement);
            this.hideFieldSuccess(successElement, inputElement);
            return false;
        }
    }

    // 检查密码强度
    checkPasswordStrength(password) {
        const errorElement = document.getElementById('register-password-error');
        const strengthFill = document.getElementById('strength-fill');
        const strengthText = document.getElementById('strength-text');
        const inputElement = document.getElementById('register-password');

        let strength = 0;
        let errors = [];

        // 长度检查
        if (password.length >= 8) {
            strength += 1;
        } else {
            errors.push('密码至少需要8位');
        }

        // 包含数字
        if (/\d/.test(password)) {
            strength += 1;
        } else {
            errors.push('需要包含数字');
        }

        // 包含字母
        if (/[a-zA-Z]/.test(password)) {
            strength += 1;
        } else {
            errors.push('需要包含字母');
        }

        // 包含特殊字符
        if (/[!@#$%^&*(),.?":{}|<>]/.test(password)) {
            strength += 1;
        }

        // 更新强度显示
        strengthFill.className = 'strength-fill';
        if (strength <= 1) {
            strengthFill.classList.add('weak');
            strengthText.textContent = '密码强度：弱';
            strengthText.style.color = '#e74c3c';
        } else if (strength === 2) {
            strengthFill.classList.add('medium');
            strengthText.textContent = '密码强度：中';
            strengthText.style.color = '#f39c12';
        } else {
            strengthFill.classList.add('strong');
            strengthText.textContent = '密码强度：强';
            strengthText.style.color = '#27ae60';
        }

        // 显示错误
        if (password.length > 0 && errors.length > 0) {
            this.showFieldError(errorElement, errors.join('，'), inputElement);
        } else if (password.length > 0) {
            this.hideFieldError(errorElement, inputElement);
        }

        return strength >= 2;
    }

    // 验证密码确认
    validatePasswordConfirmation() {
        const password = document.getElementById('register-password').value;
        const confirmPassword = document.getElementById('register-confirm-password').value;
        const errorElement = document.getElementById('register-confirm-password-error');
        const inputElement = document.getElementById('register-confirm-password');

        if (confirmPassword.length === 0) {
            this.hideFieldError(errorElement, inputElement);
            return true;
        }

        if (password !== confirmPassword) {
            this.showFieldError(errorElement, '两次输入的密码不一致', inputElement);
            return false;
        } else {
            this.hideFieldError(errorElement, inputElement);
            return true;
        }
    }

    // 显示字段错误
    showFieldError(errorElement, message, inputElement) {
        errorElement.textContent = message;
        errorElement.style.display = 'block';
        inputElement.classList.add('error');
        inputElement.classList.remove('success');
    }

    // 隐藏字段错误
    hideFieldError(errorElement, inputElement) {
        errorElement.textContent = '';
        errorElement.style.display = 'none';
        inputElement.classList.remove('error');
    }

    // 显示字段成功
    showFieldSuccess(successElement, message, inputElement) {
        successElement.textContent = message;
        successElement.style.display = 'block';
        inputElement.classList.add('success');
        inputElement.classList.remove('error');
    }

    // 隐藏字段成功
    hideFieldSuccess(successElement, inputElement) {
        successElement.textContent = '';
        successElement.style.display = 'none';
        inputElement.classList.remove('success');
    }

    // 清除所有错误信息
    clearAllErrors() {
        // 清除错误信息
        document.querySelectorAll('.form-error').forEach(element => {
            element.textContent = '';
            element.style.display = 'none';
        });

        // 清除成功信息
        document.querySelectorAll('.form-success').forEach(element => {
            element.textContent = '';
            element.style.display = 'none';
        });

        // 清除输入框状态
        document.querySelectorAll('.form-input').forEach(element => {
            element.classList.remove('error', 'success');
        });

        // 重置密码强度
        const strengthFill = document.getElementById('strength-fill');
        const strengthText = document.getElementById('strength-text');
        if (strengthFill) {
            strengthFill.className = 'strength-fill';
            strengthFill.style.width = '0%';
        }
        if (strengthText) {
            strengthText.textContent = '密码强度';
            strengthText.style.color = '#666';
        }
    }

    // 处理登录 - 支持手机号或邮箱
    async handleLogin() {
        const account = document.getElementById('login-account').value.trim();
        const password = document.getElementById('login-password').value;
        const btn = document.getElementById('login-btn');
        const btnText = btn.querySelector('.btn-text');
        const btnLoading = btn.querySelector('.btn-loading');

        // 基本验证
        if (!account || !password) {
            window.gameApp?.showNotification('请填写完整的登录信息', 'error');
            return;
        }

        // 验证手机号或邮箱格式
        const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(account);
        const isPhone = /^1[3-9]\d{9}$/.test(account);
        if (!isEmail && !isPhone) {
            window.gameApp?.showNotification('请输入有效的手机号或邮箱', 'error');
            return;
        }

        // 显示加载状态
        btn.disabled = true;
        btnText.style.display = 'none';
        btnLoading.style.display = 'inline';

        try {
            const response = await fetch(`${this.baseURL}/login`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                credentials: 'include',
                mode: 'cors',
                body: JSON.stringify({ account, password })
            });

            const data = await response.json();

            if (data.success) {
                // 保存token和用户信息
                this.token = data.data.token || data.token;
                this.user = data.data.user || data.user;
                
                // 确保用户信息中包含token
                if (this.user && !this.user.token) {
                    this.user.token = this.token;
                }
                
                localStorage.setItem('authToken', this.token);
                localStorage.setItem('userInfo', JSON.stringify(this.user));

                // 显示成功消息
                window.gameApp?.showNotification(data.message || '登录成功！');

                // 检查是否有redirect需要跳转
                const redirectAfterLogin = sessionStorage.getItem('redirectAfterLogin');
                if (redirectAfterLogin) {
                    sessionStorage.removeItem('redirectAfterLogin');
                    // 延迟跳转
                    setTimeout(() => {
                        window.location.href = redirectAfterLogin;
                    }, 300);
                    return;
                }

                // 显示游戏界面
                window.gameApp?.showGameInterface(this.user);
            } else {
                window.gameApp?.showNotification(data.message || '登录失败', 'error');
            }
        } catch (error) {
            console.error('登录错误:', error);
            window.gameApp?.showNotification('网络错误，请稍后重试', 'error');
        } finally {
            // 恢复按钮状态
            btn.disabled = false;
            btnText.style.display = 'inline';
            btnLoading.style.display = 'none';
        }
    }

    // 处理注册 - 支持账号和昵称
    async handleRegister() {
        const account = document.getElementById('register-account').value.trim();
        const nickname = document.getElementById('register-nickname').value.trim();
        const password = document.getElementById('register-password').value;
        const confirmPassword = document.getElementById('register-confirm-password').value;
        const btn = document.getElementById('register-btn');
        const btnText = btn.querySelector('.btn-text');
        const btnLoading = btn.querySelector('.btn-loading');

        // 验证 - 账号必填
        if (!account || account.length < 3) {
            window.gameApp?.showNotification('账号至少需要3个字符', 'error');
            return;
        }

        // 验证 - 昵称必填
        if (!nickname || nickname.length < 3) {
            window.gameApp?.showNotification('昵称至少需要3个字符', 'error');
            return;
        }

        // 验证密码
        if (password.length < 8) {
            window.gameApp?.showNotification('密码至少需要8位', 'error');
            return;
        }

        if (password !== confirmPassword) {
            window.gameApp?.showNotification('两次输入的密码不一致', 'error');
            return;
        }

        // 显示加载状态
        btn.disabled = true;
        btnText.style.display = 'none';
        btnLoading.style.display = 'inline';

        try {
            const response = await fetch(`${this.baseURL}/register`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                credentials: 'include',
                mode: 'cors',
                body: JSON.stringify({ 
                    account, 
                    password, 
                    nickname 
                })
            });

            const data = await response.json();

            if (data.success) {
                // 保存token和用户信息
                this.token = data.data.token || data.token;
                this.user = data.data.user || data.user;
                
                // 确保用户信息中包含token
                if (this.user && !this.user.token) {
                    this.user.token = this.token;
                }
                
                localStorage.setItem('authToken', this.token);
                localStorage.setItem('userInfo', JSON.stringify(this.user));

                // 显示成功消息
                window.gameApp?.showNotification(data.message || '注册成功！欢迎来到山东麻将！');

                // 检查是否有redirect需要跳转
                const redirectAfterLogin = sessionStorage.getItem('redirectAfterLogin');
                if (redirectAfterLogin) {
                    sessionStorage.removeItem('redirectAfterLogin');
                    // 延迟跳转
                    setTimeout(() => {
                        window.location.href = redirectAfterLogin;
                    }, 300);
                    return;
                }

                // 显示游戏界面
                window.gameApp?.showGameInterface(this.user);
            } else {
                window.gameApp?.showNotification(data.message || '注册失败', 'error');
            }
        } catch (error) {
            console.error('注册错误:', error);
            window.gameApp?.showNotification('网络错误，请稍后重试', 'error');
        } finally {
            // 恢复按钮状态
            btn.disabled = false;
            btnText.style.display = 'inline';
            btnLoading.style.display = 'none';
        }
    }

    // 处理登出
    async handleLogout() {
        try {
            if (this.token) {
                await fetch(`${this.baseURL}/logout`, {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${this.token}`,
                        'Content-Type': 'application/json',
                    },
                    credentials: 'include',
                    mode: 'cors'
                });
            }
        } catch (error) {
            console.error('登出请求错误:', error);
        }

        // 清除本地数据
        this.token = null;
        this.user = null;
        localStorage.removeItem('authToken');
        localStorage.removeItem('userInfo');

        // 显示登录界面
        window.gameApp?.showAuthInterface();
        
        window.gameApp?.showNotification('已安全退出登录');
    }

    // 检查登录状态
    checkAuthStatus() {
        const savedToken = localStorage.getItem('authToken');
        const savedUser = localStorage.getItem('userInfo');

        if (savedToken && savedUser) {
            try {
                this.token = savedToken;
                this.user = JSON.parse(savedUser);
                return true;
            } catch (error) {
                console.error('解析用户信息失败:', error);
                this.clearAuthData();
            }
        }
        return false;
    }

    // 清除认证数据
    clearAuthData() {
        this.token = null;
        this.user = null;
        localStorage.removeItem('authToken');
        localStorage.removeItem('userInfo');
    }

    // 获取认证头
    getAuthHeaders() {
        return this.token ? { 'Authorization': `Bearer ${this.token}` } : {};
    }

    // 获取当前用户
    getCurrentUser() {
        return this.user;
    }

    // 获取Token
    getToken() {
        return this.token;
    }

    // 检查是否已登录
    isLoggedIn() {
        return !!this.token && !!this.user;
    }
}

// 创建全局认证管理器实例
window.authManager = new AuthManager();