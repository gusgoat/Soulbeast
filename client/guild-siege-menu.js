(()=>{
 const base='/Soulbeast/outputs/guild-war-castles/';
 const types={small:'เล็ก',medium:'กลาง',large:'ใหญ่'};
 let data=null,busy=false,error='',frame=null,view=null,channel='',front='',ready=false,timer=0,offset=0,renderedCode='';
 const escapeValue=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const bangkok=new Intl.DateTimeFormat('th-TH',{weekday:'short',hour:'2-digit',minute:'2-digit',hour12:false,timeZone:'Asia/Bangkok'});
 const message={siege_no_pair:'กิลนี้ไม่ได้จับคู่ในสัปดาห์นี้',siege_bad_castle:'เลือกได้เฉพาะปราสาทที่กิลมีสิทธิ์ป้องกัน',siege_relocation_closed:'ย้ายได้หลังทุกสนามในรอบนี้จบและก่อนรอบถัดไป ผู้ที่ออกจากการแข่งขันแล้วจะย้ายไม่ได้',siege_castle_full:'ปราสาทนี้มีผู้ลงทะเบียนครบ 3 คนแล้ว',siege_registration_closed:'หมดเวลาลงทะเบียนแล้ว',siege_front_unavailable:'สนามรบนี้สิ้นสุดแล้วหรือไม่อยู่ในรอบปัจจุบัน',siege_wait_turn:'รอถึงเทิร์นของคุณ',siege_bad_move:'คำสั่งนี้ใช้ไม่ได้'};
 async function call(action,extra={}){
  const result=await lbPost({action,...communityAuth(),...extra,_sbRequest:crypto.randomUUID()});
  if(!result.ok)throw Error(message[result.error]||'เชื่อมต่อสงครามกิลไม่สำเร็จ');
  offset=(result.serverTime||Date.now())-Date.now();
  return result;
 }
 function button(action,label,value='',disabled=false){
  return '<button class="btn" data-a="'+action+'" data-v="'+escapeValue(value)+'" '+(disabled?'disabled':'')+'>'+escapeValue(label)+'</button>';
 }
 function close(){
  frame?.remove();frame=null;view=null;ready=false;
  clearTimeout(timer);timer=0;void refresh();
 }
 function send(type,body={}){frame?.contentWindow?.postMessage({type,channel,battle:view?.battle,...body},location.origin);}
 function publish(){
  if(ready&&view)send('ordinary-state',{view:{...view,locked:busy,endsAt:view.endsAt-offset}});
 }
 function schedulePoll(){
  clearTimeout(timer);
  timer=setTimeout(async()=>{
   if(!frame||view?.over)return;
   if(!busy)await requestBattle('guild_siege_poll');
   if(frame&&!view?.over)schedulePoll();
  },1000);
 }
 async function requestBattle(action,extra={}){
  if(busy)return;
  busy=true;
  try{
   view=(await call(action,{front,revision:view?.revision,...extra})).battle;
  }catch(e){error=e.message;if(frame)send('ordinary-notice',{message:error});}
  finally{busy=false;publish();}
 }
 async function refresh(action='guild_siege_status',extra={}){
  if(busy||frame||S.screen!=='guildwar'||!S.P)return;
  busy=true;
  try{data=await call(action,extra);error='';}catch(e){error=e.message;}
  finally{busy=false;if(S.screen==='guildwar')render();}
 }
 async function open(id){
  if(frame)return;
  front=id;view=null;error='';
  await requestBattle('guild_siege_poll');
  if(!view){render();return;}
  channel=crypto.randomUUID();
  frame=document.createElement('iframe');
  frame.title='ศึกชิงปราสาท';
  frame.allow='autoplay';
  frame.addEventListener('error',close,{once:true});
  frame.src='/Soulbeast/battle-ui-v1/training-forest/arena.html?mode=pvp&play=match&duel=1&guildSiege=1&seat='+view.side;
  frame.style.cssText='position:fixed;inset:0;width:100%;height:100%;border:0;z-index:2147483000;background:#101b25';
  document.body.append(frame);
  schedulePoll();
 }
 window.addEventListener('message',event=>{
  if(event.origin!==location.origin||event.source!==frame?.contentWindow)return;
  const m=event.data;
  if(m?.type==='ordinary-ready'){ready=true;publish();return;}
  if(m?.type==='ordinary-render-error'){close();return;}
  if(m?.type!=='ordinary-command'||m.channel!==channel)return;
  if(m.command==='done'||m.command==='leave'){close();return;}
  if(m.command==='auto')void requestBattle('guild_siege_auto',{enabled:!view.auto});
  if(m.command==='hex'&&view.canChoose&&m.revision===view.revision)void requestBattle('guild_siege_move',{skill:'hex:'+m.id,target:m.target||'',friend:m.friend});
 });
 handlers.siegeRefresh=()=>refresh();
 handlers.siegeRegister=castle=>refresh(data?.match?.assignment==='relocate'?'guild_siege_relocate':'guild_siege_register',{castle});
 handlers.siegeBattle=open;
 const originalGo=handlers.go;
 handlers.go=function(next){const result=originalGo(next);if(next==='guildwar')void refresh();return result;};
 function map(match,side,assignment){
  return renderGuildSiegeMap(match,{base,side,assignment,flags:match.teams.map(team=>guildImage(team,24))});
 }
 vGuildWar=function(){
  if(renderedCode!==S.P?.code){
   renderedCode=S.P?.code;data=null;
   queueMicrotask(()=>void refresh());
  }
  const d=data,m=d?.match,now=Date.now()+offset;
  const schedule=d?.schedule;
  const next=schedule?.opens.find(time=>time>now);
  const heading='<div class="card stack"><h2>สงครามกิล · ชิงปราสาท</h2>'+button('siegeRefresh','รีเฟรช')+
    '<small>เสาร์–อาทิตย์ เวลา 12:00 · 17:00 · 20:00 · 22:00 น. เวลาไทย</small>'+
    (next?'<p>รอบถัดไป '+bangkok.format(next)+'</p>':'')+(error?'<p class="warn">'+escapeValue(error)+'</p>':'')+'</div>';
  const ends=button('go','กลับเมนูกิล','guild');
  if(!d)return heading+'<p>กำลังโหลดประกาศและสนามรบ…</p>'+ends;
  const notice='<details class="card"><summary>ประกาศคู่แข่งขันประจำสัปดาห์</summary>'+d.bulletin.pairs.map(pair=>'<p>'+pair.map(g=>escapeValue(g.name)).join(' · พบ · ')+'</p>').join('')+'</details>';
  if(!m)return heading+notice+'<p>กิลนี้ไม่มีคู่แข่งขันในสัปดาห์นี้</p>'+ends;
  const assignment=busy?null:m.assignment;
  return '<div class="stack">'+heading+notice+'<h3>'+m.teams.map(g=>escapeValue(g.name)).join(' · พบ · ')+'</h3>'+
   (assignment==='register'?'<p>เลือกปราสาทฝั่งตัวเองเพื่อลงทะเบียน · สูงสุด 3 คนต่อปราสาท</p>':
     assignment==='relocate'?'<p>จบรอบ '+m.round+'/8 · เลือกปราสาทที่กิลครองเพื่อย้ายผู้เฝ้าก่อนรอบถัดไป · สูงสุด 3 คน</p>':
     m.result?'':'<p>ปิดลงทะเบียนแล้ว · รอบ '+m.round+'/8</p>')+
   map(m,d.side,assignment)+(m.eliminated?'<p class="warn">คุณออกจากสงครามกิลในสัปดาห์นี้แล้ว</p>':'')+
   (m.result?'<p>ผลการแข่งขัน · '+(m.result.winner===-1?'เสมอ':escapeValue(m.teams[m.result.winner].name)+' ชนะ')+' · '+m.result.points.join(' : ')+'</p>'+
    (m.result.scoreChanges?'<p>คะแนนสะสมกิล · '+m.result.scoreChanges.map((value,i)=>escapeValue(m.teams[i].name)+' '+(value>0?'+':'')+value).join(' · ')+'</p>':''):'')+
   m.fronts.map(f=>'<div class="card row"><span class="grow">ปราสาท'+types[m.castles[f.castles[0]].type]+' · ปราสาท'+types[m.castles[f.castles[1]].type]+' ('+f.counts.join(' vs ')+')</span>'+
    (f.winner!==null?'<small>'+(f.winner===-1?'เสมอ':escapeValue(m.teams[f.winner].name)+' ยึดได้')+'</small>':
    f.joined?button('siegeBattle','เข้าสนามรบ',f.id):'')+'</div>').join('')+ends+'</div>';
 };
 setInterval(()=>{if(!document.hidden&&S.screen==='guildwar'&&!frame)void refresh();},15000);
})();
