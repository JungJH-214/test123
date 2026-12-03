#!/usr/bin/env bash
# scripts/changed-frontend-apps.sh <base-sha> <head-sha>
# 두 커밋 사이에 바뀐 파일을 보고 배포할 프론트 앱 목록을 JSON 배열로 출력한다 (예: ["course-mfe","shell"])
# 순서는 항상 remote 앱 먼저, shell 마지막 (셸이 새 원격을 먼저 찾지 않게)
# base가 비었거나 0000...(브랜치 첫 push)이거나 저장소에 없으면 전체 앱을 배포한다
set -euo pipefail

ORDER=(course-mfe enrollment-mfe shell)
base="${1:-}"
head="${2:-HEAD}"

all() { printf '["course-mfe","enrollment-mfe","shell"]\n'; exit 0; }

if [[ -z "$base" || "$base" =~ ^0+$ ]] || ! git cat-file -e "${base}^{commit}" 2>/dev/null; then
  all
fi

declare -A pick=()
while IFS= read -r f; do
  case "$f" in
    frontend/apps/*/*)
      app="${f#frontend/apps/}"; app="${app%%/*}"
      pick["$app"]=1 ;;
    frontend/packages/*|frontend/package.json|frontend/package-lock.json|frontend/tsconfig*.json)
      all ;;
    .github/workflows/deploy-frontend.yml|scripts/deploy-frontend.ps1|scripts/changed-frontend-apps.sh)
      all ;;
  esac
done < <(git diff --name-only "$base" "$head")

out=()
for app in "${ORDER[@]}"; do
  [[ -n "${pick[$app]:-}" ]] && out+=("\"$app\"")
done
(IFS=,; printf '[%s]\n' "${out[*]:-}")
