import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {gzipSync} from 'node:zlib';
import {chromium} from 'playwright-core';
const root=process.cwd(), mode=process.argv[2], full=mode==='after', three=root+'/node_modules/three';
const bundle=fs.readFileSync(mode==='before'?'baseline-bundle.js':'dist/bundle.js');
const bundleGzip=gzipSync(bundle), phaserGzip=gzipSync(fs.readFileSync(root+'/node_modules/phaser/dist/phaser.min.js'));
let started=0;const requests=[], errors=[], missing=[], marks={}, timings={}, actions=[], drill={}, standings={}, audioSamples={};let browser;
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
const summary=()=>{const total=(limit)=>requests.filter(r=>r.at<=limit).reduce((s,r)=>s+r.bodyBytes,0);return {marks,timings,rawBundleBytes:bundle.length,gzipBundleBytes:bundleGzip.length,byMark:Object.fromEntries(Object.entries(marks).map(([k,v])=>[k,{bytesRequested:total(v),requests:requests.filter(r=>r.at<=v).length}])),legacyRooms:requests.filter(r=>r.url.match(/\/room_[a-z]+\.webp$/)),legacyDolls:requests.filter(r=>r.url.includes('/sprites/doll/')&&!['weapons.webp','food.webp','reaper.webp','clerk_mop.webp'].some(s=>r.url.endsWith('/'+s))),models:requests.filter(r=>r.url.includes('/source-quality/')&&r.url.endsWith('.glb')),requests,actions,drill,standings,audioSamples,missing,errors}};
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??'/tmp/chromium',headless:true,ignoreDefaultArgs:['--disable-dev-shm-usage'],args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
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
 await p.addInitScript(()=>{
   let s=1;Math.random=()=>((s=Math.imul(s,1664525)+1013904223|0)>>>0)/4294967296;
   // A previously unmuted preference from the existing engine is retained, not deleted/overwritten.
   if(localStorage.getItem('suplex_saga_mute')===null)localStorage.setItem('suplex_saga_mute','false');
   const counts=globalThis.__audioProbe={contexts:0,resumes:0,bufferStarts:0,oscillatorStarts:0,mediaPlays:0};
   for(const key of ['AudioContext','webkitAudioContext']){
     const original=window[key];if(typeof original==='function')window[key]=new Proxy(original,{construct(t,a,n){counts.contexts++;return Reflect.construct(t,a,n)}});
   }
   const hook=(ctor,key,name)=>{const proto=window[ctor]?.prototype;const original=proto?.[key];if(typeof original==='function')proto[key]=function(...args){counts[name]++;return original.apply(this,args)};};
   hook('AudioContext','resume','resumes');hook('AudioBufferSourceNode','start','bufferStarts');hook('OscillatorNode','start','oscillatorStarts');hook('HTMLMediaElement','play','mediaPlays');
 });
 const audioSample=async k=>{
  const sample=await p.evaluate(()=>{const button=document.querySelector('#btn-battle-mute,#btn-toggle-mute');return {probe:globalThis.__audioProbe,pref:localStorage.getItem('suplex_saga_mute'),button:button&&{disabled:button.disabled,aria:button.getAttribute('aria-label'),text:button.textContent}}});
  sample.audioRequests=requests.filter(r=>r.url.includes('/assets/audio/')).map(r=>r.url);
  audioSamples[k]=sample;
  assert.equal(sample.pref,'false','old mute preference rewritten');
  assert.deepEqual(sample.probe,{contexts:0,resumes:0,bufferStarts:0,oscillatorStarts:0,mediaPlays:0});
  assert.deepEqual(sample.audioRequests,[]);
  if(k==='firstMenu'){assert(sample.button);assert.equal(sample.button.disabled,true);assert.equal(sample.button.aria,'Sound temporarily disabled');assert.equal(sample.button.text,'🔇');}
  console.log('AUDIO',k,JSON.stringify(sample));
 };
 const mark=async k=>{marks[k]=elapsed();timings[k]=Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.filter(m=>['ScriptDuration','TaskDuration','JSHeapUsedSize'].includes(m.name)).map(m=>[m.name,m.value]));console.log(k,marks[k],timings[k])};
 const shot=async k=>{const png=await cdp.send('Page.captureScreenshot',{format:'png',fromSurface:false});fs.writeFileSync('fourth-proof.local/'+k+'.png',Buffer.from(png.data,'base64'));};
 started=Date.now();await p.goto(base+'/',{waitUntil:'commit'});
 await p.waitForFunction(()=>document.querySelector('#btn-start-new')&&!document.querySelector('#btn-start-new').disabled);
 await mark('title');await audioSample('title');await shot('title');
 await p.locator('#btn-start-new').click();await p.waitForSelector('[data-c=face].painted');await p.locator('[data-c=choose]').click();await p.waitForSelector('[data-model-id=kojiro-sakamoto] .painted');await mark('selector');await shot('selector');
 await p.locator('[data-model-id=kojiro-sakamoto]').click();await p.locator('[data-c=start]').click();await p.waitForSelector('.gym-panel');await mark('gym');await audioSample('gym');await shot('gym');
 const readStandings=()=>p.evaluate(()=>({summary:document.querySelector('[data-gym-standings]').textContent,open:document.querySelector('.gym-standings').open,rows:Array.from(document.querySelectorAll('[data-gym-standing]')).map(r=>({id:r.dataset.gymStanding,place:Number(r.dataset.gymPlace),player:r.classList.contains('gym-standing-player'),cells:Array.from(r.cells).map(c=>c.textContent)}))}));
 standings.beforeCollapsed=await readStandings();assert.equal(standings.beforeCollapsed.open,false);assert.equal(standings.beforeCollapsed.rows.length,10);assert(standings.beforeCollapsed.rows.every(r=>r.place===1&&r.cells[0]==='T-1'&&r.cells[3]==='950'));
 assert(!standings.beforeCollapsed.rows.some(r=>r.cells[1].includes('Esteban')));
 await p.waitForFunction(()=>Array.from(document.querySelectorAll('.gym-panel .face')).every(f=>f.classList.contains('painted')));const beforeRequests=requests.length;await p.locator('[data-gym-standings]').click();await p.waitForTimeout(200);standings.beforeOpen=await readStandings();assert.equal(standings.beforeOpen.open,true);assert.equal(requests.length,beforeRequests);await shot('standings-before');await p.locator('[data-gym-standings]').click();
 console.log('BEFORE STANDINGS',JSON.stringify(standings.beforeOpen));
 const snap=()=>p.evaluate(()=>({cash:window.game.state.cash,wins:window.game.state.wins,hero:document.querySelector('.gym-hero').innerText,disabled:document.querySelector('[data-gym-drill]')?.disabled??null}));
 drill.before=await snap();assert.equal(drill.before.disabled,false);
 await p.locator('[data-gym-drill]').click();await p.waitForFunction(()=>document.querySelector('[data-gym-drill]')?.disabled);
 drill.first=await snap();assert.equal(drill.first.cash,drill.before.cash+16);assert.equal(drill.first.disabled,true);await shot('drill-used');console.log('FIRST DRILL',JSON.stringify(drill));
 await p.getByRole('button',{name:'Tane Whakatau · Singles'}).click();await mark('booked');
 await p.waitForSelector('#btn-ring-bell');await p.locator('#btn-ring-bell').click();
 await p.waitForSelector('[data-menu]:not([disabled])');await mark('firstMenu');await audioSample('firstMenu');assert.equal(await p.locator('[data-menu="flee"]').count(),0);await shot('first-menu');console.log('firstMenuButtons',await p.locator('[data-menu]').allTextContents());
 if(full){
  // Use only visible, enabled ordinary menu buttons; never set battle state, speed or HP.
  const priority=['pin','escape:break','get_in','return','wrench','letgo','move:spinebuster','move:body_slam','move:sidewalk_slam','move:leg_drop','move:iron_forearm','move:body_kick','move:quick_jabs','move:stomp','rest'];
  const more=p.locator('[data-more]');
  const pick=async()=>{
    const available=new Set(), snapshots=new Set();
    for(let i=0;i<8;i++){
      const pageKeys=await p.locator('[data-menu]:not([disabled])').evaluateAll(bs=>bs.map(b=>b.dataset.menu));assert(!pageKeys.includes('flee'),'Sanctioned bout exposed incidental-fight free exit');
      const sig=pageKeys.join('|');if(snapshots.has(sig))break;
      snapshots.add(sig);for(const k of pageKeys)if(k)available.add(k);
      if(!(await more.count()))break;await more.click();
    }
    const key=priority.find(k=>available.has(k))??[...available].find(k=>k.startsWith('move:'))??[...available].find(k=>!['flee','escape:tap','cheat','throw_weapon'].includes(k));
    if(!key)throw Error('No legal action '+JSON.stringify([...available]));
    for(let i=0;i<8;i++){const loc=p.locator('[data-menu="'+key+'"]:not([disabled])');if(await loc.count())return {key,loc};if(!await more.count())break;await more.click();}
    throw Error('Selected action not visible '+key);
  };
  for(let turn=0;turn<18;turn++){
    if(await p.locator('#btn-return-dojo').isVisible())break;
    const {key,loc}=await pick();const label=(await loc.innerText()).replace(/\s+/g,' ');
    const row={turn:turn+1,key,label,at:elapsed()};actions.push(row);console.log('ACTION',JSON.stringify(row));
    await loc.scrollIntoViewIfNeeded();await loc.click();
    // Catch one visible mid-action scene before the next ordinary menu. Keep no controls forced.
    await p.waitForTimeout(750);if(turn<5)await shot('action-'+(turn+1));
    await p.waitForFunction(()=>document.querySelector('#btn-return-dojo')?.checkVisibility()||Array.from(document.querySelectorAll('[data-menu]:not([disabled])')).some(b=>b.checkVisibility()),null,{timeout:150000});
    row.returned=elapsed();row.log=await p.locator('.battle-log').count()?await p.locator('.battle-log').first().innerText():'';await audioSample('turn'+(turn+1));
  }
  assert(await p.locator('#btn-return-dojo').isVisible(),'Match did not finish within 18 ordinary actions');
  marks.result=elapsed();await audioSample('result');const result=await p.locator('.modal-panel').innerText();console.log('result',result);standings.resultNote=result;if(result.includes('MATCH VICTORY')){assert(result.includes('Your popularity is tracked in the gym.'));assert(!result.includes('Popularity gets you title shots.'));}await shot('result');
  await p.locator('#btn-return-dojo').click();await p.waitForSelector('.gym-panel');await mark('returned');await audioSample('returned');await shot('returned');
  standings.afterCollapsed=await readStandings();assert.equal(standings.afterCollapsed.open,false);
  await p.waitForFunction(()=>Array.from(document.querySelectorAll('.gym-panel .face')).every(f=>f.classList.contains('painted')));const postRequests=requests.length;await p.locator('[data-gym-standings]').click();await p.waitForTimeout(200);
  standings.afterOpen=await readStandings();assert.equal(standings.afterOpen.open,true);assert.equal(standings.afterOpen.rows.length,10);assert.equal(requests.length,postRequests);
  const player=standings.afterOpen.rows.find(r=>r.player), tane=standings.afterOpen.rows.find(r=>r.cells[1]==='Tane Whakatau');
  assert(player&&tane);if(player.cells[2]==='1–0'){assert.equal(player.cells[3],'1015');assert.equal(player.place,1);assert.equal(tane.cells[2],'0–1');assert.equal(tane.cells[3],'910');assert.equal(tane.place,10);}else{assert.equal(player.cells[2],'0–1');assert.equal(player.cells[3],'905');assert.equal(player.place,10);assert.equal(tane.cells[2],'1–0');assert.equal(tane.cells[3],'995');assert.equal(tane.place,1);}
  await shot('standings-after');console.log('AFTER STANDINGS',JSON.stringify(standings.afterOpen));
  drill.returned=await snap();assert.equal(drill.returned.disabled,false);assert(/1 W \/ 0 L|0 W \/ 1 L/.test(drill.returned.hero));console.log('RETURNED AND REPLENISHED',JSON.stringify(drill));
  // Genuine post-settlement reload/Continue. Compare data, not injected saved state.
  const settledRows=standings.afterOpen.rows;
  await p.reload({waitUntil:'commit'});await p.waitForSelector('#btn-continue');await p.locator('#btn-continue').click();await p.waitForSelector('.gym-panel');
  await audioSample('continue');standings.reloadedCollapsed=await readStandings();assert.equal(standings.reloadedCollapsed.open,false);assert.deepEqual(standings.reloadedCollapsed.rows,settledRows);
  await p.locator('[data-gym-standings]').click();standings.reloadedOpen=await readStandings();assert.deepEqual(standings.reloadedOpen.rows,settledRows);await shot('standings-reloaded');
  console.log('RELOADED SETTLED STANDINGS',JSON.stringify(standings.reloadedOpen));

 }
 assert.deepEqual(errors,[]);assert.deepEqual(missing,[]);
 assert(requests.some(r=>r.url.endsWith('kojiro-sakamoto.9991fdf3.glb')));assert(requests.some(r=>r.url.endsWith('tane-whakatau.bacdcb5b.glb')));
 if(full){assert(!summary().legacyRooms.length);assert(!summary().legacyDolls.length);assert.equal(summary().models.length,2);}
}catch(e){errors.push(String(e));console.error(e);process.exitCode=1}finally{
 fs.writeFileSync('fourth-proof.local/phone-result.json',JSON.stringify(summary(),null,2));console.log('SUMMARY',JSON.stringify({...summary(),requests:undefined}));await browser?.close();server.close();
}
