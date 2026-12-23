import {chromium} from 'playwright-core';import http from 'http';import fs from 'fs';import path from 'path'
const root=path.resolve(import.meta.dirname,'../..'),D=path.join(import.meta.dirname,'shots');fs.mkdirSync(D,{recursive:true})
const T={'.html':'text/html','.js':'text/javascript','.png':'image/png','.webp':'image/webp','.ttf':'font/ttf','.wav':'audio/wav','.mp3':'audio/mpeg'}
const srv=http.createServer((q,r)=>{const f=path.join(root,decodeURIComponent(new URL(q.url,'http://x').pathname));fs.readFile(f,(e,b)=>{if(e){r.writeHead(404);r.end()}else{if(f.endsWith('bundle.js'))b=Buffer.from(b.toString().replace('window.game = {','window.__g=game;window.__ui=ui;window.__gs=gameState;window.game = {'));r.writeHead(200,{'content-type':T[path.extname(f)]??'application/octet-stream'});r.end(b)}})});await new Promise(r=>srv.listen(0,'127.0.0.1',r))
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader',...(process.env.GPU?['--use-gl=angle','--use-angle=gl','--ignore-gpu-blocklist']:[])]})
const S={port:[390,844],land:[844,390],desk:[1280,800]},t0=Date.now(),LIMIT=+(process.env.LIMIT??48)*1000
const shot=async(p,f)=>{await p.evaluate(()=>window.__draw?.(true));await p.waitForTimeout(120);await p.screenshot({path:f});await p.evaluate(()=>window.__draw?.(false))}





const [size,mode]=process.argv.slice(2);const [w,h]=S[size];const c=await b.newContext({viewport:{width:w,height:h},isMobile:size!=='desk',hasTouch:size!=='desk'});const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',String(e.stack).slice(0,1500)));
await p.goto(`http://127.0.0.1:${srv.address().port}/index.html`);await p.waitForFunction("!document.getElementById('btn-start-new').disabled",null,{timeout:40000});await p.click('#btn-start-new');await p.click('[data-c=start]');await p.waitForTimeout(500)
p.setDefaultTimeout(4000);const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.evaluate(()=>window.__ui.openModal('train',{station:'squat_rack'}));await p.waitForTimeout(500);await p.screenshot({path:`${D}/squat_${size}_0.png`});
const go=p.locator('button').filter({hasText:/start|begin|lift/i}).first();await go.click();await p.waitForTimeout(2500);await p.screenshot({path:`${D}/squat_${size}_1.png`});
console.log(size,'buttons off screen:',await p.evaluate(()=>[...document.querySelectorAll('#ui-root button')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&(r.right>innerWidth||r.left<0||r.bottom>innerHeight||r.top<0)}).map(e=>e.innerText.slice(0,30)).join('|')||'none'),'errors',errs);await b.close();srv.close()
