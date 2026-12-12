// One spectrum in shore coordinates for hull buoyancy and the visible surface.
// Each tuple contains amplitude, horizontal wave vector, phase speed and offset.
const spectrum=[
  [.29,.16,.57,-1.9,0],
  [.14,.62,-.24,1.48,0],
  [.081,.43,.93,-2.32,1.5708],
  [.047,-.57,1.51,-3.22,.78],
  [.12,-.18,.27,-1.42,1.35]
];
export function waveHeight(x,z,t){
  const shoal=.54+.46*Math.max(0,Math.min(1,(-z+1)/23));
  let y=0;
  for(let i=0;i<spectrum.length;i++){
    const v=spectrum[i];y+=v[0]*Math.sin(v[1]*x+v[2]*z+v[3]*t+v[4]);
  }
  return .1+shoal*y;
}
// In the renderer X is mirrored. A phase derivative gives a smooth geometric normal.
export const surfaceGLSL=spectrum.map(([a,kx,kz,w,p])=>
  `{vec2 k=vec2(${-kx},${kz});float phase=dot(wp.xz,k)+clock*(${w})+${p.toFixed(5)};
    wp.y+=shoal*${a}*sin(phase);slope+=shoal*${a}*cos(phase)*k;}`).join('\n');
