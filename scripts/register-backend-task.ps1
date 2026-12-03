# scripts/register-backend-task.ps1 —스테이징 PC에 백엔드 실행 작업(작업 스케줄러 EduHubBackend)을 한 번 등록한다
# 사용 (관리자 PowerShell): .\scripts\register-backend-task.ps1 [-Root C:\eduhub] [-Java 'C:\Program Files\Zulu\zulu-11\bin\java.exe']
# PC가 켜지면 SYSTEM 계정으로 C:\eduhub\app.jar를 staging 프로필로 실행하고, 죽으면 1분 뒤 다시 실행한다(최대 3번)
param(
    [string]$Root = 'C:\eduhub',
    [string]$Java = 'java.exe',
    [string]$TaskName = 'EduHubBackend',
    [string]$SpringProfile = 'staging'
)
$ErrorActionPreference = 'Stop'

foreach ($d in @($Root, "$Root\releases", "$Root\config", "$Root\logs")) {
    if (-not (Test-Path $d)) { New-Item -ItemType Directory -Path $d | Out-Null }
}
# config 폴더에는 비밀이 들어가므로 Administrators·SYSTEM만 읽게 한다
icacls "$Root\config" /inheritance:r /grant:r 'Administrators:(OI)(CI)F' 'SYSTEM:(OI)(CI)F' | Out-Null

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
Write-Host "등록 완료: $TaskName ($Java $taskArgs)"
Write-Host '첫 배포 전에는 app.jar가 없으므로 작업을 시작하지 않습니다. deploy-backend 워크플로우로 첫 배포를 하세요.'
