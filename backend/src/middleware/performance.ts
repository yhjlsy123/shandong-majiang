import { Request, Response, NextFunction } from 'express';
import { performance } from 'perf_hooks';

interface PerformanceMetrics {
  requestId: string;
  method: string;
  url: string;
  startTime: number;
  endTime: number;
  duration: number;
  memoryUsage: NodeJS.MemoryUsage;
  cpuUsage: NodeJS.CpuUsage;
  responseSize?: number;
  statusCode?: number;
}

class PerformanceMonitor {
  private metrics: Map<string, PerformanceMetrics> = new Map();
  private slowQueryThreshold: number = 1000; // 1 second
  private memoryThreshold: number = 100 * 1024 * 1024; // 100MB

  // Start monitoring a request
  startRequest(req: Request): string {
    const requestId = this.generateRequestId();
    const startTime = performance.now();
    
    const metrics: PerformanceMetrics = {
      requestId,
      method: req.method,
      url: req.url,
      startTime,
      endTime: 0,
      duration: 0,
      memoryUsage: process.memoryUsage(),
      cpuUsage: process.cpuUsage(),
    };
    
    this.metrics.set(requestId, metrics);
    return requestId;
  }

  // End monitoring and log results
  endRequest(requestId: string, res: Response): void {
    const metrics = this.metrics.get(requestId);
    if (!metrics) return;

    const endTime = performance.now();
    metrics.endTime = endTime;
    metrics.duration = endTime - metrics.startTime;
    metrics.statusCode = res.statusCode;
    metrics.responseSize = res.get('content-length') ? 
      parseInt(res.get('content-length')!) : undefined;

    // Log performance data
    this.logPerformance(metrics);
    
    // Clean up
    this.metrics.delete(requestId);
  }

  // Check for performance issues
  private logPerformance(metrics: PerformanceMetrics): void {
    const { duration, memoryUsage, method, url, statusCode } = metrics;

    // Slow request warning
    if (duration > this.slowQueryThreshold) {
      console.warn(`🐌 Slow Request: ${method} ${url} - ${duration.toFixed(2)}ms`);
    }

    // Memory usage warning
    if (memoryUsage.heapUsed > this.memoryThreshold) {
      console.warn(`🧠 High Memory Usage: ${(memoryUsage.heapUsed / 1024 / 1024).toFixed(2)}MB`);
    }

    // Log detailed metrics
    console.log(`📊 Performance: ${method} ${url} [${statusCode}] - ${duration.toFixed(2)}ms | Memory: ${(memoryUsage.heapUsed / 1024 / 1024).toFixed(2)}MB`);
  }

  private generateRequestId(): string {
    return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  // Get system performance summary
  getSystemMetrics(): object {
    return {
      memory: process.memoryUsage(),
      uptime: process.uptime(),
      cpu: process.cpuUsage(),
      activeRequests: this.metrics.size,
    };
  }
}

// Express middleware
const performanceMonitor = new PerformanceMonitor();

export const performanceMiddleware = (req: Request, res: Response, next: NextFunction) => {
  const requestId = performanceMonitor.startRequest(req);
  
  // Override res.end to capture completion
  const originalEnd = res.end;
  res.end = function(chunk?: any, encoding?: any) {
    performanceMonitor.endRequest(requestId, res);
    originalEnd.call(this, chunk, encoding);
  };
  
  next();
};

export { performanceMonitor };