@echo off
chcp 65001 >nul
echo ========================================
echo    모든 서버 자동 실행 스크립트
echo ========================================
echo.

echo [INFO] 서버들을 시작합니다...
echo.

REM 백엔드 서버 시작 (포트 3000)
echo [INFO] 백엔드 서버 시작 중...
start "Backend Server" cmd /k "chcp 65001 >nul && cd /d %~dp0BE && npm install && npm run dev"

REM 프론트엔드 서버 시작 (포트 5173)
echo [INFO] 프론트엔드 서버 시작 중...
start "Frontend Server" cmd /k "chcp 65001 >nul && cd /d %~dp0FE && npm install && npm run dev"

REM 오디오 AI 서버 시작 (포트 8001)
echo [INFO] 오디오 AI 서버 시작 중...
start "Audio AI Server" cmd /k "chcp 65001 >nul && cd /d %~dp0AI/audio && python main.py"

REM 비디오 AI 서버 시작 (포트 8000)
echo [INFO] 비디오 AI 서버 시작 중...
start "Video AI Server" cmd /k "chcp 65001 >nul && cd /d %~dp0AI/video && python main.py"

echo.
echo [SUCCESS] 모든 서버가 별도의 창에서 시작되었습니다!
echo.
echo [INFO] 서버 정보:
echo    - 백엔드 서버: http://localhost:3000
echo    - 프론트엔드 서버: http://localhost:5173
echo    - 오디오 AI 서버: http://localhost:8001
echo    - 비디오 AI 서버: http://localhost:8000
echo.
echo [TIP] 이 창을 닫으면 모든 서버가 함께 종료됩니다.
echo [TIP] 개별 서버만 종료하려면 해당 서버 창을 닫으세요.
echo.

REM 종료 대기
pause

REM 이 창이 닫힐 때 모든 서버 창도 함께 종료
echo [INFO] 모든 서버를 종료합니다...
taskkill /f /fi "WINDOWTITLE eq Backend Server*" >nul 2>&1
taskkill /f /fi "WINDOWTITLE eq Frontend Server*" >nul 2>&1
taskkill /f /fi "WINDOWTITLE eq Audio AI Server*" >nul 2>&1
taskkill /f /fi "WINDOWTITLE eq Video AI Server*" >nul 2>&1
echo [SUCCESS] 모든 서버가 종료되었습니다. 