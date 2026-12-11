import {ease} from './crossing.js';
import {walkingSurface,beachSurface} from './mission.js';
import {posts,soldier} from './battlefield.js';

export function squadAdvance(s,id,i,base){
  if(s.time<29||i%2!==0||id>4)return null;
  const n=id*9+i/2,lane=(n%7-3)*.78,rank=Math.floor(n/7)%5;
  const rally={x:-5+lane*1.6,z:12+rank*1.25};
  const signal={x:4+lane,z:26+rank*.92};
  const hill={x:8+lane*1.9,z:38+rank*1.18};
  const reserve=id>=3;
  let x=base.x,z=base.z,yaw=0,pace=0;
  function leg(to,start,duration){
    const u=(s.time-start-rank*.62)/duration;
    if(u<=0)return;
    const k=ease(u),dx=to.x-x,dz=to.z-z;
    x+=dx*k;z+=dz*k;yaw=Math.atan2(dx,dz);pace=u<1?Math.min(1,Math.sin(Math.PI*u)*3):0;
  }
  leg(rally,reserve?s.gateAt:29,10+rank);
  leg(signal,reserve?s.gateAt+14:s.wallAt,10);
  leg(hill,reserve?s.retreatAt:s.gateAt+1,10+rank);
  const firing=!reserve&&s.phase!=='won'&&s.phase!=='done'&&pace<.08&&Math.sin(s.time*2.2+n)>.87?1:0;
  return {x,z,y:walkingSurface(x,z),yaw:pace>.05?yaw:.08*Math.sin(n),pace,firing};
}
export function defenders(s){return posts.map((_,i)=>soldier(s,i,beachSurface));}
