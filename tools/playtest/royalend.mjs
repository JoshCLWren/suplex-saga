import {chromium} from 'playwright-core';import http from 'http';import fs from 'fs';import path from 'path'
const root=path.resolve(import.meta.dirname,'../..'),D=path.join(import.meta.dirname,'shots');fs.mkdirSync(D,{recursive:true})
const T={'.html':'text/html','.js':'text/javascript','.png':'image/png','.webp':'image/webp','.ttf':'font/ttf','.wav':'audio/wav','.mp3':'audio/mpeg'}
const srv=http.createServer((q,r)=>{const f=path.join(root,decodeURIComponent(new URL(q.url,'http://x').pathname));fs.readFile(f,(e,b)=>{if(e){r.writeHead(404);r.end()}else{if(f.endsWith('bundle.js'))b=Buffer.from(b.toString().replace('window.game = {','window.__g=game;window.__ui=ui;window.__gs=gameState;window.game = {'));r.writeHead(200,{'content-type':T[path.extname(f)]??'application/octet-stream'});r.end(b)}})});await new Promise(r=>srv.listen(0,'127.0.0.1',r))
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader',...(process.env.GPU?['--use-gl=angle','--use-angle=gl','--ignore-gpu-blocklist']:[])]})
const S={port:[390,844],land:[844,390],desk:[1280,800]},t0=Date.now(),LIMIT=+(process.env.LIMIT??48)*1000
const shot=async(p,f)=>{await p.evaluate(()=>window.__draw?.(true));await p.waitForTimeout(120);await p.screenshot({path:f});await p.evaluate(()=>window.__draw?.(false))}





const [size,mode]=process.argv.slice(2);const [w,h]=S[size];const c=await b.newContext({viewport:{width:w,height:h},isMobile:size!=='desk',hasTouch:size!=='desk'});const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',String(e.stack).slice(0,1500)));
await p.goto(`http://127.0.0.1:${srv.address().port}/index.html`);await p.waitForFunction("!document.getElementById('btn-start-new').disabled",null,{timeout:40000});await p.click('#btn-start-new');await p.click('[data-c=start]');await p.waitForTimeout(500)
await p.evaluate(([m,mgr])=>{const d=window.__gs.data;for(const r of d.rivalStables)r.managerId='viper_vance';if(m==='elimination'||m==='trios'){d.cash=9999;for(const i of ['bruno','kaito','troy'])window.__gs.recruitWrestler(i)}d.activeManagerId=mgr;d.weapons=['steel_chair_pro','trash_can_heavy','sledgehammer','barbed_bat'].map((id,i)=>({uid:'w'+i,weaponId:id,durability:9}));if(m==='street'){window.__ui.startCustomMatch(window.__gs.createAreaMatch('street_fight'))}else window.game.startMatch(m)},[mode,process.env.MGR??'glamour_gus']);await p.waitForFunction(()=>{const s=window.__g.scene.getScene('BattleScene');return s?.sys.isActive()&&s.stage&&s.phase==='intro'});await p.evaluate(()=>window.__g.scene.getScene('BattleScene').ringBell());
const how=process.argv[4];const errs=[];p.on('pageerror',e=>errs.push(e.message));await p.waitForTimeout(1500);
await p.evaluate(how=>{const s=window.__g.scene.getScene('BattleScene');const act=s.rivals.find(r=>r.activeSlot>=0);
if(how==='win')s.rivals.filter(r=>r!==act).slice(1).forEach(r=>{r.ko=true;r.activeSlot=-1;r.sprite.setVisible(false);r.shadow?.setVisible(false)});
Math.random=how==='win'?(r=>()=>0.3+r()*0.1)(Math.random):Math.random;s.layoutArena()},how);
const t1=Date.now();let last='';while(Date.now()-t1<38000){const r=await p.evaluate(how=>{const s=window.__g.scene.getScene('BattleScene');const me=s.players[0];
if(how==='lose'&&!me.ko){me.hp=Math.min(me.hp,1);}
if(s.phase==='player_menu'){me.sta=me.maxSta;if(how==='win'){me.hp=me.maxHp;const t=s.rivals.find(r=>!r.ko&&r.activeSlot>=0);t.hp=1;s.doMenu('throw',t.uid)}else{const a=s.rivals.find(r=>!r.ko&&r.activeSlot>=0);s.doMenu('taunt',a.uid)}}
return s.phase+' | '+s.logText+' | left '+s.rivals.filter(r=>!r.ko).length},how);if(r!==last)console.log(how,last=r);if(/^(victory|defeat)/.test(r)){await p.waitForTimeout(5000);break}await p.waitForTimeout(250)}
await p.screenshot({path:`${D}/royalend_${how}.png`});console.log(how,'errors',errs);await b.close();srv.close()
