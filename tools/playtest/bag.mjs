import {chromium} from 'playwright-core';import http from 'http';import fs from 'fs';import path from 'path'
const root=path.resolve(import.meta.dirname,'../..'),D=path.join(import.meta.dirname,'shots');fs.mkdirSync(D,{recursive:true})
const T={'.html':'text/html','.js':'text/javascript','.png':'image/png','.webp':'image/webp','.ttf':'font/ttf','.wav':'audio/wav','.mp3':'audio/mpeg'}
const srv=http.createServer((q,r)=>{const f=path.join(root,decodeURIComponent(new URL(q.url,'http://x').pathname));fs.readFile(f,(e,b)=>{if(e){r.writeHead(404);r.end()}else{if(f.endsWith('bundle.js'))b=Buffer.from(b.toString().replace('window.game = {','window.__g=game;window.__ui=ui;window.__gs=gameState;window.game = {'));r.writeHead(200,{'content-type':T[path.extname(f)]??'application/octet-stream'});r.end(b)}})});await new Promise(r=>srv.listen(0,'127.0.0.1',r))
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader',...(process.env.GPU?['--use-gl=angle','--use-angle=gl','--ignore-gpu-blocklist']:[])]})
const S={port:[390,844],land:[844,390],desk:[1280,800]},t0=Date.now(),LIMIT=+(process.env.LIMIT??48)*1000
const shot=async(p,f)=>{await p.evaluate(()=>window.__draw?.(true));await p.waitForTimeout(120);await p.screenshot({path:f});await p.evaluate(()=>window.__draw?.(false))}





const [size,mode]=process.argv.slice(2);const [w,h]=S[size];const c=await b.newContext({viewport:{width:w,height:h},isMobile:size!=='desk',hasTouch:size!=='desk'});const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',String(e.stack).slice(0,1500)));
await p.goto(`http://127.0.0.1:${srv.address().port}/index.html`);await p.waitForFunction("!document.getElementById('btn-start-new').disabled",null,{timeout:40000});await p.click('#btn-start-new');await p.click('[data-c=start]');await p.waitForTimeout(500)
const how=mode;const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.evaluate(how=>{const g=window.__gs;if(how==='spot'){g.data.cash=9999;g.recruitWrestler('bruno');g.data.selectedSpotterId='bruno'}window.__ui.openModal('train',{station:'heavy_bag'})},how);await p.waitForTimeout(500);
await p.screenshot({path:`${D}/bag_${size}_${how}_a.png`});await p.click('#btn-bag-start',{timeout:3000});await p.waitForTimeout(350);await p.screenshot({path:`${D}/bag_${size}_${how}_b.png`});
await p.evaluate(how=>{let n=0;window.__t=setInterval(()=>{const b=window.__ui.bag;if(!b)return clearInterval(window.__t);const s=b.state;if(Math.abs(s.swing-s.period)<0.03&&!(how==='solo'&&n>3)){n++;b.punch(s.hand)}},8)},how);
let shots=0,saw={};const t=Date.now();while(Date.now()-t<24000){const st=await p.evaluate(()=>{const b=window.__ui.bag;return b?{p:b.pose,l:b.state.landed,br:Math.round(b.state.breath)}:null});if(!st)break;if(!saw[st.p]){saw[st.p]=1;await p.screenshot({path:`${D}/bag_${size}_${how}_p${st.p}.png`});console.log(size,how,JSON.stringify(st))}await p.waitForTimeout(30)}
await p.waitForTimeout(300);await p.screenshot({path:`${D}/bag_${size}_${how}_z.png`});console.log(size,how,'errors',errs);await b.close();srv.close()
