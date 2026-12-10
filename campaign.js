import {passengerEye} from './crossing.js';
import {crossingAudio} from './crossing-audio.js';
import {createMission,step,ground,nearbyTarget,guide,locations,project,boatSeconds} from './mission.js';
import {getText} from './omaha-text.js';
import {createCanvas} from './beach-fallback.js';
import {createGyro} from './gyro.js';

const ui=Object.fromEntries([...document.querySelectorAll('[id]')].map(el=>[el.id,el]));
const defaults={language:'en',quality:'auto',sound:true,sensitivity:100,gyro:'off',padding:18,motion:matchMedia('(prefers-reduced-motion:reduce)').matches};
const options={...defaults};
try{
  const stored=JSON.parse(localStorage.getItem('omaha-settings')||'{}');
  for(const [id,value] of Object.entries(defaults))if(typeof stored[id]===typeof value)options[id]=stored[id];
}catch{}
if(!['en','zh'].includes(options.language))options.language='en';
if(!['auto','high','fast'].includes(options.quality))options.quality='auto';
const words=[...document.querySelectorAll('[data-t],[data-t-aria]')].map(el=>[el,el.dataset.t??el.dataset.tAria,el.dataset.t?el.textContent:el.getAttribute('aria-label')]);
const english=new Map(words.map(([,key,label])=>[key,label]));
const t=(key,params)=>options.language==='en'&&english.has(key)?english.get(key):getText(options.language,key,params);
const orientation=matchMedia('(orientation: landscape)');
const coarse=matchMedia('(pointer:coarse)').matches;
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const keys=new Set(),held=[];
const camera={x:0,y:1.64,z:-63,yaw:0,pitch:0,fov:63};
let renderer=null,mode='title',state=null,mobile=coarse,pending=false,gesture=false,gpuPromise=null,gpuDisabled=false;
let before=0,noticeUntil=0,openingBeat=-1,statsAt=0,lookDrag=null,stick={x:0,z:0},touchAssist=false,touchSteady=false;
let audio=null,noise=null,lastGyro='',soundscape=null;
const gyro=createGyro({
  active:()=>mode==='play'&&mobile&&options.gyro==='on',corrected:()=>true,
  apply:(x,y)=>{turn(x*options.sensitivity/100,y*options.sensitivity/100);},
  status:key=>{lastGyro=key;ui.gyroStatus.textContent=t(key);}
});
function updateSettings(){
  document.documentElement.lang=options.language==='zh'?'zh-Hant':'en';
  document.title=options.language==='zh'?'奧馬哈：天光初現':'FIRST LIGHT | Omaha, 1944';
  for(const [el,key,label] of words){
    const value=t(key);if(el.dataset.t)el.textContent=value===key?label:value;
    else el.setAttribute('aria-label',value===key?label:value);
  }
  for(const id of Object.keys(defaults)){
    const control=ui[id];
    if(control.type==='checkbox')control.checked=options[id];
    else control.value=String(options[id]);
  }
  options.padding=Number(ui.padding.value);options.sensitivity=Number(ui.sensitivity.value);
  ui.stick.style.setProperty('--pad',options.padding+'px');ui.app.dataset.lowMotion=String(options.motion);
  ui.gyroStatus.textContent=lastGyro?t(lastGyro):'';
}
for(const id of Object.keys(defaults)){
  ui[id].addEventListener('input',()=>{
    const el=ui[id];
    options[id]=el.type==='checkbox'?el.checked:el.type==='range'?Number(el.value):el.value;
    if(id==='sound'&&!options.sound)soundscape?.mute();
    if(id==='gyro'&&options.gyro==='on')gyro.enable({gesture:true});
    if(id==='gyro'&&options.gyro==='off'){gyro.stop();lastGyro='';}
    updateSettings();renderer?.resize(options.quality);
    if(id==='quality'&&renderer){
      if(mode==='play')enableGpu();
    }
    try{localStorage.setItem('omaha-settings',JSON.stringify(options));}catch{}
  });
}
updateSettings();
function readyAudio(){
  if(!options.sound)return;
  try{
    if(!audio){
      audio=new AudioContext();
      noise=audio.createBuffer(1,Math.ceil(audio.sampleRate*.9),audio.sampleRate);
      const data=noise.getChannelData(0);
      for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
      soundscape=crossingAudio(audio,noise);
    }
    if(audio.state==='suspended')audio.resume().catch(()=>{});
  }catch{}
}
function wash(loud=.15,length=.65,cutoff=710){
  if(!options.sound||audio?.state!=='running')return;
  const source=audio.createBufferSource(),filter=audio.createBiquadFilter(),amp=audio.createGain(),now=audio.currentTime;
  source.buffer=noise;filter.frequency.value=cutoff;filter.type='lowpass';
  amp.gain.setValueAtTime(.001,now);amp.gain.linearRampToValueAtTime(loud,now+.13);
  amp.gain.exponentialRampToValueAtTime(.001,now+length);
  source.connect(filter).connect(amp).connect(audio.destination);source.start();source.stop(now+length);
}
function turn(horizontal,vertical){
  camera.yaw+=horizontal;camera.pitch=clamp(camera.pitch-vertical,-1.16,1.12);
}
function moveLook(dx,dy){
  const gain=(mobile?.0038:.0022)*options.sensitivity/100;turn(dx*gain,dy*gain);
}
function resetInput(){
  keys.clear();touchAssist=touchSteady=false;lookDrag=null;
  for(const clear of held)clear();
  stick={x:0,z:0};ui.stick.firstElementChild.style.transform='';
}
function setMode(next){
  if(next!=='play')soundscape?.mute();
  mode=next;ui.app.dataset.screen=state?'game':'title';ui.hud.hidden=!state;
  ui.hud.dataset.touch=String(mobile);ui.touch.hidden=!mobile;
}
function show(dialog,back=null){
  if(back?.open)back.close();
  dialog.returnDialog=back;dialog.showModal();
}
function close(dialog){
  if(dialog===ui.rotate)pending=false;
  const back=dialog.returnDialog;dialog.returnDialog=null;dialog.close();
  if(back&&!back.open)show(back);
}
for(const dialog of document.querySelectorAll('dialog')){
  dialog.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>close(dialog)));
  dialog.addEventListener('cancel',event=>{
    event.preventDefault();
    if(dialog===ui.paused){resume();return;}
    if(dialog!==ui.result)close(dialog);
  });
}
function launch(event,replay=false){
  if(pending)return;
  if(!replay)mobile=event?.pointerType==='touch'||(event?.pointerType!=='mouse'&&coarse);
  readyAudio();if(mobile&&options.gyro==='on')gyro.enable({gesture:true});
  if(mobile&&!orientation.matches){
    pending=true;show(ui.rotate,replay?ui.result:null);return;
  }
  begin(true);
}
function orientationChanged(){
  renderer?.resize(options.quality);
  if(!pending||!orientation.matches)return;
  pending=false;ui.rotate.close();begin(false);
}
orientation.addEventListener('change',orientationChanged);
window.addEventListener('resize',orientationChanged);
function requestLock(){
  if(mobile||!gesture)return;
  try{
    const promise=ui.viewport.requestPointerLock?.();
    promise?.catch(()=>{});
  }catch{}
}
function enableGpu(){
  if(gpuDisabled||gpuPromise||renderer?.hardware)return;
  const scratch=document.createElement('canvas'),context=scratch.getContext('webgl2');
  if(!context){gpuDisabled=true;return;}
  context.getExtension('WEBGL_lose_context')?.loseContext();
  gpuPromise=import('./beach.js').then(({createBeach})=>{
    if(!state)return;
    const next=createBeach(ui.viewport,()=>{gpuDisabled=true;useCanvas();});
    if(!next){gpuDisabled=true;return;}
    next.resize(options.quality);next.render(camera,state);
    renderer.dispose();renderer=next;
    ui.viewport.dataset.renderer='webgl2';
  }).catch(()=>{gpuDisabled=true;}).finally(()=>{gpuPromise=null;});
}
function useCanvas(){
  const current=renderer;renderer=createCanvas(ui.viewport);
  ui.viewport.dataset.renderer='canvas';
  renderer.resize(options.quality);
  if(state)renderer.render(camera,state);
  current?.dispose();
}
function begin(userGesture){
  if(ui.result.open)ui.result.close();
  state?.physics?.dispose();
  gesture=userGesture;state=createMission();before=performance.now();openingBeat=-1;statsAt=0;
  const mission=state;
  ui.viewport.dataset.physics='loading';
  import('./physics.js').then(m=>m.createPhysics()).then(physics=>{
    if(state!==mission){physics.dispose();return;}
    mission.physics=physics;
    ui.viewport.dataset.physics='rapier';
  }).catch(()=>{if(state===mission)ui.viewport.dataset.physics='fallback';});
  const eye=passengerEye(state,options.motion);
  Object.assign(camera,{x:eye.x,y:eye.y,z:eye.z,yaw:.66,pitch:-.058,roll:eye.roll,deckPitch:eye.pitch});
  soundscape?.reset();
  resetInput();setMode('play');useCanvas();updateHud();introBeat();
  if(!mobile&&userGesture)requestLock();
  setTimeout(()=>{if(mode==='play')enableGpu();},120);
}
function pause(){
  if(mode!=='play')return;
  resetInput();setMode('paused');if(document.pointerLockElement)document.exitPointerLock();
  show(ui.paused);
}
function resume(){
  if(!state||state.phase==='done')return;
  if(ui.paused.open)ui.paused.close();readyAudio();resetInput();setMode('play');gesture=true;requestLock();
  if(!renderer.hardware)enableGpu();
}
function menu(){
  if(ui.paused.open)ui.paused.close();if(ui.result.open)ui.result.close();
  resetInput();state?.physics?.dispose();state=null;renderer?.dispose();renderer=null;setMode('title');ui.play.focus();
}
function time(value){
  return String(Math.floor(value/60)).padStart(2,'0')+':'+String(Math.floor(value%60)).padStart(2,'0');
}
function finish(){
  resetInput();setMode('done');if(document.pointerLockElement)document.exitPointerLock();
  ui.resultTime.textContent=time(state.time);
  ui.resultLetter.textContent=t(state.letter?'recovered':'missed');ui.endingText.textContent=t(state.letter?'endingLetter':'endingText');
  wash(.11,.84,370);show(ui.result);
}
function speak(key,seconds=4,extra={}){
  ui.spoken.textContent=t(key,extra);noticeUntil=state.time+seconds;
}
function introBeat(){
  const next=state.time<4?0:state.time<8.6?1:state.time<15?2:3;
  if(next===openingBeat)return;
  openingBeat=next;speak(['early','boatControls','boatLoss','boatLine'][next],[4,4.6,6.4,8][next]);
  wash(next===2?.23:.13,.84,next===2?465:760);
}
function bindHeld(el,start,move,end){
  let id=null;
  function release(){if(id===null)return;const old=id;id=null;if(el.hasPointerCapture(old))el.releasePointerCapture(old);end();}
  held.push(release);
  el.addEventListener('pointerdown',e=>{
    if(mode!=='play'||!mobile||id!==null||e.button!==0)return;
    e.preventDefault();el.setPointerCapture(e.pointerId);id=e.pointerId;start(e);
  });
  if(move)el.addEventListener('pointermove',e=>{if(e.pointerId===id)move(e);});
  for(const event of ['pointerup','pointercancel','lostpointercapture']){
    el.addEventListener(event,e=>{if(e.pointerId===id)release();});
  }
}
function stickUpdate(event){
  const r=ui.stick.getBoundingClientRect(),reach=r.width*.35;
  const x=event.clientX-r.left-r.width/2,z=event.clientY-r.top-r.height/2;
  const scale=Math.max(reach,Math.hypot(x,z));stick.x=x/scale;stick.z=-z/scale;
  ui.stick.firstElementChild.style.transform='translate('+stick.x*reach+'px,'+(-stick.z*reach)+'px)';
}
let lastX=0,lastY=0;
bindHeld(ui.stick,stickUpdate,stickUpdate,()=>{stick={x:0,z:0};ui.stick.firstElementChild.style.transform='';});
bindHeld(ui.look,e=>{lastX=e.clientX;lastY=e.clientY;},e=>{moveLook(e.clientX-lastX,e.clientY-lastY);lastX=e.clientX;lastY=e.clientY;},()=>{});
bindHeld(ui.assist,()=>{touchAssist=true;},null,()=>{touchAssist=false;});
bindHeld(ui.steady,()=>{touchSteady=true;},null,()=>{touchSteady=false;});
ui.viewport.addEventListener('pointerdown',e=>{
  if(mode!=='play'||mobile)return;
  if(e.button===0&&!document.pointerLockElement){gesture=true;requestLock();}
  if(e.button===2){lookDrag=e.pointerId;lastX=e.clientX;lastY=e.clientY;}
});
ui.viewport.addEventListener('contextmenu',e=>e.preventDefault());
window.addEventListener('pointerup',e=>{if(e.pointerId===lookDrag)lookDrag=null;});
document.addEventListener('pointermove',e=>{
  if(mode!=='play'||mobile)return;
  if(document.pointerLockElement)moveLook(e.movementX,e.movementY);
  else if(e.pointerId===lookDrag){moveLook(e.clientX-lastX,e.clientY-lastY);lastX=e.clientX;lastY=e.clientY;}
});
document.addEventListener('keydown',e=>{
  if(mode!=='play')return;
  if(e.code==='Escape'){e.preventDefault();pause();return;}
  if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();
  keys.add(e.code);
});
document.addEventListener('keyup',e=>keys.delete(e.code));
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
ui.play.addEventListener('click',launch);
ui.replay.addEventListener('click',event=>launch(event,true));
ui.settingsButton.addEventListener('click',()=>show(ui.settings));
ui.controlsButton.addEventListener('click',()=>show(ui.controls));
ui.historyButton.addEventListener('click',()=>show(ui.history));
ui.resultHistory.addEventListener('click',()=>show(ui.history,ui.result));
ui.pause.addEventListener('pointerdown',e=>{
  if(!mobile||mode!=='play'||e.button!==0)return;
  e.preventDefault();pause();
});
ui.pause.addEventListener('click',pause);
ui.pauseSettings.addEventListener('click',()=>show(ui.settings,ui.paused));
ui.resume.addEventListener('click',resume);
ui.leave.addEventListener('click',menu);
ui.resultMenu.addEventListener('click',menu);
function targetAction(id){
  switch(id){
    case 'letter':return t('recoverAction');
    case 'station':return t('stationAction');
    case 'bag':return t('bagAction');
    case 'shelter':return t('shelterAction');
    default:return t('helpAction',{name:t(id)});
  }
}
function updateHud(){
  const s=state,direction=guide(s),p=direction?locations[direction]:null;
  ui.act.textContent=t(s.phase==='boat'?'boatAct':s.phase==='bag'?'aidAct':s.phase==='signal'?'signalAct':'beachAct');
  ui.objective.textContent=t(s.phase==='boat'?'boatObjective':s.phase==='bag'?'bagObjective':s.phase==='signal'?'signalObjective':s.carrying?'carryObjective':'rescueObjective',{name:s.carrying?t(s.carrying):''});
  ui.tracking.textContent=p?t(p.label)+' · '+t('distance',{n:Math.ceil(Math.hypot(s.x-p.x,s.z-p.z))}):time(Math.ceil(Math.max(0,boatSeconds-s.time)));
  const id=nearbyTarget(s),action=id?targetAction(id):'';
  ui.actionPrompt.hidden=!id;
  if(id)ui.actionText.textContent=t('hold',{key:mobile?t('assist'):'E',action});
  ui.actionBar.style.width=(id?s.hold/locations[id].hold*100:0)+'%';
  ui.clock.textContent=time(s.time);ui.nerve.style.width=s.calm*100+'%';ui.count.textContent=s.saved.length+' / 2';
}
function marker(){
  const id=guide(state);
  if(!id){ui.marker.hidden=true;return;}
  const p=locations[id],w=ui.viewport.clientWidth,h=ui.viewport.clientHeight;
  const m=project({x:p.x,z:p.z,y:ground(p.x,p.z)+1.6},camera,w,h);
  ui.marker.hidden=!m||m.x< -w*.7||m.x>w*1.7;
  if(!ui.marker.hidden){
    ui.marker.style.left=clamp(m.x,22,w-25)+'px';ui.marker.style.top=clamp(m.y,h*.22,h*.71)+'px';
    ui.marker.lastElementChild.textContent=t(p.label);
  }
}
function frame(now){
  requestAnimationFrame(frame);
  const dt=Math.min(1.2,Math.max(0,(now-before)/1000));before=now;
  if(mode!=='play'||!state)return;
  if(keys.has('ArrowLeft'))turn(-1.4*dt,0);
  if(keys.has('ArrowRight'))turn(1.4*dt,0);
  if(keys.has('ArrowUp'))turn(0,-dt);
  if(keys.has('ArrowDown'))turn(0,dt);
  const lr=Number(keys.has('KeyD'))-Number(keys.has('KeyA'))+stick.x;
  const fb=Number(keys.has('KeyW'))-Number(keys.has('KeyS'))+stick.z;
  const divisor=Math.max(1,Math.hypot(lr,fb));
  const x=(lr*Math.cos(camera.yaw)+fb*Math.sin(camera.yaw))/divisor;
  const z=(fb*Math.cos(camera.yaw)-lr*Math.sin(camera.yaw))/divisor;
  const events=[];
  const input={x,z,assist:keys.has('KeyE')||touchAssist,steady:keys.has('Space')||touchSteady};
  const steps=Math.ceil(dt/(state.physics?1/45:.045));
  for(let i=0;i<steps;i++)events.push(...step(state,dt/steps,input));
  if(state.phase==='boat')introBeat();
  for(const event of events){
    if(event==='complete'){updateHud();finish();return;}
    if(event==='surf'){wash(.13,.78,480);continue;}
    if(event==='landing')wash(.24,.79,490);
    speak(event);
  }
  if(state.time>noticeUntil&&ui.spoken.textContent)ui.spoken.textContent='';
  const shake=options.motion?0:state.shake;
  const boat=state.phase==='boat';
  if(boat){
    const eye=passengerEye(state,options.motion);
    Object.assign(camera,{x:eye.x,y:eye.y,z:eye.z,deckPitch:eye.pitch,roll:eye.roll});
  }else{
    camera.x=state.x;camera.z=state.z;camera.roll=0;camera.deckPitch=0;
    camera.y=(state.physicalY??ground(state.x,state.z))+1.66+
      (options.motion?0:Math.sin(state.time*8.6)*state.move*.018+Math.cos(state.time*31)*shake*.07);
  }
  if(options.sound)soundscape?.update(state.time,boat);
  if(state.time>statsAt){statsAt=state.time+.09;updateHud();}
  ui.arrival.hidden=state.time>=3.6;
  ui.danger.style.opacity=String(state.shake*(options.motion?.17:.52));
  renderer.render(camera,state);marker();
}
requestAnimationFrame(frame);
