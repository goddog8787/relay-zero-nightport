import {locations,ground} from './mission.js';

export const crates=[[-9,53],[-11,54],[13,100],[18,103],[10,31]].map(([x,z])=>({
  x,z,y:ground(x,z)+.245,w:.63,h:.49,d:.49,color:'#7a6349'
}));

export const people=['tom','sam'].map(id=>({id,...locations[id]}));
