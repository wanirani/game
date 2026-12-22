import { openEnv } from './qa/lib/server.mjs'; import { freeze } from './qa/lib/step.mjs'; import { VIEWPORTS } from './qa/lib/viewports.mjs';
const env = await openEnv();
for (const [st, rm] of (process.argv[2]||'s04:r1,s13:r4').split(',').map(x=>x.split(':'))) {
const s = await env.page({ ...VIEWPORTS.fold_open.context, deviceScaleFactor: 1 }, `index.html?scene=stage&stage=${st}&room=${rm}`, { settings: { quality: 'medium' } });
await s.page.waitForFunction(() => window.__game?.world?.player, null, { timeout: 60000 }); await freeze(s.page); await s.page.waitForTimeout(2500);
console.log(st, JSON.stringify(await s.page.evaluate(async (rm) => {
  const g = window.__game, now = () => g.__qaRealNow(); g.autoQualityOn=()=>false; g._tier='medium'; g.quality='medium';
  g.go('stage', { stageId: g.world.stageId, roomId: rm }, { fade: false }); for (let i=0;i<30;i++){ window.__qaStep(1,false); await new Promise(r=>setTimeout(r,40)); }
  const { TerrainEdge: E } = await import('/src/render/terrain_edge.js'); const { TileRenderer: TR } = await import('/src/render/tiles.js');
  const tr = g.world.tiles, m = g.world.map, use = [];
  for (let cy=0; cy<=Math.floor((m.h-1)/16); cy++) for (let cx=0; cx<=Math.floor((m.w-1)/16); cx++) if (use.length<8) use.push([cx,cy]);
  const run = () => { const R=[]; for (let k=0;k<9;k++){ tr.invalidate(); const t=now(); for (const [a,b] of use) tr.chunk(a,b).getContext('2d').getImageData(0,0,1,1); R.push((now()-t)/use.length);} R.sort((a,b)=>a-b); return +R[4].toFixed(2); };
  run(); run(); const out = { all: run() }, T = {}; const fl = (c) => c.getImageData(0,0,1,1);
  const W = [[E,'body'],[E,'edges'],[E,'feet'],[E,'caps'],[E,'hang'],[E,'stones'],[E,'joints'],[E,'ledges'],[E,'shade'],[TR,'depthMap'],[TR,'bakeSeating'],[TR,'eachTile'],[TR,'bake'],[CanvasRenderingContext2D,'putImageData']], sv = [];
  for (const [C,k] of W) { const o=C.prototype[k]; if (!o||k==='putImageData') continue; T[k]=0; sv.push([C,k,o]); C.prototype[k]=function(...a){ const c = a[0]?.fill ? a[0] : null; if (c) fl(c); const t=now(); const r=o.apply(this,a); if (c) fl(c); T[k]+=now()-t; return r; }; }
  for (let k=0;k<12;k++) { tr.invalidate(); for (const [a,b] of use) tr.chunk(a,b); if (k===5) for (const q in T) T[q]=0; }
  { const o=E.prototype.shade; let x=0; const D=CanvasRenderingContext2D.prototype.drawImage; CanvasRenderingContext2D.prototype.drawImage=function(...a){ if (this===tr.edge.shCtx) return; if (a[0]===tr.edge.shCtx?.canvas) return; return D.apply(this,a); }; T.shade_noblit=0; const s0=T['shade']; T['shade']=0; for (let k=0;k<6;k++){ tr.invalidate(); for (const [a,b] of use) tr.chunk(a,b); } out['~shade_noblit']=+(T['shade']/6/use.length).toFixed(2); T['shade']=s0; CanvasRenderingContext2D.prototype.drawImage=D; }
  for (const [C,k,o] of sv) { C.prototype[k]=o; out['~'+k] = +(T[k]/6/use.length).toFixed(2); }
  out.all2 = run(); return out; }, rm))); await s.close(); }
await env.close();
