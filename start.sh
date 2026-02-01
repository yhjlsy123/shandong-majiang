#!/bin/bash

# 山东麻将游戏系统启动脚本
echo ""
echo "╔══════════════════════════════════════════════════════════════╗"
echo "║                                                              ║"
echo "║               🀄 山东麻将游戏系统启动器                         ║"
echo "║                                                              ║"
echo "╚══════════════════════════════════════════════════════════════╝"
echo ""

cd "$(dirname "$0")/backend/src"

echo "🚀 正在启动山东麻将游戏服务器..."
echo ""
echo "📍 服务器将运行在以下地址："
echo "   • 游戏主页: http://localhost:3000"
echo "   • API接口: http://localhost:3000/api/health"
echo "   • 游戏列表: http://localhost:3000/api/games"
echo ""
echo "💡 使用说明："
echo "   • 启动后请在浏览器中访问 http://localhost:3000"
echo "   • 支持键盘快捷键：1-快速开始，2-游戏房间，3-个人中心，空格-摸牌"
echo "   • 按 Ctrl+C 停止服务器"
echo ""
echo "🎯 正在启动服务器..."
echo ""

# 检查Node.js是否安装
if ! command -v node &> /dev/null; then
    echo "❌ Node.js 未安装，请先安装 Node.js"
    echo "   下载地址: https://nodejs.org/"
    exit 1
fi

# 启动服务器
node standalone-server.js

echo ""
echo "🛑 服务器已停止"
echo "按任意键退出..."
read -n 1