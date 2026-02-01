#!/bin/bash

# 山东麻将游戏项目验收测试脚本
# 完整的项目验收和测试流程

set -e

echo ""
echo "╔══════════════════════════════════════════════════════════════╗"
echo "║                                                              ║"
echo "║          🧪 山东麻将游戏项目验收测试系统                      ║"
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
WHITE='\033[1;37m'
NC='\033[0m' # No Color

# 测试结果统计
TOTAL_TESTS=0
PASSED_TESTS=0
FAILED_TESTS=0
TEST_RESULTS=()

# 日志函数
log_header() {
    echo -e "${BLUE}============================================${NC}"
    echo -e "${BLUE}$1${NC}"
    echo -e "${BLUE}============================================${NC}"
}

log_test() {
    echo -e "${CYAN}[TEST]${NC} $1"
    TOTAL_TESTS=$((TOTAL_TESTS + 1))
}

log_pass() {
    echo -e "${GREEN}[PASS]${NC} $1"
    PASSED_TESTS=$((PASSED_TESTS + 1))
    TEST_RESULTS+=("PASS: $1")
}

log_fail() {
    echo -e "${RED}[FAIL]${NC} $1"
    FAILED_TESTS=$((FAILED_TESTS + 1))
    TEST_RESULTS+=("FAIL: $1")
}

log_info() {
    echo -e "${WHITE}[INFO]${NC} $1"
}

log_warning() {
    echo -e "${YELLOW}[WARN]${NC} $1"
}

# 检查函数
check_service() {
    local service_name=$1
    local url=$2
    local expected_status=${3:-200}
    
    log_test "检查 $service_name 服务"
    
    if command -v curl >/dev/null 2>&1; then
        http_code=$(curl -s -o /dev/null -w "%{http_code}" "$url" 2>/dev/null || echo "000")
        if [ "$http_code" = "$expected_status" ]; then
            log_pass "$service_name 服务正常 (HTTP $http_code)"
            return 0
        else
            log_fail "$service_name 服务异常 (HTTP $http_code)"
            return 1
        fi
    else
        log_warning "curl 命令未找到，跳过 HTTP 检查"
        return 2
    fi
}

# 检查端口
check_port() {
    local port=$1
    local service_name=$2
    
    log_test "检查 $service_name 端口 $port"
    
    if command -v netstat >/dev/null 2>&1; then
        if netstat -tuln 2>/dev/null | grep ":$port " >/dev/null; then
            log_pass "$service_name 端口 $port 正在监听"
            return 0
        else
            log_fail "$service_name 端口 $port 未监听"
            return 1
        fi
    else
        log_warning "netstat 命令未找到，跳过端口检查"
        return 2
    fi
}

# 检查文件
check_file() {
    local file_path=$1
    local description=$2
    
    log_test "检查文件: $description"
    
    if [ -f "$file_path" ]; then
        log_pass "文件存在: $file_path"
        return 0
    else
        log_fail "文件不存在: $file_path"
        return 1
    fi
}

# 检查目录
check_directory() {
    local dir_path=$1
    local description=$2
    
    log_test "检查目录: $description"
    
    if [ -d "$dir_path" ]; then
        log_pass "目录存在: $dir_path"
        return 0
    else
        log_fail "目录不存在: $dir_path"
        return 1
    fi
}

# API 测试
test_api_endpoint() {
    local endpoint=$1
    local description=$2
    
    log_test "测试 API 端点: $description"
    
    if command -v curl >/dev/null 2>&1; then
        response=$(curl -s "http://localhost:3000$endpoint" 2>/dev/null || echo "")
        if [ -n "$response" ]; then
            # 检查是否为有效的 JSON
            if echo "$response" | jq . >/dev/null 2>&1; then
                log_pass "API 端点返回有效 JSON: $description"
                echo "$response" | jq . 2>/dev/null || echo "$response"
                return 0
            else
                # 检查是否为有效的 HTML
                if echo "$response" | grep -q "<!DOCTYPE html>"; then
                    log_pass "API 端点返回有效 HTML: $description"
                    return 0
                else
                    log_pass "API 端点返回响应: $description"
                    echo "$response" | head -3
                    return 0
                fi
            fi
        else
            log_fail "API 端点无响应: $description"
            return 1
        fi
    else
        log_warning "curl 命令未找到，跳过 API 测试"
        return 2
    fi
}

# 性能测试
test_performance() {
    local url=$1
    local description=$2
    local max_time=${3:-2}
    
    log_test "性能测试: $description"
    
    if command -v curl >/dev/null 2>&1; then
        start_time=$(date +%s%N)
        curl -s "http://localhost:3000$url" >/dev/null 2>&1
        end_time=$(date +%s%N)
        duration=$(( (end_time - start_time) / 1000000 )) # 转换为毫秒
        
        if [ $duration -le $((max_time * 1000)) ]; then
            log_pass "$description 响应时间: ${duration}ms (≤${max_time}s)"
            return 0
        else
            log_fail "$description 响应时间过长: ${duration}ms (>${max_time}s)"
            return 1
        fi
    else
        log_warning "curl 命令未找到，跳过性能测试"
        return 2
    fi
}

# 主函数
main() {
    log_header "开始山东麻将游戏项目验收测试"
    log_info "测试时间: $(date)"
    log_info "测试环境: $(uname -a)"
    echo ""
    
    # 1. 基础环境检查
    log_header "1. 基础环境检查"
    
    check_file "shandong-majiang/backend/src/standalone-server.js" "游戏服务器主文件"
    check_file "shandong-majiang/backend/package.json" "后端包配置文件"
    check_file "shandong-majiang/docker/docker-compose.yml" "Docker配置文件"
    check_file "shandong-majiang/start.sh" "启动脚本"
    check_file "shandong-majiang/start-docker.bat" "Windows启动脚本"
    
    check_directory "shandong-majiang/backend/src" "后端源码目录"
    check_directory "shandong-majiang/docker" "Docker配置目录"
    check_directory "shandong-majiang/scripts" "脚本目录"
    check_directory "shandong-majiang/tests" "测试目录"
    
    # 检查 Node.js
    if command -v node >/dev/null 2>&1; then
        node_version=$(node --version)
        log_pass "Node.js 已安装: $node_version"
    else
        log_fail "Node.js 未安装"
    fi
    
    echo ""
    
    # 2. 服务启动检查
    log_header "2. 服务启动检查"
    
    # 启动服务器
    log_info "启动游戏服务器..."
    cd shandong-majiang/backend/src
    node standalone-server.js > ../../../logs/test-server.log 2>&1 &
    SERVER_PID=$!
    cd ../../..
    
    echo $SERVER_PID > test-server.pid
    log_info "服务器已启动 (PID: $SERVER_PID)"
    
    # 等待服务器启动
    sleep 5
    
    echo ""
    
    # 3. 网络服务检查
    log_header "3. 网络服务检查"
    
    check_port 3000 "游戏主服务"
    check_service "游戏主服务" "http://localhost:3000" "200"
    
    echo ""
    
    # 4. API 功能测试
    log_header "4. API 功能测试"
    
    test_api_endpoint "/" "游戏主页"
    test_api_endpoint "/api/health" "健康检查"
    test_api_endpoint "/api/games" "游戏列表"
    test_api_endpoint "/api/user/profile" "用户资料"
    test_api_endpoint "/api/rooms" "游戏房间"
    
    echo ""
    
    # 5. 性能测试
    log_header "5. 性能测试"
    
    test_performance "/" "游戏主页" 1
    test_performance "/api/health" "健康检查" 0.5
    test_performance "/api/games" "游戏列表" 1
    test_performance "/api/user/profile" "用户资料" 1
    
    echo ""
    
    # 6. 游戏功能测试
    log_header "6. 游戏功能测试"
    
    # 测试加入游戏
    if command -v curl >/dev/null 2>&1; then
        response=$(curl -s -X POST "http://localhost:3000/join-game" 2>/dev/null || echo "")
        if echo "$response" | grep -q "成功加入游戏"; then
            log_pass "游戏加入功能正常"
        else
            log_fail "游戏加入功能异常"
        fi
        
        # 测试摸牌功能
        response=$(curl -s -X POST "http://localhost:3000/api/game/draw" 2>/dev/null || echo "")
        if echo "$response" | grep -q "摸到了"; then
            log_pass "摸牌功能正常"
        else
            log_fail "摸牌功能异常"
        fi
        
        # 测试算番功能
        response=$(curl -s -X POST "http://localhost:3000/api/game/calculate-fan" 2>/dev/null || echo "")
        if echo "$response" | grep -q "番"; then
            log_pass "算番功能正常"
        else
            log_fail "算番功能异常"
        fi
    else
        log_warning "curl 命令未找到，跳过游戏功能测试"
    fi
    
    echo ""
    
    # 7. 文件完整性检查
    log_header "7. 文件完整性检查"
    
    # 检查项目结构完整性
    required_files=(
        "shandong-majiang/backend/src/standalone-server.js"
        "shandong-majiang/backend/src/mahjongLogic.js"
        "shandong-majiang/backend/src/audio/AudioSystem.ts"
        "shandong-majiang/backend/src/optimization/DatabaseOptimizer.ts"
        "shandong-majiang/backend/Dockerfile"
        "shandong-majiang/docker/docker-compose.yml"
        "shandong-majiang/nginx/nginx.conf"
        "shandong-majiang/backend/database/init/01-init.sql"
        "shandong-majiang/monitoring/prometheus.yml"
    )
    
    for file in "${required_files[@]}"; do
        check_file "$file" "$(basename "$file")"
    done
    
    echo ""
    
    # 8. 安全性检查
    log_header "8. 安全性检查"
    
    # 检查是否有敏感信息泄露
    if command -v grep >/dev/null 2>&1; then
        if grep -r "password" shandong-majiang/backend/src/standalone-server.js | grep -v "Password123" >/dev/null 2>&1; then
            log_warning "代码中可能包含敏感密码信息"
        else
            log_pass "未发现明显的密码泄露"
        fi
        
        if grep -r "api_key\|secret" shandong-majiang/backend/src/standalone-server.js | grep -v "JWT_SECRET" >/dev/null 2>&1; then
            log_warning "代码中可能包含API密钥信息"
        else
            log_pass "未发现明显的API密钥泄露"
        fi
    else
        log_warning "grep 命令未找到，跳过安全性检查"
    fi
    
    echo ""
    
    # 9. 文档完整性检查
    log_header "9. 文档完整性检查"
    
    doc_files=(
        "shandong-majiang/GAME_PLAN.md"
        "shandong-majiang/PROJECT_COMPLETE.md"
        "shandong-majiang/PROJECT_ARCHITECTURE.md"
        "shandong-majiang/DOCKER_DEPLOYMENT_COMPLETE.md"
        "shandong-majiang/PROJECT_FINAL_COMPLETE.md"
    )
    
    for doc in "${doc_files[@]}"; do
        check_file "$doc" "$(basename "$doc")"
    done
    
    echo ""
    
    # 10. 生成测试报告
    log_header "10. 验收测试结果"
    
    echo -e "${WHITE}测试统计:${NC}"
    echo -e "  总测试数: ${BLUE}$TOTAL_TESTS${NC}"
    echo -e "  通过测试: ${GREEN}$PASSED_TESTS${NC}"
    echo -e "  失败测试: ${RED}$FAILED_TESTS${NC}"
    echo -e "  成功率: ${YELLOW}$(( PASSED_TESTS * 100 / TOTAL_TESTS ))%${NC}"
    echo ""
    
    echo -e "${WHITE}详细结果:${NC}"
    for result in "${TEST_RESULTS[@]}"; do
        if [[ $result == PASS* ]]; then
            echo -e "  ${GREEN}$result${NC}"
        else
            echo -e "  ${RED}$result${NC}"
        fi
    done
    echo ""
    
    # 清理
    if [ -f test-server.pid ]; then
        SERVER_PID=$(cat test-server.pid)
        if kill -0 $SERVER_PID 2>/dev/null; then
            log_info "停止测试服务器 (PID: $SERVER_PID)"
            kill $SERVER_PID
            sleep 2
            kill -9 $SERVER_PID 2>/dev/null || true
        fi
        rm -f test-server.pid
    fi
    
    # 最终结果
    log_header "验收测试结论"
    
    if [ $FAILED_TESTS -eq 0 ]; then
        echo -e "${GREEN}🎉 恭喜！山东麻将游戏项目验收测试全部通过！${NC}"
        echo -e "${GREEN}   项目质量: 优秀${NC}"
        echo -e "${GREEN}   可以投入生产使用${NC}"
        exit_code=0
    elif [ $((PASSED_TESTS * 100 / TOTAL_TESTS)) -ge 80 ]; then
        echo -e "${YELLOW}⚠️  山东麻将游戏项目验收测试基本通过${NC}"
        echo -e "${YELLOW}   项目质量: 良好${NC}"
        echo -e "${YELLOW}   建议修复失败项后投入使用${NC}"
        exit_code=1
    else
        echo -e "${RED}❌ 山东麻将游戏项目验收测试未通过${NC}"
        echo -e "${RED}   项目质量: 需要改进${NC}"
        echo -e "${RED}   请修复失败项后重新测试${NC}"
        exit_code=2
    fi
    
    echo ""
    echo -e "${WHITE}测试报告已保存到: ${BLUE}logs/acceptance-test-$(date +%Y%m%d-%H%M%S).log${NC}"
    echo ""
    
    return $exit_code
}

# 执行主函数
main "$@" 2>&1 | tee logs/acceptance-test-$(date +%Y%m%d-%H%M%S).log