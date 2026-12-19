import {blockedChat,cleanChat} from './chat-filter.mjs?v=team-1';

const words={
 th:{chat:'แชททีม',scope:'เฉพาะทีมเรา · ลบเมื่อจบแมตช์',left:'เหลือ {n}/20',send:'ส่ง',close:'ปิด',you:'คุณ',write:'พิมพ์ข้อความถึงทีม',empty:'ยังไม่มีข้อความในทีม',attack:'โจมตี',defend:'ป้องกัน',alert:'ระวัง',hint:'เลือกสัญญาณ แล้วแตะตำแหน่งบนแผนที่',pick:'แตะตำแหน่งบนแผนที่',wait:'ส่งได้อีกใน {n} วิ',sending:'กำลังส่ง…',team_wait:'รอสัญญาณครั้งถัดไป',team_position:'เลือกตำแหน่งบนแผนที่อีกครั้ง',team_limit:'ส่งครบ 20 ข้อความในแมตช์นี้แล้ว',team_language:'ส่งไม่ได้ กรุณาใช้คำสุภาพ',team_invalid:'กรุณาพิมพ์ข้อความ 1–240 ตัวอักษร',team_unavailable:'ยังส่งไม่ได้ ลองอีกครั้งเมื่อเชื่อมต่อแล้ว'},
 en:{chat:'Team chat',scope:'Team only · Cleared at match end',left:'{n}/20 left',send:'Send',close:'Close',you:'You',write:'Message your team',empty:'No team messages yet',attack:'Attack',defend:'Defend',alert:'Alert',hint:'Choose a signal, then tap the map',pick:'Tap a spot on the map',wait:'Ready in {n}s',sending:'Sending…',team_wait:'Wait for the next signal',team_position:'Choose a point on the map',team_limit:'All 20 messages used this match',team_language:'Please remove inappropriate language before sending.',team_invalid:'Enter 1–240 characters',team_unavailable:'Unable to send. Check your connection.'},
 'zh-CN':{chat:'队伍聊天',scope:'仅队友可见 · 本局结束后清空',left:'剩余 {n}/20',send:'发送',close:'关闭',you:'你',write:'发送给队友',empty:'暂无队伍消息',attack:'进攻',defend:'防守',alert:'注意',hint:'选择信号后点击地图上的位置',pick:'点击地图上的位置',wait:'{n}秒后可用',sending:'发送中…',team_wait:'请等待信号冷却',team_position:'请重新选择地图上的位置',team_limit:'本局已发送20条消息',team_language:'请修改不当用语后重试',team_invalid:'请输入1–240个字符',team_unavailable:'连接后再试'}
};
const $=id=>document.getElementById(id);
const t=(key,n)=>(words[window.SoulbeastLocale?.get()]??words.th)[key]?.replace('{n}',n)??words.th.team_unavailable;
const glyphs={
 chat:'<path d="M4 4h24v17H16l-8 6v-6H4z" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"/><circle cx="10" cy="12.5" r="1.8"/><circle cx="16" cy="12.5" r="1.8"/><circle cx="22" cy="12.5" r="1.8"/>',
 attack:'<g stroke="#321714" stroke-linejoin="round"><path d="M2 2l7 2 17 18-4 4L4 9Z M30 2l-7 2L6 22l4 4L28 9Z"/><path d="M14 24 8 30 2 24l6-6zM18 24l6 6 6-6-6-6z" fill="#f9ce76"/><path d="m3 17 12 12m2 0 12-12" stroke="#ffe4b2" stroke-width="3"/></g>',
 defend:'<path d="M16 2Q10 6 4 6v8q0 10 12 16 12-6 12-16V6Q22 6 16 2Z" stroke="#e7fdff" stroke-width="1.8"/><path d="M16 7v17q7-4 7-11v-3Z" fill="#1264ac"/>',
 alert:'<path d="M14 3Q16 0 18 3L30 26Q31 29 28 29H4Q1 29 2 26Z"/><path d="M14 10h4l-1 10h-2z" fill="#34200b"/><circle fill="#34200b" cx="16" cy="24" r="2"/>'
};
const symbol=key=>'<svg aria-hidden="true" viewBox="0 0 32 32" fill="currentColor">'+glyphs[key]+'</svg>';
const kinds=['attack','defend','alert'];
export function teamPanel({send,release,voice,clock,canChat,isWarp}){
 const arena=$('arena'),map=$('large-map'),canvas=$('full-map');
 // Static markup only. Names and all user-supplied content are inserted as text.
 arena.insertAdjacentHTML('beforeend',
  '<button type="button" id="team-chat-open" aria-haspopup="dialog" aria-controls="team-chat" hidden translate="no">'+symbol('chat')+'<b hidden></b></button>'+
  '<div id="team-preview" aria-live="polite" hidden translate="no"></div>'+
  '<dialog id="team-chat" aria-labelledby="team-title" translate="no">'+
  '<header>'+symbol('chat')+'<div><strong id="team-title"></strong><small id="team-scope"></small></div><b id="team-quota"></b><button type="button" id="team-close" class="secondary" autofocus>✕</button></header>'+
  '<div id="team-log" role="log" aria-live="polite" data-user-content></div>'+
  '<form id="team-compose" autocomplete="off"><input id="team-draft" enterkeyhint="send" maxlength="480" spellcheck="false"><button id="team-submit" type="submit"></button></form>'+
  '<div id="team-status" role="status"></div></dialog>');
 $('mini').insertAdjacentHTML('beforebegin','<i id="team-mini" aria-hidden="true"></i>');
 $('team-mini').append($('mini'));
 $('full-map-wrap').insertAdjacentHTML('beforeend','<div class="pin-layer" aria-hidden="true"></div>');
 $('map-chests').insertAdjacentHTML('afterend','<div id="team-signals" translate="no" hidden><div id="team-kinds">'+
  kinds.map(k=>'<button type="button" data-kind="'+k+'" aria-pressed="false">'+symbol(k)+'<strong></strong></button>').join('')+
  '</div><div id="team-tip" role="status"></div></div>');
 const dialog=$('team-chat'),open=$('team-chat-open'),badge=open.querySelector('b'),log=$('team-log'),preview=$('team-preview');
 const input=$('team-draft'),submit=$('team-submit'),quota=$('team-quota'),status=$('team-status');
 const signals=$('team-signals'),buttons=[...$('team-kinds').children],tip=$('team-tip');
 const pins=new Map();
 // A battle is an independent, same-origin document. Put a launcher in its
 // existing control row and keep the log, draft and quota in the parent only.
 function battleChat(){
  const frame=document.querySelector('iframe[src*="mode=colosseum&arenaStream=1"],iframe[src*="liveWorld=1&arena=1"]');
  const doc=frame?.contentDocument, bar=doc?.getElementById('labNav');
  if(!bar)return;
  let launch=bar.querySelector('#battle-team-chat');
  if(!channel){launch?.remove();return}
  if(!launch){
   launch=doc.createElement('button');launch.id='battle-team-chat';launch.type='button';
   launch.setAttribute('translate','no');launch.setAttribute('aria-haspopup','dialog');
   launch.innerHTML=symbol('chat')+'<b hidden></b>';
   launch.style.cssText='flex:none;position:relative;display:grid;place-items:center;width:38px;height:38px;min-height:38px;padding:6px;color:#ffe4ad;background:linear-gradient(#295463,#0b2531);border:1px solid #dcb46b;border-radius:50%;box-shadow:inset 0 0 0 2px #08121b';
   launch.querySelector('svg').style.cssText='width:23px;height:23px;pointer-events:none';
   launch.querySelector('b').style.cssText='position:absolute;right:-5px;top:-4px;padding:1px 4px;border-radius:12px;font-size:11px;color:white;background:#a93927;border:1px solid #ffe2a1';
   launch.onclick=()=>openChat();
   bar.insertBefore(launch,bar.querySelector('#sb-quality-open,#labSound'));
  }
  launch.title=t('chat');launch.setAttribute('aria-label',t('chat'));
  const n=launch.querySelector('b');n.hidden=!unread;set(n,String(unread));
 }
 window.addEventListener('message',e=>{
  if(channel&&e.origin===location.origin&&e.data?.type==='hex-world-ready')battleChat();
 });
 let member=null,channel='',left=20,readyAt=0,unread=0,seen=0,choice='',error='',pingError='',sending=false,pinging=false;
 let countdown,previewTimer;
 const set=(e,s)=>{if(e.textContent!==s)e.textContent=s;};
 function language(){
  open.title=t('chat');open.setAttribute('aria-label',t('chat'));
  set($('team-title'),t('chat'));set($('team-scope'),t('scope'));
  $('team-close').setAttribute('aria-label',t('close'));
  input.placeholder=t('write');input.setAttribute('aria-label',t('write'));set(submit,t('send'));
  log.dataset.placeholder=t('empty');
  for(const b of buttons)set(b.querySelector('strong'),t(b.dataset.kind));
  refreshChat();refreshMap();
 }
 function refreshChat(){
  set(quota,t('left',left));submit.disabled=!left||sending||!channel;
  input.readOnly=!left||sending;
  const text=error||(!left?'team_limit':sending?'sending':'');
  set(status,text?t(text):'');status.hidden=!text;
  badge.hidden=!unread;set(badge,String(unread));
  battleChat();
 }
 function read(){
  unread=0;preview.hidden=true;preview.textContent='';clearTimeout(previewTimer);refreshChat();
 }
 function fitKeyboard(){
  if(!dialog.open)return;
  const v=window.visualViewport;
  dialog.style.setProperty('--view-height',(v?.height??innerHeight)+'px');
  dialog.style.setProperty('--view-top',(v?.offsetTop??0)+'px');
  dialog.toggleAttribute('data-short',(v?.height??innerHeight)<225);
 }
 for(const event of ['resize','scroll'])window.visualViewport?.addEventListener(event,fitKeyboard);
 function openChat(){
  if(!channel||!canChat()||dialog.open)return;
  release();read();dialog.showModal();fitKeyboard();log.scrollTop=log.scrollHeight;
 }
 open.onclick=openChat;
 $('team-close').onclick=()=>dialog.close();
 dialog.addEventListener('keydown',e=>e.stopPropagation());
 dialog.addEventListener('keyup',e=>e.stopPropagation());
 input.addEventListener('input',()=>{error='';refreshChat()});
 $('team-compose').onsubmit=e=>{
  e.preventDefault();
  if(!dialog.open||submit.disabled)return;
  const text=cleanChat(input.value);
  error=!text?'team_invalid':blockedChat(text)?'team_language':'';
  if(!error){
   sending=send({type:'teamChat',text});
   if(!sending)error='team_unavailable';
  }
  refreshChat();
 };
 function addPost(item,historical){
  const own=item.id===member.id;
  const line=document.createElement('div'),name=document.createElement('bdi'),text=document.createElement('bdi');
  name.textContent=own?t('you'):item.name;text.textContent=item.text;
  line.className=own?'team-own':'team-friend';line.append(name,text);
  const end=log.scrollHeight-log.scrollTop-log.clientHeight<25;
  log.append(line);
  if(dialog.open&&(end||own))log.scrollTop=log.scrollHeight;
  if(!own&&!dialog.open&&!historical){
   unread++;
   preview.textContent=item.name+' · '+item.text;
   preview.hidden=false;
   clearTimeout(previewTimer);previewTimer=setTimeout(()=>{preview.hidden=true;preview.textContent=''},4400);
  }
 }
 function refreshMap(){
  clearTimeout(countdown);
  const visible=!!channel&&!isWarp();
  signals.hidden=!visible;
  map.toggleAttribute('data-team-signals',visible);
  const wait=Math.max(0,readyAt-clock());
  for(const b of buttons){
   b.disabled=pinging||wait>0;
   b.setAttribute('aria-pressed',String(choice===b.dataset.kind));
  }
  canvas.classList.toggle('team-aim',!!choice);
  set(tip,pingError?t(pingError):pinging?t('sending'):wait?t('wait',Math.ceil(wait/1000)):
   choice?t(choice)+' · '+t('pick'):t('hint'));
  if(visible&&wait)countdown=setTimeout(refreshMap,Math.min(1000,(wait-1)%1000+12));
 }
 for(const b of buttons)b.onclick=()=>{
  choice=choice===b.dataset.kind?'':b.dataset.kind;pingError='';refreshMap();
 };
 canvas.addEventListener('click',ev=>{
  if(!choice||!channel||isWarp()||!map.open||pinging||clock()<readyAt)return;
  const r=canvas.getBoundingClientRect();
  const x=(ev.clientX-r.left)/r.width,y=(ev.clientY-r.top)/r.height;
  if(!(x>=0&&x<=1&&y>=0&&y<=1))return;
  pinging=send({type:'teamPing',kind:choice,x,y});
  if(!pinging)pingError='team_unavailable';
  choice='';refreshMap();
 });
 map.addEventListener('close',()=>{choice='';pingError='';refreshMap()});
 function removePin(key){
  const obj=pins.get(key);if(!obj)return;
  clearTimeout(obj.timer);obj.nodes.forEach(e=>e.remove());pins.delete(key);
 }
 function renderPins(active,announce=false){
  for(const key of pins.keys())if(!active.some(p=>p.id===key))removePin(key);
  for(const p of active){
   if(p.until<=clock()||!kinds.includes(p.kind))continue;
   if(pins.get(p.id)?.until===p.until)continue;
   removePin(p.id);
   const nodes=[$('team-mini'),$('full-map-wrap').querySelector('.pin-layer')].map(layer=>{
    const e=document.createElement('i');e.className='team-pin';e.dataset.kind=p.kind;
    e.innerHTML=symbol(p.kind);e.style.left=(p.x*100)+'%';e.style.top=(p.y*100)+'%';
    layer.append(e);return e;
   });
   const pin={nodes,until:p.until,timer:setTimeout(()=>removePin(p.id),Math.max(0,p.until-clock()))};
   pins.set(p.id,pin);
   // The server echoes a successful signal to its sender as well. Both map
   // layers share this pin, so the announcer gets exactly one cue per signal.
   if(announce)voice.play('colosseum-announcer/team-'+p.kind,()=>pins.get(p.id)===pin&&clock()<pin.until);
  }
 }
 function reset(){
  channel='';member=null;seen=0;readyAt=0;left=20;
  choice=error=pingError='';sending=pinging=false;open.hidden=true;
  input.value='';log.replaceChildren();read();renderPins([]);voice.refresh();refreshMap();
  if(dialog.open)dialog.close();
 }
 function state(p){
  if(!p||member&&(p.id!==member.id||p.side!==member.side)){
   if(member||channel)reset();
   if(!p)return;
  }
  if(dialog.open&&member?.phase!==p.phase)dialog.close();
  member=p;open.hidden=!channel;
 }
 function sync(m){
  if(!member||m.me!==member.id||m.side!==member.side)return;
  if(channel&&channel!==m.room){const p=member;reset();member=p}
  // On reconnect draw existing markers silently, just like the chat backlog.
  const live=channel===m.room;
  channel=m.room;open.hidden=false;
  if(m.start!==seen){seen=0;log.replaceChildren()}
  m.posts.forEach((item,i)=>addPost(item,m.start+i<m.backlog));
  seen=m.start+m.posts.length;
  if(sending&&m.left<left){input.value='';error='';sending=false}
  if(pinging&&m.readyAt>readyAt){pinging=false;pingError=''}
  left=m.left;readyAt=m.readyAt;
  renderPins(m.pings,live);refreshMap();refreshChat();
 }
 function reject(action,message){
  if(action==='teamChat'){sending=false;error=message;refreshChat()}
  else{pinging=false;pingError=message;refreshMap()}
 }
 language();
 window.addEventListener('soulbeast-language-change',language);
 return {sync,state,reset,disconnect:reset,reject,get open(){return dialog.open},
  showMap(){choice='';pingError='';refreshMap()}};
}
