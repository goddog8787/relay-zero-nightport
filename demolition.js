export const matchRules={roundTime:86,plantTime:2.1,fuseTime:26,disarmTime:3.7,droneDisarmTime:5.2,enemyPlantAt:22,winScore:2};
export function newMatch(){return {round:0,player:0,drones:0,kills:0,shots:0,hits:0,time:0};}
export function newRound(match,sites,random=Math.random){
  const attack=match.round!==1;
  return {
    attack,time:matchRules.roundTime,elapsed:0,chosen:attack?null:sites[Math.floor(random()*sites.length)],
    planted:false,fuse:matchRules.fuseTime,hold:0,holdSite:null,enemyHold:0,
    phase:'live',outcome:null,reason:''
  };
}
export function advanceRound(round,dt,{near,holding,droneDisarming}){
  if(round.phase!=='live')return null;
  round.elapsed+=dt;round.time=Math.max(0,round.time-dt);
  let event=null;
  if(!round.planted&&((round.attack&&near)||(!round.attack&&round.elapsed>=matchRules.enemyPlantAt))){
    if(round.attack){
      round.hold=round.holdSite===near&&holding?round.hold+dt:holding?dt:0;
      round.holdSite=near;
    }
    if(!round.attack||round.hold>=matchRules.plantTime){
      round.chosen=round.attack?near:round.chosen;
      round.planted=true;round.hold=0;round.holdSite=null;
      event='planted';
    }
  }else if(!round.planted){round.hold=0;round.holdSite=null;}
  if(round.planted&&event!=='planted'){
    if(round.attack){
      round.enemyHold=droneDisarming?round.enemyHold+dt:Math.max(0,round.enemyHold-dt*1.1);
      if(round.enemyHold>=matchRules.droneDisarmTime)return endRound(round,false,'enemyDefused');
    }else{
      round.hold=near===round.chosen&&holding?round.hold+dt:0;
      if(round.hold>=matchRules.disarmTime)return endRound(round,true,'defused');
    }
    round.fuse=Math.max(0,round.fuse-dt);
    if(round.fuse===0)return endRound(round,round.attack,'detonated');
  }
  if(!round.planted&&round.time===0)return endRound(round,!round.attack,'outOfTime');
  return event;
}
export function endRound(round,win,reason){
  if(round.phase!=='live')return null;
  round.phase='done';round.outcome=win;round.reason=reason;
  return 'ended';
}
export const isMatchOver=match=>match.player>=matchRules.winScore||match.drones>=matchRules.winScore;
