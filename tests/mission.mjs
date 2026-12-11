// Run with Node 22+ from the static build directory: node tests/mission.mjs
import assert from 'node:assert/strict';
import {squadAdvance} from '../garrison.js';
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

const jumper=onBeach();
step(jumper,1/60,{...input,jump:true});
assert.equal(jumper.grounded,false);
const rising=jumper.jumpSpeed;
step(jumper,1/60,{...input,jump:true});
assert.ok(jumper.jumpSpeed<rising,'A second tap in mid-air must not launch again');
simulate(jumper,1);
assert.equal(jumper.grounded,true);

const magazine=onBeach();
simulate(magazine,2.5,{...input,fire:true});
assert.equal(magazine.ammo,0);
simulate(magazine,1,{...input,fire:true});
assert.equal(magazine.shots,8,'No shots during an automatic reload');
simulate(magazine,.55);
assert.equal(magazine.ammo,8);
simulate(magazine,.1,{...input,fire:true});
step(magazine,1/60,{...input,reload:true});
simulate(magazine,1.5);
assert.equal(magazine.ammo,8);
simulate(magazine,.5,{...input,aim:true});
assert.ok(magazine.aim>.99);

const wallGuard=Object.assign(onBeach(),{waypoint:2,x:-6,z:14.8});
simulate(wallGuard,12);
assert.equal(wallGuard.phase,'wall','Standing at the seawall cannot win the firefight');
wallGuard.defeated[1]=wallGuard.time;wallGuard.defeated[3]=wallGuard.time;
step(wallGuard,1/60,input);
assert.equal(wallGuard.phase,'gate');
const cache=Object.assign(onBeach(),{waypoint:1,x:-11.5,z:8,health:32,ammo:2});
assert.ok(step(cache,1/60,input).includes('resupply'));
assert.ok(cache.health>61&&cache.flareCharge&&cache.ammo===8);
assert.ok(step(cache,1/60,{...input,flare:true}).includes('lightUp'));
assert.equal(step(cache,1/60,{...input,flare:true}).includes('lightUp'),false);
console.log('Jump, ammunition, aiming, firefight progression and single-use flare passed.');

const shoreParty=Object.assign(onBeach(),{time:52,x:-6,z:14.8});
const positions=[];
for(let hull=0;hull<3;hull++)for(let seat=0;seat<12;seat+=2){
  const ally=squadAdvance(shoreParty,hull,seat,{x:0,z:0});
  assert.ok(Math.abs(ally.x-shoreParty.x)>=2.6,'The landing party leaves the rally lane clear');
  for(const p of positions)assert.ok(Math.hypot(p.x-ally.x,p.z-ally.z)>.9);
  positions.push(ally);
}
const first=positions[0];
shoreParty.x=first.x;shoreParty.z=first.z;
const beside=squadAdvance(shoreParty,0,0,{x:0,z:0});
assert.ok(Math.hypot(beside.x-shoreParty.x,beside.z-shoreParty.z)>1.14,'Crossing an ally should keep the camera clear');
