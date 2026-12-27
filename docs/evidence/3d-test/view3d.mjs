import {chromium} from '/mnt/extra/josh/code/suplex-saga/node_modules/playwright-core/index.mjs';
import http from 'http'; import fs from 'fs'; import path from 'path';
const [glb, out] = process.argv.slice(2);
const html = `<!doctype html><html><body style="margin:0;background:#2a2a3a">
<script type="module" src="https://ajax.googleapis.com/ajax/libs/model-viewer/4.0.0/model-viewer.min.js"></script>
<div style="display:flex">${[0,45,90,180].map(a=>`<model-viewer src="/m.glb" camera-orbit="${a}deg 85deg auto" exposure="1.1" shadow-intensity="0" interaction-prompt="none" style="width:320px;height:440px;background:#2a2a3a"></model-viewer>`).join('')}</div></body></html>`;
const srv = http.createServer((q,r)=>{ if(q.url==='/m.glb'){r.writeHead(200,{'content-type':'model/gltf-binary'});fs.createReadStream(glb).pipe(r);} else {r.writeHead(200,{'content-type':'text/html'});r.end(html);} }).listen(0);
const port = srv.address().port;
const b = await chromium.launch({channel:'chrome',headless:true,args:['--use-gl=angle','--use-angle=gl','--ignore-gpu-blocklist']});
const p = await b.newPage({viewport:{width:1280,height:440}});
await p.goto(`http://127.0.0.1:${port}/`);
await p.waitForFunction(()=>[...document.querySelectorAll('model-viewer')].every(m=>m.loaded),null,{timeout:120000});
await p.waitForTimeout(1500);
await p.screenshot({path:out}); await b.close(); srv.close(); console.log('ok');
