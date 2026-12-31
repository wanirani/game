// src/core/bootguard.js — 첫 화면이 뜨기 전의 안내 (ARCHITECTURE 17.5절). 담당 core.
//# allFunctionsCalledOnLoad
// 모듈이 아니다: index.html 이 main.js 보다 먼저 <script defer> 로 건다. 다른 파일이 하나도 오지 않아도 혼자 돌아야 하므로 아무것도 들여오지 않고, 글자도 여기 둔다.
//   #hk-boot 의 '불러오는 중이에요' 는 index.html 에 있다 (css/base.css 가 data-hk="loading" 동안만 보인다). 여기서는
//   1. 모듈을 받지 못하면(script 의 error)            '불러오지 못했어요' 와 다시 불러오기
//   2. 새로 온 파일이 WAIT 동안 하나도 없으면          '오래 걸리고 있어요' 와 다시 불러오기 (뒤늦게 뜨면 스스로 지운다)
//   3. window.hkBoot.fail(까닭, 자세한 글)            ui 가 없을 때의 오류 화면 — core/debug.js 의 showError 가 부른다. 까닭: 'lost' | 'slow' | 'nogl'
(function () {
  var WAIT = 25000, TICK = 500;
  var TEXT = {
    lost: ['불러오지 못했어요', '인터넷 연결을 확인하고 다시 불러와 주세요.'],
    slow: ['오래 걸리고 있어요', '인터넷 연결을 확인해 주세요. 조금 더 기다려도 됩니다.'],
    nogl: ['3D 화면을 열 수 없어요', '이 기기나 브라우저에서는 게임을 열 수 없어요. 다른 브라우저로 열어 주세요.'],
  };
  if (window.HK_HOST && window.HK_HOST.boot) TEXT = window.HK_HOST.boot;      // 설치하는 앱의 말 (tools/android/host.js)
  var AGAIN = '다시 불러오기';
  var veil = null, why = '', files = 0, seen = -1, quiet = 0, timer = 0;

  function state() { return document.documentElement.dataset.hk; }
  function add(tag, cls, host, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    host.appendChild(e);
    return e;
  }
  function line(on) { var e = document.getElementById('hk-boot'); if (e) e.hidden = !on; }
  function clear() { if (veil) veil.remove(); veil = null; why = ''; line(true); }

  function fail(kind, detail) {
    var host = document.getElementById('hk-system') || document.body, text = TEXT[kind] || TEXT.lost;
    if (!host || (why && why !== 'slow')) return;                 // 처음 알린 까닭이 남는다. '오래' 만 더 분명한 것으로 바뀐다
    clear();
    why = kind;
    line(false);
    veil = add('div', 'hk-overlay hk-fault', host);
    var box = add('div', 'hk-error', veil), b;
    add('b', '', box, text[0]);
    add('p', '', box, text[1]);
    if (detail && window.console) console.warn('[hk:boot] ' + detail);     // 영어 줄과 안쪽 주소는 사람에게 보이지 않는다
    b = add('button', 'hk-overlay-button', box, AGAIN);
    b.type = 'button';
    b.addEventListener('click', function () { location.reload(); });
  }

  function look() {
    if (state() !== 'loading') {
      clearInterval(timer);
      if (why === 'slow') clear();
      return;
    }
    if (files !== seen || document.hidden || document.getElementById('hk-onefile')) { seen = files; quiet = 0; if (why === 'slow') clear(); return; }      // hk-onefile = 파일 하나로 묶은 판이 제 덮개 밑에서 풀리는 중
    quiet += TICK;
    if (quiet >= WAIT) fail('slow');
  }

  window.addEventListener('error', function (ev) {                // 받지 못한 파일의 error 는 위로 퍼지지 않는다: 잡아 두기(capture)로 듣는다
    var t = ev.target;
    if (t && t.tagName === 'SCRIPT' && state() === 'loading') fail('lost');
  }, true);
  try { new PerformanceObserver(function (list) { list.getEntries().forEach(function (e) { if (!/\.woff2/.test(e.name)) files += 1; }); }).observe({ type: 'resource', buffered: true }); timer = setInterval(look, TICK); } catch (e) { /* 글꼴은 세지 않는다: 이 안내가 뜨면서 부른다. 셀 수 없으면 2번만 하지 않는다 */ }
  window.hkBoot = { fail: fail };
})();
