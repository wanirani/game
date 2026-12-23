#!/bin/bash
# AUDIT (3D 2장, 5차): 2장 「장미 수녀원」을 증명하는 한 줄. 12분 안에 끝난다 (처리 장치 4개, 다른 일이 없을 때).
#   bash tools/v2/chapter4_chain.sh <결과 폴더> [sera|cut]        둘째 말이 없으면 나무의 기본값(storyhost.js PLAY_SERA)대로
# 결과: <폴더>/steps.txt (끝줄 「CHAPTER 2 OK」 또는 「CHAPTER 2 FAIL: …」, 실패면 exit 1), 단계별 기록은 그 옆의 <단계>.log
# 세 줄이 나란히 돈다 — 브라우저 둘, node 하나:
#   하나: 이야기의 모든 줄을 화면에서 (길 A) -> 줄 한가운데서 앱을 닫았다 열기      둘: 나무 숲길 · 종을 다르게 치고 집에 가기 · 홀로 선 세 줄 -> 신부가 기억하는 것 -> 1장을 마친 저장
#   셋: 이야기 자료 · 설계서와 표 · 규칙 · 가는 길 · 신부와 무리들의 저울
# 줄의 목록은 tools/v2/fixtures/chapter4_rows.json: 한 줄이라도 화면에서 돌지 않았으면 「rows」 가 실패한다.
# 출시 묶음에 거는 법 (tools/v2/release/chain.mjs, 'page', 무게 4):  add('chapter4', 'page', 4, 1500, () => ['bash', T + 'chapter4_chain.sh', S('chapter4')]);
cd "$(dirname "$0")/../.." || exit 2
O=${1:?결과 폴더}; W=${2:-}; rm -rf "$O"; mkdir -p "$O"; : > "$O/steps.txt"; T0=$(date +%s); export TMPDIR=${TMPDIR:-/dev/shm}
P=(); [ "$W" = sera ] && P=(--sera 1); [ "$W" = cut ] && P=(--cut 1)
# ONLY="beats rows": 이 단계들만 (고친 곳만 다시 볼 때; 끝줄은 그래도 「all」 이 아니라고 말한다)
run() { local n=$1 lim=$2 t=$(date +%s) x; shift 2; [ -n "$ONLY" ] && [[ " $ONLY " != *" $n "* ]] && return; timeout "$lim" "$@" > "$O/$n.log" 2>&1; x=$?; echo "$(date -u +%H:%M:%S) $([ $x = 0 ] && echo 'OK  ' || echo FAIL) $n exit=$x $(( $(date +%s) - t ))s $(tail -n 1 "$O/$n.log" | cut -c1-260)" | tee -a "$O/steps.txt"; }
page1() {
  run beats 420 node tools/v2/chapter4_beats.mjs --out "$O/a" "${P[@]}"
  run states 480 node tools/v2/chapter4_states.mjs --saves "$O/a/saves" --only ev4_candles_lit,ev4_bride_face,ev4_anchor_home,chain --out "$O/states"
}
page2() {
  run wood 420 node tools/v2/chapter4_beats.mjs --out "$O/b" --wood 1 "${P[@]}"
  run late 420 node tools/v2/chapter4_beats.mjs --out "$O/b" --stray 'home by another bell' "${P[@]}"
  run loose 240 node tools/v2/chapter4_rows.mjs --loose "$O/b"
  run bride 300 node tools/v2/bride_states.mjs --out "$O/bride"
  run saves 420 node tools/v2/piece2_saves_check.mjs --only b_dismissed --out "$O/saves"
}
nodes() {
  run story 120 node tools/v2/story_check.mjs --piece 2 --strict
  run sheet 60 node tools/v2/piece2_sheet_check.mjs
  run tables 60 node tools/v2/piece2_tables.mjs --check
  run rules 400 node tools/v2/play_rules_test.mjs
  run reach 400 node tools/v2/chapter_reach.mjs
  run meter 500 node tools/v2/balance3d.mjs --piece 2 --mode fights --seeds 6 --revive --jobs 1 --gate 1
}
# SOLO=1: one browser at a time (while other lanes work on the same machine); then it takes about twice as long
if [ -n "$SOLO" ]; then { page1; page2; } & else page1 & a=$!; page2 & fi; b=$!; nodes & c=$!; wait $a $b $c
N=beats,wood,loose,stray7; [ -n "$ONLY" ] && N=$(for q in $ONLY; do case $q in beats|wood|loose) echo -n "$q,";; late) echo -n stray7,;; esac; done)
run rows 60 node tools/v2/chapter4_rows.mjs --check "$O" --need "$N"
F=$(grep ' FAIL ' "$O/steps.txt" | awk '{print $3}' | tr '\n' ' '); n=$(grep -c ' exit=' "$O/steps.txt"); s=$(( $(date +%s) - T0 ))
W=14; [ -n "$ONLY" ] && W=$(echo $ONLY | wc -w); [ "$n" = "$W" ] || F="$F(only $n of $W steps ended) "
if [ -z "$F" ]; then echo "CHAPTER 2 OK · $n of 14 steps · ${s} s" | tee -a "$O/steps.txt"; exit 0; fi
echo "CHAPTER 2 FAIL: $F· ${s} s" | tee -a "$O/steps.txt"; exit 1
