// Run with Node 22+ from the static build directory: node tests/mission.mjs
import assert from 'node:assert/strict';
import {createMission,step,hitAngle,clearPath} from '../mission.js';

const input={x:0,z:0,steady:false,fire:false,act:false};
function onBeach(){
  return Object.assign(createMission(),{phase:'wall',time:40,x:0,z:6,nextVolley:80});
}
function simulate(s,seconds,controls=input){
  for(let n=0;n<Math.round(seconds*60);n++)step(s,1/60,controls);
}
function shot(s){
  const p={id:3,origin:{x:0,y:1.23,z:12},end:{x:0,y:1.23,z:6},at:s.time,duration:.8,processed:false};
  s.projectiles.push(p);return p;
}
const hit=onBeach(),p=shot(hit);
simulate(hit,.3);assert.equal(hit.hits.length,0);
simulate(hit,.6);assert.equal(hit.hits.length,1);assert.deepEqual(hit.hits[0].origin,p.origin);
for(const [yaw,bearing] of [[0,0],[Math.PI/2,-90],[Math.PI,-180],[-Math.PI/2,90]]){
  assert.equal(Math.round(hitAngle(p.origin,hit.x,hit.z,yaw)*180/Math.PI),bearing);
}
simulate(hit,2);assert.equal(hit.hits.length,0);
const moving=onBeach();shot(moving);simulate(moving,1.2,{...input,x:1});
assert.equal(moving.health,100);assert.equal(moving.hits.length,0);
const empty=onBeach();empty.nextVolley=empty.time;empty.defeated.fill(0);simulate(empty,12);
assert.equal(empty.health,100);assert.equal(empty.projectiles.length,0);
const wall=onBeach();assert.equal(clearPath(wall,{x:-10.7,y:1,z:17},{x:-10.7,y:1,z:22}),false);
const crossing=createMission();simulate(crossing,18);assert.equal(crossing.health,100);assert.equal(crossing.hits.length,0);
console.log('Landing, occlusion, moving target, confirmed impact, bearings and empty garrison passed.');
