// tools/android/host.js — 앱이 게임에 건네는 것은 globalThis.HK_HOST 하나다 (docs/ANDROID.md). 담당 core.
// build.mjs 가 index.html 의 맨 앞에 넣는다: 게임이 저장을 읽기 전에 돈다. 웹 판과 한 파일 판에는 들어가지 않으므로 거기서는 HK_HOST 가 없다.
//   HK_HOST = { name 'android', version, text { 열쇠: 앱에서만 다른 글 }, boot { bootguard 의 글 },
//               save({ filename, data }) → Promise<{ name, said }>, asks 시스템의 창이 묻는가, quit(), back 게임이 넣는 함수(core/main 의 wireHost) }
(() => {
  const N = globalThis.HKNative;
  if (!N) return;

  // ── 저장의 사본: localStorage 는 몇 초 뒤에야 디스크에 적힌다. herokick.* 에 적고 지우는 것을 그 자리에서 앱의 파일에도 적는다 ──
  // 앱의 파일이 새 번호를 주고, 웹 화면은 그 번호를 hkhost.seq 에 적어 둔다. 어느 쪽이 새것인지는 번호가 말한다. 사본을 못 적으면 저장도 못 한 것으로 한다: 옛 값으로 되돌리고 오류를 낸다
  const SEQ = 'hkhost.seq', PRE = 'herokick.', mine = (k) => k.startsWith(PRE) && !k.endsWith('__probe');
  let ls = null;
  try { ls = globalThis.localStorage; } catch { /* 저장소가 막혔다: 게임이 스스로 알린다 */ }
  if (ls) {
    const P = Storage.prototype, get = P.getItem, set = P.setItem, del = P.removeItem;
    let seq = {};
    try { seq = JSON.parse(get.call(ls, SEQ)) || {}; } catch { /* 처음이다 */ }
    const note = () => { try { set.call(ls, SEQ, JSON.stringify(seq)); } catch { /* 번호는 다음에 맞는다: 앱의 것이 새것으로 보일 뿐이다 */ } };
    try {
      const there = Object.fromEntries(N.saves().split('\n').filter(Boolean).map((l) => { const [n, gone, ...k] = l.split(' '); return [k.join(' '), [+n, +gone]]; })), keys = new Set(Object.keys(there));
      for (let i = 0; i < ls.length; i++) { const k = ls.key(i); if (mine(k)) keys.add(k); }
      for (const k of keys) {
        const [n = 0, gone = 0] = there[k] || [], m = seq[k] || 0, has = get.call(ls, k) !== null;
        if (n > m || (n && !gone && !has)) {                                // 앱의 것이 새것이거나 여기에는 없다 → 되살린다
          const v = gone ? null : N.saveRead(k);
          if (gone) del.call(ls, k); else if (v === null) continue; else set.call(ls, k, v);
          seq[k] = n;
        } else if (has && n < m || has && !n) seq[k] = N.saveWrite(k, get.call(ls, k), m) || m;      // 앱에 없거나 옛것이다 → 채워 둔다
      }
      note();
    } catch (e) { console.warn('[hk:host] saves: ' + (e && e.message)); }

    const full = () => { throw new DOMException('the save could not be written', 'QuotaExceededError'); };
    P.setItem = function (k, v) {
      k = String(k); v = String(v);
      if (this !== ls || !mine(k)) { set.call(this, k, v); return; }
      const was = get.call(ls, k);
      set.call(ls, k, v);
      const n = N.saveWrite(k, v, seq[k] || 0);
      if (!n) { if (was === null) del.call(ls, k); else set.call(ls, k, was); full(); }
      seq[k] = n; note();
    };
    P.removeItem = function (k) {
      k = String(k);
      if (this === ls && mine(k) && get.call(ls, k) !== null) { const n = N.saveDrop(k, seq[k] || 0); if (!n) full(); seq[k] = n; }
      del.call(this, k);
      if (this === ls && mine(k)) note();
    };
  }

  // ── 저장 파일 ──
  let last = 0;
  const waits = new Map();
  const save = ({ filename, data }) => new Promise((ok, no) => { waits.set(++last, [ok, no]); N.saveFile(last, String(filename), String(data)); });

  const ver = N.version();
  globalThis.HK_HOST = {
    name: 'android', version: ver, asks: N.asks(), save, back: null,
    quit: () => N.quit(),
    /** 앱의 답: 진짜 이름과 어디에 넣었는지, 아니면 까닭 */
    done(id, name, said, why) { const w = waits.get(id); waits.delete(id); if (!w) return; if (name === null) w[1](Object.assign(new Error(why), { code: why })); else w[0]({ name, said }); },
    // 앱에서만 다른 말: 인터넷도 브라우저도 창도 없다. 게임 글꼴에 '앱' 자가 없으므로 '게임' 이라고 적는다
    text: {
      'about.ver': `버전 ${ver}, 안드로이드에 설치한 게임`,
      'about.save.1': '기록과 선수 이름은 이 기기에 저장됩니다. 기기의 백업을 켜 두면 그 백업에도 담깁니다.',
      'about.save.2': '게임을 지우면 기록도 지워집니다. 그 전에 설정의 저장하기에서 저장 파일을 받아 주세요.',
      'career.keep.why': '게임을 새 버전으로 바꿔도 기록은 그대로 있습니다. 게임을 지우거나 다른 기기에서 이어 하려면 저장 파일을 받아 두세요. 불러오기에서 이 파일을 고르면 됩니다.',
      'career.save.write': '저장하지 못했습니다. 잠시 뒤에 다시 해 주세요',
      'error.lost.body': '게임 파일을 읽지 못했습니다. 다시 불러와 주세요.',
    },
    boot: {
      lost: ['불러오지 못했어요', '게임 파일을 읽지 못했습니다. 다시 불러와 주세요.'],
      slow: ['오래 걸리고 있어요', '조금 더 기다려 주세요. 그래도 그대로면 다시 불러와 주세요.'],
      nogl: ['3D 화면을 열 수 없어요', 'Play 스토어에서 Android System WebView와 Chrome을 업데이트한 뒤 다시 열어 주세요.'],
    },
  };

  // ── 껍데기에게 알리는 것 ──
  document.addEventListener('contextmenu', (ev) => { if (!/^(INPUT|TEXTAREA)$/.test(ev.target.tagName)) ev.preventDefault(); }, true);      // 길게 눌러도 그림 · 글의 차림표가 뜨지 않는다. 글 쓰는 칸은 붙여 넣기 때문에 둔다
  document.addEventListener('dragstart', (ev) => ev.preventDefault(), true);
  document.addEventListener('focusin', (ev) => { if (/^(INPUT|TEXTAREA)$/.test(ev.target.tagName)) N.typing(); }, true);
  const look = () => {                                              // 게임의 첫 화면이나 안내가 나왔으면 앱의 제목 그림을 걷는다
    const s = document.getElementById('hk-screens'), y = document.getElementById('hk-system');
    if ((s && s.childElementCount) || (y && y.querySelector('.hk-overlay'))) requestAnimationFrame(() => requestAnimationFrame(() => N.shown()));
    else setTimeout(look, 50);
  };
  look();
})();
