// 用户认证相关类型定义

export interface User {
  id: string;
  username: string;
  email: string;
  passwordHash: string;
  avatar?: string;
  score: number;
  level: number;
  gamesPlayed: number;
  winRate: number;
  coins: number;
  achievements: string[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  lastLoginAt?: Date;
}

export interface UserProfile {
  id: string;
  username: string;
  email: string;
  avatar?: string;
  score: number;
  level: number;
  gamesPlayed: number;
  winRate: number;
  coins: number;
  achievements: string[];
}

export interface RegisterRequest {
  username: string;
  email: string;
  password: string;
  confirmPassword?: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface AuthResponse {
  success: boolean;
  user?: UserProfile;
  token?: string;
  message?: string;
  error?: string;
}

export interface JwtPayload {
  userId: string;
  username: string;
  email: string;
  iat?: number;
  exp?: number;
}

export interface AuthMiddlewareRequest extends Request {
  user?: UserProfile;
}

export interface PasswordValidation {
  isValid: boolean;
  strength: 'weak' | 'medium' | 'strong';
  errors: string[];
}

export interface UserSession {
  userId: string;
  username: string;
  loginTime: Date;
  lastActivity: Date;
  isActive: boolean;
}

// API响应类型
export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
  timestamp: string;
}

// 用户统计信息
export interface UserStats {
  totalUsers: number;
  activeUsers: number;
  newUsersToday: number;
  topPlayers: UserProfile[];
}

// 密码重置相关
export interface PasswordResetRequest {
  email: string;
}

export interface PasswordResetConfirm {
  token: string;
  newPassword: string;
  confirmPassword: string;
}

export interface PasswordResetResponse {
  success: boolean;
  message?: string;
  resetToken?: string;
  error?: string;
}

// 用户更新请求
export interface UpdateUserRequest {
  username?: string;
  avatar?: string;
  currentPassword?: string;
  newPassword?: string;
}

// 游戏历史记录
export interface GameHistory {
  id: string;
  userId: string;
  gameId: string;
  result: 'win' | 'lose' | 'draw';
  score: number;
  coinsChange: number;
  duration: number;
  playedAt: Date;
  opponents: string[];
}

// 用户偏好设置
export interface UserPreferences {
  userId: string;
  soundEnabled: boolean;
  musicVolume: number;
  effectsVolume: number;
  language: 'zh-CN' | 'en-US';
  theme: 'light' | 'dark' | 'auto';
  notifications: {
    gameInvites: boolean;
    friendRequests: boolean;
    promotions: boolean;
  };
}

// 错误类型
export enum AuthError {
  INVALID_CREDENTIALS = 'INVALID_CREDENTIALS',
  USER_NOT_FOUND = 'USER_NOT_FOUND',
  EMAIL_ALREADY_EXISTS = 'EMAIL_ALREADY_EXISTS',
  USERNAME_ALREADY_EXISTS = 'USERNAME_ALREADY_EXISTS',
  WEAK_PASSWORD = 'WEAK_PASSWORD',
  INVALID_TOKEN = 'INVALID_TOKEN',
  TOKEN_EXPIRED = 'TOKEN_EXPIRED',
  SESSION_EXPIRED = 'SESSION_EXPIRED',
  ACCOUNT_LOCKED = 'ACCOUNT_LOCKED',
  ACCOUNT_INACTIVE = 'ACCOUNT_INACTIVE'
}

// 成功类型
export enum AuthSuccess {
  REGISTER_SUCCESS = 'REGISTER_SUCCESS',
  LOGIN_SUCCESS = 'LOGIN_SUCCESS',
  LOGOUT_SUCCESS = 'LOGOUT_SUCCESS',
  PASSWORD_RESET_SUCCESS = 'PASSWORD_RESET_SUCCESS',
  PROFILE_UPDATED = 'PROFILE_UPDATED'
}