const storageKey='relay-touch-layout-v1';
const controlLabels={
  stick:'layoutStick',touchJump:'jump',touchADS:'aim',touchSwap:'swap',
  touchReload:'reload',touchEcho:'decoy',fire:'fire',touchAction:'layoutAction'
};
const ids=Object.keys(controlLabels);
const orientations=['portrait','landscape'];
const minSize=60,maxSize=180,maxPadding=64;
const clamp=(value,low,high)=>Math.max(low,Math.min(high,value));
const isNumber=Number.isFinite;
const blank=()=>({controls:{}});
const emptyLayouts=()=>Object.fromEntries(orientations.map(key=>[key,blank()]));
const orientationOf=(w,h)=>w>h?'landscape':'portrait';

function readLayouts(){
  const layouts=emptyLayouts();
  try{
    const saved=JSON.parse(localStorage.getItem(storageKey)||'{}');
    for(const orientation of orientations){
      const source=saved?.[orientation];
      if(!source)continue;
      const target=layouts[orientation];
      if(isNumber(source.padding))target.padding=clamp(source.padding,0,maxPadding);
      for(const id of ids){
        const item=source.controls?.[id];
        if(!item)continue;
        const values={};
        if(isNumber(item.x)&&isNumber(item.y)){
          values.x=clamp(item.x,0,1);values.y=clamp(item.y,0,1);
        }
        if(isNumber(item.size))values.size=clamp(item.size,minSize,maxSize);
        target.controls[id]=values;
      }
    }
  }catch{}
  return layouts;
}
function defaultPadding(width){return Math.round(clamp(width*.045,18,26));}
function defaults(width,height){
  const compact=height<540;
  const stick=compact?89:clamp(width*.20,88,126);
  const standard=compact?45:clamp(width*.11,42,58);
  const fire=compact?61:clamp(width*.16,61,81);
  const gap=compact?4:6,bottom=compact?71:70;
  const column=index=>width-fire/2-index*(fire+gap);
  const topRow=height-bottom-fire-gap-standard/2;
  const bottomRow=height-bottom-fire/2;
  const point=(x,y,w,h=w)=>({x,y,w,h});
  const action=compact?38:42;
  return {
    stick:point(stick/2,height-(compact?74:71)-stick/2,stick),
    touchJump:point(column(2),topRow,standard),
    touchADS:point(column(1),topRow,standard),
    touchSwap:point(column(0),topRow,standard),
    touchReload:point(column(2),bottomRow,standard),
    touchEcho:point(column(1),bottomRow,standard),
    fire:point(column(0),bottomRow,fire),
    touchAction:point(width/2,height-(compact?49:152)-action/2,133,action)
  };
}
export function resolveTouchLayout(width,height,profile,mirrored=false){
  const original=defaults(width,height);
  const padding=profile.padding??defaultPadding(width);
  const controls={};
  for(const id of ids){
    const base=original[id],custom=profile.controls[id]??{};
    const scale=(custom.size??100)/100;
    const w=Math.min(base.w*scale,width),h=Math.min(base.h*scale,height);
    const x=isNumber(custom.x)?custom.x*width:base.x;
    const y=isNumber(custom.y)?custom.y*height:base.y;
    controls[id]={x:clamp(mirrored?width-x:x,w/2,width-w/2),y:clamp(y,h/2,height-h/2),w,h,padding:id==='stick'?padding:0};
  }
  return controls;
}
function paint(el,entry,scale=1){
  for(const [key,value] of Object.entries(entry))el.style.setProperty('--control-'+key,(value*scale)+'px');
}

export function createTouchLayout(ui,{t,mirrored,show}){
  let saved=readLayouts(),draft=null,orientation='portrait',selected='stick',drag=null;
  let previewSize=null;
  const markers={};
  const stage=ui.layoutStage,selection=ui.layoutSelection;
  for(const id of ids){
    const marker=document.createElement('button');
    marker.type='button';marker.className='touch-control';marker.dataset.control=id;
    const option=document.createElement('option');option.value=id;
    markers[id]={marker,option};
    stage.append(marker);selection.append(option);
    marker.addEventListener('pointerdown',event=>beginDrag(event,id));
    marker.addEventListener('pointermove',moveDrag);
    for(const type of ['pointerup','pointercancel','lostpointercapture']){
      marker.addEventListener(type,event=>{if(drag?.pointer===event.pointerId)endDrag();});
    }
    marker.addEventListener('click',()=>{selected=id;render();});
    marker.addEventListener('keydown',event=>nudge(event,id));
  }
  function refresh(){
    const width=ui.touchLayer.clientWidth,height=ui.touchLayer.clientHeight;
    if(!width||!height)return;
    const profile=saved[orientationOf(width,height)];
    const positions=resolveTouchLayout(width,height,profile,mirrored());
    for(const id of ids)paint(ui[id],positions[id]);
  }
  function virtualSize(){
    const w=ui.app.clientWidth,h=ui.app.clientHeight;
    const small=Math.min(w,h);
    const large=Math.max(w,h);
    const mobile=small>=250&&small<=540;
    const short=mobile?small-18:372;
    const long=mobile?large-22:735;
    return orientation==='portrait'?{w:short,h:long}:{w:long,h:short};
  }
  function render(){
    if(!draft)return;
    const profile=draft[orientation];
    const ref=virtualSize();
    stage.style.setProperty('--layout-ratio',ref.w/ref.h);
    const rect=stage.getBoundingClientRect();
    if(!rect.width||!rect.height)return;
    const scale=rect.width/ref.w;
    const positions=resolveTouchLayout(ref.w,ref.h,profile,mirrored());
    previewSize={ref,positions};
    for(const [id,{marker}] of Object.entries(markers)){
      paint(marker,positions[id],scale);
      marker.setAttribute('aria-pressed',String(id===selected));
    }
    for(const button of ui.layoutOrientations.querySelectorAll('button')){
      button.setAttribute('aria-pressed',String(button.dataset.orientation===orientation));
    }
    selection.value=selected;
    ui.layoutSize.value=String(profile.controls[selected]?.size??100);
    ui.layoutSize.nextElementSibling.value=ui.layoutSize.value+'%';
    ui.layoutPadding.value=String(profile.padding??defaultPadding(ref.w));
    ui.layoutPadding.nextElementSibling.value=ui.layoutPadding.value+' px';
  }
  function edit(){
    draft=JSON.parse(JSON.stringify(saved));
    orientation=orientationOf(ui.app.clientWidth,ui.app.clientHeight);
    selected='stick';
    for(const [id,{marker,option}] of Object.entries(markers)){
      option.textContent=t(controlLabels[id]);marker.textContent=option.textContent;
    }
    show(ui.layoutEditor);render();
  }
  function close(){
    endDrag();draft=null;previewSize=null;show(ui.settings);ui.editTouchLayout.focus();
  }
  function setPosition(id,x,y){
    const {ref,positions}=previewSize,box=positions[id];
    const left=clamp(x,box.w/2,ref.w-box.w/2)/ref.w;
    const top=clamp(y,box.h/2,ref.h-box.h/2)/ref.h;
    const profile=draft[orientation];
    profile.controls[id]={...profile.controls[id],x:mirrored()?1-left:left,y:top};
    render();
  }
  function beginDrag(event,id){
    if(!draft||drag||event.button!==0||!previewSize)return;
    event.preventDefault();
    selected=id;
    const marker=markers[id].marker;
    const bounds=marker.getBoundingClientRect();
    drag={id,marker,pointer:event.pointerId,offsetX:event.clientX-(bounds.left+bounds.width/2),offsetY:event.clientY-(bounds.top+bounds.height/2)};
    marker.setPointerCapture(event.pointerId);
    render();
  }
  function moveDrag(event){
    if(!draft||!drag||drag.pointer!==event.pointerId)return;
    const rect=stage.getBoundingClientRect(),{ref}=previewSize;
    const x=(event.clientX-rect.left-drag.offsetX)*ref.w/rect.width;
    const y=(event.clientY-rect.top-drag.offsetY)*ref.h/rect.height;
    setPosition(drag.id,x,y);
  }
  function endDrag(){
    if(!drag)return;
    const {marker,pointer}=drag;
    drag=null;
    if(marker.hasPointerCapture(pointer))marker.releasePointerCapture(pointer);
  }
  function nudge(event,id){
    const directions={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
    const direction=directions[event.key];
    if(!draft||!direction||!previewSize)return;
    event.preventDefault();selected=id;
    const {x,y}=previewSize.positions[id],step=event.shiftKey?14:4;
    setPosition(id,x+direction[0]*step,y+direction[1]*step);
  }
  for(const button of ui.layoutOrientations.querySelectorAll('button')){
    button.addEventListener('click',()=>{endDrag();orientation=button.dataset.orientation;render();});
  }
  ui.editTouchLayout.addEventListener('click',edit);
  selection.addEventListener('change',()=>{selected=selection.value;render();});
  ui.layoutSize.addEventListener('input',()=>{
    const controls=draft[orientation].controls;
    controls[selected]={...controls[selected],size:Number(ui.layoutSize.value)};render();
  });
  ui.layoutPadding.addEventListener('input',()=>{
    draft[orientation].padding=Number(ui.layoutPadding.value);render();
  });
  ui.layoutReset.addEventListener('click',()=>{
    endDrag();draft[orientation]=blank();render();
  });
  ui.layoutBack.addEventListener('click',close);
  ui.layoutSave.addEventListener('click',()=>{
    saved=draft;
    try{localStorage.setItem(storageKey,JSON.stringify(saved));}catch{}
    refresh();close();
  });
  window.addEventListener('resize',()=>{endDrag();refresh();render();});
  new ResizeObserver(refresh).observe(ui.touchLayer);
  return {refresh,close};
}
