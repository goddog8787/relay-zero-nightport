export const crossingSeconds=23;
export const fleet=[
  [0,-54,-14,0], [8.1,-44,-8,-.09], [-9.4,-41,-9,.06],
  [18,-35,-7,-.15], [-22,-47,-12,.12], [32,-49,-14,-.13], [-38,-32,-6,.11]
].map(([x,start,end,yaw],id)=>({id,x,start,end,yaw}));
export const clamp01=x=>Math.max(0,Math.min(1,x));
export function ease(x){const t=clamp01(x);return t*t*(3-2*t);}
export function waveHeight(x,z,t){
  const shoal=.58+.42*clamp01((-z+1)/23);
  return .10+shoal*(.22*Math.sin(z*.57+x*.16-t*1.9)+.12*Math.sin(x*.62-z*.24+t*1.48)+.064*Math.cos(z*.93+x*.43-t*2.32));
}
export function course(boat,t){
  const k=clamp01(t/(crossingSeconds-.8+boat.id*.3));
  const travel=1-(1-k)**1.35;
  return {x:boat.x+Math.sin(k*Math.PI)*Math.sin(boat.yaw)*2.8,z:boat.start+(boat.end-boat.start)*travel};
}
export function boatPose(boat,t,state){
  if(state?.boats?.[boat.id])return state.boats[boat.id];
  const p=course(boat,t);
  return {...p,y:waveHeight(p.x,p.z,t),yaw:boat.yaw,
    roll:(waveHeight(p.x+1.4,p.z,t)-waveHeight(p.x-1.4,p.z,t))/2.8,
    pitch:-(waveHeight(p.x,p.z+2.7,t)-waveHeight(p.x,p.z-2.7,t))/5.4};
}
export function deckPoint(p,x,y,z){
  const cr=Math.cos(p.roll),sr=Math.sin(p.roll),cp=Math.cos(p.pitch),sp=Math.sin(p.pitch);
  const X=cr*x-sr*y,Y=sr*x+cr*y,Z=sp*Y+cp*z,cy=Math.cos(p.yaw),sy=Math.sin(p.yaw);
  return {x:p.x+cy*X+sy*Z,y:p.y+cp*Y-sp*z,z:p.z-sy*X+cy*Z};
}
export function passengerEye(state,reduced){
  const p=boatPose(fleet[0],state.time,state);
  const exit=ease((state.time-20.2)/2.8);
  const stable=reduced?{...p,y:.12,pitch:0,roll:0}:p;
  const a=deckPoint(stable,.98*(1-exit),1.73+.10*exit,-2.33+exit*7.9);
  return {...a,roll:reduced?0:p.roll*.60*(1-exit),pitch:reduced?0:-p.pitch*.55*(1-exit)};
}
export const passengers=[];
for(let row=0;row<6;row++)for(let col=0;col<3;col++){
  if(row===1&&col===2)continue;
  const i=row*3+col,n=Math.sin(i*27.9);
  passengers.push({x:(col-1)*1.02+n*.14,z:-3.56+row*1.32+Math.sin(i*18.2)*.15,
    height:1.39+.18*(.5+.5*n),turn:Math.sin(i*4.1)*.36,seed:i});
}
export const fireCues=[8.6,11.4,15.6,18.2];
export function collapseTime(id,index){
  if(id===1&&[4,7,13].includes(index))return 8.7+index*.064;
  if(id===2&&[8,11].includes(index))return 11.45+(index-8)*.11;
  if(id===3&&index===9)return 15.9;
  return Infinity;
}
export function passengerPose(id,index,t){
  const seat=passengers[index],fall=ease((t-collapseTime(id,index))/.67);
  const tension=ease((t-8.6-id*.17)/.25)*(1-ease((t-13.5-id*.22)/2.8));
  const bend=fall*.95+(1-fall)*(tension*(.09+.09*Math.cos(index))+.025*Math.sin(t*2.1+index));
  const clear=Number.isFinite(collapseTime(id,index))?0:Math.max(0,t-19.35-(3-seat.z)*.44-id*.14);
  const distance=Math.min(clear*(1.32+.13*Math.cos(index)),16-seat.z+3.1*Math.sin(index*2.7));
  const z=seat.z+fall*.24+distance,off=ease((z-4.55)/1.2);
  const walk=Math.sin(distance*5.5)*Math.min(1,distance)*Math.min(1,Math.max(0,16-seat.z+3.1*Math.sin(index*2.7)-distance));
  return {x:seat.x+fall*.22+off*(seat.x*1.4+Math.sin(index*2.2)*1.5),
    z,height:seat.height*(1-bend*.57),lean:fall*.96+Math.sin(t*1.65+index)*.035+walk*.04,
    lift:.035*Math.abs(walk),off};
}
export function passengerFoot(pose,person,beach){
  const deck=deckPoint(pose,person.x,.23,person.z);
  return .23+person.lift+person.off*(beach(deck.x,deck.z)-deck.y);
}
