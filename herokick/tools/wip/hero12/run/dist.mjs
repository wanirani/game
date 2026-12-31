import fs from 'node:fs';
const P=new URL('../out/',import.meta.url).pathname;
for(const a of ['ezf','e4zf','e5azf','e5bzf','e5czf'])for(const t of [3,4]){const L=fs.readdirSync(P).filter(f=>f.startsWith(`arm.${a}.T${t}.`)).flatMap(f=>fs.readFileSync(P+f,'utf8').split('\n').filter(Boolean).map(JSON.parse));if(!L.length)continue;
 const n=L.length,c=[0,0,0,0,0];let u=0,uo=0,s=0,so=0,dr=0,de=0,g=0;for(const x of L){const h=x.h[0],H=x.sp.filter(q=>q[0]===h);c[Math.min(4,H.filter(q=>q[1]!=='u'&&q[1]!=='sa').length)]++;for(const q of H){if(q[1]==='u'){u++;uo+=q[2]}else if(q[1]==='s'){s++;so+=q[2]}else if(q[1]==='dr')dr++;else de++}g+=x.g[h]}
 console.log(a,'T'+t,n,'보통 필살기 0~4번 %',c.map(v=>(100*v/n).toFixed(0)).join(' '),'궁',(u/n).toFixed(2),'통함',(100*uo/(u||1)).toFixed(0),'슛',(s/n).toFixed(2),'통함',(100*so/(s||1)).toFixed(0),'돌파',(dr/n).toFixed(2),'수비',(de/n).toFixed(2),'영웅 골',(g/n).toFixed(2),'필살기 골',((uo+so)/n).toFixed(2))}
