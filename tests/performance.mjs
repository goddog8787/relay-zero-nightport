import assert from 'node:assert/strict';
import {pacing} from '../pacing.js';
import {schedule} from '../jobs.js';
import {waveHeight,surfaceGLSL} from '../swell.js';
import * as T from '../vendor/three.module.min.js';
import {shoreVisibility} from '../visibility.js';

const p=pacing();let time=1;
function run(frames,ms){
  for(let n=0;n<frames;n++)p.sample(time+=ms);
}
run(200,16.67);
assert.equal(p.level,0);
p.sample(time+=5000);
assert.equal(p.level,0,'Background time is ignored');
run(370,40);
assert.equal(p.level,3);
run(1300,16.667);
assert.equal(p.level,0);
p.reset('high');run(150,50);assert.equal(p.level,1,'High preserves detail under pressure');
p.reset('auto');run(200,16.667);assert.equal(p.fps,60);

let active=0,max=0;
const first=[];
const jobs=[2,1,2,0,1,3,0].map(rank=>schedule(async()=>{
  active++;first.push(rank);max=Math.max(max,active);
  await new Promise(done=>setTimeout(done,9));active--;
  if(rank===3)throw Error('Expected decode failure');
},rank));
const out=await Promise.allSettled(jobs);
assert.deepEqual(first.slice(0,3),[0,0,1]);
assert.equal(max,3);
assert.equal(out.filter(a=>a.status==='rejected').length,1);
assert.equal(await schedule(()=>42),42);

const scene=new T.Scene(),view=new T.PerspectiveCamera(60,1,.1,80);
const cull=shoreVisibility(scene);
const actors=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),3);
actors.userData.shoreRadius=1;
for(const [i,x,z] of [[0,0,6],[1,0,-7],[2,47,-4]]){
  actors.setMatrixAt(i,new T.Matrix4().makeTranslation(x,0,z));
  actors.setColorAt(i,new T.Color(i===0?0xff0000:0x00ff00));
}
scene.add(actors);view.updateMatrixWorld();cull.update(view);
assert.equal(actors.count,1);
assert.equal(actors.instanceMatrix.array[14],-7);
assert.equal(actors.instanceColor.array[1],1);
const version=actors.instanceMatrix.version;
cull.update(view);assert.equal(actors.instanceMatrix.version,version);
view.rotation.y=Math.PI;view.updateMatrixWorld();cull.update(view);
assert.equal(actors.count,1);assert.equal(actors.instanceMatrix.array[14],6);
assert.equal(actors.instanceColor.array[0],1);
cull.dispose();
assert.equal(surfaceGLSL.split('slope+=').length-1,5);
for(let i=0;i<600;i++)assert.ok(Math.abs(waveHeight(i/13,-i/8,i/30)-.1)<.7);
console.log('Frame pacing, recovery, queue priority, failed jobs, camera reversal and wave bounds passed.');
