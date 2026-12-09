import * as T from './vendor/three.module.min.js';
import {createCanvasRenderer} from './software.js';
import {installModels} from './models.js';
import {t,setLanguage} from './i18n.js';
import {createGyro} from './gyro.js';
import {createTouchLayout} from './touch-layout.js';
import {advanceSurvival,createSurvival,waves} from './survival.js';
import {hitDrone} from './precision.js';
import {newMatch,newRound,advanceRound,endRound,isMatchOver,matchRules} from './demolition.js';
import {createWorld,createDrone,createWeapon,blocked,wallDistance,relays,spawn,bounds,obstacles,createDecoy,createCharge,createEnvironment} from './world.js';

const $=id=>document.getElementById(id);
const ui=Object.fromEntries([...document.querySelectorAll('[id]')].map(el=>[el.id,el]));
const sections=[ui.settings,ui.layoutEditor,ui.controls,ui.brief,ui.summary];
const keys=new Set(),sites=relays.slice(0,2);
const storageKey='relay-settings';
const defaults={
  lang:'en',quality:'auto',sensitivity:100,touchSensitivity:110,adsSensitivity:55,
  gyro:'off',gyroAxes:'corrected',gyroSensitivity:90,fireLook:true,invertY:false,leftHanded:false,
  adsMode:'hold',audio:true,volume:75,fov:65,damageNumbers:true,showFps:true,reducedMotion:matchMedia('(prefers-reduced-motion:reduce)').matches
};
const settings={...defaults};
try{
  const saved=JSON.parse(localStorage.getItem(storageKey)||'{}');
  for(const k of Object.keys(defaults)){
    if(typeof saved[k]===typeof defaults[k])settings[k]=saved[k];
  }
}catch{}
const controls=Object.keys(defaults).map(id=>ui[id]);
const coarse=matchMedia('(pointer:coarse)').matches;
const landscape=matchMedia('(orientation: landscape)');
let menuMode='demolition',waitingForLandscape=false;
let gyroText='gyroOff';
const gyro=createGyro({
  corrected:()=>settings.gyroAxes==='corrected',
  active:()=>state.mode==='active'&&state.touch&&(settings.gyro==='on'||(settings.gyro==='ads'&&state.ads)),
  apply:(horizontal,vertical)=>{
    const gain=settings.gyroSensitivity/100*(state.ads?settings.adsSensitivity/100:1);
    aim(horizontal*gain,vertical*gain);
  },
  status:key=>{gyroText=key;ui.gyroStatus.textContent=t(key);}
});
const weaponInfo=[
  {name:'rifle',capacity:30,reserve:180,interval:.106,reload:1.23,damage:24,spread:.012},
  {name:'sidearm',capacity:12,reserve:84,interval:.237,reload:.83,damage:43,spread:.007}
];
const state={
  mode:'title',touch:coarse,gameMode:'demolition',survival:null,player:new T.Vector3(),yaw:0,pitch:0,vertical:0,
  match:newMatch(),round:null,hp:100,elapsed:0,kills:0,selected:0,shots:0,hits:0,weapon:[],
  noticeTime:0,noticeKey:'',noticeParams:{},recoil:0,muzzle:0,hurt:0,hitmark:0,blast:0,movePhase:0,
  nextHud:0,nextPath:0,nextHistory:0,stickX:0,stickZ:0,shooting:false,interacting:false,ads:false,inspected:false
};
let renderer,camera,world,weapon,drones=[],bolts=[],sparks=[],trace,charge,decoy;
let previousTime=0,fpsTime=0,frames=0,measuredFPS=0,autoScale=1,autoClock=0;
let audioContext,sample;
let lockVersion=0, lockHelp=false, pauseReason='pausedHint';
const flat=new T.Vector3(),direction=new T.Vector3(),point=new T.Vector3(),endPoint=new T.Vector3(),shotOrigin=new T.Vector3();
const projection=new T.Vector3(),muzzlePoint=new T.Vector3(),aimOffset=new T.Vector3();
const move=new T.Vector2();
const mapContext=ui.map.getContext('2d');
const tracerPositions=new Float32Array(6);
const style={
  auto:{dpr:1.35,rain:270,pixels:2700000,shadows:0},
  high:{dpr:1.9,rain:420,pixels:4200000,shadows:1536},
  ultra:{dpr:2.25,rain:650,pixels:5750000,shadows:2048},
  balanced:{dpr:1.25,rain:220,pixels:2700000,shadows:0},
  fast:{dpr:.87,rain:40,pixels:1900000,shadows:0}
};
let shadowSize=0;
const touchLayout=createTouchLayout(ui,{t,mirrored:()=>settings.leftHanded,show});

function saveSettings(){
  try{localStorage.setItem(storageKey,JSON.stringify(settings));}catch{}
}
function applySettings(){
  for(const input of controls){
    const value=settings[input.id];
    if(input instanceof HTMLSelectElement){
      if(!Array.from(input.options).some(o=>o.value===value))settings[input.id]=defaults[input.id];
      input.value=settings[input.id];
    }else if(input.type==='checkbox')input.checked=value;
    else{
      input.value=String(value);settings[input.id]=Number(input.value);
      input.nextElementSibling.value=input.value+(input.id==='fov'?'°':'%');
    }
  }
  setLanguage(settings.lang);
  ui.gyroStatus.textContent=t(gyroText);
  ui.pauseHint.textContent=t(pauseReason);
  ui.fps.hidden=!settings.showFps;
  ui.fps.title=renderer?t(renderer.isSoftware?'software':'hardware'):'';
  touchLayout.refresh();
  ui.app.dataset.lowMotion=String(settings.reducedMotion);
  if(state.noticeTime>0)ui.notice.textContent=t(state.noticeKey,state.noticeParams);
  if(state.round){updateHud();if(state.mode==='ended')updateResult();}
  syncMenu();
}
for(const el of controls){
  el.addEventListener('input',async()=>{
    const k=el.id,value=el.type==='checkbox'?el.checked:el.type==='range'?Number(el.value):el.value;
    settings[k]=value;
    if(k==='gyro'){
      if(value==='off'){gyro.stop();gyroText='gyroOff';}
      else{
        const result=await gyro.enable({gesture:true});
        if(result==='denied'||result==='unavailable')settings.gyro='off';
      }
    }
    if(k==='quality'){autoScale=1;resize();}
    applySettings();saveSettings();
  });
}
for(const button of document.querySelectorAll('[data-tab]')){
  button.addEventListener('click',()=>{
    for(const other of document.querySelectorAll('[data-tab]')){
      const selected=other===button;
      other.setAttribute('aria-pressed',String(selected));ui[other.dataset.tab].hidden=!selected;
    }
  });
}
ui.resetSettings.addEventListener('click',()=>{
  Object.assign(settings,defaults);gyro.stop();gyroText='gyroOff';autoScale=1;resize();applySettings();saveSettings();
});
ui.fullscreen.addEventListener('click',async()=>{
  ui.displayStatus.textContent='';
  try{
    if(document.fullscreenElement){await document.exitFullscreen();return;}
    if(!ui.app.requestFullscreen)throw new Error();
    await ui.app.requestFullscreen();
  }catch{ui.displayStatus.textContent=t('fullscreenUnavailable');}
});
function resize(){
  if(!renderer)return;
  const w=Math.max(1,ui.viewport.clientWidth),h=Math.max(1,ui.viewport.clientHeight);
  const preset=style[settings.quality];

  const density=Math.min(
    devicePixelRatio*(settings.quality==='fast'?.78:1),
    preset.dpr,
    Math.sqrt(preset.pixels/(w*h))
  )*(settings.quality==='auto'?autoScale:1);
  if(!renderer.isSoftware&&world){
    world.weather.visible=settings.quality==='ultra'||settings.quality==='high';
    if(shadowSize!==preset.shadows){
      shadowSize=preset.shadows;
      renderer.shadowMap.enabled=shadowSize>0;world.key.castShadow=shadowSize>0;
      renderer.shadowMap.type=T.PCFShadowMap;
      if(shadowSize){
        world.key.shadow.map?.dispose();world.key.shadow.map=null;
        world.key.shadow.mapSize.set(shadowSize,shadowSize);
      }
      world.scene.traverse(object=>{if(object.isMesh&&object.material)object.material.needsUpdate=true;});
    }
  }
  renderer.setPixelRatio(density);
  renderer.setSize(w,h,false);
  camera.aspect=w/h;camera.updateProjectionMatrix();
}
function init(){
  if(renderer)return;
  try{
    renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
  }catch{
    renderer=createCanvasRenderer();
  }
  shadowSize=0;
  renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.21;
  ui.fps.title=t(renderer.isSoftware?'software':'hardware');
  renderer.domElement.addEventListener('webglcontextlost',e=>{
    e.preventDefault();pause('contextLost');
  });
  renderer.domElement.addEventListener('webglcontextrestored',()=>{pauseReason='contextRestored';ui.pauseHint.textContent=t(pauseReason);resize();});
  ui.viewport.append(renderer.domElement);
  world=createWorld();
  if(!renderer.isSoftware){
    try{createEnvironment(renderer,world.scene);}catch(error){console.warn('Environment lighting unavailable.',error);}
  }
  camera=new T.PerspectiveCamera(settings.fov,1,.045,155);camera.rotation.order='YXZ';world.scene.add(camera);
  weapon=createWeapon(camera);charge=createCharge(world.scene);decoy=createDecoy(world.scene);
  for(const type of [0,0,0,0,0,0,1,1,1,1,2,2,2])drones.push(createDrone(world.scene,type));
  const warm=new T.MeshBasicMaterial({color:0xff8c58});
  const cool=new T.MeshBasicMaterial({color:0x63ffe2});
  const star=new T.IcosahedronGeometry(1,0);
  for(let i=0;i<24;i++){
    const mesh=new T.Mesh(star,warm);mesh.scale.set(.052,.052,.33);mesh.visible=false;world.scene.add(mesh);
    bolts.push({mesh,velocity:new T.Vector3(),life:0});
  }
  for(let i=0;i<42;i++){
    const mesh=new T.Mesh(star,i%3?warm:cool);mesh.visible=false;world.scene.add(mesh);
    sparks.push({mesh,velocity:new T.Vector3(),life:0});
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(tracerPositions,3));
  trace=new T.Line(g,new T.LineBasicMaterial({color:0x99ffe9,transparent:true,opacity:.72}));
  trace.frustumCulled=false;trace.visible=false;world.scene.add(trace);
  resize();
  if(!renderer.isSoftware)installModels(world,weapon,drones).catch(error=>console.warn('Unable to load model slots.',error));
  requestAnimationFrame(loop);
}
function setScreen(mode){
  state.mode=mode;ui.app.dataset.screen=mode==='title'?'title':'game';ui.hud.hidden=mode==='title';
}
function show(section){
  for(const item of sections)item.hidden=item!==section;
  ui.modal.querySelector('.close').hidden=section===ui.brief||section===ui.summary;
  if(!ui.modal.open)ui.modal.showModal();
  ui.modal.scrollTop=0;
}
function hide(){if(ui.modal.open)ui.modal.close();}
function timeString(value){
  const whole=Math.floor(Math.max(0,value));
  return String(Math.floor(whole/60)).padStart(2,'0')+':'+String(whole%60).padStart(2,'0');
}
function bestTime(mode=menuMode){
  const storage=mode==='survival'?'relay-survival-best':'relay-demolition-best';
  try{
    const best=Number(localStorage.getItem(storage));
    if(mode===menuMode){
      ui.best.hidden=!(best>0);
      if(best>0)ui.best.textContent=t(mode==='survival'?'bestSurvival':'bestMatch',{time:timeString(best)});
    }
    return best;
  }catch{return 0;}
}
function syncMenu(){
  const survival=menuMode==='survival';
  ui.start.textContent=t(survival?'playSurvival':'play');
  ui.modeBadge.textContent=t(survival?'modeSurvival':'modeDemolition').toUpperCase();
  ui.title.querySelector('p').textContent=t(survival?'survivalIntro':'intro');
  ui.modeSummary.textContent=t(survival?'survivalWaves':'bestThree');
  for(const button of ui.gameModes.querySelectorAll('button')){
    button.setAttribute('aria-pressed',String(button.dataset.gameMode===menuMode));
  }
  bestTime();
}
for(const button of ui.gameModes.querySelectorAll('button')){
  button.addEventListener('click',()=>{menuMode=button.dataset.gameMode;syncMenu();});
}
applySettings();
function updateInput(){
  ui.app.dataset.input=state.touch?'touch':'keyboard';
  ui.touch.hidden=!state.touch;
  touchLayout.refresh();
}
function resetInput(){
  keys.clear();
  state.shooting=false;state.ads=false;state.interacting=false;drag=null;
  for(const release of touchReleases)release();
  ui.touchADS.setAttribute('aria-pressed','false');
  state.stickX=state.stickZ=0;
  ui.stick.firstElementChild.style.transform='';
}
function resumeAudio(){
  if(!settings.audio)return;
  try{
    if(!audioContext){
      audioContext=new AudioContext();
      sample=audioContext.createBuffer(1,Math.floor(audioContext.sampleRate*.3),audioContext.sampleRate);
      const output=sample.getChannelData(0);
      for(let i=0;i<output.length;i++)output[i]=Math.random()*2-1;
    }
    if(audioContext.state==='suspended')audioContext.resume().catch(()=>{});
  }catch{}
}
function tone(freq,target,duration,volume,type='sine'){
  if(!settings.audio||!settings.volume||!audioContext||audioContext.state!=='running')return;
  const at=audioContext.currentTime;
  const oscillator=audioContext.createOscillator(), gain=audioContext.createGain();
  oscillator.type=type;oscillator.frequency.setValueAtTime(freq,at);oscillator.frequency.exponentialRampToValueAtTime(target,at+duration);
  gain.gain.setValueAtTime(Math.max(.00011,volume*settings.volume/100),at);gain.gain.exponentialRampToValueAtTime(.0001,at+duration);
  oscillator.connect(gain).connect(audioContext.destination);oscillator.start();oscillator.stop(at+duration);
}
function gunSound(){
  if(!settings.audio||!settings.volume||!audioContext||audioContext.state!=='running')return;
  const at=audioContext.currentTime;
  const src=audioContext.createBufferSource(), f=audioContext.createBiquadFilter(), gain=audioContext.createGain();
  src.buffer=sample;f.type='lowpass';f.frequency.setValueAtTime(state.selected?2500:1900,at);f.frequency.exponentialRampToValueAtTime(310,at+.13);
  gain.gain.setValueAtTime(Math.max(.00011,.26*settings.volume/100),at);gain.gain.exponentialRampToValueAtTime(.001,at+.15);
  src.connect(f).connect(gain).connect(audioContext.destination);src.start();src.stop(at+.16);
  tone(state.selected?150:110,41,.12,.13,'triangle');
}
function notify(key,seconds=3,params={}){
  state.noticeKey=key;state.noticeParams=params;state.noticeTime=seconds;
  ui.notice.textContent=t(key,params);
}
function tryLock(){
  if(state.touch||!renderer?.domElement.requestPointerLock)return;
  const version=++lockVersion;
  try{
    const request=renderer.domElement.requestPointerLock();
    request?.catch(()=>{if(state.mode==='active'&&version===lockVersion)lockFallback();});
  }catch{lockFallback();}
}
function lockFallback(){
  if(lockHelp)return;
  lockHelp=true;notify('pointerHelp',4);
}
function leaveLock(){
  lockVersion++;
  if(document.pointerLockElement)document.exitPointerLock();
}
function setActive(){
  hide();setScreen('active');updateInput();resumeAudio();
  if(state.touch&&settings.gyro!=='off')gyro.enable({gesture:true});
  tryLock();
}
function start(event){
  if(state.mode!=='title'||waitingForLandscape)return;
  state.touch=event?.pointerType==='touch'||(event?.pointerType!=='mouse'&&coarse);
  queueMatch(menuMode);
}
function queueMatch(mode){
  state.gameMode=mode;
  if(state.touch&&!landscape.matches){
    if(waitingForLandscape)return;
    waitingForLandscape=true;
    resumeAudio();
    if(settings.gyro!=='off')gyro.enable({gesture:true});
    ui.rotateGate.showModal();
    return;
  }
  beginMatch();
}
function cancelRotate(){
  waitingForLandscape=false;
  if(ui.rotateGate.open)ui.rotateGate.close();
}
function checkRotation(){
  if(!waitingForLandscape||!landscape.matches)return;
  cancelRotate();beginMatch();
}
landscape.addEventListener('change',checkRotation);
window.addEventListener('resize',checkRotation);
ui.rotateCancel.addEventListener('click',cancelRotate);
ui.rotateGate.addEventListener('cancel',event=>{event.preventDefault();cancelRotate();});
function beginMatch(){
  ui.startup.textContent='';
  try{init();}catch(error){
    renderer?.dispose();renderer?.domElement.remove();renderer=null;
    console.error(error);ui.startup.textContent=t('startupError');return;
  }
  state.match=newMatch();
  state.survival=state.gameMode==='survival'?createSurvival():null;
  beginRound();
}
function beginRound(){
  state.round=newRound(state.match,sites);
  Object.assign(state,{
    yaw:0,pitch:0,vertical:0,hp:100,elapsed:0,kills:0,selected:0,shots:0,hits:0,
    noticeTime:0,recoil:0,muzzle:0,hurt:0,hitmark:0,blast:0,movePhase:0,
    nextHud:0,nextPath:0,nextHistory:0
  });
  state.player.set(spawn.x,1.64,state.round.attack?spawn.z:-31);
  if(!state.round.attack)state.yaw=Math.PI;
  state.weapon=weaponInfo.map(i=>({rounds:i.capacity,reserve:i.reserve,reload:0,cooldown:0}));
  for(const m of drones)deactivate(m);
  for(const p of [...bolts,...sparks]){p.life=0;p.mesh.visible=false;}
  charge.group.visible=false;decoy.group.visible=false;decoy.history=[];decoy.route=[];decoy.time=0;decoy.cooldown=0;
  resetInput();lockHelp=false;fpsTime=0;frames=0;previousTime=0;
  setActive();
  if(state.survival)startSurvivalWave();
  else{
    spawnInitial();
    notify(state.round.attack?'attackBrief':'defenseBrief',4.8);
  }
  updateHud();movePlayer(0);render(0);
  ui.blast.style.opacity='0';
}
function pause(key='pausedHint'){
  if(state.mode!=='active')return;
  setScreen('paused');resetInput();leaveLock();pauseReason=key;ui.pauseHint.textContent=t(key);show(ui.brief);
}
function goHome(){
  setScreen('title');resetInput();leaveLock();hide();syncMenu();ui.start.focus();
}
function updateResult(){
  const match=state.match,round=state.round,over=isMatchOver(match);
  if(state.survival){
    const accuracy=state.shots?Math.round(state.hits/state.shots*100):0;
    ui.resultHeading.textContent=t(round.outcome?'survivalWon':'survivalLost');
    ui.resultDetail.textContent=t(round.reason)+' '+t('survivalStats',{
      cleared:state.survival.cleared,total:waves.length,kills:state.kills,accuracy,time:timeString(state.elapsed)
    });
    ui.retry.textContent=t('replay');return;
  }
  const key=over?(round.outcome?'matchWin':'matchLoss'):(round.outcome?'roundWin':'roundLoss');
  ui.resultHeading.textContent=t(key);
  const acc=match.shots?Math.round(match.hits/match.shots*100):0;
  ui.resultDetail.textContent=t(round.reason)+' '+t('stat',{score:match.player+'–'+match.drones,kills:match.kills,accuracy:acc});
  ui.retry.textContent=t(over?'replay':'nextRound');
}
function finish(){
  if(state.mode!=='active'||state.round?.phase!=='done')return;
  setScreen('ended');resetInput();leaveLock();
  const round=state.round,match=state.match;
  if(round.outcome)match.player++;else match.drones++;
  match.kills+=state.kills;match.shots+=state.shots;match.hits+=state.hits;match.time+=state.elapsed;
  if(round.outcome&&(state.survival||isMatchOver(match))){
    const model=state.gameMode,best=bestTime(model);
    const key=model==='survival'?'relay-survival-best':'relay-demolition-best';
    try{if(!best||match.time<best)localStorage.setItem(key,String(match.time));}catch{}
  }
  if(round.reason==='detonated'){
    const {x,z}=round.chosen;
    point.set(x,.64,z);spark(point,42,2.75);charge.ring.visible=true;
    state.blast=settings.reducedMotion?.16:.81;
    tone(106,22,1.05,.28,'triangle');
  }else if(round.outcome)tone(420,880,.44,.12,'triangle');
  else tone(230,56,.55,.15,'triangle');
  updateHud();updateResult();show(ui.summary);
}
ui.start.addEventListener('click',start);
ui.retry.addEventListener('click',()=>{
  if(state.survival||isMatchOver(state.match)){queueMatch(state.gameMode);return;}
  state.match.round++;beginRound();
});
ui.gear.addEventListener('click',()=>show(ui.settings));
ui.help.addEventListener('click',()=>show(ui.controls));
ui.pauseSettings.addEventListener('click',()=>show(ui.settings));
ui.resume.addEventListener('click',setActive);
ui.home.addEventListener('click',goHome);
ui.exit.addEventListener('click',goHome);
ui.modal.addEventListener('close',()=>{
  if(ui.modal.open)return;
  if(state.mode==='paused')show(ui.brief);
  if(state.mode==='ended')show(ui.summary);
});
ui.modal.querySelector('.close').addEventListener('click',event=>{
  if(ui.layoutEditor.hidden)return;
  event.preventDefault();touchLayout.close();
});
ui.modal.addEventListener('cancel',event=>{
  if(!ui.layoutEditor.hidden){event.preventDefault();touchLayout.close();return;}
  if(state.mode==='paused'&&!ui.brief.hidden){event.preventDefault();setActive();}
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
window.addEventListener('blur',()=>pause());
window.addEventListener('resize',resize);
document.addEventListener('pointerlockchange',()=>{
  if(state.touch||document.pointerLockElement)return;
  state.shooting=false;state.ads=false;
  if(state.mode==='active'&&!lockHelp)pause();
});
document.addEventListener('pointerlockerror',()=>{if(state.mode==='active')lockFallback();});
function aim(horizontal,vertical){
  state.yaw-=horizontal;
  state.pitch=T.MathUtils.clamp(state.pitch-vertical*(settings.invertY?-1:1),-1.48,1.48);
}
function look(dx,dy){
  const percent=state.touch?settings.touchSensitivity:settings.sensitivity;
  const sense=(state.touch?.0046:.00215)*percent/100*(state.ads?settings.adsSensitivity/100:1);
  aim(dx*sense,dy*sense);
}
let drag=null,lastX=0,lastY=0,fireX=0,fireY=0;
const touchReleases=[];
ui.viewport.addEventListener('pointerdown',e=>{
  if(state.mode!=='active'||state.touch)return;
  if(e.button===0){
    state.shooting=true;
    if(!document.pointerLockElement&&!lockHelp)tryLock();
  }
  if(e.button===2){
    state.ads=settings.adsMode==='toggle'?!state.ads:true;
    if(!document.pointerLockElement)drag={id:e.pointerId,x:e.clientX,y:e.clientY};
  }
});
ui.viewport.addEventListener('dblclick',()=>{if(state.mode==='active'&&!state.touch)tryLock();});
window.addEventListener('pointerup',e=>{
  if(state.touch||e.pointerType==='touch')return;
  if(e.button===0)state.shooting=false;
  if(e.button===2){if(settings.adsMode==='hold')state.ads=false;drag=null;}
});
ui.viewport.addEventListener('contextmenu',e=>{if(state.mode!=='title')e.preventDefault();});
document.addEventListener('pointermove',e=>{
  if(state.mode!=='active'||state.touch)return;
  if(document.pointerLockElement)look(e.movementX,e.movementY);
  else if(drag?.id===e.pointerId){
    look(e.clientX-drag.x,e.clientY-drag.y);drag.x=e.clientX;drag.y=e.clientY;
  }
});
document.addEventListener('keydown',e=>{
  if(e.code==='Escape'&&state.mode==='active'){pause();return;}
  if(state.mode!=='active')return;
  if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight'].includes(e.code))e.preventDefault();
  keys.add(e.code);
  if(!e.repeat){
    if(e.code==='KeyR')reload();
    if(e.code==='KeyQ')swap();
    if(e.code==='Space')jump();
    if(e.code==='KeyX')useEcho();
  }
});
document.addEventListener('keyup',e=>keys.delete(e.code));
function updateStick(e){
  const rect=ui.stick.getBoundingClientRect();
  const dx=e.clientX-rect.left-rect.width*.5,dy=e.clientY-rect.top-rect.height*.5;
  const range=rect.width*.34;
  const scale=Math.max(range,Math.hypot(dx,dy));
  state.stickX=dx/scale;state.stickZ=dy/scale;
  ui.stick.firstElementChild.style.transform='translate('+state.stickX*range+'px,'+state.stickZ*range+'px)';
}
function bindTouch(el,start,move,end){
  let pointer=null;
  function release(){
    if(pointer===null)return;
    const id=pointer;
    pointer=null;
    if(el.hasPointerCapture(id))el.releasePointerCapture(id);
    end();
  }
  touchReleases.push(release);
  el.addEventListener('pointerdown',event=>{
    if(pointer!==null||state.mode!=='active'||!state.touch||event.button!==0)return;
    event.preventDefault();
    el.setPointerCapture(event.pointerId);
    pointer=event.pointerId;
    start(event);
  });
  if(move)el.addEventListener('pointermove',event=>{
    if(event.pointerId===pointer&&state.mode==='active')move(event);
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture']){
    el.addEventListener(type,event=>{if(event.pointerId===pointer)release();});
  }
}
function bindAction(el,action){
  el.addEventListener('pointerdown',event=>{
    if(state.mode!=='active'||!state.touch||el.disabled||event.button!==0)return;
    event.preventDefault();
    action();
  });
  el.addEventListener('click',event=>{
    // Touch secondary pointers may not generate click. Keyboard activation still does.
    if(state.mode==='active'&&!el.disabled&&(!state.touch||event.detail===0))action();
  });
}
bindTouch(ui.stick,updateStick,updateStick,()=>{
  state.stickX=state.stickZ=0;ui.stick.firstElementChild.style.transform='';
});
bindTouch(ui.tilt,event=>{lastX=event.clientX;lastY=event.clientY;},event=>{
  look(event.clientX-lastX,event.clientY-lastY);lastX=event.clientX;lastY=event.clientY;
},()=>{});
bindTouch(ui.fire,event=>{
  fireX=event.clientX;fireY=event.clientY;state.shooting=true;fire();
},event=>{
  if(settings.fireLook)look(event.clientX-fireX,event.clientY-fireY);
  fireX=event.clientX;fireY=event.clientY;
},()=>{state.shooting=false;});
bindTouch(ui.touchAction,()=>{state.interacting=true;},null,()=>{state.interacting=false;});
bindAction(ui.touchADS,()=>{
  state.ads=!state.ads;ui.touchADS.setAttribute('aria-pressed',String(state.ads));
});
bindAction(ui.touchEcho,useEcho);
bindAction(ui.touchReload,reload);
bindAction(ui.touchSwap,swap);
bindAction(ui.touchJump,jump);
bindAction(ui.pause,()=>pause());
function jump(){if(state.mode==='active'&&state.player.y<=1.641)state.vertical=5.3;}
function swap(){
  if(state.mode!=='active')return;
  state.weapon[state.selected].reload=0;state.selected=1-state.selected;
  state.muzzle=0;state.recoil=.27;tone(440,260,.09,.066,'triangle');updateAmmo();
}
function reload(){
  if(state.mode!=='active')return;
  const gun=state.weapon[state.selected],info=weaponInfo[state.selected];
  if(gun.reload||gun.rounds>=info.capacity||gun.reserve===0)return;
  gun.reload=info.reload;tone(170,590,.14,.075,'triangle');updateAmmo();
}
function deactivate(enemy){
  enemy.active=false;enemy.group.visible=false;enemy.shadow.visible=false;
}
function spawnEnemy(type,x,z){
  const d=drones.find(e=>!e.active&&e.type===type);
  if(!d)return null;
  Object.assign(d,{active:true,hp:[67,56,148][type],wait:.85+Math.random()*.85,stagger:0,phase:Math.random()*7});
  d.group.position.set(x,1.08,z);d.group.visible=true;d.shadow.visible=true;
  return d;
}
function spawnWave(site,pattern){
  const candidates=[],p=state.player;
  for(let dz=-15;dz<=15;dz+=2.5)for(let dx=-15;dx<=15;dx+=2.5){
    const x=site.x+dx,z=site.z+dz;
    const radius=Math.hypot(dx,dz),playerDistance=Math.hypot(x-p.x,z-p.z);
    if(radius>6&&radius<16&&playerDistance>8&&!blocked(x,z,.85))candidates.push({x,z,radius});
  }
  candidates.sort((a,b)=>Math.abs(a.radius-9)-Math.abs(b.radius-9));
  const picked=[];
  for(const type of pattern){
    const pos=candidates.find(p=>picked.every(prev=>Math.hypot(p.x-prev.x,p.z-prev.z)>4.5));
    if(!pos)break;
    const d=spawnEnemy(type,pos.x,pos.z);
    if(d){d.wait+=1.25;picked.push(pos);}
  }
  return picked.length;
}
function spawnInitial(){
  const r=state.round;
  if(r.attack){
    const patrol=spawnEnemy(0,-12,21);
    if(patrol)patrol.wait=5;
    spawnEnemy(0,14,-13);
  }else spawnWave(r.chosen,[0,1]);
}
function activeSite(){
  const p=state.player;
  return sites.find(site=>Math.hypot(p.x-site.x,p.z-site.z)<2.85)??null;
}
function startSurvivalWave(){
  const run=state.survival;
  const pattern=waves[run.wave];
  let spawned=spawnWave(state.player,pattern);
  if(spawned===0)spawned=spawnWave(sites[run.wave%sites.length],pattern);
  notify('waveIncoming',2.75,{wave:run.wave+1});
  if(spawned===0){
    run.outcome=false;endRound(state.round,false,'outOfTime');finish();
  }
}
function updateSurvival(dt){
  const remaining=drones.reduce((count,enemy)=>count+Number(enemy.active),0);
  const event=advanceSurvival(state.survival,dt,remaining);
  if(event==='resupply'){
    state.hp=Math.min(100,state.hp+28);
    state.weapon.forEach((gun,i)=>{
      const data=weaponInfo[i];
      const need=data.capacity-gun.rounds;
      gun.reserve=Math.min(data.reserve,Math.max(0,gun.reserve-need)+Math.round(data.reserve*.36));
      gun.rounds=data.capacity;gun.reload=0;
    });
    notify('resupplied',3.5);tone(410,590,.3,.077,'triangle');
  }else if(event==='spawn')startSurvivalWave();
  else if(event==='complete'){endRound(state.round,true,'allWaves');finish();}
}
function updateMission(dt){
  if(state.survival){updateSurvival(dt);return;}
  const r=state.round;
  const near=activeSite();
  const holding=state.interacting||keys.has('KeyE');
  const droneDisarming=r.planted&&r.attack&&drones.some(d=>{
    const q=d.group.position;
    return d.active&&d.type===1&&d.stagger<=0&&Math.hypot(r.chosen.x-q.x,r.chosen.z-q.z)<1.55;
  });
  const event=advanceRound(r,dt,{near,holding,droneDisarming});
  if(event==='planted'){
    const site=r.chosen;
    charge.group.position.set(site.x,0,site.z);charge.group.visible=true;
    for(const d of drones)if(d.active&&Math.hypot(d.group.position.x-site.x,d.group.position.z-site.z)>25)deactivate(d);
    spawnWave(site,r.attack?(state.match.round===2?[0,1,2]:[0,1,1]):[0,0,1]);
    state.nextPath=0;charge.nextBeep=state.elapsed;
    if(r.attack){
      state.hp=Math.min(100,state.hp+22);
      state.weapon[0].reserve=Math.min(weaponInfo[0].reserve,state.weapon[0].reserve+30);
    }
    notify(r.attack?'chargePlanted':'enemyCharge',3,{site:site.name});
  }
  if(event==='ended')finish();
  if(r.planted&&r.phase==='live'&&state.elapsed>=charge.nextBeep){
    tone(820,540,.08,r.fuse<6?.089:.048,'triangle');
    charge.nextBeep=state.elapsed+(r.fuse<6?.32:r.fuse<13?.67:1.12);
  }
}
function useEcho(){
  if(state.mode!=='active'||decoy.cooldown>0)return;
  const path=decoy.history;
  if(path.length<6||!path.some(p=>Math.hypot(p.x-path[0].x,p.z-path[0].z)>1.3)){
    notify('echoNeeds',1.7);return;
  }
  decoy.route=path.slice();decoy.time=0;decoy.cooldown=20;decoy.group.visible=true;
  const first=path[0];decoy.group.position.set(first.x,0,first.z);
  tone(392,890,.24,.083,'triangle');notify('echoOut',2);
}
function updateEcho(dt){
  if(state.elapsed>=state.nextHistory){
    state.nextHistory=state.elapsed+.11;
    decoy.history.push({x:state.player.x,z:state.player.z,yaw:state.yaw});
    if(decoy.history.length>42)decoy.history.shift();
  }
  decoy.cooldown=Math.max(0,decoy.cooldown-dt);
  if(!decoy.group.visible)return;
  decoy.time+=dt;
  const frame=Math.min(decoy.route.length-1,decoy.time*11.4);
  const current=decoy.route[Math.floor(frame)],next=decoy.route[Math.min(Math.ceil(frame),decoy.route.length-1)];
  const mix=frame%1;
  decoy.group.position.set(T.MathUtils.lerp(current.x,next.x,mix),0,T.MathUtils.lerp(current.z,next.z,mix));
  decoy.group.rotation.y=current.yaw+Math.PI;
  decoy.material.opacity=.27+Math.sin(state.elapsed*28)*.066;
  if(decoy.time>decoy.route.length/11.4+1.1)decoy.group.visible=false;
}
const nav={minX:-22,minZ:-40,width:45,height:75};
const fields=new Int16Array(nav.width*nav.height);
const navPass=new Uint8Array(fields.length);
const navQueue=new Int16Array(fields.length);
const neighbors=[[-1,0],[1,0],[0,-1],[0,1]];
for(let j=0;j<nav.height;j++)for(let i=0;i<nav.width;i++){
  navPass[j*nav.width+i]=Number(!blocked(i+nav.minX,j+nav.minZ,.7));
}
function cell(x,z){
  const i=Math.round(x)-nav.minX,j=Math.round(z)-nav.minZ;
  return i>=0&&i<nav.width&&j>=0&&j<nav.height?j*nav.width+i:-1;
}
function updateNav(target=state.player){
  fields.fill(-1);
  let root=cell(target.x,target.z);
  if(!navPass[root]){
    for(const [x,z] of neighbors){
      const next=cell(target.x+x,target.z+z);
      if(navPass[next]){root=next;break;}
    }
  }
  if(root<0)return;
  let tail=1;navQueue[0]=root;fields[root]=0;
  for(let head=0;head<tail;head++){
    const id=navQueue[head],i=id%nav.width,j=Math.floor(id/nav.width);
    for(const [di,dj] of neighbors){
      const x=i+di,z=j+dj,next=z*nav.width+x;
      if(x<0||x>=nav.width||z<0||z>=nav.height||!navPass[next]||fields[next]>=0)continue;
      fields[next]=fields[id]+1;navQueue[tail++]=next;
    }
  }
}
function hurt(amount){
  if(state.mode!=='active')return;
  state.hp=Math.max(0,state.hp-amount);state.hurt=.86;
  tone(114,47,.16,.074,'sawtooth');
  if(state.hp<=0){
    if(state.survival)state.survival.outcome=false;
    endRound(state.round,false,'down');finish();
  }
}
function shootBot(enemy,target){
  const bolt=bolts.find(p=>p.life<=0);
  if(!bolt)return;
  point.copy(enemy.group.position);point.y+=.19;
  direction.copy(target).sub(point).normalize();
  point.addScaledVector(direction,.83);
  bolt.mesh.position.copy(point);
  bolt.velocity.copy(direction).multiplyScalar(enemy.type===2?14:11.5);
  bolt.mesh.lookAt(endPoint.copy(point).add(direction));bolt.mesh.visible=true;
  bolt.life=2.3;bolt.damage=enemy.type===2?10:6;
  tone(enemy.type===2?173:235,90,.18,.039,'triangle');
}
function updateDrones(dt){
  const p=state.player,r=state.round;
  const defusing=r.planted&&r.attack;
  if(state.nextPath<=state.elapsed){updateNav(defusing?r.chosen:p);state.nextPath=state.elapsed+.44;}
  for(const d of drones){
    if(!d.active||state.mode!=='active')continue;
    const q=d.group.position;
    const ghost=decoy.group.position;
    const ghostDistance=decoy.group.visible?Math.hypot(q.x-ghost.x,q.z-ghost.z):Infinity;
    const ghostSight=ghostDistance<15&&wallDistance(q,flat.set(ghost.x-q.x,0,ghost.z-q.z).normalize(),ghostDistance)>=ghostDistance-.1;
    const engineer=defusing&&d.type===1&&!ghostSight;
    const target=ghostSight?ghost:engineer?r.chosen:p;
    const x=target.x-q.x,z=target.z-q.z,dist=Math.hypot(x,z);
    const horizontal=flat.set(x,0,z).normalize();
    const sight=wallDistance(q,horizontal,dist)>=dist-.1;
    const ranged=d.type!==1;
    let dx=horizontal.x,dz=horizontal.z;
    if(!sight&&!ghostSight){
      const id=cell(q.x,q.z);
      let opt=id,current=fields[id]<0?9999:fields[id];
      for(const [ax,az] of neighbors){
        const n=cell(q.x+ax,q.z+az);
        if(n>=0&&fields[n]>=0&&fields[n]<current){opt=n;current=fields[n];}
      }
      if(opt>=0&&opt!==id){
        flat.set(opt%nav.width+nav.minX-q.x,0,Math.floor(opt/nav.width)+nav.minZ-q.z).normalize();
        dx=flat.x;dz=flat.z;
      }
    }else if(ranged&&dist<10){
      const side=Math.sin(state.elapsed*.8+d.phase);
      const advance=dist<4.2?-.74:.11;
      dx=horizontal.x*advance-horizontal.z*side*.62;
      dz=horizontal.z*advance+horizontal.x*side*.62;
    }
    if(!(engineer&&dist<1.25)){
      for(const other of drones){
        if(other===d||!other.active)continue;
        const sx=q.x-other.group.position.x,sz=q.z-other.group.position.z,dist2=sx*sx+sz*sz;
        if(dist2>.002&&dist2<1.65){dx+=sx*.58;dz+=sz*.58;}
      }
      if(dist>1.05||ranged){
        const step=[2.15,3.65,1.67][d.type]*dt*(d.stagger>0?.44:1);
        if(!blocked(q.x+dx*step,q.z,.62))q.x+=dx*step;
        if(!blocked(q.x,q.z+dz*step,.62))q.z+=dz*step;
      }
    }
    d.group.rotation.y=Math.atan2(sight?x:dx,sight?z:dz);
    q.y=1.07+(d.type===2?.22:0)+Math.sin(state.elapsed*5+d.phase)*.088;
    d.limbs.forEach((l,i)=>{l.rotation.x=Math.sin(state.elapsed*10+d.phase+i*Math.PI)*.14;});
    d.mixer?.update(dt);d.shadow.position.set(q.x,.021,q.z);
    d.wait-=dt;d.stagger=Math.max(0,d.stagger-dt);
    if(d.wait>0||!sight||engineer||d.stagger>0)continue;
    if(ranged&&dist<25){
      endPoint.set(target.x,ghostSight?1.2:p.y-.16,target.z);
      shootBot(d,endPoint);d.wait=(d.type===2?1.31:1.72)+Math.random()*.63;
    }else if(!ranged&&dist<1.65){
      if(!ghostSight)hurt(13);d.wait=.91;
    }
  }
}
function spark(at,amount=7,scale=1){
  let used=0;
  for(const p of sparks){
    if(p.life>0)continue;
    p.life=(.24+Math.random()*.24)*scale;p.mesh.position.copy(at);p.mesh.scale.setScalar((.026+Math.random()*.037)*scale);
    p.mesh.visible=true;p.velocity.set((Math.random()-.5)*7*scale,Math.random()*4.7*scale,(Math.random()-.5)*7*scale);
    if(++used>=amount)break;
  }
}
function fire(){
  const w=state.weapon[state.selected],info=weaponInfo[state.selected];
  if(w.reload||w.cooldown>0||state.round.hold>0)return;
  if(w.rounds===0){reload();return;}
  const burst=state.recoil;
  w.rounds--;w.cooldown=info.interval;state.shots++;state.muzzle=.065;
  state.recoil=Math.min(1,state.recoil+.36);
  gunSound();
  shotOrigin.copy(camera.position);
  camera.getWorldDirection(direction);
  const moving=Math.min(1,move.length());
  const steadied=state.ads&&moving<.07&&burst<.07;
  const spread=steadied?0:info.spread*(state.ads?.38:1)*(1+.8*moving+.9*burst);
  const theta=Math.random()*Math.PI*2,radius=Math.sqrt(Math.random())*spread;
  aimOffset.set(Math.cos(theta)*radius,Math.sin(theta)*radius,0).applyQuaternion(camera.quaternion);
  direction.add(aimOffset).normalize();
  const max=wallDistance(shotOrigin,direction,70);
  let hit=null,depth=max,critical=false;
  for(const d of drones){
    if(!d.active)continue;
    const impact=hitDrone(shotOrigin,direction,d.group.position,d.group.rotation.y,d.group.scale.x,depth);
    if(impact){hit=d;depth=impact.distance;critical=impact.critical;}
  }
  point.copy(shotOrigin).addScaledVector(direction,depth);
  muzzlePoint.set(state.ads?.07:.23,-.145,-.75).applyQuaternion(camera.quaternion).add(camera.position);
  tracerPositions.set([muzzlePoint.x,muzzlePoint.y,muzzlePoint.z,point.x,point.y,point.z]);
  trace.geometry.attributes.position.needsUpdate=true;
  if(hit){
    const damage=Math.round(info.damage*(critical?1.75:1));
    state.hits++;state.hitmark=critical?.31:.19;hit.hp-=damage;hit.stagger=critical?.56:.38;
    ui.damageReadout.textContent=critical?t('criticalHit',{damage}):String(damage);
    ui.damageReadout.dataset.critical=String(critical);ui.hitmark.dataset.critical=String(critical);
    tone(critical?1010:690,405,.073,.043,'triangle');
    spark(point,6);
    if(hit.hp<=0){
      state.kills++;spark(hit.group.position,13);deactivate(hit);tone(180,60,.24,.085,'triangle');
    }
  }else if(depth<69.9)spark(point,3);
  updateAmmo();
}
function updateSparks(dt){
  for(const p of sparks){
    if(p.life<=0)continue;
    p.life-=dt;p.mesh.position.addScaledVector(p.velocity,dt);p.velocity.y-=dt*9;
    if(p.life<=0)p.mesh.visible=false;
  }
}
function updateEffects(dt){
  updateSparks(dt);
  for(const p of bolts){
    if(p.life<=0)continue;
    p.life-=dt;
    const step=p.velocity.length()*dt;
    direction.copy(p.velocity).normalize();
    if(wallDistance(p.mesh.position,direction,step)<step-.00001)p.life=0;
    p.mesh.position.addScaledVector(p.velocity,dt);
    const dx=p.mesh.position.x-state.player.x,dz=p.mesh.position.z-state.player.z,dy=p.mesh.position.y-state.player.y+.22;
    const ghost=decoy.group.position;
    if(decoy.group.visible&&Math.hypot(p.mesh.position.x-ghost.x,p.mesh.position.z-ghost.z)<.52)p.life=0;
    if(p.life>0&&dx*dx+dz*dz+dy*dy<.52*.52){p.life=0;hurt(p.damage);}
    if(p.life<=0)p.mesh.visible=false;
  }
}
function movePlayer(dt){
  const k=(a,b)=>Number(keys.has(a))-Number(keys.has(b));
  state.yaw+=k('ArrowLeft','ArrowRight')*dt*1.58;
  state.pitch=T.MathUtils.clamp(state.pitch+k('ArrowUp','ArrowDown')*dt*1.46,-1.48,1.48);
  move.set(k('KeyD','KeyA')+state.stickX,k('KeyS','KeyW')+state.stickZ);
  if(move.lengthSq()>1)move.normalize();
  const running=(keys.has('ShiftLeft')||keys.has('ShiftRight')||(state.touch&&move.length()>.93))&&!state.ads;
  const speed=(running?8.65:state.ads?3.4:5.75)*dt;
  const dx=(Math.cos(state.yaw)*move.x+Math.sin(state.yaw)*move.y)*speed;
  const dz=(-Math.sin(state.yaw)*move.x+Math.cos(state.yaw)*move.y)*speed;
  const p=state.player;
  if(!blocked(p.x+dx,p.z))p.x+=dx;
  if(!blocked(p.x,p.z+dz))p.z+=dz;
  if(p.y>1.64||state.vertical>0){
    state.vertical-=dt*15.5;p.y=Math.max(1.64,p.y+state.vertical*dt);
    if(p.y===1.64)state.vertical=0;
  }
  state.movePhase+=move.length()*dt*(running?13:9);
  camera.position.copy(p);
  const sway=settings.reducedMotion?0:1;
  camera.position.y+=Math.sin(state.movePhase*2)*move.length()*.022*sway;
  camera.rotation.set(state.pitch,state.yaw,Math.sin(state.movePhase)*move.x*.009*sway,'YXZ');
  const base=Math.min(94,settings.fov+(state.touch&&camera.aspect<.72?10:0));
  const fov=state.ads?base*.77:running&&move.lengthSq()>.1&&!settings.reducedMotion?base+4:base;
  const next=T.MathUtils.damp(camera.fov,fov,12,dt);
  if(Math.abs(next-camera.fov)>.006){camera.fov=next;camera.updateProjectionMatrix();}
  camera.updateMatrixWorld();
}
function updateAmmo(){
  const w=state.weapon[state.selected],info=weaponInfo[state.selected];
  ui.weaponName.textContent=t(info.name);ui.ammo.textContent=String(w.rounds).padStart(2,'0');ui.reserve.textContent=' / '+w.reserve;
  ui['reload-label'].textContent=t(w.reload?'reloading':'reloadHint');
  ui.crosshair.dataset.reload=String(w.reload>0);
}
function mapPoint(c,x,z,scale,color,size){
  c.fillStyle=color;c.fillRect(x*scale-size/2,z*scale-size/2,size,size);
}
function updateMap(){
  const c=mapContext,n=144,center=n/2,scale=3.12,p=state.player,r=state.round;
  c.clearRect(0,0,n,n);c.fillStyle='#0a1721';c.fillRect(0,0,n,n);
  c.save();c.translate(center,center);c.rotate(state.yaw);
  c.translate(-p.x*scale,-p.z*scale);
  c.strokeStyle='#2a414a';c.lineWidth=2;c.strokeRect(-bounds.x*scale,bounds.zMin*scale,bounds.x*2*scale,(bounds.zMax-bounds.zMin)*scale);
  c.fillStyle='#48636f';
  for(const [x,z,w,d] of obstacles)c.fillRect((x-w)*scale,(z-d)*scale,w*2*scale,d*2*scale);
  for(const site of state.survival?[]:sites){
    mapPoint(c,site.x,site.z,scale,r.planted&&site===r.chosen?'#ff805f':'#70f5d1',7);
  }
  for(const e of drones){
    const q=e.group.position;
    if(e.active&&Math.hypot(q.x-p.x,q.z-p.z)<18)mapPoint(c,q.x,q.z,scale,'#ff7158',3);
  }
  if(decoy.group.visible)mapPoint(c,decoy.group.position.x,decoy.group.position.z,scale,'#73c5ff',5);
  c.restore();
  c.fillStyle='#e5fdff';c.beginPath();c.moveTo(center,center-7);c.lineTo(center-4,center+5);c.lineTo(center+4,center+5);c.fill();
}
function updateHud(){
  const r=state.round,p=state.player;
  if(!r)return;
  if(state.survival){
    const run=state.survival;
    const remaining=drones.reduce((count,enemy)=>count+Number(enemy.active),0);
    ui.roundLabel.textContent=t('survivalWave',{wave:run.wave+1,total:waves.length});
    ui.objective.textContent=t(run.rest>0?'survivalRest':'survivalClear');
    ui.distance.textContent=run.rest>0?Math.ceil(run.rest)+'s':t('activeDrones',{n:remaining});
    ui.interaction.hidden=true;ui.touchAction.hidden=true;
    ui.timer.textContent=timeString(state.elapsed);
    ui.clockLabel.textContent=t('elapsed');
    ui.ourLabel.textContent=t('cleared');ui.theirLabel.textContent=t('left');
    ui.ourScore.textContent=String(run.cleared);ui.theirScore.textContent=String(remaining);
    ui.scorePanel.dataset.armed='false';
  }else{
    const site=r.planted?r.chosen:sites.reduce((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)<Math.hypot(b.x-p.x,b.z-p.z)?a:b);
    const near=activeSite();
    const canUse=state.mode==='active'&&Boolean(near)&&((r.attack&&!r.planted)||(!r.attack&&r.planted&&near===r.chosen));
    const key=r.planted?(r.attack?'holdSite':'goDefuse'):(r.attack?'find':'defendWait');
    ui.roundLabel.textContent=t('roundN',{side:t(r.attack?'attack':'defend'),n:state.match.round+1});
    ui.objective.textContent=t(key,{site:site.name});
    ui.distance.textContent=r.enemyHold>.15?t('enemyDefusing')+' '+Math.ceil(r.enemyHold/matchRules.droneDisarmTime*100)+'%':
      site.name+' · '+t('distance',{n:Math.ceil(Math.hypot(site.x-p.x,site.z-p.z))});
    ui.interaction.hidden=!canUse;
    const action=r.attack?'plant':'defuse';
    const actionText=t(r.attack?'holdPlant':'holdDefuse');
    ui.interactText.textContent=r.hold?t(r.attack?'installing':'disarming'):
      (state.touch?actionText:t('keyboardHold',{action:t(action).toLowerCase()}));
    ui.captureBar.style.width=(r.hold/(r.attack?matchRules.plantTime:matchRules.disarmTime)*100)+'%';
    ui.touchAction.hidden=!canUse||!state.touch;ui.touchAction.textContent=actionText;
    if(!canUse)state.interacting=false;
    ui.timer.textContent=timeString(Math.ceil(r.planted?r.fuse:r.time));
    ui.clockLabel.textContent=t(r.planted?'fuse':'round');
    ui.ourScore.textContent=String(state.match.player);ui.theirScore.textContent=String(state.match.drones);
    ui.timer.closest('.score').dataset.armed=String(r.planted&&r.phase==='live');
    ui.ourLabel.textContent=t('you');ui.theirLabel.textContent=t('drones');
  }
  ui.hp.textContent=String(state.hp);ui.hpBar.style.width=state.hp+'%';ui.hpBar.style.background=state.hp<36?'var(--red)':'var(--cyan)';
  const echoText=decoy?.group.visible?t('playing'):decoy?.cooldown>0?Math.ceil(decoy.cooldown)+'s':t('ready');
  ui.echoState.textContent=(state.touch?'':'X · ')+echoText;
  ui.touchEcho.disabled=Boolean(decoy?.cooldown>0);
  ui.crosshair.dataset.ads=String(state.ads);
  updateAmmo();updateMap();
}
function drawMarker(element,label,target){
  projection.set(target.x,2.48,target.z).project(camera);
  const visible=projection.z>=-1&&projection.z<=1&&Math.abs(projection.x)<3.1&&Math.abs(projection.y)<1.1;
  element.hidden=!visible;
  if(visible){
    element.style.left=T.MathUtils.clamp((projection.x*.5+.5)*100,4,96)+'%';
    element.style.top=T.MathUtils.clamp((.5-projection.y*.5)*100,19,77)+'%';
    label.textContent=target.name;
  }
}
function marker(){
  if(state.survival){ui.target.hidden=ui.targetAlt.hidden=true;return;}
  const r=state.round;
  if(r.planted){ui.targetAlt.hidden=true;drawMarker(ui.target,ui.targetText,r.chosen);}
  else{drawMarker(ui.target,ui.targetText,sites[0]);drawMarker(ui.targetAlt,ui.targetAltText,sites[1]);}
}
function render(dt){
  world.devices.forEach((d,i)=>{
    d.core.rotation.y=state.elapsed*1.3;d.core.position.y=1.77+Math.sin(state.elapsed*3+i)*.12;
    d.outer.rotation.z=state.elapsed*.46;d.ring.material.opacity=!state.survival&&i<2?(state.round.chosen===sites[i]&&state.round.planted?.82:.35):.04;
  });
  const w=state.weapon[state.selected];
  const reloadSwing=w.reload?Math.sin(Math.PI*w.reload/weaponInfo[state.selected].reload):0;
  const into=weapon.group.position;
  const s=state.ads?.04:.23;
  into.x=T.MathUtils.damp(into.x,s,18,dt);
  into.y=-.19+Math.sin(state.movePhase*2)*.007*move.length()-reloadSwing*.15;
  into.z=-.23+state.recoil*.085;
  weapon.group.rotation.set(reloadSwing*.46+state.recoil*.065,-reloadSwing*.2,settings.reducedMotion?0:Math.sin(state.movePhase)*.017*move.length());
  weapon.rifle.visible=state.selected===0;weapon.sidearm.visible=state.selected===1;weapon.flash.visible=state.muzzle>0&&(!settings.reducedMotion||state.muzzle>.045);
  weapon.flash.position.z=state.selected===0?-.84:-.53;
  weapon.flash.rotation.z=state.elapsed*40;trace.visible=state.muzzle>.028;
  if(!renderer.isSoftware)world.rain.tick(state.player,dt,settings.quality==='auto'&&autoScale<.85?110:style[settings.quality].rain);
  marker();
  ui.hurt.style.opacity=state.hurt*(settings.reducedMotion?.45:.84);
  ui.hitmark.style.opacity=Math.min(1,state.hitmark*10);
  ui.damageReadout.style.opacity=settings.damageNumbers?Math.min(1,state.hitmark*7):0;
  ui.blast.style.opacity=state.blast;
  const phase=state.elapsed*7;
  charge.light.intensity=charge.group.visible?(state.round.fuse<6?3.2:1.9)*(1+Math.sin(phase)*.38):0;
  charge.ring.scale.setScalar(1+Math.sin(phase*.4)*.17);
  if(weapon.flashLight)weapon.flashLight.intensity=weapon.flash.visible&&settings.quality!=='fast'?(settings.reducedMotion?.24:1.6):0;
  if(renderer.isSoftware)renderer.render(world.scene,camera,{...state,drones,bolts,sparks,decoy,charge,quality:settings.quality});
  else renderer.render(world.scene,camera);
}
function loop(now){
  requestAnimationFrame(loop);
  const dt=Math.min(.047,(now-(previousTime||now))/1000);previousTime=now;
  if(state.mode!=='active'){
    frames=0;fpsTime=now;
    if(state.mode==='ended'&&state.blast>0){state.blast=Math.max(0,state.blast-dt*.95);updateSparks(dt);render(dt);}
    return;
  }
  state.elapsed+=dt;frames++;
  if(!fpsTime)fpsTime=now;
  if(now-fpsTime>=1000){
    measuredFPS=Math.round(frames*1000/(now-fpsTime));
    ui.fps.textContent=measuredFPS+' FPS';frames=0;fpsTime=now;
    if(settings.quality==='auto'&&now-autoClock>=3300){
      const target=measuredFPS<48?Math.max(.64,autoScale-.11):measuredFPS>=58?Math.min(1,autoScale+.04):autoScale;
      if(target!==autoScale){autoScale=target;resize();}
      autoClock=now;
    }
  }
  state.noticeTime-=dt;
  if(state.noticeTime<=0&&ui.notice.textContent)ui.notice.textContent='';
  state.recoil=Math.max(0,state.recoil-dt*5.4);state.muzzle=Math.max(0,state.muzzle-dt);
  state.hurt=Math.max(0,state.hurt-dt*2.8);state.hitmark=Math.max(0,state.hitmark-dt);
  const gun=state.weapon[state.selected],info=weaponInfo[state.selected];
  gun.cooldown-=dt;
  if(gun.reload>0){
    gun.reload=Math.max(0,gun.reload-dt);
    if(gun.reload===0){
      const loaded=Math.min(gun.reserve,info.capacity-gun.rounds);gun.rounds+=loaded;gun.reserve-=loaded;
      tone(410,290,.08,.068,'triangle');
    }
  }
  movePlayer(dt);
  if(state.shooting)fire();
  updateEcho(dt);
  updateMission(dt);
  if(state.mode==='active')updateDrones(dt);
  if(state.mode==='active')updateEffects(dt);
  if(state.elapsed>=state.nextHud){state.nextHud=state.elapsed+.08;updateHud();}
  render(dt);
}
