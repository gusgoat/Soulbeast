import {bindMeteorAim} from './meteor-aim.mjs';
import {deepStrictEqual as eq} from 'node:assert';
function fixture(){
 const doc=new EventTarget();doc.defaultView=new EventTarget();
 class Surface extends EventTarget{
  ownerDocument=doc;
  setPointerCapture(id){this.id=id}
  hasPointerCapture(id){return id===this.id}
  releasePointerCapture(){this.id=null}
  getBoundingClientRect(){return {left:360,top:360,width:80,height:80}}
  fire(type,x=400,y=400,id=1){
   this.dispatchEvent(Object.assign(new Event('pointer'+type),{pointerId:id,button:0,clientX:x,clientY:y}));
  }
 }
 const button=new Surface(),world=new Surface(),calls=[];
 const state={ready:true,offset:0};
 const control=bindMeteorAim({button,world,enabled:()=>state.ready,
  cast:p=>calls.push(p),project:(x,y)=>({x:x+state.offset,y,valid:x<=300}),show:p=>state.point=p});
 return {control,state,calls,button,world};
}
Deno.test('drag follows camera and releases once at displayed center while joystick is held',()=>{
 const {button,world,calls,control,state}=fixture();
 button.fire('down');button.fire('move',230,198);world.fire('cancel',45,60,2);
 state.offset=20;control.refresh();eq(state.point,{x:250,y:198,valid:true});eq(calls,[]);
 button.fire('up',230,198);button.fire('up',230,198);eq(state.point,null);eq(calls,[{x:250,y:198}]);
});
Deno.test('drag cancels over button, beyond range or on interruption',()=>{
 for(const reason of ['button','outside','cancel','lost','blur','blocked']){
  const {button,calls,control,state}=fixture();
  button.fire('down');button.fire('move',180,100);
  if(reason==='button')button.fire('up');
  if(reason==='outside')button.fire('up',301,170);
  if(reason==='cancel')button.fire('cancel');
  if(reason==='lost')button.dispatchEvent(Object.assign(new Event('lostpointercapture'),{pointerId:1}));
  if(reason==='blur')button.ownerDocument.defaultView.dispatchEvent(new Event('blur'));
  if(reason==='blocked'){state.ready=false;control.refresh()}
  button.fire('up',180,100);eq(state.point,null);eq(calls,[]);
 }
});
Deno.test('a tap arms the old mode and a second tap cancels or a world tap casts',()=>{
 const {button,world,calls,state}=fixture();
 button.fire('down');button.fire('up');eq(state.point.waiting,true);
 button.fire('down');button.fire('up');eq(state.point,null);
 button.fire('down');button.fire('up');world.fire('down',210,240);world.fire('up',210,240);
 eq(calls,[{x:210,y:240}]);
});
