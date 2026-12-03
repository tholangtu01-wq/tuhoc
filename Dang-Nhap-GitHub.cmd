@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
echo ============================================================================
echo   DANG NHAP GITHUB (1 LAN DUY NHAT) DE BAT DONG BO TU DONG
echo ============================================================================
echo.

where gh >nul 2>&1
if errorlevel 1 (
    echo [LOI] Khong tim thay GitHub CLI (gh). Vui long cai dat hoac dung GitHub Desktop.
    pause
    exit /b 1
)

gh auth status >nul 2>&1
if not errorlevel 1 (
    echo [OK] Tai khoan GitHub CLI da dang nhap san. Dang lien ket voi Git...
    call gh auth setup-git
    echo [THANH CONG] He thong da san sang!
    pause
    exit /b 0
)

echo Dang mo trinh duyet de xac thuc tai khoan GitHub cua ban...
call gh auth login -h github.com -p https -w
if errorlevel 1 (
    echo.
    echo [LOI] Dang nhap chua thanh cong. Vui long thu lai.
    pause
    exit /b 1
)

call gh auth setup-git
echo.
echo [THANH CONG] Da dang nhap va ket noi Git voi GitHub thanh cong!
echo Tu bay gio file "Cap-Nhat-Len-GitHub.cmd" se tu dong day code len GitHub.
echo.
pause
exit /b 0
