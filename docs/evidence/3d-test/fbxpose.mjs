// Renders the FBX's own mannequin playing a clip natively (no retargeting), side view.
import {chromium} from '/mnt/extra/josh/code/suplex-saga/node_modules/playwright-core/index.mjs';
import http from 'http'; import fs from 'fs';
const [clip, out, az='75'] = process.argv.slice(2);
const F='/tmp/claude-1000/s/121563066779/scratchpad/ual/Animation Library[Standard]/Unreal Engine/AL_Standard.fbx';
const html=`<script type="importmap">{"imports":{"three":"https://unpkg.com/three@0.170.0/build/three.module.js","three/addons/":"https://unpkg.com/three@0.170.0/examples/jsm/"}}</script>
<script type="module">import * as THREE from 'three'; import {FBXLoader} from 'three/addons/loaders/FBXLoader.js';
const f=await new FBXLoader().loadAsync('/a.fbx'); const ac=f.animations.find(a=>a.name.endsWith('|${clip}'));
const mx=new THREE.AnimationMixer(f); mx.clipAction(ac).play();
const r=new THREE.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true}); r.setSize(1200,400); document.body.appendChild(r.domElement);
const scene=new THREE.Scene(); const piv=new THREE.Group(); piv.add(f); piv.rotation.y=${az}*Math.PI/180; scene.add(piv);
scene.add(new THREE.AmbientLight(0xffffff,1.5)); const d=new THREE.DirectionalLight(0xffffff,2); d.position.set(-1,1,2); scene.add(d);
f.traverse(o=>{ if(o.isMesh) o.material=new THREE.MeshLambertMaterial({color:0xc89070}); });
const urls=[]; for(const t of [0,0.25,0.4,0.6,0.85]){ mx.setTime(t*ac.duration); f.updateMatrixWorld(true);
 const cam=new THREE.OrthographicCamera(-120,120,200,-10,-1000,1000); cam.position.set(0,0,500); r.setSize(240,210); r.render(scene,cam); urls.push(r.domElement.toDataURL()); }
window.urls=urls;</script>`;
const s=http.createServer((q,r)=>{ if(q.url==='/a.fbx'){fs.createReadStream(F).pipe(r);} else {r.writeHead(200,{'content-type':'text/html'});r.end(html);} }).listen(0);
const b=await chromium.launch({channel:'chrome',headless:true,args:['--use-gl=angle','--use-angle=gl']}); const p=await b.newPage();
p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto('http://127.0.0.1:'+s.address().port+'/'); await p.waitForFunction(()=>window.urls,null,{timeout:200000});
const u=await p.evaluate(()=>window.urls); u.forEach((x,i)=>fs.writeFileSync(out+'_'+i+'.png',Buffer.from(x.split(',')[1],'base64'))); await b.close(); s.close(); console.log('ok');
