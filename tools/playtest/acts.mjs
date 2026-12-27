import {chromium} from 'playwright-core';import http from 'http';import fs from 'fs';import path from 'path'
const root=path.resolve(import.meta.dirname,'../..'),D=path.join(import.meta.dirname,'shots');fs.mkdirSync(D,{recursive:true})
const T={'.html':'text/html','.js':'text/javascript','.png':'image/png','.webp':'image/webp','.ttf':'font/ttf','.wav':'audio/wav','.mp3':'audio/mpeg'}
const srv=http.createServer((q,r)=>{const f=path.join(root,decodeURIComponent(new URL(q.url,'http://x').pathname));fs.readFile(f,(e,b)=>{if(e){r.writeHead(404);r.end()}else{if(f.endsWith('bundle.js'))b=Buffer.from(b.toString().replace('window.game = {','window.__g=game;window.__ui=ui;window.__gs=gameState;window.game = {'));r.writeHead(200,{'content-type':T[path.extname(f)]??'application/octet-stream'});r.end(b)}})});await new Promise(r=>srv.listen(0,'127.0.0.1',r))
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader',...(process.env.GPU?['--use-gl=angle','--use-angle=gl','--ignore-gpu-blocklist']:[])]})
const S={port:[390,844],land:[844,390],desk:[1280,800]},t0=Date.now(),LIMIT=+(process.env.LIMIT??48)*1000
const shot=async(p,f)=>{await p.evaluate(()=>window.__draw?.(true));await p.waitForTimeout(120);await p.screenshot({path:f});await p.evaluate(()=>window.__draw?.(false))}





const [size,mode]=process.argv.slice(2);const [w,h]=S[size];const c=await b.newContext({viewport:{width:w,height:h},isMobile:size!=='desk',hasTouch:size!=='desk'});const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',String(e.stack).slice(0,1500)));
await p.goto(`http://127.0.0.1:${srv.address().port}/index.html`);await p.waitForFunction("!document.getElementById('btn-start-new').disabled",null,{timeout:40000});await p.click('#btn-start-new');await p.click('[data-c=start]');await p.waitForTimeout(500)
await p.evaluate(([m,mgr])=>{const d=window.__gs.data;for(const r of d.rivalStables)r.managerId='viper_vance';if(m==='elimination'||m==='trios'){d.cash=9999;for(const i of ['bruno','kaito','troy'])window.__gs.recruitWrestler(i)}d.activeManagerId=mgr;d.weapons=['steel_chair_pro','trash_can_heavy','sledgehammer','barbed_bat'].map((id,i)=>({uid:'w'+i,weaponId:id,durability:9}));if(m==='street'||m==='market'){window.__ui.startCustomMatch(window.__gs.createAreaMatch(m==='market'?'supermarket_brawl':'street_fight'))}else window.game.startMatch(m)},[mode,process.env.MGR??'glamour_gus']);await p.waitForFunction(()=>{const s=window.__g.scene.getScene('BattleScene');return s?.sys.isActive()&&s.stage&&s.phase==='intro'});await p.evaluate(()=>window.__g.scene.getScene('BattleScene').ringBell());
const acts=(process.argv[4]??'').split(',');const t0b=Date.now();
for(const a of acts){const [key,foe='up',me='up',hp='70']=a.split('/');
 try{await p.waitForFunction(()=>window.__g.scene.getScene('BattleScene').phase==='player_menu',null,{timeout:240000})}catch{console.log(a,'no turn',await p.evaluate(()=>window.__g.scene.getScene('BattleScene').phase+' '+window.__g.scene.getScene('BattleScene').logText));break}
 const r=await p.evaluate(([key,foe,me,hp])=>{const s=window.__g.scene.getScene('BattleScene');const u=s.getUnit(s.activeUnitUid);u.sta=key==='rest'?Math.round(u.maxSta*0.4):u.maxSta;u.momentum=100;u.hp=u.maxHp;if(key.startsWith('item')){u.hp=60;u.sta=30;u.injury='bruised_ribs'}const t=s.rivals.find(r=>!r.ko&&r.activeSlot>=0&&!r.onApron);t.hp=Math.round(t.maxHp*hp/100);t.sta=20;t.guarding=false;
   t.stance=foe;u.stance=me;if(foe!=='up'){t.sprite.setFrame(foe==='down'?6:0)}if(key.startsWith('move:')&&!s.getMenu(t.uid).some(e=>e.key===key))u.moves=[...u.moves,{...u.moves[0],id:key.slice(5),name:key.slice(5).replace(/_/g,' ')}];const R=Math.random;Math.random=()=>/phaser/.test((new Error().stack||'').split('\n')[2]||'')?R():(window.__lucky?.()??R());window.__lucky=()=>0.02;setTimeout(()=>{window.__lucky=null;Math.random=R},400);const e=s.getMenu(t.uid).find(e=>e.key===key);if(!e||e.locked){window.__lucky=null;Math.random=R;return 'LOCKED '+(e?.locked??'missing')+' of '+s.getMenu(t.uid).map(e=>e.key).join(' ')}s.doMenu(key,t.uid);return 'ok'},[key,foe,me,hp]);
 console.log(a,r);for(let n=0;n<+(process.env.N??7);n++){await p.waitForTimeout(+(process.env.GAP??230));await p.screenshot({path:`${D}/act_${size}_${mode}_${acts.indexOf(a)}_${n}.png`})}
 if(r!=='ok'){}}
await b.close();srv.close()
