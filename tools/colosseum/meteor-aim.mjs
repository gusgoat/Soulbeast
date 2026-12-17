// One captured pointer owns the aim. Other fingers can still steer the joystick.
export function bindMeteorAim({button,world,enabled,project,cast,show}){
 const document=button.ownerDocument,window=document.defaultView;
 let active=false,drag=null;
 function clear(){
  const prev=drag;
  drag=null;active=false;
  if(prev?.owner.hasPointerCapture(prev.id))prev.owner.releasePointerCapture(prev.id);
  show(null);
 }
 function preview(){
  if(!active)return;
  if(!enabled()){clear();return;}
  if(!drag||drag.overButton){show({waiting:true});return;}
  const target=project(drag.x,drag.y);
  if(!target){clear();return;}
  show(target);
  return target;
 }
 function move(e){
  if(!drag||drag.id!==e.pointerId)return;
  const r=button.getBoundingClientRect();
  drag.x=e.clientX;drag.y=e.clientY;
  drag.overButton=Math.hypot(drag.x-r.left-r.width/2,drag.y-r.top-r.height/2)<=r.width/2+4;
  if(!drag.overButton)drag.moved=true;
  return preview();
 }
 for(const owner of [button,world]){
  owner.addEventListener('pointerdown',e=>{
   if(drag||e.button!==0||!enabled()||owner===world&&!active)return;
   e.preventDefault();
   owner.setPointerCapture(e.pointerId);
   drag={owner,id:e.pointerId,wasActive:active};
   active=true;move(e);
  });
  owner.addEventListener('pointermove',move);
  owner.addEventListener('pointerup',e=>{
   if(!drag||drag.id!==e.pointerId)return;
   const point=move(e);
   if(!drag)return;
   if(owner===button&&!drag.moved&&!drag.wasActive){
    drag=null;preview();return; // A tap arms the original tap-to-target controls.
   }
   clear();
   if(point?.valid)cast({x:point.x,y:point.y});
  });
  for(const type of ['pointercancel','lostpointercapture']){
   owner.addEventListener(type,e=>{if(drag?.id===e.pointerId)clear()});
  }
 }
 button.addEventListener('contextmenu',e=>{if(enabled())e.preventDefault()});
 window.addEventListener('blur',clear);
 window.addEventListener('keydown',e=>{if(e.key==='Escape'&&active)clear()});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)clear()});
 return {refresh:preview,cancel:clear,toggle(){
  if(active)clear();
  else if(enabled()){active=true;preview()}
 }};
}
