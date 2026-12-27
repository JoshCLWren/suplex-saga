// Poses a rigged GLB with keyframes (CPU skinning), renders toon frames with a 1px outline.
// usage: node anim3d.mjs model.glb rig.json pal.json poses.json outdir az px_height [joints]
import {chromium} from '/mnt/extra/josh/code/suplex-saga/node_modules/playwright-core/index.mjs';
import http from 'http'; import fs from 'fs';
const [glb, rigf, palf, posef, outdir, az = '70', ph = '150', dbg = ''] = process.argv.slice(2);
fs.mkdirSync(outdir, {recursive: true});
const DATA = {rig: JSON.parse(fs.readFileSync(rigf)), pal: JSON.parse(fs.readFileSync(palf)), poses: JSON.parse(fs.readFileSync(posef))};
const html = `<!doctype html><html><body style="margin:0;background:#2a2a3a">
<script type="importmap">{"imports":{"three":"https://unpkg.com/three@0.170.0/build/three.module.js","three/addons/":"https://unpkg.com/three@0.170.0/examples/jsm/"}}</script>
<script type="module">
import * as THREE from 'three'; import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
const D=await (await fetch('/data.json')).json(), R=D.rig, PH=${ph}, AZ=${az}, DBG=${dbg ? 'true' : 'false'};
const g=await new GLTFLoader().loadAsync('/m.glb'); let mesh; g.scene.traverse(o=>{ if(o.isMesh&&!mesh) mesh=o; });
const geo=mesh.geometry.toNonIndexed ? mesh.geometry : mesh.geometry;
const pos=geo.getAttribute('position'), rest=Float32Array.from(pos.array), N=pos.count;
// skin data is per original vertex; GLTF keeps vertex order from trimesh export
const SI=R.skinIndex, SW=R.skinWeight, NB=R.names.length, P=R.pos.map(p=>new THREE.Vector3(...p)), PAR=R.parents;
const box=new THREE.Box3().setFromBufferAttribute(pos), ctr=box.getCenter(new THREE.Vector3()), size=box.getSize(new THREE.Vector3());
const kids=R.names.map((_,i)=>PAR.indexOf(i));
const flat=D.pal.ramps.flat().map(c=>new THREE.Vector3(c[0]/255,c[1]/255,c[2]/255));
const mat=new THREE.ShaderMaterial({uniforms:{pal:{value:flat},L:{value:new THREE.Vector3(-0.55,0.55,0.62).normalize()}},
 vertexShader:'attribute vec3 color; varying vec3 vN; varying float vR; void main(){ vN=normalize(mat3(modelMatrix)*normal); vR=color.r; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
 fragmentShader:'uniform vec3 pal[20]; uniform vec3 L; varying vec3 vN; varying float vR; void main(){ int r=int(floor((vR*255.0-20.0)/40.0+0.5)); float d=dot(normalize(vN),L)*0.5+0.5; int k = d<0.40?0:(d<0.62?1:(d<0.90?2:3)); vec3 c=pal[0]; for(int i=0;i<20;i++){ if(i==r*4+k) c=pal[i]; } gl_FragColor=vec4(c,1.0);}'});
const deg=Math.PI/180;
function localQuats(pose){ // returns local quaternion per bone and root offset
  const q=R.names.map(()=>new THREE.Quaternion()), wq=R.names.map(()=>new THREE.Quaternion());
  for(let j=0;j<NB;j++){ const n=R.names[j]; const pw=PAR[j]>=0?wq[PAR[j]]:new THREE.Quaternion();
    if(pose.aim&&pose.aim[n]&&kids[j]>=0){ // turn from where the parent left this bone, so roll carries down the chain
      const r=P[kids[j]].clone().sub(P[j]).normalize(), cur=r.clone().applyQuaternion(pw), d=new THREE.Vector3(...pose.aim[n]).normalize();
      let w=new THREE.Quaternion().setFromUnitVectors(cur,d).multiply(pw);
      if(pose.twist&&pose.twist[n]) w=new THREE.Quaternion().setFromAxisAngle(d,pose.twist[n]*deg).multiply(w);
      q[j]=pw.clone().invert().multiply(w); }
    else if(pose.world&&pose.world[n]){ const w=new THREE.Quaternion(...pose.world[n]); q[j]=pw.clone().invert().multiply(w); }
    else if(pose.rot&&pose.rot[n]){ const e=pose.rot[n]; q[j].setFromEuler(new THREE.Euler(e[0]*deg,e[1]*deg,e[2]*deg,'YXZ')); }
    wq[j]=pw.clone().multiply(q[j]); }
  return {q, root:new THREE.Vector3(...(pose.root||[0,0,0]))};
}
function skin(q, root){
  const W=[]; for(let j=0;j<NB;j++){ const off=PAR[j]>=0?P[j].clone().sub(P[PAR[j]]):P[j].clone().add(root);
    const L=new THREE.Matrix4().compose(off,q[j],new THREE.Vector3(1,1,1)); W[j]=PAR[j]>=0?W[PAR[j]].clone().multiply(L):L; }
  // dual-quaternion skinning: blends rotations as rotations, so twisting limbs stay round
  const DQ=W.map((w,j)=>{ const S=w.clone().multiply(new THREE.Matrix4().makeTranslation(-P[j].x,-P[j].y,-P[j].z));
    const r=new THREE.Quaternion().setFromRotationMatrix(S), t=new THREE.Vector3().setFromMatrixPosition(S);
    // dual part = 0.5 * t * r
    const d=[0.5*( t.x*r.w + t.y*r.z - t.z*r.y), 0.5*(-t.x*r.z + t.y*r.w + t.z*r.x), 0.5*( t.x*r.y - t.y*r.x + t.z*r.w), -0.5*(t.x*r.x + t.y*r.y + t.z*r.z)];
    return [r.x,r.y,r.z,r.w,...d]; });
  const a=pos.array;
  for(let i=0;i<N;i++){ let b=[0,0,0,0,0,0,0,0], p0=null;
    for(let k=0;k<4;k++){ const w=SW[4*i+k]; if(!w) continue; const q=DQ[SI[4*i+k]];
      if(!p0) p0=q; const sgn=(q[0]*p0[0]+q[1]*p0[1]+q[2]*p0[2]+q[3]*p0[3])<0?-w:w;
      for(let c=0;c<8;c++) b[c]+=sgn*q[c]; }
    const n=Math.hypot(b[0],b[1],b[2],b[3]); for(let c=0;c<8;c++) b[c]/=n;
    const [x,y,z,w,dx,dy,dz,dw]=b, vx=rest[3*i], vy=rest[3*i+1], vz=rest[3*i+2];
    // rotate v by real part
    const ix= w*vx + y*vz - z*vy, iy= w*vy + z*vx - x*vz, iz= w*vz + x*vy - y*vx, iw=-x*vx - y*vy - z*vz;
    let rx= ix*w + iw*-x + iy*-z - iz*-y, ry= iy*w + iw*-y + iz*-x - ix*-z, rz= iz*w + iw*-z + ix*-y - iy*-x;
    // translation = 2 * dual * conj(real)
    const tx=2*(-dw*x + dx*w - dy*z + dz*y), ty=2*(-dw*y + dx*z + dy*w - dz*x), tz=2*(-dw*z - dx*y + dy*x + dz*w);
    a[3*i]=rx+tx; a[3*i+1]=ry+ty; a[3*i+2]=rz+tz; }
  pos.needsUpdate=true; geo.computeVertexNormals(); return W;
}
const ease={lin:t=>t, in:t=>t*t, out:t=>1-(1-t)*(1-t), io:t=>t<.5?2*t*t:1-2*(1-t)*(1-t)};
const keys=D.poses.keys.map(k=>({...k, L:localQuats(k)})), frames=[];
for(let s=0;s<keys.length-1;s++){ const A=keys[s], B=keys[s+1], n=B.frames, e=ease[B.ease||'io'];
  for(let f=(s===0?0:1);f<=n;f++){ const t=e(f/n); frames.push({q:A.L.q.map((qa,j)=>qa.clone().slerp(B.L.q[j],t)), root:A.L.root.clone().lerp(B.L.root,t)}); } }
const PW=Math.round(PH*1.25), out=[];
for(const fr of frames){
  const W=skin(fr.q, fr.root);
  const scene=new THREE.Scene(), body=new THREE.Mesh(geo,mat); body.position.sub(ctr);
  const pivot=new THREE.Group(); pivot.add(body); pivot.rotation.y=AZ*deg; scene.add(pivot);
  if(DBG){ for(let j=0;j<NB;j++){ const s=new THREE.Mesh(new THREE.SphereGeometry(size.y*0.015),new THREE.MeshBasicMaterial({color:0x00ff66,depthTest:false})); s.position.setFromMatrixPosition(W[j]).sub(ctr); s.renderOrder=9; pivot.add(s);} }
  pivot.updateMatrixWorld(true);
  const h=size.y*0.6, cam=new THREE.OrthographicCamera(-h*PW/PH,h*PW/PH,h,-h,-10,10); cam.position.set(0,-size.y*0.02,5); cam.lookAt(0,-size.y*0.02,0);
  const r=new THREE.WebGLRenderer({antialias:false,alpha:true,preserveDrawingBuffer:true}); r.setSize(PW,PH,false); r.setPixelRatio(1); r.render(scene,cam);
  const cv=document.createElement('canvas'); cv.width=PW; cv.height=PH; const x=cv.getContext('2d'); x.drawImage(r.domElement,0,0);
  const id=x.getImageData(0,0,PW,PH), d0=new Uint8ClampedArray(id.data), Dd=id.data, op=(i,j)=>i>=0&&j>=0&&i<PW&&j<PH&&d0[(j*PW+i)*4+3]>128;
  for(let j=0;j<PH;j++)for(let i=0;i<PW;i++){ const k=(j*PW+i)*4; if(!op(i,j)&&(op(i-1,j)||op(i+1,j)||op(i,j-1)||op(i,j+1))){Dd[k]=26;Dd[k+1]=14;Dd[k+2]=10;Dd[k+3]=255;} }
  x.putImageData(id,0,0); out.push(cv.toDataURL('image/png')); r.dispose();
}
window.out=out; window.done=true;
</script></body></html>`;
const srv = http.createServer((q,r)=>{ if(q.url==='/m.glb'){r.writeHead(200,{'content-type':'model/gltf-binary'});fs.createReadStream(glb).pipe(r);} else if(q.url==='/data.json'){r.writeHead(200,{'content-type':'application/json'});r.end(JSON.stringify(DATA));} else {r.writeHead(200,{'content-type':'text/html'});r.end(html);} }).listen(0);
const b = await chromium.launch({channel:'chrome',headless:true,args:['--use-gl=angle','--use-angle=gl','--ignore-gpu-blocklist']});
const p = await b.newPage({viewport:{width:800,height:600}});
p.on('pageerror',e=>console.log('ERR',e.message)); p.on('console',m=>{ if(m.type()==='error') console.log('CONSOLE',m.text()); });
await p.goto(`http://127.0.0.1:${srv.address().port}/`);
await p.waitForFunction(()=>window.done,null,{timeout:300000});
const out = await p.evaluate(()=>window.out);
out.forEach((u,i)=>fs.writeFileSync(`${outdir}/f${String(i).padStart(3,'0')}.png`, Buffer.from(u.split(',')[1],'base64')));
await b.close(); srv.close(); console.log('frames', out.length);
