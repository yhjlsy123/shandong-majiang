import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { 
  User, 
  PasswordValidation, 
  JwtPayload, 
  AuthError, 
  AuthResponse,
  RegisterRequest,
  LoginRequest 
} from '../types/auth';

export class AuthService {
  private readonly jwtSecret: string;
  private readonly jwtExpiresIn: string;
  private readonly saltRounds: number;

  constructor() {
    this.jwtSecret = process.env.JWT_SECRET || 'shandong-majiang-secret-key-2026';
    this.jwtExpiresIn = process.env.JWT_EXPIRES_IN || '24h';
    this.saltRounds = 12;
  }

  /**
   * 密码加密
   */
  async hashPassword(password: string): Promise<string> {
    try {
      const salt = await bcrypt.genSalt(this.saltRounds);
      return bcrypt.hash(password, salt);
    } catch (error) {
      throw new Error(`密码加密失败: ${error.message}`);
    }
  }

  /**
   * 密码验证
   */
  async verifyPassword(password: string, hashedPassword: string): Promise<boolean> {
    try {
      return bcrypt.compare(password, hashedPassword);
    } catch (error) {
      throw new Error(`密码验证失败: ${error.message}`);
    }
  }

  /**
   * 密码强度验证
   */
  validatePasswordStrength(password: string): PasswordValidation {
    const errors: string[] = [];
    let strength: 'weak' | 'medium' | 'strong' = 'weak';

    // 长度检查
    if (password.length < 8) {
      errors.push('密码长度至少需要8位');
    } else if (password.length >= 8 && password.length < 12) {
      strength = 'medium';
    } else if (password.length >= 12) {
      strength = 'strong';
    }

    // 包含数字
    if (!/\d/.test(password)) {
      errors.push('密码必须包含至少一个数字');
    }

    // 包含字母
    if (!/[a-zA-Z]/.test(password)) {
      errors.push('密码必须包含至少一个字母');
    }

    // 包含特殊字符
    if (!/[!@#$%^&*(),.?":{}|<>]/.test(password)) {
      errors.push('密码建议包含特殊字符以增强安全性');
    }

    // 不能包含常见弱密码
    const commonPasswords = [
      '123456', 'password', '12345678', 'qwerty', 'abc123',
      '111111', '123123', 'admin', 'letmein', 'welcome'
    ];
    if (commonPasswords.some(common => password.toLowerCase().includes(common))) {
      errors.push('密码不能包含常见弱密码模式');
    }

    // 重新计算强度
    if (errors.length === 0) {
      const hasNumber = /\d/.test(password);
      const hasLetter = /[a-zA-Z]/.test(password);
      const hasSpecial = /[!@#$%^&*(),.?":{}|<>]/.test(password);
      const isLong = password.length >= 12;

      if (hasNumber && hasLetter && hasSpecial && isLong) {
        strength = 'strong';
      } else if (hasNumber && hasLetter && password.length >= 8) {
        strength = 'medium';
      }
    }

    return {
      isValid: errors.filter(err => !err.includes('建议')).length === 0,
      strength,
      errors
    };
  }

  /**
   * 邮箱格式验证
   */
  validateEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  /**
   * 用户名验证
   */
  validateUsername(username: string): { isValid: boolean; error?: string } {
    if (username.length < 3) {
      return { isValid: false, error: '用户名至少需要3个字符' };
    }
    if (username.length > 20) {
      return { isValid: false, error: '用户名不能超过20个字符' };
    }
    if (!/^[a-zA-Z0-9_\u4e00-\u9fa5]+$/.test(username)) {
      return { isValid: false, error: '用户名只能包含字母、数字、下划线和中文' };
    }
    return { isValid: true };
  }

  /**
   * 生成JWT Token
   */
  generateToken(user: User): string {
    const payload: JwtPayload = {
      userId: user.id,
      username: user.username,
      email: user.email
    };

    return jwt.sign(payload, this.jwtSecret, { 
      expiresIn: this.jwtExpiresIn,
      issuer: 'shandong-majiang',
      audience: 'majiang-players'
    });
  }

  /**
   * 验证JWT Token
   */
  verifyToken(token: string): JwtPayload | null {
    try {
      const decoded = jwt.verify(token, this.jwtSecret, {
        issuer: 'shandong-majiang',
        audience: 'majiang-players'
      }) as JwtPayload;
      return decoded;
    } catch (error) {
      if (error.name === 'TokenExpiredError') {
        throw new Error(AuthError.TOKEN_EXPIRED);
      } else if (error.name === 'JsonWebTokenError') {
        throw new Error(AuthError.INVALID_TOKEN);
      } else {
        throw new Error(`Token验证失败: ${error.message}`);
      }
    }
  }

  /**
   * 刷新Token
   */
  refreshToken(oldToken: string): string | null {
    try {
      const decoded = jwt.decode(oldToken) as JwtPayload;
      if (!decoded || !decoded.userId) {
        return null;
      }

      const newPayload: JwtPayload = {
        userId: decoded.userId,
        username: decoded.username,
        email: decoded.email
      };

      return jwt.sign(newPayload, this.jwtSecret, { 
        expiresIn: this.jwtExpiresIn,
        issuer: 'shandong-majiang',
        audience: 'majiang-players'
      });
    } catch (error) {
      return null;
    }
  }

  /**
   * 生成安全的随机字符串
   */
  generateSecureRandomString(length: number = 32): string {
    return crypto.randomBytes(length).toString('hex');
  }

  /**
   * 生成密码重置令牌
   */
  generatePasswordResetToken(): { token: string; tokenHash: string; expiresAt: Date } {
    const token = this.generateSecureRandomString(32);
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + 1); // 1小时后过期

    return { token, tokenHash, expiresAt };
  }

  /**
   * 验证密码重置令牌
   */
  verifyPasswordResetToken(token: string, storedHash: string): boolean {
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    return tokenHash === storedHash;
  }

  /**
   * 创建会话令牌哈希
   */
  createSessionTokenHash(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  /**
   * 用户注册验证
   */
  validateRegistration(data: RegisterRequest): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];

    // 邮箱验证
    if (!data.email) {
      errors.push('邮箱不能为空');
    } else if (!this.validateEmail(data.email)) {
      errors.push('邮箱格式不正确');
    }

    // 用户名验证
    if (!data.username) {
      errors.push('用户名不能为空');
    } else {
      const usernameValidation = this.validateUsername(data.username);
      if (!usernameValidation.isValid) {
        errors.push(usernameValidation.error!);
      }
    }

    // 密码验证
    if (!data.password) {
      errors.push('密码不能为空');
    } else {
      const passwordValidation = this.validatePasswordStrength(data.password);
      if (!passwordValidation.isValid) {
        errors.push(...passwordValidation.errors);
      }
    }

    // 确认密码验证
    if (data.confirmPassword && data.password !== data.confirmPassword) {
      errors.push('两次输入的密码不一致');
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * 用户登录验证
   */
  validateLogin(data: LoginRequest): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!data.email) {
      errors.push('邮箱不能为空');
    } else if (!this.validateEmail(data.email)) {
      errors.push('邮箱格式不正确');
    }

    if (!data.password) {
      errors.push('密码不能为空');
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * 从Token中提取用户信息
   */
  extractUserInfo(token: string): { userId: string; username: string; email: string } | null {
    try {
      const decoded = jwt.decode(token) as JwtPayload;
      if (!decoded || !decoded.userId) {
        return null;
      }
      return {
        userId: decoded.userId,
        username: decoded.username,
        email: decoded.email
      };
    } catch (error) {
      return null;
    }
  }

  /**
   * 生成设备指纹
   */
  generateDeviceFingerprint(userAgent: string, ip: string): string {
    const data = `${userAgent}-${ip}-${Date.now()}`;
    return crypto.createHash('sha256').update(data).digest('hex').substring(0, 32);
  }

  /**
   * 检查是否为可疑登录
   */
  isSuspiciousLogin(
    currentIp: string,
    userAgent: string,
    lastKnownIp?: string,
    lastKnownAgent?: string
  ): boolean {
    // IP地址变化
    if (lastKnownIp && currentIp !== lastKnownIp) {
      return true;
    }

    // User-Agent变化很大
    if (lastKnownAgent && userAgent !== lastKnownAgent) {
      const similarity = this.calculateStringSimilarity(userAgent, lastKnownAgent);
      if (similarity < 0.5) {
        return true;
      }
    }

    return false;
  }

  /**
   * 计算字符串相似度
   */
  private calculateStringSimilarity(str1: string, str2: string): number {
    const longer = str1.length > str2.length ? str1 : str2;
    const shorter = str1.length > str2.length ? str2 : str1;

    if (longer.length === 0) {
      return 1.0;
    }

    const distance = this.levenshteinDistance(longer, shorter);
    return (longer.length - distance) / longer.length;
  }

  /**
   * 计算编辑距离
   */
  private levenshteinDistance(str1: string, str2: string): number {
    const matrix = [];

    for (let i = 0; i <= str2.length; i++) {
      matrix[i] = [i];
    }

    for (let j = 0; j <= str1.length; j++) {
      matrix[0][j] = j;
    }

    for (let i = 1; i <= str2.length; i++) {
      for (let j = 1; j <= str1.length; j++) {
        if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
          matrix[i][j] = matrix[i - 1][j - 1];
        } else {
          matrix[i][j] = Math.min(
            matrix[i - 1][j - 1] + 1,
            matrix[i][j - 1] + 1,
            matrix[i - 1][j] + 1
          );
        }
      }
    }

    return matrix[str2.length][str1.length];
  }
}