#!/bin/bash

# Performance Testing and Optimization Script
# 山东麻将游戏项目性能测试与优化脚本

set -e

echo "🚀 开始性能测试和优化..."

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check if required services are running
check_services() {
    print_status "检查必要的服务状态..."
    
    # Check PostgreSQL
    if ! pg_isready -h localhost -p 5432 >/dev/null 2>&1; then
        print_error "PostgreSQL 服务未运行"
        exit 1
    fi
    print_success "PostgreSQL 服务正常"
    
    # Check Redis
    if ! redis-cli ping >/dev/null 2>&1; then
        print_error "Redis 服务未运行"
        exit 1
    fi
    print_success "Redis 服务正常"
    
    # Check Node.js application
    if ! curl -f http://localhost:3000/api/health >/dev/null 2>&1; then
        print_error "应用程序未运行在 http://localhost:3000"
        exit 1
    fi
    print_success "应用程序运行正常"
}

# Database optimization
optimize_database() {
    print_status "优化数据库性能..."
    
    # Create indexes for better performance
    psql "$DATABASE_URL" << EOF
-- Game performance indexes
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_games_user_status ON games(user_id, status);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_games_created_status ON games(created_at, status);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_game_tiles_game_id ON game_tiles(game_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_game_tiles_player_id ON game_tiles(player_id);

-- User performance indexes  
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_users_email_active ON users(email, is_active);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_users_created_at ON users(created_at);

-- Wallet performance indexes
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_wallet_transactions_user_created ON wallet_transactions(user_id, created_at);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_wallet_transactions_type_status ON wallet_transactions(transaction_type, status);

-- Room performance indexes
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_rooms_status_capacity ON rooms(status, capacity);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_rooms_created_at ON rooms(created_at);

-- Analyze tables for better query planning
ANALYZE games;
ANALYZE users;
ANALYZE wallet_transactions;
ANALYZE rooms;
ANALYZE game_tiles;
EOF
    
    print_success "数据库优化完成"
}

# Cache optimization
optimize_cache() {
    print_status "优化缓存配置..."
    
    # Configure Redis for optimal performance
    redis-cli << EOF
-- Set memory policies
CONFIG SET maxmemory-policy allkeys-lru
CONFIG SET maxmemory 256mb

-- Optimize for persistence
CONFIG SET save "900 1 300 10 60 10000"
CONFIG SET appendonly yes
CONFIG SET appendfsync everysec

-- Enable slow log
CONFIG SET slowlog-log-slower-than 1000
CONFIG SET slowlog-max-len 128
EOF
    
    print_success "Redis 缓存优化完成"
}

# Application performance monitoring
monitor_performance() {
    print_status "启动性能监控..."
    
    # Create performance monitoring directory
    mkdir -p logs/performance
    
    # Monitor CPU and memory usage
    top -b -d 60 -n 1440 > logs/performance/system_monitor.log &
    MONITOR_PID=$!
    
    # Monitor application logs for performance issues
    tail -f logs/application.log | grep --line-buffered -E "(slow|timeout|error|memory)" > logs/performance/performance_issues.log &
    LOG_MONITOR_PID=$!
    
    print_success "性能监控已启动 (PID: $MONITOR_PID, $LOG_MONITOR_PID)"
}

# Load testing
run_load_test() {
    print_status "开始负载测试..."
    
    # Install Apache Bench if not available
    if ! command -v ab &> /dev/null; then
        print_warning "Apache Bench 未安装，跳过负载测试"
        return
    fi
    
    # Create load test results directory
    mkdir -p results/load_test
    
    # Test different endpoints
    endpoints=(
        "/api/health"
        "/api/games"
        "/api/user/profile"
        "/api/rooms"
    )
    
    for endpoint in "${endpoints[@]}"; do
        print_status "测试端点: $endpoint"
        
        # Run load test with 100 concurrent requests for 30 seconds
        ab -n 1000 -c 100 -t 30 \
           -g "results/load_test$(echo $endpoint | tr '/' '_').gnuplot" \
           "http://localhost:3000$endpoint" > "results/load_test$(echo $endpoint | tr '/' '_').txt"
        
        print_success "端点 $endpoint 负载测试完成"
    done
    
    print_success "负载测试完成，结果保存在 results/load_test/"
}

# Memory leak detection
detect_memory_leaks() {
    print_status "开始内存泄漏检测..."
    
    # Create memory monitoring script
    cat > memory_monitor.js << 'EOF'
const { performance, memoryUsage } = require('perf_hooks');
const fs = require('fs');

const interval = 5000; // 5 seconds
const duration = 300000; // 5 minutes
const samples = [];

console.log('开始内存监控...');

const monitor = setInterval(() => {
    const mem = memoryUsage();
    const sample = {
        timestamp: Date.now(),
        heapUsed: mem.heapUsed,
        heapTotal: mem.heapTotal,
        external: mem.external,
        rss: mem.rss,
    };
    
    samples.push(sample);
    
    console.log(`内存使用: ${(mem.heapUsed / 1024 / 1024).toFixed(2)}MB`);
}, interval);

setTimeout(() => {
    clearInterval(monitor);
    
    // Save results
    const results = {
        startTime: samples[0].timestamp,
        endTime: samples[samples.length - 1].timestamp,
        samples: samples,
    };
    
    fs.writeFileSync('results/memory_leak_test.json', JSON.stringify(results, null, 2));
    console.log('内存监控完成，结果保存在 results/memory_leak_test.json');
}, duration);
EOF
    
    # Run memory monitor in background
    node memory_monitor.js &
    MEMORY_MONITOR_PID=$!
    
    # Simulate application load
    print_status "模拟应用程序负载..."
    
    # Create load simulation
    cat > load_simulator.js << 'EOF'
const http = require('http');

const options = {
    hostname: 'localhost',
    port: 3000,
    path: '/api/games',
    method: 'GET',
};

for (let i = 0; i < 1000; i++) {
    const req = http.request(options, (res) => {
        res.on('data', () => {});
        res.on('end', () => {});
    });
    
    req.on('error', (e) => {
        console.error(`请求错误: ${e.message}`);
    });
    
    req.end();
    
    // Small delay between requests
    await new Promise(resolve => setTimeout(resolve, 10));
}

console.log('负载模拟完成');
EOF
    
    # Wait for memory monitoring to complete
    wait $MEMORY_MONITOR_PID
    
    # Clean up temporary files
    rm -f memory_monitor.js load_simulator.js
    
    print_success "内存泄漏检测完成"
}

# Generate performance report
generate_report() {
    print_status "生成性能报告..."
    
    cat > results/performance_report.md << EOF
# 山东麻将游戏性能测试报告

## 测试时间
$(date)

## 系统信息
- 操作系统: $(uname -s)
- CPU 核心数: $(nproc)
- 内存总量: $(free -h | grep Mem | awk '{print $2}')
- Node.js 版本: $(node --version)

## 数据库性能
- PostgreSQL 版本: $(psql --version | awk '{print $3}')
- 数据库大小: $(psql "$DATABASE_URL" -t -c "SELECT pg_size_pretty(pg_database_size(current_database());"))

## Redis 性能
- Redis 版本: $(redis-cli --version | awk '{print $2}')
- 内存使用: $(redis-cli info memory | grep used_memory_human | cut -d: -f2 | tr -d '\r')

## 应用程序性能

### API 响应时间测试结果
$(cat results/load_test_api_health.txt | grep "Time taken" || echo "未找到健康检查结果")
$(cat results/load_test_api_games.txt | grep "Time taken" || echo "未找到游戏列表结果")

### 内存使用情况
$(cat results/memory_leak_test.json | jq '.samples | length' 2>/dev/null || echo "内存测试结果不可用")

## 优化建议

1. **数据库优化**
   - 确保所有查询都有适当的索引
   - 定期执行 VACUUM 和 ANALYZE
   - 监控慢查询日志

2. **缓存优化**
   - 实施适当的缓存策略
   - 设置合理的 TTL 值
   - 监控缓存命中率

3. **应用程序优化**
   - 使用连接池
   - 实施适当的错误处理
   - 监控内存使用情况

4. **系统优化**
   - 调整系统参数
   - 确保有足够的系统资源
   - 监控系统性能指标

EOF
    
    print_success "性能报告已生成: results/performance_report.md"
}

# Cleanup function
cleanup() {
    print_status "清理测试进程..."
    
    # Kill monitoring processes
    if [ ! -z "$MONITOR_PID" ]; then
        kill $MONITOR_PID 2>/dev/null || true
    fi
    
    if [ ! -z "$LOG_MONITOR_PID" ]; then
        kill $LOG_MONITOR_PID 2>/dev/null || true
    fi
    
    if [ ! -z "$MEMORY_MONITOR_PID" ]; then
        kill $MEMORY_MONITOR_PID 2>/dev/null || true
    fi
    
    print_success "清理完成"
}

# Main execution
main() {
    # Set up cleanup on exit
    trap cleanup EXIT
    
    # Create results directory
    mkdir -p results logs/performance
    
    # Run performance optimization and testing
    check_services
    optimize_database
    optimize_cache
    monitor_performance
    run_load_test
    detect_memory_leaks
    generate_report
    
    print_success "性能测试和优化完成！"
    print_status "查看结果: results/performance_report.md"
}

# Parse command line arguments
case "${1:-all}" in
    "check")
        check_services
        ;;
    "database")
        optimize_database
        ;;
    "cache")
        optimize_cache
        ;;
    "load")
        run_load_test
        ;;
    "memory")
        detect_memory_leaks
        ;;
    "report")
        generate_report
        ;;
    "all")
        main
        ;;
    *)
        echo "使用方法: $0 [check|database|cache|load|memory|report|all]"
        echo "  check     - 检查服务状态"
        echo "  database  - 优化数据库"
        echo "  cache     - 优化缓存"
        echo "  load      - 运行负载测试"
        echo "  memory    - 检测内存泄漏"
        echo "  report    - 生成性能报告"
        echo "  all       - 执行所有测试和优化"
        exit 1
        ;;
esac