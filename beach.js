import * as T from './vendor/three.module.min.js';
import {ground,locations} from './mission.js';
import {objects,people} from './beach-props.js';

const block=new T.BoxGeometry(),rock=new T.DodecahedronGeometry(1),scrub=new T.IcosahedronGeometry(1,0);
const materials=new Map();
function mat(color){
  if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,roughness:.85}));
  return materials.get(color);
}
function box(parent,x,y,z,w,h,d,color,geometry=block){
  const mesh=new T.Mesh(geometry,mat(color));
  mesh.position.set(-x,y,z);mesh.scale.set(w,h,d);parent.add(mesh);return mesh;
}
function canvasTexture(){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
  const c=canvas.getContext('2d'),data=c.createImageData(128,128);
  let seed=49621;
  for(let i=0;i<data.data.length;i+=4){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const x=(i/4)%128,y=Math.floor(i/512);
    const value=(seed%27)+Math.sin(x*.23+y*.11)*9+Math.sin(y*.45)*5;
    data.data.set([141+value,130+value,104+value,255],i);
  }
  c.putImageData(data,0,0);
  const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(19,24);t.anisotropy=4;return t;
}
function sea(scene){
  const g=new T.PlaneGeometry(235,143,30,24);g.rotateX(-Math.PI/2);
  const water=new T.ShaderMaterial({
    uniforms:{time:{value:0}},transparent:false,vertexShader:`
      uniform float time;
      varying vec3 vWorld;
      varying float vDepth;
      void main(){
        vec3 p=position;
        p.y+=sin(p.z*.53+p.x*.15+time*1.65)*.067+cos(p.x*.5-p.z*.16+time*.73)*.052;
        vec4 world=modelMatrix*vec4(p,1.0);
        vWorld=world.xyz;
        vec4 q=viewMatrix*world;
        vDepth=-q.z;
        gl_Position=projectionMatrix*q;
      }`,
    fragmentShader:`
      uniform float time;
      varying vec3 vWorld;
      varying float vDepth;
      void main(){
        vec2 p=vWorld.xz;
        float wave=sin(p.y*2.16+p.x*.17+time*1.92+sin(p.x*.35)*.62);
        float ripple=sin(p.x*2.65-p.y*.7+time*1.31)*.095;
        float line=smoothstep(.67,.97,wave+ripple);
        float shallows=exp(-max(0.0,-p.y-3.0)*.097);
        vec3 base=mix(vec3(.108,.206,.219),vec3(.378,.403,.313),shallows*.56);
        vec3 color=mix(base,vec3(.74,.765,.65),line*(.14+.49*shallows));
        color=mix(color,vec3(.58,.64,.61),1.-exp(-max(vDepth,0.0)*.018));
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Mesh(g,water);mesh.position.set(0,.115,-78);scene.add(mesh);
  return water;
}
function shore(scene){
  const g=new T.PlaneGeometry(165,137,48,54);g.rotateX(-Math.PI/2);
  const p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i)+53;
    const y=ground(-x,z)-Math.max(0,-z)*.025;
    p.setXYZ(i,x,y,z);
  }
  g.computeVertexNormals();
  const m=new T.MeshStandardMaterial({color:0xc0b389,map:canvasTexture(),roughness:.88});
  const mesh=new T.Mesh(g,m);scene.add(mesh);
}
function paintScenery(scene){
  const groups=new Map(),dummy=new T.Object3D();
  for(const data of objects()){
    const key=data.color+data.kind;
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(data);
  }
  for(const list of groups.values()){
    const {color,kind}=list[0],geo=kind==='crate'?block:kind==='scrub'?scrub:rock;
    const batch=new T.InstancedMesh(geo,mat(color),list.length);
    list.forEach((b,i)=>{
      const size=kind==='crate'?1:.59;
      dummy.position.set(-b.x,b.y,b.z);
      dummy.scale.set(b.w*size,b.h*size,b.d*size);
      dummy.rotation.set(kind==='crate'?0:(i%5)*.14,(i%9)*.19,0);dummy.updateMatrix();
      batch.setMatrixAt(i,dummy.matrix);
    });
    batch.instanceMatrix.needsUpdate=true;scene.add(batch);
  }
}
function soldier(scene,x,z,down=false){
  const group=new T.Group();group.position.set(-x,ground(x,z),z);scene.add(group);
  const body=new T.Group();group.add(body);
  box(body,0,.89,0,.54,.67,.35,'#66654d');
  box(body,0,1.39,.017,.28,.34,.27,'#8c8064',rock);
  box(body,0,1.52,0,.34,.20,.32,'#4e5a44',rock);
  for(const sign of [-1,1]){
    box(body,sign*.15,.31,0,.21,.69,.24,'#52543e');
    const arm=box(body,sign*.33,.91,.02,.165,.52,.21,'#66684d');arm.rotation.z=sign*.16;
  }
  box(body,0,.91,-.23,.34,.44,.16,'#7f7558');
  if(down){body.rotation.x=Math.PI*.48;body.position.set(0,.31,-.44);}
  return group;
}
function landingCraft(scene){
  const group=new T.Group(),hull=new T.Group();scene.add(group);group.add(hull);
  box(hull,0,.025,.47,4.2,.25,8.2,'#515a54');
  for(const side of [-1,1]){
    box(hull,side*2.02,.88,.47,.20,1.69,8.2,'#5b6258');
    box(hull,side*2.02,1.74,.47,.27,.12,8.25,'#818777');
    for(let z=-2.9;z<4.1;z+=.83)box(hull,side*1.89,.67,z,.11,1.11,.16,'#646c5d');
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
    const center=bounds.getCenter(new T.Vector3());model.position.set(-center.x,-bounds.min.y,-center.z);
    pose.scale.setScalar(scale);slot.group.add(pose);
    slot.proxy.visible=false;
  }));
}
export function createBeach(container,onLoss){
  let renderer;
  try{renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});}catch{return null;}
  renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.17;
  const canvas=renderer.domElement;container.append(canvas);
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();onLoss();});
  const scene=new T.Scene();
  scene.background=new T.Color(0x9ba9a1);scene.fog=new T.FogExp2(0xa6ae9d,.011);
  scene.add(new T.HemisphereLight(0xe3f4ff,0x827969,2.15));
  const sun=new T.DirectionalLight(0xffecc9,1.75);sun.position.set(17,22,30);scene.add(sun);
  const view=new T.PerspectiveCamera(63,1,.095,185);
  const waves=sea(scene);shore(scene);paintScenery(scene);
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
  loadTripo({
    boat:{group:boat.group,proxy:boat.hull,size:[4.2,1.86,8.3]},
    aidCrate:{group:cargo,proxy:crate,size:[.72,.58,.70]},
    dispatch:{group:pouch,proxy,size:[.63,.51,.57]}
  }).catch(()=>{});
  function resize(quality){
    const w=Math.max(container.clientWidth,1),h=Math.max(container.clientHeight,1);
    const cap=quality==='high'?1.95:quality==='fast'?.86:1.26;
    renderer.setPixelRatio(Math.min(cap,devicePixelRatio,Math.sqrt((quality==='high'?4000000:2300000)/(w*h))));
    renderer.setSize(w,h,false);view.aspect=w/h;view.updateProjectionMatrix();
  }
  function render(camera,state){
    waves.uniforms.time.value=state.time;
    const x=camera.x,y=camera.y,z=camera.z;
    const q=Math.cos(camera.pitch);
    view.position.set(-x,y,z);
    view.lookAt(-x-Math.sin(camera.yaw)*q,y+Math.sin(camera.pitch),z+Math.cos(camera.yaw)*q);
    boat.group.visible=state.z< -17;
    boat.group.position.z=state.phase==='boat'?state.z:-31;
    boat.ramp.rotation.x=state.phase==='boat'?0:-Math.PI*.48;
    for(const [id,mesh] of down)mesh.visible=state.carrying!==id&&!state.saved.includes(id);
    safe.forEach((mesh,i)=>{mesh.visible=state.saved.length>i;});
    stone.visible=state.phase==='rescue'||state.phase==='bag';
    trail.visible=state.phase==='signal';
    pouch.visible=state.phase==='bag';letter.visible=!state.letter&&state.phase==='rescue';
    renderer.render(scene,view);
  }
  return {hardware:true,canvas,resize,render,dispose(){canvas.remove();renderer.dispose();}};
}
