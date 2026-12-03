# scripts/register-backend-task.ps1 —스테이징 PC에 백엔드 실행 작업(작업 스케줄러 EduHubBackend)을 한 번 등록한다
# 사용 (관리자 PowerShell): .\scripts\register-backend-task.ps1 [-Root C:\eduhub] [-Java 'C:\Program Files\Zulu\zulu-11\bin\java.exe']
# PC가 켜지면 SYSTEM 계정으로 C:\eduhub\app.jar를 staging 프로필로 실행하고, 죽으면 1분 뒤 다시 실행한다(최대 3번)
# 배포 러너 계정(-RunnerAccount)에게 이 작업을 보고·시작·중지할 권한과 <Root>(config 포함) 수정 권한을 준다
#   러너를 서비스로 등록했으면 기본값(NETWORK SERVICE), run.cmd로 띄웠으면 -RunnerAccount $env:USERNAME, 주지 않으려면 ''
# <Root>는 러너 폴더(-RunnerDir) 밖에 둔다. 러너가 작업 폴더를 지울 수 있다
param(
    [string]$Root = 'C:\eduhub',
    [string]$Java = 'java.exe',
    [string]$TaskName = 'EduHubBackend',
    [string]$SpringProfile = 'staging',
    [string]$RunnerAccount = 'NT AUTHORITY\NETWORK SERVICE',
    [string]$RunnerDir
)
$ErrorActionPreference = 'Stop'
if (-not $RunnerDir) { $RunnerDir = Join-Path $PSScriptRoot '..\run\actions-runner' }

function Get-Sid([string]$Account) {
    try { return (New-Object Security.Principal.NTAccount $Account).Translate([Security.Principal.SecurityIdentifier]).Value }
    catch { return (New-Object Security.Principal.NTAccount 'NT AUTHORITY', $Account).Translate([Security.Principal.SecurityIdentifier]).Value }
}

$Root = [IO.Path]::GetFullPath($Root).TrimEnd('\')
$runnerFull = [IO.Path]::GetFullPath($RunnerDir).TrimEnd('\') + '\'
if ($RunnerAccount -and ($Root + '\').StartsWith($runnerFull, [StringComparison]::OrdinalIgnoreCase)) {
    throw "Root를 러너 폴더($runnerFull) 밖에 둔다 (지금: $Root)"
}
$runnerSid = if ($RunnerAccount) { Get-Sid $RunnerAccount }

foreach ($d in @($Root, "$Root\releases", "$Root\config", "$Root\logs")) {
    if (-not (Test-Path $d)) { New-Item -ItemType Directory -Path $d | Out-Null }
}
# config 폴더에는 비밀이 들어가므로 Administrators·SYSTEM(과 배포 러너)만 읽게 한다
icacls "$Root\config" /inheritance:r /grant:r 'Administrators:(OI)(CI)F' 'SYSTEM:(OI)(CI)F' | Out-Null
if ($LASTEXITCODE) { throw "$Root\config 권한을 바꾸지 못했다" }
if ($runnerSid) {
    # 러너가 jar·상태 파일·설정을 바꾼다 (config는 상속을 끊었으므로 따로 준다)
    foreach ($d in @($Root, "$Root\config")) {
        icacls $d /grant "*${runnerSid}:(OI)(CI)M" | Out-Null
        if ($LASTEXITCODE) { throw "$d 에 $RunnerAccount 수정 권한을 주지 못했다" }
    }
}

$configUri = 'file:' + ($Root -replace '\\', '/') + '/config/'
$taskArgs = @(
    '-jar', "`"$Root\app.jar`"",
    "--spring.profiles.active=$SpringProfile",
    "--spring.config.additional-location=optional:$configUri",
    "--logging.file.name=`"$Root\logs\eduhub.log`""
) -join ' '

$action = New-ScheduledTaskAction -Execute $Java -Argument $taskArgs -WorkingDirectory $Root
$trigger = New-ScheduledTaskTrigger -AtStartup
$principal = New-ScheduledTaskPrincipal -UserId 'SYSTEM' -LogonType ServiceAccount -RunLevel Highest
$settings = New-ScheduledTaskSettingsSet -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 3 `
    -RestartInterval (New-TimeSpan -Minutes 1) -StartWhenAvailable -MultipleInstances IgnoreNew

Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger $trigger -Principal $principal `
    -Settings $settings -Description 'EduHub backend (deploy-backend.ps1 replaces app.jar)' -Force | Out-Null
# 러너 계정이 작업을 보고(GR) 시작·중지(GX)할 수 있게 작업 보안 설명자에 항목을 더한다. 수정 권한(GW)은 주지 않는다
if ($runnerSid) {
    $svc = New-Object -ComObject Schedule.Service
    $svc.Connect()
    $t = $svc.GetFolder('\').GetTask($TaskName)
    $sddl = $t.GetSecurityDescriptor(4)   # DACL만 ("D:..."): 뒤에 붙인 항목이 SACL로 들어가지 않게
    if ($sddl -notlike "*;;;$runnerSid)*") { $t.SetSecurityDescriptor($sddl + "(A;;GRGX;;;$runnerSid)", 0) }
    Write-Host "러너 계정 $RunnerAccount 에 작업 시작·중지 권한과 $Root 수정 권한을 줬다"
}
Write-Host "등록 완료: $TaskName ($Java $taskArgs)"
Write-Host '첫 배포 전에는 app.jar가 없으므로 작업을 시작하지 않습니다. deploy-backend 워크플로우로 첫 배포를 하세요.'
