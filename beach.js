import {buildCoast} from './strand-render.js';
import {sunDirection} from './littoral.js';
import * as T from './vendor/three.module.min.js';
import {ground,locations} from './mission.js';
import {crates,people} from './beach-props.js';

const block=new T.BoxGeometry(),rock=new T.DodecahedronGeometry(1),scrub=new T.IcosahedronGeometry(1,0);
const materials=new Map();
let patina;
function mat(color){
  if(!materials.has(color)){
    if(!patina){
      const c=document.createElement('canvas');c.width=c.height=96;
      const ctx=c.getContext('2d'),im=ctx.createImageData(96,96);let seed=971;
      for(let i=0;i<96*96;i++){
        seed=(Math.imul(seed,1664525)+1013904223)>>>0;
        const n=215+(seed%39)-((i%96)%31<2?18:0);
        im.data.set([n,n,n,255],i*4);
      }
      ctx.putImageData(im,0,0);patina=new T.CanvasTexture(c);
    }
    materials.set(color,new T.MeshStandardMaterial({color,roughness:.79,map:patina}));
  }
  return materials.get(color);
}
function box(parent,x,y,z,w,h,d,color,geometry=block){
  const mesh=new T.Mesh(geometry,mat(color));
  mesh.castShadow=mesh.receiveShadow=true;
  mesh.position.set(-x,y,z);mesh.scale.set(w,h,d);parent.add(mesh);return mesh;
}
const oval=new T.SphereGeometry(.5,12,10);
const cloth=new T.CapsuleGeometry(.46,.48,3,10);cloth.scale(1,1/1.4,1);
function soldier(scene,x,z,down=false){
  const group=new T.Group();group.position.set(-x,ground(x,z),z);scene.add(group);
  const body=new T.Group();group.add(body);
  box(body,0,.94,0,.54,.66,.38,'#686653',cloth);
  box(body,0,.66,0,.45,.25,.31,'#4b4d3c',cloth);
  box(body,0,1.38,.035,.28,.34,.26,'#997b61',oval);
  box(body,0,1.48,0,.37,.22,.33,'#555c48',oval);
  box(body,0,1.44,.018,.41,.07,.38,'#4b5140',oval);
  for(const sign of [-1,1]){
    box(body,sign*.135,.34,0,.23,.67,.24,'#5b5946',cloth);
    box(body,sign*.14,.095,.055,.21,.19,.32,'#453f35',cloth);
    const arm=box(body,sign*.298,.96,0,.175,.49,.19,'#696752',cloth);
    arm.rotation.z=sign*.14;
    box(body,sign*.32,.71,.046,.14,.22,.145,'#91775f',oval);
    box(body,sign*.16,.78,.147,.14,.15,.084,'#77735a');
  }
  box(body,0,.98,-.187,.38,.43,.23,'#817960',cloth);
  box(body,0,1.16,-.20,.49,.13,.15,'#918467',cloth);
  if(down){body.rotation.x=Math.PI*.48;body.position.set(0,.31,-.44);}
  return group;
}
function landingCraft(scene){
  const group=new T.Group(),hull=new T.Group();scene.add(group);group.add(hull);
  box(hull,0,.025,.47,4.2,.25,8.2,'#515a54');
  for(const side of [-1,1]){
    box(hull,side*2.02,.56,.47,.20,1.09,8.2,'#5b6258');
    box(hull,side*2.02,1.14,.47,.27,.12,8.25,'#818777');
    for(let z=-2.9;z<4.1;z+=.83)box(hull,side*1.89,.50,z,.11,.83,.16,'#646c5d');
  }
  box(hull,0,.84,-3.64,4.18,1.48,.23,'#4e5953');
  const ramp=new T.Group();ramp.position.set(0,.16,4.49);hull.add(ramp);
  box(ramp,0,.83,.02,4.1,1.7,.23,'#616c60');
  for(let x=-1.7;x<2;x+=.57)box(ramp,x,.84,-.13,.11,1.57,.08,'#798173');
  const crew=[soldier(group,1.0,2.41),soldier(group,-1.09,2.5)];
  crew.forEach((p,i)=>{p.position.y=0;p.scale.y=i===0?.78:.64;});
  return {group,hull,ramp};
}
function markerBand(scene,x,z,color){
  const y=ground(x,z);
  const disc=new T.Mesh(new T.RingGeometry(1.26,1.34,32),new T.MeshBasicMaterial({color,transparent:true,opacity:.37,side:T.DoubleSide,depthWrite:false}));
  disc.rotation.x=-Math.PI/2;disc.position.set(-x,y+.035,z);scene.add(disc);return disc;
}
function assetAnchor(scene,x,z){
  const a=new T.Group();a.position.set(-x,ground(x,z),z);scene.add(a);return a;
}
async function loadTripo(slots){
  const response=await fetch('./tripo-omaha.json');
  if(!response.ok)return;
  const config=await response.json();
  const files=Object.entries(config).filter(([name,spec])=>slots[name]&&spec?.file);
  if(!files.length)return;
  const {GLTFLoader}=await import('./vendor/addons/loaders/GLTFLoader.js');
  const loader=new GLTFLoader();
  await Promise.allSettled(files.map(async([name,spec])=>{
    const url=new URL(spec.file,location.href);
    if(url.origin!==location.origin||!url.pathname.endsWith('.glb'))return;
    const {scene:model}=await loader.loadAsync(url.href);
    const slot=slots[name];model.rotation.y=T.MathUtils.degToRad(Number(spec.yaw)||0);
    const pose=new T.Group();pose.add(model);pose.updateMatrixWorld(true);
    const bounds=new T.Box3().setFromObject(pose),size=bounds.getSize(new T.Vector3());
    if(Math.min(size.x,size.y,size.z)<.001)return;
    const scale=Math.min(...slot.size.map((n,i)=>n/size.getComponent(i)));
    const center=bounds.getCenter(new T.Vector3());
    model.position.set(-center.x,-bounds.min.y,-center.z);pose.scale.setScalar(scale);
    model.traverse(obj=>{if(obj.isMesh)obj.castShadow=obj.receiveShadow=true;});
    slot.group.add(pose);
    if(slot.proxy)slot.proxy.visible=false;

  }));
}
export function createBeach(container,onLoss){
  let renderer;
  try{renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});}catch{return null;}
  renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.13;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;
  const canvas=renderer.domElement;container.append(canvas);
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();onLoss();});
  const scene=new T.Scene();
  scene.background=new T.Color(0x9ba9a1);scene.fog=new T.FogExp2(0xbac6c8,.0044);
  scene.add(new T.HemisphereLight(0xdceaff,0x7b746a,1.35));
  const sun=new T.DirectionalLight(0xffe9c9,2.05);
  sun.castShadow=true;
  sun.shadow.normalBias=.029;sun.shadow.bias=-.00018;
  Object.assign(sun.shadow.camera,{left:-22,right:22,top:22,bottom:-22,near:1,far:80});
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(sun,sun.target);
  const view=new T.PerspectiveCamera(63,1,.095,500);
  const coast=buildCoast(scene,()=>{
    container.dataset.coast='strand';renderer.shadowMap.needsUpdate=true;
  });
  const boat=landingCraft(scene),down=new Map(people.map(o=>[o.id,soldier(scene,o.x,o.z,true)]));
  soldier(scene,-9.7,51.6);soldier(scene,17.65,102.1);
  const safe=[soldier(scene,-7.5,50.5,true),soldier(scene,-5.2,50.7,true)];
  const stone=markerBand(scene,locations.station.x,locations.station.z,0xe9ce99);
  const trail=markerBand(scene,locations.shelter.x,locations.shelter.z,0xe6e0ab);
  const pouch=assetAnchor(scene,locations.bag.x,locations.bag.z);
  const proxy=box(pouch,0,.22,0,.58,.41,.40,'#8c7b51');
  const letter=assetAnchor(scene,locations.letter.x,locations.letter.z);
  box(letter,0,.055,0,.29,.10,.19,'#c0aa7b');
  const cargo=assetAnchor(scene,-8.8,51.5),crate=box(cargo,0,.26,0,.72,.52,.51,'#827256');
  const crateMeshes=crates.map(p=>box(scene,p.x,p.y,p.z,p.w,p.h,p.d,p.color));
  let shadowX=Infinity,shadowZ=Infinity,shadowTick=-1;
  loadTripo({
    boat:{group:boat.group,proxy:boat.hull,size:[4.2,1.86,8.3]},
    aidCrate:{group:cargo,proxy:crate,size:[.72,.58,.70]},
    dispatch:{group:pouch,proxy,size:[.63,.51,.57]},
  }).catch(()=>{});
  function resize(quality){
    const w=Math.max(container.clientWidth,1),h=Math.max(container.clientHeight,1);
    const compact=matchMedia('(pointer: coarse)').matches;
    const cap=quality==='high'?(compact?1.48:1.85):(compact?1.03:1.26);
    const budget=quality==='high'?(compact?2150000:3300000):(compact?1100000:2000000);
    renderer.setPixelRatio(Math.min(cap,devicePixelRatio,Math.sqrt(budget/(w*h))));
    const shadowSize=quality==='high'?1024:compact?512:768;
    if(sun.shadow.mapSize.x!==shadowSize){
      sun.shadow.map?.dispose();sun.shadow.map=null;sun.shadow.mapSize.set(shadowSize,shadowSize);
    }
    renderer.shadowMap.needsUpdate=true;
    renderer.setSize(w,h,false);view.aspect=w/h;view.updateProjectionMatrix();
  }
  function render(camera,state){

    const x=camera.x,y=camera.y,z=camera.z;
    const q=Math.cos(camera.pitch);
    view.position.set(-x,y,z);
    coast.update(view,state);
    view.lookAt(-x-Math.sin(camera.yaw)*q,y+Math.sin(camera.pitch),z+Math.cos(camera.yaw)*q);
    boat.group.visible=state.z< -17;
    boat.group.position.z=state.phase==='boat'?state.z:-31;
    const opening=T.MathUtils.smoothstep(state.time,12.7,17.3);
    boat.ramp.rotation.x=-Math.PI*.48*opening;
    boat.group.rotation.z=state.phase==='boat'?Math.sin(state.time*1.45)*.012:0;
    for(const [id,mesh] of down)mesh.visible=state.carrying!==id&&!state.saved.includes(id);
    safe.forEach((mesh,i)=>{mesh.visible=state.saved.length>i;});
    stone.visible=state.phase==='rescue'||state.phase==='bag';
    trail.visible=state.phase==='signal';
    pouch.visible=state.phase==='bag';letter.visible=!state.letter&&state.phase==='rescue';
    for(let i=0;i<crateMeshes.length;i++){
      const data=state.crates?.[i]??crates[i],mesh=crateMeshes[i];
      mesh.position.set(-data.x,data.y,data.z);
      const q=data.rotation;
      mesh.quaternion.set(q?.x??0,-(q?.y??0),-(q?.z??0),q?.w??1);
    }
    const nextX=Math.round(x/3)*3,nextZ=Math.round(z/3)*3+4;
    if(nextX!==shadowX||nextZ!==shadowZ){
      shadowX=nextX;shadowZ=nextZ;
      sun.target.position.set(-shadowX,ground(x,z),shadowZ);
      sun.position.copy(sun.target.position).add(sunOffset);
      renderer.shadowMap.needsUpdate=true;
    }
    if(state.time>shadowTick&&(state.z< -17||state.move)){
      shadowTick=state.time+.13;
      renderer.shadowMap.needsUpdate=true;
    }
    renderer.render(scene,view);
  }
  const sunOffset=new T.Vector3(...sunDirection).multiplyScalar(45);
  function release(root){
    root.traverse(obj=>{
      if(!obj.isMesh)return;
      const m=obj.material;
      if(obj.geometry===block||obj.geometry===rock||obj.geometry===scrub||obj.geometry===oval||obj.geometry===cloth)return;
      obj.geometry.dispose();
      for(const value of Object.values(m))if(value?.isTexture)value.dispose();
      m.dispose();
    });
  }
  return {hardware:true,canvas,resize,render,dispose(){
    coast.dispose();delete container.dataset.coast;canvas.remove();sun.shadow.map?.dispose();
    release(scene);renderer.dispose();
  }};
}
