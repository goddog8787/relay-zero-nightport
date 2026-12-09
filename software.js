import {obstacles,relays} from './world.js';

const corners=[[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]];
const sides=[
  {ids:[0,3,2,1],axis:2,sign:-1,light:.62},{ids:[4,5,6,7],axis:2,sign:1,light:.84},
  {ids:[0,4,7,3],axis:0,sign:-1,light:.71},{ids:[1,2,6,5],axis:0,sign:1,light:.94},
  {ids:[3,7,6,2],axis:1,sign:1,light:1.13},{ids:[0,1,5,4],axis:1,sign:-1,light:.51}
];
const fog=[36,70,83],palette=[[46,91,105],[105,74,61],[55,76,92]];
const steel=[93,129,145],rim=[73,113,129],lamp=[114,252,217],gold=[255,170,96];
const boxes=[];
const lightAnchors=[];
const add=(x,y,z,w,h,d,color,glow=false)=>boxes.push({x,y,z,w,h,d,color,glow});
for(const [index,[x,z,hw,hd,h]] of obstacles.entries()){
  const color=palette[index%3],w=hw*2,d=hd*2;
  add(x,h*.5,z,w,h,d,color);
  if(index%3===1){
    add(x,h+1.12,z,w*.92,2.24,d*.95,palette[(index+1)%3]);
    add(x,h+2.18,z+d*.47,w*.92,.13,.093,steel);
  }
  for(const sign of [-1,1]){
    for(let along=-hd+.31;along<hd;along+=.58) add(x+sign*(hw+.024),h*.5,z+along,.07,h-.25,.12,[color[0]+10,color[1]+10,color[2]+10]);
    add(x,h-.085,z+sign*hd,w,.17,.115,steel);
    add(x,.13,z+sign*hd,w,.17,.11,rim);
    add(x+hw*.45,h*.37,z+sign*(hd+.039),.46,.13,.035,gold);
    for(const sx of [-1,1]) add(x+sx*(hw-.04),h*.5,z+sign*(hd-.046),.22,h,.21,rim);
  }
}
for(const s of [-1,1]){
  for(let z=-38;z<=35;z+=5.2){
    add(s*23.21,1.72,z,.9,3.44,5.17,[39,69,80]);
    add(s*22.73,1.8,z,.22,3.6,.32,steel);
    add(s*22.59,2.99,z,.04,.10,.35,gold,true);
  }
  for(let i=0;i<10;i++){
    const z=32-i*8.1,x=s*(29+(i*13%15)),h=4+i*3%8;
    add(x,h*.5,z,5+i*3%7,h,4+i*2%6,[42,76,88]);
  }
  for(const z of [25,-8,-35]){
    add(s*21,4.7,z,.56,9.4,.66,rim);
    add(s*20.75,8.81,z+1.3,.52,.32,3.7,steel);
    add(s*20.75,8.58,z+2.7,.65,.13,1.03,lamp,true);
    lightAnchors.push([s*20.75,8.57,z+2.7,z===-8]);
  }
}
for(const z of [25,-8,-35]){
  add(0,9.32,z,42.4,.68,.71,rim);
  add(0,8.96,z,42.4,.1,.71,steel);
}
for(const [x,z] of [[-29,-34],[29,-16],[-31,8]]){
  add(x,7,z,1.38,14,1.38,rim);
  add(x+6,14,z,22,.43,.55,steel);
  add(x+15,9.4,z,.064,8.8,.064,rim);
  add(x+16,14.36,z,.21,.26,.24,[250,100,78],true);
}
add(0,2.4,-42,48,4.8,.6,[38,67,81]);add(0,2.4,35.8,48,4.8,.6,[39,70,83]);
for(const x of [-4,4]){
  add(x,2.2,-39.6,.82,4.4,1.9,steel);
  add(x-.23,2.3,-38.62,.12,3.18,.032,lamp,true);
}
add(0,4.59,-39.6,9.1,.72,1.9,rim);add(0,4.65,-38.62,3.82,.16,.028,lamp,true);
for(const r of relays){
  add(r.x,.18,r.z,1.15,.36,1.15,steel);
  add(r.x,.77,r.z,.66,1.08,.66,rim);
  add(r.x,1.27,r.z,.91,.34,.91,palette[0]);
}

export function createCanvasRenderer(){
  const domElement=document.createElement('canvas');
  const ctx=domElement.getContext('2d',{alpha:false});
  if(!ctx)throw new Error('無法啟用圖形渲染。請用 Chrome、Edge 或 Safari 開啟。');
  let w=1,h=1,ratio=1,focal=1,view,cam;
  const faces=[];
  const transform=(x,y,z)=>{
    const m=view;
    return [m[0]*x+m[4]*y+m[8]*z+m[12],m[1]*x+m[5]*y+m[9]*z+m[13],-(m[2]*x+m[6]*y+m[10]*z+m[14])];
  };
  function clip(points){
    const near=.115;
    if(points.every(p=>p[2]<near))return [];
    if(points.every(p=>p[2]>=near))return points;
    const output=[];
    let prev=points.at(-1);
    for(const next of points){
      if((prev[2]>=near)!==(next[2]>=near)){
        const k=(near-prev[2])/(next[2]-prev[2]);output.push([prev[0]+(next[0]-prev[0])*k,prev[1]+(next[1]-prev[1])*k,near]);
      }
      if(next[2]>=near)output.push(next);
      prev=next;
    }
    return output;
  }
  function polygon(points,color){
    if(points.length<3)return;
    ctx.beginPath();
    for(let i=0;i<points.length;i++){
      const [x,y,z]=points[i],sx=w*.5+x/z*focal,sy=h*.5-y/z*focal;
      if(i===0)ctx.moveTo(sx,sy);else ctx.lineTo(sx,sy);
    }
    ctx.closePath();ctx.fillStyle=color;ctx.fill();
  }
  function line(points,color,width=1){
    if(points.length<2)return;
    ctx.beginPath();
    for(let i=0;i<points.length;i++){
      const [x,y,z]=points[i];
      if(i===0)ctx.moveTo(w*.5+x/z*focal,h*.5-y/z*focal);else ctx.lineTo(w*.5+x/z*focal,h*.5-y/z*focal);
    }
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
  }
  function shade(col,amount,light){
    const a=(1-amount)*light;
    return 'rgb('+Math.round(col[0]*a+fog[0]*amount)+','+Math.round(col[1]*a+fog[1]*amount)+','+Math.round(col[2]*a+fog[2]*amount)+')';
  }
  function box(b){
    const center=transform(b.x,b.y,b.z),rad=Math.hypot(b.w,b.h,b.d)*.5;
    if(center[2]<-rad||center[2]>74+rad||Math.abs(center[0])>(center[2]+rad)*w/(2*focal)+rad||Math.abs(center[1])>(center[2]+rad)*h/(2*focal)+rad)return;
    const offsets=[cam.position.x-b.x,cam.position.y-b.y,cam.position.z-b.z];
    const dims=[b.w*.5,b.h*.5,b.d*.5];
    const verts=corners.map(([x,y,z])=>transform(b.x+x*dims[0],b.y+y*dims[1],b.z+z*dims[2]));
    for(const side of sides){
      if(offsets[side.axis]*side.sign<dims[side.axis])continue;
      const pts=clip(side.ids.map(i=>verts[i]));
      if(pts.length<3)continue;
      const depth=pts.reduce((sum,p)=>sum+p[2],0)/pts.length;
      faces.push({pts,depth,color:b.color,light:b.glow?1.05:side.light,glow:b.glow});
    }
  }
  function item(x,y,z,w,h,d,color,glow=false){box({x,y,z,w,h,d,color,glow});}
  function strip(x,z,sx,sz,color){
    polygon(clip([[x,z],[x+sx,z],[x+sx,z+sz],[x,z+sz]].map(([x,z])=>transform(x,.012,z))),color);
  }
  function spill(x,y,z,r,color){
    const p=transform(x,y,z);
    if(p[2]<.5||p[2]>57)return;
    const sx=w*.5+p[0]/p[2]*focal,sy=h*.5-p[1]/p[2]*focal;
    const size=Math.min(140,r/p[2]*focal);
    if(sx< -size||sx>w+size||sy< -size||sy>h+size)return;
    const cloud=ctx.createRadialGradient(sx,sy,0,sx,sy,size);
    cloud.addColorStop(0,color);cloud.addColorStop(.29,color.slice(0,7)+'52');cloud.addColorStop(1,color.slice(0,7)+'00');
    ctx.fillStyle=cloud;ctx.fillRect(sx-size,sy-size,size*2,size*2);
  }
  function background(pitch){
    const horizon=TClamp(h*.5+Math.tan(pitch)*focal,0,h);
    const sky=ctx.createLinearGradient(0,0,0,Math.max(1,horizon));
    sky.addColorStop(0,'#0b1525');sky.addColorStop(.63,'#173342');sky.addColorStop(1,'#386c79');
    ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
    const floor=ctx.createLinearGradient(0,Math.min(h-1,horizon),0,h);
    floor.addColorStop(0,'#476677');floor.addColorStop(.32,'#263b45');floor.addColorStop(1,'#0a1721');
    ctx.fillStyle=floor;ctx.fillRect(0,horizon,w,h-horizon);
    const start=Math.max(-39,Math.floor(cam.position.z/3)*3-51);
    for(let z=start;z<Math.min(36,cam.position.z+52);z+=3){
      if((Math.round(z/3)&1)===0)strip(-23,z,46,.027,'#5a89982d');
      for(const x of [-21.3,21.3])strip(x,z,.115,1.65,'#cda16988');
      strip(-.05,z,.1,1.48,'#95bdca3d');
    }
    for(let i=0;i<26;i++){
      const x=(i*7.17)%42-21,z=(i*13.3)%76-41;
      strip(x,z,.73+i%3*.73,1.2+i%4,'#7dc4cc24');
    }
    for(const [x,,z,warm] of lightAnchors){
      const color=warm?'#ffb7732b':'#83e4f72b';
      for(let i=0;i<4;i++)strip(x-.62-i*.12,z-i*1.12,1.2+i*.22,1.31,color);
    }
  }
  function drawRing(x,z,r,color){
    for(let i=0;i<32;i++){
      const a=i/32*Math.PI*2,b=(i+1)/32*Math.PI*2;
      const p=clip([[x+Math.cos(a)*r,z+Math.sin(a)*r],[x+Math.cos(b)*r,z+Math.sin(b)*r]].map(([x,z])=>transform(x,.035,z)));
      if(p.length>=2)line(p,color,1.45);
    }
  }
  function gun(data){
    const sidearm=data.selected===1;
    const scale=Math.min(w,h)/690;
    const offsetX=data.ads?w*.5:w*.5+Math.min(w*.19,h*.265);
    const offsetY=h*.5+Math.max(58,scale*98)+data.recoil*11;
    const reload=data.weapon[data.selected].reload;
    ctx.save();ctx.translate(offsetX,offsetY+Math.min(1,reload)*32);ctx.scale(scale,scale);
    ctx.rotate(-Math.min(.3,reload*.3));
    if(data.muzzle>0){
      const flare=ctx.createRadialGradient(-25,-22,1,-25,-22,86);
      flare.addColorStop(0,'#fff4bf');flare.addColorStop(.18,'#ef9e5aab');flare.addColorStop(1,'#fc822400');
      ctx.fillStyle=flare;ctx.fillRect(-110,-109,172,172);
    }
    const path=(vertices,fill)=>{
      ctx.beginPath();vertices.forEach(([x,y],i)=>{if(!i)ctx.moveTo(x,y);else ctx.lineTo(x,y);});
      ctx.closePath();ctx.fillStyle=fill;ctx.fill();ctx.strokeStyle='#081018';ctx.lineWidth=1.8;ctx.stroke();
    };
    if(!sidearm){
      path([[-29,-13],[-9,-26],[26,51],[16,63],[0,61]],'#738792');
      path([[-25,-13],[-10,-17],[17,44],[7,53],[-6,48]],'#2a4350');
    }
    const armShade=ctx.createLinearGradient(-8,0,90,103);
    armShade.addColorStop(0,'#59717a');armShade.addColorStop(.57,'#2a3d44');armShade.addColorStop(1,'#121e25');
    path([[16,83],[58,90],[105,160],[157,390],[71,420],[17,221],[-11,140]],armShade);
    path([[20,135],[39,126],[70,171],[51,183]],'#2d4149');
    path([[9,87],[39,80],[80,144],[31,192],[-6,138]],'#45575d');
    path([[0,30],[25,26],[64,84],[55,124],[17,134],[-9,89]],'#273c49');
    path([[-8,3],[8,-2],[55,59],[42,85],[11,78],[-14,29]],'#4a6674');
    const rail=ctx.createLinearGradient(-9,-2,50,71);rail.addColorStop(0,'#85aeb6');
    rail.addColorStop(.46,'#425c65');rail.addColorStop(.72,'#839ca1');rail.addColorStop(1,'#31454e');
    path([[-8,4],[9,-3],[56,60],[37,63],[11,53]],rail);
    if(!sidearm){
      for(let i=0;i<5;i++){
        const x=-15+i*4,y=5+i*7;
        path([[x,y],[x+15,y-3],[x+17,y+.3],[x+2,y+4]],'#273b45');
      }
      path([[35,64],[44,63],[58,83],[50,84],[48,81]],'#8c6c50');
    }
    path([[8,35],[12,32],[35,58],[28,59]],sidearm?'#ffb77b':'#63fde0');
    path([[7,6],[19,4],[23,14],[12,17]],'#12242d');
    path([[12,5],[17,4],[21,11],[16,12]],'#6cebd8');
    ctx.restore();
  }
  function render(scene,camera,data){
    cam=camera;view=camera.matrixWorldInverse.elements;focal=.5*h/Math.tan(camera.fov*Math.PI/360);
    ctx.setTransform(ratio,0,0,ratio,0,0);
    background(data.pitch);
    for(let i=0;i<2;i++){
      const r=relays[i],active=data.round.planted&&data.round.chosen===r,c=active?[255,123,78]:lamp;
      drawRing(r.x,r.z,2.98,active?'#64ffe285':'#57ac9b37');
      item(r.x,1.82+Math.sin(data.elapsed*3+i)*.11,r.z,.34,.58,.34,c,true);
    }
    if(data.charge.group.visible){
      const {x,z}=data.charge.group.position;
      item(x,.17,z,.55,.32,.38,[97,114,126]);
      item(x,.34,z,.36,.08,.23,gold,true);
      drawRing(x,z,.72+Math.sin(data.elapsed*7)*.17,'#ff905bcc');
    }
    if(data.decoy.group.visible){
      const {x,z}=data.decoy.group.position;
      item(x,1.69,z,.24,.27,.24,[103,217,255],true);
      item(x,1.3,z,.51,.49,.27,[43,165,209],true);
      for(const s of [-1,1]){
        item(x+s*.15,.66,z,.17,.81,.21,[54,179,221],true);
        item(x+s*.33,1.23,z,.13,.41,.17,[54,177,218],true);
      }
    }
    for(const b of boxes)box(b);
    for(const e of data.drones){
      if(!e.active)continue;
      const {x,y,z}=e.group.position,s=e.type===2?1.32:1;
      item(x,y-.037,z,s*1.29,s*.45,s*1.08,[84,112,122]);
      item(x,y+s*.23,z,s*.78,s*.22,s*.78,[110,122,121]);
      const sx=Math.sin(e.group.rotation.y),sz=Math.cos(e.group.rotation.y);
      item(x+sx*s*.55,y+s*.12,z+sz*s*.55,s*(sx*.22+.45),s*.09,s*(sz*.22+.45),e.type===1?gold:[255,104,75],true);
      for(const a of [-1,1])for(const b of [-1,1]){
        item(x+a*s*.55,y-s*.38,z+b*s*.36,s*.18,s*.52,s*.19,[84,119,128]);
      }
    }
    for(const p of data.bolts)if(p.life>0)item(p.mesh.position.x,p.mesh.position.y,p.mesh.position.z,.14,.12,.22,gold,true);
    for(const p of data.sparks)if(p.life>0)item(p.mesh.position.x,p.mesh.position.y,p.mesh.position.z,.07,.07,.07,gold,true);
    faces.sort((a,b)=>b.depth-a.depth);
    for(const f of faces)polygon(f.pts,shade(f.color,Math.min(.93,(1-Math.exp(-f.depth*.023))*(f.glow?.53:.94)),f.light));
    faces.length=0;
    if(data.quality!=='fast'){
      ctx.save();ctx.globalCompositeOperation='screen';
      for(const [x,y,z,warm] of lightAnchors)spill(x,y,z,1.25,warm?'#ed813d95':'#4dbbd99a');
      if(data.charge.group.visible){
        const {x,y,z}=data.charge.group.position;
        spill(x,y+.34,z,.87,'#ff642cce');
      }
      ctx.restore();

      ctx.lineWidth=.7;ctx.strokeStyle='#b0ddea25';ctx.beginPath();
      const count=data.quality==='high'?126:65;
      for(let i=0;i<count;i++){
        const x=(i*367.7+data.elapsed*179)%w,y=(i*149.3+data.elapsed*(340+i%11*13))%h;
        ctx.moveTo(x,y);ctx.lineTo(x-4,y-14-i%17);
      }
      ctx.stroke();
    }
    gun(data);
  }
  return {
    domElement,isSoftware:true,setPixelRatio(value){ratio=Math.min(1.45,value);},
    setSize(width,height){w=width;h=height;domElement.width=Math.max(1,Math.round(w*ratio));domElement.height=Math.max(1,Math.round(h*ratio));},
    render,dispose(){}
  };
}
function TClamp(n,min,max){return Math.max(min,Math.min(max,n));}
