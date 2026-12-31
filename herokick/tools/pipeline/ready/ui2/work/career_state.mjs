// 도전 모드의 진짜 상태 하나를 만들어 화면 글감으로 뽑는다 (읽기만)
const HK='/home/user/game/herokick/';
const S=await import(HK+'src/career/state.js'), T=await import(HK+'src/career/transfer.js'), Q=await import(HK+'src/career/season.js'), B=await import(HK+'tools/career/bot.mjs'), L=await import(HK+'src/data/career/leagues.js'), RR=await import(HK+'src/career/rng.js');
const M=await import(HK+'src/career/match.js'), N=await import(HK+'src/career/news.js'), A=await import(HK+'src/career/attrs.js'), V=await import(HK+'src/data/career/venues.js');
const d=S.presetDraft('allround'); d.name='최범준'; d.nameEn='CHOI'; d.no=8;
let st=S.createCareer(d,20261223); 
const lg=Object.keys(st.leagues); console.log(lg, st.leagues[lg[0]].clubs);
const jn=T.joinClub(st, st.leagues[lg[0]].clubs.find(x=>/nowon|sanggye/.test(x))||st.leagues[lg[0]].clubs[0]); st=jn.state||st; console.log('join',Object.keys(jn), JSON.stringify(st.club), JSON.stringify(st.season).slice(0,300));
const r=RR.hashRng?RR.hashRng(7):null; console.log(typeof r);
export {S,T,Q,B,L,RR,M,N,A,V,st,HK};
if(process.argv[2]!=='q'){ let rep=null; let s=await B.playSeason(st,'good',r,{stop:3,each:(x)=>{rep=x}}); console.log(JSON.stringify(rep).slice(0,1500)); console.log(JSON.stringify(Q.standings(s))); console.log(JSON.stringify(Q.calendar(s)).slice(0,900)); console.log(JSON.stringify(s.me).slice(0,900)); }
