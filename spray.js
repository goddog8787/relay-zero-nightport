import * as T from './vendor/three.module.min.js';

// Deterministic spray. All ten hulls share one particle buffer and one draw.
export function createSpray(scene,shared){
  const count=5600,geometry=new T.BufferGeometry(),seeds=new Float32Array(count*3);
  let seed=1944;
  for(let i=0;i<seeds.length;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;seeds[i]=seed/4294967296;
  }
  geometry.setAttribute('position',new T.BufferAttribute(seeds,3));
  const material=new T.ShaderMaterial({
    uniforms:{...shared,screenHeight:{value:620}},
    transparent:true,depthWrite:false,
    vertexShader:`
      uniform float clock,screenHeight,moonlit;
      uniform vec4 launches[7],arriving[3],lanterns[3];
      uniform int boatCount;
      uniform vec3 sunDir;
      varying vec4 tint;
      void main(){
        gl_PointSize=1.;gl_Position=vec4(2.,2.,2.,1.);
        int b=gl_VertexID%10;
        if((b<7&&clock>23.)||(b>=7&&b-7!=boatCount-1))return;
        vec4 hull;
        float speed;
        if(b<7){
          hull=launches[b];speed=1.-smoothstep(14.,23.,clock);
        }else{
          if(boatCount==0)return;
          hull=arriving[b-7];speed=.78*lanterns[b-7].w;
        }
        if(speed<.02)return;
        float side=position.x>.5?1.:-1.;
        float a=fract(position.x*29.37);
        float life=.31+.52*position.y;
        float age=fract(clock/life+position.z);
        float t=age*life;
        float breeze=(1.-exp(-1.26*t))/1.26;
        float vy=(1.35+position.y*2.94)*speed;
        float h=.15+vy*t-4.905*t*t+.08*sin(clock*5.1+float(b));
        if(h<.01)return;
        vec2 across=vec2(hull.w,-hull.z);
        float x=1.73+speed*breeze*(1.42+2.52*a)+.18*position.z;
        float z=3.86-3.26*t-2.72*fract(a*3.1);
        vec2 ref=hull.xy+side*x*across+z*hull.zw+vec2(breeze*.32,0.);
        vec3 point=vec3(ref.x,h,ref.y);
        vec4 mv=viewMatrix*vec4(point,1.);
        if(mv.z>-.48)return;
        gl_Position=projectionMatrix*mv;
        float veil=step(.89,a);
        float size=mix(.012+.029*position.y,.115+t*.48,veil);
        gl_PointSize=clamp(screenHeight*size/-mv.z,.95,52.);
        float light=pow(max(dot(normalize(point-cameraPosition),sunDir),0.),6.);
        vec3 color=mix(vec3(.75,.88,.94),vec3(2.3,1.75,1.27),light);
        color*=mix(vec3(1.),vec3(.19,.33,.54),moonlit);
        tint=vec4(color,smoothstep(0.,.07,age)*(1.-smoothstep(.48,1.,age))*mix(.74,.176,veil)*speed);
      }`,
    fragmentShader:`
      varying vec4 tint;
      void main(){
        vec2 q=2.*gl_PointCoord-1.;
        float opacity=max(0.,1.-dot(q,q));
        gl_FragColor=vec4(tint.rgb,tint.a*opacity*opacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const particles=new T.Points(geometry,material);particles.frustumCulled=false;particles.renderOrder=3;
  particles.onBeforeRender=r=>{material.uniforms.screenHeight.value=r.domElement.height;};
  scene.add(particles);
  return {update(state){
    particles.visible=state.time<23||state.phase==='convoy';
    geometry.setDrawRange(0,Math.round(count*(state.phase==='convoy'?.67:1)));
  },dispose(){scene.remove(particles);geometry.dispose();material.dispose();}};
}
