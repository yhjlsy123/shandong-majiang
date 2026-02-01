@echo off
echo 正在停止山东麻将服务器...
taskkill /F /IM node.exe /FI "WINDOWTITLE eq *node*" 2>nul
echo 已停止服务器！
pause
