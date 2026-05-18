@echo off
chcp 65001 > nul
title COA 성적서 자동 작성 시스템

echo.
echo  ╔══════════════════════════════════════════╗
echo  ║     COA 성적서 자동 작성 시스템          ║
echo  ╚══════════════════════════════════════════╝
echo.

:: Node.js 설치 확인
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo  [오류] Node.js가 설치되어 있지 않습니다.
    echo  https://nodejs.org 에서 LTS 버전 설치 후 재시도해주세요.
    pause
    exit /b 1
)

:: 패키지 설치 확인 (최초 1회)
if not exist "node_modules" (
    echo  [1/2] 패키지 설치 중 (최초 1회만 진행)...
    call npm install
    if %errorlevel% neq 0 (
        echo  [오류] 패키지 설치 실패
        pause
        exit /b 1
    )
)

:: 브라우저 실행 후 서버 시작
echo  [2/2] 서버 시작 중...
echo.
echo  ✓ 브라우저에서 http://localhost:5000 으로 접속하세요.
echo  ✓ 이 창을 닫으면 서버가 종료됩니다.
echo.

start "" "http://localhost:5000"
node server.js

pause
