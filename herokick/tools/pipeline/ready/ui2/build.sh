#!/bin/sh
# 한 파일로 묶는다: file:// 에서도 바로 열린다
cd "$(dirname "$0")" && cat data.js src/kit.js src/s_main.js src/s_match.js src/s_modes.js src/keys_core.js src/s_career.js src/s_hud.js src/app.js > bundle.js && node --check bundle.js && echo built $(wc -c < bundle.js)
