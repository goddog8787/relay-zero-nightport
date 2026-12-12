import assert from 'node:assert/strict';
import {fleet,passengers,passengerPose,passengerFoot,boatPose,deckY,hinge,rampAngle,rampEnd,deckPoint} from '../crossing.js';
import {beachSurface} from '../terrain.js';

let samples=0,clearance=Infinity;
for(const boat of fleet)for(let frame=0;frame<=30*60;frame++){
  const t=frame/60,pose=boatPose(boat,t),occupied=[];
  for(const {seed} of passengers){
    const a=passengerPose(boat.id,seed,t);
    const h=passengerFoot(pose,a,beachSurface);
    if(a.z<=rampEnd){
      assert.equal(a.off,0);
      assert.ok(h>=deckY && Math.abs(a.x)<1.1);
      if(a.z>hinge)assert.equal(rampAngle(boat.id,t),Math.PI/2);
      for(const b of occupied)clearance=Math.min(clearance,Math.hypot(a.x-b.x,a.z-b.z));
      occupied.push(a);
    }else if(a.off===1){
      const p=deckPoint(pose,a.x,h-a.lift,a.z);
      assert.ok(Math.abs(p.y-beachSurface(p.x,p.z))<.02);
    }
    samples++;
  }
}
console.log({samples,clearance});
assert.ok(clearance>.61);
