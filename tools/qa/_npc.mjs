import { launchBrowser, startStatic } from './lib/server.mjs';
import fs from 'node:fs';
const b=await launchBrowser(['--mute-audio']);
for (const [tag,root] of [['new','/home/user/game'],['old','/dev/shm/body0']]) {
  const srv=await startStatic(root,{brotli:false});const page=await (await b.newContext({viewport:{width:1000,height:756}})).newPage();
  page.on('pageerror',e=>console.log(tag,'ERR',e.message));
  await page.goto(srv.origin+'/index.html?scene=hub&nosw');await page.waitForFunction(()=>window.__game?.world?.player,null,{timeout:60000});
  const run=()=>page.evaluate(async()=>{const H=await import('/src/render/hero.js'),A=(await import('/src/data/npcs.js')).NPCS,B=(await import('/src/data/town.js')).TOWN_NPCS;const g=window.__game;g._tier='high';g.world.applyQuality?.();
    const L=[];const ks=[];for(const T of [A,B])for(const k in T)if(T[k].look&&!ks.includes(k)){ks.push(k);L.push({npc:true,npcId:k,look:T[k].look,cx:0,bottom:0,facing:1,anim:'idle',animT:1,t:3,vx:0,vy:0,onGround:true,rig:{}});}
    const Z=2.6,W=230,HH=310,cv=document.createElement('canvas');cv.width=W*8;cv.height=HH*Math.ceil(L.length/8);const c=cv.getContext('2d');c.fillStyle='#4a4656';c.fillRect(0,0,cv.width,cv.height);
    L.forEach((e,i)=>{for(let k=0;k<40;k++){e.t+=1/60;H.drawHero(document.createElement('canvas').getContext('2d'),e,g.world,{});}c.save();c.translate(i%8*W+W/2,((i/8|0)+.93)*HH);c.scale(Z,Z);H.drawHero(c,e,g.world,{});c.restore();c.fillStyle='#ff8';c.fillText(ks[i],i%8*W+5,(i/8|0)*HH+12);});return cv.toDataURL('image/png');});
  await run();await page.waitForTimeout(2500);const u=await run();
  fs.writeFileSync('/tmp/claude-0/up2d/body/npc_'+tag+'.png',Buffer.from(u.split(',')[1],'base64'));await page.close();srv.close?.();
}
await b.close();process.exit(0);
