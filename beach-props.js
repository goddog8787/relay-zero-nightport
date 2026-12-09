import {locations,ground} from './mission.js';

export const bunkerSite={x:22,z:82,scale:1.12,heightScale:1.32};
export const crates=[[-9,53],[-11,54],[13,100],[18,103],[10,31]].map(([x,z])=>({
  x,z,y:ground(x,z)+.245,w:.63,h:.49,d:.49,color:'#7a6349'
}));

export function objects(){
  const props=[];
  const add=(x,z,w,h,d,color,kind='box')=>props.push({x,z,w,h,d,color,kind,y:ground(x,z)+h/2});
  let seed=8221;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  for(let i=0;i<76;i++){
    const x=(random()-.5)*102,z=random()*110-11;
    if(Object.values(locations).some(p=>Math.hypot(p.x-x,p.z-z)<3.2))continue;
    const wide=.34+random()*2.3;
    add(x,z,wide,.23+random()*.78,.34+random()*1.4,['#787565','#666755','#8b806b'][i%3],'rock');
  }
  for(let i=0;i<35;i++){
    const x=(random()-.5)*102,z=48+random()*62;
    if(Object.values(locations).some(p=>Math.hypot(p.x-x,p.z-z)<2.4))continue;
    add(x,z,.4+random()*2.5,.27+random()*.7,.32+random()*1.8,['#666c46','#67684b','#767656'][i%3],'scrub');
  }
  for(let i=0;i<10;i++){
    const x=-58+i*13,z=82+random()*18,h=4+random()*5;
    const w=11+random()*7,d=11+random()*14;
    if(Math.abs(x-bunkerSite.x)<12||Math.abs(x-locations.shelter.x)<8)continue;
    add(x,z,w,h,d,['#777a5c','#757958','#7a7e62'][i%3],'cliff');
  }
  for(const [x,z,w,h,d] of [[-12,49,2.6,.98,2.1],[-7.5,49,2.1,.62,1.9],[-11,53,1.7,.85,2.1],[17,98,1.9,.88,1.65],[20,102,2.5,1.18,2.1]]){
    add(x,z,w,h,d,'#807d67','rock');
  }
  return props;
}
export const people=['tom','sam'].map(id=>({id,...locations[id]}));
