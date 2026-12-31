// 경기 화면을 HUD 까지 찍는다. HK_ROOT=<게임 뿌리> node match_views.mjs <나갈 폴더> [[홈,원정,구장,카메라,d|t,씨앗],...] <장수>
import fs from 'node:fs'; import {start,open} from './lib.mjs';
const OUT=process.argv[2]; fs.mkdirSync(OUT,{recursive:true}); const jobs=JSON.parse(process.argv[3]); const N=+(process.argv[4]||4);
const S=await start();
for (const [h,a,pitch,cam,size,seed] of jobs) {
  const o=await open(S,`auto=match&human=none&home=${h}&away=${a}&pitch=${pitch}&seed=${seed}&ffwd=20&quality=high&camview=${cam}&mute=1&freeze=1`,size); const p=o.page; await p.waitForTimeout(5000);
  for (let i=0;i<N;i++) { await p.evaluate((i)=>__hk.stepUntil(m=>m.phase==='play'&&!m.cine&&(m.tick%240)===(i*37)%240,3000),i); await p.evaluate(()=>__hk.step(2)); await p.waitForTimeout(400);
    const info=await p.evaluate(()=>{const c=__hk.ctx.chars; const as=[...(c.actors instanceof Map?c.actors.values():c.actors||[])]; const cam=__hk.ctx.stage.camera; const H=innerHeight/2; return as.filter(Boolean).map(a=>{const v=a.root.position.clone(),w=v.clone();w.y+=a.height;v.project(cam);w.project(cam); const on=Math.abs(v.x)<1&&v.y>-1&&w.y<1; return on?a.heroId+(a.placeholder?'!PH':'')+':'+Math.round((w.y-v.y)*H):null;}).filter(Boolean);});
    await p.screenshot({path:`${OUT}/${h}_${a}_${pitch}_${cam}_${size}_${i}.png`,timeout:120000}); console.log(h,a,pitch,cam,size,i,o.st,info.join(' ')); }
  console.log('ERR',h,a,pitch,cam,size,o.errs.length,o.errs.slice(0,4),'WARN',[...new Set(o.warns)].slice(0,4)); await o.ctx.close(); }
await S.browser.close(); process.exit(0);
