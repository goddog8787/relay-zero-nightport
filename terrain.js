const craters=[[-4,5,2.4],[-18,16,2.1],[10,10,3.1],[-3,25,2.5],[14,35,2.8]];
export function ground(x,z){
  const ramp=Math.min(1,Math.max(0,(z-29)/18));
  let height=2.95*ramp**1.4*Math.exp(-((x-7)**2)/580)+.035*Math.sin(x*.38)*Math.sin(z*.16)+
    Math.max(0,z-29)*.037+Math.max(0,z-43)*.032+Math.sin(x*.063)*Math.max(0,z-36)*.022;
  for(const [cx,cz,r] of craters){
    if(Math.abs(x-cx)>r*1.6||Math.abs(z-cz)>r*1.6)continue;
    const d=Math.hypot(x-cx,z-cz)/r;
    height+=.14*Math.exp(-((d-.95)**2)*17)-.48*Math.exp(-d*d*2.7);
  }
  if(z>31&&z<47){
    const track=x-(3.3+(z-32)*.33+Math.sin((z-32)*.52)*1.2);
    height-=.47*Math.exp(-track*track*.25)*Math.sin((z-31)/16*Math.PI);
  }
  return height;
}
export function beachSurface(x,z){return ground(x,z)-Math.max(0,-z)*.025;}
