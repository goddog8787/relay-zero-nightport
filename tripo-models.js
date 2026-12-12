import {schedule} from './jobs.js';
import * as T from './vendor/three.module.min.js';
import {GLTFLoader} from './vendor/addons/loaders/GLTFLoader.js';
import {beachSurface} from './terrain.js';

export async function loadModel(key){
  const priority=({ally:0,guard:0,craft:0,'ally-portrait':1,steel:1,'guard-portrait':3})[key]??2;
  const {scene}=await schedule(()=>new GLTFLoader().loadAsync(new URL('./assets/tripo/'+key+'.glb',import.meta.url).href),priority);
  scene.traverse(part=>{
    if(!part.isMesh)return;
    part.material.side=T.FrontSide;
    if(part.material.map)part.material.map.anisotropy=4;
  });
  return scene;
}
export function discard(model){
  const materials=new Set();
  model.traverse(o=>{if(o.isMesh){o.geometry.dispose();materials.add(o.material);}});
  for(const m of materials){m.map?.dispose();m.normalMap?.dispose();m.roughnessMap?.dispose();m.dispose();}
}
export function setDressing(scene){
  let closed=false;
  function place(key,slots,proxy=null,parent=scene){
    if(!slots.length)return;
    loadModel(key).then(model=>{
      if(closed){discard(model);return;}
      const source=model.getObjectByName('Close'),g=source.geometry;
      g.computeBoundingBox();const size=g.boundingBox.getSize(new T.Vector3());
      const group=new T.InstancedMesh(g,source.material,slots.length),o=new T.Object3D();
      group.name='Tripo '+key;group.castShadow=group.receiveShadow=true;
      slots.forEach(({x,z,y,width,height,depth,yaw=0},i)=>{
        o.position.set(-x,y??beachSurface(x,z)-.035,z);o.rotation.y=yaw;
        o.scale.set(width/size.x,height/size.y,depth/size.z);o.updateMatrix();group.setMatrixAt(i,o.matrix);
      });
      if(parent===scene&&slots.length>=6)group.userData.shoreRadius=key==='bags'?5.5:3.8;
      group.computeBoundingSphere();parent.add(group);
      if(proxy)proxy.visible=false;
    }).catch(err=>console.warn('Scenery unavailable:',key,err.message));
  }
  return {place,close(){closed=true;}};
}
