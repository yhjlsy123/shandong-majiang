@echo off
chcp 65001 >nul
echo.
echo ========================================
echo   山东麻将 - 防火墙配置脚本
echo ========================================
echo.
echo 正在添加防火墙规则，允许端口 3000 的入站连接...
echo.

netsh advfirewall firewall delete rule name="Majiang-TCP" >nul 2>&1
netsh advfirewall firewall add rule name="Majiang-TCP" dir=in action=allow protocol=tcp localport=3000

if %errorlevel%==0 (
    echo [成功] 防火墙规则已添加！
    echo.
    echo 现在手机可以通过以下地址访问:
    for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /c:"IPv4"') do (
        set ip=%%a
        setlocal enabledelayedexpansion
        set ip=!ip: =!
        echo    http://!ip!:3000/
        endlocal
    )
) else (
    echo [失败] 请以管理员身份运行此脚本！
    echo.
    echo 方法: 右键点击此文件 - 以管理员身份运行
)

echo.
pause
