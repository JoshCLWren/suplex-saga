import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {gzipSync} from 'node:zlib';
import {chromium} from 'playwright-core';
const root=process.cwd(), mode='reload', full=mode==='after', three=root+'/node_modules/three';
const bundle=fs.readFileSync(mode==='before'?'baseline-bundle.js':'dist/bundle.js');
const bundleGzip=gzipSync(bundle), phaserGzip=gzipSync(fs.readFileSync(root+'/node_modules/phaser/dist/phaser.min.js'));
let started=0;const requests=[], errors=[], missing=[], marks={}, timings={}, actions=[], drill={}, standings={};let browser;
const elapsed=()=>Date.now()-started;
const mime={'.js':'application/javascript','.html':'text/html','.json':'application/json','.png':'image/png','.webp':'image/webp','.glb':'model/gltf-binary','.ttf':'font/ttf','.mp3':'audio/mpeg','.wav':'audio/wav','.ogg':'audio/ogg','.wasm':'application/wasm'};
const server=http.createServer((q,r)=>{
  const url=new URL(q.url,'http://localhost').pathname;
  let f=url.startsWith('/__three/')?three+url.replace('/__three',''):root+(url==='/'?'/index.html':url);
  const at=elapsed();
  try{
    let b,encoding;
    if(url==='/dist/bundle.js') {b=bundleGzip;encoding='gzip';}
    else if(url==='/__phaser.js') {b=phaserGzip;encoding='gzip';}
    else {b=fs.readFileSync(f);if(url.startsWith('/__three/')&&f.endsWith('.js')){b=Buffer.from(String(b).replace(/from\s+['"]three['"]/g,"from '/__three/build/three.module.js'"));}if(/\.(js|html|json|css)$/.test(url)){b=gzipSync(b);encoding='gzip'}}
    requests.push({url,at,bodyBytes:b.length,encoding:encoding??'identity'});
    r.writeHead(200,{'content-type':url==='/'?mime['.html']:mime[path.extname(f)]??'application/octet-stream','content-length':b.length,'cache-control':'no-store','access-control-allow-origin':'*',...(encoding?{'content-encoding':encoding}:{})});r.end(b);
  }catch(e){missing.push(url);r.writeHead(404);r.end(String(e))}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port;
const summary=()=>{const total=(limit)=>requests.filter(r=>r.at<=limit).reduce((s,r)=>s+r.bodyBytes,0);return {marks,timings,rawBundleBytes:bundle.length,gzipBundleBytes:bundleGzip.length,byMark:Object.fromEntries(Object.entries(marks).map(([k,v])=>[k,{bytesRequested:total(v),requests:requests.filter(r=>r.at<=v).length}])),legacyRooms:requests.filter(r=>r.url.match(/\/room_[a-z]+\.webp$/)),legacyDolls:requests.filter(r=>r.url.includes('/sprites/doll/')&&!['weapons.webp','food.webp','reaper.webp','clerk_mop.webp'].some(s=>r.url.endsWith('/'+s))),models:requests.filter(r=>r.url.includes('/source-quality/')&&r.url.endsWith('.glb')),requests,actions,drill,standings,missing,errors}};
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??'/tmp/chromium',headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 const p=await ctx.newPage();p.setDefaultTimeout(150000);
 p.on('pageerror',e=>{errors.push(String(e));console.error(e)});
 p.on('response',r=>{if(r.status()>=400)missing.push(r.status()+' '+r.url())});
 const cdp=await ctx.newCDPSession(p);
 await cdp.send('Performance.enable');await cdp.send('Network.enable');await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});
 await p.route('https://cdn.jsdelivr.net/npm/**',async route=>{
  const u=route.request().url();
  if(u.includes('/phaser@'))return route.fulfill({status:302,headers:{location:base+'/__phaser.js','access-control-allow-origin':'*'}});
  if(u.includes('/three@0.170.0/')){let rel=u.split('/three@0.170.0/')[1],f=rel==='+esm'?'build/three.module.js':rel.replace(/\/\+esm$/,'');return route.fulfill({contentType:'application/javascript',body:"export * from '"+base+"/__three/"+f+"';",headers:{'access-control-allow-origin':'*'}})}
  return route.abort();
 });
 await p.addInitScript(()=>{let s=1;Math.random=()=>((s=Math.imul(s,1664525)+1013904223|0)>>>0)/4294967296});
 const mark=async k=>{marks[k]=elapsed();timings[k]=Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.filter(m=>['ScriptDuration','TaskDuration','JSHeapUsedSize'].includes(m.name)).map(m=>[m.name,m.value]));console.log(k,marks[k],timings[k])};
 const shot=k=>p.screenshot({path:mode+'-'+k+'.png'});
 started=Date.now();await p.goto(base+'/',{waitUntil:'commit'});
 await p.waitForFunction(()=>document.querySelector('#btn-start-new')&&!document.querySelector('#btn-start-new').disabled);
 await mark('title');await shot('title');
 await p.locator('#btn-start-new').click();await p.waitForSelector('[data-c=face].painted');await p.locator('[data-c=choose]').click();await p.waitForSelector('[data-model-id=kojiro-sakamoto] .painted');await mark('selector');await shot('selector');
 await p.locator('[data-model-id=kojiro-sakamoto]').click();await p.locator('[data-c=start]').click();await p.waitForSelector('.gym-panel');await mark('gym');await shot('gym');
 const readStandings=()=>p.evaluate(()=>({summary:document.querySelector('[data-gym-standings]').textContent,open:document.querySelector('.gym-standings').open,rows:Array.from(document.querySelectorAll('[data-gym-standing]')).map(r=>({id:r.dataset.gymStanding,place:Number(r.dataset.gymPlace),player:r.classList.contains('gym-standing-player'),cells:Array.from(r.cells).map(c=>c.textContent)}))}));
 standings.beforeCollapsed=await readStandings();assert.equal(standings.beforeCollapsed.open,false);assert.equal(standings.beforeCollapsed.rows.length,10);assert(standings.beforeCollapsed.rows.every(r=>r.place===1&&r.cells[0]==='T-1'&&r.cells[3]==='950'));
 assert(!standings.beforeCollapsed.rows.some(r=>r.cells[1].includes('Esteban')));
 await p.waitForFunction(()=>Array.from(document.querySelectorAll('.gym-panel .face')).every(f=>f.classList.contains('painted')));const beforeRequests=requests.length;await p.locator('[data-gym-standings]').click();await p.waitForTimeout(200);standings.beforeOpen=await readStandings();assert.equal(standings.beforeOpen.open,true);assert.equal(requests.length,beforeRequests);await shot('standings-before');await p.locator('[data-gym-standings]').click();
 console.log('BEFORE STANDINGS',JSON.stringify(standings.beforeOpen));
 const expected=standings.beforeCollapsed.rows;
 await p.reload({waitUntil:'commit'});await p.waitForSelector('#btn-continue');await p.locator('#btn-continue').click();await p.waitForSelector('.gym-panel');
 standings.reloadedCollapsed=await readStandings();assert.equal(standings.reloadedCollapsed.open,false);assert.deepEqual(standings.reloadedCollapsed.rows,expected);
 await p.locator('[data-gym-standings]').click();standings.reloadedOpen=await readStandings();assert.equal(standings.reloadedOpen.open,true);assert.deepEqual(standings.reloadedOpen.rows,expected);
 await shot('standings-reloaded');assert.deepEqual(errors,[]);assert.deepEqual(missing,[]);assert.equal(summary().models.length,0);console.log('RELOADED STANDINGS',JSON.stringify(standings.reloadedOpen));
}catch(e){errors.push(String(e));console.error(e);process.exitCode=1}finally{
 fs.writeFileSync(mode+'-network.json',JSON.stringify(summary(),null,2));console.log('SUMMARY',JSON.stringify({...summary(),requests:undefined}));await browser?.close();server.close();
}
