import assert from 'node:assert/strict';
import {createMission} from '../mission.js';
import {structures} from '../harbor-layout.js';
import {fleet,passengers,boatPose,passengerFoot,deckPoint,passengerPose,collapseTime} from '../crossing.js';
import {beachSurface} from '../terrain.js';
import {squadAdvance,defenders} from '../garrison.js';
const barriers=structures.filter(b=>b.kind==='wall'||b.kind==='sandbags');
let worst=Infinity,count=0,overlaps=0;
function inspect(p){
  if(!p)return;
  assert.ok(Number.isFinite(p.x+p.y+p.z));
  for(const b of barriers){
    const clearance=Math.max(Math.abs(p.x-b.x)-b.w/2,Math.abs(p.z-b.z)-b.d/2);
    worst=Math.min(worst,clearance);
    if(clearance<.90)overlaps++;
  }
  count++;
}
for(const night of [true,false]){
 const s=Object.assign(createMission(night),{night,x:-4.7,z:13.25,phase:'wall'});
 for(let frame=0;frame<=30*85;frame++){
  s.time=29+frame/30;
  if(s.time>=58){s.phase='gate';s.wallAt=58;}
  if(s.time>=70){s.phase='head';s.gateAt=70;}
  if(s.time>=94){s.phase='quay';s.retreatAt=94;}
  if(!night){s.x=5*Math.sin(s.time*.77)-4;s.z=19.5+2*Math.cos(s.time*.77);}
  for(const boat of fleet){
    const pose=boatPose(boat,s.time,s);
    for(let i=0;i<passengers.length;i++){
      if(Number.isFinite(collapseTime(boat.id,i)))continue;
      const person=passengerPose(boat.id,i,s.time);
      const xyz=deckPoint(pose,person.x,passengerFoot(pose,person,beachSurface),person.z);
      inspect(squadAdvance(s,boat.id,i,xyz));
    }
  }
  for(const p of defenders(s))if(p.visible)inspect(p);
 }
}
console.log({count,worst,overlaps});
assert.equal(overlaps,0,'Actor entered wall clearance');
