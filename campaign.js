import {enableLayoutEditor} from './touch-layout.js';
import {fleet,passengerEye} from './crossing.js';
import {crossingAudio} from './crossing-audio.js';
import {createMission,step,walkingSurface,objective,onObjective,clearPath,shoreCount,ridgeCount,hitAngle,hitLife,project,boatSeconds} from './mission.js';
import {defenders} from './garrison.js';
import {sectorOrder} from './harbor-layout.js';
import {getText} from './omaha-text.js';
import {createCanvas} from './beach-fallback.js';
import {createGyro} from './gyro.js';

const ui=Object.fromEntries([...document.querySelectorAll('[id]')].map(el=>[el.id,el]));
const defaults={language:'en',quality:'auto',sound:true,sensitivity:100,gyro:'off',padding:18,stickSize:106,stickInset:7,night:false,motion:matchMedia('(prefers-reduced-motion:reduce)').matches};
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
let before=0,noticeUntil=0,openingBeat=-1,statsAt=0,lookDrag=null,stick={x:0,z:0},touchAct=false,touchSteady=false,touchFire=false,mouseFire=false;
let aimed=false,mouseAim=false,jumpPress=false,reloadPress=false,flarePress=false;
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
  ui.stick.style.setProperty('--stick-size',clamp(options.stickSize,88,145)+'px');
  ui.stick.style.setProperty('--stick-inset',clamp(options.stickInset,0,16)+'vw');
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
  camera.yaw+=horizontal*(1-.48*(state?.aim??0));camera.pitch=clamp(camera.pitch-vertical*(1-.48*(state?.aim??0)),-1.16,1.12);
}
function moveLook(dx,dy){
  const gain=(mobile?.0038:.0022)*options.sensitivity/100;turn(dx*gain,dy*gain);
}
function resetInput(){
  aimed=mouseAim=jumpPress=reloadPress=flarePress=false;keys.clear();touchAct=touchSteady=touchFire=mouseFire=false;lookDrag=null;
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
  if(back&&!back.open)back.showModal();
}
enableLayoutEditor(ui,t,()=>show(ui.layoutEditor,ui.settings));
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
  for(const arc of ui.hitCompass.children)arc.style.opacity=0;
  ui.hitCaption.hidden=true;ui.danger.style.opacity=0;
  gesture=userGesture;state=createMission();before=performance.now();openingBeat=-1;statsAt=0;
  const mission=state;
  ui.viewport.dataset.physics='loading';
  import('./physics.js').then(m=>m.createPhysics()).then(physics=>{
    if(state!==mission){physics.dispose();return;}
    mission.physics=physics;
    ui.viewport.dataset.physics='rapier';
  }).catch(()=>{if(state===mission)ui.viewport.dataset.physics='fallback';});
  const eye=passengerEye(state,options.motion);
  Object.assign(camera,{x:eye.x,y:eye.y,z:eye.z,yaw:.20,fov:63,pitch:-.050,roll:eye.roll,deckPitch:eye.pitch});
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
  ui.resultShots.textContent=String(state.shots);
  ui.resultRegroups.textContent=String(state.regroups);ui.endingText.textContent=t('endingText');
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
function heldLook(button,onChange){
  let x=0,y=0;
  bindHeld(button,e=>{x=e.clientX;y=e.clientY;onChange(true);},e=>{
    moveLook(e.clientX-x,e.clientY-y);x=e.clientX;y=e.clientY;
  },()=>onChange(false));
}
bindHeld(ui.jump,()=>{jumpPress=true;},null,()=>{});
bindHeld(ui.reload,()=>{reloadPress=true;},null,()=>{});
let aimX=0,aimY=0;
bindHeld(ui.aim,e=>{aimed=!aimed;aimX=e.clientX;aimY=e.clientY;},e=>{
  moveLook(e.clientX-aimX,e.clientY-aimY);aimX=e.clientX;aimY=e.clientY;
},()=>{});
heldLook(ui.assist,on=>{if(on&&ui.assist.dataset.flare==='true')flarePress=true;else touchAct=on;});
heldLook(ui.fire,on=>{touchFire=on;});
bindHeld(ui.steady,()=>{touchSteady=true;},null,()=>{touchSteady=false;});
ui.viewport.addEventListener('pointerdown',e=>{
  if(mode!=='play'||mobile)return;
  if(e.button===0){mouseFire=true;if(!document.pointerLockElement){gesture=true;requestLock();}}
  if(e.button===2){mouseAim=true;lookDrag=e.pointerId;lastX=e.clientX;lastY=e.clientY;}
});
ui.viewport.addEventListener('contextmenu',e=>e.preventDefault());
function endMouse(e){if(e.button===2||e.type==="pointercancel")mouseAim=false;if(e.button===0||e.type==='pointercancel')mouseFire=false;if(e.pointerId===lookDrag)lookDrag=null;}
window.addEventListener('pointerup',endMouse);window.addEventListener('pointercancel',endMouse);
window.addEventListener('blur',resetInput);
document.addEventListener('pointermove',e=>{
  if(mode!=='play'||mobile)return;
  if(document.pointerLockElement)moveLook(e.movementX,e.movementY);
  else if(e.pointerId===lookDrag){moveLook(e.clientX-lastX,e.clientY-lastY);lastX=e.clientX;lastY=e.clientY;}
});
document.addEventListener('keydown',e=>{
  if(mode!=='play')return;
  if(e.code==='Escape'){e.preventDefault();pause();return;}
  if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();
  if(!e.repeat&&e.code==='KeyX')flarePress=true;
  if(!e.repeat&&e.code==='Space')jumpPress=true;
  if(!e.repeat&&e.code==='KeyR')reloadPress=true;
  if(!e.repeat&&e.code==='KeyQ')aimed=!aimed;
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
function updateHud(){
  const s=state,p=objective(s),phase=s.phase==='done'?'won':s.phase;
  ui.act.textContent=t(phase+'Act');
  ui.objective.textContent=t(phase+'Objective');
  ui.tracking.textContent=p?t(p.label)+' · '+t('distance',{n:Math.ceil(Math.hypot(s.x-p.x,s.z-p.z))}):
    phase==='boat'?time(Math.ceil(Math.max(0,boatSeconds-s.time))):t('victoryProgress');
  const inside=onObjective(s);
  ui.actionPrompt.hidden=!inside||!!s.recover;
  if(inside)ui.actionText.textContent=t(phase==='gate'?'turnWinch':'autoCapture',
    {key:mobile?t('actButton'):'E',n:Math.floor(100*s.control)});
  if(inside&&p&&!p.seconds)ui.actionText.textContent=t('routeHint');
  if(phase==='head'&&ridgeCount(s)<2)ui.tracking.textContent=t('guardCount',{n:ridgeCount(s)})+' · '+t(p.label);
  if(inside&&phase==='head'&&ridgeCount(s)<2)ui.actionText.textContent=t('guardCount',{n:ridgeCount(s)});
  ui.actionBar.style.width=(s.control*100)+'%';
  ui.fire.hidden=!['wall','gate','head'].includes(phase);
  const signal=phase==='gate'&&inside&&!Number.isFinite(s.breachAt);
  const armed=!ui.fire.hidden;
  ui.assist.hidden=!armed||(!signal&&!s.flareCharge);
  ui.assist.dataset.flare=String(!signal);
  ui.assist.textContent=t(signal?'actButton':'flare');
  for(const button of [ui.aim,ui.reload,ui.jump,ui.steady])button.hidden=!armed;
  ui.ammo.hidden=!armed;
  ui.ammo.textContent=s.reloadUntil?t('reloading'):String(s.ammo)+' / 8';
  ui.aim.setAttribute('aria-pressed',String(armed&&(aimed||mouseAim)));
  ui.hud.dataset.aim=String(armed&&s.aim>.5);
  if(phase==='wall'&&s.waypoint>=2&&shoreCount(s)<2){
    ui.tracking.textContent=t('shoreFight',{n:shoreCount(s)});
    if(inside)ui.actionText.textContent=ui.tracking.textContent;
  }
  if(phase==='gate'&&Number.isFinite(s.breachAt)){ui.actionPrompt.hidden=false;ui.actionText.textContent=t('breachClock',{n:Math.max(0,Math.ceil(s.breachAt-s.time))});}
  ui.clock.textContent=time(s.time);ui.nerve.style.width=s.health+'%';ui.nerve.dataset.low=String(s.health<40);
  if(phase==='wall'||phase==='head'){
    ui.count.textContent=(phase==='wall'?shoreCount(s):ridgeCount(s))+' / 2';
    ui.counterLabel.textContent=t('guardsRepelled');
  }else if(phase==='boat'){
    ui.count.textContent=String(fleet.length);ui.counterLabel.textContent=t('landingCraft');
  }else{
    ui.count.textContent=s.secured+' / '+sectorOrder.length;ui.counterLabel.textContent=t('sectors');
  }
}
function marker(){
  let p=objective(state),guard=false;
  const shoreFight=state.phase==='wall'&&state.waypoint>=2&&shoreCount(state)<2;
  if(shoreFight||(state.phase==='head'&&state.waypoint>0&&ridgeCount(state)<2)){
    const troops=defenders(state);
    const alive=(shoreFight?troops.slice(0,12):troops.slice(12)).filter(a=>a.active);
    let least=Infinity;
    for(const a of alive){
      const distance=Math.hypot(a.x-state.x,a.z-state.z);
      if(distance>=least||!clearPath(state,camera,{x:a.x,y:a.y+1.05,z:a.z}))continue;
      least=distance;p={...a,label:shoreFight?'beachGuard':'ridgeGuard'};guard=true;
    }
  }
  if(!p){ui.marker.hidden=true;return;}
  const w=ui.viewport.clientWidth,h=ui.viewport.clientHeight,bearing=hitAngle(p,state.x,state.z,camera.yaw);
  const m=project({x:p.x,z:p.z,y:walkingSurface(p.x,p.z)+1.45},camera,w,h);
  const inside=!guard&&onObjective(state);
  ui.marker.hidden=inside;
  if(inside)return;
  const onScreen=m&&m.x>=28&&m.x<=w-28;
  ui.marker.style.left=(onScreen?clamp(m.x,50,w-50):bearing<0?57:w-57)+'px';
  ui.marker.style.top=(onScreen?clamp(m.y-(guard?26:0),h*.23,h*.67):h*.44)+'px';
  ui.marker.firstElementChild.textContent=onScreen?'◇':bearing<0?'◀':'▶';
  ui.marker.lastElementChild.textContent=t(p.label);
}
function flareHud(){
  const pool=ui.flareMarks.children,time=state.time-state.flareAt;
  let count=0;
  if(time>=0&&time<7){
    const w=ui.viewport.clientWidth,h=ui.viewport.clientHeight;
    for(const a of defenders(state)){
      const point={x:a.x,y:a.y+1.42,z:a.z};
      if(!a.active||Math.hypot(a.x-state.flareX,a.z-state.flareZ)>24)continue;
      const screen=project(point,camera,w,h);
      if(!screen||screen.x<20||screen.x>w-20||!clearPath(state,camera,point))continue;
      const mark=pool[count++];mark.hidden=false;
      mark.style.left=screen.x+'px';mark.style.top=(screen.y-14)+'px';
      if(count===pool.length)break;
    }
  }
  for(let i=count;i<pool.length;i++)pool[i].hidden=true;
}
function damageHud(){
  const nodes=ui.hitCompass.children,hits=state.hits;
  const newest=hits.at(-1);
  ui.hitCaption.hidden=!newest;
  for(let i=0;i<nodes.length;i++){
    const hit=hits[hits.length-1-i],arc=nodes[i];
    if(!hit){arc.style.opacity=0;continue;}
    const angle=hitAngle(hit.origin,hit.x,hit.z,camera.yaw);
    const fade=clamp((hitLife-state.time+hit.at)/.79,0,1);
    arc.style.transform='rotate('+angle+'rad)';
    arc.style.opacity=String(fade*(i===0?1:.58));
    if(i===0){
      const side=['front','right','backHit','left'][(Math.round(angle/(Math.PI*.5))+4)%4];
      ui.hitCaption.textContent=t('hitFrom',{side:t(side)});
      ui.hitCaption.style.opacity=String(fade*.96);
    }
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
  const input={x,z,yaw:camera.yaw,pitch:camera.pitch,act:keys.has('KeyE')||touchAct,fire:keys.has('KeyF')||touchFire||mouseFire,aim:aimed||mouseAim,jump:jumpPress,flare:flarePress,reload:reloadPress,steady:keys.has('ShiftLeft')||touchSteady};
  const steps=Math.ceil(dt/(state.physics?1/45:.045));
  for(let i=0;i<steps;i++){
    events.push(...step(state,dt/steps,input));input.jump=input.reload=input.flare=false;
  }
  if(steps)jumpPress=reloadPress=flarePress=false;
  state.night=options.night;camera.fov=63-21*state.aim;
  if(state.phase==='boat')introBeat();
  for(const event of events){
    if(event==='complete'){updateHud();finish();return;}
    if(event==='incoming')continue;
    if(event==='enemyFire'){
      const cue=state.projectiles.at(-1);
      if(cue&&options.sound)soundscape?.volley(Math.sin(hitAngle(cue.origin,state.x,state.z,camera.yaw)));
      continue;
    }
    if(event==='returnFire'){if(options.sound)soundscape?.reply();continue;}
    if(event==='gateTaken')wash(.41,.88,290);
    if(event==='landing')wash(.24,.79,490);
    speak(event);
  }
  if(state.time>noticeUntil&&ui.spoken.textContent)ui.spoken.textContent='';
  const shake=options.motion?0:state.shake;
  const boat=state.phase==='boat';camera.quiet=options.motion;
  if(boat){
    const eye=passengerEye(state,options.motion);
    Object.assign(camera,{x:eye.x,y:eye.y,z:eye.z,deckPitch:eye.pitch,roll:eye.roll});
  }else{
    camera.x=state.x;camera.z=state.z;camera.roll=0;camera.deckPitch=0;
    camera.y=(state.physicalY??walkingSurface(state.x,state.z))+1.66+
      (options.motion?0:Math.sin(state.time*8.6)*state.move*.018+Math.cos(state.time*31)*shake*.07);
  }
  if(state.phase==='won'&&!input.x&&!input.z&&!options.motion){
    const flag={x:11.5,z:46},k=1-Math.exp(-dt*1.65);
    camera.yaw+=hitAngle(flag,state.x,state.z,camera.yaw)*k;
    const vertical=Math.atan2(walkingSurface(flag.x,flag.z)+4.8-camera.y,Math.max(.5,Math.hypot(flag.x-state.x,flag.z-state.z)));
    camera.pitch+=(vertical-camera.pitch)*k;
  }
  if(options.sound)soundscape?.update(state.time,boat);
  if(state.time>statsAt){statsAt=state.time+.09;updateHud();}
  ui.arrival.hidden=state.time>=3.6;
  ui.danger.style.opacity=String(state.shake*(options.motion?.17:.52));
  ui.focus.dataset.answered=String(state.time-state.answerAt<.36);
  renderer.render(camera,state);marker();damageHud();flareHud();
}
requestAnimationFrame(frame);
