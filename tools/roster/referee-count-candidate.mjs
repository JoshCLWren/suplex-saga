import {chromium} from 'playwright-core';
import {build} from 'esbuild';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
const root = path.resolve(import.meta.dirname,'../..');
const {outputFiles}=await build({entryPoints:[path.join(root,'tools/roster/referee-count-candidate.entry.ts')],bundle:true,write:false,logLevel:'warning'});
const server=http.createServer((q,r)=>{
 const path=new URL(q.url,'http://local').pathname;
 if(path==='/')return r.writeHead(200,{'content-type':'text/html'}).end('<!doctype html><meta charset=utf-8>');
 if(!path.startsWith('/assets/3d/source-quality/')&&!path.startsWith('/assets/3d/draco/'))return r.writeHead(404).end();
 fs.readFile(root+path,(e,b)=>e?r.writeHead(404).end():r.writeHead(200).end(b));
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{channel:'chrome'}),headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu-compositing','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
 const tab=await browser.newPage();
 const errors=[];tab.on('pageerror',e=>{errors.push(String(e));console.log('ERROR',String(e))});
 await tab.goto('http://127.0.0.1:'+server.address().port);
 await tab.addScriptTag({content:outputFiles[0].text});
 const {image,measurements,trials,countProof,countArc}=await tab.evaluate(()=>window.candidate());
 const buf=Buffer.from(image.split(',')[1],'base64');const output=process.env.REFEREE_CANDIDATE_OUT??path.join(os.tmpdir(),'referee-count-candidate.png');fs.writeFileSync(output,buf);console.log('OUTPUT',output);
 console.log('CANDIDATE',buf.length,JSON.stringify(measurements),JSON.stringify(trials),JSON.stringify(countProof),JSON.stringify(countArc),JSON.stringify(errors));
}finally{await browser.close();server.close()}
