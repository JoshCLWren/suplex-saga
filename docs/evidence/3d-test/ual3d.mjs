// Plays a Quaternius animation on the Quaternius body. Renders frames untouched and restyled,
// and dumps joint world positions per frame for copying the motion onto our own rig.
// usage: node ual3d.mjs clipName outdir az px_height
import {chromium} from '/mnt/extra/josh/code/suplex-saga/node_modules/playwright-core/index.mjs';
import http from 'http'; import fs from 'fs'; import path from 'path';
const [clip, outdir, az = '75', ph = '150', bulk = '0', lean = 'none'] = process.argv.slice(2);
const SP = '/tmp/claude-1000/s/121563066779/scratchpad';
const BODY = SP + '/ubc/Universal Base Characters[Standard]/Base Characters/Godot - UE';
const ANIM = SP + '/ual/Animation Library[Standard]/Unreal Engine/AL_Standard.fbx';
const PAL = JSON.parse(fs.readFileSync(SP + '/to3d/out/' + (process.env.PAL||'pal.json')));
fs.mkdirSync(outdir, {recursive: true});
const html = `<!doctype html><html><body style="margin:0;background:#2a2a3a">
<script type="importmap">{"imports":{"three":"https://unpkg.com/three@0.170.0/build/three.module.js","three/addons/":"https://unpkg.com/three@0.170.0/examples/jsm/"}}</script>
<script type="module">
import * as THREE from 'three'; import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'; import {FBXLoader} from 'three/addons/loaders/FBXLoader.js';
const CLIP=${JSON.stringify(clip)}, AZ=${az}*Math.PI/180, PH=${ph}, PW=Math.round(PH*1.25), RAMP=${JSON.stringify(PAL.ramps)};
const g=await new GLTFLoader().loadAsync('/body/Superhero_Male_FullBody.gltf');
const fbx=await new FBXLoader().loadAsync('/anim.fbx');
window.clipNames=fbx.animations.map(a=>a.name);
let ac=fbx.animations.find(a=>a.name===CLIP)||fbx.animations.find(a=>a.name.endsWith('|'+CLIP)); if(!ac) throw new Error('no clip '+CLIP+' in '+window.clipNames.join(','));
const model=g.scene; let skinned=[]; model.traverse(o=>{ if(o.isSkinnedMesh) skinned.push(o); });
const bones={}; model.traverse(o=>{ if(o.isBone) bones[o.name]=o; });
// retarget in world space: body bone world rotation = anim(t) * anim(T-pose)^-1 * body(rest)
const fb={}; fbx.traverse(o=>{ if(o.isBone) fb[o.name]=o; });
const fmix=new THREE.AnimationMixer(fbx);
const tpose=fbx.animations.find(a=>a.name.endsWith('A_TPose'));
const wq=o=>o.getWorldQuaternion(new THREE.Quaternion()), wp=o=>o.getWorldPosition(new THREE.Vector3());
let act=fmix.clipAction(tpose); act.play(); fmix.setTime(0); fbx.updateMatrixWorld(true);
const RA={}, RB={}; for(const n in fb) RA[n]=wq(fb[n]); model.updateMatrixWorld(true); for(const n in bones) RB[n]=wq(bones[n]);
const fH=(()=>{ const b=new THREE.Box3().setFromObject(fbx); return b.max.y-b.min.y; })();
const pa0=wp(fb.pelvis), pb0=wp(bones.pelvis);
act.stop(); const main=fmix.clipAction(ac); main.play();
const order=[]; model.traverse(o=>{ if(o.isBone) order.push(o); });
function poseAt(t){ const par=model.parent, mp=model.position.clone(); if(par) par.remove(model); model.position.set(0,0,0);
  fmix.setTime(t); fbx.updateMatrixWorld(true); model.updateMatrixWorld(true);
  for(const bn of order){ const f=fb[bn.name]; if(!f) continue;
    const W=wq(f).multiply(RA[bn.name].clone().invert()).multiply(RB[bn.name]);
    const pw=bn.parent?wq(bn.parent):new THREE.Quaternion(); bn.quaternion.copy(pw.invert().multiply(W));
    if(bn.name==='pelvis'){ const d=wp(f).sub(pa0).multiplyScalar(Hbody/fH); const target=pb0.clone().add(d); bn.parent.worldToLocal(target); bn.position.copy(target); }
    bn.updateMatrixWorld(true); }
  // lean correction: keep the neck over the hips, tilted LEAN toward the jab hand
  if(LEAN!==null){ model.updateMatrixWorld(true);
    const pv=wp(bones.pelvis), nk=wp(bones.neck_01), hd=wp(bones.hand_l);
    const up=new THREE.Vector3(0,1,0), fwd=hd.clone().sub(pv); fwd.y=0; fwd.normalize();
    const cur=nk.clone().sub(pv).normalize(), tgt=up.clone().add(fwd.multiplyScalar(Math.tan(LEAN*Math.PI/180))).normalize();
    const q=new THREE.Quaternion().setFromUnitVectors(cur,tgt), sp=bones.spine_01;
    const W=q.multiply(wq(sp)); const pw=wq(sp.parent).invert(); sp.quaternion.copy(pw.multiply(W)); sp.updateMatrixWorld(true); }
  // level jab: as the arm extends, aim upper arm and forearm straight out, 90 degrees to the body
  if(LEVEL){ model.updateMatrixWorld(true);
    const sh=wp(bones.upperarm_l), el=wp(bones.lowerarm_l), hd=wp(bones.hand_l), pv=wp(bones.pelvis), nk=wp(bones.neck_01);
    const ext=hd.distanceTo(sh)/(el.distanceTo(sh)+hd.distanceTo(el)); const w=Math.max(0,Math.min(1,(ext-0.70)/0.25));
    if(w>0){ const hz=hd.clone().sub(sh); hz.y=0; hz.normalize(); const head=wp(bones.Head); const reach=el.distanceTo(sh)+hd.distanceTo(el); const tgt=new THREE.Vector3(sh.x,head.y,sh.z).addScaledVector(hz,reach*0.97); const f=tgt.sub(sh).normalize();
      for(const [b,c] of [['upperarm_l','lowerarm_l'],['lowerarm_l','hand_l']]){ const B=bones[b]; const cur=wp(bones[c]).sub(wp(B)).normalize();
        const q=new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(cur,f),w); const W=q.multiply(wq(B)); B.quaternion.copy(wq(B.parent).invert().multiply(W)); B.updateMatrixWorld(true); } } }
  model.position.copy(mp); if(par) par.add(model); model.updateMatrixWorld(true); }
const Hbody=(()=>{ const b=new THREE.Box3().setFromObject(model); return b.max.y-b.min.y; })();
const mixer={setTime:poseAt};
// restyle material: region by rest height and nearness to hands, painting ramps, 4-step light
const body=skinned.find(m=>m.geometry.attributes.position.count>5000)||skinned[0];
const box=new THREE.Box3().setFromObject(model), H=box.max.y-box.min.y;
const posA=body.geometry.attributes.position, reg=new Float32Array(posA.count);
model.updateMatrixWorld(true);
const hl=new THREE.Vector3(), hr=new THREE.Vector3(); bones.hand_l.getWorldPosition(hl); bones.hand_r.getWorldPosition(hr);
const fl=new THREE.Vector3(), fr2=new THREE.Vector3(); bones.lowerarm_l.getWorldPosition(fl); bones.lowerarm_r.getWorldPosition(fr2);
const kl=new THREE.Vector3(), kr=new THREE.Vector3(); bones.calf_l.getWorldPosition(kl); bones.calf_r.getWorldPosition(kr);
const ph=new THREE.Vector3(); bones.pelvis.getWorldPosition(ph);
const vtx=new THREE.Vector3();
const segd=(p,a,b)=>{ const ab=b.clone().sub(a), t=Math.max(0,Math.min(1,p.clone().sub(a).dot(ab)/ab.lengthSq())); return p.distanceTo(a.clone().add(ab.multiplyScalar(t))); };
for(let i=0;i<posA.count;i++){ vtx.fromBufferAttribute(posA,i).applyMatrix4(body.matrixWorld); const y=vtx.y, H0=H;
  let r=0;
  const knee=(vtx.x>ph.x?kl:kr), kneeY=knee.y;
  if(y<kneeY-0.05*H0) r=3;                                 // boots up to below the knee
  else if(Math.abs(y-kneeY)<0.035*H0) r=3;                  // kneepad band
  else if(y>ph.y-0.045*H0 && y<ph.y+0.05*H0) r=2;           // trunks
  else if(y<ph.y) r=1;                                      // leg skin
  const wl=segd(vtx,fl.clone().lerp(hl,0.72),hl), wr=segd(vtx,fr2.clone().lerp(hr,0.72),hr);
  if(Math.min(wl,wr)<0.045*H0 && y>ph.y) r=3;              // wrist tape (red, like the reference)
  if(y<box.min.y+0.022*H0) r=4;                            // boot sole
  reg[i]=r; }
// bulk: push the bind-pose surface out along its normals, most on chest, shoulders and arms
const BULK=${bulk}; const LEAN=${lean==='none'?'null':lean}; const LEVEL=${process.env.LEVEL?'true':'false'};
if(BULK>0){ const nA=body.geometry.attributes.normal;
  for(let i=0;i<posA.count;i++){ vtx.fromBufferAttribute(posA,i).applyMatrix4(body.matrixWorld); const up=vtx.y>ph.y+0.05*H;
    const k=BULK*H*(up?1.0:0.65)*(reg[i]===3?0.7:1);
    posA.setXYZ(i,posA.getX(i)+nA.getX(i)*k,posA.getY(i)+nA.getY(i)*k,posA.getZ(i)+nA.getZ(i)*k); }
  posA.needsUpdate=true; body.geometry.computeBoundingSphere(); }
body.geometry.setAttribute('region',new THREE.BufferAttribute(reg,1));
const flat=RAMP.flat().map(c=>new THREE.Vector3(c[0]/255,c[1]/255,c[2]/255));
const toon=new THREE.MeshLambertMaterial(); toon.onBeforeCompile=sh=>{
  sh.uniforms.pal={value:flat}; sh.uniforms.L={value:new THREE.Vector3(-0.55,0.55,0.62).normalize()};
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\\nattribute float region; varying float vR;').replace('#include <fog_vertex>','#include <fog_vertex>\\nvR=region;');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\\nuniform vec3 pal[20]; uniform vec3 L; varying float vR;').replace('#include <dithering_fragment>','#include <dithering_fragment>\\n{ int r=int(vR+0.5); float d=dot(normalize(normal),L)*0.5+0.5; int k=d<0.40?0:(d<0.62?1:(d<0.90?2:3)); vec3 cc=pal[0]; for(int i=0;i<20;i++){ if(i==r*4+k) cc=pal[i]; } gl_FragColor=vec4(cc,1.0); }');
};
const orig=new Map(); skinned.forEach(m=>orig.set(m,m.material));
if(body.material&&body.material.normalMap){ toon.normalMap=body.material.normalMap; toon.normalScale=new THREE.Vector2(1.6,1.6); }
const others=skinned.filter(m=>m!==body);
const pivot=new THREE.Group(); pivot.add(model); pivot.rotation.y=AZ;
poseAt(0); model.updateMatrixWorld(true);
const hy=wp(bones.Head).y, fy=Math.min(wp(bones.foot_l).y,wp(bones.foot_r).y), pv=wp(bones.pelvis);
const bb=new THREE.Box3().setFromObject(body,true); console.error('DBG skinbox',JSON.stringify([bb.min.toArray().map(v=>+v.toFixed(3)),bb.max.toArray().map(v=>+v.toFixed(3))]),'head',hy.toFixed(3),'foot',fy.toFixed(3),'modelScale',JSON.stringify(model.scale.toArray()), 'children', model.children.map(c=>c.name+':'+c.scale.toArray().map(v=>+v.toFixed(3))).join(' '));
const Hf=(hy-fy)*1.12; const ctr=new THREE.Vector3(pv.x,(hy+fy)/2+Hf*0.02,pv.z); model.position.sub(ctr);
function render(style){
  const scene=new THREE.Scene(); scene.add(pivot);
  if(style==='plain'){ skinned.forEach(m=>{m.material=orig.get(m); m.visible=true;}); scene.add(new THREE.AmbientLight(0xffffff,1.2)); const d=new THREE.DirectionalLight(0xffffff,2.5); d.position.set(-1,1.5,2); scene.add(d); }
  else { body.material=toon; others.forEach(m=>m.visible=false); }
  pivot.updateMatrixWorld(true);
  const h=Hf*0.6, cam=new THREE.OrthographicCamera(-h*PW/PH,h*PW/PH,h,-h,-10*Hf,10*Hf); cam.position.set(0,0,5*Hf); cam.lookAt(0,0,0);
  const r=new THREE.WebGLRenderer({antialias:style==='plain',alpha:true,preserveDrawingBuffer:true}); r.setSize(style==='plain'?PW*3:PW, style==='plain'?PH*3:PH,false); r.setPixelRatio(1);
  r.outputColorSpace=THREE.SRGBColorSpace; r.render(scene,cam);
  const cv=document.createElement('canvas'); cv.width=r.domElement.width; cv.height=r.domElement.height; const x=cv.getContext('2d'); x.drawImage(r.domElement,0,0);
  if(style!=='plain'){ const W=cv.width,Hh=cv.height,id=x.getImageData(0,0,W,Hh),d0=new Uint8ClampedArray(id.data),D=id.data,op=(i,j)=>i>=0&&j>=0&&i<W&&j<Hh&&d0[(j*W+i)*4+3]>128;
    for(let j=0;j<Hh;j++)for(let i=0;i<W;i++){const k=(j*W+i)*4; if(!op(i,j)&&(op(i-1,j)||op(i+1,j)||op(i,j-1)||op(i,j+1))){D[k]=26;D[k+1]=14;D[k+2]=10;D[k+3]=255;}} x.putImageData(id,0,0); }
  r.dispose(); scene.remove(pivot); return cv.toDataURL('image/png');
}
const NAMES=['pelvis','spine_01','spine_03','neck_01','Head','upperarm_l','lowerarm_l','hand_l','middle_01_l','upperarm_r','lowerarm_r','hand_r','middle_01_r','thigh_l','calf_l','foot_l','ball_l','thigh_r','calf_r','foot_r','ball_r'];
const out={plain:[],toon:[],joints:[],dur:ac.duration}; const n=Math.max(2,Math.round(ac.duration*12));
for(let f=0;f<=n;f++){ mixer.setTime(ac.duration*f/n);
  const J={}; for(const nm of NAMES){ const b=bones[nm]; if(b){ const v=new THREE.Vector3(); b.getWorldPosition(v); J[nm]=[v.x,v.y,v.z].map(z=>+z.toFixed(5)); } } out.joints.push(J);
  out.plain.push(render('plain')); out.toon.push(render('toon')); }
window.out=out; window.done=true;
</script></body></html>`;
const types={'.gltf':'model/gltf+json','.bin':'application/octet-stream','.png':'image/png','.fbx':'application/octet-stream'};
const srv=http.createServer((q,r)=>{ const u=decodeURIComponent(q.url.split('?')[0]);
  let f=null; if(u==='/anim.fbx') f=ANIM; else if(u.startsWith('/body/')) f=path.join(BODY,u.slice(6));
  if(f&&fs.existsSync(f)){ r.writeHead(200,{'content-type':types[path.extname(f)]||'application/octet-stream'}); fs.createReadStream(f).pipe(r); }
  else if(u==='/'){ r.writeHead(200,{'content-type':'text/html'}); r.end(html); } else { r.writeHead(404); r.end(); } }).listen(0);
const b=await chromium.launch({channel:'chrome',headless:true,args:['--use-gl=angle','--use-angle=gl','--ignore-gpu-blocklist']});
const p=await b.newPage({viewport:{width:800,height:600}});
p.on('pageerror',e=>console.log('ERR',e.message)); p.on('console',m=>{ if(['error','warning'].includes(m.type())) console.log('CONSOLE',m.text().slice(0,200)); });
await p.goto(`http://127.0.0.1:${srv.address().port}/`);
await p.waitForFunction(()=>window.done||window.clipNames,null,{timeout:300000});
await p.waitForFunction(()=>window.done,null,{timeout:600000}).catch(async e=>{ console.log('clips:', await p.evaluate(()=>window.clipNames)); throw e; });
const out=await p.evaluate(()=>window.out);
for(const s of ['plain','toon']){ fs.mkdirSync(`${outdir}/${s}`,{recursive:true}); out[s].forEach((u,i)=>fs.writeFileSync(`${outdir}/${s}/f${String(i).padStart(3,'0')}.png`,Buffer.from(u.split(',')[1],'base64'))); }
fs.writeFileSync(`${outdir}/joints.json`,JSON.stringify({dur:out.dur,frames:out.joints}));
await b.close(); srv.close(); console.log('frames',out.plain.length,'dur',out.dur);
