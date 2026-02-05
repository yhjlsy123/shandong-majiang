@echo off
chcp 65001 >nul
title 山东麻将游戏 - 启动器
color 0A

echo.
echo ============================================
echo      🀄 山东麻将游戏系统 - 启动器
echo ============================================
echo.

:start
echo 请选择操作:
echo.
echo   [1] 启动服务器并打开测试页面
echo   [2] 仅启动服务器
echo   [3] 检查端口占用
echo   [4] 查看测试地址
echo   [5] 退出
echo.
set /p choice=请输入选项 [1-5]: 

if "%choice%"=="1" goto launch_server_and_browser
if "%choice%"=="2" goto launch_server_only
if "%choice%"=="3" goto check_port
if "%choice%"=="4" goto show_urls
if "%choice%"=="5" goto exit

echo 无效选项，请重新选择
goto start

:launch_server_and_browser
echo.
echo ✅ 正在启动服务器...
start /B cmd /c "cd /d %~dp0backend\src && node standalone-server.js > server.log 2>&1"
echo ⏳ 等待服务器启动 (3秒)...
timeout /t 3 /nobreak >nul
echo ✅ 服务器已启动!
echo.
echo 🌐 正在打开测试页面...
start http://localhost:3000/gouji.html
start http://localhost:3000/mahjong.html
echo.
echo ✅ 测试页面已打开!
echo.
echo ============================================
echo  测试地址:
echo   - 够级房间: http://localhost:3000/gouji.html
echo   - 麻将房间: http://localhost:3000/mahjong.html
echo ============================================
echo.
echo 按任意键返回主菜单...
pause >nul
goto start

:launch_server_only
echo.
echo ✅ 正在启动服务器...
start /B cmd /c "cd /d %~dp0backend\src && node standalone-server.js > server.log 2>&1"
echo ⏳ 等待服务器启动 (3秒)...
timeout /t 3 /norebreak >nul
echo ✅ 服务器已启动!
echo.
echo 请手动打开浏览器访问:
echo   - 够级房间: http://localhost:3000/gouji.html
echo   - 麻将房间: http://localhost:3000/mahjong.html
echo.
echo 按任意键返回主菜单...
pause >nul
goto start

:check_port
echo.
echo 🔍 检查端口3000占用情况...
netstat -ano | findstr :3000
if "%errorlevel%"=="1" echo 端口3000未被占用
echo.
echo 按任意键返回主菜单...
pause >nul
goto start

:show_urls
echo.
echo ============================================
echo  🎮 测试地址
echo ============================================
echo.
echo  够级房间: http://localhost:3000/gouji.html
echo  麻将房间: http://localhost:3000/mahjong.html
echo  游戏大厅: http://localhost:3000/game.html
echo  登录页面: http://localhost:3000/login.html
echo.
echo ============================================
echo.
echo 按任意键返回主菜单...
pause >nul
goto start

:exit
echo.
echo 感谢使用! 再见!
echo.
exit /b 0
