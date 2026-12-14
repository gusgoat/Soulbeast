const arena = new URL('../battle-ui-v1/training-forest/arena.html', import.meta.url);
let active=null;
export const isGuildSiegeFieldOpen=()=>active!==null;

export async function openGuildSiegeField(front,request,{onClose=()=>{}}={}){
 if(active)return false;
 const ticket={};
 active=ticket;
 let dialog,frame,timer,view,ready=false,pending=false,closed=false,serverOffset=0;
 function close(){
  if(closed)return;
  closed=true;
  clearTimeout(timer);
  window.removeEventListener('message',receive);
  dialog?.remove();
  if(active===ticket)active=null;
  onClose();
 }
 const channel=crypto.randomUUID();
 const send=(type,data={})=>frame?.contentWindow?.postMessage({type,channel,battle:view?.battle,...data},location.origin);
 function publish(){
  if(ready&&view&&!closed)send('ordinary-state',{view:{...view,locked:pending,endsAt:view.endsAt-serverOffset}});
 }
 async function update(action,extra={}){
  if(pending||closed)return;
  pending=true;
  try{
   const response=await request(action,{front,revision:view?.revision,...extra});
   if(closed)return;
   serverOffset=(response.serverTime||Date.now())-Date.now();
   view=response.battle;
  }catch(error){
   if(!frame)throw error;
   send('ordinary-notice',{message:error.message});
  }finally{pending=false;publish();}
 }
 function poll(){
  timer=setTimeout(async()=>{
   if(closed||view.over)return;
   await update('guild_siege_poll');
   if(!closed&&!view.over)poll();
  },1000);
 }
 function receive(event){
  if(event.origin!==location.origin||event.source!==frame?.contentWindow)return;
  const message=event.data;
  if(message?.type==='ordinary-ready'){ready=true;publish();return;}
  if(message?.type==='ordinary-render-error'){close();return;}
  if(message?.type!=='ordinary-command'||message.channel!==channel)return;
  if(message.command==='done'||message.command==='leave'){close();return;}
  if(message.command==='auto')void update('guild_siege_auto',{enabled:!view.auto});
  if(message.command==='hex'&&view.canChoose&&message.revision===view.revision)
   void update('guild_siege_move',{skill:'hex:'+message.id,target:message.target||'',friend:message.friend});
 }
 try{
  await update('guild_siege_poll');
  if(!view)throw Error('สนามรบนี้สิ้นสุดแล้ว');
  dialog=document.createElement('dialog');
  dialog.setAttribute('aria-label','ศึกชิงปราสาท');
  dialog.style.cssText='position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;border:0;padding:0;background:#101b25;overflow:hidden';
  frame=document.createElement('iframe');
  frame.title='ศึกชิงปราสาท';
  frame.allow='autoplay';
  frame.style.cssText='width:100%;height:100%;border:0;display:block';
  const url=new URL(arena);
  url.search=new URLSearchParams({mode:'pvp',play:'match',duel:'1',guildSiege:'1',seat:String(view.side)});
  frame.src=url.href;
  frame.addEventListener('error',close,{once:true});
  dialog.append(frame);
  dialog.addEventListener('cancel',event=>{event.preventDefault();close();});
  window.addEventListener('message',receive);
  document.body.append(dialog);
  dialog.showModal();
  poll();
  return true;
 }catch(error){close();throw error;}
}
