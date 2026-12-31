import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {chromium} from './node_modules/playwright-core/index.mjs';
import sparticuz from '/workspace/scratch/067809505b97/suplex-native-recovery/browser/node_modules/@sparticuz/chromium/build/index.js';
import * as esbuild from './node_modules/esbuild/lib/main.js';
import {moveBundle} from './scripts/move-bundle.mjs';
const root=process.cwd();
const phaserGlobal={name:'phaser-global',setup(b){b.onResolve({filter:/^phaser$/},()=>({path:'phaser',namespace:'phaser-global'}));b.onLoad({filter:/.*/,namespace:'phaser-global'},()=>({contents:'module.exports = globalThis.Phaser;',loader:'js'}));}};
const observe={name:'observe-only',setup(b){b.onLoad({filter:/\/src\/main\.ts$/},({path:p})=>({contents:fs.readFileSync(p,'utf8').replace('window.game = {','window.__g=game;window.game = {'),loader:'ts'}));b.onLoad({filter:/\/src\/scenes\/stage\/modelMove\.ts$/},({path:p})=>({contents:fs.readFileSync(p,'utf8').replace('if (!solo) under(m.o.target, m.hips.b);','if (!solo) under(m.o.target, m.hips.b); (globalThis.__diveProof??=[]).push({clip:m.clip,move:m.o.move.id,outcome:m.o.outcome,metre:m.metre,attacker:m.o.attacker.team,zoom:this.scene.cameras.main.zoom});'),loader:'ts'}));}};
const game=(await esbuild.build({absWorkingDir:root,entryPoints:['src/main.ts'],bundle:true,write:false,format:'iife',plugins:[phaserGlobal,moveBundle,observe],logLevel:'warning'})).outputFiles[0].text;
if(!game.includes('__g = game'))throw Error('observational patch not built');

const types={'.js':'application/javascript','.html':'text/html','.json':'application/json','.png':'image/png','.webp':'image/webp','.glb':'model/gltf-binary','.ttf':'font/ttf','.mp3':'audio/mpeg','.ogg':'audio/ogg','.wasm':'application/wasm'};
const server=http.createServer((q,r)=>{const u=new URL(q.url,'http://local').pathname;if(u==='/dist/bundle.js')return r.writeHead(200,{'Content-Type':'application/javascript'}).end(game);let f=root+(u==='/'?'/index.html':u);try{const b=fs.readFileSync(f);r.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'}).end(b)}catch{r.writeHead(404).end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({executablePath:await sparticuz.executablePath(),headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const errors=[],missing=[],result={cases:[]};
try {
for(const edge of ['left']){
 const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 const p=await ctx.newPage();p.setDefaultTimeout(60000);p.on('pageerror',e=>errors.push(String(e)));p.on('response',r=>{if(r.status()>=400)missing.push(r.url())});
 await p.addInitScript(()=>{let s=7;Math.random=()=>((s=Math.imul(s,1664525)+1013904223|0)>>>0)/4294967296});await p.route('https://cdn.jsdelivr.net/npm/phaser@**',route=>route.fulfill({path:process.cwd()+'/node_modules/phaser/dist/phaser.min.js',contentType:'application/javascript'}));
 await p.goto('http://127.0.0.1:'+server.address().port);await p.waitForFunction(()=>!document.querySelector('#btn-start-new').disabled);await p.locator('#btn-start-new').click();await p.waitForSelector('[data-c=face].painted');await p.locator('[data-c=choose]').click();await p.waitForSelector('[data-model-id=kojiro-sakamoto] .painted');await p.locator('[data-model-id=kojiro-sakamoto]').click();await p.locator('[data-c=start]').click();await p.waitForSelector('.gym-panel');await p.getByRole('button',{name:'Tane Whakatau · Singles'}).click();await p.waitForSelector('#btn-ring-bell');await p.locator('#btn-ring-bell').click();await p.waitForSelector('[data-menu]');
 const snap=()=>p.evaluate(()=>{const b=window.__g.scene.getScene('BattleScene');const m=b.stage.models.now,r=b.stage.referee.referee;return {ref:{y:r.y,frame:r.frame.name,metre:r.scaleX*159,expected:b.stage.ring.refereeMetreAt?.(r.y)},phase:b.phase,log:b.logText,ring:b.stage.ring,view:b.stage.view,zoom:b.cameras.main.zoom,cam:[b.cameras.main.scrollX,b.cameras.main.scrollY],men:[b.players[0],b.rivals[0]].map(u=>({name:u.name,stance:u.stance,template:u.templateId,heightScale:u.heightScale,h:u.visibleHeight,frame:u.sprite.frame.name,x:u.sprite.x,y:u.sprite.y,w:u.sprite.displayWidth,hPx:u.sprite.displayHeight,visible:u.sprite.visible})),clip:m?.clip,diver:m?.o.attacker.name,pair:m&&{metre:m.metre,fitX:m.fitX,origin:m.origin,floor:m.floor}}});
 const data={edge,ordinary:await snap()};await p.screenshot({path:'square-perch-'+edge+'-standing.png'});
 const fixture=await p.evaluate(edge=>{const b=window.__g.scene.getScene('BattleScene'), a=edge==='left'?b.players[0]:b.rivals[0], d=edge==='left'?b.rivals[0]:b.players[0];
  // Controlled staging fixture; do not change model, height, camera or health. Arrange a legal downed target and stop automatic opponent turns after the climb.
  d.stance='down';d.down=true;d.lieFace='up';d.lieX=d.homeX;b.activeUnitUid=a.uid;b.phase='player_menu';b.layoutArena();b.emitSnapshot();b.advanceTurn=()=>{};const item=b.getMenu(d.uid).find(e=>e.key==='post');if(!item||item.locked)throw Error('Climb unavailable '+JSON.stringify(item));
  b.doMenu('post',d.uid);return {a:a.uid,d:d.uid,menu:item.label};},edge);
 data.fixture=fixture;await p.waitForFunction(edge=>{const b=window.__g.scene.getScene('BattleScene'),a=edge==='left'?b.players[0]:b.rivals[0];const x=edge==='left'?b.stage.ring.postLeft:b.stage.ring.postRight;return a.stance==='top'&&Math.abs(a.sprite.x-a.homeX)>5&&Math.abs(a.sprite.x-x)>5},edge,{timeout:10000}).catch(()=>{});data.climb=await snap();await p.screenshot({path:'square-perch-'+edge+'-climb.png'});
 await p.waitForFunction(edge=>{const b=window.__g.scene.getScene('BattleScene'),a=edge==='left'?b.players[0]:b.rivals[0];const x=edge==='left'?b.stage.ring.postLeft:b.stage.ring.postRight;return a.stance==='top'&&Math.abs(a.sprite.x-x)<0.01&&!b.tweens.isTweening(a.sprite)},edge);await p.waitForTimeout(300);
 data.fixed=await snap();await p.screenshot({path:'square-perch-'+edge+'-fixed.png'});
 console.log('PERCH',JSON.stringify(data));
 const dive=await p.evaluate(({a,d,edge})=>{const b=window.__g.scene.getScene('BattleScene');b.phase='player_menu';b.activeUnitUid=a;b.emitSnapshot();const menu=b.getMenu(d);const preferred=edge==='left'?'move:top_rope_splash':'move:senton_bomb';const item=menu.find(e=>e.key===preferred&&!e.locked)||menu.find(e=>e.key.startsWith('move:')&&!e.locked);if(!item)throw Error('No legal dive: '+JSON.stringify(menu));b.doMenu(item.key,d);return item;},{...fixture,edge});data.dive=dive;console.log('DIVE',edge,dive.key);
 await p.waitForFunction(()=>{const b=window.__g.scene.getScene('BattleScene');return b.stage.models.now?.clip>45});data.diveStart=await snap();await p.screenshot({path:'square-perch-'+edge+'-dive-start.png'});
 await p.waitForFunction(()=>{const b=window.__g.scene.getScene('BattleScene');return b.stage.models.now?.clip>500||!b.stage.playing});data.flight=await snap();await p.screenshot({path:'square-perch-'+edge+'-flight.png'});
 await p.waitForFunction(()=>!window.__g.scene.getScene('BattleScene').stage.playing);data.landing=await snap();data.native=await p.evaluate(()=>globalThis.__diveProof??[]);await p.screenshot({path:'square-perch-'+edge+'-landing.png'});result.cases.push(data);console.log('FINISHED',edge,JSON.stringify(data.landing));if(edge==='left'){
 await p.waitForTimeout(600);
 const pin=await p.evaluate(({a,d})=>{const b=window.__g.scene.getScene('BattleScene'),u=b.players[0],t=b.rivals[0];u.stance='up';u.down=false;u.sta=u.maxSta;t.hp=4;t.stance='down';t.down=true;t.lieFace='up';t.lieX=t.homeX;b.phase='player_menu';b.activeUnitUid=a;b.layoutArena();b.emitSnapshot();const item=b.getMenu(d).find(e=>e.key==='pin'&&!e.locked);if(!item)throw Error('Legal pin unavailable');b.doMenu('pin',d);return item;},fixture);data.pin={item:pin,samples:[]};let shot=false;
 for(let j=0;j<90;j++){const f=await snap();data.pin.samples.push({ref:f.ref,log:f.log,phase:f.phase,zoom:f.zoom});if(!shot&&(f.log.includes('ONE!')||f.log.includes('TWO!'))){await p.screenshot({path:'physical-pin-count.png'});shot=true;}if((await p.locator('#btn-return-dojo').count())|| (shot&&!f.log.includes('!')&&f.phase!=='animating'))break;await p.waitForTimeout(50);}
 console.log('PIN',JSON.stringify(data.pin));
}
await ctx.close();
}
}finally{result.errors=errors;result.missing=missing;fs.writeFileSync('physical-perch-left-result.json',JSON.stringify(result,null,2));await browser.close();server.close();}
