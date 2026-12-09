export const waves=[
  [0,0,1],
  [0,0,1,1],
  [0,0,1,1,2],
  [0,0,0,1,1,2,2]
];

export function createSurvival(){
  return {wave:0,cleared:0,rest:0,outcome:null};
}

export function advanceSurvival(run,seconds,remaining){
  if(run.outcome!==null||remaining>0)return null;
  if(run.rest>0){
    run.rest=Math.max(0,run.rest-seconds);
    if(run.rest===0){run.wave++;return 'spawn';}
    return null;
  }
  run.cleared=run.wave+1;
  if(run.cleared===waves.length){run.outcome=true;return 'complete';}
  run.rest=6;
  return 'resupply';
}
