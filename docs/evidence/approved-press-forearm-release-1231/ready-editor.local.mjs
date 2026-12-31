import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { stageFileEditor } from './scripts/stage-file-editor.mjs';
const root=process.cwd(),out=path.join(root,'editor-stage'),three=path.join(root,'node_modules/three');
await stageFileEditor(root,out);
if(!fs.existsSync(path.join(out,'assets')))fs.symlinkSync(path.join(root,'assets'),path.join(out,'assets'),'dir');
const expected=['anvil_press_slam','heavy_forearm'];const result={errors:[],missing:[],moves:[]};
for(const id of expected){const original=fs.readFileSync(path.join(root,'moves',id+'.json'));assert(original.equals(fs.readFileSync(path.join(out,'moves',id+'.json'))));}
const types={'.js':'application/javascript','.html':'text/html','.json':'application/json','.css':'text/css','.png':'image/png','.webp':'image/webp','.glb':'model/gltf-binary','.wasm':'application/wasm','.svg':'image/svg+xml'};
const server=http.createServer((q,r)=>{try{const u=new URL(q.url,'http://local').pathname;const fromThree=u.startsWith('/__three/');const local=fromThree?path.resolve(three,'.'+u.replace('/__three','')):path.resolve(out,'.'+(u.endsWith('/')?u+'index.html':u));const parent=fromThree?three:out;if(!local.startsWith(parent+path.sep))return r.writeHead(404).end();let b=fs.readFileSync(local);if(fromThree&&local.endsWith('.js'))b=Buffer.from(String(b).replace(/from\s+['"]three['"]/g,"from '/__three/build/three.module.js'"));r.writeHead(200,{'Content-Type':types[path.extname(local)]??'application/octet-stream','access-control-allow-origin':'*'}).end(b);}catch(e){r.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:'/tmp/chromium',headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,acceptDownloads:true});page.setDefaultTimeout(120000);page.on('pageerror',e=>result.errors.push(String(e)));page.on('response',r=>{if(r.status()>=400)result.missing.push(r.url())});
 await page.route('https://cdn.jsdelivr.net/npm/**',route=>{const u=route.request().url();if(u.includes('/three@0.170.0/')){let rel=u.split('/three@0.170.0/')[1],f=rel==='+esm'?'build/three.module.js':rel.replace(/\/\+esm$/,'');return route.fulfill({contentType:'application/javascript',body:"export * from '"+base+"/__three/"+f+"';",headers:{'access-control-allow-origin':'*'}})}return route.abort();});
 await page.goto(base+'/editor/');await page.waitForFunction(()=>[...document.querySelector('#attacker').options].some(o=>o.value==='kojiro-sakamoto'));
 await page.selectOption('#attacker','kojiro-sakamoto');await page.selectOption('#defender','tane-whakatau');await page.waitForSelector('.marker');
 for(const id of expected){const original=JSON.parse(fs.readFileSync(path.join(root,'moves',id+'.json'),'utf8'));await page.selectOption('#move',id);await page.waitForFunction(name=>document.querySelector('#status')?.textContent.includes(name),original.name);await page.selectOption('#outcome','hit');await page.selectOption('#key','impact');await page.waitForSelector('.marker');await page.waitForTimeout(200);
  const receipt=await page.evaluate(()=>({move:document.querySelector('#move').value,attacker:document.querySelector('#attacker').value,defender:document.querySelector('#defender').value,key:document.querySelector('#key').value,outcomes:[...document.querySelector('#outcome').options].map(o=>o.value),status:document.querySelector('#status').textContent,panes:[...document.querySelectorAll('.view-pane')].map(e=>({view:e.dataset.view,markers:e.querySelectorAll('.marker').length}))}));
  const shot='editor-'+id+'.png';await page.screenshot({path:shot});const dl=page.waitForEvent('download');await page.locator('#export').click();const download=await dl;const exported=JSON.parse(fs.readFileSync(await download.path(),'utf8'));assert.equal(exported.id,id);assert.equal(exported.status,'ready');assert.deepEqual(exported.rules,original.rules);assert.equal(exported.results.length,3);assert.deepEqual(exported.results,original.results);
  result.moves.push({...receipt,exportStatus:exported.status,exportedOutcomes:exported.results.map(r=>({id:r.id,keys:r.poses.length})),file:shot});console.log(JSON.stringify(result.moves.at(-1)));
 }
 assert.deepEqual(result.errors,[]);assert.deepEqual(result.missing,[]);
}finally{fs.writeFileSync('ready-editor-result.json',JSON.stringify(result,null,2));await browser.close();server.close();}
