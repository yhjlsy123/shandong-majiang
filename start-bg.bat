@echo off
cd /d "%~dp0"
start /MIN cmd /c "node backend/src/standalone-server.js"
echo 山东麻将服务器已在后台启动！
echo 访问地址: http://localhost:3000
pause
