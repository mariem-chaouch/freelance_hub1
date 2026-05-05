$backendDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$pythonExe = Join-Path $backendDir "venv\Scripts\python.exe"
$appFile = Join-Path $backendDir "app.py"

if (-not (Test-Path $pythonExe)) {
    Write-Error "Virtual environment not found: $pythonExe"
    exit 1
}

& $pythonExe $appFile
exit $LASTEXITCODE
