// 게임의 실제 글자 · 명단 · 도전 모드 상태에서 견본이 쓰는 것만 옮긴다 → data.js   (node work/data.mjs)
import fs from 'node:fs';
process.argv[2]='q';
const C=await import('./career_state.mjs'); const {HK,B,Q,L,RR,N,A,V,T:TR}=C;
const { TEXT } = await import(HK+'src/ui/text.js'); const { TEXT_CAREER } = await import(HK+'src/data/career/text_career.js');
const { SET_TEXT, HELP_TEXT } = await import(HK+'src/data/text_help.js'); const { HUD_TEXT } = await import(HK+'src/data/text_hud.js');
const { PRACTICE_TEXT } = await import(HK+'src/data/text_practice.js'); const { NOTICE_TEXT, RESULT_TEXT } = await import(HK+'src/data/text_notices.js');
const { PITCHES } = await import(HK+'src/data/pitches.js'); const { BALLS } = await import(HK+'src/data/balls.js');
const SC=await import(HK+'src/data/career/text_screens.js'); const SCR=Object.assign({},...Object.values(SC).filter(x=>x&&typeof x==='object'));
const R=JSON.parse(fs.readFileSync(HK+'src/data/roster.json')); const F=JSON.parse(fs.readFileSync(HK+'assets/cutins/focus.json'));
const T={...SCR,...TEXT,...SET_TEXT,...HELP_TEXT,...HUD_TEXT,...PRACTICE_TEXT,...NOTICE_TEXT,...RESULT_TEXT,...TEXT_CAREER};
const teams=R.teams.map(t=>({id:t.id,name:t.name,c:t.colors,cap:t.captain,line:t.lineup,motto:t.motto,pitch:t.homePitch}));
const hs=Array.isArray(R.heroes)?R.heroes:Object.values(R.heroes);
const heroes=Object.fromEntries(hs.map(h=>[h.id,{id:h.id,name:h.name,team:h.team,role:h.role,title:h.title,s:h.stats,f:F[`cutins/${h.id}.webp`]}]));
const pitches=PITCHES.map(p=>({id:p.id,name:p.name,surface:p.surface,desc:p.desc,tip:p.tip,ph:p.physics,hz:(p.hazards||[]).map(h=>h.type)}));
const drills=[...new Set(Object.keys(PRACTICE_TEXT).map(k=>/^practice\.drill\.(\w+)$/.exec(k)).filter(Boolean).map(m=>m[1]))].map(id=>({id,goals:Object.keys(PRACTICE_TEXT).map(k=>new RegExp(`^practice\\.goal\\.${id}\\.(\\w+)$`).exec(k)).filter(Boolean).map(m=>m[1])}));
let s3=null, reps=[]; let s=C.st; const r=RR.hashRng(7);
s=await B.playSeason(s,'good',r,{stop:3,each:x=>reps.push(x)}); s3=s;
const car={me:s3.me,club:s3.club,coin:s3.coin,season:{n:s3.season.n,round:s3.season.round,my:s3.season.my},table:Q.standings(s3),cal:Q.calendar(s3),rep:reps[2],leadG:Q.leaders(s3,'g'),leadA:Q.leaders(s3,'a'),ovr:A.ovrOf(s3.me.attr,s3.me.role),attrs:A.ATTRS,keys:Object.keys(s3),news:s3.news};
let e=await B.playSeason(s3,'good',r,{each:x=>reps.push(x)});
const end={table:Q.standings(e),my:e.season.my,end:e.season.end,offers:e.offers||e.season.offers||(e.season.end&&e.season.end.offers),keys:Object.keys(e),me:e.me,leadG:Q.leaders(e,'g'),ovr:A.ovrOf(e.me.attr,e.me.role),coin:e.coin};
const acc=TR.acceptOffer(e,1); const up=acc.article||(acc.state.news||[]).at(-1); const art=N.renderArticle(up); console.log('UP',JSON.stringify(up),JSON.stringify(art),Object.keys(acc),JSON.stringify(acc.sign));
const clubs=Object.fromEntries(L.CLUBS.map(c=>[c.id,{id:c.id,city:c.city,nick:c.nick,c:c.colors,league:c.league,p:c.pattern}]));
fs.writeFileSync(new URL('../data.js',import.meta.url),`// work/data.mjs 가 게임 파일에서 옮겨 적었다\n`+Object.entries({T,TEAMS:teams,HEROES:heroes,PITCHES:pitches,BALLS:BALLS.map(b=>({id:b.id,name:b.name})),DRILLS:drills,CLUBS:clubs,CAR:car,END:end,NEWS:{...art,club:up.slots.club},SIGN:acc.sign||null}).map(([k,v])=>`const ${k}=${JSON.stringify(v)};`).join('\n')+'\n');
console.log(Object.keys(T).length, drills, JSON.stringify(end).slice(0,1500)); console.log(car.keys, car.coin, car.ovr, car.attrs, JSON.stringify(car.news||'').slice(0,800));
console.log(JSON.stringify(car.leadG)); try{ const a=N.renderArticle((e.news||s3.news)[0]); console.log(JSON.stringify(a)); }catch(x){console.log('news',x.message)}
