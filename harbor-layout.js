// Coordinates in the game's shore frame. Positive Z points inland.
export const pier = {
  x: 20, head: -24, throat: -15.5, ramp: 10, land: 19, height: 1.65,
  width: 5.8, headWidth: 10.2
};
export const sectors = {
  wall: {x: -5.8, z: 16, radius: 4.5, seconds: 8, label: 'wallName'},
  gate: {x: 19, z: 12, radius: 3.4, seconds: 5.8, label: 'gateName'},
  head: {x: 20.3, z: -20.4, radius: 4.0, seconds: 21, label: 'headName'}
};
export const sectorOrder = ['wall', 'gate', 'head'];
export const batteries = [
  {x: -22, y: 1.92, z: 31.9}, {x: 38, y: 2.2, z: 18.03}, {x: 28.35, y: 1.29, z: -18}
];
export function deckHeight(x,z) {
  if (z < pier.head || z > pier.land) return null;
  const half = (z < pier.throat ? pier.headWidth : pier.width) / 2;
  if (Math.abs(x - pier.x) > half) return null;
  return pier.height * Math.min(1, (pier.land-z)/(pier.land-pier.ramp));
}
export const mooringPosts = [];
for (const z of [-23,-17,-12,-6,0,6]) {
  const half = (z < pier.throat ? pier.headWidth : pier.width)/2 - .22;
  for (const side of [-1,1]) mooringPosts.push({x:pier.x+side*half,z,side});
}
export const gateZ=7.9;
export const structures=[
  {x:-10.7,z:19.5,w:5.6,d:.85,h:1.45,kind:'wall'},
  {x:-2.8,z:19.5,w:5.8,d:.85,h:1.1,kind:'wall'},
  {x:28.8,z:12.5,w:5.1,d:5.6,h:3.5,kind:'hut'},
  {x:-22,z:35,w:7.3,d:5.5,h:2.35,kind:'casemate'},
  {x:38,z:21,w:6.5,d:4.9,h:2.9,kind:'casemate'},
  {x:30.8,z:-17.9,w:4.05,d:4.5,h:1.9,kind:'caisson'}
];
