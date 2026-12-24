// 환경 키트 — 바닥 스티커 그림 8종 (코드로 그린다). docs/v2/ENV_KIT.md §12
// 되풀이 무늬를 깨는 싼 방법: 텍스처를 키우지 않고, 바닥에 반투명 얼룩을 드문드문 붙인다 (동적 묶음 1회에 같이 그려진다).
//   drawDecalSprites(ctx, ox, oy) → { 이름: [px, py] }  (칸 128², 4 × 2 줄 = 528 × 264 px)
//   이름: moss 이끼 · puddle 물웅덩이 · stain 때 · crack 금 · scorch 그을음 · ash 재 · leaves 낙엽 · straw 짚
export const DECAL_ALPHA = { moss: 0.8, puddle: 0.95, stain: 0.6, crack: 0.42, scorch: 0.8, ash: 0.6, leaves: 0.9, straw: 0.85 };
export const DECAL_NAMES = ['moss', 'puddle', 'stain', 'crack', 'scorch', 'ash', 'leaves', 'straw'];
export function drawDecalSprites(x, ox, oy) {
  const R = (seed) => { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };
  const blob = (cx, cy, n, r0, col, seed, a0 = 0.5, spread = 40) => {   // 불규칙한 얼룩: 작은 부드러운 원 여러 개
    const r = R(seed);
    for (let i = 0; i < n; i++) {
      const a = r() * 6.283, d = Math.sqrt(r()) * spread, px = cx + Math.cos(a) * d, py = cy + Math.sin(a) * d * 0.9, rr = r0 * (0.5 + r());
      const g = x.createRadialGradient(px, py, 0, px, py, rr); g.addColorStop(0, col.replace('A', String(a0 * (0.5 + 0.5 * r())))); g.addColorStop(1, col.replace('A', '0'));
      x.fillStyle = g; x.fillRect(px - rr, py - rr, rr * 2, rr * 2);
    }
  };
  const out = {}, cell = (i, name, draw) => { const px = ox + (i % 4) * 132, py = oy + ((i / 4) | 0) * 132; x.save(); x.beginPath(); x.rect(px, py, 128, 128); x.clip(); draw(px + 64, py + 64); x.restore(); out[name] = [px, py]; };
  // GROUND (ENV_KIT 26): none of these may read as a lost shadow - no soft oval; small dabs with gaps, an irregular outline
  cell(0, 'moss', (cx, cy) => {   // cushions of moss: many small dabs gathered in clumps, dark under, lit on top
    const r = R(7); for (let k = 0; k < 26; k++) { const a = r() * 6.283, d = Math.sqrt(r()) * 46, px = cx + Math.cos(a) * d, py = cy + Math.sin(a) * d * 0.9, w = 5 + 9 * r(); for (let i = 0; i < 14; i++) { const b = r() * 6.283, e = Math.sqrt(r()) * w, q = 1.6 + 2.2 * r(); x.fillStyle = `rgba(48,66,34,${0.5 + 0.3 * r()})`; x.beginPath(); x.ellipse(px + Math.cos(b) * e, py + Math.sin(b) * e + 1.2, q, q * 0.8, 0, 0, 7); x.fill(); x.fillStyle = `rgba(${96 + 50 * r() | 0},${124 + 46 * r() | 0},${62 + 26 * r() | 0},0.75)`; x.beginPath(); x.ellipse(px + Math.cos(b) * e, py + Math.sin(b) * e, q * 0.8, q * 0.6, 0, 0, 7); x.fill(); } }
  });
  cell(1, 'puddle', (cx, cy) => {   // the surface of the water: a sheet of sky, half transparent over the wet stones (ground.js puddle), a crisp uneven waterline, brighter towards the far side (top)
    const line = (k) => { x.beginPath(); for (let i = 0; i <= 72; i++) { const a = i / 72 * 6.2832, r = k * (47 + 6 * Math.sin(2 * a + 0.6) + 5 * Math.sin(3 * a + 2.1) + 2.6 * Math.sin(5 * a + 4) + 1.3 * Math.sin(9 * a)); x[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * r, cy + Math.sin(a) * r); } x.closePath(); };
    line(1); x.save(); x.clip();
    const g = x.createLinearGradient(0, cy - 54, 0, cy + 54); g.addColorStop(0, 'rgba(206,216,240,0.62)'); g.addColorStop(0.3, 'rgba(150,164,198,0.4)'); g.addColorStop(0.7, 'rgba(84,96,128,0.22)'); g.addColorStop(1, 'rgba(60,70,100,0.12)'); x.fillStyle = g; x.fillRect(cx - 64, cy - 64, 128, 128);
    // what stands behind it hangs head down in the water: soft upright bars, light and dark, fading towards the viewer; then a few short glints lying across
    const r = R(11); for (let i = 0; i < 15; i++) { const px = cx - 52 + i * 7.4 + (r() - 0.5) * 6, w = 3 + 5 * r(), L = 40 + 50 * r(), dark = i % 3 === 1, c = dark ? '10,12,22' : '214,222,246', a = dark ? 0.3 : 0.1 + 0.26 * r(), G = x.createLinearGradient(0, cy - 56, 0, cy - 56 + L); G.addColorStop(0, `rgba(${c},${a})`); G.addColorStop(1, `rgba(${c},0)`); x.fillStyle = G; for (const k of [1, 0.55]) x.fillRect(px - w * k, cy - 56, w * 2 * k, L); }
    for (let i = 0; i < 9; i++) { x.fillStyle = `rgba(236,242,255,${0.2 + 0.4 * r()})`; x.beginPath(); x.ellipse(cx + (r() - 0.5) * 66, cy + (r() - 0.6) * 56, 1.5 + 4 * r(), 0.6 + 0.4 * r(), 0, 0, 7); x.fill(); }
    x.lineWidth = 2; line(0.99); x.strokeStyle = 'rgba(12,14,20,0.22)'; x.stroke(); x.restore();
    x.save(); x.beginPath(); x.rect(cx - 64, cy - 64, 128, 50); x.clip(); x.lineWidth = 1.1; line(0.94); x.strokeStyle = 'rgba(236,241,255,0.2)'; x.stroke(); x.restore();   // the far rim catches the sky
  });
  cell(2, 'stain', (cx, cy) => {   // trodden mud and old spills: blotches with gaps, flecks at the rim
    const r = R(17); for (let i = 0; i < 46; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 50, w = 3 + 8 * r(), px = cx + Math.cos(a) * d, py = cy + Math.sin(a) * d * 0.9; x.fillStyle = `rgba(${26 + 14 * r() | 0},${20 + 8 * r() | 0},14,${0.18 + 0.24 * r()})`; x.beginPath(); for (let k = 0; k <= 7; k++) { const b = k / 7 * 6.283, q = w * (0.6 + 0.6 * ((Math.sin(i * 3.1 + k % 7 * 2.3) + 1) / 2)); x[k ? 'lineTo' : 'moveTo'](px + Math.cos(b) * q * 1.3, py + Math.sin(b) * q * 0.8); } x.fill(); }
    for (let i = 0; i < 70; i++) { const a = r() * 6.283, d = 20 + 40 * r(); x.fillStyle = `rgba(20,15,12,${0.3 + 0.4 * r()})`; x.fillRect(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.9, 1 + 1.6 * r(), 1 + r()); }
  });
  cell(3, 'crack', (cx, cy) => {   // 갈라진 금: 가운데에서 뻗는 가지
    const r = R(23); x.lineCap = 'round';
    const walk = (px, py, a, len, w) => { x.strokeStyle = `rgba(6,6,10,${0.5 + 0.4 * r()})`; x.lineWidth = w; x.beginPath(); x.moveTo(px, py); for (let i = 0; i < len; i++) { a += (r() - 0.5) * 0.9; px += Math.cos(a) * 6; py += Math.sin(a) * 5; x.lineTo(px, py); if (w > 1.2 && r() < 0.22) { x.stroke(); walk(px, py, a + (r() < 0.5 ? 0.9 : -0.9), (len - i) >> 1, w * 0.6); x.strokeStyle = 'rgba(6,6,10,0.8)'; x.lineWidth = w; x.beginPath(); x.moveTo(px, py); } } x.stroke(); };
    for (let k = 0; k < 4; k++) walk(cx + (r() - 0.5) * 10, cy + (r() - 0.5) * 10, k * 1.6 + r(), 9, 2.4);
  });
  cell(4, 'scorch', (cx, cy) => { blob(cx, cy, 46, 26, 'rgba(0,0,0,A)', 31, 0.75, 34); blob(cx, cy, 30, 9, 'rgba(40,20,10,A)', 33, 0.6, 46); });
  cell(5, 'ash', (cx, cy) => {   // DRESS: ash that was blown together: thin grey dabs with gaps, dark crumbs of coal, pale flakes (a soft pale oval lay over boards and rails like a breath on the picture)
    const r = R(41); for (let i = 0; i < 74; i++) { const a = r() * 6.283, d = Math.pow(r(), 0.62) * 52, w = 1.6 + 5.4 * r() * (1 - d / 74), px = cx + Math.cos(a) * d, py = cy + Math.sin(a) * d * 0.9, c = 92 + 44 * r() | 0; x.fillStyle = `rgba(${c},${c - 5},${c - 9},${0.16 + 0.26 * r()})`; x.beginPath(); for (let k = 0; k <= 7; k++) { const b = k / 7 * 6.283, q = w * (0.55 + 0.65 * ((Math.sin(i * 2.7 + k % 7 * 2.1) + 1) / 2)); x[k ? 'lineTo' : 'moveTo'](px + Math.cos(b) * q * 1.5, py + Math.sin(b) * q * 0.7); } x.fill(); }
    for (let i = 0; i < 130; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 58, dark = i % 5 < 2, c = dark ? 24 : 128 + 60 * r() | 0; x.fillStyle = `rgba(${c},${c - 3},${c - 6},${dark ? 0.75 : 0.3 + 0.4 * r()})`; x.fillRect(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.9, 0.8 + 1.5 * r(), 0.7 + 0.9 * r()); }
  });
  cell(6, 'leaves', (cx, cy) => {   // fallen leaves: small, pointed, folded along the rib, each over its own dark edge
    const r = R(51); for (let i = 0; i < 64; i++) { const a = r() * 6.283, d = Math.pow(r(), 0.7) * 56, l = 3.2 + 2.6 * r(), w = l * (0.42 + 0.16 * r()), b = r() * 6.283; x.save(); x.translate(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.9); x.rotate(b);
      for (const [o, col] of [[0.8, 'rgba(14,9,6,0.55)'], [0, ['rgb(150,84,34)', 'rgb(126,100,40)', 'rgb(96,56,30)', 'rgb(170,120,44)', 'rgb(118,46,28)'][i % 5]]]) { x.fillStyle = col; x.beginPath(); x.moveTo(-l, o); x.quadraticCurveTo(0, o - w * 1.5, l, o); x.quadraticCurveTo(0, o + w * 1.5, -l, o); x.fill(); }
      x.fillStyle = 'rgba(0,0,0,0.22)'; x.beginPath(); x.moveTo(-l, 0); x.quadraticCurveTo(0, w * 1.5, l, 0); x.fill(); x.restore(); } });
  cell(7, 'straw', (cx, cy) => { const r = R(61); x.lineCap = 'round'; for (let i = 0; i < 90; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 50, px = cx + Math.cos(a) * d, py = cy + Math.sin(a) * d * 0.9, b = r() * 3.14, l = 6 + 9 * r(); x.strokeStyle = ['rgba(214,186,110,0.9)', 'rgba(170,140,80,0.9)', 'rgba(232,210,140,0.85)'][i % 3]; x.lineWidth = 1.4; x.beginPath(); x.moveTo(px - Math.cos(b) * l, py - Math.sin(b) * l * 0.8); x.lineTo(px + Math.cos(b) * l, py + Math.sin(b) * l * 0.8); x.stroke(); } });
  return out;
}
