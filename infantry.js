import * as T from './vendor/three.module.min.js';
import {loadModel,discard} from './tripo-models.js';

const deformation=`
attribute float firingPose;

attribute vec4 movement;
mat2 bend(float a) { float c=cos(a),s=sin(a);return mat2(c,s,-s,c); }
vec3 poseInfantry(vec3 v, bool normalOnly){
  float leg=1.-smoothstep(.36,.54,position.y);
  float arm=smoothstep(.09,.18,abs(position.x))*smoothstep(.40,.58,position.y)*(1.-smoothstep(.74,.84,position.y));
  float side=mix(-1.,1.,smoothstep(-.035,.035,position.x));
  float stride=sin(movement.x)*movement.y*side;
  vec2 knee=normalOnly?vec2(0.):vec2(.24,0.);
  v.yz=knee+bend(-max(0.,-stride)*leg*(1.-smoothstep(.16,.30,position.y))*.72)*(v.yz-knee);
  vec2 hip=normalOnly?vec2(0.):vec2(.48,0.);
  v.yz=hip+bend(stride*leg*.69)*(v.yz-hip);
  vec2 shoulder=normalOnly?vec2(0.):vec2(.76,0.);
  v.yz=shoulder+bend(arm*(-stride*.43-.38*firingPose))*(v.yz-shoulder);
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
  let closed=false,quality='auto',readyForFrames=false;
  const depth=animateShader(new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking}));
  mats.push(depth);
  const handA=new T.Vector3(),handB=new T.Vector3(),forward=new T.Vector3(0,0,1);
  const factions={},grip=new T.Object3D(),propMatrix=new T.Matrix4();
  const outline=new T.Shape();
  outline.moveTo(-.18,-.036);outline.lineTo(-.116,-.031);outline.quadraticCurveTo(-.067,-.004,-.03,-.018);
  outline.lineTo(.168,-.013);outline.lineTo(.168,.015);outline.lineTo(-.145,.024);outline.lineTo(-.18,.015);outline.closePath();
  const furniture=new T.ExtrudeGeometry(outline,{depth:.021,bevelEnabled:true,bevelSize:.003,bevelThickness:.003,bevelSegments:2,curveSegments:5});
  furniture.translate(0,0,-.0105);furniture.rotateY(-Math.PI/2);
  const tube=new T.CylinderGeometry(.014,.018,.35,8);tube.rotateX(Math.PI/2);tube.translate(0,.018,.27);
  const equipment=[new T.InstancedMesh(furniture,new T.MeshStandardMaterial({color:0x644734,roughness:.79}),max),
    new T.InstancedMesh(tube,new T.MeshStandardMaterial({color:0x414647,roughness:.54,metalness:.42}),max)];
  for(const m of equipment){m.count=0;m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(m);}
  for(const key of ['ally','guard']){
    loadModel(key).then(model=>{
      if(closed){discard(model);return;}
      const pair=['Close','Distant'].map(name=>{
        const part=model.getObjectByName(name),g=part.geometry;
        const material=animateShader(part.material);mats.push(material);
        for(const [attr,n] of [['firingPose',1],['movement',4]]){
          g.setAttribute(attr,new T.InstancedBufferAttribute(new Float32Array(max*n),n).setUsage(T.DynamicDrawUsage));
        }
        const mesh=new T.InstancedMesh(g,material,max);mesh.count=0;
        mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.name=key+' '+name;mesh.frustumCulled=false;
        mesh.castShadow=mesh.receiveShadow=true;mesh.customDepthMaterial=depth;
        scene.add(mesh);batches.push(mesh);return mesh;
      });
      const skin=pair[0].material;
      new T.TextureLoader().load(new URL('./assets/tripo/'+key+'-normal.webp',import.meta.url).href,tex=>{
        if(closed){tex.dispose();return;}
        tex.flipY=false;skin.normalMap=tex;skin.normalScale.set(.48,-.48);skin.needsUpdate=true;
      });
      factions[key]=pair;readyForFrames=Boolean(factions.guard&&factions.ally);
      if(readyForFrames)ready();
    }).catch(err=>console.warn('Infantry unavailable:',key,err.message));
  }
  return {
    get ready(){return readyForFrames;},
    setQuality(q){quality=q;},
    begin(camera){
      camera.updateMatrixWorld();
      frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      for(const m of batches)m.count=0;
      for(const m of equipment)m.count=0;
    },
    add(camera,x,y,z,yaw,roll,pitch,height,phase,pace,brace,head,seed,german=false,firing=0){
      if(!readyForFrames)return;
      const distance=(camera.position.x+x)**2+(camera.position.z-z)**2;
      bounds.center.set(-x,y+height*.55,z);
      if(distance>64&&!frustum.intersectsSphere(bounds))return;
      const limit=quality==='high'?24:quality==='fast'?7.5:14;
      const m=factions[german?'guard':'ally'][distance<limit*limit?0:1],i=m.count++;
      pose.position.set(-x,y,z);pose.rotation.set(pitch,-yaw,roll,'YXZ');
      const width=.96+.07*Math.sin(seed*40);
      pose.scale.set(height*width,height,height);pose.updateMatrix();
      m.setMatrixAt(i,pose.matrix);
      // Fit the prop between two hand landmarks on this faction's actual mesh.
      handA.set(german?-.20:.052,german?.52:.766,german?-.01:.035);
      handB.set(german?.15:-.10,german?.56:.768,german?.157:.139);
      for(const hand of [handA,handB]){
        const arm=T.MathUtils.smoothstep(Math.abs(hand.x),.09,.18)*T.MathUtils.smoothstep(hand.y,.4,.58)*(1-T.MathUtils.smoothstep(hand.y,.74,.84));
        const swing=arm*(-Math.sin(phase)*pace*Math.sign(hand.x)*.43-.38*firing);
        const y=hand.y-.76,z=hand.z;
        hand.y=.76+Math.cos(swing)*y-Math.sin(swing)*z;hand.z=Math.sin(swing)*y+Math.cos(swing)*z;
        const tilt=.38*brace*T.MathUtils.smoothstep(.47,.71,hand.y),wy=hand.y-.49,wz=hand.z;
        hand.y=.49+Math.cos(tilt)*wy-Math.sin(tilt)*wz-.045*brace+.017*Math.abs(Math.cos(phase))*pace;
        hand.z=Math.sin(tilt)*wy+Math.cos(tilt)*wz;
      }
      grip.position.copy(handA).lerp(handB,.58);grip.position.y+=.012;
      grip.quaternion.setFromUnitVectors(forward,handB.sub(handA).normalize());
      grip.updateMatrix();propMatrix.multiplyMatrices(pose.matrix,grip.matrix);
      for(const prop of equipment)prop.setMatrixAt(prop.count++,propMatrix);
      const value=.84+.18*(.5+.5*Math.cos(seed*3.4));
      if(german)color.setRGB(value*.95,value*.98,value);
      else color.setRGB(value,value*(.978+.018*Math.sin(seed)),value*.96);
      m.setColorAt(i,color);
      m.geometry.attributes.firingPose.setX(i,firing);
      m.geometry.attributes.movement.setXYZW(i,phase,pace,brace,head);
    },
    end(){for(const m of equipment)m.instanceMatrix.needsUpdate=true;
      for(const m of batches){
      m.geometry.attributes.firingPose.needsUpdate=true;m.instanceMatrix.needsUpdate=true;m.geometry.attributes.movement.needsUpdate=true;
      if(m.instanceColor)m.instanceColor.needsUpdate=true;
    }},
    dispose(){
      closed=true;for(const m of new Set(mats)){m.map?.dispose();m.normalMap?.dispose();m.dispose();}
      for(const m of equipment){scene.remove(m);m.geometry.dispose();m.material.dispose();m.dispose();}
      for(const m of batches){scene.remove(m);m.geometry.dispose();m.dispose();}
    }
  };
}
