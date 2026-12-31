// 내 선수의 큰 사진: portrait.js 를 페이지로 보내는 길에서만 크기 숫자를 키운다(프로젝트 파일은 그대로)
import { createRequire } from 'node:module'; import fs from 'node:fs'; const require=createRequire(process.env.NODE_PATH+'/'); const {chromium}=require('playwright');
import { startServer } from '/home/user/game/herokick/tools/serve.mjs';
const s=await startServer({port:0,assets:true,quiet:true}), base=s.url.replace(/\/$/,'');
const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const p=await b.newPage({viewport:{width:640,height:390}});
p.on('pageerror',e=>console.log('ERR',e.message));
await p.route(/\/src\/gfx\/portrait\.js/, r=>{ let t=fs.readFileSync('/home/user/game/herokick/src/gfx/portrait.js','utf8'); t=t.replace('CUT_SIZE = 512','CUT_SIZE = 1500').replace('px: [512, 896]','px: [1100, 1925]').replace('S.W, 3.4)','S.W, 6)').replace('CUT_SIZE, 5, mirror','CUT_SIZE, 4, mirror'); r.fulfill({body:t,contentType:'text/javascript'}); });
await p.goto(base+'/?screen=menu&seed=7&quality=mid&intro=0',{waitUntil:'load'});
await p.waitForFunction(()=>window.__hk&&window.__hk.ctx&&window.__hk.ctx.portraits,null,{timeout:60000});
await p.waitForTimeout(2500);
const D='/tmp/claude-0/s/784790624879/scratchpad/look/final/';
const cr=await p.evaluate(async()=>{ const A=await import('/src/ui/career_art.js'), L=await import('/src/data/career/leagues.js'); const o={}; for(const id of L.clubsOf('kr_l5')) o[id]=new XMLSerializer().serializeToString(A.crest(L.getClub(id))); return o; });
for(const [id,v] of Object.entries(cr)) fs.writeFileSync(D+`art/club_${id}.svg`,v);
const r=await p.evaluate(async()=>{ const st=await import('/src/career/state.js'), d=st.presetDraft('allround'); const out={};
 const def={ id:'me',kind:'custom',ext:{},look:{...d.look,hair:4},build:'normal',height:1.8,role:'MF',no:8,name:'최범준',nameEn:'CHOI',club:'kr6_sanggye' };
 const P=await window.__hk.ctx.portraits.open(); for(const k of ['still','body']){ const c=await P.still(def,k); out[k]=c&&c.href; } return out; }).catch(e=>console.log(e.message));
for(const [k,u] of Object.entries(r||{})) if(u) fs.writeFileSync(D+'work/raw/me_'+k+'.webp',Buffer.from(u.split(',')[1],'base64'));
await b.close(); await s.close(); process.exit(0);
