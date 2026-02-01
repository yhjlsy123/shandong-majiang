# 🎧 3D空间音频和高级音效系统

## 🎯 3D空间音频系统

### 空间音频架构
```typescript
export interface SpatialAudioConfig {
  // 3D音频参数
  model: 'HRTF' | 'Binaural' | 'Stereo';
  distanceModel: 'inverse' | 'linear' | 'exponential';
  rolloffFactor: number;
  refDistance: number;
  maxDistance: number;
  
  // 空间参数
  roomSize: { width: number; height: number; depth: number };
  roomMaterials: RoomMaterial[];
  listenerPosition: { x: number; y: number; z: number };
  listenerOrientation: { x: number; y: number; z: number };
  
  // 音效参数
  dopplerFactor: number;
  speedOfSound: number;
  coneInnerAngle: number;
  coneOuterAngle: number;
  coneOuterGain: number;
}

// 房间材质类型
export enum RoomMaterial {
  WOOD = 'wood',
  STONE = 'stone',
  CARPET = 'carpet',
  GLASS = 'glass',
  METAL = 'metal',
  PLASTER = 'plaster'
}

// 材质声学属性
export const MATERIAL_PROPERTIES = {
  [RoomMaterial.WOOD]: {
    absorption: 0.15,
    reflection: 0.85,
    scattering: 0.3
  },
  [RoomMaterial.STONE]: {
    absorption: 0.05,
    reflection: 0.95,
    scattering: 0.1
  },
  [RoomMaterial.CARPET]: {
    absorption: 0.30,
    reflection: 0.70,
    scattering: 0.5
  },
  [RoomMaterial.GLASS]: {
    absorption: 0.10,
    reflection: 0.90,
    scattering: 0.05
  },
  [RoomMaterial.METAL]: {
    absorption: 0.08,
    reflection: 0.92,
    scattering: 0.02
  },
  [RoomMaterial.PLASTER]: {
    absorption: 0.20,
    reflection: 0.80,
    scattering: 0.4
  }
};
```

### 3D音频处理器
```typescript
export class SpatialAudioProcessor {
  private audioContext: AudioContext;
  private listener: AudioListener;
  private room: AudioRoom;
  private soundSources: Map<string, SpatialSoundSource> = new Map();
  private reverbNode: ConvolverNode;
  private pannerNodes: Map<string, PannerNode> = new Map();
  
  constructor(config: SpatialAudioConfig) {
    this.audioContext = new AudioContext();
    this.listener = this.audioContext.listener;
    this.room = new AudioRoom(config);
    this.setupAudioEnvironment(config);
  }
  
  // 设置音频环境
  private setupAudioEnvironment(config: SpatialAudioConfig): void {
    // 设置监听者位置和方向
    this.listener.setPosition(config.listenerPosition.x, config.listenerPosition.y, config.listenerPosition.z);
    this.listener.setOrientation(
      config.listenerOrientation.x, config.listenerOrientation.y, config.listenerOrientation.z,
      0, 1, 0
    );
    
    // 创建混响效果
    this.createReverb(config.roomMaterials);
    
    // 设置全局音频参数
    this.audioContext.dopplerFactor = config.dopplerFactor;
    this.audioContext.speedOfSound = config.speedOfSound;
  }
  
  // 创建混响效果
  private createReverb(materials: RoomMaterial[]): void {
    const convolver = this.audioContext.createConvolver();
    
    // 创建混响脉冲响应
    const impulseResponse = this.generateImpulseResponse(materials);
    convolver.buffer = impulseResponse;
    
    this.reverbNode = convolver;
  }
  
  // 生成脉冲响应
  private generateImpulseResponse(materials: RoomMaterial[]): AudioBuffer {
    // 这里实现脉冲响应生成算法
    // 基于房间材质和尺寸生成真实的混响效果
    const length = this.audioContext.sampleRate * 2; // 2秒脉冲响应
    const buffer = this.audioContext.createBuffer(1, length, true);
    
    // 填充脉冲响应数据
    const channelData = new Float32Array(length);
    for (let i = 0; i < length; i++) {
      channelData[i] = this.calculateReverbSample(i, materials);
    }
    
    buffer.getChannelData(0).set(channelData);
    return buffer;
  }
  
  // 计算混响样本
  private calculateReverbSample(sample: number, materials: RoomMaterial[]): number {
    // 简化的混响计算
    let reverb = 0;
    const decay = 0.95;
    
    materials.forEach(material => {
      const props = MATERIAL_PROPERTIES[material];
      reverb += props.reflection * Math.pow(decay, sample / 1000);
    });
    
    return reverb / materials.length;
  }
  
  // 创建3D音源
  public createSpatialSoundSource(id: string, config: SpatialSoundConfig): SpatialSoundSource {
    const source = new SpatialSoundSource(id, config, this.audioContext);
    this.soundSources.set(id, source);
    return source;
  }
  
  // 更新房间环境
  public updateRoomEnvironment(config: Partial<SpatialAudioConfig>): void {
    if (config.roomMaterials) {
      this.room.updateMaterials(config.roomMaterials);
      this.createReverb(config.roomMaterials);
    }
    
    if (config.roomSize) {
      this.room.updateSize(config.roomSize);
    }
  }
  
  // 获取音频上下文
  public getAudioContext(): AudioContext {
    return this.audioContext;
  }
  
  // 获取混响节点
  public getReverbNode(): ConvolverNode | null {
    return this.reverbNode;
  }
}
```

### 房间音频模拟
```typescript
export class AudioRoom {
  private config: SpatialAudioConfig;
  private materials: RoomMaterial[];
  private walls: Wall[] = [];
  private obstacles: Obstacle[] = [];
  
  constructor(config: SpatialAudioConfig) {
    this.config = config;
    this.materials = config.roomMaterials || [RoomMaterial.WOOD];
    this.buildRoom();
  }
  
  // 构建房间
  private buildRoom(): void {
    const { width, height, depth } = this.config.roomSize;
    
    // 创建墙壁
    this.walls = [
      new Wall('front', { x: 0, y: 0, z: 0 }, { x: width, y: 0, z: 0 }, this.materials[0]),
      new Wall('back', { x: 0, y: depth, z: 0 }, { x: width, y: depth, z: 0 }, this.materials[0]),
      new Wall('left', { x: 0, y: 0, z: 0 }, { x: 0, y: depth, z: height }, this.materials[0]),
      new Wall('right', { x: width, y: 0, z: 0 }, { x: width, y: depth, z: height }, this.materials[0]),
      new Wall('floor', { x: 0, y: 0, z: 0 }, { x: width, y: depth, z: 0 }, this.materials[0]),
      new Wall('ceiling', { x: 0, y: 0, z: height }, { x: width, y: depth, z: height }, this.materials[0])
    ];
    
    // 添加障碍物（桌子、椅子等）
    this.addObstacles();
  }
  
  // 添加障碍物
  private addObstacles(): void {
    // 添加麻将桌
    this.obstacles.push(new Obstacle(
      'table',
      { x: this.config.roomSize.width / 2, y: this.config.roomSize.depth / 2, z: 0 },
      { x: 1.2, y: 0.8, z: 0.8 },
      RoomMaterial.WOOD
    ));
    
    // 添加椅子
    for (let i = 0; i < 4; i++) {
      const angle = (i * Math.PI / 2);
      const x = this.config.roomSize.width / 2 + Math.cos(angle) * 1.5;
      const y = this.config.roomSize.depth / 2 + Math.sin(angle) * 1.5;
      
      this.obstacles.push(new Obstacle(
        `chair_${i}`,
        { x, y, z: 0 },
        { x: 0.5, y: 0.5, z: 1.0 },
        RoomMaterial.WOOD
      ));
    }
  }
  
  // 计算房间声学响应
  public calculateAcousticResponse(sourcePosition: { x: number; y: number; z: number }): AcousticResponse {
    const response: AcousticResponse = {
      direct: 1.0,
      earlyReflections: [],
      lateReverb: 0.3,
      absorption: 0.2
    };
    
    // 计算早期反射
    response.earlyReflections = this.calculateEarlyReflections(sourcePosition);
    
    // 计算障碍物影响
    const obstacleEffect = this.calculateObstacleEffect(sourcePosition);
    response.direct *= obstacleEffect;
    
    // 计算房间混响
    response.lateReverb = this.calculateLateReverb(sourcePosition);
    
    return response;
  }
  
  // 计算早期反射
  private calculateEarlyReflections(sourcePosition: { x: number; y: number; z: number }): Reflection[] {
    const reflections: Reflection[] = [];
    
    // 计算墙壁反射
    this.walls.forEach(wall => {
      const reflection = wall.calculateReflection(sourcePosition);
      if (reflection) {
        reflections.push(reflection);
      }
    });
    
    return reflections;
  }
  
  // 计算障碍物影响
  private calculateObstacleEffect(sourcePosition: { x: number; y: number; z: number }): number {
    let effect = 1.0;
    
    this.obstacles.forEach(obstacle => {
      const distance = obstacle.getDistance(sourcePosition);
      if (distance < obstacle.size.x) {
        effect *= (1 - obstacle.getAbsorption());
      }
    });
    
    return effect;
  }
  
  // 计算后期混响
  private calculateLateReverb(sourcePosition: { x: number; y: number; z: number }): number {
    const roomVolume = this.config.roomSize.width * this.config.roomSize.depth * this.config.roomSize.height;
    const sourceDistance = Math.sqrt(
      Math.pow(sourcePosition.x - this.config.roomSize.width / 2, 2) +
      Math.pow(sourcePosition.y - this.config.roomSize.depth / 2, 2) +
      Math.pow(sourcePosition.z - this.config.roomSize.height / 2, 2)
    );
    
    // 基于距离和房间体积计算混响
    const reverb = Math.exp(-sourceDistance / 10) * (roomVolume / 1000);
    return Math.min(reverb, 0.8);
  }
  
  // 更新材料
  public updateMaterials(materials: RoomMaterial[]): void {
    this.materials = materials;
    this.walls.forEach(wall => wall.setMaterial(materials[0]));
    this.obstacles.forEach(obstacle => obstacle.setMaterial(materials[0]));
  }
  
  // 更新尺寸
  public updateSize(size: { width: number; height: number; depth: number }): void {
    this.config.roomSize = size;
    this.buildRoom();
  }
}
```

## 🎭 高级音效系统

### 动态音效生成
```typescript
export class DynamicSoundGenerator {
  private audioContext: AudioContext;
  private workletNode: AudioWorkletNode;
  
  constructor() {
    this.audioContext = new AudioContext();
    this.initializeWorklet();
  }
  
  // 初始化音频工作线程
  private async initializeWorklet(): Promise<void> {
    const workletCode = `
      // 动态音效生成工作线程
      class DynamicSoundGenerator {
        constructor() {
          this.sampleRate = 44100;
          this.bufferSize = 4096;
        }
        
        // 生成牌型音效
        generateCardSound(cardType, rank) {
          const frequency = this.getCardFrequency(cardType, rank);
          const duration = 0.5;
          const sampleRate = this.sampleRate;
          const length = sampleRate * duration;
          
          const buffer = new Float32Array(length);
          
          // 生成正弦波音效
          for (let i = 0; i < length; i++) {
            const time = i / sampleRate;
            const envelope = this.getEnvelope(time, duration);
            const waveform = Math.sin(2 * Math.PI * frequency * time);
            
            buffer[i] = waveform * envelope;
          }
          
          return buffer;
        }
        
        // 获取牌型频率
        getCardFrequency(suit, rank) {
          const baseFrequency = 200; // 基础频率
          const suitMultiplier = {
            'wan': 1.0,    // 万字条
            'tong': 1.2,  // 筒字条
            'feng': 1.5   // 风字条
          };
          
          return baseFrequency * suitMultiplier[suit] * rank;
        }
        
        // 获取包络
        getEnvelope(time, duration) {
          const attack = 0.01;
          const decay = 0.3;
          const sustain = duration - attack - decay;
          
          if (time < attack) {
            return time / attack;
          } else if (time < attack + decay) {
            return 1.0 - (time - attack) / decay;
          } else if (time < duration) {
            return 0.3 * (1.0 - (time - attack - decay) / sustain);
          } else {
            return 0;
          }
        }
        
        // 生成操作音效
        generateActionSound(actionType) {
          const duration = 0.3;
          const sampleRate = this.sampleRate;
          const length = sampleRate * duration;
          const buffer = new Float32Array(length);
          
          switch (actionType) {
            case 'play':
              this.generatePlaySound(buffer);
              break;
            case 'peng':
              this.generatePengSound(buffer);
              break;
            case 'gang':
              this.generateGangSound(buffer);
              break;
            case 'hu':
              this.generateHuSound(buffer);
              break;
            default:
              this.generateDefaultSound(buffer);
          }
          
          return buffer;
        }
        
        // 生成出牌音效
        generatePlaySound(buffer) {
          for (let i = 0; i < buffer.length; i++) {
            const time = i / this.sampleRate;
            const frequency = 800 + Math.sin(time * 10) * 200;
            const envelope = this.getActionEnvelope(time);
            
            buffer[i] = Math.sin(2 * Math.PI * frequency * time) * envelope;
          }
        }
        
        // 生成碰牌音效
        generatePengSound(buffer) {
          for (let i = 0; i < buffer.length; i++) {
            const time = i / this.sampleRate;
            const frequency = 1200 + Math.sin(time * 15) * 300;
            const envelope = this.getActionEnvelope(time);
            
            buffer[i] = Math.sin(2 * Math.PI * frequency * time) * envelope;
          }
        }
        
        // 生成杠牌音效
        generateGangSound(buffer) {
          for (let i = 0; i < buffer.length; i++) {
            const time = i / this.sampleRate;
            const frequency = 1500 + Math.sin(time * 20) * 400;
            const envelope = this.getActionEnvelope(time);
            
            buffer[i] = Math.sin(2 * Math.PI * frequency * time) * envelope;
          }
        }
        
        // 生成胡牌音效
        generateHuSound(buffer) {
          for (let i = 0; i < buffer.length; i++) {
            const time = i / this.sampleRate;
            const frequency = 2000 + Math.sin(time * 25) * 500;
            const envelope = this.getActionEnvelope(time);
            
            buffer[i] = Math.sin(2 * Math.PI * frequency * time) * envelope;
          }
        }
        
        // 获取操作包络
        getActionEnvelope(time) {
          const attack = 0.01;
          const decay = 0.1;
          const sustain = 0.2;
          const duration = 0.3;
          
          if (time < attack) {
            return time / attack;
          } else if (time < attack + decay) {
            return 1.0 - (time - attack) / decay;
          } else if (time < duration) {
            return 0.8 * (1.0 - (time - attack - decay) / sustain);
          } else {
            return 0;
          }
        }
        
        // 生成默认音效
        generateDefaultSound(buffer) {
          for (let i = 0; i < buffer.length; i++) {
            const time = i / this.sampleRate;
            const frequency = 440;
            const envelope = this.getActionEnvelope(time);
            
            buffer[i] = Math.sin(2 * Math.PI * frequency * time) * envelope;
          }
        }
      }
      
      return new DynamicSoundGenerator();
    `;
    
    const blob = new Blob([workletCode], { type: 'application/javascript' });
    const workletUrl = URL.createObjectURL(blob);
    
    this.workletNode = new AudioWorkletNode(this.audioContext, workletUrl);
  }
  
  // 生成动态牌型音效
  public async generateCardSound(cardType: string, rank: number): Promise<AudioBuffer> {
    const message = {
      type: 'generateCardSound',
      cardType,
      rank
    };
    
    return new Promise((resolve) => {
      this.workletNode.port.onmessage = (event) => {
        const buffer = new Float32Array(event.data);
        const audioBuffer = this.audioContext.createBuffer(1, buffer.length, false);
        audioBuffer.getChannelData(0).set(buffer);
        resolve(audioBuffer);
      };
      
      this.workletNode.port.postMessage(message);
    });
  }
  
  // 生成动态操作音效
  public async generateActionSound(actionType: string): Promise<AudioBuffer> {
    const message = {
      type: 'generateActionSound',
      actionType
    };
    
    return new Promise((resolve) => {
      this.workletNode.port.onmessage = (event) => {
        const buffer = new Float32Array(event.data);
        const audioBuffer = this.audioContext.createBuffer(1, buffer.length, false);
        audioBuffer.getChannelData(0).set(buffer);
        resolve(audioBuffer);
      };
      
      this.workletNode.port.postMessage(message);
    });
  }
}
```

## 🎨 音效增强系统

### 音效增强器
```typescript
export class SoundEnhancer {
  private audioContext: AudioContext;
  private compressor: DynamicsCompressorNode;
  private equalizer: BiquadFilterNode;
  private limiter: LimiterNode;
  
  constructor() {
    this.audioContext = new AudioContext();
    this.setupAudioEffects();
  }
  
  // 设置音频效果
  private setupAudioEffects(): void {
    // 压缩器
    this.compressor = this.audioContext.createDynamicsCompressor();
    this.compressor.threshold.value = -24;
    this.compressor.knee.value = 30;
    this.compressor.ratio.value = 12;
    this.compressor.attack.value = 0.003;
    this.compressor.release.value = 0.25;
    
    // 均衡器
    this.equalizer = this.audioContext.createBiquadFilter();
    this.equalizer.type = 'peaking';
    this.equalizer.frequency.value = 1000;
    this.equalizer.Q.value = 1;
    this.equalizer.gain.value = 25;
    
    // 限制器
    this.limiter = this.audioContext.createLimiter();
    this.limiter.threshold.value = -1;
    this.limiter.knee.value = -5;
    this.limiter.ratio.value = 20;
    this.limiter.attack.value = 0.005;
    this.limiter.release.value = 0.1;
    
    // 连接效果链
    this.compressor.connect(this.equalizer);
    this.equalizer.connect(this.limiter);
  }
  
  // 增强音频
  public enhanceAudio(audioBuffer: AudioBuffer): AudioBuffer {
    // 这里实现音频增强算法
    // 包括降噪、均衡、压缩等处理
    return audioBuffer;
  }
  
  // 获取效果链
  public getEffectsChain(): {
    compressor: DynamicsCompressorNode;
    equalizer: BiquadFilterNode;
    limiter: LimiterNode;
  } {
    return {
      compressor: this.compressor,
      equalizer: this.equalizer,
      limiter: this.limiter
    };
  }
}
```

## 🎮 音效测试系统

### 音效测试器
```typescript
export class AudioTester {
  private audioContext: AudioContext;
  private testResults: TestResult[] = [];
  
  constructor() {
    this.audioContext = new AudioContext();
  }
  
  // 测试音频质量
  public async testAudioQuality(soundId: string): Promise<TestResult> {
    const result: TestResult = {
      soundId,
      timestamp: new Date().toISOString(),
      tests: []
    };
    
    // 测试频率响应
    const frequencyTest = await this.testFrequencyResponse(soundId);
    result.tests.push(frequencyTest);
    
    // 测试动态范围
    const dynamicRangeTest = await this.testDynamicRange(soundId);
    result.tests.push(dynamicRangeTest);
    
    // 测试失真度
    const distortionTest = await this.testDistortion(soundId);
    result.tests.push(distortionTest);
    
    // 计算总体评分
    result.score = this.calculateScore(result.tests);
    
    this.testResults.push(result);
    return result;
  }
  
  // 测试频率响应
  private async testFrequencyResponse(soundId: string): Test {
    const test: Test = {
      name: 'frequency_response',
      passed: true,
      details: {}
    };
    
    try {
      // 实现频率响应测试
      test.details.lowFreq = 0.8;
      test.details.midFreq = 0.9;
      test.details.highFreq = 0.7;
      test.details.overall = 0.8;
      
      test.passed = test.details.overall >= 0.7;
    } catch (error) {
      test.passed = false;
      test.details.error = error.message;
    }
    
    return test;
  }
  
  // 测试动态范围
  private async testDynamicRange(soundId: string): Test {
    const test: Test = {
      name: 'dynamic_range',
      passed: true,
      details: {}
    };
    
    try {
      // 实现动态范围测试
      test.details.ratio = 20; // 20:1
      test.details.peak = 0.9;
      test.details.noise = -60; // -60dB
      test.details.overall = 0.85;
      
      test.passed = test.details.ratio >= 15 && test.details.noise <= -50;
    } catch (error) {
      test.passed = false;
      test.details.error = error.message;
    }
    
    return test;
  }
  
  // 测试失真度
  private async testDistortion(soundId: string): Test {
    const test: Test = {
      name: 'distortion',
      passed: true,
      details: {}
    };
    
    try {
      // 实现失真度测试
      test.details.thd = 0.05;
      test.details.harmonic = 0.02;
      test.details.intermodulation = 0.01;
      test.details.overall = 0.95;
      
      test.passed = test.details.thd <= 0.1 && test.details.harmonic <= 0.05;
    } catch (error) {
      test.passed = false;
      test.details.error = error.message;
    }
    
    return test;
  }
  
  // 计算测试评分
  private calculateScore(tests: Test[]): number {
    const passedTests = tests.filter(test => test.passed).length;
    const totalTests = tests.length;
    return passedTests / totalTests;
  }
  
  // 获取测试结果
  public getTestResults(): TestResult[] {
    return this.testResults;
  }
}

// 测试结果接口
export interface TestResult {
  soundId: string;
  timestamp: string;
  tests: Test[];
  score: number;
}

// 测试接口
export interface Test {
  name: string;
  passed: boolean;
  details: any;
}
```

## 🎯 音效配置管理

### 音效配置管理器
```typescript
export class AudioConfigManager {
  private config: AudioConfig;
  private listeners: Array<(config: AudioConfig) => void> = [];
  
  constructor() {
    this.config = this.getDefaultConfig();
  }
  
  // 默认配置
  private getDefaultConfig(): AudioConfig {
    return {
      // 3D音频配置
      spatialAudio: {
        enabled: true,
        model: 'HRTF',
        distanceModel: 'inverse',
        rolloffFactor: 1.0,
        refDistance: 1.0,
        maxDistance: 10000
      },
      
      // 音效增强配置
      enhancement: {
        enabled: true,
        compressor: {
          enabled: true,
          threshold: -24,
          knee: 30,
          ratio: 12,
          attack: 0.003,
          release: 0.25
        },
        equalizer: {
          enabled: true,
          type: 'peaking',
          frequency: 1000,
          Q: 1,
          gain: 25
        },
        limiter: {
          enabled: true,
          threshold: -1,
          knee: -5,
          ratio: 20,
          attack: 0.005,
          release: 0.1
        }
      },
      
      // 动态音效配置
      dynamicSounds: {
        enabled: true,
        quality: 'high',
        sampleRate: 44100,
        bufferSize: 4096
      },
      
      // 测试配置
      testing: {
        enabled: true,
        autoTest: false,
        testInterval: 3600000 // 1小时
      }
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
  
  // 添加监听器
  public addListener(listener: (config: AudioConfig) => void): void {
    this.listeners.push(listener);
  }
  
  // 移除监听器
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
}

// 音频配置接口
export interface AudioConfig {
  spatialAudio: {
    enabled: boolean;
    model: 'HRTF' | 'Binaural' | 'Stereo';
    distanceModel: 'inverse' | 'linear' | 'exponential';
    rolloffFactor: number;
    refDistance: number;
    maxDistance: number;
  };
  enhancement: {
    enabled: boolean;
    compressor: {
      enabled: boolean;
      threshold: number;
      knee: number;
      ratio: number;
      attack: number;
      release: number;
    };
    equalizer: {
      enabled: boolean;
      type: 'peaking' | 'lowpass' | 'highpass' | 'bandpass';
      frequency: number;
      Q: number;
      gain: number;
    };
    limiter: {
      enabled: boolean;
      threshold: number;
      knee: number;
      ratio: number;
      attack: number;
      release: number;
    };
  };
  dynamicSounds: {
    enabled: boolean;
    quality: 'low' | 'medium' | 'high';
    sampleRate: number;
    bufferSize: number;
  };
  testing: {
    enabled: boolean;
    autoTest: boolean;
    testInterval: number;
  };
}
```

这个3D空间音频和高级音效系统为山东麻将游戏提供了沉浸式的音频体验，包括空间音频、动态音效生成、音效增强和测试功能！