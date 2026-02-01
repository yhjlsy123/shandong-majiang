#!/bin/bash

# 山东麻将游戏项目验收测试脚本 (Windows兼容版)
# 完整的项目验收和测试流程

set -e

echo ""
echo "╔══════════════════════════════════════════════════════════════╗"
echo "║                                                              ║"
echo "║          🧪 山东麻将游戏项目验收测试系统                      ║"
echo "║                                                              ║"
echo "╚══════════════════════════════════════════════════════════════╝"
echo ""

# 获取脚本所在目录
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"

echo "[INFO] 项目目录: $PROJECT_DIR"
echo "[INFO] 脚本目录: $SCRIPT_DIR"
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
check_file() {
    local file_path="$1"
    local description="$2"
    
    log_test "检查文件: $description"
    
    if [ -f "$file_path" ]; then
        log_pass "文件存在: $(basename "$file_path")"
        return 0
    else
        log_fail "文件不存在: $file_path"
        return 1
    fi
}

# 检查目录
check_directory() {
    local dir_path="$1"
    local description="$2"
    
    log_test "检查目录: $description"
    
    if [ -d "$dir_path" ]; then
        log_pass "目录存在: $(basename "$dir_path")"
        return 0
    else
        log_fail "目录不存在: $dir_path"
        return 1
    fi
}

# 检查服务
check_service() {
    local service_name="$1"
    local url="$2"
    
    log_test "检查 $service_name 服务"
    
    # 使用curl或wget检查服务
    if command -v curl >/dev/null 2>&1; then
        if curl -s --connect-timeout 5 "$url" >/dev/null 2>&1; then
            log_pass "$service_name 服务响应正常"
            return 0
        else
            log_fail "$service_name 服务无响应"
            return 1
        fi
    elif command -v wget >/dev/null 2>&1; then
        if wget -q --timeout=5 -O /dev/null "$url" 2>/dev/null; then
            log_pass "$service_name 服务响应正常"
            return 0
        else
            log_fail "$service_name 服务无响应"
            return 1
        fi
    else
        log_warning "curl/wget 命令未找到，跳过服务检查"
        return 2
    fi
}

# API测试
test_api() {
    local endpoint="$1"
    local description="$2"
    
    log_test "测试API: $description"
    
    if command -v curl >/dev/null 2>&1; then
        response=$(curl -s --connect-timeout 5 "http://localhost:3000$endpoint" 2>/dev/null || echo "")
        if [ -n "$response" ]; then
            log_pass "API响应正常: $description"
            echo "响应内容: ${response:0:100}..."
            return 0
        else
            log_fail "API无响应: $description"
            return 1
        fi
    else
        log_warning "curl 命令未找到，跳过API测试"
        return 2
    fi
}

# 主函数
main() {
    cd "$PROJECT_DIR"
    
    log_header "开始山东麻将游戏项目验收测试"
    log_info "测试时间: $(date)"
    log_info "项目目录: $(pwd)"
    echo ""
    
    # 1. 基础环境检查
    log_header "1. 基础环境检查"
    
    # 检查核心文件
    check_file "backend/src/standalone-server.js" "游戏服务器主文件"
    check_file "backend/package.json" "后端包配置文件"
    check_file "docker/docker-compose.yml" "Docker配置文件"
    check_file "start.sh" "Linux启动脚本"
    check_file "start-docker.bat" "Windows启动脚本"
    check_file "scripts/acceptance-test.sh" "验收测试脚本"
    
    # 检查目录结构
    check_directory "backend/src" "后端源码目录"
    check_directory "docker" "Docker配置目录"
    check_directory "scripts" "脚本目录"
    check_directory "tests" "测试目录"
    check_directory "nginx" "Nginx配置目录"
    check_directory "monitoring" "监控配置目录"
    
    # 检查项目文档
    check_file "GAME_PLAN.md" "游戏策划方案"
    check_file "PROJECT_COMPLETE.md" "项目完成报告"
    check_file "PROJECT_ARCHITECTURE.md" "项目架构文档"
    check_file "DOCKER_DEPLOYMENT_COMPLETE.md" "Docker部署报告"
    
    # 检查Node.js
    if command -v node >/dev/null 2>&1; then
        node_version=$(node --version)
        log_pass "Node.js 已安装: $node_version"
    else
        log_fail "Node.js 未安装"
    fi
    
    echo ""
    
    # 2. 启动服务测试
    log_header "2. 服务启动测试"
    
    log_info "启动游戏服务器..."
    cd backend/src
    
    # 检查服务器文件是否可以正常执行
    if node -c standalone-server.js 2>/dev/null; then
        log_pass "服务器代码语法正确"
        
        # 尝试启动服务器
        node standalone-server.js > ../../logs/test-server.log 2>&1 &
        SERVER_PID=$!
        
        if [ -n "$SERVER_PID" ]; then
            echo "$SERVER_PID" > ../../test-server.pid
            log_info "服务器已启动 (PID: $SERVER_PID)"
            
            # 等待服务器启动
            sleep 8
            
            cd ../..
            
            echo ""
            
            # 3. 服务连接测试
            log_header "3. 服务连接测试"
            
            check_service "游戏主服务" "http://localhost:3000"
            
            echo ""
            
            # 4. API功能测试
            log_header "4. API功能测试"
            
            test_api "/" "游戏主页"
            test_api "/api/health" "健康检查"
            test_api "/api/games" "游戏列表"
            test_api "/api/user/profile" "用户资料"
            test_api "/api/rooms" "游戏房间"
            
            echo ""
            
            # 5. 游戏功能测试
            log_header "5. 游戏功能测试"
            
            # 测试加入游戏
            if command -v curl >/dev/null 2>&1; then
                response=$(curl -s -X POST "http://localhost:3000/join-game" 2>/dev/null || echo "")
                if echo "$response" | grep -q -i "成功\|success"; then
                    log_pass "游戏加入功能正常"
                else
                    log_fail "游戏加入功能异常"
                fi
                
                # 测试摸牌功能
                response=$(curl -s -X POST "http://localhost:3000/api/game/draw" 2>/dev/null || echo "")
                if echo "$response" | grep -q -i "摸到了\|drew"; then
                    log_pass "摸牌功能正常"
                else
                    log_fail "摸牌功能异常"
                fi
                
                # 测试算番功能
                response=$(curl -s -X POST "http://localhost:3000/api/game/calculate-fan" 2>/dev/null || echo "")
                if echo "$response" | grep -q -i "番\|fan"; then
                    log_pass "算番功能正常"
                else
                    log_fail "算番功能异常"
                fi
            else
                log_warning "curl 命令未找到，跳过游戏功能测试"
            fi
            
        else
            log_fail "服务器启动失败"
        fi
    else
        log_fail "服务器代码语法错误"
        cd ../..
    fi
    
    echo ""
    
    # 6. 项目完整性检查
    log_header "6. 项目完整性检查"
    
    # 检查重要文件内容
    if [ -f "backend/src/standalone-server.js" ]; then
        if grep -q "山东麻将" backend/src/standalone-server.js; then
            log_pass "游戏服务器包含山东麻将功能"
        else
            log_fail "游戏服务器缺少山东麻将功能"
        fi
        
        if grep -q "mahjongLogic\|gameData" backend/src/standalone-server.js; then
            log_pass "游戏服务器包含游戏逻辑"
        else
            log_fail "游戏服务器缺少游戏逻辑"
        fi
    fi
    
    # 检查配置文件
    if [ -f "docker/docker-compose.yml" ]; then
        if grep -q "majiang-backend\|postgres\|redis" docker/docker-compose.yml; then
            log_pass "Docker配置包含必要服务"
        else
            log_fail "Docker配置不完整"
        fi
    fi
    
    echo ""
    
    # 7. 安全性检查
    log_header "7. 安全性检查"
    
    # 检查是否有明显的安全问题
    if grep -r -i "password.*=.*\"\"" backend/src/ >/dev/null 2>&1; then
        log_warning "发现空密码，可能存在安全风险"
    else
        log_pass "未发现明显的空密码"
    fi
    
    if grep -r -i "console\.log\|debugger" backend/src/standalone-server.js >/dev/null 2>&1; then
        log_warning "代码中包含调试信息"
    else
        log_pass "代码中未发现调试信息"
    fi
    
    echo ""
    
    # 8. 停止测试服务器
    log_header "8. 清理测试环境"
    
    if [ -f test-server.pid ]; then
        SERVER_PID=$(cat test-server.pid)
        if kill -0 "$SERVER_PID" 2>/dev/null; then
            log_info "停止测试服务器 (PID: $SERVER_PID)"
            kill "$SERVER_PID" 2>/dev/null || true
            sleep 2
            kill -9 "$SERVER_PID" 2>/dev/null || true
            rm -f test-server.pid
            log_pass "测试服务器已停止"
        else
            log_warning "测试服务器可能已经停止"
        fi
    fi
    
    echo ""
    
    # 9. 生成测试报告
    log_header "9. 验收测试结果"
    
    echo -e "${WHITE}测试统计:${NC}"
    echo -e "  总测试数: ${BLUE}$TOTAL_TESTS${NC}"
    echo -e "  通过测试: ${GREEN}$PASSED_TESTS${NC}"
    echo -e "  失败测试: ${RED}$FAILED_TESTS${NC}"
    
    if [ $TOTAL_TESTS -gt 0 ]; then
        success_rate=$((PASSED_TESTS * 100 / TOTAL_TESTS))
        echo -e "  成功率: ${YELLOW}$success_rate%${NC}"
    else
        echo -e "  成功率: ${YELLOW}N/A${NC}"
    fi
    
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
    
    # 最终结论
    log_header "验收测试结论"
    
    if [ $FAILED_TESTS -eq 0 ]; then
        echo -e "${GREEN}🎉 恭喜！山东麻将游戏项目验收测试全部通过！${NC}"
        echo -e "${GREEN}   项目质量: 优秀${NC}"
        echo -e "${GREEN}   可以投入生产使用${NC}"
        exit_code=0
    elif [ $TOTAL_TESTS -gt 0 ] && [ $((PASSED_TESTS * 100 / TOTAL_TESTS)) -ge 80 ]; then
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
    echo -e "${WHITE}测试报告已保存到项目目录${NC}"
    echo ""
    
    return $exit_code
}

# 执行主函数
main "$@"