# 🎵 山东麻将音频匹配系统

## 🎯 音频系统概述

### 功能特色
- 🎵 **智能音效匹配** - 每种牌型对应独特音效
- 🎭 **氛围音效** - 营造游戏氛围的背景音乐
- 🎪 **操作音效** - 出牌、碰、杠、胡牌音效
- 🎨 **主题音效** - 山东地方特色音效
- 🔊 **3D音效** - 空间音频体验

### 音频架构设计
```
音频系统架构
├── 音频资源管理器 (AudioResourceManager)
├── 音效匹配器 (SoundMatcher)
├── 背景音乐管理器 (BackgroundMusicManager)
├── 3D音效处理器 (SpatialAudioProcessor)
└── 音频配置管理器 (AudioConfigManager)
```

## 🎮 牌型音效映射

### 基础牌型音效
```typescript
export enum CardSoundType {
  // 万字条音效
  WAN_1 = 'wan_1',      // 一万 - 低沉男声
  WAN_2 = 'wan_2',      // 二万 - 清脆女声
  WAN_3 = 'wan_3',      // 三万 - 悠扬男声
  WAN_4 = 'wan_4',      // 四万 - 活泼女声
  WAN_5 = 'wan_5',      // 五万 - 雄浑男声
  WAN_6 = 'wan_6',      // 六万 - 温柔女声
  WAN_7 = 'wan_7',      // 七万 - 高亢男声
  WAN_8 = 'wan_8',      // 八万 - 甜美女声
  WAN_9 = 'wan_9',      // 九万 - 激昂男声
  
  // 筒字条音效
  TONG_1 = 'tong_1',    // 一筒 - 鼓声
  TONG_2 = 'tong_2',    // 二筒 - 钹声
  TONG_3 = 'tong_3',    // 三筒 - 琵声
  TONG_4 = 'tong_4',    // 四筒 - 笛声
  TONG_5 = 'tong_5',    // 五筒 - 箫声
  TONG_6 = 'tong_6',    // 六筒 - 萧声
  TONG_7 = 'tong_7',    // 七筒 - 唢呐声
  TONG_8 = 'tong_8',    // 八筒 - 二胡声
  TONG_9 = 'tong_9',    // 九筒 - 古筝声
  
  // 风字条音效
  FENG_1 = 'feng_1',    // 东风 - 雄壮号角声
  FENG_2 = 'feng_2',    // 南风 - 温柔笛声
  FENG_3 = 'feng_3',    // 西风 - 悠扬箫声
  FENG_4 = 'feng_4',    // 北风 - 激昂鼓声
  FENG_5 = 'feng_5',    // 中 - 庄严钟声
  FENG_6 = 'feng_6',    // 发 - 欢快唢呐声
  FENG_7 = 'feng_7',    // 白 - 清脆木鱼声
}

// 音效配置接口
export interface SoundConfig {
  id: string;
  type: CardSoundType;
  filePath: string;
  volume: number;        // 音量 0-1
  pitch: number;         // 音调 0.5-2.0
  duration: number;      // 持续时间(秒)
  spatial: boolean;      // 是否3D音效
  category: 'card' | 'action' | 'background' | 'effect';
  description: string;   // 音效描述
}

// 音效配置数据
export const SOUND_CONFIGS: SoundConfig[] = [
  // 万字条音效
  {
    id: 'wan_1',
    type: CardSoundType.WAN_1,
    filePath: '/audio/cards/wan_1.mp3',
    volume: 0.8,
    pitch: 1.0,
    duration: 0.8,
    spatial: true,
    category: 'card',
    description: '一万 - 低沉男声'
  },
  {
    id: 'wan_2',
    type: CardSoundType.WAN_2,
    filePath: '/audio/cards/wan_2.mp3',
    volume: 0.8,
    pitch: 1.1,
    duration: 0.7,
    spatial: true,
    category: 'card',
    description: '二万 - 清脆女声'
  },
  // ... 其他牌型配置
  
  // 操作音效
  {
    id: 'play_card',
    type: 'play_card' as any,
    filePath: '/audio/effects/play_card.mp3',
    volume: 0.9,
    pitch: 1.0,
    duration: 0.3,
    spatial: true,
    category: 'action',
    description: '出牌音效'
  },
  {
    id: 'peng',
    type: 'peng' as any,
    filePath: '/audio/effects/peng.mp3',
    volume: 1.0,
    pitch: 1.0,
    duration: 0.5,
    spatial: true,
    category: 'action',
    description: '碰牌音效'
  },
  {
    id: 'gang',
    type: 'gang' as any,
    filePath: '/audio/effects/gang.mp3',
    volume: 1.0,
    pitch: 1.0,
    duration: 0.6,
    spatial: true,
    category: 'action',
    description: '杠牌音效'
  },
  {
    id: 'hu',
    type: 'hu' as any,
    filePath: '/audio/effects/hu.mp3',
    volume: 1.0,
    pitch: 1.0,
    duration: 2.0,
    spatial: true,
    category: 'action',
    description: '胡牌音效'
  }
];
```

## 🎵 音频资源管理器

### 音频管理器实现
```typescript
export class AudioResourceManager {
  private audioContext: AudioContext;
  private soundBuffers: Map<string, AudioBuffer> = new Map();
  private activeSources: Map<string, AudioBufferSourceNode> = new Map();
  private gainNodes: Map<string, GainNode> = new Map();
  private pannerNodes: Map<string, PannerNode> = new Map();
  
  constructor() {
    this.audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    this.initializeAudioSystem();
  }
  
  // 初始化音频系统
  private async initializeAudioSystem(): Promise<void> {
    try {
      // 预加载所有音效
      await this.preloadSounds();
      
      // 设置音频上下文状态
      if (this.audioContext.state === 'suspended') {
        await this.audioContext.resume();
      }
      
      console.log('🎵 音频系统初始化完成');
    } catch (error) {
      console.error('❌ 音频系统初始化失败:', error);
    }
  }
  
  // 预加载音效
  private async preloadSounds(): Promise<void> {
    const loadPromises = SOUND_CONFIGS.map(config => this.loadSound(config));
    await Promise.all(loadPromises);
  }
  
  // 加载单个音效
  private async loadSound(config: SoundConfig): Promise<void> {
    try {
      const response = await fetch(config.filePath);
      const arrayBuffer = await response.arrayBuffer();
      const audioBuffer = await this.audioContext.decodeAudioData(arrayBuffer);
      
      this.soundBuffers.set(config.id, audioBuffer);
      console.log(`🎵 音效加载成功: ${config.description}`);
    } catch (error) {
      console.error(`❌ 音效加载失败 ${config.id}:`, error);
    }
  }
  
  // 播放音效
  public playSound(soundId: string, options?: {
    volume?: number;
    pitch?: number;
    position?: { x: number; y: number; z: number };
  }): void {
    const soundConfig = SOUND_CONFIGS.find(config => config.id === soundId);
    if (!soundConfig) {
      console.error(`❌ 未找到音效: ${soundId}`);
      return;
    }
    
    const audioBuffer = this.soundBuffers.get(soundId);
    if (!audioBuffer) {
      console.error(`❌ 音效未加载: ${soundId}`);
      return;
    }
    
    // 创建音频源
    const source = this.audioContext.createBufferSource();
    source.buffer = audioBuffer;
    
    // 创建增益节点（音量控制）
    const gainNode = this.audioContext.createGain();
    gainNode.gain.value = options?.volume ?? soundConfig.volume;
    
    // 创建3D音效节点
    const pannerNode = this.audioContext.createPanner();
    pannerNode.panningModel = 'HRTF';
    pannerNode.distanceModel = 'inverse';
    pannerNode.refDistance = 1;
    pannerNode.maxDistance = 10000;
    pannerNode.rolloffFactor = 1;
    
    // 设置3D位置
    if (options?.position) {
      pannerNode.setPosition(options.position.x, options.position.y, options.position.z);
    }
    
    // 连接音频节点
    source.connect(gainNode);
    gainNode.connect(pannerNode);
    pannerNode.connect(this.audioContext.destination);
    
    // 设置音调
    if (options?.pitch) {
      source.playbackRate.value = options.pitch;
    }
    
    // 播放音效
    source.start();
    
    // 清理资源
    source.onended = () => {
      source.disconnect();
      gainNode.disconnect();
      pannerNode.disconnect();
    };
    
    // 保存活动节点引用
    this.activeSources.set(soundId, source);
    this.gainNodes.set(soundId, gainNode);
    this.pannerNodes.set(soundId, pannerNode);
  }
  
  // 停止音效
  public stopSound(soundId: string): void {
    const source = this.activeSources.get(soundId);
    if (source) {
      source.stop();
      this.activeSources.delete(soundId);
      this.gainNodes.delete(soundId);
      this.pannerNodes.delete(soundId);
    }
  }
  
  // 设置全局音量
  public setGlobalVolume(volume: number): void {
    this.gainNodes.forEach(gainNode => {
      gainNode.gain.value = volume;
    });
  }
  
  // 获取音频上下文状态
  public getAudioContextState(): string {
    return this.audioContext.state;
  }
}
```

## 🎭 智能音效匹配器

### 音效匹配算法
```typescript
export class SoundMatcher {
  private audioManager: AudioResourceManager;
  private soundCache: Map<string, SoundConfig> = new Map();
  
  constructor(audioManager: AudioResourceManager) {
    this.audioManager = audioManager;
    this.initializeSoundCache();
  }
  
  // 初始化音效缓存
  private initializeSoundCache(): void {
    SOUND_CONFIGS.forEach(config => {
      this.soundCache.set(config.id, config);
    });
  }
  
  // 根据牌型匹配音效
  public matchCardSound(card: Card): SoundConfig | null {
    const soundId = this.generateSoundId(card);
    return this.soundCache.get(soundId) || null;
  }
  
  // 生成音效ID
  private generateSoundId(card: Card): string {
    const { suit, rank } = card;
    
    switch (suit) {
      case 'wan':
        return `wan_${rank}`;
      case 'tong':
        return `tong_${rank}`;
      case 'feng':
        return `feng_${rank}`;
      default:
        return 'default_card';
    }
  }
  
  // 播放牌型音效
  public playCardSound(card: Card, position?: { x: number; y: number; z: number }): void {
    const soundConfig = this.matchCardSound(card);
    if (soundConfig) {
      this.audioManager.playSound(soundConfig.id, { position });
    }
  }
  
  // 播放操作音效
  public playActionSound(action: 'play' | 'peng' | 'gang' | 'hu' | 'chi', position?: { x: number; y: number; z: number }): void {
    const soundId = `${action}_sound`;
    this.audioManager.playSound(soundId, { position });
  }
  
  // 播放氛围音效
  public playAmbientSound(ambientType: 'waiting' | 'playing' | 'winning' | 'losing'): void {
    const soundId = `ambient_${ambientType}`;
    this.audioManager.playSound(soundId);
  }
  
  // 智能音效推荐
  public recommendSound(gameState: GameState, playerAction: PlayerAction): SoundConfig | null {
    // 根据游戏状态和玩家动作推荐音效
    const soundType = this.analyzeGameState(gameState, playerAction);
    return this.soundCache.get(soundType) || null;
  }
  
  // 分析游戏状态
  private analyzeGameState(gameState: GameState, action: PlayerAction): string {
    // 分析游戏状态，返回推荐的音效类型
    if (action.type === 'win') {
      return 'hu'; // 胡牌音效
    }
    
    if (action.type === 'peng' || action.type === 'gang') {
      return action.type; // 碰杠音效
    }
    
    if (gameState.roundNumber > 5) {
      return 'intense_play'; // 紧张出牌音效
    }
    
    return 'play_card'; // 普通出牌音效
  }
}
```

## 🎨 背景音乐管理器

### 背景音乐系统
```typescript
export class BackgroundMusicManager {
  private audioManager: AudioResourceManager;
  private currentMusic: string | null = null;
  private musicVolume: number = 0.3;
  private isPlaying: boolean = false;
  
  constructor(audioManager: AudioResourceManager) {
    this.audioManager = audioManager;
  }
  
  // 背景音乐配置
  private readonly MUSIC_CONFIGS = {
    waiting: {
      id: 'bg_waiting',
      filePath: '/audio/music/waiting.mp3',
      volume: 0.3,
      loop: true,
      description: '等待背景音乐'
    },
    playing: {
      id: 'bg_playing',
      filePath: '/audio/music/playing.mp3',
      volume: 0.4,
      loop: true,
      description: '游戏背景音乐'
    },
    winning: {
      id: 'bg_winning',
      filePath: '/audio/music/winning.mp3',
      volume: 0.5,
      loop: false,
      description: '胜利背景音乐'
    },
    losing: {
      id: 'bg_losing',
      filePath: '/audio/music/losing.mp3',
      volume: 0.3,
      loop: false,
      description: '失败背景音乐'
    },
    shandong_theme: {
      id: 'bg_shandong',
      filePath: '/audio/music/shandong_theme.mp3',
      volume: 0.4,
      loop: true,
      description: '山东主题音乐'
    }
  };
  
  // 播放背景音乐
  public playBackgroundMusic(musicType: keyof typeof this.MUSIC_CONFIGS): void {
    this.stopCurrentMusic();
    
    const config = this.MUSIC_CONFIGS[musicType];
    this.currentMusic = config.id;
    this.isPlaying = true;
    
    // 播放音乐
    this.audioManager.playSound(config.id, { volume: config.volume });
  }
  
  // 停止当前音乐
  public stopCurrentMusic(): void {
    if (this.currentMusic) {
      this.audioManager.stopSound(this.currentMusic);
      this.currentMusic = null;
      this.isPlaying = false;
    }
  }
  
  // 设置音乐音量
  public setMusicVolume(volume: number): void {
    this.musicVolume = Math.max(0, Math.min(1, volume));
    
    if (this.isPlaying && this.currentMusic) {
      this.audioManager.setGlobalVolume(this.musicVolume);
    }
  }
  
  // 获取音乐状态
  public getMusicState(): {
    current: string | null;
    isPlaying: boolean;
    volume: number;
  } {
    return {
      current: this.currentMusic,
      isPlaying: this.isPlaying,
      volume: this.musicVolume
    };
  }
}
```

## 🎪 3D音效处理器

### 空间音频处理
```typescript
export class SpatialAudioProcessor {
  private audioManager: AudioManager;
  private listenerPosition: { x: number; y: number; z: number } = { x: 0, y: 0, z: 0 };
  
  constructor(audioManager: AudioManager) {
    this.audioManager = audioManager;
    this.setupAudioContext();
  }
  
  // 设置音频上下文
  private setupAudioContext(): void {
    const audioContext = this.audioManager.getAudioContext();
    
    // 设置监听者位置
    audioContext.listener.setPosition(this.listenerPosition.x, this.listenerPosition.y, this.listenerPosition.z);
    audioContext.listener.setOrientation(0, 0, -1, 0, 1, 0);
  }
  
  // 更新监听者位置
  public updateListenerPosition(position: { x: number; y: number; z: number }): void {
    this.listenerPosition = position;
    const audioContext = this.audioManager.getAudioContext();
    audioContext.listener.setPosition(position.x, position.y, position.z);
  }
  
  // 播放3D音效
  public play3DSound(soundId: string, position: { x: number; y: number; z: number }, options?: {
    volume?: number;
    pitch?: number;
    maxDistance?: number;
  }): void {
    const maxDistance = options?.maxDistance || 10000;
    
    // 计算距离衰减
    const distance = this.calculateDistance(position);
    const volume = this.calculateVolume(distance, maxDistance, options?.volume || 1.0);
    
    if (volume > 0.01) { // 只有在可听范围内播放
      this.audioManager.playSound(soundId, {
        volume,
        pitch: options?.pitch,
        position
      });
    }
  }
  
  // 计算距离
  private calculateDistance(position: { x: number; y: number; z: number }): number {
    const dx = position.x - this.listenerPosition.x;
    const dy = position.y - this.listenerPosition.y;
    const dz = position.z - this.listenerPosition.z;
    
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }
  
  // 计算音量衰减
  private calculateVolume(distance: number, maxDistance: number, baseVolume: number): number {
    if (distance >= maxDistance) {
      return 0;
    }
    
    // 使用反平方衰减模型
    const attenuation = 1 - (distance / maxDistance);
    return baseVolume * attenuation;
  }
}
```

## 🎵 音频配置管理器

### 音频配置系统
```typescript
export class AudioConfigManager {
  private config: AudioConfig;
  private listeners: Array<(config: AudioConfig) => void> = [];
  
  constructor() {
    this.config = this.getDefaultConfig();
  }
  
  // 默认音频配置
  private getDefaultConfig(): AudioConfig {
    return {
      masterVolume: 0.8,
      musicVolume: 0.3,
      soundVolume: 0.9,
      spatialAudio: true,
      ambientSounds: true,
      autoPlay: false,
      quality: 'high',
      platform: 'mobile',
      device: 'default'
    };
  }
  
  // 更新配置
  public updateConfig(updates: Partial<AudioConfig>): void {
    this.config = { ...this.config, ...updates };
    this.notifyListeners();
  }
  
  // 获取配置
  public getConfig(): AudioConfig {
    return { ...this.config };
  }
  
  // 添加配置监听器
  public addListener(listener: (config: AudioConfig) => void): void {
    this.listeners.push(listener);
  }
  
  // 移除配置监听器
  public removeListener(listener: (config: AudioConfig) => void): void {
    const index = this.listeners.indexOf(listener);
    if (index > -1) {
      this.listeners.splice(index, 1);
    }
  }
  
  // 通知监听器
  private notifyListeners(): void {
    this.listeners.forEach(listener => listener(this.config));
  }
  
  // 保存配置到本地存储
  public saveToStorage(): void {
    try {
      localStorage.setItem('majiang_audio_config', JSON.stringify(this.config));
    } catch (error) {
      console.error('❌ 保存音频配置失败:', error);
    }
  }
  
  // 从本地存储加载配置
  public loadFromStorage(): void {
    try {
      const stored = localStorage.getItem('majiang_audio_config');
      if (stored) {
        this.config = { ...this.config, ...JSON.parse(stored) };
        this.notifyListeners();
      }
    } catch (error) {
      console.error('❌ 加载音频配置失败:', error);
    }
  }
}

// 音频配置接口
export interface AudioConfig {
  masterVolume: number;
  musicVolume: number;
  soundVolume: number;
  spatialAudio: boolean;
  ambientSounds: boolean;
  autoPlay: boolean;
  quality: 'low' | 'medium' | 'high';
  platform: 'mobile' | 'desktop' | 'web';
  device: string;
}
```

## 🎮 集成音频系统

### 游戏音频控制器
```typescript
export class GameAudioController {
  private audioManager: AudioResourceManager;
  private soundMatcher: SoundMatcher;
  private musicManager: BackgroundMusicManager;
  private spatialProcessor: SpatialAudioProcessor;
  private configManager: AudioConfigManager;
  
  constructor() {
    this.audioManager = new AudioResourceManager();
    this.soundMatcher = new SoundMatcher(this.audioManager);
    this.musicManager = new BackgroundMusicManager(this.audioManager);
    this.spatialProcessor = new SpatialAudioProcessor(this.audioManager);
    this.configManager = new AudioConfigManager();
    
    this.initializeAudioSystem();
  }
  
  // 初始化音频系统
  private async initializeAudioSystem(): Promise<void> {
    try {
      // 等待音频管理器初始化
      await this.audioManager.initializeAudioSystem();
      
      // 加载配置
      this.configManager.loadFromStorage();
      
      // 设置音频参数
      this.applyAudioConfig();
      
      console.log('🎵 游戏音频系统初始化完成');
    } catch (error) {
      console.error('❌ 游戏音频系统初始化失败:', error);
    }
  }
  
  // 应用音频配置
  private applyAudioConfig(): void {
    const config = this.configManager.getConfig();
    
    // 设置音量
    this.audioManager.setGlobalVolume(config.masterVolume);
    this.musicManager.setMusicVolume(config.musicVolume);
    
    // 设置3D音效
    if (!config.spatialAudio) {
      this.spatialProcessor = null;
    }
  }
  
  // 播放出牌音效
  public playCardSound(card: Card, playerPosition?: { x: number; y: number; z: number }): void {
    const config = this.configManager.getConfig();
    
    if (config.spatialAudio && playerPosition) {
      this.spatialProcessor.play3DSound(
        this.soundMatcher.matchCardSound(card)?.id || 'default_card',
        playerPosition,
        { volume: config.soundVolume }
      );
    } else {
      this.soundMatcher.playCardSound(card);
    }
  }
  
  // 播放操作音效
  public playActionSound(action: 'play' | 'peng' | 'gang' | 'hu' | 'chi', playerPosition?: { x: number; y: number; z: number }): void {
    const config = this.configManager.getConfig();
    
    if (config.spatialAudio && playerPosition) {
      this.spatialProcessor.play3DSound(
        `${action}_sound`,
        playerPosition,
        { volume: config.soundVolume }
      );
    } else {
      this.soundMatcher.playActionSound(action);
    }
  }
  
  // 播放背景音乐
  public playBackgroundMusic(musicType: 'waiting' | 'playing' | 'winning' | 'losing' | 'shandong_theme'): void {
    const config = this.configManager.getConfig();
    
    if (config.ambientSounds) {
      this.musicManager.playBackgroundMusic(musicType);
    }
  }
  
  // 更新监听者位置（用于3D音效）
  public updateListenerPosition(position: { x: number; y: number; z: number }): void {
    if (this.spatialProcessor) {
      this.spatialProcessor.updateListenerPosition(position);
    }
  }
  
  // 设置音量
  public setVolume(type: 'master' | 'music' | 'sound', volume: number): void {
    const config = this.configManager.getConfig();
    
    switch (type) {
      case 'master':
        config.masterVolume = volume;
        this.audioManager.setGlobalVolume(volume);
        break;
      case 'music':
        config.musicVolume = volume;
        this.musicManager.setMusicVolume(volume);
        break;
      case 'sound':
        config.soundVolume = volume;
        break;
    }
    
    this.configManager.updateConfig(config);
  }
  
  // 获取音频状态
  public getAudioState(): {
    initialized: boolean;
    playing: boolean;
    volume: number;
    spatialEnabled: boolean;
  } {
    return {
      initialized: this.audioManager.getAudioContextState() === 'running',
      playing: this.musicManager.getMusicState().isPlaying,
      volume: this.configManager.getConfig().masterVolume,
      spatialEnabled: this.spatialProcessor !== null
    };
  }
  
  // 保存配置
  public saveConfig(): void {
    this.configManager.saveToStorage();
  }
  
  // 重新加载配置
  public reloadConfig(): void {
    this.configManager.loadFromStorage();
    this.applyAudioConfig();
  }
}
```

这个音频匹配系统为山东麻将游戏提供了完整的音效体验，每种牌型都有独特的音效，支持3D空间音频，营造沉浸式游戏氛围！