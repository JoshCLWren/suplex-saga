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
 const ctx=await browser.newContext({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 const p=await ctx.newPage();p.setDefaultTimeout(120000);p.on('pageerror',e=>{errors.push(String(e));console.error(e)});
 await p.addInitScript(()=>{let s=1;Math.random=()=>((s=Math.imul(s,1664525)+1013904223|0)>>>0)/4294967296});
 await p.route('https://cdn.jsdelivr.net/npm/phaser@**',r=>r.fulfill({path:root+'/node_modules/phaser/dist/phaser.min.js',contentType:'application/javascript'}));
 await p.goto('http://127.0.0.1:'+server.address().port);
 await p.waitForFunction(()=>document.querySelector('#btn-start-new')&&!document.querySelector('#btn-start-new').disabled);
 await p.locator('#btn-start-new').click();await p.waitForSelector('[data-c=face].painted');await p.locator('[data-c=choose]').click();await p.waitForSelector('[data-model-id=tane-whakatau] .painted');await p.locator('[data-model-id=tane-whakatau]').click();await p.locator('[data-c=start]').click();await p.waitForSelector('.gym-panel');
 await p.getByRole('button',{name:'Gareth Pembridge · Singles'}).click();await p.waitForSelector('#btn-ring-bell');await p.locator('#btn-ring-bell').click();await p.waitForSelector('[data-menu]:not([disabled])');

 const start=await p.evaluate(()=>{const b=window.__g.scene.getScene('BattleScene');return [b.players[0].name,b.rivals[0].name]}); console.log('CAST',start);
 for(const [label,width,height,move] of [['desktop',1920,1080,'body_slam'],['landscape',844,390,'snap_suplex'],['desktop-german',1920,1080,'german_suplex']]){
  await p.setViewportSize({width,height});await p.waitForFunction(([w,h])=>{const b=window.__g?.scene?.getScene('BattleScene');return b?.scale.width===w&&b?.scale.height===h},[width,height]);await p.waitForTimeout(650);
  const available=await p.evaluate(move=>{const b=window.__g.scene.getScene('BattleScene'),a=b.players[0],d=b.rivals[0];
    // Explicit controlled legal scenario: restore stance and stamina, back for rear move, no geometry/model mutation.
    a.stance='up';a.down=false;a.sta=a.maxSta;a.momentum=20;
    d.sta=d.maxSta;d.hp=Math.floor(d.maxHp*.85);d.stance=move==='german_suplex'?'back':'up';d.down=false;d.stunned=0;
    b.activeUnitUid=a.uid;b.phase='player_menu';b.advanceTurn=()=>{};b.layoutArena();b.emitSnapshot();
    const item=b.getMenu(d.uid).find(e=>e.key==='move:'+move);if(!item||item.locked)throw Error('fixture not legal '+JSON.stringify(item));const seeded=Math.random;Math.random=()=>{Math.random=seeded;return 0.01};b.doMenu(item.key,d.uid);
    return item;
  },move);console.log(label,'LEGAL',JSON.stringify(available));
  const capture=()=>p.evaluate(()=>{const b=window.__g.scene.getScene('BattleScene'),m=b.stage.models.now,s=b.stage.models.sprite,c=b.cameras.main,r=b.stage.referee.referee; if(!m||!s?.visible||!s.texture)return null;const canvas=s.texture.getSourceImage(),w=canvas.width,h=canvas.height;const arr=canvas.getContext('2d').getImageData(0,0,w,h).data;let minX=w,maxX=-1,minY=h,maxY=-1;for(let y=0;y<h;y++)for(let x=0;x<w;x++){if(arr[(y*w+x)*4+3]>8){minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y)}}if(maxY<0)return null;const sy=y=>(y-c.scrollY-c.height/2)*c.zoom+c.height/2;const top=sy(s.y+(minY-s.originY*h)*s.scaleY),bottom=sy(s.y+(maxY-s.originY*h)*s.scaleY);return {clip:m.clip,outcome:m.o.outcome,move:m.o.move.id,top,bottom,viewTop:b.stage.view.top,viewBottom:b.stage.view.bottom,zoom:c.zoom,actorMetre:m.metre,refMetre:r.scaleX*159,alpha:[minX,minY,maxX,maxY]};});
  await p.waitForFunction(()=>window.__g.scene.getScene('BattleScene').stage.models.sprite?.visible,null,{timeout:30000});
  const frames=[];let shot=false;for(let j=0;j<130;j++){const f=await capture();if(f){frames.push(f);if(!shot&&f.clip>400){await p.screenshot({path:'physical-'+label+'-lift.png'});shot=true;}}else if(frames.length>0)break;await p.waitForTimeout(35);}
  const high=frames.reduce((a,f)=>f.top-f.viewTop<a.top-a.viewTop?f:a,frames[0]);console.log(label,'EXTENTS',JSON.stringify(high),'N',frames.length);results.push({label,width,height,move,start,available,frames,high});
  await p.waitForFunction(()=>!window.__g.scene.getScene('BattleScene').stage.playing,null,{timeout:60000});
 }
}finally{fs.writeFileSync('physical-throws-result.json',JSON.stringify({results,errors,missing},null,2));await browser.close();server.close();}
