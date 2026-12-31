import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {chromium} from './node_modules/playwright-core/index.mjs';
import sparticuz from '/workspace/scratch/067809505b97/suplex-native-recovery/browser/node_modules/@sparticuz/chromium/build/index.js';
import * as esbuild from './node_modules/esbuild/lib/main.js';
import {moveBundle} from './scripts/move-bundle.mjs';
const root=process.cwd();
const phaserGlobal={name:'phaser-global',setup(b){b.onResolve({filter:/^phaser$/},()=>({path:'phaser',namespace:'phaser-global'}));b.onLoad({filter:/.*/,namespace:'phaser-global'},()=>({contents:'module.exports = globalThis.Phaser;',loader:'js'}));}};
const observe={name:'observe-only',setup(b){b.onLoad({filter:/\/src\/scenes\/stage\/referee\.ts$/},({path:p})=>{let contents=fs.readFileSync(p,'utf8');const push=(kind)=>'; (globalThis.__refProof??=[]).push({kind:'+JSON.stringify(kind)+',frame:this.referee.frame.name,y:this.referee.y,metre:this.referee.scaleX*159,expected:this.ring?.refereeMetreAt?.(this.referee.y)??referencePixelsToMetre(this.unit),log:this.scene.logText});';contents=contents.replace('this.referee.setScale(metre / REFEREE_ASSET.pixelsPerMetre);','this.referee.setScale(metre / REFEREE_ASSET.pixelsPerMetre)'+push('depth')).replace('this.referee.setFrame(frame);','this.referee.setFrame(frame)'+push('gesture'));return {contents,loader:'ts'};});b.onLoad({filter:/\/src\/main\.ts$/},({path:p})=>({contents:fs.readFileSync(p,'utf8').replace('window.game = {','window.__g=game;window.game = {'),loader:'ts'}));b.onLoad({filter:/\/src\/scenes\/stage\/modelMove\.ts$/},({path:p})=>({contents:fs.readFileSync(p,'utf8').replace('if (!solo) under(m.o.target, m.hips.b);',`if (!solo) under(m.o.target, m.hips.b);const proof=globalThis.__scaleProof??=( {frames:0,maxDiff:0,moves:{},mismatches:[]} );const actual=sprite.scaleX*PX_PER_METRE, a=m.o.attacker, d=m.o.target, support=u=>u.sprite.scaleX*(u.sprite.frame.cutWidth/256)*(184/1.85),ref=this.scene.stage.referee.referee.scaleX*159;const record={move:m.o.move.id,team:m.o.attacker.team,outcome:m.o.outcome,keep:!!m.o.keep,clip:m.clip,actual,stage:a.unitScale*118/1.85,supportA:support(a),supportB:support(d),ref,zoom:this.scene.cameras.main.zoom};const expectedRef=ringRef(this.scene);function ringRef(scene){const rr=scene.stage.referee.referee;return scene.stage.ring.refereeMetreAt?.(rr.y)??rr.scaleX*159;}record.expectedRef=expectedRef;if(a.team==='player'&&['heavy_forearm','anvil_press_slam'].includes(record.move)&&record.outcome==='land'){const all=globalThis.__approvedNative??={samples:[],pictures:{}};all.samples.push({...record,impact:m.impact,landed:m.landed,aHp:a.hp,dHp:d.hp,aSta:a.sta,aMomentum:a.momentum});const targets=record.move==='anvil_press_slam'?[['press',1605],['impact',2235],['finish',2768.333]]:[['impact',458.33],['finish',1190]];for(const [label,time] of targets){if(Math.abs(m.clip-time)<0.8&&!all.pictures[record.move+':'+label])all.pictures[record.move+':'+label]={clip:m.clip,png:this.canvas.toDataURL('image/png')};}}const diff=Math.max(Math.abs(record.ref-record.expectedRef),Math.abs(record.actual-record.stage),Math.abs(record.actual-record.supportA),Math.abs(record.actual-record.supportB));const ring=this.scene.stage.ring; if(m.envelope&&hips.boundsX&&ring.interiorAt){const lr=ring.interiorAt(m.floor),x=[hips.boundsX[0]+.12,hips.boundsX[1]-.12].map(x=>m.origin+m.dir*x*m.metre).sort((a,b)=>a-b);const outside=Math.max(0,lr[0]-x[0],x[1]-lr[1]);const rp=globalThis.__ringMatch??={frames:0,maxOutside:0,violations:[],moves:{}};rp.frames++;rp.maxOutside=Math.max(rp.maxOutside,outside);rp.moves[record.move+':'+record.outcome]=(rp.moves[record.move+':'+record.outcome]??0)+1;if(outside>.1&&rp.violations.length<30)rp.violations.push({move:record.move,clip:m.clip,origin:m.origin,floor:m.floor,lr,x,outside});} proof.frames++;proof.maxDiff=Math.max(proof.maxDiff,diff);const key=record.team+':'+record.move+':'+record.outcome+':'+record.keep;proof.moves[key]=(proof.moves[key]??0)+1;if(diff>0.001&&proof.mismatches.length<30)proof.mismatches.push(record);`),loader:'ts'}));}};
const game=(await esbuild.build({absWorkingDir:root,entryPoints:['src/main.ts'],bundle:true,write:false,format:'iife',plugins:[phaserGlobal,moveBundle,observe],logLevel:'warning'})).outputFiles[0].text;
if(!game.includes('__scaleProof')||!game.includes('__g = game'))throw Error('observational patch not built');

const types={'.js':'application/javascript','.html':'text/html','.json':'application/json','.png':'image/png','.webp':'image/webp','.glb':'model/gltf-binary','.ttf':'font/ttf','.mp3':'audio/mpeg','.ogg':'audio/ogg','.wasm':'application/wasm'};
const server=http.createServer((q,r)=>{const u=new URL(q.url,'http://local').pathname;if(u==='/dist/bundle.js')return r.writeHead(200,{'Content-Type':'application/javascript'}).end(game);let f=root+(u==='/'?'/index.html':u);try{const b=fs.readFileSync(f);r.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'}).end(b)}catch{r.writeHead(404).end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({executablePath:await sparticuz.executablePath(),headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const errors=[],missing=[],modelRequests=[],audioRequests=[],result={turns:[],standings:{}};
try{
const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
const p=await ctx.newPage();p.setDefaultTimeout(120000);p.on('pageerror',e=>errors.push(String(e)));p.on('response',r=>{if(r.status()>=400)missing.push(r.url());if(r.url().includes('/source-quality/')&&r.url().endsWith('.glb'))modelRequests.push(r.url());if(r.url().includes('/assets/audio/'))audioRequests.push(r.url());});await p.addInitScript(()=>{let s=1;Math.random=()=>((s=Math.imul(s,1664525)+1013904223|0)>>>0)/4294967296});await p.route('https://cdn.jsdelivr.net/npm/phaser@**',route=>route.fulfill({path:process.cwd()+'/node_modules/phaser/dist/phaser.min.js',contentType:'application/javascript'}));await p.goto('http://127.0.0.1:'+server.address().port);
await p.waitForFunction(()=>!document.querySelector('#btn-start-new').disabled);
console.log('TITLE',await p.locator('.title-sub').innerText());await p.screenshot({path:'combined-title-phone.png'});
await p.locator('#btn-start-new').click();await p.waitForSelector('[data-c=face].painted');await p.locator('[data-c=choose]').click();await p.waitForSelector('[data-model-id=kojiro-sakamoto] .painted');await p.screenshot({path:'combined-height-phone-selector.png'});await p.locator('[data-model-id=kojiro-sakamoto]').click();await p.locator('[data-c=start]').click();await p.waitForSelector('.gym-panel');
const standings=()=>p.evaluate(()=>({summary:document.querySelector('[data-gym-standings]').textContent,open:document.querySelector('.gym-standings').open,rows:Array.from(document.querySelectorAll('[data-gym-standing]')).map(r=>({id:r.dataset.gymStanding,place:Number(r.dataset.gymPlace),player:r.classList.contains('gym-standing-player'),cells:Array.from(r.cells).map(c=>c.textContent)}))}));
result.standings.before=await standings();if(result.standings.before.open||result.standings.before.rows.length!==10||result.standings.before.rows.some(r=>r.place!==1||r.cells[3]!=='950'))throw Error('untruthful starting standings');
await p.locator('[data-gym-standings]').click();await p.screenshot({path:'ring-integrated-standings-before.png'});await p.locator('[data-gym-standings]').click();console.log('GYM',await p.locator('.gym-news').innerText());await p.screenshot({path:'combined-gym-phone.png'});
await p.getByRole('button',{name:'Tane Whakatau · Singles'}).click();await p.waitForSelector('#btn-ring-bell');const caption=await p.locator('#battle-win-card .win-card-title').innerText();console.log('CAPTION',caption,'ERRORS',errors);await p.screenshot({path:'combined-height-phone-prebell.png'});if(caption!=='VS TANE WHAKATAU'||errors.length)throw Error('smoke failed');await p.locator('#btn-ring-bell').click();await p.waitForSelector('[data-menu]');await p.screenshot({path:'combined-height-phone-ready.png'});console.log('RING MENU',await p.locator('[data-menu]').count());
const init=await p.evaluate(()=>{const b=window.__g.scene.getScene('BattleScene');return {ring:b.stage.ring,view:b.stage.view,zoom:b.cameras.main.zoom,support:[...b.players,...b.rivals].filter(u=>u.activeSlot>=0&&!u.ko).map(u=>({name:u.name,x:u.sprite.x,y:u.sprite.y,scale:u.unitScale,metre:u.unitScale*118/1.85,visibleH:u.visibleHeight,px:u.sprite.displayHeight,frame:u.sprite.frame.name})),ref:{x:b.stage.referee.referee.x,y:b.stage.referee.referee.y,metre:b.stage.referee.referee.scaleX*159}}});result.initial=init;console.log('INIT',JSON.stringify(init)); if(process.env.INIT_ONLY)process.exitCode=0; else {


 const state=()=>p.evaluate(()=>{const b=window.__g.scene.getScene('BattleScene'),u=b.players[0],d=b.rivals[0];return {health:[u,d].map(x=>({hp:x.hp,maxHp:x.maxHp,sta:x.sta,maxSta:x.maxSta,momentum:x.momentum,stance:x.stance,stunned:x.stunned})),menu:b.getMenu(d.uid).map(e=>({key:e.key,locked:e.locked,label:e.label})),log:b.logText,screen:window.game?.state.screen,scale:window.__scaleProof?.moves??{},hold:b.hold?.move.id};});
 const wanted=['move:heavy_forearm','move:anvil_press_slam']; const done=new Set();let last='',countCapture=false;
 for(let i=0;i<28;i++){
  if(await p.locator('#btn-return-dojo').count())break;
  const before=await state();const keys=new Set(before.menu.filter(e=>!e.locked).map(e=>e.key));const [a,d]=before.health;
  let priority=[];
  if(!done.has('move:heavy_forearm'))priority.push('move:heavy_forearm');
  if(!done.has('move:anvil_press_slam')){
    priority.push('move:anvil_press_slam');
    if(a.sta<35)priority.push('rest');
    if(d.stance==='up')priority.push('move:heavy_forearm','move:knife_edge_chop','move:quick_jabs');
    if(d.stance==='down'&&a.momentum<25&&last!=='taunt')priority.push('taunt');
    if(d.stance==='down')priority.push('rest','move:stomp');
  }else{
    if(d.hp<45)priority.push('pin');
    priority.push('move:body_slam','move:snap_suplex','move:heavy_forearm','move:knife_edge_chop');
  }
  priority.push('wrench','letgo','escape:break','escape:ropes','rest','move:stomp','move:elbow_drop','taunt','down');
  let choice=priority.find(k=>keys.has(k))??[...keys].find(k=>!['flee','cheat_pin','post','go_out'].includes(k));if(!choice)throw Error('No legal choices '+JSON.stringify(before));
  // On top, if the legal dive is not offered climb down, no impossible jump.
  let btn=p.locator('[data-menu="'+choice+'"]');for(let j=0;j<12&&!(await btn.count());j++)await p.locator('[data-more]').click();if(!await btn.count()||await btn.isDisabled())throw Error('UI did not offer legal '+choice);
  console.log('TURN',i+1,choice,JSON.stringify({hp:before.health,ready:before.menu.filter(e=>wanted.includes(e.key)||e.key==='post'),log:before.log}));
  const important=wanted.includes(choice);if(important)await p.screenshot({path:'approved-before-'+i+'.png'});
  const controlled=important&&!done.has('move:anvil_press_slam');
  // For the target approved legal move only, the next actual RNG draw is low; original seeded RNG resumes immediately.
  // No health, stance, cost, damage, menu eligibility, speed or opponent decisions modified.
  if(controlled)await p.evaluate(()=>{const normal=Math.random;Math.random=()=>{Math.random=normal;return 0.01;};});
  await btn.click();last=choice;let frames=[],shots=new Set();const started=Date.now();
  await p.waitForFunction(()=>!document.querySelector('[data-menu]')||document.querySelector('#btn-return-dojo')||document.querySelector('.battle-log')?.textContent?.includes('Not enough room'),null,{timeout:60000}).catch(()=>{});
  while(Date.now()-started<100000){
   const st=await state();if(!countCapture&&/ONE!|TWO!/.test(st.log)){await p.screenshot({path:'physical-final-pin-count.png'});countCapture=true;}const active=await p.locator('[data-menu]').count();if(active||await p.locator('#btn-return-dojo').count())break;
   if(important){const m=await p.evaluate(()=>{const n=window.__g.scene.getScene('BattleScene').stage.models.now;return n?{clip:n.clip,outcome:n.o.outcome,move:n.o.move.id,team:n.o.attacker.team}:null;});if(m?.team==='player'&&'move:'+m.move===choice){const windowName=m.clip>2000?'landing':m.clip>1100?'press':m.clip>360?'strike':'start';if(!shots.has(windowName)){shots.add(windowName);const f='approved-animation-'+i+'-'+windowName+'.png';await p.screenshot({path:f});frames.push({log:st.log,clip:m.clip,outcome:m.outcome,path:f});}}}
   await p.waitForTimeout(250);
  }
  await p.waitForFunction(()=>document.querySelector('[data-menu]')||document.querySelector('#btn-return-dojo'),null,{timeout:60000});
  const after=await state();const native=wanted.includes(choice)?Object.entries(after.scale).filter(([k,v])=>k.startsWith('player:'+choice.slice(5)+':')&&v>(before.scale[k]??0)):[];if(native?.some(([k])=>k.includes(':land:')))done.add(choice);console.log('AFTER',JSON.stringify({hp:after.health,log:after.log,native,done:[...done]}));result.turns.push({choice,controlled,before,after,frames,native});
  // No-room may immediately restore the same menu. Do not keep trying identical action.
  if(important)await p.screenshot({path:'approved-after-'+i+'.png'});
 }
 result.approvedPlayed=[...done];const leave=p.locator('#btn-return-dojo');if(!(await leave.count()))throw Error('no natural outcome');
 result.result=await p.locator('.modal-panel').innerText();await p.screenshot({path:'approved-match-result.png'});console.log('RESULT',result.result);await leave.click();await p.waitForSelector('.gym-panel');result.gym=await p.locator('.gym-panel').innerText();await p.screenshot({path:'approved-match-return.png'});console.log('GYM RETURN',result.gym,'ERRORS',errors,missing);
 result.scale=await p.evaluate(()=>window.__scaleProof);result.ring=await p.evaluate(()=>window.__ringMatch);
 const target=await p.evaluate(()=>globalThis.__approvedNative??{samples:[],pictures:{}});
 result.targetSamples=target.samples;result.targetPictures=Object.fromEntries(Object.entries(target.pictures).map(([key,v])=>{const out='actual-'+key.replace(':','-')+'.png';fs.writeFileSync(out,Buffer.from(v.png.split(',')[1],'base64'));return [key,{clip:v.clip,file:out}]}));
 console.log('TARGET',JSON.stringify({samples:result.targetSamples.length,pictures:result.targetPictures,played:result.approvedPlayed}));
 if(!wanted.every(k=>done.has(k)))throw Error('Not both target moves legally landed: '+JSON.stringify([...done]));
result.ref=await p.evaluate(()=>window.__refProof??[]);const gestures=result.ref.filter(f=>f.kind==='gesture');console.log('REF',JSON.stringify({samples:result.ref.length,gestures:gestures.map(f=>({frame:f.frame,y:f.y,metre:f.metre,expected:f.expected,log:f.log})),countCapture,maxError:Math.max(0,...result.ref.map(f=>Math.abs(f.metre-f.expected)))}));console.log('SCALE',JSON.stringify(result.scale), 'PLAYED',JSON.stringify(result.approvedPlayed));if(errors.length||missing.length||!result.scale?.frames||result.scale.maxDiff>0.001)throw Error('runtime or scale continuity errors');if(result.ring?.maxOutside>0.1)throw Error('ordinary native stage crossed projected side rope');if(!gestures.some(f=>Number(f.frame)===3)||!gestures.some(f=>Number(f.frame)===4))throw Error('No actual hand-up/slap count observed');if(result.ref.some(f=>Math.abs(f.metre-f.expected)>0.001))throw Error('Referee depth calibration mismatch');
 result.standings.after=await standings();if(result.standings.after.open||result.standings.after.rows.length!==10)throw Error('settled standings absent');
 const player=result.standings.after.rows.find(r=>r.player),tane=result.standings.after.rows.find(r=>r.cells[1]==='Tane Whakatau');
 if(result.result.includes('DEFEATED')&&(player.place!==10||player.cells[2]!=='0–1'||player.cells[3]!=='905'||tane.place!==1||tane.cells[3]!=='995'))throw Error('incorrect loss standings');
 if(result.result.includes('MATCH VICTORY')&&(player.place!==1||player.cells[2]!=='1–0'||player.cells[3]!=='1015'||!result.result.includes('Your popularity is tracked in the gym.')))throw Error('incorrect victory standings or copy');
 await p.locator('[data-gym-standings]').click();await p.screenshot({path:'ring-integrated-standings-after.png'});
 await p.reload({waitUntil:'commit'});await p.waitForSelector('#btn-continue');await p.locator('#btn-continue').click();await p.waitForSelector('.gym-panel');
 result.standings.reload=await standings();if(result.standings.reload.open||JSON.stringify(result.standings.reload.rows)!==JSON.stringify(result.standings.after.rows))throw Error('settled reload standings mismatch');
 await p.locator('[data-gym-standings]').click();await p.screenshot({path:'ring-integrated-standings-reload.png'});result.modelRequests=modelRequests;result.audioRequests=audioRequests;if(audioRequests.length)throw Error('muted game audio requested');
 if(modelRequests.length!==2)throw Error('unexpected real GLB load count '+JSON.stringify(modelRequests));
 console.log('INTEGRATED STANDINGS', JSON.stringify(result.standings),'MODELS',modelRequests);

}
}finally{result.errors=errors;result.missing=missing;fs.writeFileSync('ready-phone-result.json',JSON.stringify(result,null,2));await browser.close();server.close();}
