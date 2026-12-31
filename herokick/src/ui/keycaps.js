// src/ui/keycaps.js — 단추 안내용 이름 (S5). 경기 HUD(ui/hudhelp.js) · 조작법 화면 몸통(ui/screens/help_body.js) 만 들여온다 —
//# allFunctionsCalledOnLoad
// 타이틀까지의 길에는 없다. 배치 자체는 core/input.js 의 defaultBindings.

/** standard 배치 패드 단추 번호 → 화면에 그릴 이름 (엑스박스 배치. HUD 안내 · 조작법 화면) */
export const PAD_GLYPHS = Object.freeze({ 0: 'A', 1: 'B', 2: 'X', 3: 'Y', 4: 'LB', 5: 'RB', 6: 'LT', 7: 'RT', 8: 'Back', 9: 'Start', 12: '', 13: '', 14: '', 15: '' });

/** KeyboardEvent.code → 키 모자에 쓸 짧은 이름 (KeyS → S, ShiftLeft → Shift, Space → Space). 방향키는 '' (글꼴에 화살표가 없다 — 쓰는 쪽이 '방향키' 로) */
export function keyCapName(code) {
  if (typeof code !== 'string' || !code) return '';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Arrow')) return '';
  if (code.startsWith('Shift')) return 'Shift';
  if (code.startsWith('Control')) return 'Ctrl';
  if (code.startsWith('Alt')) return 'Alt';
  if (code === 'Escape') return 'Esc';
  if (code === 'Space' || code === 'Enter' || code === 'Tab' || code === 'Backspace') return code;
  return code.replace(/^Numpad/, 'Num ');
}
