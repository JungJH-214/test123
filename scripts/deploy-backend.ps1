# scripts/deploy-backend.ps1 — 스테이징 PC에서 백엔드 jar를 교체 배포하거나 직전 버전으로 되돌린다
# 사용 (Windows PowerShell 5.1 이상, 관리자 또는 register-backend-task.ps1로 권한을 받은 러너 계정. 보통은 deploy-backend 워크플로우가 실행한다)
#   새 jar 배포   : .\scripts\deploy-backend.ps1 -Jar <eduhub-<SHA12>.jar 경로>
#   보관본 재배포 : .\scripts\deploy-backend.ps1 -Version <SHA12>
#   직전으로 롤백 : .\scripts\deploy-backend.ps1 -Rollback
# 배포·재배포는 환경 변수 DB_URL, DB_USERNAME, DB_PASSWORD, EDUHUB_JWT_SECRET 로 config\application.properties를 새로 쓴다
#
# 폴더 구조 (기본 C:\eduhub)
#   releases\eduhub-<SHA12>.jar  최근 5개 보관 (current·previous는 지우지 않음)
#   app.jar                      실행 중인 jar (작업 스케줄러 EduHubBackend가 실행)
#   current.txt / previous.txt   지금 버전 / 직전 버전의 jar 이름
#   broken.txt                   헬스 체크에 실패해 되돌린 버전
#   config\application.properties(.prev)  지금 설정 / 직전 설정 (BOM 없는 UTF-8)
param(
    [string]$Jar,
    [string]$Version,
    [switch]$Rollback,
    [string]$Root = 'C:\eduhub',
    [string]$TaskName = 'EduHubBackend',
    [string]$HealthUrl = 'http://localhost:8081/api/health',   # staging 포트 (application-staging.yml, 로컬 개발 8080과 분리)
    [int]$HealthTimeoutSec = 90,
    [int]$Keep = 5
)
$ErrorActionPreference = 'Stop'

$modes = @($Jar, $Version, $Rollback.IsPresent) | Where-Object { $_ }
if ($modes.Count -ne 1) { throw '-Jar, -Version, -Rollback 중 하나만 지정하세요.' }

$releases = Join-Path $Root 'releases'
$configDir = Join-Path $Root 'config'
$config = Join-Path $configDir 'application.properties'
$configPrev = "$config.prev"
$appJar = Join-Path $Root 'app.jar'
$currentFile = Join-Path $Root 'current.txt'
$previousFile = Join-Path $Root 'previous.txt'
$brokenFile = Join-Path $Root 'broken.txt'
$utf8NoBom = New-Object System.Text.UTF8Encoding $false
foreach ($d in @($Root, $releases, $configDir, (Join-Path $Root 'logs'))) {
    if (-not (Test-Path $d)) { New-Item -ItemType Directory -Path $d | Out-Null }
}

function Read-Marker([string]$Path) {
    if (Test-Path $Path) { return ([System.IO.File]::ReadAllText($Path)).Trim() }
    return ''
}
function Write-Marker([string]$Path, [string]$Value) { [System.IO.File]::WriteAllText($Path, $Value, $utf8NoBom) }

# .properties 값 이스케이프 (역슬래시, 줄바꿈)
function Format-Prop([string]$Value) { return $Value.Replace('\', '\\').Replace("`r", '').Replace("`n", '\n') }

function Write-Config {
    $names = 'DB_URL', 'DB_USERNAME', 'DB_PASSWORD', 'EDUHUB_JWT_SECRET'
    $missing = $names | Where-Object { -not [Environment]::GetEnvironmentVariable($_) }
    if ($missing) { throw "환경 변수가 없습니다: $($missing -join ', ') (값은 출력하지 않음)" }
    $lines = @('# deploy-backend.ps1이 만든 파일. 직접 고치지 말고 GitHub Environment(staging) 시크릿을 바꾼 뒤 다시 배포한다')
    foreach ($n in $names) { $lines += "$n=$(Format-Prop ([Environment]::GetEnvironmentVariable($n)))" }
    # 화면 파일 폴더 (선택, staging 변수). 프론트 배포(deploy-frontend)와 같은 폴더여야 한다
    if ($env:EDUHUB_WEB_ROOT) { $lines += "EDUHUB_WEB_ROOT=$(Format-Prop $env:EDUHUB_WEB_ROOT)" }
    if (Test-Path $config) { Copy-Item $config $configPrev -Force }
    [System.IO.File]::WriteAllText($config, ($lines -join "`n") + "`n", $utf8NoBom)
}

function Stop-App {
    Stop-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue
    for ($i = 0; $i -lt 30; $i++) {
        if ((Get-ScheduledTask -TaskName $TaskName).State -ne 'Running') { break }
        Start-Sleep -Seconds 1
    }
    Start-Sleep -Seconds 2   # java가 app.jar 잠금을 놓을 시간
}

function Start-AppWith([string]$JarName) {
    Stop-App
    # 다른 프로세스(예: 로컬 개발 서버)가 포트를 잡고 있으면 헬스 체크가 그쪽 응답으로 잘못 통과한다
    $port = ([uri]$HealthUrl).Port
    $owner = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($owner) { throw "포트 $port 를 다른 프로세스(PID $($owner.OwningProcess))가 쓰고 있습니다. 멈춘 뒤 다시 배포하세요." }
    Copy-Item (Join-Path $releases $JarName) $appJar -Force
    Start-ScheduledTask -TaskName $TaskName
}

function Test-Health {
    $deadline = (Get-Date).AddSeconds($HealthTimeoutSec)
    while ((Get-Date) -lt $deadline) {
        # 작업이 멈췄으면(기동 실패) 더 기다리지 않는다
        if ((Get-ScheduledTask -TaskName $TaskName).State -ne 'Running') { return $false }
        try {
            $r = Invoke-WebRequest -Uri $HealthUrl -UseBasicParsing -TimeoutSec 5
            if ($r.StatusCode -eq 200) { return $true }
        } catch { }
        Start-Sleep -Seconds 3
    }
    return $false
}

function Remove-OldReleases {
    $protect = @((Read-Marker $currentFile), (Read-Marker $previousFile))
    Get-ChildItem $releases -Filter 'eduhub-*.jar' | Sort-Object LastWriteTime -Descending |
        Select-Object -Skip $Keep | Where-Object { $protect -notcontains $_.Name } |
        ForEach-Object { Remove-Item $_.FullName -Force; Write-Host "오래된 버전 삭제: $($_.Name)" }
}

if (-not (Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue)) {
    throw "작업 스케줄러에 $TaskName 이 없습니다. scripts\register-backend-task.ps1 을 먼저 실행하세요."
}
$current = Read-Marker $currentFile

# ----- 롤백: previous.txt의 jar + 직전 설정 -----
if ($Rollback) {
    $target = Read-Marker $previousFile
    if (-not $target -or -not (Test-Path (Join-Path $releases $target))) { throw "되돌릴 직전 버전이 없습니다 (previous.txt: '$target')." }
    if (Test-Path $configPrev) {
        if (Test-Path $config) { Copy-Item $config "$config.broken" -Force }
        Copy-Item $configPrev $config -Force
    }
    Start-AppWith $target
    if (-not (Test-Health)) { throw "롤백한 $target 도 헬스 체크에 실패했습니다. 런북의 '수동 복구'를 따르세요." }
    Write-Marker $brokenFile $current
    Write-Marker $currentFile $target
    Write-Marker $previousFile ''
    Write-Host "롤백 완료: $current -> $target"
    exit 0
}

# ----- 배포할 jar 정하기 -----
if ($Jar) {
    $name = Split-Path $Jar -Leaf
    if ($name -notmatch '^eduhub-[0-9a-f]{12}\.jar$') { throw "jar 이름은 eduhub-<SHA12>.jar 여야 합니다: $name" }
    Copy-Item $Jar (Join-Path $releases $name) -Force
} else {
    if ($Version -notmatch '^[0-9a-f]{12}$') { throw "-Version 은 SHA 앞 12자리(소문자 16진수)여야 합니다: $Version" }
    $name = "eduhub-$Version.jar"
    if (-not (Test-Path (Join-Path $releases $name))) { throw "보관된 버전이 없습니다: releases\$name (최근 $Keep 개만 보관)" }
}

# 설정은 멈추기 전에 만든다. 시크릿이 빠졌으면 여기서 실패하고 실행 중인 앱은 그대로 둔다
Write-Config
Write-Host "배포 시작: $current -> $name"
Start-AppWith $name

if (Test-Health) {
    if ($current -and $current -ne $name) { Write-Marker $previousFile $current }
    Write-Marker $currentFile $name
    Remove-OldReleases
    Write-Host "배포 완료: $name"
    exit 0
}

# ----- 헬스 실패: 이전 jar·이전 설정으로 자동 복구 -----
Write-Warning "헬스 체크 실패($HealthTimeoutSec 초): $name. 이전 버전으로 복구합니다."
Write-Marker $brokenFile $name
if (-not $current) { Stop-App; throw "첫 배포가 실패했고 되돌릴 버전이 없습니다. logs\eduhub.log 를 확인하세요." }
if (Test-Path $configPrev) { Copy-Item $configPrev $config -Force }
Start-AppWith $current
if (Test-Health) { throw "배포 실패: $name (broken.txt에 기록). 이전 버전 $current 로 복구했습니다." }
throw "배포 실패 후 복구도 실패했습니다: $current. 런북의 '수동 복구'를 따르세요."
