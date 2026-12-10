import {locations,ground} from './mission.js';

export const crates=[[-8,24],[-9,25],[8,47],[13,48],[10,16]].map(([x,z])=>({
  x,z,y:ground(x,z)+.245,w:.63,h:.49,d:.49,color:'#7a6349'
}));

export const people=['tom','sam'].map(id=>({id,...locations[id]}));
