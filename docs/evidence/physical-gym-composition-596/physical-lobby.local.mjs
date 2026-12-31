import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {chromium} from 'playwright-core';
import * as esbuild from 'esbuild';
import {moveBundle} from './scripts/move-bundle.mjs';
const root=process.cwd(),mode=process.argv[2]??'before';
const phaserGlobal={name:'phaser-global',setup(b){b.onResolve({filter:/^phaser$/},()=>({path:'phaser',namespace:'phaser-global'}));b.onLoad({filter:/.*/,namespace:'phaser-global'},()=>({contents:'module.exports = globalThis.Phaser;',loader:'js'}));}};
const observe={name:'observe-only',setup(b){b.onLoad({filter:/\/src\/main\.ts$/},({path:p})=>({contents:fs.readFileSync(p,'utf8').replace('window.game = {','window.__g=game;window.game = {'),loader:'ts'}));}};
const game=(await esbuild.build({absWorkingDir:root,entryPoints:['src/main.ts'],bundle:true,write:false,format:'iife',plugins:[phaserGlobal,moveBundle,observe],logLevel:'error'})).outputFiles[0].text;
if(!game.includes('__g = game'))throw Error('read-only hook missing');
const types={'.js':'application/javascript','.html':'text/html','.json':'application/json','.png':'image/png','.webp':'image/webp','.glb':'model/gltf-binary','.ttf':'font/ttf','.mp3':'audio/mpeg','.wav':'audio/wav','.ogg':'audio/ogg','.wasm':'application/wasm'};
const missing=[],errors=[];
const server=http.createServer((q,r)=>{const u=new URL(q.url,'http://local').pathname;if(u==='/dist/bundle.js')return r.writeHead(200,{'Content-Type':'application/javascript'}).end(game);if(u==='/__phaser.js')return r.writeHead(200,{'Content-Type':'application/javascript'}).end(fs.readFileSync(root+'/node_modules/phaser/dist/phaser.min.js'));let f=root+(u==='/'?'/index.html':u);try{const b=fs.readFileSync(f);r.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'}).end(b)}catch(e){missing.push(u);r.writeHead(404).end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({executablePath:'/tmp/chromium',headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const results=[];
try{
 const ctx=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1});
 const p=await ctx.newPage();p.setDefaultTimeout(120000);p.on('pageerror',e=>{errors.push(String(e));console.error(e)});
 await p.addInitScript(()=>{let s=1;Math.random=()=>((s=Math.imul(s,1664525)+1013904223|0)>>>0)/4294967296});
 await p.route('https://cdn.jsdelivr.net/npm/phaser@**',r=>r.fulfill({path:root+'/node_modules/phaser/dist/phaser.min.js',contentType:'application/javascript'}));
 await p.goto('http://127.0.0.1:'+server.address().port);
 await p.waitForFunction(()=>document.querySelector('#btn-start-new')&&!document.querySelector('#btn-start-new').disabled);
 await p.locator('#btn-start-new').click();await p.waitForSelector('[data-c=face].painted');await p.locator('[data-c=choose]').click();await p.waitForSelector('[data-model-id=tane-whakatau] .painted');await p.locator('[data-model-id=tane-whakatau]').click();await p.locator('[data-c=start]').click();await p.waitForSelector('.gym-panel');

 await p.setViewportSize({width:390,height:844});await p.waitForTimeout(400);
 const receipt=await p.evaluate(()=>{const g=document.querySelector('.gym-goal'),p=g?.querySelector('p');return {text:g?.textContent,display:g&&getComputedStyle(g).display,border:g&&getComputedStyle(g).borderTopWidth,pFont:p&&getComputedStyle(p).fontSize,innerWidth:window.innerWidth};});
 if(receipt.display!=='grid'||receipt.border!=='1px'||receipt.pFont!=='13px'||!receipt.text)throw Error('Current goal stylesheet missing '+JSON.stringify(receipt));results.push(receipt);await p.screenshot({path:'physical-exact-lobby.png'});console.log(JSON.stringify(receipt));
}finally{fs.writeFileSync('physical-exact-lobby.json',JSON.stringify({results,errors,missing},null,2));await browser.close();server.close();}
