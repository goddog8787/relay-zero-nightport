import {ease} from './crossing.js';
import {pier,batteries} from './harbor-layout.js';
import {walkingSurface,ground} from './mission.js';

export function squadAdvance(s,id,i,base) {
  if(s.time<29 || i%4!==0 || id>2 || i===4&&id===1) return null;
  const n=id*5+i/4,delay=n*.33;
  const side=n%2?1:-1,offset=(n%4-1.5)*.86;
  const rally={x:-6+side*(2.4+n%3),z:14+(n%4)*1.2};
  const entry={x:pier.x+offset,z:17.5+n%3};
  const finish={x:pier.x+side*(1.25+n%3*.55),z:-17-n%6*.83};
  let x=base.x,z=base.z,pace=0,yaw=0;
  function leg(to,from,since,duration) {
    const u=(s.time-since-delay)/duration;
    if(u<=0)return;
    const k=ease(u);
    x=from.x+(to.x-from.x)*k;z=from.z+(to.z-from.z)*k;
    yaw=Math.atan2(to.x-from.x,to.z-from.z);
    pace=u<1?Math.sin(Math.PI*u)**.4:0;
  }
  leg(rally,base,29,11);
  const staged={x,z};
  leg(entry,staged,s.wallAt,11);
  leg(finish,{x,z},Math.max(s.gateAt+1,s.wallAt+11),19);
  return {x,z,y:walkingSurface(x,z),yaw,pace};
}
export function defenders(s) {
  const withdraw=Number.isFinite(s.retreatAt)?ease((s.time-s.retreatAt+1)/3.7):
    s.phase==='head'?ease((s.control-.83)/.17)*.18:0;
  return batteries.map((b,i)=>({
    x:b.x+1.04+withdraw*1.7,z:b.z+1.22+withdraw*4,
    y:ground(b.x,b.z)+(i===2?1.4:1.8)-withdraw*1.4,yaw:Math.PI+i*.45,
    visible:withdraw<.98
  }));
}
