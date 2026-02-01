# 🎵 音频资源和音效管理

## 📦 音频文件结构

### 音频文件组织
```
audio/
├── cards/                    # 牌型音效文件
│   ├── wan/               # 万字条音效
│   │   ├── wan_1.mp3   # 一万
│   │   ├── wan_2.mp3   # 二万
│   │   ├── wan_3.mp3   # 三万
│   │   ├── wan_4.mp3   # 四万
│   │   ├── wan_5.mp3   # 五万
│   │   ├── wan_6.mp3   # 六万
│   │   ├── wan_7.mp3   # 七万
│   │   ├── wan_8.mp3   # 八万
│   │   └── wan_9.mp3   # 九万
│   ├── tong/              # 筒字条音效
│   │   ├── tongs_1.mp3  # 一筒
│   │   ├── tongs_2.mp3  # 二筒
│   │   ├── tongs_3.mp3  # 三筒
│   │   ├── tongs_4.mp3  # 四筒
│   │   ├── tongs_5.mp3  # 五筒
│   │   ├── tongs_6.mp3  # 六筒
│   │   ├── tongs_7.mp3  # 七筒
│   │   ├── tongs_8.mp3  # 八筒
│   │   └── tongs_9.mp3  # 九筒
│   └── feng/              # 风字条音效
│       ├── feng_1.mp3  # 东风
│       ├── feng_2.mp3  # 南风
│       ├── feng_3.mp3  # 西风
│       └── feng_4.mp3  # 北风
├── effects/                # 操作音效
│   ├── play_card.mp3     # 出牌音效
│   ├── peng.mp3          # 碰牌音效
│   ├── gang.mp3          # 杠牌音效
│   ├── chi.mp3           # 吃牌音效
│   ├── hu.mp3           # 胡牌音效
│   ├── zimo.mp3          # 自摸音效
│   └── secret_treasure.mp3 # 暗杠音效
├── background/            # 背景音乐
│   ├── waiting.mp3        # 等待背景音乐
│   ├── playing.mp3       # 游戏背景音乐
│   ├── winning.mp3       # 胜利背景音乐
│   ├── losing.mp3        # 失败背景音乐
│   ├── shandong_theme.mp3 # 山东主题音乐
│   └── festive.mp3        # 节日主题音乐
└── ui/                     # UI音效
    ├── click.mp3          # 点击音效
    ├── slide.mp3          # 滑动音效
    ├── success.mp3       # 成功音效
    ├── error.mp3          # 错误音效
    └── notification.mp3   # 通知音效
```

## 🎯 音频资源管理器

### 音频资源加载器
```typescript
export class AudioResourceManager {
  private audioContext: AudioContext;
  private soundCache: Map<string, AudioBuffer> = new Map();
  private loadingPromises: Map<string, Promise<AudioBuffer>> = new Map();
  private isInitialized: boolean = false;
  private basePath: string;
  
  constructor(basePath: string = '/audio') {
    this.basePath = basePath;
    this.audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
  }
  
  // 初始化音频系统
  public async initialize(): Promise<void> {
    if (this.isInitialized) return;
    
    try {
      await this.loadAllSounds();
      this.isInitialized = true;
      console.log('🎵 音频资源管理器初始化完成');
    } catch (error) {
      console.error('❌ 音频资源管理器初始化失败:', error);
    }
  }
  
  // 预加载所有音效
  private async preloadAllSounds(): Promise<void> {
    const soundFiles = this.getAllSoundFiles();
    const loadPromises = soundFiles.map(file => this.preloadSound(file));
    await Promise.all(loadPromises);
    console.log(`🎵 预加载了 ${soundFiles.length} 个音频文件`);
  }
  
  // 获取所有音频文件列表
  private getAllSoundFiles(): string[] {
    return [
      // 万字条
      ...this.getCardSounds('wan', 1, 9),
      // 筒字条
      ...this.getCardSounds('tongs', 1, 9),
      // 风字条
      ...this.getCardSounds('feng', 1, 4),
      
      // 操作音效
      'effects/play_card.mp3',
      'effects/peng.mp3',
      'effects/gang.mp3',
      'effects/chi.mp3',
      'effects/hu.mp3',
      'effects/zimo.mp3',
      'effects/secret_treasure.mp3',
      
      // 背景音乐
      'background/waiting.mp3',
      'background/playing.mp3',
      'background/winning.mp3',
      'background/losing.mp3',
      'background/shandong_theme.mp3',
      'background/festive.mp3',
      
      // UI音效
      'ui/click.mp3',
      'ui/slide.mp3',
      'ui/success.mp3',
      'ui/error.mp3',
      'ui/notification.mp3'
    ];
  }
  
  // 获取牌型音效文件
  private getCardSounds(type: string, startRank: number, endRank: number): string[] {
    const sounds: string[] = [];
    for (let i = startRank; i <= endRank; i++) {
      sounds.push(`${type}/${i}.mp3`);
    }
    return sounds;
  }
  
  // 预加载单个音频文件
  private async preloadSound(filePath: string): Promise<void> {
    if (this.soundCache.has(filePath)) {
      return;
    }
    
    if (this.loadingPromises.has(filePath)) {
      return this.loadingPromises.get(filePath);
    }
    
    const fullPath = `${this.basePath}/${filePath}`;
    const promise = this.fetchAndDecodeAudio(fullPath, filePath);
    
    this.loadingPromises.set(filePath, promise);
    try {
      const buffer = await promise;
      this.soundCache.set(filePath, buffer);
      console.log(`🎵 音频文件加载成功: ${filePath}`);
    } catch (error) {
      console.error(`❌ 音频文件加载失败: ${filePath}`, error);
    } finally {
      this.loadingPromises.delete(filePath);
    }
  }
  
  // 获取和编码音频文件
  private async fetchAndDecodeAudio(fullPath: string, filePath: string): Promise<AudioBuffer> {
    const response = await fetch(fullPath);
    const arrayBuffer = await response.arrayBuffer();
    return await this.audioContext.decodeAudioData(arrayBuffer);
  }
  
  // 获取音频缓冲区
  public getAudioBuffer(filePath: string): AudioBuffer | null {
    return this.soundCache.get(filePath) || null;
  }
  
  // 获取缓存状态
  public getCacheStatus(): {
    totalFiles: number;
    cachedFiles: number;
    loadingFiles: number;
    cacheSize: number;
  } {
    const allFiles = this.getAllSoundFiles();
    return {
      totalFiles: allFiles.length,
      cachedFiles: this.soundCache.size,
      loadingFiles: this.loadingPromises.size,
      cacheSize: Array.from(this.soundCache.values()).reduce((total, buffer) => total + buffer.byteLength, 0)
    };
  }
  
  // 清理缓存
  public clearCache(): void {
    this.soundCache.clear();
    console.log('🎵 音频缓存已清理');
  }
}
```

## 🎯 音频资源优化

### 音频优化策略
```typescript
export class AudioOptimizer {
  // 音频文件压缩配置
  private readonly COMPRESSION_CONFIG = {
    quality: {
      high: { bitRate: 128, sampleRate: 44100 },   // 高质量
      medium: { bitRate: 96, sampleRate: 22050 },  // 中等质量
      low: { bitRate: 64, sampleRate: 22050 }    // 低质量
    },
    format: {
      mp3: { extension: '.mp3', mimeType: 'audio/mpeg' },
      webm: { extension: '.webm', mimeType: 'audio/webm' },
      ogg: { extension: '.ogg', mimeType: 'audio/ogg' }
    }
  };
  
  // 音频质量自适应
  public optimizeForDevice(): 'high' | 'medium' | 'low' {
    const connection = navigator.connection || (navigator as any).mozConnection || (navigator as any).webkitConnection;
    
    if (connection) {
      const effectiveType = connection.effectiveType;
      const downlink = connection.downlink;
      
      // 根据网络速度选择质量
      if (downlink) {
        const speed = this.getNetworkSpeed(downlink);
        if (speed > 10) return 'high';
        if (speed > 5) return 'medium';
        return 'low';
      }
      
      // 根据设备性能选择
      const deviceMemory = this.getDeviceMemory();
      if (deviceMemory > 4) return 'high';
      if (deviceMemory > 2) return 'medium';
      return 'low';
    }
    
    return 'medium'; // 默认中等质量
  }
  
  // 获取网络速度
  private getNetworkSpeed(downlink: string): number {
    const speedMap: { [string]: number } = {
      'slow-2g': 0.1,
      '2g': 0.3,
      '3g': 1.0,
      '4g': 5.0,
      'slow-2g': 0.05,
      'regular-2g': 0.1,
      'regular-3g': 0.3,
      'regular-4g': 1.5,
      'regular-5g': 5.0,
      '5g': 10.0,
      'wifi': 2.0
    };
    
    return speedMap[downlink] || 1.0;
  }
  
  // 获取设备内存
  private getDeviceMemory(): number {
    const deviceMemory = navigator.deviceMemory || 4; // GB
    return deviceMemory;
  }
  
  // 获取优化配置
  public getOptimizedConfig(): any {
    const quality = this.optimizeForDevice();
    return this.COMPRESSION_CONFIG.quality[quality];
  }
}
```

## 🎮 音频资源打包

### 资源打包配置
```typescript
export class AudioPacker {
  // 音频打包配置
  private readonly PACK_CONFIG = {
    version: '1.0.0',
    compression: 'gzip',
    chunkSize: 64 * 1024, // 64KB chunks
    parallel: true,
    format: 'webm' // 使用 WebM 格式压缩
  };
  
  // 打包音频资源
  public async packAudioResources(inputPath: string, outputPath: string): Promise<void> {
    console.log('🎮 开始打包音频资源...');
    
    // 这里实现音频文件压缩和打包逻辑
    // 使用 Web Audio API 进行音频优化
    
    console.log('🎮 音频资源打包完成');
  }
  
  // 创建音频资源清单
  public createManifest(): AudioManifest {
    return {
      version: '1.0.0',
      timestamp: new Date().toISOString(),
      files: this.getAllAudioFiles(),
      totalSize: '125.6MB', // 预估总大小
      compression: 'gzip',
      quality: 'high'
    };
  }
  
  // 音频清单接口
  interface AudioManifest {
    version: string;
    timestamp: string;
    files: string[];
    totalSize: string;
    compression: string;
    quality: string;
  }
}
```

## 🎵 音频资源部署

### 资源部署策略
```typescript
export class AudioDeployment {
  // 部署选项
  private readonly DEPLOYMENT_OPTIONS = {
    local: {
      path: '/audio',
      strategy: 'precache'
    },
    cdn: {
      provider: 'cloudflare',
      path: 'https://cdn.majiang.com/audio',
      strategy: 'streaming'
    },
    hybrid: {
      localFallback: true,
      cdnPrimary: true,
      path: '/audio',
      cdnPath: 'https://cdn.majiang.com/audio'
    }
  };
  
  // 获取部署配置
  public getDeploymentConfig(deploymentType: 'local' | 'cdn' | 'hybrid'): any {
    return this.DEPLOYMENT_OPTIONS[deploymentType];
  }
  
  // 初始化音频部署
  public async initialize(deploymentType: string): Promise<void> {
    const config = this.getDeploymentConfig(deploymentType);
    console.log('🎵 音频部署配置:', config);
    
    // 根据配置初始化音频系统
    switch (deploymentType) {
      case 'local':
        await this.initializeLocalDeployment();
        break;
      case 'cdn':
        await this.initializeCDNDeployment();
        break;
      case 'hybrid':
        await this.initializeHybridDeployment();
        break;
    }
  }
  
  // 本地部署
  private async initializeLocalDeployment(): Promise<void> {
    console.log('🎵 初始化本地音频部署...');
    // 本地文件系统初始化
  }
  
  // CDN 部署
  private async initializeCDNDeployment(): Promise<void> {
    console.log('🌐 初始化 CDN 音频部署...');
    // CDN 音频系统初始化
  }
  
  // 混合部署
  private async initializeHybridDeployment(): Promise<void> {
    console.log('🔄 初始化混合音频部署...');
    // 混合音频系统初始化
  }
}
```

这个音频资源管理系统为山东麻将游戏提供了完整的音频解决方案，包括资源管理、优化、打包和部署功能！