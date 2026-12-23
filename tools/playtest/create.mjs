import {chromium} from 'playwright-core';import http from 'http';import fs from 'fs';import path from 'path'
const root=path.resolve(import.meta.dirname,'../..'),D=path.join(import.meta.dirname,'shots');fs.mkdirSync(D,{recursive:true})
const T={'.html':'text/html','.js':'text/javascript','.png':'image/png','.webp':'image/webp','.ttf':'font/ttf','.wav':'audio/wav','.mp3':'audio/mpeg'}
const srv=http.createServer((q,r)=>{const f=path.join(root,decodeURIComponent(new URL(q.url,'http://x').pathname));fs.readFile(f,(e,b)=>{if(e){r.writeHead(404);r.end()}else{if(f.endsWith('bundle.js'))b=Buffer.from(b.toString().replace('window.game = {','window.__g=game;window.__gs=gameState;window.game = {'));r.writeHead(200,{'content-type':T[path.extname(f)]??'application/octet-stream'});r.end(b)}})});await new Promise(r=>srv.listen(0,'127.0.0.1',r))
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader',...(process.env.GPU?['--use-gl=angle','--use-angle=gl','--ignore-gpu-blocklist']:[])]})
const S={port:[390,844],land:[844,390],desk:[1280,800]},t0=Date.now(),LIMIT=+(process.env.LIMIT??48)*1000
const shot=async(p,f)=>{await p.evaluate(()=>window.__draw?.(true));await p.waitForTimeout(120);await p.screenshot({path:f});await p.evaluate(()=>window.__draw?.(false))}


const errs=[];await Promise.all(Object.entries(S).map(async([k,[w,h]])=>{const c=await b.newContext({viewport:{width:w,height:h},isMobile:k!=='desk',hasTouch:k!=='desk'});const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',k,String(e.stack).slice(0,300)));
await p.goto(`http://127.0.0.1:${srv.address().port}/index.html`);await p.waitForFunction("!document.getElementById('btn-start-new').disabled",null,{timeout:40000});await p.click('#btn-start-new');await p.waitForTimeout(500)
await p.screenshot({path:`${D}/create_${k}_1.png`})
await p.fill('[data-c=name]','Josh <b>Hammer</b>');await p.fill('[data-c=stable]','The Pile Drivers');await p.click('[data-type=Giant]');await p.click('[data-c=look]');await p.waitForTimeout(200);await p.screenshot({path:`${D}/create_${k}_2.png`})
await p.click('[data-c=edit]');await p.waitForTimeout(300);await p.screenshot({path:`${D}/create_${k}_3.png`})
await p.locator('.create-stage canvas').click({position:{x:40,y:40}}).catch(()=>{});await p.locator('.create-stage canvas').click();await p.waitForTimeout(200);console.log(k,'tapped:',await p.textContent('[data-look-status]'))
console.log(k,await p.evaluate(()=>[...document.querySelectorAll('.look-editor button')].map(b=>b.textContent.trim()).join('|')))
await p.evaluate(()=>[...document.querySelectorAll('.look-editor button')].find(b=>/done|save|close/i.test(b.textContent)).click())
await p.click('[data-c=start]');await p.waitForTimeout(1200);await p.screenshot({path:`${D}/create_${k}_4.png`})
console.log(k,await p.evaluate(()=>{const d=window.__gs.data;const w=d.wrestlers[d.rosterIds[0]];return JSON.stringify({n:w.name,a:w.archetype,st:d.stableName,hero:d.hero?.name,lead:window.__gs.getLeadWrestler().name})}))
await p.waitForTimeout(500);await p.reload();await p.waitForFunction("!document.getElementById('btn-start-new').disabled",null,{timeout:40000});await p.click('#btn-continue');await p.waitForTimeout(800)
console.log(k,'reload',await p.evaluate(()=>{const d=window.__gs.data;const w=d.wrestlers[d.rosterIds[0]];return JSON.stringify({n:w.name,a:w.archetype,st:d.stableName,moves:w.moves?.map(m=>m.name)})}))
}));await b.close();srv.close()
