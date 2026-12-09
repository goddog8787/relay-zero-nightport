import RAPIER from './vendor/rapier/rapier.mjs';
import {beachSurface,ground} from './mission.js';
import {bunkerSite,crates} from './beach-props.js';

const radius=.29,halfHeight=.51,centerY=radius+halfHeight;
let ready;
let coastGeometry;

async function loadCoastGeometry(){
  const response=await fetch(new URL('./assets/coast-collision.bin',import.meta.url));
  if(!response.ok)throw new Error('Coastal collision mesh unavailable');
  const data=new DataView(await response.arrayBuffer());
  const count=data.getUint32(0,true),faces=data.getUint32(4,true);
  const vertices=new Float32Array(count*3),triangles=new Uint32Array(faces);
  const {x,z,scale,heightScale}=bunkerSite;
  const y=ground(x,z)-.17;
  let offset=8;
  for(let i=0;i<vertices.length;i+=3){
    vertices[i]=x-data.getFloat32(offset,true)*scale;
    vertices[i+1]=y+data.getFloat32(offset+4,true)*heightScale;
    vertices[i+2]=z+data.getFloat32(offset+8,true)*scale;
    offset+=12;
  }
  for(let i=0;i<faces;i+=3){
    triangles[i]=data.getUint16(offset,true);
    triangles[i+1]=data.getUint16(offset+4,true);
    triangles[i+2]=data.getUint16(offset+2,true);
    offset+=6;
  }
  return {vertices,triangles};
}

function addTerrain(world){
  const columns=53,rows=77,spacing=2;
  const vertices=new Float32Array(columns*rows*3);
  const triangles=new Uint32Array((columns-1)*(rows-1)*6);
  let vertex=0,index=0;
  for(let row=0;row<rows;row++){
    for(let column=0;column<columns;column++){
      const x=(column-(columns-1)/2)*spacing,z=row*spacing-39;
      vertices.set([x,beachSurface(x,z),z],vertex);
      vertex+=3;
      if(row===rows-1||column===columns-1)continue;
      const a=row*columns+column,c=a+columns;
      triangles.set([a,c,a+1,a+1,c,c+1],index);
      index+=6;
    }
  }
  world.createCollider(RAPIER.ColliderDesc.trimesh(vertices,triangles).setFriction(.89));
}

export async function createPhysics(){
  ready??=RAPIER.init();
  coastGeometry??=loadCoastGeometry().catch(()=>null);
  const [,coast]=await Promise.all([ready,coastGeometry]);
  const world=new RAPIER.World({x:0,y:-9.81,z:0});
  addTerrain(world);
  if(coast)world.createCollider(RAPIER.ColliderDesc.trimesh(coast.vertices,coast.triangles).setFriction(.84));

  const cargo=crates.map(({x,y,z,w,h,d})=>{
    const body=world.createRigidBody(RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(x,y+.035,z).setLinearDamping(.32).setAngularDamping(.46).setCcdEnabled(true));
    world.createCollider(RAPIER.ColliderDesc.cuboid(w/2,h/2,d/2)
      .setMass(14).setFriction(.74).setRestitution(.06),body);
    return body;
  });
  const controller=world.createCharacterController(.021);
  controller.setApplyImpulsesToDynamicBodies(true);
  controller.setCharacterMass(52);
  controller.setMaxSlopeClimbAngle(Math.PI*.28);
  controller.enableSnapToGround(.25);
  let body,collider,fall=0;
  const poses=crates.map(p=>({...p,rotation:{x:0,y:0,z:0,w:1}}));

  return {
    move(state,dx,dz,dt){
      if(!body){
        body=world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased()
          .setTranslation(state.x,beachSurface(state.x,state.z)+centerY+.04,state.z));
        collider=world.createCollider(RAPIER.ColliderDesc.capsule(halfHeight,radius),body);
      }
      world.timestep=dt;
      fall=controller.computedGrounded()?-.55:Math.max(-22,fall-9.81*dt);
      const start=body.translation();
      controller.computeColliderMovement(collider,{x:dx,y:fall*dt,z:dz});
      const delta=controller.computedMovement();
      body.setNextKinematicTranslation({x:start.x+delta.x,y:start.y+delta.y,z:start.z+delta.z});
      world.step();
      const next=body.translation();
      state.x=next.x;
      state.z=next.z;
      state.physicalY=next.y-centerY;
      for(let i=0;i<cargo.length;i++){
        Object.assign(poses[i],cargo[i].translation());
        poses[i].rotation=cargo[i].rotation();
      }
      state.crates=poses;
    },
    dispose(){world.removeCharacterController(controller);world.free();}
  };
}
