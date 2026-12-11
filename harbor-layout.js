// Coordinates in the game's shore frame. Positive Z points inland.
export const pier = {
  x: 20, head: -24, throat: -15.5, ramp: 10, land: 19, height: 1.65,
  width: 5.8, headWidth: 10.2
};
export const sectors = {
  wall: {x: -6, z: 14.8, radius: 3.8, seconds: 9, label: 'wallName'},
  gate: {x: 3.6, z: 28.1, radius: 3.0, seconds: 1.4, label: 'gateName'},
  head: {x: 8.4, z: 43.8, radius: 3.6, seconds: 12, label: 'headName'}
};
export const sectorOrder = ['wall', 'gate', 'head'];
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
  {x:8.6,z:49,w:8.1,d:4.6,h:3,kind:'casemate'},
  {x:-14.5,z:10,w:4.2,d:2.5,h:1.8,kind:'wreck'},
  {x:-10.7,z:19.5,w:5.6,d:.85,h:1.45,kind:'wall'},
  {x:2.9,z:19.5,w:5.8,d:.85,h:1.1,kind:'wall'},
  {x:28.8,z:12.5,w:5.1,d:5.6,h:3.5,kind:'hut'},
  {x:-22,z:35,w:7.3,d:5.5,h:2.35,kind:'casemate'},
  {x:38,z:21,w:6.5,d:4.9,h:2.9,kind:'casemate'},
  {x:30.8,z:-17.9,w:4.05,d:4.5,h:1.9,kind:'caisson'}
];
