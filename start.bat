@echo off
chcp 65001 >nul
title 🀄 山东麻将游戏服务器

echo.
echo ╔══════════════════════════════════════════════════════════════╗
echo ║                                                              ║
echo ║               🀄 山东麻将游戏系统启动器                         ║
echo ║                                                              ║
echo ╚══════════════════════════════════════════════════════════════╝
echo.

cd /d "%~dp0backend\src"

echo 🚀 正在启动山东麻将游戏服务器...
echo.

echo 📍 服务器将运行在以下地址：
echo    • 游戏主页: http://localhost:3000
echo    • API接口: http://localhost:3000/api/health
echo    • 游戏列表: http://localhost:3000/api/games
echo.

echo 💡 使用说明：
echo    • 启动后请在浏览器中访问 http://localhost:3000
echo    • 支持键盘快捷键：1-快速开始，2-游戏房间，3-个人中心，空格-摸牌
echo    • 按 Ctrl+C 停止服务器
echo.

echo 🎯 正在启动服务器...
echo.

"D:\Program Files\nodejs\node.exe" standalone-server.js

echo.
echo 🛑 服务器已停止
pause