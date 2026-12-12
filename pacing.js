// Use sustained samples only. Never change the camera, simulation, aim or touch scale.
export function pacing(){
  let preset,level,last,total,frames,cool,good,bad,fps;
  function reset(q){
    preset=q;level=0;last=total=frames=good=bad=fps=0;cool=2;
  }
  reset('auto');
  function sample(now){
    const gap=now-last;last=now;
    if(!(gap>0)||gap>450){total=frames=0;return false;}
    total+=gap;frames++;
    if(total<650)return false;
    fps=Math.round(frames*1000/total);
    frames=total=0;
    if(cool){cool--;return false;}
    const cinematic=preset==='high'||preset==='ultra';
    const down=cinematic?29:48;
    bad=fps<down?bad+1:0;
    good=fps>=(cinematic?48:57)?good+1:0;
    const next=Math.max(0,Math.min(preset==='ultra'?2:preset==='high'?1:3,level+(bad>=2?1:good>=5?-1:0)));
    if(next===level)return false;
    level=next;bad=good=0;cool=2;return true;
  }
  return {reset,sample,get fps(){return fps;},get level(){return level;},get scale(){return [1,.89,.78,.68][level];}};
}
