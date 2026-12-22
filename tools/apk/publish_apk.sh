#!/usr/bin/env bash
# APK 를 저장소의 apk 브랜치에 올린다 (강제 밀기 없음, 예전 파일은 그대로 둔다). 비밀 값은 읽지도 찍지도 않는다.
#   tools/apk/publish_apk.sh dist/BloodNocturnePlus.apk BloodNocturnePlus latestplus.json com.bloodnocturne.plus note.txt [이미 낸 가장 큰 versionCode]
#   → BloodNocturnePlus-<versionName>-<versionCode>.apk · .sha256.txt · latestplus.json 커밋 → 밀기 → 원격에서 다시 받아 SHA-256 대조
set -euo pipefail
REPO="$(cd "$(dirname "$0")/../.." && pwd)"; APK="$1"; NAME="$2"; JSON="$3"; APPID="$4"; NOTE="$5"; OLD="${6:-0}"
BT="${ANDROID_HOME:-/root/android-sdk}/build-tools/${BUILD_TOOLS:-34.0.0}"; W="$(mktemp -d /dev/shm/apkpub.XXXX)"; trap 'rm -rf "$W"' EXIT
BADGE="$("$BT/aapt2" dump badging "$APK" 2>/dev/null || true)"; BADGE="${BADGE%%$'\n'*}"   # (head 로 자르면 pipefail 에 걸린다)
ID="$(sed -n "s/^package: name='\([^']*\)'.*/\1/p" <<<"$BADGE")"; VC="$(sed -n "s/.*versionCode='\([0-9]*\)'.*/\1/p" <<<"$BADGE")"; VN="$(sed -n "s/.*versionName='\([^']*\)'.*/\1/p" <<<"$BADGE")"
[[ "$ID" == "$APPID" ]] || { echo "패키지가 다르다: $ID"; exit 1; }
(( VC > OLD )) || { echo "versionCode $VC 가 이미 낸 $OLD 보다 크지 않다"; exit 1; }
SHA="$(sha256sum "$APK" | cut -d' ' -f1)"; SIZE="$(stat -c %s "$APK")"; (( SIZE < 100000000 )) || { echo "GitHub 한도(100 MB)를 넘는다: $SIZE"; exit 1; }
CERT="$("$BT/apksigner" verify --print-certs "$APK" 2>/dev/null | sed -n 's/.*certificate SHA-256 digest: //p')"; CERT="${CERT%%$'\n'*}"
F="$NAME-$VN-$VC.apk"; echo "올릴 것: $F · $SIZE 바이트 · sha256 $SHA"
URL="$(git -C "$REPO" remote get-url origin)"
git clone -q --depth 1 --branch apk --no-checkout "$URL" "$W/r"; cd "$W/r"; git reset -q   # 색인만 (예전 APK 를 풀지 않는다)
git read-tree HEAD
git config user.name "$(git -C "$REPO" config user.name || echo Claude)"; git config user.email "$(git -C "$REPO" config user.email || echo noreply@anthropic.com)"
cp "$APK" "$F" 2>/dev/null || cp "$REPO/$APK" "$F"; printf '%s  %s\n' "$SHA" "$F" >"$F.sha256.txt"
VN="$VN" VC="$VC" SHA="$SHA" SIZE="$SIZE" CERT="$CERT" APPID="$APPID" F="$F" WEB="$REPO/dist/web/build-info.js" NOTE_FILE="$NOTE" python3 -I - "$JSON" <<'PY'
import json,os,sys,re,datetime
e=os.environ; web={}
try:
    b=json.loads(re.search(r'\{.*\}',open(e['WEB'],encoding='utf-8').read(),re.S).group(0)); web={'buildHash':b.get('hash'),'version':b.get('version')}
except Exception: pass
json.dump({'versionName':e['VN'],'versionCode':int(e['VC']),'sha256':e['SHA'],'bytes':int(e['SIZE']),'url':'downloads/'+e['F'],'built':datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),'signingCertSha256':e['CERT'],'appId':e['APPID'],'note':open(e['NOTE_FILE'],encoding='utf-8').read().strip(),'web':web},open(sys.argv[1],'w',encoding='utf-8'),ensure_ascii=False,indent=1)
PY
git add -- "$F" "$F.sha256.txt" "$JSON"
git commit -q -m "$NAME $VC"
for i in 1 2 3 4; do git push -q origin HEAD:apk && break || sleep $((2**i)); done
git -C "$REPO" fetch -q --depth 1 origin apk
R="$(git -C "$REPO" show FETCH_HEAD:"$F" | sha256sum | cut -d' ' -f1)"
echo "원격 sha: $R"; echo "로컬 sha: $SHA"; [[ "$R" == "$SHA" ]] || { echo "원격 파일이 다르다"; exit 1; }
git -C "$REPO" ls-tree --name-only FETCH_HEAD
echo "링크: https://github.com/wanirani/game/raw/apk/$F"
