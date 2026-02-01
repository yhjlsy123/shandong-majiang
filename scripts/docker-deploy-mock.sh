#!/bin/bash

# 山东麻将游戏系统 Docker 部署模拟脚本
# 模拟完整的容器化部署环境

set -e

echo ""
echo "╔══════════════════════════════════════════════════════════════╗"
echo "║                                                              ║"
echo "║          🐳 山东麻将游戏 Docker 部署系统                      ║"
echo "║                                                              ║"
echo "╚══════════════════════════════════════════════════════════════╝"
echo ""

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
PURPLE='\033[0;35m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

# 日志函数
log_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

log_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

log_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

log_service() {
    echo -e "${PURPLE}[SERVICE]${NC} $1"
}

log_progress() {
    echo -e "${CYAN}[PROGRESS]${NC} $1"
}

# 检查必要的工具
check_requirements() {
    log_info "检查系统要求..."
    
    # 检查 Node.js
    if command -v node >/dev/null 2>&1; then
        log_success "Node.js 已安装 ($(node --version))"
    else
        log_error "Node.js 未安装，请先安装 Node.js"
        exit 1
    fi
    
    # 检查 Python (用于模拟某些服务)
    if command -v python3 >/dev/null 2>&1; then
        log_success "Python3 已安装 ($(python3 --version))"
    else
        log_warning "Python3 未安装，某些模拟服务将无法运行"
    fi
    
    log_success "系统要求检查完成"
}

# 创建必要的目录结构
create_directories() {
    log_info "创建目录结构..."
    
    mkdir -p logs/{nginx,app,postgres,redis}
    mkdir -p data/{postgres,redis,prometheus,grafana}
    mkdir -p nginx/ssl
    mkdir -p monitoring/grafana/dashboards
    mkdir -p uploads
    
    log_success "目录结构创建完成"
}

# 启动 PostgreSQL 模拟服务
start_postgres_mock() {
    log_service "启动 PostgreSQL 模拟服务..."
    
    cat > postgres_mock.py << 'EOF'
#!/usr/bin/env python3
import http.server
import socketserver
import json
import threading
import time

class PostgresMockHandler(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path == '/health':
            self.send_response(200)
            self.send_header('Content-type', 'application/json')
            self.end_headers()
            self.wfile.write(json.dumps({
                'status': 'healthy',
                'database': 'majiang_db',
                'connections': 5
            }).encode())
        else:
            self.send_response(404)
            self.end_headers()

    def log_message(self, format, *args):
        # 禁用默认日志
        pass

PORT = 5432
with socketserver.TCPServer(("", PORT), PostgresMockHandler) as httpd:
    print(f"PostgreSQL mock server running on port {PORT}")
    httpd.serve_forever()
EOF
    
    python3 postgres_mock.py > logs/postgres.log 2>&1 &
    POSTGRES_PID=$!
    echo $POSTGRES_PID > data/postgres.pid
    
    log_success "PostgreSQL 模拟服务已启动 (PID: $POSTGRES_PID)"
}

# 启动 Redis 模拟服务
start_redis_mock() {
    log_service "启动 Redis 模拟服务..."
    
    cat > redis_mock.py << 'EOF'
#!/usr/bin/env python3
import http.server
import socketserver
import json

class RedisMockHandler(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path == '/ping':
            self.send_response(200)
            self.send_header('Content-type', 'text/plain')
            self.end_headers()
            self.wfile.write(b'PONG')
        else:
            self.send_response(404)
            self.end_headers()

    def log_message(self, format, *args):
        pass

PORT = 6379
with socketserver.TCPServer(("", PORT), RedisMockHandler) as httpd:
    print(f"Redis mock server running on port {PORT}")
    httpd.serve_forever()
EOF
    
    python3 redis_mock.py > logs/redis.log 2>&1 &
    REDIS_PID=$!
    echo $REDIS_PID > data/redis.pid
    
    log_success "Redis 模拟服务已启动 (PID: $REDIS_PID)"
}

# 启动 Nginx 模拟服务
start_nginx_mock() {
    log_service "启动 Nginx 模拟服务..."
    
    cat > nginx_mock.py << 'EOF'
#!/usr/bin/env python3
import http.server
import socketserver
import json
import urllib.request

class NginxMockHandler(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path == '/health':
            self.send_response(200)
            self.send_header('Content-type', 'application/json')
            self.end_headers()
            self.wfile.write(json.dumps({
                'status': 'healthy',
                'service': 'nginx',
                'uptime': '1h 30m'
            }).encode())
        else:
            # 代理到后端服务
            try:
                backend_url = f'http://localhost:3000{self.path}'
                response = urllib.request.urlopen(backend_url)
                content = response.read()
                self.send_response(response.getcode())
                for header, value in response.headers.items():
                    if header.lower() not in ['server', 'date', 'connection']:
                        self.send_header(header, value)
                self.end_headers()
                self.wfile.write(content)
            except Exception as e:
                self.send_response(502)
                self.send_header('Content-type', 'text/plain')
                self.end_headers()
                self.wfile.write(f'Bad Gateway: {str(e)}'.encode())

    def log_message(self, format, *args):
        pass

PORT = 80
with socketserver.TCPServer(("", PORT), NginxMockHandler) as httpd:
    print(f"Nginx mock server running on port {PORT}")
    httpd.serve_forever()
EOF
    
    python3 nginx_mock.py > logs/nginx.log 2>&1 &
    NGINX_PID=$!
    echo $NGINX_PID > data/nginx.pid
    
    log_success "Nginx 模拟服务已启动 (PID: $NGINX_PID)"
}

# 启动 Prometheus 模拟服务
start_prometheus_mock() {
    log_service "启动 Prometheus 模拟服务..."
    
    cat > prometheus_mock.py << 'EOF'
#!/usr/bin/env python3
import http.server
import socketserver
import json

class PrometheusMockHandler(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path == '/api/v1/targets':
            self.send_response(200)
            self.send_header('Content-type', 'application/json')
            self.end_headers()
            self.wfile.write(json.dumps({
                'status': 'success',
                'data': {
                    'activeTargets': [
                        {'target': 'majiang-backend:3000', 'health': 'up'},
                        {'target': 'nginx:80', 'health': 'up'},
                        {'target': 'postgres:5432', 'health': 'up'},
                        {'target': 'redis:6379', 'health': 'up'}
                    ]
                }
            }).encode())
        else:
            self.send_response(404)
            self.end_headers()

    def log_message(self, format, *args):
        pass

PORT = 9090
with socketserver.TCPServer(("", PORT), PrometheusMockHandler) as httpd:
    print(f"Prometheus mock server running on port {PORT}")
    httpd.serve_forever()
EOF
    
    python3 prometheus_mock.py > logs/prometheus.log 2>&1 &
    PROMETHEUS_PID=$!
    echo $PROMETHEUS_PID > data/prometheus.pid
    
    log_success "Prometheus 模拟服务已启动 (PID: $PROMETHEUS_PID)"
}

# 启动 Grafana 模拟服务
start_grafana_mock() {
    log_service "启动 Grafana 模拟服务..."
    
    cat > grafana_mock.py << 'EOF'
#!/usr/bin/env python3
import http.server
import socketserver
import json

class GrafanaMockHandler(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path == '/api/health':
            self.send_response(200)
            self.send_header('Content-type', 'application/json')
            self.end_headers()
            self.wfile.write(json.dumps({
                'database': 'ok',
                'commit': 'v8.3.0'
            }).encode())
        else:
            self.send_response(200)
            self.send_header('Content-type', 'text/html')
            self.end_headers()
            self.wfile.write(b'''
<!DOCTYPE html>
<html>
<head><title>Grafana Mock</title></head>
<body style="font-family: Arial; text-align: center; margin-top: 100px;">
    <h1>🔍 Grafana 监控面板</h1>
    <p>山东麻将游戏系统监控</p>
    <p><a href="/api/health">健康检查</a></p>
</body>
</html>
            ''')

    def log_message(self, format, *args):
        pass

PORT = 3001
with socketserver.TCPServer(("", PORT), GrafanaMockHandler) as httpd:
    print(f"Grafana mock server running on port {PORT}")
    httpd.serve_forever()
EOF
    
    python3 grafana_mock.py > logs/grafana.log 2>&1 &
    GRAFANA_PID=$!
    echo $GRAFANA_PID > data/grafana.pid
    
    log_success "Grafana 模拟服务已启动 (PID: $GRAFANA_PID)"
}

# 启动游戏主服务
start_majiang_backend() {
    log_service "启动山东麻将游戏主服务..."
    
    cd backend/src
    node standalone-server.js > ../../logs/app.log 2>&1 &
    MAJIANG_PID=$!
    echo $MAJIANG_PID > ../../data/majiang.pid
    cd ../..
    
    log_success "山东麻将游戏主服务已启动 (PID: $MAJIANG_PID)"
}

# 等待服务启动
wait_for_services() {
    log_progress "等待所有服务启动..."
    
    # 等待主服务启动
    local attempts=0
    local max_attempts=30
    
    while [ $attempts -lt $max_attempts ]; do
        if curl -s http://localhost:3000/api/health >/dev/null 2>&1; then
            log_success "主服务已就绪"
            break
        fi
        sleep 2
        attempts=$((attempts + 1))
        log_progress "等待主服务启动... ($attempts/$max_attempts)"
    done
    
    if [ $attempts -eq $max_attempts ]; then
        log_error "主服务启动超时"
        return 1
    fi
}

# 显示服务状态
show_services_status() {
    echo ""
    echo "╔══════════════════════════════════════════════════════════════╗"
    echo "║                     🎯 服务状态概览                          ║"
    echo "╚══════════════════════════════════════════════════════════════╝"
    echo ""
    
    echo "🎮 游戏服务:"
    echo "   • 主应用:     http://localhost:3000"
    echo "   • API文档:   http://localhost:3000/api/health"
    echo ""
    
    echo "🌐 访问层:"
    echo "   • HTTP代理:  http://localhost:80"
    echo "   • HTTPS:     https://localhost:443"
    echo ""
    
    echo "📊 监控服务:"
    echo "   • Prometheus: http://localhost:9090"
    echo "   • Grafana:   http://localhost:3001"
    echo ""
    
    echo "💾 数据服务:"
    echo "   • PostgreSQL: localhost:5432 (模拟)"
    echo "   • Redis:      localhost:6379 (模拟)"
    echo ""
    
    echo "📁 日志目录:"
    echo "   • 应用日志:   logs/app.log"
    echo "   • Nginx日志:  logs/nginx.log"
    echo "   • 数据库日志: logs/postgres.log"
    echo "   • Redis日志:  logs/redis.log"
    echo ""
}

# 显示管理命令
show_management_commands() {
    echo "🔧 管理命令:"
    echo "   • 查看日志:   tail -f logs/app.log"
    echo "   • 停止服务:   ./scripts/stop-services.sh"
    echo "   • 重启服务:   ./scripts/restart-services.sh"
    echo "   • 服务状态:   ./scripts/status.sh"
    echo ""
}

# 主函数
main() {
    log_info "开始启动山东麻将游戏 Docker 部署环境..."
    echo ""
    
    # 设置信号处理
    trap cleanup EXIT
    
    # 执行启动步骤
    check_requirements
    create_directories
    
    log_progress "启动基础服务..."
    start_postgres_mock
    sleep 2
    
    start_redis_mock
    sleep 2
    
    start_prometheus_mock
    sleep 2
    
    start_grafana_mock
    sleep 2
    
    start_nginx_mock
    sleep 2
    
    log_progress "启动应用服务..."
    start_majiang_backend
    sleep 3
    
    # 等待所有服务就绪
    wait_for_services
    
    # 显示服务状态
    show_services_status
    show_management_commands
    
    echo ""
    log_success "🎉 山东麻将游戏系统 Docker 部署环境启动完成！"
    echo ""
    
    # 保持脚本运行
    log_info "按 Ctrl+C 停止所有服务..."
    while true; do
        sleep 10
        # 检查主服务是否还在运行
        if [ -f data/majiang.pid ]; then
            PID=$(cat data/majiang.pid)
            if ! kill -0 $PID 2>/dev/null; then
                log_warning "主服务已停止，正在重新启动..."
                start_majiang_backend
            fi
        fi
    done
}

# 清理函数
cleanup() {
    log_info "正在停止所有服务..."
    
    # 停止所有模拟服务
    for pid_file in data/*.pid; do
        if [ -f "$pid_file" ]; then
            PID=$(cat "$pid_file")
            if kill -0 $PID 2>/dev/null; then
                log_service "停止服务 (PID: $PID)"
                kill $PID
                sleep 1
                kill -9 $PID 2>/dev/null || true
            fi
            rm -f "$pid_file"
        fi
    done
    
    log_success "所有服务已停止"
    echo ""
    echo "👋 感谢使用山东麻将游戏系统！"
}

# 执行主函数
main "$@"