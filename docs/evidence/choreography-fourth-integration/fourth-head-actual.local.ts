import {readFileSync} from 'node:fs';
import {physicalModel} from './tools/moves/physicalModel';
import {readMove} from './src/data/moveFile/check';
import {filePlayback} from './src/scenes/three/fromFile/matchPlayback';
const checked=readMove(JSON.parse(readFileSync('moves/quick_jabs.json','utf8')));
if(!checked.ok)throw Error(checked.problems.join('; '));
const move=structuredClone(checked.move),hit=move.results[0];move.status='draft';
for(const p of hit.poses)p.attacker.head={nod:0,turn:0};
for(const o of move.sizeOverrides)if(o.result===hit.id&&o.who==='attacker')o.man.head={nod:0,turn:0};
const last=hit.poses.at(-1);if(!last)throw Error('Empty scratch move');const end=last.seconds;
hit.headTracks=[{id:'nod',who:'attacker',kind:'head_nod',keys:[{seconds:0,ease:'steady',value:0},{seconds:.23,ease:'steady',value:35},{seconds:end,ease:'steady',value:0}]}];
if(!readMove(move).ok)throw Error('test fixture invalid');
const [a,d]=await Promise.all([physicalModel('kojiro-sakamoto'),physicalModel('tane-whakatau')]);
const results=[];
for(const [attacker,defender] of [[a,d],[d,a]]){
 const men={attacker:attacker.skeleton,defender:defender.skeleton};
 const play=filePlayback(men,move,hit); const original=structuredClone(move);delete original.results[0].headTracks;
 const legacy=filePlayback(men,original,original.results[0]); legacy.draw(115); const base=men.attacker.turned('Head'),hips=men.attacker.at('pelvis');
 play.draw(115); const changed=men.attacker.turned('Head');
 const angle=2*Math.acos(Math.min(1,Math.abs(changed.reduce((s,v,i)=>s+v*base[i],0))))*180/Math.PI;
 if(Math.abs(angle-17.5)>.001)throw Error('incorrect independent head rotation: '+angle);
 if(JSON.stringify(hips)!==JSON.stringify(men.attacker.at('pelvis')))throw Error('changed hips');
 play.draw(25);play.draw(115);
 if(JSON.stringify(changed)!==JSON.stringify(men.attacker.turned('Head')))throw Error('seek changed sample');
 results.push({attacker:attacker.id,defender:defender.id,headAngle:angle,hipsUnchanged:true});
}
console.log(JSON.stringify(results,null,2));
