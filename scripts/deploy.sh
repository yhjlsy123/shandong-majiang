#!/bin/bash

echo "🎯 山东麻将游戏部署脚本"
echo "======================================="

# 检查Docker是否安装
if ! command -v docker &> /dev/null; then
    echo "❌ Docker未安装，请先安装Docker"
    echo "安装命令: curl -fsSL https://get.docker.com | sh"
    exit 1
fi

echo "✅ Docker已安装"

# 构建并启动所有服务
echo "🏗 构建Docker镜像..."

# 构建后端
echo "构建游戏服务器..."
cd backend
docker build -t majiang-backend .

# 构建前端
echo "构建移动端应用..."
cd ../frontend
docker build -t majiang-frontend .

cd ..

echo "🐳 启动所有服务..."

# 启动Docker Compose
echo "启动数据库和服务..."
docker-compose -f docker/docker-compose.yml up -d

echo "⏳ 等待服务启动..."
sleep 10

# 检查服务状态
echo "检查服务健康状态..."
services=("majiang-backend" "postgres" "redis")

for service in "${services[@]}"; do
    if docker ps --filter "name=$service" --format "table {{.Names}}" | grep -q $service; then
        echo "✅ $service 服务正在运行"
    else
        echo "❌ $service 服务未启动"
    fi
done

echo ""
echo "🎮 山东麻将游戏已部署！"
echo "======================================="
echo ""
echo "📊 服务状态:"
echo "• 游戏服务器: http://localhost:3000"
echo "• 数据库: postgres://localhost:5432/majiang_db"
echo "• Redis: localhost:6379"
echo "• 监控面板: http://localhost:9090 (Grafana)"
echo ""
echo "📱 移动端构建命令:"
echo "• Android: cd frontend && npx react-native run-android"
echo "• iOS: cd frontend && npx react-native run-ios"
echo ""
echo "🔧 测试命令:"
echo "• 后端测试: cd backend && npm test"
echo "• 前端测试: cd frontend && npm test"
echo "• 容器日志: docker-compose logs -f"
echo ""
echo "🛑 停止服务:"
echo "• 停止所有: docker-compose down"
echo "• 重启服务: docker-compose restart"
echo ""
echo "📚 API文档:"
echo "• Swagger UI: http://localhost:3000/api-docs"
echo "• 健康检查: http://localhost:3000/health"
echo ""
echo "🎯 项目特性:"
echo "✅ 完整的山东麻将规则实现"
echo "✅ 虚拟币消费系统"
echo "✅ React Native 移动端"
echo "✅ Docker 容器化部署"
echo "✅ 实时 WebSocket 通信"
echo "✅ 区块链集成支持"
echo "✅ 性能监控和日志"
echo ""
echo "🎊 祝您游戏开发成功！"