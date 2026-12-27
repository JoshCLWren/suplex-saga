// Renders a GLB with toon shading + outline at low resolution, upscaled with hard pixels.
// usage: node toon3d.mjs model.glb out.png [px_height]
import {chromium} from '/mnt/extra/josh/code/suplex-saga/node_modules/playwright-core/index.mjs';
import http from 'http'; import fs from 'fs';
const [glb, out, ph = '150', palf] = process.argv.slice(2);
const PAL = JSON.parse(fs.readFileSync(palf,'utf8'));
const html = `<!doctype html><html><body style="margin:0;background:#2a2a3a">
<script type="importmap">{"imports":{"three":"https://unpkg.com/three@0.170.0/build/three.module.js","three/addons/":"https://unpkg.com/three@0.170.0/examples/jsm/"}}</script>
<div id="row" style="display:flex;gap:8px"></div>
<script type="module">
import * as THREE from 'three'; import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
const PH=${ph}, PW=Math.round(PH*0.8), S=3;
const g=await new GLTFLoader().loadAsync('/m.glb');
let mesh; g.scene.traverse(o=>{ if(o.isMesh&&!mesh) mesh=o; });
mesh.geometry.computeVertexNormals();
const geo=mesh.geometry; geo.computeBoundingBox(); const c0=geo.boundingBox.getCenter(new THREE.Vector3()); geo.translate(-c0.x,-c0.y,-c0.z);
const size0=geo.boundingBox.getSize(new THREE.Vector3());

const size=geo.boundingBox.getSize(new THREE.Vector3());
const grad=new THREE.DataTexture(new Uint8Array([70,70,70,255, 150,150,150,255, 235,235,235,255]),3,1); grad.minFilter=grad.magFilter=THREE.NearestFilter; grad.needsUpdate=true;
const RAMP=${JSON.stringify(PAL.ramps)};
const flat=RAMP.flat().map(c=>new THREE.Vector3(c[0]/255,c[1]/255,c[2]/255));
const toon=new THREE.ShaderMaterial({uniforms:{pal:{value:flat},L:{value:new THREE.Vector3(-0.55,0.55,0.62).normalize()}},
 vertexShader:'attribute vec3 color; varying vec3 vN; varying float vR; void main(){ vN=normalize(mat3(modelMatrix)*normal); vR=color.r; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
 fragmentShader:'uniform vec3 pal[20]; uniform vec3 L; varying vec3 vN; varying float vR; void main(){ int r=int(floor((vR*255.0-20.0)/40.0+0.5)); float d=dot(normalize(vN),L)*0.5+0.5; int k = d<0.40?0:(d<0.62?1:(d<0.90?2:3)); vec3 c=pal[0]; for(int i=0;i<20;i++){ if(i==r*4+k) c=pal[i]; } gl_FragColor=vec4(c,1.0);}'});
const line=new THREE.MeshBasicMaterial({color:0x1a0e0a,side:THREE.BackSide});
line.onBeforeCompile=sh=>{ sh.vertexShader=sh.vertexShader.replace('#include <begin_vertex>','vec3 transformed = position + normal * '+OUT.toFixed(5)+';'); };
const OUT=size0.y*0.012;
for(const az of [0,45,90,135,180]){
  const scene=new THREE.Scene();
  const body=new THREE.Mesh(geo,toon);
  const hull=new THREE.Mesh(geo,line); 
  const pivot=new THREE.Group(); pivot.add(body); pivot.rotation.y=az*Math.PI/180; pivot.updateMatrixWorld(true); scene.add(pivot);
  
  const h=size.y*0.56, cam=new THREE.OrthographicCamera(-h*PW/PH,h*PW/PH,h,-h,-10,10); cam.position.set(0,0,5); cam.lookAt(0,0,0);
  const r=new THREE.WebGLRenderer({antialias:false,alpha:true,preserveDrawingBuffer:true}); r.setSize(PW,PH,false); r.setPixelRatio(1);
  r.render(scene,cam);
  const cv=document.createElement('canvas'); cv.width=PW; cv.height=PH; const x=cv.getContext('2d'); x.drawImage(r.domElement,0,0);
  const id=x.getImageData(0,0,PW,PH), d0=new Uint8ClampedArray(id.data), D=id.data;
  const op=(i,j)=>i>=0&&j>=0&&i<PW&&j<PH&&d0[(j*PW+i)*4+3]>128;
  for(let j=0;j<PH;j++)for(let i=0;i<PW;i++){ const k=(j*PW+i)*4; if(!op(i,j)&&(op(i-1,j)||op(i+1,j)||op(i,j-1)||op(i,j+1))){D[k]=26;D[k+1]=14;D[k+2]=10;D[k+3]=255;} }
  x.putImageData(id,0,0);
  cv.style.cssText='width:'+PW*S+'px;height:'+PH*S+'px;image-rendering:pixelated';
  document.getElementById('row').appendChild(cv);
}
window.done=true;
</script></body></html>`;
const srv = http.createServer((q,r)=>{ if(q.url==='/m.glb'){r.writeHead(200,{'content-type':'model/gltf-binary'});fs.createReadStream(glb).pipe(r);} else {r.writeHead(200,{'content-type':'text/html'});r.end(html);} }).listen(0);
const b = await chromium.launch({channel:'chrome',headless:true,args:['--use-gl=angle','--use-angle=gl','--ignore-gpu-blocklist']});
const p = await b.newPage({viewport:{width:1900,height:Number(ph)*3+10}});
p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto(`http://127.0.0.1:${srv.address().port}/`);
await p.waitForFunction(()=>window.done,null,{timeout:120000});
await p.screenshot({path:out}); await b.close(); srv.close(); console.log('ok');
