// Positions are stored relative to the inset play area so the same grip survives rotation.
export function enableLayoutEditor(ui,t,open){
  const layer=ui.touchLayer,editor=ui.layoutEditor,controls=[...layer.children];
  const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));
  let saved={},selected=ui.fire,drag=null;
  try{saved=JSON.parse(localStorage.getItem('omaha-touch-layout'))||{};}catch{}
  if(typeof saved!=='object'||Array.isArray(saved))saved={};
  const visibility=new Map();
  function persist(){try{localStorage.setItem('omaha-touch-layout',JSON.stringify(saved));}catch{}}
  function apply(el){
    const entry=saved[el.id]||{},css=el.style;
    const scale=Number.isFinite(entry.scale)?clamp(entry.scale,.75,1.5):1;
    css.scale=scale===1?'':String(scale);
    if(!Number.isFinite(entry.x)||!Number.isFinite(entry.y)){
      for(const prop of ['left','top','right','bottom','translate'])css.removeProperty(prop);
      return;
    }
    // Clamp the centre in CSS as screen dimensions or the selected size change.
    const w=el.offsetWidth*scale/2,h=el.offsetHeight*scale/2;
    css.left='clamp('+w+'px,'+(entry.x*100)+'%,calc(100% - '+w+'px))';
    css.top='clamp('+h+'px,'+(entry.y*100)+'%,calc(100% - '+h+'px))';
    css.right='auto';css.bottom='auto';css.translate='-50% -50%';
  }
  function select(el){
    selected=el;
    for(const button of controls)button.dataset.selected=String(button===el);
    ui.buttonScale.value=String(Math.round(100*(saved[el.id]?.scale||1)));
    ui.scaleLabel.textContent=(el===ui.stick?t('move'):el.textContent)+' · '+t('buttonSize');
  }
  for(const el of controls){
    apply(el);
    el.addEventListener('pointerdown',e=>{
      if(!editor.open||drag)return;
      const rect=el.getBoundingClientRect();
      select(el);drag={el,id:e.pointerId,dx:e.clientX-rect.left-rect.width/2,dy:e.clientY-rect.top-rect.height/2};
      el.setPointerCapture(e.pointerId);e.preventDefault();
    });
    el.addEventListener('pointermove',e=>{
      if(!drag||drag.id!==e.pointerId||drag.el!==el)return;
      const r=layer.getBoundingClientRect(),entry=saved[el.id]??={};
      entry.x=clamp((e.clientX-r.left-drag.dx)/r.width,0,1);
      entry.y=clamp((e.clientY-r.top-drag.dy)/r.height,0,1);
      apply(el);
    });
    el.addEventListener('lostpointercapture',()=>{if(drag?.el===el){drag=null;persist();}});
  }
  const observer=new ResizeObserver(entries=>{for(const {target} of entries)if(target.offsetWidth)apply(target);});
  for(const el of controls)observer.observe(el);
  // A captured drag can suppress the next compatibility click on touch browsers.
  for(const action of editor.querySelectorAll('.editor-tools button')){
    action.addEventListener('touchend',event=>{
      const touch=event.changedTouches[0];
      if(!touch||!action.contains(document.elementFromPoint(touch.clientX,touch.clientY)))return;
      event.preventDefault();action.click();
    },{passive:false});
  }
  ui.customize.addEventListener('click',()=>{
    for(const el of controls){visibility.set(el,el.hidden);el.hidden=false;}
    editor.append(layer);open();ui.assist.textContent=t('actButton');
    for(const el of controls)apply(el);
    select(ui.fire);
  });
  editor.addEventListener('close',()=>{
    drag=null;ui.touch.append(layer);
    for(const el of controls){el.hidden=visibility.get(el);delete el.dataset.selected;}
    persist();
  });
  ui.buttonScale.addEventListener('input',()=>{
    const entry=saved[selected.id]??={};
    entry.scale=Number(ui.buttonScale.value)/100;apply(selected);select(selected);persist();
  });
  ui.resetLayout.addEventListener('click',()=>{
    saved={};for(const el of controls)apply(el);select(selected);persist();
  });
}
