// Offline hemispherical sky radiance. Compile with c++ -O3 -fopenmp -o sky bake-clouds.cpp
// Run ./sky | convert ppm:- -quality 90 ../assets/dawn.webp
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdio>
using namespace std;
constexpr int N=1152;
float vals[1<<18];
unsigned char pixels[N*N*3];
float sat(float a){return clamp(a,0.f,1.f);}
float cubic(float a){return a*a*(3-2*a);}
float ease(float lo,float hi,float a){return cubic(sat((a-lo)/(hi-lo)));}
float mix(float a,float b,float u){return a+(b-a)*u;}
float noise(float x,float z){
  int i=int(floor(x)),j=int(floor(z));float u=cubic(x-i),v=cubic(z-j);
  auto n=[](int a,int b){return vals[(a&511)+((b&511)<<9)];};
  return mix(mix(n(i,j),n(i+1,j),u),mix(n(i,j+1),n(i+1,j+1),u),v);
}
float fbm(float x,float z,int count){
  float a=.53f,f=0;
  for(int i=0;i<count;i++){
    f+=a*(noise(x,z)-.5f);
    float nx=1.63f*x+1.29f*z+11.1f;
    z=1.63f*z-1.29f*x+7.2f;x=nx;a*=.53f;
  }
  return f;
}
float shape(float x,float z){
  float w=fbm(x*.94f+5,z*.94f,4);
  return .51f+fbm((x+.62f*w)*.62f,(z-.38f*w)*.96f,8)+.15f*w;
}
void bake(int i,int j){
  float u=(i+.5f-N*.5f)/(N*.49f),v=(N*.5f-j-.5f)/(N*.49f),q=1+u*u+v*v;
  float x=2*u/q,z=2*v/q,y=max(.0001f,2/q-1);
  float sun=max(0.f,.557f*x+.214f*y-.803f*z);
  float y0=sqrtf(y*y+.006f);
  float mass=0,scatter=0,total=0;
  // Six height samples across a broad bank. Shadow rays follow the low morning sun.
  for(int k=0;k<6;k++){
    float f=(k+.5f)/6.f,h=1+f*.18f;
    float a=47+x*h/y0,b=36+z*h/y0;
    float density=shape(a,b)-.42f-.39f*(f-.5f)*(f-.5f)-.115f*powf(sun,32);
    if(density<0)continue;
    float opacity=(1-expf(-density*2.1f/(.42f+y0)))*(1-total);
    float shade=0;
    for(float r:{.025f,.08f,.21f,.41f}){
      float d=shape(a+.56f*r,b-.8f*r);
      shade+=max(0.f,d-.42f-.39f*(f-.5f+r*1.2f)*(f-.5f+r*1.2f));
    }
    mass+=opacity*density;
    scatter+=opacity*expf(-3.3f*shade-1.35f*density);
    total+=opacity;
  }
  float cirrus=sat(.46f+2.3f*fbm(86+x/y0*.89f,76+z/y0*3.1f,7));
  float haze=expf(-5.5f*y), horizon=expf(-16.f*y);
  float glow=powf(sun,10.f);
  for(int c=0;c<3;c++){
    float sky[3]={.063f,.145f,.228f},light[3]={.58f,.62f,.645f},warm[3]={1,.74f,.49f};
    float blue=mix(sky[c],light[c],.39f*cirrus+.41f*haze);
    float bank=sky[c]*.28f+.11f-.31f*mass;
    float cloud=bank*total+(.49f*light[c]+(.43f+.19f*glow)*warm[c])*scatter;
    float ambient=blue*(1-total)+cloud;
    float mist=light[c]*.62f+warm[c]*(.15f+.34f*glow);
    float col=mix(ambient,mist,horizon*.94f)+(.105f*haze+.35f*glow)*(1-.7f*total)*warm[c];
    pixels[3*(j*N+i)+c]=roundf(255*powf(sat(col),.4545f));
  }
}
int main(){
  uint32_t seed=1906;
  for(float& v:vals){seed=1664525*seed+1013904223;v=(seed>>8)/16777216.f;}
  #pragma omp parallel for schedule(dynamic)
  for(int j=0;j<N;j++)for(int i=0;i<N;i++)bake(i,j);
  printf("P6\n%d %d\n255\n",N,N);fwrite(pixels,1,sizeof pixels,stdout);
}
