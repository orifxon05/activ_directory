<#
.SYNOPSIS
    ORIFTECH AD Manager - 1-Click Showcase Launcher (Windows PowerShell)
.DESCRIPTION
    Automatically prepares local .env files with generated secrets, initializes
    the demo database and Super Admin account, installs frontend dependencies
    if needed, starts Backend (port 8000) + Frontend (port 3000), and opens
    the browser.
#>

$ErrorActionPreference = "Stop"
$RootDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$BackendDir = Join-Path $RootDir "backend"
$FrontendDir = Join-Path $RootDir "frontend"

function Write-Banner {
    param([string]$Text)
    Write-Host ""
    Write-Host "============================================================" -ForegroundColor Cyan
    Write-Host "  $Text" -ForegroundColor Cyan
    Write-Host "============================================================" -ForegroundColor Cyan
}

function New-HexSecret {
    param([int]$Bytes = 32)
    $buf = New-Object byte[] $Bytes
    [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($buf)
    return ($buf | ForEach-Object { $_.ToString("x2") }) -join ""
}

function New-DemoPassword {
    $suffix = (New-HexSecret -Bytes 4).ToUpper()
    return "Oriftech!Demo#$suffix"
}

Write-Banner "ORIFTECH AD Manager - Oddiy Demo Ishga Tushirgich"

# 1. Check Python
$VenvPython = Join-Path $BackendDir ".venv\Scripts\python.exe"
if (-not (Test-Path $VenvPython)) {
    Write-Host "[1/5] Python virtual muhiti (.venv) yaratilmoqda..." -ForegroundColor Yellow
    Push-Location $BackendDir
    try {
        python -m venv .venv
        & $VenvPython -m pip install --upgrade pip
        & $VenvPython -m pip install -r requirements.txt
    } finally {
        Pop-Location
    }
} else {
    Write-Host "[1/5] Backend Python muhiti tayyor." -ForegroundColor Green
}

# 2. Check Node.js / npm (auto-add common Windows install paths if PATH hasn't refreshed)
$CandidateNodeDirs = @(
    "C:\Program Files\nodejs",
    "${env:ProgramFiles(x86)}\nodejs",
    "$env:LOCALAPPDATA\Programs\nodejs"
)
foreach ($dir in $CandidateNodeDirs) {
    if ((Test-Path (Join-Path $dir "node.exe")) -and ($env:PATH -notlike "*$dir*")) {
        $env:PATH = "$dir;$env:PATH"
    }
}

$HasNode = [bool](Get-Command node -ErrorAction SilentlyContinue)
$HasNpm = [bool](Get-Command npm -ErrorAction SilentlyContinue)
if (-not ($HasNode -and $HasNpm)) {
    Write-Host ""
    Write-Host "DIQQAT: Kompyuteringizda Node.js (npm) topilmadi!" -ForegroundColor Red
    Write-Host "Frontend (veb-interfeys) ishlashi uchun Node.js kerak." -ForegroundColor Yellow
    Write-Host "O'rnatish uchun PowerShell'da bitta buyruqni bajaring:" -ForegroundColor White
    Write-Host ""
    Write-Host "    winget install OpenJS.NodeJS.LTS" -ForegroundColor Cyan
    Write-Host ""
    Write-Host "O'rnatilgach, terminalni yopib qayta oching va ISHGA_TUSHIRISH.bat ni bosing." -ForegroundColor Gray
    Write-Host ""
    $Choice = Read-Host "Hozir faqat Backend API (Swagger: http://127.0.0.1:8000/api/docs) ni ishga tushiraymi? (y/N)"
    if ($Choice -notin @("y", "Y", "yes", "ha")) {
        exit 1
    }
} else {
    Write-Host "[2/5] Node.js va npm topildi." -ForegroundColor Green
}

# 3. Prepare backend/.env and frontend/.env.local automatically (no hardcoded secrets)
$BackendEnvPath = Join-Path $BackendDir ".env"
if (-not (Test-Path $BackendEnvPath)) {
    Write-Host "[3/5] backend/.env avtomatik yaratilmoqda..." -ForegroundColor Yellow
    $GeneratedSecret = New-HexSecret -Bytes 32
    $GeneratedAdminPw = New-DemoPassword
    @"
APP_NAME=ORIFTECH AD Manager API
APP_VERSION=0.1.0
APP_ENV=demo
LOG_LEVEL=INFO
APP_SECRET_KEY=$GeneratedSecret
DATABASE_URL=sqlite:///./demo_showcase.db
CORS_ORIGINS=http://localhost:3000,http://127.0.0.1:3000
DEMO_ADMIN_USERNAME=superadmin
DEMO_ADMIN_PASSWORD=$GeneratedAdminPw
AD_SERVER_URL=
AD_PORT=636
AD_USE_SSL=true
AD_VERIFY_SSL=true
"@ | Set-Content -Path $BackendEnvPath -Encoding UTF8
} else {
    Write-Host "[3/5] backend/.env mavjud." -ForegroundColor Green
}

$FrontendEnvPath = Join-Path $FrontendDir ".env.local"
if (-not (Test-Path $FrontendEnvPath)) {
    @"
NEXT_PUBLIC_APP_NAME=ORIFTECH AD Manager
NEXT_PUBLIC_APP_ENV=demo
NEXT_PUBLIC_API_BASE_URL=http://127.0.0.1:8000
BACKEND_INTERNAL_URL=http://127.0.0.1:8000
"@ | Set-Content -Path $FrontendEnvPath -Encoding UTF8
}

# Read demo login credentials from backend/.env for display
$EnvLines = Get-Content $BackendEnvPath
$DemoUser = ($EnvLines | Where-Object { $_ -match "^DEMO_ADMIN_USERNAME=" } | Select-Object -First 1) -replace "^DEMO_ADMIN_USERNAME=", ""
$DemoPass = ($EnvLines | Where-Object { $_ -match "^DEMO_ADMIN_PASSWORD=" } | Select-Object -First 1) -replace "^DEMO_ADMIN_PASSWORD=", ""
if (-not $DemoUser) { $DemoUser = "superadmin" }

# 4. Initialize database & demo Super Admin
Write-Host "[4/5] Demo baza va Super Admin akkaunti tayyorlanmoqda..." -ForegroundColor Yellow
Push-Location $BackendDir
try {
    & $VenvPython -m app.utils.demo_bootstrap
    if ($LASTEXITCODE -ne 0) {
        throw "Demo bootstrap xatolik bilan tugadi."
    }
} finally {
    Pop-Location
}

# 5. Install frontend packages if needed & start servers
if ($HasNode -and $HasNpm) {
    $NodeModules = Join-Path $FrontendDir "node_modules"
    if (-not (Test-Path $NodeModules)) {
        Write-Host "[5/5] Frontend paketlari o'rnatilmoqda (birinchi marta ~1 daqiqa)..." -ForegroundColor Yellow
        Push-Location $FrontendDir
        try {
            npm install
        } finally {
            Pop-Location
        }
    } else {
        Write-Host "[5/5] Frontend paketlari tayyor." -ForegroundColor Green
    }
}

$BackendProc = $null
$FrontendProc = $null

try {
    Write-Host ""
    Write-Host "Backend API ishga tushirilmoqda (http://127.0.0.1:8000)..." -ForegroundColor Cyan
    $BackendProc = Start-Process -FilePath $VenvPython `
        -ArgumentList "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8000" `
        -WorkingDirectory $BackendDir `
        -PassThru `
        -NoNewWindow

    # Wait for backend health
    for ($i = 0; $i -lt 20; $i++) {
        try {
            $null = Invoke-WebRequest -Uri "http://127.0.0.1:8000/api/health" -UseBasicParsing -TimeoutSec 2
            break
        } catch {
            Start-Sleep -Seconds 1
        }
    }

    if ($HasNode -and $HasNpm) {
        Write-Host "Frontend UI ishga tushirilmoqda (http://localhost:3000)..." -ForegroundColor Cyan
        $FrontendProc = Start-Process -FilePath "npm.cmd" `
            -ArgumentList "run", "dev" `
            -WorkingDirectory $FrontendDir `
            -PassThru `
            -NoNewWindow

        for ($i = 0; $i -lt 30; $i++) {
            try {
                $null = Invoke-WebRequest -Uri "http://127.0.0.1:3000/api/health" -UseBasicParsing -TimeoutSec 2
                break
            } catch {
                Start-Sleep -Seconds 1
            }
        }
    }

    Write-Banner "ORIFTECH AD Manager ISHGA TUSHDI!"
    if ($HasNode -and $HasNpm) {
        Write-Host "  Veb-interfeys (Browser):  http://localhost:3000" -ForegroundColor Green
    }
    Write-Host "  Backend API / Swagger:    http://127.0.0.1:8000/api/docs" -ForegroundColor Cyan
    Write-Host "  Demo Login (Username):    $DemoUser" -ForegroundColor Yellow
    if ($DemoPass) {
        Write-Host "  Demo Parol (Password):    $DemoPass" -ForegroundColor Yellow
    } else {
        Write-Host "  Demo Parol:               backend/.env faylida saqlangan" -ForegroundColor Yellow
    }
    Write-Host ""
    Write-Host "  To'xtatish uchun shu oynada Ctrl+C bosing." -ForegroundColor Gray
    Write-Host ""

    if ($HasNode -and $HasNpm) {
        Start-Process "http://localhost:3000"
    } else {
        Start-Process "http://127.0.0.1:8000/api/docs"
    }

    while ($true) {
        if ($BackendProc.HasExited) { break }
        if ($FrontendProc -and $FrontendProc.HasExited) { break }
        Start-Sleep -Seconds 2
    }
} finally {
    Write-Host "`nXizmatlar to'xtatilmoqda..." -ForegroundColor Yellow
    if ($FrontendProc -and -not $FrontendProc.HasExited) {
        Stop-Process -Id $FrontendProc.Id -Force -ErrorAction SilentlyContinue
    }
    if ($BackendProc -and -not $BackendProc.HasExited) {
        Stop-Process -Id $BackendProc.Id -Force -ErrorAction SilentlyContinue
    }
}
