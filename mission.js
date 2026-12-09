export const boatSeconds=17;
export const locations={
  tom:{x:-19,z:27,label:'tom',hold:3.6},
  sam:{x:30,z:67,label:'sam',hold:3.6},
  station:{x:-9,z:51,label:'station',hold:3.3},
  letter:{x:9,z:26,label:'letterSpot',hold:1.5},
  bag:{x:-8,z:59,label:'bag',hold:3},
  shelter:{x:16,z:101,label:'shelter',hold:8}
};
export const extent={x:44,back:-66,front:106};
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function createMission(){
  return {phase:'boat',time:0,x:0,z:-63,calm:1,tide:0,saved:[],carrying:null,letter:false,hold:0,holdOn:null,recoveries:0,nextShock:21,shake:0,move:0};
}
export function ground(x,z){
  return .035*Math.sin(x*.38)*Math.sin(z*.16)+Math.max(0,z-59)*.037 +
    Math.max(0,z-90)*.032+Math.sin(x*.063)*Math.max(0,z-68)*.022;
}
export function beachSurface(x,z){
  return ground(x,z)-Math.max(0,-z)*.025;
}
export function targets(s){
  if(s.phase==='rescue'){
    if(s.carrying)return ['station'];
    const list=['tom','sam'].filter(name=>!s.saved.includes(name));
    if(!s.letter)list.push('letter');
    return list;
  }
  return s.phase==='bag'?['bag']:s.phase==='signal'?['shelter']:[];
}
export function nearbyTarget(s){
  return targets(s).map(id=>({id,range:dist(s,locations[id])})).filter(p=>p.range<2.85).sort((a,b)=>a.range-b.range)[0]?.id??null;
}
export function guide(s){
  return targets(s).filter(id=>id!=='letter').sort((a,b)=>dist(s,locations[a])-dist(s,locations[b]))[0]??null;
}
function complete(s,id){
  if(id==='letter'){s.letter=true;return 'letterFound';}
  if(id==='station'){
    s.saved.push(s.carrying);s.carrying=null;s.calm=Math.min(1,s.calm+.28);
    if(s.saved.length===2){s.phase='bag';return 'bothSafe';}
    return 'firstSafe';
  }
  if(id==='bag'){s.phase='signal';return 'bagReady';}
  if(id==='shelter'){s.phase='done';return 'complete';}
  s.carrying=id;return id==='tom'?'foundTom':'foundSam';
}
export function step(s,dt,input){
  if(s.phase==='done')return [];
  s.time+=dt;s.tide=Math.sin(s.time*.61)*.5+.5;
  const events=[];
  s.shake=Math.max(0,s.shake-dt*1.4);
  if(s.phase==='boat'){
    s.z=-63+Math.min(1,s.time/boatSeconds)*32;
    if(s.time>=boatSeconds){s.phase='rescue';events.push('landing');}
    return events;
  }
  const speed=(s.carrying?1.08:input.steady?2.25:3.1)*(s.z<-5?(.78-.13*s.tide):1);
  const move=Math.min(1,Math.hypot(input.x,input.z));
  s.move=move;
  const x=clamp(s.x+input.x*speed*dt,-extent.x,extent.x);
  const z=clamp(s.z+input.z*speed*dt,-34,extent.front);
  if(s.physics)s.physics.move(s,x-s.x,z-s.z,dt);
  else {s.x=x;s.z=z;}
  if(s.time>=s.nextShock&&s.phase!=='done'){
    s.nextShock=s.time+11.7+(Math.sin(s.time*.84)+1)*2.4;
    s.shake=input.steady?.12:.43;
    s.calm=clamp(s.calm-(input.steady?.026:.13),0,1);
    events.push('surf');
  }
  const protection=input.steady?.095:(s.z>46?.035:.01);
  const strain=s.z<-6&&move>.1?.038:s.carrying&&move>.12?.019:0;
  s.calm=clamp(s.calm+(protection-strain)*dt,.01,1);
  if(s.calm<.09){
    s.calm=.43;s.hold=0;s.holdOn=null;s.recoveries++;s.shake=.33;
    events.push('recover');
  }
  const target=nearbyTarget(s);
  if(!input.assist||!target){s.hold=0;s.holdOn=null;return events;}
  if(s.holdOn!==target){s.hold=0;s.holdOn=target;}
  s.hold+=dt*(s.calm<.3?.72:1);
  if(s.hold>=locations[target].hold){
    s.hold=0;s.holdOn=null;events.push(complete(s,target));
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
