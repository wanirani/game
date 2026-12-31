// 뷰어에서 영웅을 찍는다. HK_ROOT=<게임 뿌리> JOBS=[[클립,시각,yaw,화각,보는 높이,무기],...] node hero_views.mjs <id,id> <나갈 폴더>
import fs from 'node:fs'; import { createRequire } from 'node:module';
const ROOT=process.env.HK_ROOT||new URL('../../../../../',import.meta.url).pathname.replace(/\/$/,''); const { startServer } = await import(ROOT+'/tools/serve.mjs');
const pw = createRequire(ROOT+'/tools/shot.mjs')('playwright');
const heroes=process.argv[2].split(','), OUT=process.argv[3]; fs.mkdirSync(OUT,{recursive:true});
// clip,t,yaw,fov,ly,weapon
const J=process.env.JOBS?JSON.parse(process.env.JOBS):[['idle',0.5,-14,17.5,1.06,1],['idle',0.5,152,17.5,1.06,1]];
const server = await startServer({port:0,assets:true,quiet:true,root:ROOT});
const browser = await pw.chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required']});
const rep=[];
try { for (const h of heroes) { const T0=Date.now();
  const page = await (await browser.newContext({viewport:{width:620,height:900},deviceScaleFactor:1,locale:'ko-KR'})).newPage(); const errs=[]; page.on('pageerror',e=>errs.push(String(e.message||e))); page.on('console',m=>{ if(m.type()==='error') errs.push('C '+m.text()); });
  let st=''; for (let a=0;a<3;a++){ await page.goto(server.url+`index.html?scene=viewer&hero=${h}&clip=idle&t=0.5&quality=high&mute=1&human=none`,{timeout:120000}); await page.waitForFunction(()=>document.documentElement.dataset.hk!=='loading',null,{timeout:120000}).catch(()=>{}); st=await page.evaluate(()=>document.documentElement.dataset.hk); if(st==='ready')break; await page.waitForTimeout(3000); }
  const chk = await page.evaluate(()=>(__hk.lab||__hk.viewer).check()).catch(e=>({err:String(e)}));
  await page.evaluate(()=>{ const stage=__hk.ctx.stage; try{stage.setBackdrop(null);}catch(e){} const o=stage.render.bind(stage);
    const acts=[]; stage.scene.traverse(x=>{ if(x.name&&x.name.startsWith('actor_')) acts.push(x); }); const s=acts.slice().sort((a,b)=>a.position.x-b.position.x); const me=s[s.length-1]; window.__me=me; window.__n=s.length; me.position.x=0; let head=null; me.traverse(x=>{ if(x.isBone&&/^head$/i.test(x.name)) head=x; }); window.__head=head;
    window.__S={y:0,f:16,l:1,w:1};
    stage.render=(f)=>{ const S=window.__S; stage.groups.fx.visible=false; stage.groups.world.visible=false; stage.groups.markers.visible=false; stage.scene.background=null; stage.renderer.setClearColor(0xDDD8CC,1); me.traverse(x=>{ if(x.name&&x.name.startsWith('weapon')) x.visible=!!S.w; }); if(s.length>1) s[0].visible=false; me.position.x=0; me.rotation.y=S.y*Math.PI/180; me.updateMatrixWorld(true);
      stage.scene.traverse(x=>{ if(x.isHemisphereLight){x.color.set(0xffffff);x.groundColor.set(0x8a8a8a);x.intensity=1.25;} if(x.isDirectionalLight){ x.color.set(0xffffff); x.intensity=x.name==='sun'?2.1:0.35; const t=x.target.position; t.set(0,0.9,0); x.target.updateMatrixWorld(); x.position.set((x.name==='sun'?-3:3),x.name==='sun'?6:4,x.name==='sun'?7:-5); x.updateMatrixWorld(); } });
      if(stage.scene.fog){stage.scene.fog.near=60;stage.scene.fog.far=200;}
      let ly=S.l, lx=0; if(ly==='head'&&window.__head){ const e=window.__head.matrixWorld.elements; ly=e[13]+0.09*me.scale.y; lx=e[12]; } 
      const c=stage.camera; c.position.set(lx,ly+.2,8.2); c.up.set(0,1,0); c.lookAt(lx,ly,0); c.fov=S.f; c.updateProjectionMatrix(); c.updateMatrixWorld(true); o(f); }; });
  let i=0; const used={};
  for (const [clip,t,y,f,l,w] of J) {
    const r = await page.evaluate(async ([clip,t,S])=>{ window.__S=S; const L=__hk.lab||__hk.viewer; const ch=__hk.ctx.chars; if(L.clip!==clip) await L.setClip(clip,{keepTime:true}); let tt=t; if(typeof t==='string'){ try{ tt=ch.src.tOf(clip,t); }catch(e){ tt=0.5; } }
      L.setTime(tt); L.setTime(tt); return {tt,actual:ch.src.pick(clip),url:__hk.ctx.stage.renderer.domElement.toDataURL('image/jpeg',.92)}; },[clip,t,{y,f,l,w}]);
    used[clip]=r.actual; fs.writeFileSync(`${OUT}/${h}_${String(i).padStart(2,'0')}.jpg`,Buffer.from(r.url.split(',')[1],'base64')); i++; }
  const R={h,st,n:await page.evaluate(()=>window.__n),scale:await page.evaluate(()=>window.__me.scale.y),errs,check:chk&&chk.items?Object.fromEntries(chk.items.map(x=>[x.name,[x.ok,x.value,x.note&&x.note.slice(0,60)]])):chk,used,ms:Date.now()-T0};
  rep.push(R); fs.appendFileSync(OUT+'/report.jsonl',JSON.stringify(R)+'\n'); console.log(h,st,errs.length,R.ms); await page.close();
} } finally { await browser.close(); } process.exit(0);
