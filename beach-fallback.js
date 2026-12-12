import {vessel,passages,activeLamp,buoys,reel} from './convoy.js';
import {appendLaunches} from './launch-canvas.js';
import {canvasCoast} from './strand-canvas.js';
import {appendHarbor} from './harbor-canvas.js';
import {crates} from './beach-props.js';
import {project} from './mission.js';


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
  const coast=canvasCoast(),prop=new Image();
  prop.src=new URL('./assets/carried-view.webp',import.meta.url).href;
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
    appendHarbor(cam,state,w,h,draw,item);
    appendLaunches(cam,state,w,h,draw);
    if(state.convoy){
      buoys.forEach((b,i)=>{
        item(b.x,.85,b.z,1,1.7,1,'#465763');
        item(b.x,1.96,b.z,.78,.72,.78,i?'#ffbc53':'#56d9ff');
      });
      if(state.convoy.index>0)item(18.45,2.23,reel.z,1.1,1.2,1.1,'#957356');
      const l=state.convoy.cable*20;
      if(l>0)item(18.45,1.71,reel.z+l/2,.1,.1,l,'#202527');
    }
    if(state.convoy)for(let i=0;i<=state.convoy.index;i++){
      const boat=vessel(state,i),mark='#'+passages[i].color.toString(16);
      item(boat.x,.62,boat.z,3.7,1.3,8.5,'#596764');
      item(boat.x-.7,1.8,boat.z-2,.1,3,.1,'#625440');
      item(boat.x-1.1,2.9,boat.z-2,.95,.55,.1,mark);
      if(i===state.convoy.index){const l=activeLamp(state.convoy);item(21.85,2.55,l.lightZ,.23,1.8,.23,'#'+l.color.toString(16));}
    }
    draw.sort((a,b)=>b.d-a.d);
    for(const f of draw){if(f.paint)f.paint(c);else shape(f.p,tint(f.color,f.light,f.d));}
    if(['wall','gate','head','quay','convoy'].includes(state.phase)&&!state.recover&&prop.naturalWidth){
      const rise=cam.quiet?0:Math.max(0,1-(state.time-state.flashAt)/.14)*h*.018;
      c.drawImage(prop,w/2+h*(.195-.16*(state.aim??0)),h*.475+rise+(state.reloadUntil?h*.09:0),h*.805,h*.525);
      if(state.time-state.flashAt<.06){c.fillStyle='#ffce8a';c.beginPath();c.arc(w/2+h*.14,h*.59,Math.max(2,h*.012),0,Math.PI*2);c.fill();}
    }
    if(state.night){c.fillStyle=state.time-state.flareAt<7?'rgba(24,33,50,.29)':'rgba(17,29,59,.56)';c.fillRect(0,0,w,h);}
    if(state.phase==='boat'){
      const f=c.createLinearGradient(0,h*.82,0,h);
      f.addColorStop(0,'#333e3b00');f.addColorStop(1,'#132826bc');c.fillStyle=f;c.fillRect(0,h*.82,w,h*.18);
    }
  }
  return {canvas,resize,render,dispose(){canvas.remove();}};
}
