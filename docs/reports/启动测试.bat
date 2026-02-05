@echo off
chcp 65001 >nul
echo ========================================
echo    🀄 山东麻将游戏 - 启动脚本
echo ========================================
echo.

REM 切换到项目目录
cd /d "%~dp0"

REM 检查是否安装了依赖
if not exist "backend\src\standalone-server.js" (
    echo ❌ 错误: 找不到服务器文件
    echo    请确保项目完整
    pause
    exit /b 1
)

echo ✅ 项目文件检查完成
echo.

REM 提示用户手动安装依赖（如果需要）
echo 📦 启动步骤:
echo    1. 打开新的命令提示符窗口
echo    2. 运行: cd shandong-majiang\backend\src
echo    3. 运行: node standalone-server.js
echo    4. 浏览器访问: http://localhost:3000
echo.

echo ========================================
echo    🎮 测试地址
echo ========================================
echo.
echo   ✅ 够级房间: http://localhost:3000/gouji.html
echo   ✅ 麻将房间: http://localhost:3000/mahjong.html
echo   ✅ 游戏大厅: http://localhost:3000/game.html
echo   ✅ 登录页面: http://localhost:3000/login.html
echo.

pause
