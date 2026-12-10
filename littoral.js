import {ground,locations} from './mission.js';

export const tideLine=x=>2.2*Math.sin(x*.048)+3.1*Math.sin(x*.017+.8);
export const sunDirection=[.56,.32,-.765];
const crest=[10,10.6,12.4,14,15.9,15.5,16,16.6,17.3,17.6,17.2,18.6,19,19.1,21.4,23,24.1];
export function bankPoint(x,v){
  const repeat=(x+61)/142;
  const cycle=((repeat%2)+2)%2;
  const u=cycle<=1?cycle:2-cycle;
  const i=Math.min(crest.length-2,Math.floor(u*(crest.length-1)));
  const height=crest[i]+(crest[i+1]-crest[i])*(u*(crest.length-1)-i);
  const toe=113+4*Math.sin(x*.041)+2.1*Math.sin(x*.099);
  const ledge=Math.sin(v*Math.PI)*Math.sin(x*.19+v*2)*1.5;
  return {x,z:toe+v*(18+3*Math.sin(x*.13))+ledge,
    y:ground(x,toe)-.22+v*(height+1.9*Math.sin(x*.059))+.55*Math.sin(v*Math.PI*2)*Math.sin(x*.13),u};
}

function populate(){
  let seed=317624;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const props=[];
  const points=Object.values(locations);
  const routes=[[[0,-31],locations.tom],[locations.tom,locations.station],[locations.station,locations.letter],
    [locations.letter,locations.sam],[locations.station,locations.sam],[locations.station,locations.bag],[locations.bag,locations.shelter]];
  function passage(x,z){
    return routes.some(([a,b])=>{
      const ax=a.x??a[0],az=a.z??a[1],dx=b.x-ax,dz=b.z-az;
      const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)));
      return Math.hypot(x-ax-dx*t,z-az-dz*t)<2.7;
    });
  }
  for(let row=0;row<8;row++){
    for(let col=-18;col<=18;col++){
      const x=col*10.4+(row%2)*4+(random()-.5)*6.7;
      const z=-14+row*16+(random()-.5)*10+3*Math.sin(x*.057+row);
      const t=random();
      if(t<.22||points.some(p=>Math.hypot(p.x-x,p.z-z)<4.5)||passage(x,z))continue;
      const kind=t<.51?'iron':t<.65?'Steel':t<.78?'Block':t<.90?'Debris':'post';
      const scale=.81+random()*.47,yaw=random()*Math.PI*2;
      props.push({x,z,scale,yaw,kind});
    }
  }
  return props;
}
export const flotsam=populate();
