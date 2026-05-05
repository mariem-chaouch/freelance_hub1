@echo off
set "BACKEND_DIR=%~dp0"
set "PYTHON_EXE=%BACKEND_DIR%venv\Scripts\python.exe"
set "APP_FILE=%BACKEND_DIR%app.py"

if not exist "%PYTHON_EXE%" (
  echo Virtual environment not found: "%PYTHON_EXE%"
  exit /b 1
)

"%PYTHON_EXE%" "%APP_FILE%"
