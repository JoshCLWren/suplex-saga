import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { gzipSync } from 'node:zlib';
const root=process.cwd(),desired=process.argv[2]??'train_sets';
const bundle=gzipSync(fs.readFileSync(root+'/dist/bundle.js')),phaser=gzipSync(fs.readFileSync(root+'/node_modules/phaser/dist/phaser.min.js'));
const requests=[],errors=[],missing=[],result={desired,attempts:[],actions:[]};let ctx,page;
const types={'.js':'application/javascript','.html':'text/html','.json':'application/json','.png':'image/png','.webp':'image/webp','.glb':'model/gltf-binary','.ttf':'font/ttf','.mp3':'audio/mpeg','.wav':'audio/wav','.ogg':'audio/ogg','.wasm':'application/wasm'};
const server=http.createServer((q,r)=>{const u=new URL(q.url,'http://local').pathname;let type=types[path.extname(u)]??'application/octet-stream',b,encoding;
 try{if(u==='/'){type='text/html';b=fs.readFileSync(root+'/index.html')}else if(u==='/dist/bundle.js'){b=bundle;encoding='gzip'}else if(u==='/__phaser.js'){b=phaser;encoding='gzip'}else if(u.startsWith('/assets/'))b=fs.readFileSync(root+u);else {missing.push(u);r.writeHead(404).end();return}
 requests.push({url:u,bytes:b.length});r.writeHead(200,{'content-type':type,'cache-control':'no-store',...(encoding?{'content-encoding':encoding}:{})});r.end(b);
 }catch(e){missing.push(u);r.writeHead(404).end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??'/tmp/chromium',headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const base='http://127.0.0.1:'+server.address().port;
const snap=async()=>{await page.waitForFunction(()=>{const raw=localStorage.getItem('suplex_saga_gym_v1');if(!raw)return false;const d=JSON.parse(raw),g=d.activeGoalOffer?.good;return g&&document.querySelector('[data-gym-goal]')?.textContent===g.title+' · '+g.progress+'/'+g.target});return page.evaluate(()=>{const d=JSON.parse(localStorage.getItem('suplex_saga_gym_v1')),w=d.wrestlers[d.rosterIds[0]],goal=d.activeGoalOffer.good;return {kind:goal.kind,id:goal.id,progress:goal.progress,target:goal.target,reward:goal.rewardKind,count:d.goalsCompleted,cash:d.cash,salary:d.salaryMultiplier,strike:w.strike,grapple:w.grapple,bonusStrike:w.bonusStrike,bonusGrapple:w.bonusGrapple,face:w.faceMeter,wins:d.wins,losses:d.losses,drillUsed:document.querySelector('[data-gym-drill]').disabled,marker:d.gymDrillAtMatch,text:document.querySelector('.gym-goal').innerText}})};
const shot=(name)=>page.screenshot({path:desired+'-'+name+'.png'});
try{
 for(let seed=1;seed<=10;seed++){
  ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});page=await ctx.newPage();page.setDefaultTimeout(120000);page.on('pageerror',e=>errors.push(String(e)));page.on('response',r=>{if(r.status()>=400)missing.push(r.url())});
  await page.addInitScript(initial=>{let s=initial;Math.random=()=>((s=Math.imul(s,1664525)+1013904223|0)>>>0)/4294967296},seed);
  await page.route('https://cdn.jsdelivr.net/npm/phaser@**',r=>r.fulfill({path:root+'/node_modules/phaser/dist/phaser.min.js',contentType:'application/javascript'}));
  await page.goto(base+'/');await page.waitForFunction(()=>document.querySelector('#btn-start-new')&&!document.querySelector('#btn-start-new').disabled);
  await page.locator('#btn-start-new').click();await page.waitForSelector('[data-c=face].painted');await page.locator('[data-c=choose]').click();await page.waitForSelector('[data-model-id=kojiro-sakamoto] .painted');
  await page.locator('[data-model-id=kojiro-sakamoto]').click();await page.locator('[data-c=start]').click();await page.waitForSelector('[data-gym-goal]');
  const first=await snap();result.attempts.push({seed,kind:first.kind,reward:first.reward});console.log('SEED',seed,first.kind,first.reward);
  if(first.kind===desired){result.seed=seed;result.before=first;break}
  await ctx.close();ctx=null;page=null;
 }
 assert(page,'no seeded ordinary goal generated');assert.equal(result.before.count,0);assert.equal(result.before.progress,0);assert.equal(result.before.drillUsed,false);
 await shot('new-goal');await page.locator('[data-gym-drill]').click();await page.waitForFunction(()=>document.querySelector('[data-gym-drill]').disabled);
 result.firstDrill=await snap();assert.equal(result.firstDrill.cash,result.before.cash+16);assert.equal(result.firstDrill.progress,desired==='train_sets'?1:0);await shot('first-drill');
 await page.waitForTimeout(500);await page.reload();await page.waitForFunction(()=>document.querySelector('#btn-continue')?.checkVisibility()&&!document.querySelector('#btn-continue').disabled);await page.locator('#btn-continue').click();await page.waitForSelector('[data-gym-goal]');result.reloaded=await snap();assert.deepEqual(result.reloaded,result.firstDrill);await shot('reloaded');
 const priority=['pin','escape:break','get_in','return','wrench','letgo','move:spinebuster','move:body_slam','move:sidewalk_slam','move:leg_drop','move:iron_forearm','move:body_kick','move:quick_jabs','move:stomp','rest'];
 const choose=async()=>{
  const available=new Set(),seen=new Set(),more=page.locator('[data-more]');
  for(let i=0;i<8;i++){const keys=await page.locator('[data-menu]:not([disabled])').evaluateAll(bs=>bs.map(b=>b.dataset.menu));if(seen.has(keys.join('|')))break;seen.add(keys.join('|'));for(const k of keys)available.add(k);if(!await more.count())break;await more.click()}
  const key=priority.find(x=>available.has(x))??[...available].find(k=>k.startsWith('move:'))??[...available].find(k=>!['flee','escape:tap','cheat','throw_weapon'].includes(k));if(!key)throw Error('No legitimate menu '+JSON.stringify([...available]));
  for(let i=0;i<8;i++){const loc=page.locator('[data-menu="'+key+'"]:not([disabled])');if(await loc.count())return {key,loc};if(!await more.count())break;await more.click()}
  throw Error('Visible legal action missing '+key)
 };
 for(let bout=0;bout<(desired==='win_clean'?2:1);bout++){
  await page.getByRole('button',{name:'Tane Whakatau · Singles'}).click();await page.waitForSelector('#btn-ring-bell');await page.locator('#btn-ring-bell').click();await page.waitForSelector('[data-menu]:not([disabled])');await shot('match-'+bout+'-ready');
  for(let turn=1;turn<=18;turn++){
   if(await page.locator('#btn-return-dojo').isVisible())break;
   const {key,loc}=await choose();const row={bout,turn,key,label:(await loc.innerText()).replace(/\s+/g,' ')};result.actions.push(row);console.log('ACTION',row);
   await loc.scrollIntoViewIfNeeded();await loc.click();await page.waitForTimeout(750);if(turn===1)await shot('match-'+bout+'-action');
   await page.waitForFunction(()=>document.querySelector('#btn-return-dojo')?.checkVisibility()||Array.from(document.querySelectorAll('[data-menu]:not([disabled])')).some(b=>b.checkVisibility()),null,{timeout:150000});
  }
  assert(await page.locator('#btn-return-dojo').isVisible(),'ordinary match did not finish');
  await shot('match-'+bout+'-result');await page.locator('#btn-return-dojo').click();await page.waitForSelector('[data-gym-goal]');result.returned=await snap();console.log('RETURNED',result.returned);await shot('match-'+bout+'-gym');
  if(desired==='train_sets'||result.returned.count>0)break;
  // Another actual legal booking is allowed after a loss; no new goal or payout injected.
  if(!result.returned.drillUsed){await page.locator('[data-gym-drill]').click();await page.waitForFunction(()=>document.querySelector('[data-gym-drill]').disabled)}
 }
 if(desired==='train_sets'){
  assert.equal(result.returned.progress,1);assert.equal(result.returned.count,0);assert.equal(result.returned.drillUsed,false);
  await page.locator('[data-gym-drill]').click();await page.waitForFunction(()=>document.querySelector('[data-gym-drill]').disabled);
  result.completed=await snap();assert.equal(result.completed.count,1);assert.equal(result.completed.progress,0);assert.equal(result.completed.cash,result.returned.cash+16);assert.equal(result.completed.face,Math.min(100,result.returned.face+12));
  if(result.before.reward==='salary_mult')assert.equal(result.completed.salary,Math.round((result.returned.salary+.15)*100)/100);
  else for(const field of ['strike','grapple','bonusStrike','bonusGrapple'])assert.equal(result.completed[field],result.returned[field]+3);
 } else {
  assert(result.returned.count>=1,'no clean win in bounded ordinary bouts');result.completed=result.returned;
 }
 assert(result.completed.text.includes('GOAL COMPLETE:'),'goal reward receipt not visible');await shot('completed-goal');console.log('COMPLETE',result.completed);
 await page.waitForTimeout(500);await page.reload();await page.waitForFunction(()=>document.querySelector('#btn-continue')?.checkVisibility()&&!document.querySelector('#btn-continue').disabled);await page.locator('#btn-continue').click();await page.waitForSelector('[data-gym-goal]');result.reloadedCompletion=await snap();assert.deepEqual(result.reloadedCompletion,result.completed);await shot('completed-reloaded');
 assert.deepEqual(errors,[]);assert.deepEqual(missing,[]);
}catch(e){errors.push(String(e));console.error(e);process.exitCode=1}finally{result.errors=errors;result.missing=missing;result.models=requests.filter(r=>r.url.endsWith('.glb'));fs.writeFileSync(desired+'-goal-phone.json',JSON.stringify(result,null,2));await ctx?.close();await browser.close();server.close();}
