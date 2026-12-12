import {travel,giveRoom} from './footpaths.js';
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
    const tz=12+Math.floor(rank/3)*1.73+1.1*Math.sin(id);
    const stop={x:tx,z:tz},key=(id*12+i)*2;
    const pos=elapsed<14?travel(s,key,base,stop,ease(elapsed/13)):
      travel(s,key+1,stop,{x:tx,z:tz+15},ease((elapsed-14)/13));
    const {x,z}=giveRoom(s,pos.x,pos.z,i%2?1:-1);
    return {x,z,y:beachSurface(x,z),yaw:pos.yaw??.23*Math.sin(i),pace:pos.yaw!=null?.78:0,firing:0};
  }
  const n=id*6+i/2,rank=Math.floor(n/6),side=n%2?1:-1;
  const lane=side*(2.65+Math.floor(n%6/2)*.94);
  const rally={x:-6+lane,z:11.4+rank*1.28};
  const signal={x:3.6+lane,z:25.6+rank*1.02};
  const hill={x:8.4+lane*1.25,z:38.4+rank*1.14};
  const reserve=id>=3;
  let x=base.x,z=base.z,yaw=0,pace=0;
  function leg(index,to,start,duration){
    const u=(s.time-start-rank*.62)/duration;
    if(u<=0)return;
    const pos=travel(s,200+n*3+index,{x,z},to,ease(u));
    x=pos.x;z=pos.z;yaw=pos.yaw??0;
    pace=u<1?Math.min(1,Math.sin(Math.PI*u)*3):0;
  }
  leg(0,rally,reserve?s.gateAt:29,10+rank);
  leg(1,signal,reserve?s.gateAt+14:s.wallAt,10);
  leg(2,hill,reserve?s.retreatAt:s.gateAt+1,10+rank);
  ({x,z}=giveRoom(s,x,z,side));
  const firing=!reserve&&!Number.isFinite(s.retreatAt)&&pace<.08&&Math.sin(s.time*2.2+n)>.87?1:0;
  return {x,z,y:walkingSurface(x,z),yaw:pace>.05?yaw:.08*Math.sin(n),pace,firing};
}
export function defenders(s){return posts.map((_,i)=>soldier(s,i,beachSurface));}
