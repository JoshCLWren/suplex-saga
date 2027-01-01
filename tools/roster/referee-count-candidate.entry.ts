import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {DRACOLoader} from 'three/examples/jsm/loaders/DRACOLoader.js';
import {REFEREE_POSES} from '../../src/scenes/three/refereePoses';
import type {Pose,Dir,Limb} from '../../src/scenes/three/poses';
import {REF,REFEREE_ASSET} from '../../src/data/refereeAsset';
import {poseFor} from '../../src/scenes/three/poses';
import {POSE} from '../../src/systems/paperDoll';
import {Poser} from '../../src/scenes/three/poser';
import {SoleSurface} from '../../src/scenes/three/soleSurface';
import {light} from '../../src/scenes/three/style';
import {Skeleton} from '../../src/scenes/three/fromFile/skeleton';
import {articulateWrist,wristPalm} from '../../src/scenes/three/fromFile/wrist';
import {arc,sub,unit,turn,dot,scale,type Vec} from '../../src/data/moveFile/vec';

async function candidate(){
 const {cell,columns,feet,model,pixelsPerMetre,sheet:oldSheet}=REFEREE_ASSET;
 const renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
 renderer.setSize(cell*2,cell*2,false);renderer.setClearColor(0,0);
 const scene=new THREE.Scene();light(THREE,scene);
 const draco=new DRACOLoader().setDecoderPath('/assets/3d/draco/').setDecoderConfig({type:'js'});
 const root=(await new GLTFLoader().setDRACOLoader(draco).loadAsync('/'+model)).scene;draco.dispose();
 root.traverse(o=>{o.frustumCulled=false});const holder=new THREE.Group();scene.add(holder);
 const skel=new Skeleton(THREE,root);const poser=new Poser(THREE,root,holder), soles=new SoleSurface(holder);
 const half=cell/2/pixelsPerMetre,camera=new THREE.OrthographicCamera(-half,half,cell*feet/pixelsPerMetre,-cell*(1-feet)/pixelsPerMetre,.1,20);camera.position.set(0,0,6);
 const sheet=document.createElement('canvas');sheet.width=columns*cell;sheet.height=6*cell;const ctx=sheet.getContext('2d')!;ctx.imageSmoothingQuality='high';
 const old=new Image();old.src='/'+oldSheet;await old.decode();ctx.drawImage(old,0,0);


 const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
 const mixDir=(a:Dir,b:Dir,t:number):Dir=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];
 const mixLimb=(a:Limb,b:Limb,t:number):Limb=>[mixDir(a[0],b[0],t),mixDir(a[1],b[1],t)];
 const mixPose=(p:Pose,q:Pose,t:number,yaw?:number):Pose=>({...p,lean:mix(p.lean,q.lean,t),nod:mix(p.nod??0,q.nod??0,t),yaw:yaw??mix(p.yaw??0,q.yaw??0,t),armL:mixLimb(p.armL,q.armL,t),armR:mixLimb(p.armR,q.armR,t),legL:mixLimb(p.legL,q.legL,t),legR:mixLimb(p.legR,q.legR,t),relaxedHands:true});
 const scan=(pose:Pose, wrist?:()=>void)=>{
  poser.apply(pose);wrist?.();
  let low=Infinity,kneeLow=Infinity,palmLow=Infinity;const vertex=new THREE.Vector3(),knee=poser.at('calf_r'),ankle=poser.at('foot_r');
  root.traverse(o=>{if(!(o instanceof THREE.SkinnedMesh))return;
    const n=o.geometry.getAttribute('position').count,si=o.geometry.getAttribute('skinIndex'),sw=o.geometry.getAttribute('skinWeight'),bones=o.skeleton.bones.map(b=>b.name);
    for(let j=0;j<n;j++){
      const pt=o.getVertexPosition(j,vertex).applyMatrix4(o.matrixWorld);low=Math.min(low,pt.y);
      const ids=[si.getX(j),si.getY(j),si.getZ(j),si.getW(j)],ws=[sw.getX(j),sw.getY(j),sw.getZ(j),sw.getW(j)];
      const kneeWeight=ids.reduce((w,id,k)=>w+(bones[id]==='calf_r'?ws[k]:0),0);
      if(kneeWeight>=.5&&pt.distanceTo(knee)<=pt.distanceTo(ankle))kneeLow=Math.min(kneeLow,pt.y);
      const handWeight=ids.reduce((w,id,k)=>w+(/^(hand|(?:index|middle|ring|pinky|thumb)_0[123])_r$/.test(bones[id])?ws[k]:0),0);
      if(handWeight>=.5)palmLow=Math.min(palmLow,pt.y);
    }
  });
  holder.position.y-=low;holder.updateMatrixWorld(true);
  return {originalLow:low,soles:[soles.low('l'),soles.low('r')],footX:[poser.at('foot_l').x,poser.at('foot_r').x],ballX:[poser.at('ball_l').x,poser.at('ball_r').x],kneeY:[poser.at('calf_l').y,poser.at('calf_r').y],hipY:poser.at('pelvis').y,rearKneeSkinGap:kneeLow-low,countHandSkinGap:palmLow-low,hand:skel.at("hand_r"),middle:skel.at("middle_01_r"),palm:wristPalm(skel,"r")};
 };


 // Retain both measured support anchors across HAND_UP and SLAP; this
 // candidate keeps the same hip/knee/foot height (no body bob to reach mat).
 const kneelLeg=(p:Pose)=>({...p,legL:[[.99,.22,.12],p.legL[1]]} as Pose);
 const crouch=kneelLeg(REFEREE_POSES[REF.CROUCH]),up=kneelLeg(REFEREE_POSES[REF.HAND_UP]),slap=kneelLeg({...REFEREE_POSES[REF.SLAP],armR:[REFEREE_POSES[REF.SLAP].armR[0],[.60,-.80,.05]]});
 const variants=[{frame:REF.CROUCH,pose:crouch},{frame:REF.HAND_UP,pose:up},{frame:REF.SLAP,pose:slap}];
 const proof=variants.map(v=>({frame:v.frame,...scan(v.pose)}));
 const safe=proof.every(m=>m.soles[0]<=.02&&m.rearKneeSkinGap<=.02)&&proof[2].countHandSkinGap<=.02;
 const countProof={safe,up:.22,lower:slap.armR[1],proof};
 if(safe)for(const v of variants){scan(v.pose);renderer.render(scene,camera);const x=v.frame%columns*cell,y=Math.floor(v.frame/columns)*cell;ctx.clearRect(x,y,cell,cell);ctx.drawImage(renderer.domElement,x,y,cell,cell);}
 const gait=Array.from({length:4},(_,step)=>({...poseFor(POSE.CYCLE+step),relaxedHands:true,yaw:25}));
 const sequence:{pose:Pose; time:number;support:number}[]=[];
 const trials=[];
 for(const [i,p] of gait.entries()){
   const q=gait[(i+1)%4],support=i<2?0:1;
   sequence.push({pose:p,time:i*130,support});
   const candidates=[.5,.25,.75].map(t=>({t,pose:mixPose(p,q,t,25)})).map(c=>({...c,metrics:scan(c.pose)}));
   const valid=candidates.find(c=>c.metrics.soles[support]<=.02);
   trials.push({i,support,candidates:candidates.map(({t,metrics})=>({t,gap:metrics.soles[support],root:metrics.footX[support]})),selected:valid?.t});
   if(valid)sequence.push({pose:valid.pose,time:(i+valid.t)*130,support});
 }
 const measurements=[];
 const newPoses=[...sequence,{pose:mixPose(REFEREE_POSES[REF.STAND],crouch,1/3),time:-1,support:-1},{pose:mixPose(REFEREE_POSES[REF.STAND],crouch,2/3),time:-1,support:-1}];
 for(const [i,entry] of newPoses.entries()){
  measurements.push({frame:8+i,time:entry.time,support:entry.support,...scan(entry.pose)});
  renderer.render(scene,camera);
  ctx.drawImage(renderer.domElement,((8+i)%columns)*cell,Math.floor((8+i)/columns)*cell,cell,cell);
 }
 // Six actual arm-only spherical direction samples: same knee, hips and brace.
 const arcDir=(a:Dir,b:Dir,t:number):Dir=>{
  const x=new THREE.Vector3(...a).normalize(),y=new THREE.Vector3(...b).normalize();
  const angle=x.angleTo(y),sin=Math.sin(angle);
  const v=angle<1e-6?x:x.multiplyScalar(Math.sin((1-t)*angle)/sin).addScaledVector(y,Math.sin(t*angle)/sin);
  return [v.x,v.y,v.z];
 };
 const countPoses=[{frame:REF.HAND_UP,pose:up},...Array.from({length:6},(_,i)=>{
   const t=(i+1)/7;
   return {frame:18+i,pose:{...up,armR:[arcDir(up.armR[0],slap.armR[0],t),arcDir(up.armR[1],slap.armR[1],t)] as Limb}};
 }),{frame:REF.SLAP,pose:slap}];
 const handAxis=()=>unit(sub(skel.at('middle_01_r'),skel.at('hand_r')));
 const axes=countPoses.map(({pose})=>{poser.apply(pose);return handAxis()});
 const flat=(axis:Vec,v:Vec):Vec=>unit(sub(v,scale(axis,dot(v,axis))));
 // Keep the palm open and orient contact down. Transport the same palm from
 // the downstroke back along the actual finger axis; no chosen sign flips.
 const goals:Vec[]=[];
 goals[axes.length-1]=flat(axes.at(-1)!,[0,-1,0]);
 for(let i=axes.length-2;i>=0;i--) goals[i]=turn(arc(axes[i+1],axes[i]),goals[i+1]);
 const countArc=[];
 for(const [i,{frame,pose}] of countPoses.entries()){
   const goal=goals[i];
   const metrics=scan(pose,()=>{
     const h={shape:'open',target:{kind:'relaxed'},palm:{forward:goal[0],up:goal[1],right:goal[2]},elbow:null,articulation:{}} as const;
     articulateWrist(skel,'r',h,h,0,v=>v);
   });
   countArc.push({frame,t:i/7,...metrics,goal,align:dot(goal,metrics.palm)});
   renderer.render(scene,camera);ctx.clearRect(frame%columns*cell,Math.floor(frame/columns)*cell,cell,cell);ctx.drawImage(renderer.domElement,frame%columns*cell,Math.floor(frame/columns)*cell,cell,cell);
 }
 renderer.dispose();renderer.forceContextLoss();
 return {image:sheet.toDataURL('image/png'),measurements,trials,countProof,countArc};
}
Object.assign(window,{candidate});
