// The chassis and the luminous forward sensor are separate hit volumes.
const zones=[
  {x:0,y:.19,z:.735,hx:.31,hy:.12,hz:.11,critical:true},
  {x:0,y:.08,z:0,hx:.77,hy:.30,hz:.67,critical:false},
  {x:0,y:.34,z:-.04,hx:.48,hy:.20,hz:.45,critical:false}
];
export function hitDrone(origin,ray,position,yaw,scale,limit){
  const c=Math.cos(yaw),s=Math.sin(yaw);
  const ox=(origin.x-position.x)/scale,oy=(origin.y-position.y)/scale,oz=(origin.z-position.z)/scale;
  const localOrigin=[c*ox-s*oz,oy,s*ox+c*oz];
  const localRay=[(c*ray.x-s*ray.z)/scale,ray.y/scale,(s*ray.x+c*ray.z)/scale];
  let closest=null;
  for(const z of zones){
    const min=[z.x-z.hx,z.y-z.hy,z.z-z.hz],max=[z.x+z.hx,z.y+z.hy,z.z+z.hz];
    let entry=0,exit=closest?.distance??limit;
    for(let axis=0;axis<3;axis++){
      const start=localOrigin[axis],delta=localRay[axis];
      if(Math.abs(delta)<1e-8){
        if(start<min[axis]||start>max[axis]){entry=Infinity;break;}
      }else{
        const a=(min[axis]-start)/delta,b=(max[axis]-start)/delta;
        entry=Math.max(entry,Math.min(a,b));exit=Math.min(exit,Math.max(a,b));
        if(entry>exit)break;
      }
    }
    if(entry<=exit&&entry<(closest?.distance??limit))closest={distance:entry,critical:z.critical};
  }
  return closest;
}
