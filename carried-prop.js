import * as T from './vendor/three.module.min.js';

// A single original period-style silhouette for the last, playable push.
export function createCarriedProp(view){
  const holder=new T.Group();view.add(holder);
  const metal=new T.MeshStandardMaterial({color:0x394044,roughness:.61,metalness:.52});
  const timber=new T.TextureLoader().load(new URL('./assets/wet-deck.webp',import.meta.url).href);
  timber.colorSpace=T.SRGBColorSpace;
  const wood=new T.MeshStandardMaterial({map:timber,color:0x9d7253,roughness:.73});
  const body=new T.Shape();body.moveTo(-.036,-.009);body.quadraticCurveTo(-.041,-.034,-.026,-.052);
  body.quadraticCurveTo(0,-.071,.027,-.050);body.quadraticCurveTo(.04,-.035,.033,-.009);body.lineTo(-.036,-.009);
  const stock=new T.Mesh(new T.ExtrudeGeometry(body,{depth:.49,bevelThickness:.007,bevelSize:.006,bevelSegments:4,curveSegments:12}),wood);
  stock.position.z=-.31;holder.add(stock);
  const rail=new T.Mesh(new T.CylinderGeometry(.014,.021,.54,28),metal);
  rail.rotation.x=Math.PI/2;rail.position.set(0,-.002,-.27);holder.add(rail);
  const sightRing=new T.Mesh(new T.TorusGeometry(.015,.0035,10,24),metal);
  sightRing.position.set(0,.038,-.012);holder.add(sightRing);
  const frontSight=new T.Mesh(new T.BoxGeometry(.005,.028,.008),metal);
  frontSight.position.set(0,.025,-.518);holder.add(frontSight);
  const receiver=new T.Mesh(new T.CapsuleGeometry(.017,.14,5,14),metal);
  receiver.rotation.x=Math.PI/2;receiver.position.set(0,.008,-.104);holder.add(receiver);
  const cloth=new T.MeshStandardMaterial({color:0x66684f,roughness:.96}),skin=new T.MeshStandardMaterial({color:0xa48265,roughness:.88});
  const sphere=new T.SphereGeometry(1,22,14);
  function blob(mat,x,y,z,w,h,d,rx,rz){const m=new T.Mesh(sphere,mat);m.position.set(x,y,z);m.scale.set(w,h,d);m.rotation.set(rx,0,rz);holder.add(m);}
  blob(cloth,-.075,-.095,-.065,.060,.076,.175,.51,-.24);
  blob(skin,-.036,-.063,-.155,.042,.033,.063,-.1,-.34);
  for(let i=0;i<4;i++)blob(skin,-.019+i*.0105,-.051,-.186+i*.006,.009,.017,.028,-.4,-.21);
  const flash=new T.Mesh(new T.SphereGeometry(.047,13,8),new T.MeshBasicMaterial({color:0xffcf83}));flash.position.set(0,-.002,-.557);holder.add(flash);
  return {update(state,quiet){
    holder.visible=['wall','gate','head'].includes(state.phase)&&state.recover===0;
    if(!holder.visible)return;
    const age=state.time-state.flashAt,jerk=quiet?0:Math.max(0,1-age/.14);
    const aim=state.aim??0,load=state.reloadUntil?Math.sin(Math.PI*Math.min(1,(state.reloadUntil-state.time)/1.35)):0;
    holder.position.set(.255*(1-aim),-.244+.205*aim-.19*load+(quiet?0:.009*Math.sin(state.time*7)*state.move),-.46+jerk*.039);
    holder.rotation.set(.075*(1-aim)+jerk*.08,.13*(1-aim),-.06*(1-aim)-load*.46);flash.visible=age>=0&&age<.056;
  }};
}
