import {connectAccounts} from './account-client.mjs';
import {isGuildSiegeFieldOpen,openGuildSiegeField} from './guild-siege-field.mjs?v=1';

const getContext=()=>{
 try{return JSON.parse(sessionStorage.getItem('soulbeast-online-walk-v1')||'null');}catch{return null;}
};

export function mountGuildSiegeNotice(){
 if(window.parent!==window||document.getElementById('guild-siege-notice'))return;
 const account=connectAccounts(()=>void poll());
 const dialog=document.createElement('dialog');
 dialog.id='guild-siege-notice';
 dialog.setAttribute('aria-labelledby','guild-siege-notice-title');
 dialog.style.cssText='width:min(440px,calc(100% - 28px));box-sizing:border-box;padding:20px;color:#ffe9ba;background:#152b35;border:1px solid #c09b5d;border-radius:14px;font:16px/1.5 system-ui;box-shadow:0 10px 60px #000b';
 dialog.innerHTML='<strong id="guild-siege-notice-title" style="font-size:1.25rem">สงครามกิลเริ่มแล้ว</strong><p data-invite></p><p role="status" data-status></p><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" data-join style="font:inherit;padding:8px 14px;min-height:44px;background:#dcb065;color:#12222c;border:0;border-radius:7px">เข้าสนามรบ</button><button type="button" data-later style="font:inherit;padding:8px 14px;min-height:44px;background:#203d48;color:#fff1d2;border:1px solid #779096;border-radius:7px">ไว้ทีหลัง</button></div>';
 document.body.append(dialog);
 const title=dialog.querySelector('[data-invite]'),feedback=dialog.querySelector('[data-status]'),join=dialog.querySelector('[data-join]');
 let active=null,timer=0,checking=false,opening=false;
 const label={small:'เล็ก',medium:'กลาง',large:'ใหญ่'};
 function scope(ctx){return [ctx.environment,ctx.owner,ctx.code].join(':');}
 function storageKey(ctx,invite){return 'soulbeast-siege-notice:'+scope(ctx)+':'+invite.key;}
 function ignored(ctx,invite){try{return sessionStorage.getItem(storageKey(ctx,invite))!==null;}catch{return false;}}
 function dismiss(){
  if(active)try{sessionStorage.setItem(storageKey(active.ctx,active.invite),'1');}catch{}
  if(dialog.open)dialog.close();
  active=null;
 }
 function call(ctx,action,extra){
  const current=getContext();
  if(!current||scope(ctx)!==scope(current))throw Error('เซสชันตัวละครเปลี่ยน กรุณาเปิดเมนูสงครามกิลอีกครั้ง');
  return account.game(action,{...extra,code:ctx.code,_sbRequest:crypto.randomUUID()},ctx.environment);
 }
 async function poll(){
  if(checking||opening)return;
  checking=true;
  clearTimeout(timer);
  let delay=30000;
  try{
   const ctx=getContext();
   if(document.hidden)return;
   if(!ctx?.code||!['live','test'].includes(ctx.environment)||!account.sessions.read()){
    if(dialog.open)dialog.close();
    active=null;
    return;
   }
   const result=await call(ctx,'guild_siege_notice');
   delay=Math.max(1000,Math.min(60000,result.retryAfter||30000));
   const current=getContext();
   if(!current||scope(ctx)!==scope(current))return;
   const invite=result.invite;
   if(!invite||ignored(ctx,invite)){if(dialog.open)dialog.close();active=null;return;}
   if(!active||scope(active.ctx)!==scope(ctx)||active.invite.key!==invite.key){
    active={ctx,invite};feedback.textContent='';
    title.textContent='รอบ '+invite.round+' · เฝ้าปราสาท'+(label[invite.castle]||'')+' · พบ '+invite.opponent;
   }
   if(!dialog.open&&!isGuildSiegeFieldOpen())dialog.showModal();
  }catch{}finally{
   checking=false;
   timer=setTimeout(poll,delay);
  }
 }
 dialog.querySelector('[data-later]').onclick=dismiss;
 dialog.addEventListener('cancel',event=>{event.preventDefault();dismiss();});
 join.onclick=async()=>{
  if(!active||opening)return;
  const {ctx,invite}=active;
  opening=true;join.disabled=true;
  try{
   await openGuildSiegeField(invite.front,(action,extra)=>call(ctx,action,extra));
   dismiss();
  }catch(error){feedback.textContent=error.code==='siege_front_unavailable'?'รอบนี้จบแล้ว กรุณาดูรอบถัดไปในเมนูสงครามกิล':error.message;}
  finally{opening=false;join.disabled=false;void poll();}
 };
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)void poll();});
 void poll();
}

mountGuildSiegeNotice();
