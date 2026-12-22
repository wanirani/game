import { openEnv } from './qa/lib/server.mjs'; import { freeze } from './qa/lib/step.mjs'; import { VIEWPORTS } from './qa/lib/viewports.mjs';
const env = await openEnv();
for (const [st, rm] of (process.argv[2]||'s04:r1,s13:r4').split(',').map(x=>x.split(':'))) {
const s = await env.page({ ...VIEWPORTS.fold_open.context, deviceScaleFactor: 1 }, `index.html?scene=stage&stage=${st}&room=${rm}`, { settings: { quality: 'medium' } });
await s.page.waitForFunction(() => window.__game?.world?.player, null, { timeout: 60000 }); await freeze(s.page); await s.page.waitForTimeout(2500);
console.log(st, JSON.stringify(await s.page.evaluate(async (rm) => {
  const g = window.__game, now = () => g.__qaRealNow(); g._tier='medium'; g.quality='medium';
  g.go('stage', { stageId: g.world.stageId, roomId: rm }, { fade: false }); for (let i=0;i<30;i++){ window.__qaStep(1,false); await new Promise(r=>setTimeout(r,40)); }
  const { TerrainEdge: E } = await import('/src/render/terrain_edge.js'); const { TileRenderer: TR } = await import('/src/render/tiles.js');
  const tr = g.world.tiles, m = g.world.map, use = [];
  for (let cy=0; cy<=Math.floor((m.h-1)/16); cy++) for (let cx=0; cx<=Math.floor((m.w-1)/16); cx++) if (use.length<8) use.push([cx,cy]);
  const run = () => { const R=[]; for (let k=0;k<5;k++){ tr.invalidate(); const t=now(); for (const [a,b] of use) tr.chunk(a,b).getContext('2d').getImageData(0,0,1,1); R.push((now()-t)/use.length);} R.sort((a,b)=>a-b); return +R[2].toFixed(2); };
  const out = { all: run() };
  for (const [C, k] of [[E,'body'],[E,'joints'],[E,'edges'],[E,'caps'],[E,'feet'],[E,'hang'],[E,'ledges'],[E,'shadow'],[TR,'bakeDepth'],[TR,'bakeSeating'],[TR,'extraFace']]) { const o=C.prototype[k]; C.prototype[k]=()=>{}; out['-'+k]=run(); C.prototype[k]=o; }
  const b0 = tr.edge.blots; const DI = CanvasRenderingContext2D.prototype.drawImage; CanvasRenderingContext2D.prototype.drawImage = function(i,...a){ if (b0.includes(i)) return; return DI.call(this,i,...a); }; out['-blots']=run(); CanvasRenderingContext2D.prototype.drawImage=DI;
  out.all2 = run(); return out; }, rm))); await s.close(); }
await env.close();
