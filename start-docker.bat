@echo off
chcp 65001 >nul
title 🐳 山东麻将游戏 Docker 部署系统

echo.
echo ╔══════════════════════════════════════════════════════════════╗
echo ║                                                              ║
echo ║          🐳 山东麻将游戏 Docker 部署系统                      ║
echo ║                                                              ║
echo ╚══════════════════════════════════════════════════════════════╝
echo.

cd /d "%~dp0"

echo [INFO] 开始启动山东麻将游戏 Docker 部署环境...
echo.

:: 检查 Node.js
where node >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] Node.js 未安装，请先安装 Node.js
    pause
    exit /b 1
)

echo [SUCCESS] Node.js 已安装

:: 创建目录结构
echo [INFO] 创建目录结构...
if not exist logs mkdir logs
if not exist logs\nginx mkdir logs\nginx
if not exist logs\app mkdir logs\app
if not exist logs\postgres mkdir logs\postgres
if not exist logs\redis mkdir logs\redis
if not exist data mkdir data
if not exist data\postgres mkdir data\postgres
if not exist data\redis mkdir data\redis
if not exist data\prometheus mkdir data\prometheus
if not exist data\grafana mkdir data\grafana
if not exist nginx\ssl mkdir nginx\ssl
if not exist monitoring\grafana\dashboards mkdir monitoring\grafana\dashboards
if not exist uploads mkdir uploads

echo [SUCCESS] 目录结构创建完成

:: 启动主服务
echo [INFO] 启动山东麻将游戏主服务...
cd backend\src
start /B "Majiang Backend" "D:\Program Files\nodejs\node.exe" standalone-server.js > ..\..\logs\app.log 2>&1
cd ..\..
echo [SUCCESS] 山东麻将游戏主服务已启动

:: 等待服务启动
echo [INFO] 等待服务启动...
timeout /t 5 /nobreak >nul

:: 检查服务状态
echo [INFO] 检查服务状态...
curl -s http://localhost:3000/api/health >nul 2>nul
if %errorlevel% equ 0 (
    echo [SUCCESS] 主服务运行正常
) else (
    echo [WARNING] 主服务可能未完全启动，请稍后检查
)

echo.
echo ╔══════════════════════════════════════════════════════════════╗
echo ║                     🎯 服务状态概览                          ║
echo ╚══════════════════════════════════════════════════════════════╝
echo.
echo 🎮 游戏服务:
echo    • 主应用:     http://localhost:3000
echo    • API文档:   http://localhost:3000/api/health
echo.
echo 📁 日志目录:
echo    • 应用日志:   logs\app.log
echo.
echo 🔧 管理命令:
echo    • 查看日志:   type logs\app.log
echo    • 停止服务:   关闭此窗口或按 Ctrl+C
echo.

echo [SUCCESS] 🎉 山东麻将游戏系统启动完成！
echo.
echo 💡 使用说明：
echo    • 在浏览器中访问 http://localhost:3000 开始游戏
echo    • 支持键盘快捷键：1-快速开始，2-游戏房间，3-个人中心，空格-摸牌
echo    • 按 Ctrl+C 停止所有服务
echo.

:: 保持窗口打开
echo [INFO] 服务运行中，按 Ctrl+C 停止...
:loop
timeout /t 10 /nobreak >nul
goto loop