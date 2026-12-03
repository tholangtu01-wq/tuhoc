@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion
cd /d "%~dp0"
echo ============================================================================
echo   TU DONG DONG BO MA NGUON LEN GITHUB (tholangtu01-wq/tuhoc)
echo ============================================================================
echo.

where git >nul 2>&1
if errorlevel 1 (
    echo [LOI] Khong tim thay Git tren may tinh nay.
    pause
    exit /b 1
)

echo [1/4] Kiem tra trang thai thay doi trong thu muc...
set "HAS_CHANGES="
for /f "delims=" %%i in ('git status --porcelain') do set "HAS_CHANGES=1"

if defined HAS_CHANGES (
    set "commit_msg=%~1"
    if "!commit_msg!"=="" (
        set /p commit_msg="Nhap ghi chu cap nhat (hoac an Enter de dung mac dinh): "
    )
    if "!commit_msg!"=="" set "commit_msg=chore: cap nhat ung dung tiengtrungdema"
    git add -A
    git commit -m "!commit_msg!"
    if errorlevel 1 (
        echo [LOI] Khong the tao commit moi. Vui long kiem tra lai trang thai Git.
        pause
        exit /b 1
    )
) else (
    echo Khong co file chua luu. Chuan bi day cac ban cap nhat da commit len GitHub...
)

echo.
echo [2/4] Kiem tra xac thuc GitHub...
where gh >nul 2>&1
if not errorlevel 1 (
    gh auth status >nul 2>&1
    if errorlevel 1 (
        echo Chua dang nhap GitHub CLI. Dang mo trinh duyet de xac thuc 1 lan...
        call gh auth login -h github.com -p https -w
        if errorlevel 1 (
            echo [LUU Y] Chua hoan tat dang nhap GitHub CLI. Thu day bang Git Credential Manager...
        ) else (
            call gh auth setup-git
        )
    ) else (
        call gh auth setup-git
    )
)

echo.
echo [3/4] Dong bo lich su voi GitHub (origin/main)...
git fetch origin main
if errorlevel 1 (
    echo [LOI] Khong the ket noi toi GitHub. Hay kiem tra mang Internet.
    pause
    exit /b 1
)

for /f %%c in ('git rev-list --count HEAD..origin/main') do set "BEHIND=%%c"
if not "!BEHIND!"=="0" (
    echo Phat hien !BEHIND! commit moi tren GitHub. Dang gop an toan...
    git merge --no-edit origin/main
    if errorlevel 1 (
        echo [LOI] Co xung dot khi gop thay doi tu GitHub. Hay mo GitHub Desktop de xu ly.
        pause
        exit /b 1
    )
)

echo.
echo [4/4] Dang day ban cap nhat len GitHub...
git push -u origin main
if errorlevel 1 (
    echo.
    echo [LUU Y] Day code chua thanh cong qua dong lenh.
    echo Ban co the mo GitHub Desktop va bam nut "Push origin" (da san sang 100%%).
    pause
    exit /b 1
)

echo.
echo ============================================================================
echo   DA CAP NHAT THANH CONG LEN GITHUB!
echo   Vercel se tu dong cap nhat trang web tai:
echo   https://tiengtrungdema.vercel.app (sau khoang 15 - 30 giay).
echo ============================================================================
pause
exit /b 0
