import * as T from './vendor/three.module.min.js';
import {mergeGeometries} from './vendor/addons/utils/BufferGeometryUtils.js';

// A single original period-style silhouette for the last, playable push.
export function createCarriedProp(view){
  const holder=new T.Group();view.add(holder);
  const metal=new T.MeshStandardMaterial({color:0x394044,roughness:.61,metalness:.52});
  const timber=new T.TextureLoader().load(new URL('./assets/wet-deck.webp',import.meta.url).href);
  timber.colorSpace=T.SRGBColorSpace;
  const wood=new T.MeshStandardMaterial({map:timber,color:0x9d7253,roughness:.73});
  // Wind a continuous UV strip around the changing cross-section of the wooden silhouette.
  const outline=[[-.43,.019,.022,-.022],[-.38,.025,.027,-.024],[-.26,.032,.031,-.028],
    [-.14,.037,.034,-.029],[-.04,.039,.039,-.034],[.035,.031,.029,-.042],
    [.095,.026,.034,-.051],[.15,.034,.056,-.069],[.24,.041,.068,-.076]];
  const positions=[],uv=[],indices=[],segments=24;
  for(let ring=0;ring<outline.length;ring++){
    const [z,rx,ry,cy]=outline[ring];
    for(let i=0;i<=segments;i++){
      const a=i*2*Math.PI/segments,co=Math.cos(a),si=Math.sin(a);
      positions.push(rx*Math.sign(co)*Math.abs(co)**.72,cy+ry*Math.sign(si)*Math.abs(si)**.74,z);
      uv.push((z+.43)/.67,i/segments);
      if(ring&&i){const j=ring*(segments+1)+i;indices.push(j-segments-2,j-segments-1,j,j-segments-2,j,j-1);}
    }
  }
  const stock=new T.BufferGeometry();
  stock.setAttribute('position',new T.Float32BufferAttribute(positions,3));stock.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  stock.setIndex(indices);stock.computeVertexNormals();holder.add(new T.Mesh(stock,wood));
  const trim=[];
  for(const [x,y,z,w,h,d] of [[0,.011,-.22,.048,.021,.13],[0,.009,-.081,.055,.022,.14],[.031,.014,-.06,.022,.021,.031],[0,.006,-.416,.047,.038,.017]]){
    const shape=new T.BoxGeometry(w,h,d).toNonIndexed();shape.translate(x,y,z);trim.push(shape);
  }
  const sling=new T.CatmullRomCurve3([new T.Vector3(-.031,-.043,-.34),new T.Vector3(-.055,-.123,-.06),new T.Vector3(-.045,-.131,.18)]);
  const webbing=new T.TubeGeometry(sling,20,.006,5,false);holder.add(new T.Mesh(webbing,new T.MeshStandardMaterial({color:0x69644c,roughness:.94})));
  holder.add(new T.Mesh(mergeGeometries(trim),metal));trim.forEach(g=>g.dispose());
  const rail=new T.Mesh(new T.CylinderGeometry(.014,.021,.54,28),metal);
  rail.rotation.x=Math.PI/2;rail.position.set(0,-.002,-.27);holder.add(rail);
  const sightRing=new T.Mesh(new T.TorusGeometry(.015,.0035,10,24),metal);
  sightRing.position.set(0,.038,-.012);holder.add(sightRing);
  const frontSight=new T.Mesh(new T.BoxGeometry(.005,.028,.008),metal);
  frontSight.position.set(0,.025,-.518);holder.add(frontSight);
  const receiver=new T.Mesh(new T.CapsuleGeometry(.017,.14,5,14),metal);
  receiver.rotation.x=Math.PI/2;receiver.position.set(0,.008,-.104);holder.add(receiver);
  // Rings are normal to the centreline of each limb, including the bend at the wrist.
  // One indexed surface per finger, batched into one draw per fabric.
  const fabric=new T.MeshStandardMaterial({color:0x666549,roughness:.99});
  const glove=new T.MeshStandardMaterial({color:0x74513b,roughness:.76});
  const seam=new T.MeshStandardMaterial({color:0x47392a,roughness:.97});
  const patches=new Map([[fabric,[]],[glove,[]],[seam,[]]]);
  const V=(x,y,z)=>new T.Vector3(x,y,z);
  function shape(mat,knots,fold=0){
    const pos=[],idx=[],uv=[],steps=20;
    const points=knots.map(([x,y,z])=>V(x,y,z));
    let tangent=V(0,1,0);
    points.forEach((point,i)=>{
      const axis=points[Math.min(points.length-1,i+1)].clone().sub(points[Math.max(0,i-1)]).normalize();
      const side=tangent.clone().cross(axis).normalize();tangent=axis.clone().cross(side).normalize();
      for(let j=0;j<steps;j++){
        const a=2*Math.PI*j/steps,k=1+fold*(.052*Math.cos(6*a+.7*i)+.033*Math.sin(11*a-1.2*i));
        const p=point.clone().addScaledVector(side,k*knots[i][3]*Math.cos(a)).addScaledVector(tangent,k*(knots[i][4]??knots[i][3])*Math.sin(a));
        pos.push(p.x,p.y,p.z);uv.push(i/knots.length,j/steps);
        if(i){
          const l=i*steps+j,r=i*steps+(j+1)%steps;
          idx.push(l-steps,r-steps,r,l-steps,r,l);
        }
      }
    });
    const g=new T.BufferGeometry();g.setIndex(idx);g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();patches.get(mat).push(g);
  }
  function arm(start,wrist,rad){
    const sample=(t,r)=>[...start.clone().lerp(wrist,t).toArray(),rad*r];
    shape(fabric,[[0,1.02],[.18,1.03],[.27,.94],[.31,1.05],[.37,1.02],[.5,.92],[.56,.99],[.66,1.01],[.71,.91],[.75,.98],[.8,.89],[.835,.95],[.87,.73],[.91,.72],[.95,.74],[.96,.15]].map(([t,r])=>sample(t,r)),1);
    shape(seam,[sample(.855,.77),sample(.872,.8),sample(.896,.77),sample(.902,.72)]);
    shape(glove,[sample(.928,.73),sample(.942,.77),sample(.995,.705),sample(1.08,.57)]);
  }
  arm(V(-.235,-.244,.133),V(-.061,-.079,-.132),.056);
  arm(V(.185,-.245,.222),V(.044,-.084,.082),.058);
  shape(glove,[[-.066,-.084,-.115,.029],[-.055,-.074,-.136,.04,.036],[-.039,-.065,-.164,.043,.033],[-.028,-.062,-.189,.038,.029],[-.022,-.065,-.209,.023,.02],[-.02,-.069,-.218,.001]]);
  for(let j=0;j<4;j++){
    const z=-.207+j*.022,x=.026+(j===3?-.004:0),r=j===3?.0095:.011;
    shape(glove,[[-.025,-.078,z,.012],[.006,-.075,z,r*1.12],[x,-.064,z,r],[x+.009,-.05,z-.003,r],[x+.01,-.033,z-.006,r*.94],[x+.006,-.022+j*.002,z-.01,r*.83],[x+.002,-.018+j*.002,z-.011,.001]]);
  }
  shape(glove,[[-.063,-.063,-.135,.016],[-.055,-.043,-.151,.019],[-.046,-.025,-.174,.016],[-.044,-.017,-.196,.013],[-.042,-.014,-.208,.009],[-.041,-.015,-.213,.001]]);
  shape(glove,[[.055,-.101,.098,.034],[.043,-.073,.076,.039],[.035,-.06,.051,.031,.04],[.031,-.057,.031,.024,.032],[.026,-.055,.018,.001]]);
  shape(glove,[[.032,-.046,.06,.019],[.041,-.025,.045,.016],[.035,-.01,.019,.014],[.032,-.011,-.006,.011],[.03,-.01,-.012,.001]]);
  for(const [mat,parts] of patches){
    mat.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec3 surface=-vViewPosition;
        float weave=(sin(surface.x*1470.)*sin(surface.y*1840.+surface.z*950.));
        diffuseColor.rgb*=1.+.056*weave;
      `);
    };
    holder.add(new T.Mesh(mergeGeometries(parts),mat));parts.forEach(g=>g.dispose());
  }
  const flash=new T.Mesh(new T.SphereGeometry(.047,13,8),new T.MeshBasicMaterial({color:0xffcf83}));flash.position.set(0,-.002,-.557);holder.add(flash);
  let lowered=0;
  return {update(state,quiet){
    holder.visible=['wall','gate','head','quay','convoy'].includes(state.phase)&&state.recover===0;
    if(!holder.visible)return;
    const age=state.time-state.flashAt,jerk=quiet?0:Math.max(0,1-age/.14);
    const aim=state.aim??0,load=state.reloadUntil?Math.sin(Math.PI*Math.min(1,(state.reloadUntil-state.time)/1.35)):0;
    const signaling=state.phase==='convoy'&&state.convoy.task!=='guard'&&!aim&&age>.35;
    lowered=quiet?Number(signaling):lowered+(Number(signaling)-lowered)*.17;
    holder.position.set(.255*(1-aim),-.244-.115*lowered+.205*aim-.19*load+(quiet?0:.009*Math.sin(state.time*7)*state.move),-.46+jerk*.039);
    holder.rotation.set(.075*(1-aim)+jerk*.08,.13*(1-aim),-.06*(1-aim)-load*.46);flash.visible=age>=0&&age<.056;
  }};
}
