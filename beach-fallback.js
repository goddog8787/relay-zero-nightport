import {appendLaunches} from './launch-canvas.js';
import {canvasCoast} from './strand-canvas.js';
import {crates,people} from './beach-props.js';
import {ground,project,locations} from './mission.js';


const faces=[
  [[0,3,2,1],.75],[[4,5,6,7],.95],[[0,4,7,3],.79],[[1,2,6,5],.85],
  [[3,7,6,2],1.13]
];
const vertices=[[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]];

function tint(color,light,depth){
  const fog=Math.min(.75,depth*.0062);
  const n=parseInt(color.slice(1),16);
  return 'rgb('+[n>>16,(n>>8)&255,n&255].map((v,i)=>Math.round(Math.min(255,v*light*(1-fog)+[151,161,154][i]*fog))).join(',')+')';
}
export function createCanvas(container){
  const canvas=document.createElement('canvas'),c=canvas.getContext('2d',{alpha:false});
  const coast=canvasCoast();
  container.append(canvas);
  let w=1,h=1,scale=1;
  function resize(caps){
    w=Math.max(1,container.clientWidth);h=Math.max(1,container.clientHeight);
    scale=Math.min(devicePixelRatio,caps==='high'?1.6:caps==='fast'?.84:1.18);
    canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
  }
  function render(cam,state){
    c.setTransform(scale,0,0,scale,0,0);
    coast.background(c,cam,w,h,state.time);coast.cliffs(c,cam,w,h);
    const to=(x,y,z)=>project({x,y,z},cam,w,h);
    const shape=(p,color)=>{
      c.beginPath();
      p.forEach(({x,y},i)=>{if(i===0)c.moveTo(x,y);else c.lineTo(x,y);});
      c.closePath();c.fillStyle=color;c.fill();
    };
    const draw=[];
    function submit(o){
      const center=to(o.x,o.y,o.z);
      if(!center||center.depth>(o.kind==='cliff'?180:115)||center.x< -w||center.x>w*2)return;
      const pts=vertices.map(([x,y,z])=>to(o.x+x*o.w/2,o.y+y*o.h/2,o.z+z*o.d/2));
      for(const [ids,light] of faces){
        const p=ids.map(i=>pts[i]);
        if(p.some(v=>!v))continue;
        const cross=(p[1].x-p[0].x)*(p[2].y-p[0].y)-(p[1].y-p[0].y)*(p[2].x-p[0].x);
        if(cross>=0)continue;
        draw.push({p,d:p.reduce((a,b)=>a+b.depth,0)/p.length,light,color:o.color});
      }
    }
    coast.append(cam,w,h,draw);
    for(const o of state.crates??crates)submit(o);
    function item(x,y,z,width,height,depth,color){submit({x,y,z,w:width,h:height,d:depth,color});}
    function person(x,z,pose,color){
      const y=ground(x,z);
      if(pose==='down'){
        item(x,y+.33,z,.71,.50,1.09,color);
        item(x,y+.29,z+.71,.37,.35,.31,'#596251');
        item(x-.18,y+.16,z-.63,.28,.27,.91,'#4b543f');
        item(x+.18,y+.15,z-.65,.28,.25,.91,'#535744');
      }else{
        item(x,y+.98,z,.58,.72,.36,color);
        item(x,y+1.53,z,.32,.32,.29,'#596251');
        item(x-.16,y+.35,z,.22,.72,.22,'#514f39');item(x+.16,y+.36,z+.1,.22,.74,.22,'#454b38');
      }
    }
    for(const p of people)if(state.carrying!==p.id&&!state.saved.includes(p.id))person(p.x,p.z,'down','#6b7054');
    person(locations.station.x-1,locations.station.z+.8,'stand','#687454');
    person(locations.shelter.x+1.6,locations.shelter.z+.7,'stand','#535d46');
    for(const [i,id] of state.saved.entries())person(-4.5+i*1.3,21.6,'down',id==='tom'?'#748062':'#69745a');
    appendLaunches(cam,state,w,h,draw);
    if(state.carrying){
      const x=cam.x+Math.sin(cam.yaw)*.94+Math.cos(cam.yaw)*.39;
      const z=cam.z+Math.cos(cam.yaw)*.94-Math.sin(cam.yaw)*.39;
      item(x,cam.y-.51,z,.67,.79,.57,'#727358');
    }
    draw.sort((a,b)=>b.d-a.d);
    for(const f of draw){if(f.paint)f.paint(c);else shape(f.p,tint(f.color,f.light,f.d));}
    if(state.phase==='boat'){
      const f=c.createLinearGradient(0,h*.82,0,h);
      f.addColorStop(0,'#333e3b00');f.addColorStop(1,'#132826bc');c.fillStyle=f;c.fillRect(0,h*.82,w,h*.18);
    }
  }
  return {canvas,resize,render,dispose(){canvas.remove();}};
}
