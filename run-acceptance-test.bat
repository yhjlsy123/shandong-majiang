@echo off
chcp 65001 >nul
title 🧪 山东麻将游戏验收测试

echo.
echo ╔══════════════════════════════════════════════════════════════╗
echo ║                                                              ║
echo ║          🧪 山东麻将游戏验收测试系统                          ║
echo ║                                                              ║
echo ╚══════════════════════════════════════════════════════════════╝
echo.

cd /d "%~dp0"

echo [INFO] 开始执行山东麻将游戏项目验收测试...
echo [INFO] 测试时间: %date% %time%
echo.

REM 检查Node.js
where node >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] Node.js 未安装，无法执行验收测试
    pause
    exit /b 1
)

echo [SUCCESS] Node.js 已安装

REM 执行bash脚本测试
echo [INFO] 执行验收测试...
if exist "scripts\acceptance-test-windows.sh" (
    bash scripts\acceptance-test-windows.sh
) else (
    echo [ERROR] 验收测试脚本不存在
    pause
    exit /b 1
)

echo.
echo [INFO] 验收测试完成
echo [INFO] 详细报告请查看: ACCEPTANCE_TEST_REPORT.md
echo.

pause