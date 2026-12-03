# EduHub 운영 런북 (스테이징)

장애가 났을 때 이 문서만 보고 따라 할 수 있게 쓴다. 증상으로 절을 찾고, 절 안의 순서를 그대로 따른다.
비밀 **값**은 이 문서에 절대 쓰지 않는다. 위치만 적는다.

## 증상 → 절
| 증상 | 절 |
|---|---|
| PR의 `backend`/`frontend` 체크가 빨간색이라 병합이 막힘 | [1. CI 실패](#1-ci-실패) |
| 백엔드를 스테이징에 올려야 함 / 배포 워크플로우가 실패 | [2. 백엔드 배포](#2-백엔드-배포) |
| 배포 뒤 API 오류·`/api/health` 실패·로그인 불가 | [3. 백엔드 롤백](#3-백엔드-롤백) |
| 화면이 하얗다·"화면을 불러오지 못했습니다"·원격 앱 로드 실패 | [4. 프론트 롤백](#4-프론트-롤백) |
| 롤백 워크플로우도 실패 / 앱이 아예 안 뜸 | [5. 백엔드 수동 복구](#5-백엔드-수동-복구) |
| 비밀 유출 의심·JWT 키 교체·DB 비밀번호 변경 | [6. 비밀 교체](#6-비밀-교체) |
| 배포 잡이 `Waiting for a runner`에서 멈춤 / PC 재설치 | [7. runner·작업 등록 복구](#7-runner작업-등록-복구) |

## 위치 한눈에 보기
| 무엇 | 어디 |
|---|---|
| 백엔드 실행 폴더 | 스테이징 PC `C:\eduhub` (`app.jar`, `releases\`, `logs\eduhub.log`) |
| 버전 기록 | `C:\eduhub\current.txt`, `previous.txt`, `broken.txt` (jar 이름 `eduhub-<SHA12>.jar`) |
| 백엔드 설정(비밀 포함) | `C:\eduhub\config\application.properties` (직전 설정 `.prev`). 관리자·SYSTEM만 읽기 |
| 백엔드 실행 작업 | 작업 스케줄러 `EduHubBackend` (SYSTEM, 부팅 시 시작) |
| 화면 폴더 | staging Environment 변수 `EDUHUB_WEB_ROOT` 가 가리키는 폴더 (`shell\`, `mfe\course\`, `mfe\enrollment\`, 각 `.prev`/`.broken`) |
| 비밀 원본 | GitHub → Settings → Environments → `staging` → Environment secrets (`DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `EDUHUB_JWT_SECRET`) |
| 워크플로우 | `.github/workflows/ci.yml`, `deploy-backend.yml`, `deploy-frontend.yml` |
| 스크립트 | `scripts\deploy-backend.ps1`, `register-backend-task.ps1`, `new-jwt-secret.ps1`, `deploy-frontend.ps1`, `changed-frontend-apps.sh` |

PC에서 스크립트를 직접 돌릴 때는 **관리자 PowerShell**에서, 저장소 체크아웃(runner 작업 폴더 `<runner 설치 폴더>\_work\test123\test123` 또는 별도 clone)의 루트에서 실행한다.

---

## 1. CI 실패
- **언제:** PR의 필수 체크 `backend` 또는 `frontend`가 실패
- **누가·어디서:** PR 작성자, GitHub PR 화면 → Checks → 실패한 잡 로그
- **명령:** 로컬에서 같은 명령으로 재현한다
  ```powershell
  cd backend; ./gradlew spotlessCheck test jacocoTestCoverageVerification
  ```
  ```powershell
  cd frontend; npm ci; npm run lint; npm test; npm run build
  ```
  - `spotlessCheck` 실패 → `./gradlew spotlessApply` 후 커밋
  - `jacocoTestCoverageVerification` 실패 → 리포트 `backend\build\reports\jacoco\test\html\index.html`에서 70% 미만 서비스의 테스트를 보강
- **확인:** 다시 push한 뒤 두 체크가 초록색
- **실패하면:** 로컬은 통과하는데 CI만 실패하면 버전 차이를 먼저 본다 (CI: Java 11 temurin, Node 22, PostgreSQL 16 서비스 컨테이너)
- **롤백 후 반드시:** 해당 없음. **금지:** `-x test`, `continue-on-error`, 커버리지 기준 낮추기, 필수 체크 해제

## 2. 백엔드 배포
- **언제:** main에 병합된 백엔드 변경을 스테이징에 올릴 때
- **누가·어디서:** 배포 담당자가 GitHub → Actions → `Deploy backend (staging)` → Run workflow (branch `main`), staging 승인자가 Review deployments에서 승인
- **명령:** 입력 `rollback` 끄고 `version` 비움 → 이 커밋을 빌드해 배포
- **확인:** 잡 로그 마지막 줄 `배포 완료: eduhub-<SHA12>.jar`, PC에서
  ```powershell
  Invoke-WebRequest http://localhost:8081/api/health -UseBasicParsing; Get-Content C:\eduhub\current.txt
  ```
- **실패하면:**
  - `환경 변수가 없습니다` → 6절 위치의 시크릿 이름 확인. 앱은 멈추지 않았다
  - `헬스 체크 실패 … 이전 버전으로 복구합니다` → 스크립트가 이전 jar·설정으로 이미 자동 복구함. `broken.txt`의 버전과 `logs\eduhub.log`로 원인 조사
  - `복구도 실패` → 5절
- **롤백 후 반드시:** 원인 이슈를 만들고 `broken.txt`의 버전을 적는다. 고친 커밋을 다시 배포해 `current.txt`가 새 버전이 되게 한다

## 3. 백엔드 롤백
- **언제:** 배포는 성공(헬스 OK)했지만 기능 오류가 있어 직전 버전으로 돌아가야 할 때
- **누가·어디서:** 배포 담당자, Actions → `Deploy backend (staging)` → Run workflow
- **명령:**
  - 직전 버전으로: 입력 `rollback` 체크 (jar는 `previous.txt`, 설정은 `config\application.properties.prev`)
  - 특정 보관 버전으로: `version`에 SHA 앞 12자리 (`C:\eduhub\releases`에 있는 최근 5개만 가능, 설정은 현재 시크릿으로 새로 씀)
  - Actions를 쓸 수 없으면 PC에서 직접:
    ```powershell
    .\scripts\deploy-backend.ps1 -Rollback
    ```
- **확인:** `롤백 완료: <이전> -> <대상>`, `/api/health` 200, `current.txt`가 대상 버전
- **실패하면:** `되돌릴 직전 버전이 없습니다` → `version` 입력으로 releases의 다른 버전 지정. 그래도 안 되면 5절
- **롤백 후 반드시:** `previous.txt`가 비워지므로 **연속 롤백은 불가**하다. 원인 이슈를 만들고, 고친 뒤 2절로 정상 배포한다. 설정을 되돌렸다면 현재 시크릿과 다를 수 있으니 재배포로 맞춘다

## 4. 프론트 롤백
- **언제:** 프론트 배포 뒤 화면이 깨짐
- **누가·어디서:** 배포 담당자, Actions → `Deploy frontend (staging)` → Run workflow
- **명령:** `apps`에서 문제 앱(모르면 `all`) 선택, `rollback` 체크. 워크플로우가 shell을 먼저, remote를 나중에 되돌린다
  - PC에서 직접 (shell 먼저):
    ```powershell
    .\scripts\deploy-frontend.ps1 -App shell -WebRoot <EDUHUB_WEB_ROOT> -Rollback
    ```
    ```powershell
    .\scripts\deploy-frontend.ps1 -App course-mfe -WebRoot <EDUHUB_WEB_ROOT> -Rollback
    ```
- **확인:** 브라우저 강력 새로고침(Ctrl+F5)으로 화면 확인, 화면 폴더에 `shell\index.html`, `mfe\course\remoteEntry.js`, `mfe\enrollment\remoteEntry.js` 존재
- **실패하면:** `되돌릴 이전 버전이 없습니다` → 한 단계(`.prev`)만 보관된다. 정상이던 커밋으로 `apps` 선택 후 rollback 없이 다시 배포(해당 커밋을 main에 revert PR로 올려 자동 배포)
- **롤백 후 반드시:** 문제 버전은 `<앱 폴더>.broken`에 남아 있다. 원인 조사 뒤 지운다. `.prev`가 소모됐으니 다음 배포 전까지는 다시 롤백할 수 없다

## 5. 백엔드 수동 복구
- **언제:** 롤백도 실패, 또는 `EduHubBackend`가 계속 죽음
- **누가·어디서:** 스테이징 PC 관리자, 관리자 PowerShell
- **명령:**
  ```powershell
  Get-ScheduledTask EduHubBackend | Select-Object State; Get-Content C:\eduhub\logs\eduhub.log -Tail 100
  ```
  ```powershell
  Get-Content C:\eduhub\current.txt, C:\eduhub\previous.txt, C:\eduhub\broken.txt; Get-ChildItem C:\eduhub\releases
  ```
  정상이던 jar와 설정을 골라 직접 교체:
  ```powershell
  Stop-ScheduledTask EduHubBackend; Copy-Item C:\eduhub\releases\eduhub-<SHA12>.jar C:\eduhub\app.jar -Force; Start-ScheduledTask EduHubBackend
  ```
  설정이 원인이면 `Copy-Item C:\eduhub\config\application.properties.prev C:\eduhub\config\application.properties -Force` 후 위 명령
- **확인:** `/api/health` 200
- **실패하면:** 로그의 첫 예외를 본다. DB 접속 오류면 PostgreSQL 서비스·`DB_URL` 확인, `EDUHUB_JWT_SECRET` 관련이면 6절
- **롤백 후 반드시:** `C:\eduhub\current.txt`를 직접 교체한 jar 이름으로 고친다 (안 고치면 다음 배포의 자동 복구가 엉뚱한 버전으로 간다). 원인 이슈 작성

## 6. 비밀 교체
- **언제:** 유출 의심, 담당자 퇴사, 정기 교체
- **누가·어디서:** 저장소 관리자(GitHub Environment), DB 관리자(비밀번호)
- **명령:**
  1. JWT 키 새로 만들기 (화면에만 출력됨, 파일·채팅에 붙이지 않는다)
     ```powershell
     .\scripts\new-jwt-secret.ps1
     ```
  2. GitHub → Settings → Environments → `staging` → 해당 시크릿 Update
  3. DB 비밀번호면 DB에서 먼저 바꾸고 `DB_PASSWORD` 갱신
  4. 2절로 재배포 (설정 파일은 배포 때만 새로 써진다)
- **확인:** 배포 성공, 로그인 동작. JWT 키를 바꾸면 기존 토큰은 모두 무효가 되어 사용자가 다시 로그인해야 한다
- **실패하면:** 헬스 실패 시 자동 복구로 **이전 비밀**의 설정이 돌아온다. DB 비밀번호를 이미 바꿨다면 시크릿 값을 다시 확인 후 재배포
- **롤백 후 반드시:** 유출이면 이전 값을 쓰는 곳이 남지 않았는지(로컬 `.env` 포함) 확인. 이 문서·이슈·PR에 값을 적지 않는다

## 7. runner·작업 등록 복구
- **언제:** 배포 잡이 `Waiting for a runner`, PC 재설치·교체
- **누가·어디서:** 스테이징 PC 관리자, GitHub → Settings → Actions → Runners
- **명령:**
  - runner가 Offline → PC에서 서비스 `actions.runner.*` 시작. 없으면 New self-hosted runner(Windows)로 재설치, 라벨 `eduhub-staging`, 서비스 계정은 작업 스케줄러를 제어할 수 있는 관리자
  - 작업 스케줄러 재등록 (JDK 11 경로에 맞춘다):
    ```powershell
    .\scripts\register-backend-task.ps1 -Java 'C:\Program Files\Zulu\zulu-11\bin\java.exe'
    ```
- **확인:** Runners 화면에서 Idle, `Get-ScheduledTask EduHubBackend` 존재. 이후 2절 배포가 끝까지 진행
- **실패하면:** 새 PC면 `C:\eduhub\releases`가 비어 있으므로 2절로 새로 빌드·배포한다 (`version` 입력 불가)
- **롤백 후 반드시:** Environment 변수 `EDUHUB_WEB_ROOT`와 nginx 화면 폴더 경로가 새 PC와 맞는지 확인하고 프론트를 `all`로 한 번 배포
