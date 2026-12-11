import * as T from './vendor/three.module.min.js';
import {GLTFLoader} from './vendor/addons/loaders/GLTFLoader.js';

const deformation=`
attribute float firingPose;
attribute vec2 jointMotion;
attribute vec4 movement;
mat2 bend(float a) { float c=cos(a),s=sin(a);return mat2(c,s,-s,c); }
vec3 poseInfantry(vec3 v, bool normalOnly){
  float joint=jointMotion.x;
  float side=(joint==1.0 || joint==4.0)?1.0:-1.0;
  float stepAngle=sin(movement.x)*movement.y*side;
  float pivot=joint<2.5?.50:.805;
  if(joint>.5){
    float theta=stepAngle*(joint<2.5?.74:-.51);
    if(joint>2.5)theta-=.68*firingPose;
    if(joint<2.5){
      float blend=1.-smoothstep(.18,.29,position.y);
      vec2 shin=normalOnly?vec2(0.):vec2(.265,0.);
      v.yz=shin+bend(-max(0.,-stepAngle)*blend*.84)*(v.yz-shin);
    }
    vec2 hinge=normalOnly?vec2(0.):vec2(pivot,0.);
    v.yz=hinge+bend(theta)*(v.yz-hinge);
  }
  float top=smoothstep(.47,.71,position.y);
  vec2 waist=normalOnly?vec2(0.):vec2(.49,0.);
  v.yz=waist+bend(.38*movement.z*top)*(v.yz-waist);
  float neck=smoothstep(.835,.872,position.y);
  v.xz=bend(neck*movement.w)*v.xz;
  if(!normalOnly)v.y+=.017*abs(cos(movement.x))*movement.y-.045*movement.z;
  return v;
}`;
function animateShader(material){
  material.onBeforeCompile=shader=>{
    shader.vertexShader=deformation+'\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed=poseInfantry(transformed,false);')
      .replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nobjectNormal=poseInfantry(objectNormal,true);');
  };
  return material;
}
export function createInfantry(scene,ready) {
  const max=160,pose=new T.Object3D(),color=new T.Color();
  const mats=[],batches=[],frustum=new T.Frustum(),projection=new T.Matrix4(),bounds=new T.Sphere(new T.Vector3(),3.2);
  let closed=false,quality='auto',map=null,readyForFrames=false;
  const material=animateShader(new T.MeshStandardMaterial({roughness:.91,metalness:.016}));
  const depth=animateShader(new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking}));
  mats.push(material,depth);
  const texture=new T.TextureLoader().load(new URL('./assets/fatigues.webp',import.meta.url).href,tex=>{
    if(closed)return;
    map=tex;map.flipY=false;map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;map.needsUpdate=true;
    material.map=map;material.needsUpdate=true;
    if(batches.length===2){readyForFrames=true;ready();}
  });
  new GLTFLoader().load(new URL('./assets/landing-infantry.glb',import.meta.url).href,doc=>{
    const parts=['Close','Distant'].map(key=>doc.scene.getObjectByName(key));
    for(const part of parts){
      const g=part.geometry;
      part.material.dispose();
      if(closed){g.dispose();continue;}
      g.setAttribute('firingPose',new T.InstancedBufferAttribute(new Float32Array(max),1).setUsage(T.DynamicDrawUsage));
      g.setAttribute('jointMotion',g.getAttribute('uv1'));
      g.setAttribute('movement',new T.InstancedBufferAttribute(new Float32Array(max*4),4).setUsage(T.DynamicDrawUsage));
      const mesh=new T.InstancedMesh(g,material,max);mesh.count=0;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      mesh.name='Infantry '+part.name;mesh.frustumCulled=false;
      mesh.castShadow=mesh.receiveShadow=true;mesh.customDepthMaterial=depth;
      scene.add(mesh);batches.push(mesh);
    }
    if(!closed&&map&&batches.length===2){readyForFrames=true;ready();}
  });
  return {
    get ready(){return readyForFrames;},
    setQuality(q){quality=q;},
    begin(camera){
      camera.updateMatrixWorld();
      frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      for(const m of batches)m.count=0;
    },
    add(camera,x,y,z,yaw,roll,pitch,height,phase,pace,brace,head,seed,german=false,firing=0){
      if(!readyForFrames)return;
      const distance=(camera.position.x+x)**2+(camera.position.z-z)**2;
      bounds.center.set(-x,y+height*.55,z);
      if(distance>64&&!frustum.intersectsSphere(bounds))return;
      const limit=quality==='high'?24:quality==='fast'?7.5:14;
      const m=batches[distance<limit*limit?0:1],i=m.count++;
      pose.position.set(-x,y,z);pose.rotation.set(pitch,-yaw,roll,'YXZ');
      const width=.96+.07*Math.sin(seed*40);
      pose.scale.set(height*width,height,height);pose.updateMatrix();
      m.setMatrixAt(i,pose.matrix);
      const value=.84+.18*(.5+.5*Math.cos(seed*3.4));
      if(german)color.setRGB(value*.65,value*.77,value*.84);
      else color.setRGB(value,value*(.978+.018*Math.sin(seed)),value*.96);
      m.setColorAt(i,color);
      m.geometry.attributes.firingPose.setX(i,firing);
      m.geometry.attributes.movement.setXYZW(i,phase,pace,brace,head);
    },
    end(){for(const m of batches){
      m.geometry.attributes.firingPose.needsUpdate=true;m.instanceMatrix.needsUpdate=true;m.geometry.attributes.movement.needsUpdate=true;
      if(m.instanceColor)m.instanceColor.needsUpdate=true;
    }},
    dispose(){
      closed=true;texture.dispose();mats.forEach(m=>m.dispose());
      for(const m of batches){scene.remove(m);m.geometry.dispose();m.dispose();}
    }
  };
}
