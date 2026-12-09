import * as T from './vendor/three.module.min.js';
import {beachSurface,ground,locations} from './mission.js';
import {bunkerSite,crates,objects,people} from './beach-props.js';

const block=new T.BoxGeometry(),rock=new T.DodecahedronGeometry(1),scrub=new T.IcosahedronGeometry(1,0);
const materials=new Map();
function mat(color){
  if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,roughness:.85}));
  return materials.get(color);
}
function box(parent,x,y,z,w,h,d,color,geometry=block){
  const mesh=new T.Mesh(geometry,mat(color));
  mesh.castShadow=mesh.receiveShadow=true;
  mesh.position.set(-x,y,z);mesh.scale.set(w,h,d);parent.add(mesh);return mesh;
}
function sky(scene){
  const material=new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    vertexShader:`
      varying vec3 direction;
      void main(){
        direction=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 direction;
      void main(){
        vec3 d=normalize(direction);
        float height=max(d.y,0.);
        vec3 light=normalize(vec3(.51,.23,-.39));
        float glow=pow(max(dot(d,light),0.),16.);
        vec2 p=d.xz/max(.12,height+.16);
        float clouds=sin(p.x*5.+sin(p.y*4.))*sin(p.y*5.)
          +.5*sin(p.x*13.-p.y*11.)+.2*sin(p.x*30.+p.y*12.);
        vec3 col=mix(vec3(.56,.61,.57),vec3(.16,.25,.31),smoothstep(0.,.85,height));
        col+=vec3(.23,.16,.079)*glow;
        col=mix(col,vec3(.68,.68,.61),smoothstep(.13,.85,clouds)*smoothstep(.02,.26,height)*.45);
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Mesh(new T.SphereGeometry(155,24,12),material);
  mesh.frustumCulled=false;
  scene.add(mesh);
  return mesh;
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
        vec3 n=normalize(vec3(ripple*.29,.73,cos(p.y*2.16+p.x*.17+time*1.92)*.053));
        vec3 eye=normalize(cameraPosition-vWorld);
        float reflectance=pow(1.-max(dot(n,eye),0.),3.);
        base=mix(base,vec3(.41,.50,.49),reflectance*.58);
        float sunlight=pow(max(dot(n,normalize(eye+vec3(.51,.23,-.39))),0.),80.);
        base+=sunlight*vec3(.25,.17,.075);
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
  const colors=new Float32Array(p.count*3);
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i)+53;
    const y=beachSurface(-x,z);
    p.setXYZ(i,x,y,z);
    const wet=1-T.MathUtils.smoothstep(z,-7,12);
    const streak=.938+.039*Math.sin(x*.37+Math.sin(z*.38))+.018*Math.sin(x*.85+z*.29);
    colors.set([streak*(1-wet*.36),streak*(1-wet*.32),streak*(1-wet*.26)],i*3);
  }
  g.setAttribute('color',new T.BufferAttribute(colors,3));
  g.computeVertexNormals();
  const m=new T.MeshStandardMaterial({color:0xd4c6a2,map:canvasTexture(),vertexColors:true,roughness:.91});
  const mesh=new T.Mesh(g,m);mesh.receiveShadow=true;scene.add(mesh);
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
    batch.receiveShadow=true;batch.castShadow=kind==='rock'||kind==='cliff';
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
    if(slot.site){
      pose.scale.set(slot.site.scale,slot.site.heightScale,slot.site.scale);
    }else{
      const scale=Math.min(...slot.size.map((n,i)=>n/size.getComponent(i)));
      const center=bounds.getCenter(new T.Vector3());model.position.set(-center.x,-bounds.min.y,-center.z);
      pose.scale.setScalar(scale);
    }
    model.traverse(obj=>{if(obj.isMesh)obj.castShadow=obj.receiveShadow=true;});
    slot.group.add(pose);
    if(slot.proxy)slot.proxy.visible=false;
    if(slot.site)slot.ready();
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
  scene.background=new T.Color(0x9ba9a1);scene.fog=new T.FogExp2(0xa6ae9d,.011);
  scene.add(new T.HemisphereLight(0xd9edff,0x95806a,1.65));
  const sun=new T.DirectionalLight(0xffe6bb,2.55);
  sun.castShadow=true;
  sun.shadow.normalBias=.029;sun.shadow.bias=-.00018;
  Object.assign(sun.shadow.camera,{left:-22,right:22,top:22,bottom:-22,near:1,far:80});
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(sun,sun.target);
  const view=new T.PerspectiveCamera(63,1,.095,185);
  const backdrop=sky(scene);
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
  const crateMeshes=crates.map(p=>box(scene,p.x,p.y,p.z,p.w,p.h,p.d,p.color));
  const coast=assetAnchor(scene,bunkerSite.x,bunkerSite.z);
  coast.position.y-=.17;
  let disposed=false,shadowX=Infinity,shadowZ=Infinity,shadowTick=-1;
  loadTripo({
    boat:{group:boat.group,proxy:boat.hull,size:[4.2,1.86,8.3]},
    aidCrate:{group:cargo,proxy:crate,size:[.72,.58,.70]},
    dispatch:{group:pouch,proxy,size:[.63,.51,.57]},
    coast:{group:coast,site:bunkerSite,ready(){
      if(disposed){release(coast);return;}
      container.dataset.coast='loaded';
      renderer.shadowMap.needsUpdate=true;
    }}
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
    waves.uniforms.time.value=state.time;
    const x=camera.x,y=camera.y,z=camera.z;
    const q=Math.cos(camera.pitch);
    view.position.set(-x,y,z);
    backdrop.position.copy(view.position);
    view.lookAt(-x-Math.sin(camera.yaw)*q,y+Math.sin(camera.pitch),z+Math.cos(camera.yaw)*q);
    boat.group.visible=state.z< -17;
    boat.group.position.z=state.phase==='boat'?state.z:-31;
    boat.ramp.rotation.x=state.phase==='boat'?0:-Math.PI*.48;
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
  const sunOffset=new T.Vector3(24,22,-19);
  function release(root){
    root.traverse(obj=>{
      if(!obj.isMesh)return;
      const m=obj.material;
      if(obj.geometry===block||obj.geometry===rock||obj.geometry===scrub)return;
      obj.geometry.dispose();
      for(const value of Object.values(m))if(value?.isTexture)value.dispose();
      m.dispose();
    });
  }
  return {hardware:true,canvas,resize,render,dispose(){
    disposed=true;delete container.dataset.coast;canvas.remove();sun.shadow.map?.dispose();
    release(scene);renderer.dispose();
  }};
}
