import {bunkerSite,crates,objects,people} from './beach-props.js';
import {ground,project,locations} from './mission.js';

const scenery=objects();
let coastImage;
const faces=[
  [[0,3,2,1],.75],[[4,5,6,7],.95],[[0,4,7,3],.79],[[1,2,6,5],.85],
  [[3,7,6,2],1.13]
];
const vertices=[[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]];
const fieldColors=['#a79b7d','#999478','#9d987d','#8a8d70'];
function tint(color,light,depth){
  const fog=Math.min(.75,depth*.0062);
  const n=parseInt(color.slice(1),16);
  return 'rgb('+[n>>16,(n>>8)&255,n&255].map((v,i)=>Math.round(Math.min(255,v*light*(1-fog)+[151,161,154][i]*fog))).join(',')+')';
}
export function createCanvas(container){
  const canvas=document.createElement('canvas'),c=canvas.getContext('2d',{alpha:false});
  if(!coastImage){
    coastImage=new Image();
    coastImage.src=new URL('./assets/coast.webp',import.meta.url);
  }
  container.append(canvas);
  let w=1,h=1,scale=1;
  function resize(caps){
    w=Math.max(1,container.clientWidth);h=Math.max(1,container.clientHeight);
    scale=Math.min(devicePixelRatio,caps==='high'?1.6:caps==='fast'?.84:1.18);
    canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
  }
  function render(cam,state){
    c.setTransform(scale,0,0,scale,0,0);
    const focal=h*.5/Math.tan(cam.fov*Math.PI/360);
    const line=Math.max(0,Math.min(h,h/2+Math.tan(cam.pitch)*focal));
    const sky=c.createLinearGradient(0,0,0,Math.max(1,line));
    sky.addColorStop(0,'#536d75');sky.addColorStop(.55,'#879792');sky.addColorStop(1,'#bfc2a6');
    c.fillStyle=sky;c.fillRect(0,0,w,h);
    for(let i=0;i<8;i++){
      const x=((i*173+Math.sin(cam.yaw)*160)%(w+450)+w+450)%(w+450)-180;
      const y=Math.max(8,line*(.16+i*.102));
      const spread=100+(i%4)*29;
      const haze=c.createRadialGradient(x,y,0,x,y,spread);
      haze.addColorStop(0,i%3===0?'#d0d0ad30':'#30495133');haze.addColorStop(1,'#536d7500');
      c.save();c.translate(0,y*.68);c.scale(1,.32);
      c.fillStyle=haze;c.fillRect(x-spread,y-spread,spread*2,spread*2);c.restore();
    }
    const terrain=c.createLinearGradient(0,Math.min(h-1,line),0,h);
    const beach=cam.z>-7||Math.cos(cam.yaw)>.3;
    terrain.addColorStop(0,beach?'#a5a188':'#859b95');terrain.addColorStop(1,cam.z<-9?'#466a69':'#78725e');
    c.fillStyle=terrain;c.fillRect(0,line,w,h-line);
    const to=(x,y,z)=>project({x,y,z},cam,w,h);
    const shape=(p,color)=>{
      c.beginPath();
      p.forEach(({x,y},i)=>{if(i===0)c.moveTo(x,y);else c.lineTo(x,y);});
      c.closePath();c.fillStyle=color;c.fill();
    };
    function tile(x,z,dx,dz,color,yOffset=0){
      const p=[[x,z],[x+dx,z],[x+dx,z+dz],[x,z+dz]].map(([a,b])=>to(a,ground(a,b)+yOffset,b));
      if(p.every(Boolean))shape(p,color);
    }
    const z0=Math.floor(cam.z/7)*7;
    for(let dz=70;dz>=-49;dz-=7){
      const z=z0+dz;
      if(z<-49||z>113)continue;
      for(let x=-52;x<52;x+=8){
        const color=z<-10?'#557b782c':z>52?fieldColors[(Math.abs(x/4+z/7))%4|0]:['#a39372','#a59677','#aa9c7c'][Math.abs(x/4+z/7)%3|0];
        tile(x,z,8,7,color);
      }
    }
    for(let i=0;i<16;i++){
      const z=-8-(i*2.5)+(state.tide-.5)*3;
      tile(-54,z,108,.21+(i%3)*.1,i%4===0?'#e1e4c09a':'#c2d5bb42',.055);
    }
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
    for(const o of scenery)submit(o);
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
    person(-9.7,51.6,'stand','#687454');
    person(17.6,102.1,'stand','#535d46');
    for(const [i,id] of state.saved.entries())person(-7.5+i*2.3,50.5,'down',id==='tom'?'#748062':'#69745a');
    if(state.phase==='boat'||state.z<-23){
      const z=state.phase==='boat'?state.z:-31;
      for(const side of [-1,1]){
        for(let i=0;i<6;i++){
          const k=z-1.8+i*1.04;
          item(side*2.04,.86,k,.22,1.64,1.05,'#48554b');
          item(side*1.98,1.68,k,.29,.10,1.06,'#899482');
          item(side*1.88,.82,k+.4,.12,1.52,.12,'#657264');
        }
      }
      for(let i=0;i<10;i++)item(0,.055,z-.2+i*.47,3.95,.11,.47,i%2?'#565d4f':'#5d6657');
      const open=Math.max(0,Math.min(1,(state.time-17)*1.34));
      const rampZ=z+4.2;
      for(let i=0;i<9;i++){
        const x=-1.83+i*.456;
        const top=1.7*(1-open)+.18,lean=open*2.13;
        const pts=[to(x,.11,rampZ),to(x+.46,.11,rampZ),to(x+.46,top,rampZ+lean),to(x,top,rampZ+lean)];
        if(pts.every(Boolean))draw.push({p:pts,d:pts.reduce((a,b)=>a+b.depth,0)/4,light:1.02,color:i%2?'#596658':'#626d5f'});
      }
      if(state.phase==='boat'){
        const o=Math.sin(state.time*1.4)*.08;
        item(.99,.81,z+2.12,.60,.67,.45,'#656c54');
        item(.92+o,1.27,z+2.23,.38,.3,.39,'#71755d');
        item(.92+o,1.43,z+2.25,.49,.19,.45,'#4f5b46');
        item(.58,.79,z+2.17,.18,.46,.32,'#687353');
        item(-1.07,.68,z+2.68,.54,.61,.41,'#6a7158');
        item(-1.11+o,1.08,z+2.68,.36,.26,.33,'#8b8668');
        item(-1.11+o,1.22,z+2.67,.48,.19,.43,'#4f5c48');
      }
    }
    if(state.carrying){
      const x=cam.x+Math.sin(cam.yaw)*.94+Math.cos(cam.yaw)*.39;
      const z=cam.z+Math.cos(cam.yaw)*.94-Math.sin(cam.yaw)*.39;
      item(x,cam.y-.51,z,.67,.79,.57,'#727358');
    }
    draw.sort((a,b)=>b.d-a.d);
    const coast=to(bunkerSite.x,ground(bunkerSite.x,bunkerSite.z),bunkerSite.z);
    const showCoast=coastImage.complete&&coastImage.naturalWidth>0&&coast?.depth>7;
    const coastWidth=coast?.scale*18;
    let coastDrawn=false;
    function paintCoast(){
      const height=coastWidth*coastImage.naturalHeight/coastImage.naturalWidth;
      c.globalAlpha=Math.max(.26,1-coast.depth*.0065);
      c.drawImage(coastImage,coast.x-coastWidth/2,coast.y-height*.81,coastWidth,height);
      c.globalAlpha=1;
      coastDrawn=true;
    }
    for(const f of draw){
      if(showCoast&&!coastDrawn&&f.d<coast.depth)paintCoast();
      shape(f.p,tint(f.color,f.light,f.d));
    }
    if(showCoast&&!coastDrawn)paintCoast();
    if(state.phase==='boat'){
      const f=c.createLinearGradient(0,h*.82,0,h);
      f.addColorStop(0,'#333e3b00');f.addColorStop(1,'#132826bc');c.fillStyle=f;c.fillRect(0,h*.82,w,h*.18);
    }
  }
  return {canvas,resize,render,dispose(){canvas.remove();}};
}
