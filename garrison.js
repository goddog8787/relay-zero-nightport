import {ease} from './crossing.js';
import {walkingSurface,beachSurface} from './mission.js';
import {posts,soldier} from './battlefield.js';

export function squadAdvance(s,id,i,base){
  if(s.time<29)return null;
  // The second file and the two outside craft spread inland after the first file.
  // Route them around the pier so they never snap up to the top of its deck.
  if(i%2!==0||id>4){
    const start=32+id*.92+(i%4)*.64,elapsed=s.time-start;
    if(elapsed<0)return null;
    const outer=id>4,rank=outer?i:Math.floor(i/2);
    const tx=[-3,4,-15,14,-23,31,-32][id]+(rank%3-1)*1.61;
    const tz=12+Math.floor(rank/3)*1.73+1.1*Math.sin(id)+Math.min(1,Math.max(0,(elapsed-14)/13))*15;
    const u=ease(elapsed/13);
    let x=base.x+(tx-base.x)*u,z=base.z+(tz-base.z)*u;
    if(id===3&&z<19)x=Math.min(16.42,x);
    const d=Math.hypot(x-s.x,z-s.z);
    if(d<1.2){x+=(x-s.x)/Math.max(.01,d)*(1.2-d);z+=(z-s.z)/Math.max(.01,d)*(1.2-d);}
    return {x,z,y:beachSurface(x,z),yaw:elapsed<13?Math.atan2(tx-base.x,tz-base.z):.23*Math.sin(i),pace:elapsed<27?.78:0,firing:0};
  }
  const n=id*6+i/2,rank=Math.floor(n/6),side=n%2?1:-1;
  const lane=side*(2.65+Math.floor(n%6/2)*.94);
  const rally={x:-6+lane,z:11.4+rank*1.28};
  const signal={x:3.6+lane,z:25.6+rank*1.02};
  const hill={x:8.4+lane*1.25,z:38.4+rank*1.14};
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
  // Give the player clearance even when two paths cross away from a rally point.
  const dx=x-s.x,dz=z-s.z,distance=Math.hypot(dx,dz);
  if(distance<1.15){
    const over=1.15-distance;
    if(distance>.001){x+=dx/distance*over;z+=dz/distance*over;}
    else x+=side*over;
  }
  const firing=!reserve&&!Number.isFinite(s.retreatAt)&&pace<.08&&Math.sin(s.time*2.2+n)>.87?1:0;
  return {x,z,y:walkingSurface(x,z),yaw:pace>.05?yaw:.08*Math.sin(n),pace,firing};
}
export function defenders(s){return posts.map((_,i)=>soldier(s,i,beachSurface));}
