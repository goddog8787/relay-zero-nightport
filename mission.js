import {crossingSeconds,fleet,passengerEye} from './crossing.js';
import {sectors,deckHeight,gateZ,pier,structures,batteries} from './harbor-layout.js';

export const boatSeconds = crossingSeconds;
export const extent = {x:32,back:-29,front:48};
const clamp = (x,a,b)=>Math.min(b,Math.max(a,x));
export function ground(x,z) {
  return .035*Math.sin(x*.38)*Math.sin(z*.16)+Math.max(0,z-29)*.037+
    Math.max(0,z-43)*.032+Math.sin(x*.063)*Math.max(0,z-36)*.022;
}
export function beachSurface(x,z) { return ground(x,z)-Math.max(0,-z)*.025; }
export function walkingSurface(x,z) { return deckHeight(x,z)??beachSurface(x,z); }
export function createMission() {
  return {
    phase:'boat',time:0,x:.98,z:fleet[0].start-2.33,health:100,control:0,secured:0,
    nextVolley:8.9,volley:0,hits:[],lastHit:-10,recover:0,regroups:0,checkpoint:{x:.2,z:-8},
    shake:0,move:0,flashAt:-10,shots:0,quietUntil:[0,0,0],answerAt:-10,retreatAt:Infinity,wallAt:Infinity,gateAt:Infinity,celebrate:0
  };
}
export function objective(s) { return sectors[s.phase]??null; }
export function onObjective(s) {
  const p=objective(s);
  return !!p && Math.hypot(s.x-p.x,s.z-p.z)<p.radius &&
    (s.phase!=='head'||Math.abs((s.physicalY??walkingSurface(s.x,s.z))-1.65)<.8);
}
export function hitAngle(source,x,z,yaw) {
  const delta=Math.atan2(source.x-x,source.z-z)-yaw;
  return Math.atan2(Math.sin(delta),Math.cos(delta));
}
export const hitLife=1.65;
function incoming(s,braced,events) {
  // Each pulse has one world-space origin for the arc, sound and visible flash.
  const pattern=[1,0,2,0,1,2,1,0,2,1,0];
  const source=pattern[s.volley%pattern.length];
  const boat=s.phase==='boat';
  const gap=boat?4.2:s.phase==='head'?2.5:3.3;
  s.nextVolley=s.time+gap+.66*Math.sin(s.volley*1.61);
  s.volley++;
  if(s.quietUntil[source]>s.time)return;
  const softened=braced;
  const amount=boat?5:softened?7:15;
  s.lastHit=s.time;
  const drift=Math.sin(s.volley*2.41);
  s.hits.push({source,at:s.time,amount,x:s.x+(boat?(drift<0?-3.2:3.2):1.7*drift),z:s.z+2.65+1.1*Math.cos(s.volley)});
  s.health=Math.max(boat?45:0,s.health-amount);
  s.shake=Math.max(s.shake,softened?.20:.38);
  events.push('incoming');
  if(s.health===0){
    s.recover=2.35;s.regroups++;s.shake=.55;events.push('regroup');
  }
}
function movePlayer(s,dx,dz,dt) {
  const x=clamp(s.x+dx,-extent.x,extent.x),z=clamp(s.z+dz,extent.back,extent.front);
  if(s.physics) s.physics.move(s,x-s.x,z-s.z,dt);
  else{
    const here=walkingSurface(s.x,s.z),target=walkingSurface(x,z);
    const gateClosed=s.time-s.gateAt<=.8&&Math.abs(x-pier.x)<pier.width/2+.2&&Math.abs(z-gateZ)<.38;
    const solid=structures.some(p=>Math.abs(x-p.x)<p.w/2+.22&&Math.abs(z-p.z)<p.d/2+.22);
    if(target-here<.36&&!gateClosed&&!solid){s.x=x;s.z=z;}
  }
}
function capture(s,events) {
  s.secured++;s.control=0;s.health=Math.min(100,s.health+28);
  if(s.phase==='wall'){
    s.wallAt=s.time;s.checkpoint={x:-5.8,z:16};s.phase='gate';events.push('wallTaken');
  }else if(s.phase==='gate'){
    s.checkpoint={x:20,z:12.3};s.gateAt=s.time;s.phase='head';events.push('gateTaken');
  }else{
    s.phase='won';s.retreatAt=s.time;s.hits.length=0;s.celebrate=4.3;events.push('colorsUp');
  }
}
export function step(s,dt,input) {
  if(s.phase==='done')return [];
  s.time+=dt;
  const events=[];
  s.shake=Math.max(0,s.shake-dt*1.18);
  if(!s.boats||s.time<crossingSeconds+8)s.physics?.floatBoats(s,dt);
  if(s.phase==='won'){
    s.celebrate-=dt;
    if(s.celebrate<=0){s.phase='done';events.push('complete');}
    return events;
  }
  while(s.hits.length&&s.time-s.hits[0].at>=hitLife)s.hits.shift();
  if(s.recover>0){
    s.recover=Math.max(0,s.recover-dt);
    if(s.recover===0){
      Object.assign(s,s.checkpoint);s.physicalY=walkingSurface(s.x,s.z);
      s.physics?.regroup(s);s.health=90;s.nextVolley=s.time+5;s.hits.length=0;
      events.push('backIn');
    }
    return events;
  }
  if(s.time>=s.nextVolley)incoming(s,input.steady,events);
  if(s.recover)return events;
  if(s.phase==='boat'){
    const eye=passengerEye(s,false);s.x=eye.x;s.z=eye.z;
    if(s.time>=boatSeconds){
      s.phase='wall';s.checkpoint={x:s.x,z:s.z};s.nextVolley=s.time+3.2;events.push('landing');
    }
    return events;
  }
  const water=s.z<0&&deckHeight(s.x,s.z)===null;
  const speed=(input.steady?2.15:3.55)*(water?.74:1);
  s.move=Math.min(1,Math.hypot(input.x,input.z));
  movePlayer(s,input.x*speed*dt,input.z*speed*dt,dt);
  if(s.phase==='head'&&input.fire&&s.time-s.flashAt>=.39){
    s.flashAt=s.time;s.shots++;events.push('returnFire');
    let target=-1,least=.39;
    for(let i=0;i<batteries.length;i++){
      const b=batteries[i],angle=Math.abs(hitAngle(b,s.x,s.z,input.yaw??0));
      const vertical=Math.atan2(b.y-(s.physicalY??walkingSurface(s.x,s.z))-1.6,Math.hypot(b.x-s.x,b.z-s.z));
      if(angle<least&&Math.abs(vertical-(input.pitch??0))<.35){target=i;least=angle;}
    }
    if(target>=0){
      if(s.quietUntil[target]<=s.time)s.answerAt=s.time;
      s.quietUntil[target]=s.time+4.5;
    }
  }
  if(s.time-s.lastHit>.9)s.health=Math.min(100,s.health+dt*(input.steady?7.2:3.25));
  const current=objective(s);
  if(onObjective(s)&&(s.phase!=='gate'||input.act)){
    s.control=Math.min(1,s.control+dt/current.seconds);
    if(s.control>=1)capture(s,events);
  }
  return events;
}
export function project(point,camera,width,height){
  const x=point.x-camera.x,y=point.y-camera.y,z=point.z-camera.z;
  const sin=Math.sin(camera.yaw),cos=Math.cos(camera.yaw),p=Math.sin(camera.pitch),q=Math.cos(camera.pitch);
  const flat=x*sin+z*cos,right=x*cos-z*sin,up=y*q-flat*p;
  const depth=flat*q+y*p;
  if(depth<.17)return null;
  const scale=height*.5/Math.tan(camera.fov*Math.PI/360);
  return {x:width*.5+right*scale/depth,y:height*.5-up*scale/depth,depth,scale:scale/depth};
}
