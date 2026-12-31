import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import * as esbuild from 'esbuild';
import { chromium } from 'playwright-core';
const root=process.cwd(), requests=[], errors=[];
const source = `
import { pairScene, auditPair } from './src/scenes/three/pairRenderer';
import { auditSheet } from './src/scenes/three/modelSheet';
import { auditModels, loadMen } from './src/scenes/three/models';
import { ensureWrestlerTexture, whenWrestlerTexturesReady, cancelWrestlerTexture, retireGymSheets } from './src/systems/wrestlerSheets';
import { WRESTLER_TEMPLATES } from './src/data/roster';
import { readMove } from './src/data/moveFile/check';
import body from './moves/body_slam.json';
const move=readMove(body);if(!move.ok)throw Error('invalid body slam');
const result=move.move.results.find(r=>r.id==='hit');
const player='kojiro-sakamoto';
const phaser=globalThis.Phaser;
const template=Object.values(WRESTLER_TEMPLATES)[0].appearance;
const appearance=id=>({...template,model:id});
let scene, pairCanvas, settle;
class Probe extends phaser.Scene {
 constructor(){super('probe')}
 create(){scene=this; settle?.()}
}
const game=new phaser.Game({type:phaser.WEBGL,width:390,height:844,parent:document.body,scene:[Probe],audio:{noAudio:true},banner:false});
const ready=()=>new Promise(r=>{if(scene)r();else settle=r});
const snapshot=()=>({models:auditModels(),pair:auditPair(),sheet:auditSheet(),phaser:game.textures.getTextureKeys().filter(k=>k.startsWith('audit_')).map(k=>({key:k,w:game.textures.get(k).getSourceImage().width,h:game.textures.get(k).getSourceImage().height}))});
globalThis.auditReady=ready;
globalThis.auditSnapshot=snapshot;
globalThis.auditBout=async(opponent)=>{
 const current=scene;
 retireGymSheets(current,[player,opponent]);
 (await loadMen()).selectGymPair([player,opponent]);
 const keys=['audit_player','audit_'+opponent];
 for(const [i,id] of [player,opponent].entries()) ensureWrestlerTexture(current,keys[i],appearance(id),undefined,true,false,true);
 await new Promise((r,j)=>whenWrestlerTexturesReady(keys,r,key=>j(Error('sheet failed '+key))));
 const bell=snapshot();
 pairCanvas=document.createElement('canvas');pairCanvas.width=832;pairCanvas.height=512;pairCanvas.id='pair';document.body.append(pairCanvas);
 const pair=await pairScene(pairCanvas,move.move.id,player,opponent,{move:move.move,result});
 pair.draw(0);pair.draw((pair.file?.impact??0)*1000);pair.draw(pair.length);
 const playing=snapshot();
 const pixels=pairCanvas.getContext('2d').getImageData(0,0,832,512).data;let alpha=0;for(let n=3;n<pixels.length;n+=4)if(pixels[n])alpha++;
 pair.dispose();pairCanvas.remove();pairCanvas.width=pairCanvas.height=1;pairCanvas=null;
 const disposed=snapshot();
 await new Promise(r=>{current.events.once('shutdown',()=>{for(const key of keys)cancelWrestlerTexture(current,key);r()});current.scene.stop()});
 scene=null;
 return {bell,playing,disposed,shutdown:snapshot(),alpha};
};
globalThis.auditNext=async()=>{const p=new Promise(r=>settle=r);game.scene.start('probe');await p};
`;
const plugin={name:'read-only-metrics',setup(b){
 b.onLoad({filter:/\/src\/scenes\/three\/(pairRenderer|modelSheet|models)\.ts$/},args=>{
  let c=fs.readFileSync(args.path,'utf8');
  if(args.path.endsWith('/pairRenderer.ts'))c+='\nexport function auditPair(){return renderer?{...renderer.info.memory}:null;}';
  else if(args.path.endsWith('/modelSheet.ts'))c+='\nexport function auditSheet(){return renderer?{...renderer.info.memory}:null;}';
  else c=c.replace('return { api, clips: {}, model: lifetime.model, acquire: lifetime.acquire, selectGymPair: lifetime.selectGymPair };','auditModels=()=>[...Reflect.get(lifetime,"entries").keys()]; return { api, clips: {}, model: lifetime.model, acquire: lifetime.acquire, selectGymPair: lifetime.selectGymPair };')+'\nexport let auditModels=()=>[] as string[];';
  return{contents:c,loader:'ts',resolveDir:path.dirname(args.path)};
 });
}};
const built=await esbuild.build({stdin:{contents:source,loader:'ts',resolveDir:root},bundle:true,write:false,format:'iife',plugins:[plugin],logLevel:'error'});
const server=http.createServer((q,r)=>{
 const u=new URL(q.url,'http://localhost').pathname;
 let b,type;
 try{if(u==='/'){b='<html><script src="/phaser.js"></script><script defer src="/probe.js"></script></html>';type='text/html'}
 else if(u==='/probe.js'){b=built.outputFiles[0].contents;type='text/javascript'}
 else if(u==='/phaser.js'){b=fs.readFileSync(root+'/node_modules/phaser/dist/phaser.min.js');type='text/javascript'}
 else if(u.startsWith('/assets/')){b=fs.readFileSync(root+u);type=u.endsWith('.js')?'text/javascript':u.endsWith('.png')?'image/png':u.endsWith('.glb')?'model/gltf-binary':'application/octet-stream'}
 else {r.writeHead(404);r.end();return}
 requests.push({url:u,bytes:b.length});r.writeHead(200,{'content-type':type,'cache-control':'public, max-age=31536000, immutable'});r.end(b)
 }catch(e){errors.push(String(e));r.writeHead(404);r.end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({executablePath:'/tmp/chromium',headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--js-flags=--expose-gc']});
const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
const page=await ctx.newPage();page.on('pageerror',e=>{errors.push(String(e));console.error(e)});
const cdp=await ctx.newCDPSession(page);const bcdp=await browser.newBrowserCDPSession();
const processMemory=async()=>{
 const infos=(await bcdp.send('SystemInfo.getProcessInfo')).processInfo;
 return infos.map(p=>{let rss,pss;try{let s=fs.readFileSync('/proc/'+p.id+'/smaps_rollup','utf8');rss=Number(s.match(/^Rss:\s+(\d+)/m)?.[1]);pss=Number(s.match(/^Pss:\s+(\d+)/m)?.[1])}catch{}return{type:p.type,pid:p.id,rssKiB:rss,pssKiB:pss}});
};
const settledMemory=async()=>{await cdp.send('HeapProfiler.collectGarbage');await page.waitForTimeout(500);return{heap:await cdp.send('Runtime.getHeapUsage'),proc:await processMemory()}};
const results=[];
try{
 await page.goto('http://127.0.0.1:'+server.address().port+'/');await page.waitForFunction(()=>window.auditReady);await page.evaluate(()=>window.auditReady());
 results.push({base:await page.evaluate(()=>window.auditSnapshot()),memory:await settledMemory()});
 for (const opponent of ['tane-whakatau','donato-trevino','darnell-broadus','tane-whakatau']){
   const result=await page.evaluate(op=>window.auditBout(op),opponent);
   const memory=await settledMemory();results.push({opponent,...result,memory,glb:requests.filter(r=>r.url.endsWith('.glb'))});
   console.log(JSON.stringify(results.at(-1)));fs.writeFileSync('cache-lifecycle-result.local.json',JSON.stringify({results,requests,errors},null,2));
   await page.evaluate(()=>window.auditNext());
 }
}finally{await browser.close();server.close();fs.writeFileSync('cache-lifecycle-result.local.json',JSON.stringify({results,requests,errors},null,2));}
