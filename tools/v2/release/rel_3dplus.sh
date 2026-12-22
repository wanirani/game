#!/bin/bash
# 「블러드 녹턴 3D 개선판」(com.bloodnocturne.plus3d, 2026-12-22 부터) 빌드 — rel_3d.sh 와 같은 차례, 변형만 APP_VARIANT=plus3d.
# 얼린 나무(예: git worktree add --detach <폴더> <커밋>)에서도 돌릴 수 있다: 그 폴더의 tools/v2/release/rel_3dplus.sh 를 부르면 된다.
#   먼저 그 폴더에 node_modules 와 tools/android/plus/ (서명 키, git 에 없음)를 링크로 걸어 둘 것.
#   bash tools/v2/release/rel_3dplus.sh [기록 폴더]      결과: <폴더>/steps.txt (끝줄 ALLDONE) · probe.log
# 서명 키는 읽기만 한다 — 출력하지도, 저장소에 넣지도 않는다.
cd "$(dirname "$0")/../../.." || exit 2
export TMPDIR=/dev/shm APP_VARIANT=plus3d
L=${1:-/tmp/claude-0/v3d/rel}
mkdir -p "$L"
: > "$L/steps.txt"
step() { echo "== $(date -u +%H:%M:%S) $1" >> "$L/steps.txt"; }
step "head $(git rev-parse --short HEAD) dirty=$(git status --porcelain | wc -l)"
step "check-key"; tools/apk/build_apk.sh --check-key > "$L/checkkey.log" 2>&1; echo "exit=$?" >> "$L/steps.txt"
step "web3d"; node tools/deploy/build_web.mjs --target 3d > "$L/web3d.log" 2>&1; echo "exit=$?" >> "$L/steps.txt"
step "target_check 3d"; node tools/deploy/target_check.mjs --dir dist/web3d --scenes v2b,v2c,v2bench,v2a > "$L/tc3d.log" 2>&1; echo "exit=$?" >> "$L/steps.txt"
step "apk 3d plus"; tools/apk/build_apk.sh --verify > "$L/apk3d.log" 2>&1; echo "exit=$?" >> "$L/steps.txt"
step "dist_boot v2g"; node tools/v2/dist_boot_check.mjs --dir dist/web3d --scenes v2g > "$L/boot.log" 2>&1; echo "exit=$?" >> "$L/steps.txt"
step "head-after $(git rev-parse --short HEAD) dirty=$(git status --porcelain | wc -l)"
{ echo "audio files: $(ls dist/web3d/assets/v2/audio | wc -l)"; ls -la dist/BloodNocturne3DPlus.apk; sha256sum dist/BloodNocturne3DPlus.apk; cat dist/web3d/build-info.js; } > "$L/probe.log" 2>&1
step "ALLDONE"
