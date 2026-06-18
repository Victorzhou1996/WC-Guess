@echo off
setlocal

set "ROOT_DIR=%~dp0"
set "PORT=%~1"
if "%PORT%"=="" set "PORT=8000"

cd /d "%ROOT_DIR%"

echo Starting WC Guess local server...
echo Project: %ROOT_DIR%
echo URL: http://127.0.0.1:%PORT%/
echo.
echo Press Ctrl+C to stop the server.
echo.

where python >nul 2>nul
if %ERRORLEVEL%==0 (
  python -m http.server %PORT%
  exit /b %ERRORLEVEL%
)

where py >nul 2>nul
if %ERRORLEVEL%==0 (
  py -3 -m http.server %PORT%
  exit /b %ERRORLEVEL%
)

echo Python was not found. Please install Python 3 or add it to PATH.
pause
exit /b 1
