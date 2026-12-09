import * as T from './vendor/three.module.min.js';

async function loadModels(){
  const response=await fetch('./models.json');
  if(!response.ok)return {};
  return response.json();
}
function fitAsset(gltf,dimensions,yaw,clone){
  const wrapper=new T.Group(),pose=new T.Group();
  wrapper.add(pose);pose.add(clone(gltf.scene));pose.rotation.y=T.MathUtils.degToRad(yaw);
  wrapper.updateMatrixWorld(true);
  const box=new T.Box3().setFromObject(pose);
  const size=box.getSize(new T.Vector3());
  if(size.x<.0001||size.y<.0001||size.z<.0001)return null;
  const scale=Math.min(dimensions[0]/size.x,dimensions[1]/size.y,dimensions[2]/size.z);
  const center=box.getCenter(new T.Vector3());
  pose.position.set(-center.x,-center.y,-center.z);
  wrapper.scale.setScalar(scale);
  return wrapper;
}
export async function installModels(world,weapon,drones){
  const specs=await loadModels();
  const entries=Object.entries(specs).filter(([,spec])=>spec?.file);
  if(!entries.length)return;
  const [{GLTFLoader},{clone}]=await Promise.all([
    import('./vendor/addons/loaders/GLTFLoader.js'),
    import('./vendor/addons/utils/SkeletonUtils.js')
  ]);
  const loader=new GLTFLoader();
  await Promise.all(entries.map(async ([name,spec])=>{
    try{
      const file=new URL(spec.file,location.href);
      if(file.origin!==location.origin||!file.pathname.endsWith('.glb'))return;
      const gltf=await loader.loadAsync(file.href);
      const yaw=Number(spec.yaw)||0;
      if(name==='drone'){
        for(const drone of drones){
          const model=fitAsset(gltf,[1.75,1.6,1.65],yaw,clone);
          if(!model)continue;
          for(const child of drone.group.children)child.visible=false;
          drone.group.add(model);
          const clip=gltf.animations.find(a=>/walk|move|run/i.test(a.name))||gltf.animations[0];
          if(clip){
            drone.mixer=new T.AnimationMixer(model);
            drone.mixer.clipAction(clip).play();
          }
        }
      }else if(name==='container'){
        const models=world.containers.map(({dimensions})=>fitAsset(gltf,dimensions,yaw,clone));
        if(models.some(model=>!model))return;
        world.containers.forEach(({anchor},i)=>anchor.add(models[i]));
        world.containerFallback.visible=false;
      }else if(name==='relay'){
        for(const device of world.devices){
          const model=fitAsset(gltf,[1.25,1.36,1.25],yaw,clone);
          if(!model)continue;
          model.position.y=.69;device.anchor.add(model);device.shell.visible=false;
        }
      }else if(name==='rifle'||name==='sidearm'){
        const model=fitAsset(gltf,name==='rifle'?[.27,.32,.88]:[.22,.28,.45],yaw,clone);
        if(!model)return;
        const mount=weapon[name];
        for(const child of mount.children)child.visible=false;
        model.position.set(0,-.045,name==='rifle'?-.39:-.29);mount.add(model);
      }
    }catch(error){console.warn('Model slot '+name+' could not load.',error);}
  }));
}
