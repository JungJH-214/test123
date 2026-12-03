# scripts/new-jwt-secret.ps1 —JWT 서명 키(HS256용 32바이트 난수, Base64)를 만들어 화면에만 출력한다
# 사용: .\scripts\new-jwt-secret.ps1   → 출력값을 GitHub Environment(staging) 시크릿 EDUHUB_JWT_SECRET 에 붙여 넣는다
# 파일·클립보드·로그에 남기지 않는다. 키를 바꾸면 기존 로그인 토큰은 모두 무효가 된다
param([int]$Bytes = 32)
$ErrorActionPreference = 'Stop'
if ($Bytes -lt 32) { throw 'HS256 키는 32바이트 이상이어야 합니다.' }
$buf = New-Object byte[] $Bytes
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
try { $rng.GetBytes($buf) } finally { $rng.Dispose() }
[Convert]::ToBase64String($buf)
