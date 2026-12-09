import * as T from './vendor/three.module.min.js';

export const relays = [
  {name:'A', x:-14, z:15},
  {name:'B', x:14, z:-5},
  {name:'C', x:-14, z:-25}
];
export const exit = {name:'撤離',x:0,z:-37};
export const spawn = {x:0,z:31};
export const bounds = {x:22.6,zMin:-40.5,zMax:34.5};
export const obstacles = [
  [-8,23,2.5,6,2.7],[9,23,3,6,3.2],[18,24,2.5,5.4,3.7],
  [0,12,3.8,3.3,2.4],[9,10,2.2,5.7,3.2],[-19,6,2.3,4.3,2.7],
  [-6,1,3.4,5,3.4],[19,2,2.1,3.6,2.6],[-15,-5,3.2,4.3,3.1],
  [0,-10,3.3,3.1,2.6],[8,-16,2.8,4.2,2.9],[18,-17,2.6,4.5,3.8],
  [-6,-18,2.2,3.8,3.2],[-19,-15,2.25,3.7,2.7],[1,-25,2.6,4.1,2.4],
  [13,-29,4.4,2.6,3.2],[-9,-33,2.4,3.2,2.7]
];

const bgeo = new T.BoxGeometry();
const profile=new T.Shape();
for(const [i,[x,y]] of [[0,[-.384,-.418]],[1,[.384,-.418]],[2,[.418,-.384]],[3,[.418,.384]],[4,[.384,.418]],[5,[-.384,.418]],[6,[-.418,.384]],[7,[-.418,-.384]]]){
  if(i===0)profile.moveTo(x,y);else profile.lineTo(x,y);
}
profile.closePath();
const armored=new T.ExtrudeGeometry(profile,{depth:.836,steps:1,bevelEnabled:true,bevelThickness:.082,bevelSize:.082,bevelSegments:2});
armored.translate(0,0,-.418);
armored.computeBoundingBox();

const octa = new T.OctahedronGeometry(1,0);
const cyl = new T.CylinderGeometry(1,1,1,9);
const edge = new T.CylinderGeometry(0.74,1,1,8);
const metal=(c,r=.5,m=.35)=>new T.MeshStandardMaterial({color:c,roughness:r,metalness:m});
const glow=c=>new T.MeshBasicMaterial({color:c});
const colors={
  navy:metal(0x263545), steel:metal(0x536777), dark:metal(0x182632), cap:metal(0x455866),
  teal:metal(0x234654), oxide:metal(0x634639), moss:metal(0x344753), beam:metal(0x334755),
  cyan:glow(0x55f2ce), dimCyan:glow(0x238875), red:glow(0xfd644e), gold:glow(0xffbb76),
  white:glow(0xb4f4ff), yellow:metal(0xb48950,.78,.09), paint:metal(0x5a757b,.86,.05),
  bot:metal(0x475963,.39,.48), botTrim:metal(0x8c6a52), gun:metal(0x273440,.33,.45),
  grip:metal(0x182126,.74,.04), glove:metal(0x49595c,.89,.03)
};
const dummy=new T.Object3D();
const map=new Map();
let seed=7805;
function rand(){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  return seed/4294967296;
}
function place(parent,geo,mat,x,y,z,w,h,d,rx=0,ry=0,rz=0){
  const m=new T.Mesh(geo,mat);
  m.castShadow=Boolean(mat.isMeshStandardMaterial);m.receiveShadow=m.castShadow;
  m.position.set(x,y,z);m.scale.set(w,h,d);m.rotation.set(rx,ry,rz);
  parent.add(m);
  return m;
}
function staticBox(mat,x,y,z,w,h,d,rx=0,ry=0,rz=0){
  if(!map.has(mat))map.set(mat,[]);
  const entries=map.get(mat);
  dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(rx,ry,rz);
  dummy.updateMatrix();
  entries.push(dummy.matrix.clone());
}
function noiseTexture(dark,light,wrap=1,roughness=false){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
  const c=canvas.getContext('2d');
  c.fillStyle=dark;c.fillRect(0,0,256,256);
  for(let i=0;i<4900;i++){
    c.globalAlpha=.025+rand()*.22;c.fillStyle=rand()>.5?light:'#020609';
    const s=1+rand()*7;c.fillRect(rand()*256,rand()*256,s,s*.57);
  }
  c.globalAlpha=.38;
  for(let i=0;i<22;i++){
    const x=rand()*256,y=rand()*256;c.strokeStyle=i%2===0?light:'#111923';c.lineWidth=.5+rand();
    c.beginPath();c.moveTo(x,y);c.lineTo(x+rand()*24,y+rand()*2);c.stroke();
  }
  const texture=new T.CanvasTexture(canvas);
  if(!roughness)texture.colorSpace=T.SRGBColorSpace;
  texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.repeat.set(wrap,wrap);texture.anisotropy=4;
  return texture;
}
function sign(scene,label,x,y,z,rot=0,scale=1){
  const canvas=document.createElement('canvas');canvas.width=256;canvas.height=128;
  const c=canvas.getContext('2d');
  c.fillStyle='#112331';c.fillRect(0,0,256,128);c.lineWidth=5;c.strokeStyle='#406371';c.strokeRect(6,6,244,116);
  c.fillStyle='#5aeccf';c.fillRect(18,20,4,88);c.font='bold 42px monospace';c.textAlign='center';c.fillText(label,137,81);
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;
  const mesh=new T.Mesh(new T.PlaneGeometry(3.5*scale,1.75*scale),new T.MeshBasicMaterial({map:tex}));
  mesh.position.set(x,y,z);mesh.rotation.y=rot;scene.add(mesh);
}
function makeSky(scene){
  const mat=new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,fog:false,
    vertexShader:`varying vec3 direction; void main(){direction=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader:`varying vec3 direction;
    float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float n(vec2 p){vec2 i=floor(p), f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
    void main(){vec3 d=normalize(direction);float t=max(d.y,0.);
      float clouds=n(d.xz*7.+d.y*4.)*.62+n(d.xz*17.+d.y*11.)*.26+n(d.xz*33.)*.12;
      float halo=pow(max(dot(d,normalize(vec3(-.44,.31,-.84))),0.),7.);
      vec3 color=mix(vec3(.08,.18,.23),vec3(.018,.037,.08),smoothstep(0.,.72,t));
      color+=vec3(.046,.13,.17)*(clouds-.31)+vec3(.015,.09,.105)*halo;
      gl_FragColor=vec4(color,1.);
      #include <colorspace_fragment>
    }`
  });
  scene.add(new T.Mesh(new T.SphereGeometry(115,26,14),mat));
}
function makeFloor(scene){
  const concrete=new T.MeshStandardMaterial({
    color:0x839398,map:noiseTexture('#373e43','#9ca4a8',15),roughness:.86,
    roughnessMap:noiseTexture('#909090','#ededed',17,true),metalness:.24,envMapIntensity:.76
  });
  if(typeof Image!=='undefined'){
    const loader=new T.TextureLoader();
    for(const [key,file] of [['map','concrete'],['normalMap','concrete-normal'],['roughnessMap','concrete-rough']]){
      loader.load('./materials/'+file+'.webp',texture=>{
        texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.repeat.set(17,20);texture.anisotropy=8;
        if(key==='map')texture.colorSpace=T.SRGBColorSpace;
        concrete[key]?.dispose();concrete[key]=texture;concrete.normalScale.set(.57,.57);concrete.needsUpdate=true;
      },undefined,()=>{});
    }
  }
  const floor=new T.Mesh(new T.PlaneGeometry(100,120),concrete);
  floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
  const decal=document.createElement('canvas');decal.width=decal.height=128;
  const c=decal.getContext('2d');const fade=c.createRadialGradient(64,64,4,64,64,62);
  fade.addColorStop(0,'#5aa9bcb0');fade.addColorStop(.42,'#387b8c55');fade.addColorStop(1,'#22414b00');
  c.fillStyle=fade;c.fillRect(0,0,128,128);
  const tex=new T.CanvasTexture(decal);tex.colorSpace=T.SRGBColorSpace;
  const puddle=new T.MeshBasicMaterial({map:tex,transparent:true,opacity:.55,depthWrite:false,blending:T.AdditiveBlending});
  for(let i=0;i<25;i++){
    const p=new T.Mesh(new T.PlaneGeometry(1.6+rand()*5,3+rand()*9),puddle);
    p.rotation.x=-Math.PI/2;p.rotation.z=rand()*.8;p.position.set(rand()*43-21,.011,rand()*73-40);scene.add(p);
  }
  for(let z=-39;z<34;z+=3.2){
    for(const x of [-21.2,21.2])staticBox(colors.yellow,x,.016,z,.13,.018,1.76);
    staticBox(colors.paint,0,.012,z,.1,.016,1.32);
  }
  for(let z=-33;z<35;z+=8.5)staticBox(colors.dark,0,.009,z,46,.012,.033);
  for(const side of [-1,1]){
    for(let z=-37;z<35;z+=7.3){
      const x=side*21.73;
      staticBox(colors.dark,x,.011,z,.51,.022,1.46);
      for(let i=-4;i<=4;i++)staticBox(colors.steel,x,.027,z+i*.133,.42,.012,.035);
    }
  }

}
function makeContainer([x,z,hw,hd,h],i,lift=0){
  const box=(mat,px,y,pz,w,h,d)=>staticBox(mat,px,y+lift,pz,w,h,d);
  const mat=[colors.teal,colors.oxide,colors.moss][i%3];
  const w=hw*2,d=hd*2;
  box(mat,x,h/2,z,w,h,d);
  for(const y of [.16,h-.14]){
    for(const s of [-1,1]){
      box(colors.steel,x+s*hw,y,z,.1,.15,d);
      box(colors.steel,x,y,z+s*hd,w,.15,.1);
    }
  }
  for(let dz=-hd+.2;dz<hd;dz+=.48){
    for(const s of [-1,1])box(mat,x+s*(hw+.035),h*.5,z+dz,.14,h-.41,.115);
  }
  for(const sx of [-1,1])for(const sz of [-1,1]){
    box(colors.cap,x+sx*(hw-.07),h/2,z+sz*(hd-.07),.24,h,.24);
    box(colors.navy,x+sx*(hw*.38),h/2,z+sz*(hd+.04),.065,h*.8,.1);
  }
  for(const s of [-1,1])box(colors.yellow,x+w*.22,.73,z+s*(hd+.062),.55,.12,.02);
}
function makePort(scene){
  for(const s of [-1,1]){
    staticBox(colors.dark,s*23.7,1.72,-3,1.2,3.44,77);
    staticBox(colors.steel,s*23.18,3.57,-3,.3,.17,77);
    for(let z=-37;z<36;z+=5.2){
      staticBox(colors.navy,s*23.01,1.77,z,.52,3.54,.35);
      staticBox(z%2>0?colors.gold:colors.dimCyan,s*22.73,2.94,z,.052,.12,.37);
    }
    for(let i=0;i<10;i++){
      const z=35-i*10, x=s*(28+rand()*17), h=3+rand()*9;
      staticBox(colors.beam,x,h/2,z,4+rand()*8,h,4+rand()*8);
      staticBox(colors.dimCyan,x-s*1.2,h+.06,z,.23,.16,.31);
    }
  }
  staticBox(colors.dark,0,2.1,35.3,48,4.2,.9);
  staticBox(colors.dark,0,2.25,-41.9,48,4.5,1.7);
  for(const z of [25,-8,-35]){
    for(const x of [-21,21]){
      staticBox(colors.beam,x,4.9,z,.65,9.8,.68);
      staticBox(colors.steel,x,8.7,z+1.45,.34,.35,3.5);
      staticBox(colors.white,x,8.46,z+2.4,.58,.115,1);
      const halo=haloSprite(z===-8?0xffab79:0x70efff,.46,4.7);
      halo.position.set(x,8.42,z+2.41);scene.add(halo);

      staticBox(colors.gold,x,9.89,z,.17,.17,.17);
    }
    staticBox(colors.beam,0,9.25,z,43,.68,.62);
    for(let x=-18;x<=18;x+=6)staticBox(colors.beam,x,9.2,z,.13,2.65,.14,0,0,x%12===0?.65:-.65);
    const lamp=new T.PointLight(z===-8?0xffab79:0x63ebfa,123,21,2);
    lamp.position.set(z===-8?11:-3,6.2,z);scene.add(lamp);
  }
  for(const [x,z] of [[-30,-31],[29,-18],[-32,12]]){
    staticBox(colors.beam,x,7,z,1.35,14,1.35);
    staticBox(colors.beam,x+5,14,z,22,.46,.55);
    staticBox(colors.steel,x+.7,13.9,z,6,.22,.29,0,0,.5);
    staticBox(colors.dark,x+13,9.6,z,.06,8.5,.06);
    staticBox(colors.red,x+15,14.39,z,.23,.23,.23);
  }
  const gateZ=-39.65;
  for(const x of [-4.15,4.15]){
    staticBox(colors.steel,x,2.18,gateZ,.82,4.4,1.95);
    staticBox(colors.cyan,x-.27,2.28,gateZ+1,.1,3.15,.04);
  }
  staticBox(colors.navy,0,4.55,gateZ,9.2,.72,2.01);
  sign(scene,'EXTRACT',0,4.53,gateZ+1.02,0,.85);
  for(const [i,[x,z,w,d,h]] of obstacles.entries()){
    if(i%3!==1)continue;
    makeContainer([x,z,w*.92,d*.95,2.25],i+1,h);
  }
  obstacles.forEach((o,i)=>{
    if(i%4===0)sign(scene,'P-'+String(i+4).padStart(2,'0'),o[0],o[4]*.63,o[1]+o[3]+.093,0,.4);
  });
  sign(scene,'NIGHTPORT',0,2.9,-9.0+2.18,0,.72);
}
function makeRelay(scene,{x,z,name}){
  const group=new T.Group();group.position.set(x,0,z);scene.add(group);
  const ring=new T.Mesh(new T.RingGeometry(2.92,3,48),new T.MeshBasicMaterial({color:0x53f3cf,transparent:true,opacity:.28,side:T.DoubleSide}));
  ring.rotation.x=-Math.PI/2;ring.position.y=.024;group.add(ring);
  const shell=new T.Group();group.add(shell);
  place(shell,edge,colors.cap,0,.14,0,.7,.28,.7);
  place(shell,cyl,colors.steel,0,.66,0,.36,.96,.36);
  place(shell,edge,colors.dark,0,1.21,0,.61,.38,.61);
  const core=place(group,octa,colors.cyan,0,1.78,0,.27,.54,.27);
  const outer=place(group,new T.TorusGeometry(.48,.024,5,24),colors.dimCyan,0,1.78,0,1,1,1,Math.PI/2);
  sign(scene,name,x,1.19,z+.51,0,.27);
  return {ring,core,outer,anchor:group,shell};
}
function makeRain(scene){
  const max=650;
  const values=new Float32Array(max*6);
  const drops=Array.from({length:max},()=>({x:rand()*30-15,y:rand()*13,z:rand()*32-16,l:.22+rand()*.63}));
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(values,3).setUsage(T.DynamicDrawUsage));
  const stripes=new T.LineSegments(g,new T.LineBasicMaterial({color:0xbbecff,transparent:true,opacity:.17,depthWrite:false}));
  stripes.frustumCulled=false;scene.add(stripes);
  function tick(p,dt,count){
    g.setDrawRange(0,count*2);
    stripes.visible=count>0;
    if(!count)return;
    stripes.position.set(p.x,0,p.z);
    for(let i=0;i<count;i++){
      const d=drops[i];d.y-=dt*12;if(d.y<.1)d.y=12+rand();
      const o=i*6;
      values[o]=d.x;values[o+1]=d.y;values[o+2]=d.z;
      values[o+3]=d.x-.1;values[o+4]=d.y+d.l;values[o+5]=d.z+.03;
    }
    g.attributes.position.needsUpdate=true;
  }
  return {tick};
}
function makeWeather(scene){
  const group=new T.Group();group.visible=false;scene.add(group);
  const shaft=new T.ConeGeometry(3.0,8.2,24,1,true);
  const materials=[0x81dff9,0xffb174].map(color=>new T.ShaderMaterial({
    uniforms:{tint:{value:new T.Color(color)}},
    vertexShader:`varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vView;
      void main(){
        vUv=uv;
        vNormal=normalize(normalMatrix*normal);
        vec4 view=modelViewMatrix*vec4(position,1.);
        vView=-view.xyz;
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:`uniform vec3 tint;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vView;
      void main(){
        float facing=abs(dot(normalize(vNormal),normalize(vView)));
        float heightFade=smoothstep(.02,.34,vUv.y)*(1.-smoothstep(.81,1.,vUv.y));
        float depthFade=1.-smoothstep(12.,47.,length(vView));
        float alpha=heightFade*depthFade*pow(facing,1.65)*.15;
        gl_FragColor=vec4(tint,alpha);
        #include <colorspace_fragment>
      }`,
    blending:T.AdditiveBlending,transparent:true,depthWrite:false,side:T.FrontSide
  }));
  for(const z of [25,-8,-35]){
    for(const x of [-21,21]){
      const beam=new T.Mesh(shaft,materials[z===-8?1:0]);
      beam.position.set(x,4.26,z+2.4);group.add(beam);
    }
  }
  return group;
}
function flush(parent){
  for(const [material,transforms] of map){
    const batch=new T.InstancedMesh(bgeo,material,transforms.length);
    batch.castShadow=Boolean(material.isMeshStandardMaterial);batch.receiveShadow=batch.castShadow;
    transforms.forEach((mat,i)=>batch.setMatrixAt(i,mat));batch.instanceMatrix.needsUpdate=true;
    parent.add(batch);
  }
  map.clear();
}
export function createWorld(){
  const scene=new T.Scene();
  scene.background=new T.Color(0x162932);scene.fog=new T.FogExp2(0x2d505f,.025);
  makeSky(scene);makeFloor(scene);makePort(scene);
  const devices=relays.map(r=>makeRelay(scene,r));
  const rain=makeRain(scene),weather=makeWeather(scene);
  flush(scene);
  const containerFallback=new T.Group();scene.add(containerFallback);
  const containers=obstacles.map(([x,z,hw,hd,h],i)=>{
    const anchor=new T.Group();anchor.position.set(x,h*.5,z);scene.add(anchor);
    makeContainer([x,z,hw,hd,h],i);
    return {anchor,dimensions:[hw*2,h,hd*2]};
  });
  flush(containerFallback);
  scene.add(new T.HemisphereLight(0xbdefff,0x435059,1.32));
  const key=new T.DirectionalLight(0x9fd8ff,2.25);key.position.set(-12,24,-30);scene.add(key);
  const bound=31;
  Object.assign(key.shadow.camera,{left:-bound,right:bound,top:43,bottom:-43,near:1,far:93});
  key.shadow.bias=-.00028;key.shadow.normalBias=.05;key.shadow.radius=2;
  return {scene,devices,rain,weather,containers,containerFallback,key};
}
export function createDrone(scene,type){
  const group=new T.Group();group.visible=false;scene.add(group);
  const trim=type===2?colors.oxide:colors.botTrim;
  const light=type===1?colors.gold:colors.red;
  place(group,armored,colors.bot,0,.06,0,1.29,.45,1.19,0,Math.PI/20);
  place(group,armored,colors.navy,0,.28,-.04,1.04,.23,.96);
  place(group,cyl,colors.cap,0,.44,-.31,.33,.11,.33);
  for(const s of [-1,1]){
    place(group,armored,trim,s*.38,.33,.14,.15,.1,.58,0,0,s*.16);
    place(group,armored,colors.bot,s*.62,.2,-.2,.31,.26,.62,0,0,s*.12);
    for(let i=0;i<4;i++)place(group,bgeo,colors.dark,s*.68,.25,-.38+i*.08,.18,.033,.03,0,0,s*.12);
  }

  place(group,bgeo,colors.dark,0,.31,0,.88,.24,.77,0,.12);
  place(group,bgeo,trim,0,.47,.03,.75,.13,.59,0,.12);
  place(group,bgeo,colors.dark,0,.14,.55,.64,.28,.37);
  place(group,bgeo,light,0,.185,.744,.42,.056,.025);
  place(group,bgeo,colors.white,0,.185,.764,.11,.032,.025);
  const glare=haloSprite(type===1?0xffa759:0xfa5341,.63,.76);glare.position.set(0,.18,.72);group.add(glare);

  const limbs=[];
  for(const s of [-1,1]){
    place(group,bgeo,colors.cap,s*.61,.036,-.03,.39,.34,.75,0,0,-s*.22);
    place(group,bgeo,trim,s*.62,-.18,.02,.49,.10,.8);
    place(group,bgeo,light,s*.66,.03,.356,.18,.05,.022);
    const limb=new T.Group();limb.position.set(s*.47,-.08,0);group.add(limb);
    for(const dz of [-.34,.29]){
      place(limb,bgeo,colors.steel,s*.17,-.23,dz,.14,.58,.14,0,0,s*.42);
      place(limb,bgeo,colors.dark,s*.26,-.48,dz+.05,.25,.091,.26);
    }
    limbs.push(limb);
  }
  if(type===2){
    group.scale.setScalar(1.31);
    place(group,bgeo,colors.red,0,.56,.23,.23,.04,.17);
  }
  const shadow=new T.Mesh(new T.CircleGeometry(type===2?1.15:.86,18),new T.MeshBasicMaterial({color:0x081018,transparent:true,opacity:.36,depthWrite:false}));
  shadow.rotation.x=-Math.PI/2;shadow.visible=false;scene.add(shadow);
  return {group,shadow,limbs,type};
}
export function createWeapon(camera){
  const group=new T.Group();camera.add(group);
  const flash=new T.Group();group.add(flash);flash.position.set(0,.055,-.81);flash.visible=false;
  place(flash,octa,colors.gold,0,0,0,.12,.086,.22);
  place(flash,octa,colors.white,0,0,-.07,.035,.04,.19);
  const flashHalo=haloSprite(0xffa453,.85,.62);flash.add(flashHalo);
  const flashLight=new T.PointLight(0xffa85f,0,4,2);flashLight.position.set(0,.04,-.75);group.add(flashLight);
  const rifle=new T.Group(),sidearm=new T.Group();group.add(rifle,sidearm);
  place(rifle,armored,colors.gun,0,0,-.24,.213,.171,.62);
  place(rifle,armored,colors.steel,0,-.007,-.37,.202,.145,.335);
  place(rifle,armored,colors.dark,0,.041,.09,.169,.16,.21,-.1);
  for(let i=0;i<9;i++)place(rifle,bgeo,colors.cap,0,.108,-.52+i*.048,.116,.02,.02);
  for(const side of [-1,1]){
    place(rifle,armored,colors.dark,side*.107,-.019,-.09,.023,.093,.17);
    place(rifle,bgeo,colors.gold,side*.119,.005,-.082,.006,.023,.081);
  }

  place(rifle,bgeo,colors.steel,0,.076,-.31,.192,.055,.47);
  place(rifle,bgeo,colors.dark,0,0,-.55,.146,.126,.28);
  place(rifle,cyl,colors.cap,0,.021,-.69,.053,.28,.053,Math.PI/2);
  place(rifle,cyl,colors.dark,0,.021,-.77,.072,.11,.072,Math.PI/2);
  place(rifle,bgeo,colors.grip,0,-.148,-.06,.112,.24,.13,-.29);
  place(rifle,bgeo,colors.gun,0,-.164,-.34,.126,.24,.162,.17);
  place(rifle,bgeo,colors.dark,0,.125,-.21,.146,.051,.115);
  place(rifle,bgeo,colors.cyan,0,.163,-.21,.043,.024,.028);
  for(const s of [-1,1]){
    place(rifle,bgeo,colors.cyan,s*.1,.022,-.31,.012,.028,.21);
    for(let i=0;i<5;i++)place(rifle,bgeo,colors.dark,s*.099,.051,-.52+i*.059,.011,.039,.019);
  }
  place(sidearm,armored,colors.gun,0,.035,-.33,.15,.12,.36);
  place(sidearm,bgeo,colors.cap,0,.084,-.37,.162,.046,.33);
  place(sidearm,bgeo,colors.grip,0,-.113,-.24,.12,.22,.14,-.28);
  place(sidearm,bgeo,colors.gold,0,.113,-.39,.036,.029,.025);
  place(group,bgeo,colors.glove,.006,-.153,.085,.17,.19,.44,-.29,0,.03);
  place(group,bgeo,colors.dark,.027,-.224,.185,.22,.21,.33,-.22);
  return {group,rifle,sidearm,flash,flashLight};
}
let haloTexture;
function haloSprite(color,opacity,size){
  if(!haloTexture){
    const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
    const ctx=canvas.getContext('2d'),gradient=ctx.createRadialGradient(32,32,0,32,32,32);
    gradient.addColorStop(0,'#fff');gradient.addColorStop(.17,'#fffc');gradient.addColorStop(.44,'#fff5');gradient.addColorStop(1,'#fff0');
    ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64);haloTexture=new T.CanvasTexture(canvas);
  }
  const mat=new T.SpriteMaterial({map:haloTexture,color,opacity,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
  const sprite=new T.Sprite(mat);sprite.scale.set(size,size,1);return sprite;
}
export function createCharge(scene){
  const group=new T.Group();scene.add(group);group.visible=false;
  place(group,armored,colors.dark,0,.16,0,.5,.31,.38);
  place(group,armored,colors.steel,0,.34,0,.43,.059,.32);
  place(group,bgeo,colors.red,0,.381,0,.31,.031,.118);
  place(group,armored,colors.cap,-.255,.133,0,.09,.267,.33);
  place(group,armored,colors.cap,.255,.133,0,.09,.267,.33);
  const ring=new T.Mesh(new T.RingGeometry(.62,.68,34),new T.MeshBasicMaterial({color:0xff694f,side:T.DoubleSide,opacity:.68,transparent:true,depthWrite:false}));
  ring.rotation.x=-Math.PI/2;ring.position.y=.05;group.add(ring);
  const halo=haloSprite(0xff5237,.58,1.6);halo.position.y=.39;group.add(halo);
  const light=new T.PointLight(0xff4d31,0,5,2);light.position.y=.63;group.add(light);
  return {group,ring,light,nextBeep:0};
}
export function createDecoy(scene){
  const group=new T.Group();scene.add(group);group.visible=false;
  const material=new T.MeshBasicMaterial({color:0x62d5ff,opacity:.29,transparent:true,depthWrite:false});
  place(group,armored,material,0,1.31,0,.54,.55,.24);
  place(group,armored,material,0,1.73,0,.25,.26,.26);
  for(const s of [-1,1]){
    place(group,armored,material,s*.135,.61,0,.185,.81,.18);
    place(group,armored,material,s*.34,1.21,.085,.14,.43,.14,0,0,-s*.23);
  }
  const halo=haloSprite(0x43adfc,.36,1.2);halo.position.y=1;group.add(halo);
  return {group,material,history:[],route:[],cooldown:0,time:0};
}
export function createEnvironment(renderer,scene){
  const environment=new T.Scene();environment.background=new T.Color(0x273542);
  function panel(color,x,y,z,sizeX,sizeY,sizeZ){
    place(environment,bgeo,new T.MeshBasicMaterial({color:new T.Color(color)}),x,y,z,sizeX,sizeY,sizeZ);
  }
  panel(0xa0def2,0,6,-6,7,2,.5);
  panel(0x558fbd,-6,2,0,.5,3,4);
  panel(0xc59972,5,2,1,.35,2,3);
  panel(0x88a5b9,0,6,0,8,.24,9);
  const pmrem=new T.PMREMGenerator(renderer);
  try{scene.environment=pmrem.fromScene(environment,.16).texture;scene.environmentIntensity=.73;}
  finally{pmrem.dispose();for(const p of environment.children)p.material.dispose();}
}
export function blocked(x,z,r=.35){
  if(Math.abs(x)>bounds.x-r||z<bounds.zMin+r||z>bounds.zMax-r)return true;
  return obstacles.some(([ox,oz,hw,hd])=>Math.abs(x-ox)<hw+r&&Math.abs(z-oz)<hd+r);
}
const shotObstacles=obstacles.map(([x,z,hw,hd,h])=>[x,z,hw,hd,0,h]);
for(const [i,[x,z,w,d,h]] of obstacles.entries()){
  if(i%3===1)shotObstacles.push([x,z,w*.92,d*.95,h,h+2.25]);
}
shotObstacles.push(
  [-23.7,-3,.6,38.5,0,3.44],[23.7,-3,.6,38.5,0,3.44],
  [0,35.3,24,.45,0,4.2],[0,-41.9,24,.85,0,4.5]
);
export function wallDistance(origin,dir,limit=90){
  let near=dir.y<-.000001?Math.min(limit,Math.max(0,-origin.y/dir.y)):limit;
  for(const [x,z,hw,hd,low,high] of shotObstacles){
    const mins=[x-hw,low,z-hd],maxes=[x+hw,high,z+hd];
    let start=0,end=near;
    for(let i=0;i<3;i++){
      const p=origin.getComponent(i),d=dir.getComponent(i);
      if(Math.abs(d)<1e-8){
        if(p<mins[i]||p>maxes[i]){end=-1;break;}
      }else{
        const a=(mins[i]-p)/d,b=(maxes[i]-p)/d;
        start=Math.max(start,Math.min(a,b));end=Math.min(end,Math.max(a,b));
      }
      if(start>end)break;
    }
    if(start<=end)near=start;
  }
  return near;
}
