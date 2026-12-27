import {chromium} from 'playwright-core';import http from 'http';import fs from 'fs';import path from 'path'
const root=path.resolve(import.meta.dirname,'../..'),D=path.join(import.meta.dirname,'shots');fs.mkdirSync(D,{recursive:true})
const T={'.html':'text/html','.js':'text/javascript','.png':'image/png','.webp':'image/webp','.ttf':'font/ttf','.wav':'audio/wav','.mp3':'audio/mpeg'}
const srv=http.createServer((q,r)=>{const f=path.join(root,decodeURIComponent(new URL(q.url,'http://x').pathname));fs.readFile(f,(e,b)=>{if(e){r.writeHead(404);r.end()}else{if(f.endsWith('bundle.js'))b=Buffer.from(b.toString().replace('window.game = {','window.__g=game;window.__gs=gameState;window.game = {'));r.writeHead(200,{'content-type':T[path.extname(f)]??'application/octet-stream'});r.end(b)}})});await new Promise(r=>srv.listen(0,'127.0.0.1',r))
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader',...(process.env.GPU?['--use-gl=angle','--use-angle=gl','--ignore-gpu-blocklist']:[])]})
const S={port:[390,844],land:[844,390],desk:[1280,800]},t0=Date.now(),LIMIT=+(process.env.LIMIT??48)*1000
const shot=async(p,f)=>{await p.evaluate(()=>window.__draw?.(true));await p.waitForTimeout(120);await p.screenshot({path:f});await p.evaluate(()=>window.__draw?.(false))}

// bout.mjs shots|fast <size> <mode,mode..> [wins]
const MASHV=process.env.MASH??'';const [kind,size,modes,wins='0']=process.argv.slice(2);const K=kind==='fast'?+(process.env.K??6):1;const [w,h]=S[size]
const c=await b.newContext({viewport:{width:w,height:h},isMobile:size!=='desk',hasTouch:size!=='desk'});const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',String(e.stack).slice(0,400)))
try{await p.goto(`http://127.0.0.1:${srv.address().port}/index.html`);await p.waitForFunction("!document.getElementById('btn-start-new').disabled",null,{timeout:40000});await p.click('#btn-start-new');await p.click('[data-c=start]');await p.waitForTimeout(300)
for(const mode of modes.split(',')){
 await p.evaluate(([m,wn])=>{window.__gs.data.wins=+wn;if((m==='elimination'||m==='trios')&&window.__gs.getActiveRoster().length<3){window.__gs.data.cash=9999;for(const i of ['bruno','kaito'])window.__gs.recruitWrestler(i)}{const st=window.__gs.data.rivalStables;st.push(st.shift())}window.game.startMatch(m)},[mode,wins]);await p.waitForFunction(()=>{const s=window.__g.scene.getScene('BattleScene');return s?.sys.isActive()&&s.stage&&s.phase==='intro'},null,{timeout:40000})
 if(kind==='shots')await p.screenshot({path:`${D}/${size}_${mode}_intro.png`})
 await p.evaluate(([K,MASH])=>{const s=window.__g.scene.getScene('BattleScene');s.time.timeScale=K;s.tweens.timeScale=K;const u=s.stage.update.bind(s.stage);s.stage.update=d=>{for(let i=0;i<K;i++)u(d)};window.__use={};window.__mash=MASH==='mash';window.__smart=MASH==='smart';window.__n=0;window.__lk=0;window.__mn=[];
  window.__bot=setInterval(()=>{if(s.phase!=='player_menu'||window.__hold)return;const me=s.getUnit(s.activeUnitUid);const foes=s.rivals.filter(r=>!r.ko&&r.activeSlot>=0&&!r.onApron);const t=foes.find(r=>r.down)??foes[0];const m=s.getMenu(t.uid);const o=m.filter(e=>!e.locked);window.__n++;window.__mn.push(o.length);
   const has=k=>o.find(e=>e.key===k);const smart=()=>{const r=s.recentMoves.get(me.uid)??[];const km=Object.fromEntries(s.knownMoves(me).map(x=>['move:'+x.id,x]));return o.filter(e=>km[e.key]).map(e=>({e,v:km[e.key].rules.power*(r.includes(e.key.slice(5))?.5:1)*(km[e.key].rules.leaves&&km[e.key].rules.leaves!=='up'?1.25:1)})).sort((a,b)=>b.v-a.v)[0]?.e};let e=(t.down||t.hp/t.maxHp<.35)&&(has('pin')||has('throw'));if(!e&&me.climbing)e=has('cage');if(!e&&me.sta<16)e=has('rest');
    if(window.__mash)e=o.find(e=>e.key.startsWith('move:'))??has('rest');
  if(!e&&window.__smart&&!window.__mash){if(me.sta<me.maxSta*.25)e=has('rest');e??=smart()}
  if(!e){const mv=o.filter(e=>e.key.startsWith('move:')||(e.key==='post'&&Math.random()<.25)||e.key==='area'||(e.key.startsWith('double')&&Math.random()<.3));e=mv[Math.floor(Math.random()*Math.min(mv.length,9))]??has('rest')??o[0]}
   if(!e)return;
   window.__use[e.label]=(window.__use[e.label]??0)+1;s.doMenu(e.key,t.uid)},60)},[K,MASHV])
 await p.evaluate(()=>window.__g.scene.getScene('BattleScene').ringBell())
 let last='',n=0;const st=Date.now();const cap=kind==='fast'?20000:26000
 while(Date.now()-st<cap){const r=await p.evaluate(()=>{const s=window.__g.scene.getScene('BattleScene');return [s.phase,s.logText,s.stage.playing]});
  if(r[0]==='victory'||r[0]==='defeat')break
  if(kind==='fast'&&r[0]==='player_menu'&&n<1){n++;await p.evaluate(()=>window.__hold=1);await p.waitForTimeout(150);await p.screenshot({path:`${D}/${size}_${mode}_menu.png`});await p.evaluate(()=>window.__hold=0)}
  if(kind==='fast'&&r[0]==='ending'){await p.evaluate(()=>{const s=window.__g.scene.getScene('BattleScene');s.time.timeScale=1;s.tweens.timeScale=1});for(let k=0;k<4;k++){await p.screenshot({path:`${D}/${size}_${mode}_fin${k}.png`});await p.waitForTimeout(450)}}
  if(kind==='shots'&&n<22&&r[1]!==last){last=r[1];await p.waitForTimeout(r[2]?420:0);await p.screenshot({path:`${D}/${size}_${mode}_${String(n++).padStart(2,'0')}.png`});}
  await p.waitForTimeout(kind==='fast'?100:40)}
 console.log('fps',await p.evaluate(()=>Math.round(window.__g.loop.actualFps*10)/10),'elapsed',Date.now()-st);console.log(size,mode,JSON.stringify(await p.evaluate(()=>{clearInterval(window.__bot);const s=window.__g.scene.getScene('BattleScene');return {phase:s.phase,fin:s.finishText,hp:s.players.concat(s.rivals).map(u=>Math.round(u.hp/u.maxHp*100)).join('/'),turns:window.__n,menuMin:Math.min(...window.__mn),log:s.logText,use:Object.entries(window.__use).map(x=>x.join(':')).join(' ')}})))
 if(kind==='shots')await p.screenshot({path:`${D}/${size}_${mode}_end.png`})
 await p.evaluate(()=>{const s=window.__g.scene;s.stop('BattleScene');s.start('DojoScene')});await p.waitForTimeout(300)}
}catch(e){console.log('FAIL',String(e).slice(0,400));}
await b.close();srv.close()