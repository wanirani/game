// CAREER_SPEC (revised 2026-12-20) number check: chapter 16 tables, 5.3 quick results, 6.2 position balance, 7.2-7.4 scouting and fusion.
// Draft kept next to the spec; moves to tools/career/econ_sim.mjs in stage CA1. Seeded (mulberry32, seed 20261220), no game imports.
// Run: node docs/career/econ_sim.draft.mjs      Override numbers: CFG='{"step":40,"skip":68}' node docs/career/econ_sim.draft.mjs
// Inputs marked MEASURED come from measure_matches.draft.mjs (current game, AI vs AI, heroes, 16 matches x 3 half lengths, 2026-12-20).
function rng(seed){let s=seed>>>0;return()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};}
const R=rng(20261220);
const pois=(l)=>{if(l<=0)return 0;const L=Math.exp(-l);let k=0,p=1;do{k++;p*=R();}while(p>L);return k-1;};
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const med=(a)=>{a=a.slice().sort((x,y)=>x-y);return a[a.length>>1];},pct=(a,q)=>{a=a.slice().sort((x,y)=>x-y);return a[Math.floor(a.length*q)]};
const mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
const CFG=JSON.parse(process.env.CFG||'{}');
// ---------- tiers ----------
const T=[
 {id:'T0',lm:7, cup:0,half:60, ai:'easy',  W:30, xf:1.00,g:0.7,Pcap:12, lvCap:8},
 {id:'T1',lm:7, cup:0,half:60, ai:'easy',  W:45, xf:1.20,g:0.9,Pcap:20, lvCap:14},
 {id:'T2',lm:7, cup:2,half:60, ai:'normal',W:70, xf:1.45,g:1.0,Pcap:28, lvCap:20},
 {id:'T3',lm:7, cup:2,half:90, ai:'normal',W:100,xf:1.75,g:1.0,Pcap:36, lvCap:26},
 {id:'T4',lm:11,cup:2,half:90, ai:'normal',W:150,xf:2.10,g:0.9,Pcap:46, lvCap:33},
 {id:'T5',lm:11,cup:2,half:90, ai:'hard',  W:240,xf:2.50,g:0.9,Pcap:58, lvCap:40},
 {id:'T6',lm:7, cup:2,half:120,ai:'hard',  W:380,xf:2.90,g:1.0,Pcap:68, lvCap:46},
 {id:'T7',lm:7, cup:2,half:120,ai:'hard',  W:520,xf:3.30,g:1.0,Pcap:80, lvCap:52},
 {id:'T8',lm:7, cup:2,half:120,ai:'legend',W:800,xf:3.80,g:1.0,Pcap:100,lvCap:60},
];
const Pneed=[0,4,10,18,26,36,44,56,70];
const need=L=>Math.round(45+7.5*L+0.02*L*L);
const minPer=h=>(h*2*1.45+75)/60;
// ---------- MEASURED per-role record, per match, converted to 60 s halves ----------
const BASE={
 FW:{g:.69,a:.10,sh:1.77,p:7.0,st:.77,kd:.89,sv:0,cl:.5},
 MF:{g:.12,a:.59,sh:.63,p:9.8,st:1.29,kd:.68,sv:0,cl:.05},
 DF:{g:0,a:.21,sh:.03,p:9.8,st:.49,kd:.93,sv:0,cl:0},
 GK:{g:0,a:0,sh:0,p:.75,st:.06,kd:0,sv:1.73,cl:.5},
};
const CONC=1.49; // MEASURED goals conceded per side per match (60 s eq.)
// skill model (ASSUMED): human funnels play through own player
const SK={ weak:{mul:0.85,w:.30,d:.20,conc:1.8,mis:.25,mvp:.06,sp:.15,rank:[.05,.10,.15,.20]},
           normal:{mul:1.15,w:.45,d:.20,conc:1.5,mis:.40,mvp:.12,sp:.30,rank:[.15,.15,.20,.15]},
           good:{mul:1.8,w:.65,d:.15,conc:1.0,mis:.70,mvp:.35,sp:.50,rank:[.40,.25,.15,.10]} };
// ---------- rating / contribution (revised spec 6.2) ----------
// rating rows: base, goal, assist, steal, knockdown, save, pass, missed shot, conceded
const RC=Object.assign({FW:[5.5,1.0,0.6,0.25,0.15,0,0.02,-0.15,0],MF:[5.5,1.0,0.7,0.30,0.15,0,0.03,-0.10,-0.05],DF:[5.85,1.2,0.8,0.60,0.45,0,0.03,-0.10,-0.30],GK:[7.5,1.5,1.0,0.30,0,0.45,0.02,0,-1.2]},CFG.RC||{});
function rating(pos,c,res){const k=RC[pos];let r=k[0]+k[1]*c.g+k[2]*c.a+k[3]*c.st+k[4]*c.kd+k[5]*c.sv+k[6]*c.p+k[7]*Math.max(0,c.sh-c.g)+k[8]*c.conc;
 r+=0.3*c.cl+(res===1?0.3:res===-1?-0.3:0);return clamp(r,4,10);}
const CO=Object.assign({FW:[11,1/3,1.0,2],MF:[11,1/3,1.5],DF:[9,5,10,3],GK:[4.5,6,3]},CFG.CO||{});
function contrib(pos,c){let v=0;
 if(pos==='FW')v=CO.FW[0]*(c.g+c.a)+CO.FW[1]*c.p+CO.FW[2]*c.st+CO.FW[3]*c.cl;
 if(pos==='MF')v=CO.MF[0]*(c.g+c.a)+CO.MF[1]*c.p+CO.MF[2]*c.st;
 if(pos==='DF')v=CO.DF[0]*c.st+CO.DF[1]*c.kd+CO.DF[2]*(c.g+c.a)+CO.DF[3]*Math.max(0,2-c.conc);
 if(pos==='GK')v=CO.GK[0]*c.sv+CO.GK[1]*Math.max(0,2-c.conc)+CO.GK[2]*c.cl;
 return Math.min(20,v);}
const XPK=CFG.xpk??0.8, PK=CFG.pk??0.06, REP_STEP=CFG.step??38, REP_SKIP=CFG.skip??66;
function matchSample(pos,sk,t){const S=SK[sk],B=BASE[pos],len=T[t].half/60,c={};
 for(const k of Object.keys(B)){const m=B[k]*(k==='sv'||pos==='GK'?1:S.mul)*len; c[k]=pois(m)/len;} // counts happen in real match, then x k=60/half
 if(pos==='GK')c.sv=pois(B.sv*len*(sk==='good'?1.25:sk==='weak'?0.9:1.05))/len;
 c.conc=pois(S.conc*len)/len; const u=R();const res=u<S.w?1:u<S.w+S.d?0:-1;
 const rt=rating(pos,c,res),co=contrib(pos,c);const mis=R()<S.mis?1:0,mvp=R()<S.mvp?1:0,sp=R()<S.sp?1:0;
 const xp=T[t].xf*(30+10*clamp(rt-5,0,5)+XPK*co+(res===1?6:res===0?2:0)+12*mis);
 const coin=T[t].W*(1+(res===1?.5:res===0?.2:0)+0.005*co+.25*mvp+.5*mis);
 const pop=PK*co+1.0*mvp+0.3*(res===1)+0.3*sp+0.5*mis;
 return{c,res,rt,co,xp,coin,pop,mis,mvp};}
function seasonR(pos,sk,t){const n=T[t].lm+T[t].cup;let rs=0,agg={},mis=0;const ms=[];for(let i=0;i<n;i++){const m=matchSample(pos,sk,t);ms.push(m);rs+=m.rt;mis+=m.mis;for(const k in m.c)agg[k]=(agg[k]||0)+m.c[k];}
 for(const k in agg)agg[k]/=n;const S=SK[sk];const u=R();let rank=0;const rk=S.rank;rank=u<rk[0]?12:u<rk[0]+rk[1]?8:u<rk[0]+rk[1]+rk[2]?5:u<rk[0]+rk[1]+rk[2]+rk[3]?2:0;
 const seasonMis=sk==='good'?2.4:sk==='normal'?1.5:0.8;
 const Rv=clamp((rs/n-5.5)*14+contrib(pos,agg)+rank+Math.min(10,(mis+seasonMis)*2),0,100);
 return{R:Rv,avgRt:rs/n,co:contrib(pos,agg),rank,first:rank===12,ms};}
// ---------- A. position balance ----------
console.log('== A. position balance (per match means; season R distribution at T2, 9 matches) step',REP_STEP,'skip',REP_SKIP);
for(const sk of ['weak','normal','good'])for(const pos of ['FW','MF','DF','GK']){const N=6000;const rt=[],co=[],xp=[],coin=[],pop=[];for(let i=0;i<N;i++){const m=matchSample(pos,sk,2);rt.push(m.rt);co.push(m.co);xp.push(m.xp/T[2].xf);coin.push(m.coin/T[2].W);pop.push(m.pop);}
 const Rs=[];let pass=0,skip=0;for(let i=0;i<3000;i++){const s=seasonR(pos,sk,2);Rs.push(s.R);if(s.R>=REP_STEP)pass++;if(s.R>=REP_SKIP&&(s.first||R()<SK[sk].mvp*1.5))skip++;}
 console.log(sk.padEnd(6),pos,'rating',mean(rt).toFixed(2),'contrib/match',mean(co).toFixed(1),'xp/xf',mean(xp).toFixed(1),'coin/W',mean(coin).toFixed(2),'P/match',mean(pop).toFixed(2),'| season R mean',mean(Rs).toFixed(1),'p10',pct(Rs,.1).toFixed(0),'p90',pct(Rs,.9).toFixed(0),'step%',Math.round(pass/30),'skip%',Math.round(skip/30));}
// ---------- B. paths (expected values, FW; other positions within the spread shown in A) ----------
function path(name,tiers,sk,pos='FW',verbose=true){let L=1,xp=0,coins=0,stamps=0,tickets=0,P=0,m=0,min=0;const rows=[];const N=400;
 // per-match means by MC once per tier
 const cache={};const mm=(t)=>cache[t]||(cache[t]=(()=>{let x=0,c=0,p=0,mi=0;for(let i=0;i<N;i++){const s=matchSample(pos,sk,t);x+=s.xp;c+=s.coin;p+=s.pop;mi+=s.mis;}return{xp:x/N,coin:c/N,pop:p/N,mis:mi/N};})());
 tiers.forEach((t,si)=>{const n=T[t].lm+T[t].cup;const q=mm(t);
  for(let i=0;i<n;i++){m++;min+=minPer(T[t].half);xp+=q.xp;coins+=q.coin;stamps+=q.mis;P+=q.pop*T[t].g*(P>=T[t].Pcap?0.25:1);
   while(xp>=need(L)){if(L>=T[t].lvCap){xp=Math.min(xp,need(L));break;}xp-=need(L);L++;}}
  // season end: league prize, season missions, story
  const S=SK[sk];const prize=(S.rank[0]*8+S.rank[1]*4+S.rank[2]*2)*T[t].W;coins+=prize;
  const done=sk==='good'?2.4:sk==='normal'?1.5:0.8;coins+=done/3*4*T[t].W*0.4; // coin season missions (S02 S03 S07 S11 ~ 4W avg, 40% of drawn are coin ones)
  tickets+=done*0.25; // S01 S04 S10: 3 of 12 season missions pay a ticket
  tickets+=Math.floor(stamps/3);stamps=stamps%3; // stamp card: 3 match missions = 1 ticket
  tickets+=({1:1,5:0,6:2}[si+1]||0)+(si===2?1:0); // story: Y03 first transfer(1), Y07 call-up ~S3(1), Y06 top flight ~S6(2)
  P+=(S.rank[0]*3)+(sk==='good'?1.0:0.3); if(si>0||true)coins+=4*T[t].W*0; 
  rows.push({s:si+1,tier:T[t].id,m,L,P:+P.toFixed(1),coins:Math.round(coins),tickets:+tickets.toFixed(1),hrs:+(min/60).toFixed(1)});});
 if(verbose){console.log('\n== B.',name);console.table(rows);}return rows;}
const normalPath=[0,1,2,3,4,5,6,7,8,8];
const rowsN=path('normal FW, one tier per season',normalPath,'normal');
const rowsG=path('good FW, one tier per season',normalPath,'good');
path('fast (good, skips) T0>T2>T4>T5',[0,2,4,5],'good');
const rows16=path('completionist good 16 seasons',[0,1,2,3,4,5,6,6,7,7,8,8,8,8,8,8],'good');
for(const pos of ['MF','DF','GK']){const r=path('normal '+pos,normalPath,'normal',pos,false);console.log('normal',pos,'S10: L',r[9].L,'P',r[9].P,'coins',r[9].coins,'tickets',r[9].tickets,' | S5 P',r[4].P,'S6 P',r[5].P);}
// P gates
console.log('P gates normal FW:',rowsN.map((r,i)=>`${r.tier}:${r.P}${i<8?'(need '+Pneed[Math.min(8,normalPath[i]+1)]+')':''}`).join(' '));
// ---------- C. per-tier table ----------
console.log('\n== C. per tier (FW normal / good): matches, minutes, xp, coins');
for(let t=0;t<9;t++){const n=T[t].lm+T[t].cup;const a=[],b=[];for(let i=0;i<3000;i++){a.push(matchSample('FW','normal',t));b.push(matchSample('FW','good',t));}
 console.log(T[t].id,'matches',n,'half',T[t].half,'min/match',minPer(T[t].half).toFixed(1),'hours/season',(n*minPer(T[t].half)/60).toFixed(2),'xp',Math.round(mean(a.map(x=>x.xp))),'/',Math.round(mean(b.map(x=>x.xp))),'coins',Math.round(mean(a.map(x=>x.coin))),'/',Math.round(mean(b.map(x=>x.coin))),'season coins',Math.round(n*mean(a.map(x=>x.coin))),'/',Math.round(n*mean(b.map(x=>x.coin))));}
// ---------- D. scouting + fusion ----------
function scoutOnce(st){st.n++;st.since++;let hero=null;
 if(st.since>=10){const u=R();hero=u<.02?'A':u<.15?'B':'C';}
 else{const u=R();if(u<.005)hero='A';else if(u<.03)hero='B';else if(u<.15)hero='C';
  else if(u<.35){if(st.masters>=3)st.tok+=3;st.masters++;}else if(u<.45){st.scroll++;}else if(u<.70)st.tok+=10;else st.train+=2;}
 if(hero){st.since=0;st.heroes++;const id=Math.floor(R()*4);if(st.owned.has(id)){st.units+=1;st.tok+=5;}else{st.owned.add(id);st.units+=hero==='A'?4:hero==='B'?2:1;}}
 if(st.n%30===0)st.units+=1;}
{const st={n:0,since:0,tok:0,units:0,heroes:0,owned:new Set(),masters:0,scroll:0,train:0};for(let i=0;i<300000;i++)scoutOnce(st);console.log('\n== D. scouts per hero',(st.n/st.heroes).toFixed(2),'tokens/scout',(st.tok/st.n).toFixed(2));}
const GR=[['B',1,0,500],['A',2,20,1500],['S',4,60,3500],['SS',7,130,7500],['SSS',11,250,15500]];
const needScouts={};
for(const [g,units,tok,coin] of GR){const res=[];for(let k=0;k<8000;k++){const st={n:1,since:0,tok:0,units:1,heroes:1,owned:new Set([0]),masters:0,scroll:0,train:0};
  while(st.n<2000){const missionTok=10*Math.floor(st.n/10)+(st.n>20?30:0);if(st.units-1>=units&&st.tok+missionTok>=tok)break;scoutOnce(st);}res.push(st.n);}
 needScouts[g]={med:med(res),p90:pct(res,.9)};console.log(g,'units',units,'tokens',tok,'coins',coin,'scouts median',med(res),'p90',pct(res,.9));}
function reach(rows,label){const out=[];for(const [g,units,tok,coin] of GR){let hit=null;for(const r of rows){const sc=r.tickets+Math.max(0,(r.coins*0.75-coin))/600;if(sc>=needScouts[g].med){hit=r;break;}}out.push(`${g}: ${hit?('S'+hit.s+' (~'+hit.m+' matches, '+hit.hrs+' h)'):'after S'+rows.length}`);}console.log(label,out.join(' | '));}
reach(rowsN,'reach normal:');reach(rowsG,'reach good  :');reach(rows16,'reach 16-season good:');
console.log('scouts affordable (tickets + 75% coins/600):','normal',rowsN.map(r=>`S${r.s}:${Math.floor(r.tickets+r.coins*0.75/600)}`).join(' '));
console.log('scouts affordable good  ',rowsG.map(r=>`S${r.s}:${Math.floor(r.tickets+r.coins*0.75/600)}`).join(' '));
// ---------- E. quick-result model (5.3) ----------
const AIM={easy:0.8,normal:1.0,hard:0.65,legend:0.6};
function wdl(diff,half,ai){const d=(diff+1.5)/10,G=1.5*(half/60)*AIM[ai];let w=0,dr=0,l=0,N=40000,gs=0;for(let i=0;i<N;i++){const a=pois(G*Math.exp(.3*d)),b=pois(G*Math.exp(-.3*d));gs+=a+b;if(a>b)w++;else if(a==b)dr++;else l++;}return[w,dr,l].map(x=>Math.round(100*x/N)).join('/')+' goals '+(gs/N).toFixed(1);}
console.log('\n== E. quick result W/D/L (home +1.5)');
for(const [half,ai] of [[60,'easy'],[60,'normal'],[90,'normal'],[90,'hard'],[120,'hard'],[120,'legend']])console.log(half+'s',ai.padEnd(6),[0,6,10,20].map(df=>'d'+df+' '+wdl(df,half,ai)).join(' | '));
function league(lo,hi,n,half,ai,seasons=3000){const wins=new Array(n).fill(0);const base=[...Array(n)].map((_,i)=>i/(n-1));const G=1.5*(half/60)*AIM[ai];for(let s=0;s<seasons;s++){const ovr=base.map(b=>lo+b*(hi-lo)+(R()*4-2));const pts=new Array(n).fill(0),gd=new Array(n).fill(0);for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){const home=R()<.5;const d=((ovr[i]-ovr[j])+(home?1.5:-1.5))/10;const a=pois(G*Math.exp(.3*d)),b=pois(G*Math.exp(-.3*d));gd[i]+=a-b;gd[j]+=b-a;if(a>b)pts[i]+=3;else if(b>a)pts[j]+=3;else{pts[i]++;pts[j]++;}}let best=0;for(let i=1;i<n;i++)if(pts[i]>pts[best]||(pts[i]==pts[best]&&gd[i]>gd[best]))best=i;wins[best]++;}return wins.map(w=>Math.round(100*w/seasons));}
console.log('title% weakest..strongest T0 (24-32, 60s easy)',league(24,32,8,60,'easy').join(' '));
console.log('title% T4 (45-55, 12 clubs, 90s normal)',league(45,55,12,90,'normal').join(' '));
console.log('title% T8 (76-90, 120s legend)',league(76,90,8,120,'legend').join(' '));
// ---------- F. attribute budget / foot ----------
let ap=0;for(let L=2;L<=60;L++)ap+=4+(L%5==0?3:0);let tot=0;for(let L=1;L<60;L++)tot+=need(L);console.log('\n== F. AP total',ap,'XP total',tot);
const footMul=a=>clamp(0.80+0.20*(a-20)/40,0.80,1.05);
console.log('footMul 24',footMul(24).toFixed(3),'43',footMul(43).toFixed(3),'56',footMul(56).toFixed(3),'60',footMul(60),'70+',footMul(70),' | break-even strong-foot share one-foot(56/24) vs two-foot(43/43):',((footMul(43)-footMul(24))/(footMul(56)-footMul(24))).toFixed(2));
console.log('G4 check weak30 vs strong80: speed',(footMul(30)/footMul(80)-1).toFixed(3),'error',((2-footMul(30))/(2-footMul(80))-1).toFixed(3));
// time
function hours(path){let m=0,n=0;for(const t of path){n+=T[t].lm+T[t].cup;m+=(T[t].lm+T[t].cup)*minPer(T[t].half);}return [n,(m/60).toFixed(2)];}
console.log('hours fast',hours([0,2,4,5]).join(' matches, '),'h | normal 10 seasons',hours(normalPath).join(' matches, '),'h | 16 seasons',hours([0,1,2,3,4,5,6,6,7,7,8,8,8,8,8,8]).join(' matches, '),'h | NT 11 x 120s',(11*minPer(120)/60).toFixed(2),'h');

// ---------- G. ladder Monte Carlo: seasons to reach each tier (transfer only at season end) ----------
const RELIEF=CFG.relief??5, FLOOR=CFG.floor??23;
function ladder(pos,sk,runs=1500){const toT5=[],toT8=[],mT5=[],hT8=[],hT5=[],wc=[];for(let k=0;k<runs;k++){let t=0,P=0,stay=0,s=0,m=0,min=0,r5=null,r8=null,called=null;
  while(s<30&&r8===null){s++;const n=T[t].lm+T[t].cup;const se=seasonR(pos,sk,t);for(const x of se.ms){P+=x.pop*T[t].g*(P>=T[t].Pcap?0.25:1);}m+=n;min+=n*minPer(T[t].half);
   if(se.first)P+=3;P=Math.min(100,P);
   const call=0.4*se.R+0.6*P+[0,0,2,4,7,10,12,14,16][t];if(called===null&&call>=44)called=s;
   if(t===8){break;}
   const thr=Math.max(FLOOR,REP_STEP-RELIEF*stay);let nt=t;
   const canSkip=(t+2<=8)&&!(t<5&&t+2>5)&&se.R>=REP_SKIP&&P>=Pneed[t+2]&&(se.first||R()<SK[sk].mvp*1.5);
   if(canSkip)nt=t+2;else if(se.R>=thr&&P>=Pneed[t+1])nt=t+1;else if(se.first&&t<5)nt=t+1;
   if(nt>t){stay=0;t=nt;}else stay++;
   if(t>=5&&r5===null){r5=s;mT5.push(m);hT5.push(min/60);}
   if(t>=8&&r8===null){r8=s;hT8.push(min/60);}}
  toT5.push(r5??30);toT8.push(r8??30);wc.push(called??30);}
 return `${sk} ${pos}: seasons to reach T5 median ${med(toT5)} (p10 ${pct(toT5,.1)}, p90 ${pct(toT5,.9)}), matches ${Math.round(med(mT5))}, hours ${med(hT5).toFixed(1)} | to T8 median ${med(toT8)} (p90 ${pct(toT8,.9)}), hours ${med(hT8).toFixed(1)} | first call-up(KOR 44) season median ${med(wc)}`;}
console.log('\n== G. ladder (seasons counted when the move happens at that season end) relief',RELIEF,'floor',FLOOR);
for(const sk of ['weak','normal','good'])for(const pos of ['FW','MF','DF','GK'])console.log(ladder(pos,sk));
