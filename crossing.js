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
  const a=deckPoint(p,0,1.90-.07*exit,-1.18+exit*6.75);
  return {...a,roll:reduced?0:p.roll*.60*(1-exit),pitch:reduced?0:-p.pitch*.55*(1-exit)};
}
export const passengers=[];
for(let row=0;row<6;row++)for(const side of [-1,1]){
  const i=passengers.length;
  passengers.push({x:side*.88,z:-1.33+row*.97+(side>0?.13:0),
    height:1.60+.16*(.5+.5*Math.sin(i*27.9)),turn:side*.09+.06*Math.sin(i),seed:i});
}
export function collapseTime(id,index){
  if(id===1&&[4,7,10].includes(index))return 8.7+index*.064;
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
  return {x:seat.x+fall*.045+off*(seat.x*1.4+Math.sin(index*2.2)*1.5),
    z,height:seat.height*(1-bend*.57),lean:fall*.96+Math.sin(t*1.65+index)*.035+walk*.04,
    lift:.035*Math.abs(walk),off,walk,fall,bend};
}
// Deck heights sampled from the rendered LCVP along both passenger files.
const deckProfile=[[0.22, 0.5, 0.5, 0.5, 0.5, 0.49, 0.21, 0.21, 0.21, 0.21, 0.21, 0.21, 0.21, 0.21, 0.21, 0.21, 0.21, 0.21, 0.21, 0.21, 0.21, 0.21, 0.21, 0.21, 0.21], [0.23, 0.23, 0.23, 0.23, 0.23, 0.23, 0.23, 0.23, 0.25, 0.24, 0.24, 0.24, 0.23, 0.23, 0.23, 0.22, 0.22, 0.22, 0.22, 0.61, 0.61, 0.61, 0.61, 0.6, 0.6]];
export function passengerFoot(pose,person,beach){
  const row=deckProfile[person.x>0?1:0],u=Math.max(0,Math.min(row.length-1,(person.z+1.4)/.24)),i=Math.floor(u);
  const start=row[i]+((row[i+1]??row[i])-row[i])*(u-i);
  const deck=deckPoint(pose,person.x,start,person.z);
  return start+person.lift+person.off*(beach(deck.x,deck.z)-deck.y);
}
