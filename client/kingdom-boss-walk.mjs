import {connectAccounts,accountRealtimeConfig} from './account-client.mjs?v=admin-session-20261107';
import {connectOnlineWalk} from './online-walk.mjs?v=admin-session-20261107';
import {gameContext} from './kingdom-boss-feed.mjs?v=kingdom-boss-patrol-1';
import {KINGDOM_BOSS_AGGRO_RADIUS,kingdomBossIdlePosition} from '../supabase/kingdom-boss/rules.mjs?v=kingdom-boss-chase-2';

const scene=window.kingdomBossWalkScene,context=gameContext();
if(scene&&context?.code)mount(scene,context);

function drawBossMarker(context,x,y,radius){
 context.beginPath();
 context.arc(x,y,radius,0,Math.PI*2);
 context.fillStyle='#ae272d';
 context.fill();
 context.lineWidth=2;
 context.strokeStyle='#ffe283';
 context.stroke();
}

function drawBossHealth(context,x,y,hp,maxHP){
 if(!Number.isFinite(hp)||!Number.isFinite(maxHP)||maxHP<=0)return;
 const current=Math.max(0,Math.min(hp,maxHP));
 const width=138,height=15,left=x-width/2;
 context.fillStyle='#28131a';
 context.fillRect(left,y,width,height);
 context.fillStyle='#b52738';
 context.fillRect(left,y,width*current/maxHP,height);
 context.lineWidth=1;
 context.strokeStyle='#ffe283';
 context.strokeRect(left,y,width,height);
 context.font='bold 11px Tahoma';
 context.textBaseline='middle';
 context.lineWidth=3;
 context.strokeStyle='#13090e';
 context.fillStyle='#fff4d5';
 const label=`HP ${Math.round(current)} / ${Math.round(maxHP)}`;
 context.strokeText(label,x,y+height/2,width-8);
 context.fillText(label,x,y+height/2,width-8);
}

// Full-body walking clips from the hex roster for species outside the field
// catalogues. Floating species without a walk cycle use their animated idle.
const bossClips={
 "solar_sovereign":{"src":"https://zycmmtvubzyxduxqpuzl.supabase.co/storage/v1/object/public/soulbeast-game-assets/hex-trial/8a39bf93a1d504766fdddf501efc8213681eaf4e47130f6ba0981fe32ed9a3d5.webp","cell":256,"columns":5,"anchor":[115,172],"scale":1.55,"count":23,"fps":30},
 "eclipse_wolf":{"src":"https://zycmmtvubzyxduxqpuzl.supabase.co/storage/v1/object/public/soulbeast-game-assets/hex-trial/b9cea7d3451455502f738278d1b1bdc28536445cfb69b2441d3bb7c253fa1843.webp","cell":256,"columns":5,"anchor":[140,178],"scale":1.42,"count":24,"fps":30},
 "legend2_tricephalos":{"src":"https://zycmmtvubzyxduxqpuzl.supabase.co/storage/v1/object/public/soulbeast-game-assets/hex-trial/4478ffcbd021eff6d0e7b3dac8a7afcc0cdbe52f15787fb5281d588489210119.webp","cell":256,"columns":5,"anchor":[126,179],"scale":1.48,"count":21,"fps":30},
 "tide-dragon-lancer":{"src":"https://zycmmtvubzyxduxqpuzl.supabase.co/storage/v1/object/public/soulbeast-game-assets/hex-trial/0bb285a4a589fd28f3ff9d8184bcbbca08f211731be13188e6d63656bc6da54b.webp","cell":256,"columns":5,"anchor":[157,188],"scale":1.29,"count":14,"fps":24},
 "emerald-gorgon":{"src":"https://zycmmtvubzyxduxqpuzl.supabase.co/storage/v1/object/public/soulbeast-game-assets/hex-trial/224f339ac1c983a51c2356327df96d5207a1a312c4cd93bbd6318aa3e8a1e287.webp","cell":256,"columns":5,"anchor":[154,184],"scale":1.37,"count":10,"fps":24},
 "solar_pentadrake":{"src":"https://zycmmtvubzyxduxqpuzl.supabase.co/storage/v1/object/public/soulbeast-game-assets/hex-trial/7fc087bcc1937e6ff05611b32a21a301c109fb761f4bac6d8375bf8e8045a277.webp","cell":256,"columns":5,"anchor":[112,179],"scale":1.48,"count":21,"fps":30},
 "solar_mortivar":{"src":"https://zycmmtvubzyxduxqpuzl.supabase.co/storage/v1/object/public/soulbeast-game-assets/battle-ui-v1/sprites-v1/5e0027b2880decc5926076d604cd11b349c1c004d8dc35c4aa5cb5f5c70bd0ce.webp","fps":21.003,"count":49,"interpolate":false,"cell":342,"anchor":[122.45603010141159,300.8],"scale":1,"columns":7},
 "solar_aureolith":{"src":"https://zycmmtvubzyxduxqpuzl.supabase.co/storage/v1/object/public/soulbeast-game-assets/hex-trial/bd0d54f4b4ff3b8fd6003002f6b1571a7a7ca1e1d6b4a785d629b094eb371302.webp","cell":256,"columns":5,"anchor":[137,193],"scale":1.19,"count":8,"fps":24},
 "solar_heliotheon":{"src":"https://zycmmtvubzyxduxqpuzl.supabase.co/storage/v1/object/public/soulbeast-game-assets/battle-ui-v1/sprites-v1/d5f1862a34694342e3437d397f6f4f9b97c942925cd30a7cc46607f4da9d1a8b.webp","fps":21.003,"count":49,"interpolate":false,"cell":393,"anchor":[148.83298345484624,265.8255265245897],"scale":1,"columns":7},
 "solar_ferroth":{"src":"https://zycmmtvubzyxduxqpuzl.supabase.co/storage/v1/object/public/soulbeast-game-assets/hex-trial/e033488571a0e643fd498cf34b866e7c1fa0bca64fcfa743874332080bcda93d.webp","cell":256,"columns":5,"anchor":[120,194],"scale":1.19,"count":24,"fps":30},
 "solar_cryostag":{"src":"https://zycmmtvubzyxduxqpuzl.supabase.co/storage/v1/object/public/soulbeast-game-assets/hex-trial/3efecd2e26495c3ef2ff9cfdac4e9485c975f31a3012fcb5e68e0ad1d077c21d.webp","cell":256,"columns":5,"anchor":[134,189],"scale":1.18,"count":24,"fps":30},
 "solar_raijaku":{"src":"https://zycmmtvubzyxduxqpuzl.supabase.co/storage/v1/object/public/soulbeast-game-assets/hex-trial/5baba97fa3733b62fd9697d65f9c07fadf59bdb16ffa10e2340314abc825a9eb.webp","cell":256,"columns":5,"anchor":[139,185],"scale":1.27,"count":24,"fps":30},
 "solar_thalassyr":{"src":"https://zycmmtvubzyxduxqpuzl.supabase.co/storage/v1/object/public/soulbeast-game-assets/battle-ui-v1/sprites-v1/d37ea0ff096db4c08a0ed3cb10e78687186a3c449c4439e8c8d5afa586eefc27.webp","fps":21.003,"count":49,"interpolate":false,"cell":257,"anchor":[111.0,202.5531914893617],"scale":1,"columns":7},
 "fel-axe-drake":{"src":"https://zycmmtvubzyxduxqpuzl.supabase.co/storage/v1/object/public/soulbeast-game-assets/hex-trial/9316b38fd7518c4268cd9199ca4e9bc3a55f2a7f294416df634281ce44d7f4cf.webp","cell":256,"columns":5,"anchor":[146,190],"scale":1.23,"count":24,"fps":30},
 "violet-dread-rider":{"src":"https://zycmmtvubzyxduxqpuzl.supabase.co/storage/v1/object/public/soulbeast-game-assets/hex-trial/9650fd86a08e55b89dd09c554a81e71e50c04bdaba790bdd7e86776eee4196d6.webp","cell":256,"columns":5,"anchor":[148,200],"scale":1.1,"count":24,"fps":30},
 "crimson-wing-demon":{"src":"https://zycmmtvubzyxduxqpuzl.supabase.co/storage/v1/object/public/soulbeast-game-assets/hex-trial/6185da1ef88da27c9ce4c12f84f6f66f6a1d5ef190eee20dc523959f853e2971.webp","cell":256,"columns":5,"anchor":[123,218],"scale":0.84,"count":24,"fps":30},
 "golden-staff-monkey":{"src":"https://zycmmtvubzyxduxqpuzl.supabase.co/storage/v1/object/public/soulbeast-game-assets/hex-trial/c3cf2f45047f22cee753040e211d66d0ca0df57132b7584cc42332805761f8ae.webp","cell":256,"columns":5,"anchor":[130,214],"scale":0.87,"count":24,"fps":30}
};
function createBossArt(){
 const rare=window.RareBossSprites?.create();
 let living,actor,model,clip,image,isRare;
 function clear(){
  rare?.release();living?.dispose();model?.release();
  living=actor=model=image=clip=null;isRare=false;
 }
 async function sync(sp){
  clear();
  isRare=!!rare&&window.RareBeastWalkCatalog?.some(entry=>entry.id===sp);
  if(isRare)return rare.sync(sp);
  const spec=window.LivingBeasts?.model(sp);
  if(spec){
   actor={beastModelId:spec.id,x:0,y:0};
   living=window.LivingBeasts.create({maxActors:1,preloadFallback:true});
   return living.preload([actor]);
  }
  model=window.sealerSprites?.createModel?.({beast:true});
  void model?.sync(sp);
  clip=bossClips[sp];
  if(clip){image=new Image();image.src=clip.src;}
 }
 function draw(c,x,y,size,heading,time,moving){
  if(isRare)return rare.draw(c,x,y,size,heading,time,moving,true);
  if(living)return living.draw(c,actor,x,y,size,time,{heading,moving});
  if(model?.draw(c,x,y,size,heading,moving,false))return true;
  if(!image?.naturalWidth)return false;
  const {anchor,scale,cell,columns,count,fps}=clip;
  const frame=Math.floor(time*fps)%count,k=size*.72*scale/160;
  c.save();c.translate(x,y);c.scale(heading>0&&heading<4?-k:k,k);
  c.drawImage(image,frame%columns*cell,Math.floor(frame/columns)*cell,cell,cell,-anchor[0],-anchor[1],cell,cell);
  c.restore();return true;
 }
 addEventListener('pagehide',e=>{if(!e.persisted)clear()});
 return {sync,draw,clear};
}

function mount(scene,context){
 const account=connectAccounts(()=>{}),connection=connectOnlineWalk(undefined,{client:account});
 const send=(action,extra)=>account.game('kingdom_boss_'+action,{code:context.code,...extra},context.environment);
 const doneKey='soulbeast-kb-battle:'+context.environment+':'+context.code;
 const button=document.createElement('button');button.type='button';button.hidden=true;
 button.style.cssText='position:fixed;z-index:85;top:calc(var(--walk-top, 0px) + 70px);left:10px;padding:7px 10px;max-width:52vw;background:#102831ed;border:1px solid #e4bc68;color:#ffedb1;border-radius:9px;font:600 12px Tahoma,sans-serif';
 document.body.append(button);button.onclick=()=>{if(scene.canMove()||scene.overview())scene.openMap();};
 const art=createBossArt();
 let event=null,sprite='',frame=null,fight=null,queued=null,lastMove=0,ready=false,visible=false,waitTurn=null,
  polling=null,requesting=false,withdrawing=false,stayClear=false,resumed=false,feedback=null;
 let health=null,healthWatch=null,realtimeClient=null,motion=null,playerPosition=null;
 let impact=null;
 const impactDuration=260;
 const sameMap=()=>event?.country===scene.country&&(!scene.containsBoss||scene.containsBoss(event));
 const now=()=>window.SoulbeastKingdomBoss?.now()??Date.now();
 const active=()=>event?.status==='active'&&now()<event.end;
 function bossPosition(){
  if(impact?.to){
   const t=Math.max(0,Math.min(1,(performance.now()-impact.at)/impactDuration));
   const {from,to}=impact;
   return {x:from.x+(to.x-from.x)*t*t,y:from.y+(to.y-from.y)*t*t,dir:to.dir};
  }
  if(!event?.position)return null;
  if(event.motion==='patrol'&&event.home)return kingdomBossIdlePosition(event.home,event.idleSince,now());
  if(!motion||event.motion==='patrol')return event.position;
  const t=Math.min(1,(performance.now()-motion.at)/motion.duration);
  const {from,to}=motion;
  return {x:from.x+(to.x-from.x)*t,y:from.y+(to.y-from.y)*t,dir:to.dir};
 }
 function stopHealthWatch(){
  const previous=healthWatch;
  healthWatch=null;
  if(previous?.channel)void realtimeClient.removeChannel(previous.channel).catch(()=>{});
 }
 async function watchHealth(){
  const round=event?.id;
  if(document.hidden||!sameMap()||!active()||!/^[0-9]+$/.test(round)||!['live','test'].includes(context.environment)){
   stopHealthWatch();return;
  }
  if(healthWatch?.round===round){
   if(healthWatch.channel&&Date.now()-healthWatch.authAt>60000){
    healthWatch.authAt=Date.now();
    void realtimeClient.realtime.setAuth().catch(()=>{});
   }
   return;
  }
  stopHealthWatch();
  const watch={round,channel:null,authAt:0};
  healthWatch=watch;
  try{
   if(!realtimeClient){
    const {createClient}=await import('https://esm.sh/@supabase/supabase-js@2.76.1');
    if(healthWatch!==watch)return;
    const {url,key}=accountRealtimeConfig;
    realtimeClient=createClient(url,key,{accessToken:()=>account.sessions.token()});
   }
   await realtimeClient.realtime.setAuth();
   if(healthWatch!==watch)return;
   watch.authAt=Date.now();
   const channel=realtimeClient.channel(`sb-kb-hp:${context.environment}:${round}`,{config:{private:true}});
   watch.channel=channel;
   channel.on('broadcast',{event:'hp'},({payload})=>{
    if(healthWatch!==watch||payload?.id!==event?.id||!Number.isSafeInteger(payload.rev)||
       payload.rev<=(health?.rev??event.rev)||!Number.isFinite(payload.hp)||!Number.isFinite(payload.maxHP)||payload.maxHP<=0)return;
    health=payload;
    if(payload.status!=='active')void window.SoulbeastKingdomBoss?.refresh();
   }).subscribe(status=>{
    if(healthWatch===watch&&status==='SUBSCRIBED')void window.SoulbeastKingdomBoss?.refresh();
   });
  }catch{
   if(healthWatch===watch)stopHealthWatch();
  }
 }
 document.addEventListener('visibilitychange',()=>void watchHealth());
 addEventListener('pagehide',stopHealthWatch);
 addEventListener('pageshow',e=>{if(e.persisted)void watchHealth();});
 const sync=e=>{
  if(event?.id!==e?.id){stayClear=false;resumed=false;lastMove=0;health=null;motion=null;}
  else if(e?.position&&e.motionAt!==event?.motionAt){
   const interval=e.motionAt-event.motionAt;
   motion={from:bossPosition()||e.position,to:e.position,at:performance.now(),
    duration:Number.isFinite(interval)?Math.max(140,Math.min(600,interval)):300};
  }
  event=e;button.hidden=!sameMap()||!active()||!!frame;
  if(!button.hidden){button.textContent='บอสอาณาจักร · '+event.name;button.title='ดูตำแหน่งบอสบนแผนที่ประเทศ';}
  if(sameMap()&&active()&&sprite!==event.species){sprite=event.species;art.sync(sprite).catch(()=>{});}
  else if(sprite&&(!sameMap()||!active())){sprite='';art.clear();}
  void watchHealth();
 };
 addEventListener('soulbeast-kingdom-boss-update',e=>sync(e.detail));
 sync(window.SoulbeastKingdomBoss?.event||null);
 const update=data=>{if(data.event)window.SoulbeastKingdomBoss?.accept(data.event);};
 async function confirmContact(contact,round,from){
  const arrival={...playerPosition};
  const dx=arrival.x-from.x,dy=arrival.y-from.y,distance=Math.hypot(dx,dy*.64);
  const reach=distance>25?(distance-25)/distance:0;
  const entry={at:performance.now(),painted:contact.kind!=='boss',reply:null};
  if(contact.kind==='boss'){
   const dir=distance>1?(Math.round(-Math.atan2(dx,dy*.64)/(Math.PI/4))+8)%8:from.dir||0;
   const to={x:from.x+dx*reach,y:from.y+dy*reach,dir};
   // If the sprites already overlap, give the boss room for a short lunge.
   const angle=dir*Math.PI/4;
   const start=distance<46?{x:to.x+Math.sin(angle)*46,y:to.y-Math.cos(angle)*46/.64}:from;
   Object.assign(entry,{from:start,to});
  }
  impact=entry;
  scene.pause();
  try{
   await connection.flush(true);
   const save=JSON.parse(sessionStorage.getItem('soulbeast-online-walk-v1')||'null');
   if(save?.code!==context.code||save.environment!==context.environment||!(Number(save.revision)>0))throw Error('save_conflict');
   const reply=await send('move',{round,confirmContact:contact.id,expectedSaveAt:Number(save.revision)});
   update(reply);
   if(reply.fight?.battle){entry.reply=reply;return;}
   if(contact.kind==='boss'&&active())report('จังหวะเข้าต่อสู้หมดเวลา · ลองเดินเข้าหาบอสอีกครั้ง');
  }finally{
   if(!entry.reply){impact=null;scene.resume();}
  }
 }
 function report(text){
  feedback?.remove();const message=document.createElement('p');feedback=message;message.setAttribute('role','status');message.textContent=text;
  message.style.cssText='position:fixed;left:8px;right:8px;bottom:100px;z-index:10001;margin:auto;max-width:380px;padding:10px;background:#102831;color:#ffedb1;border:1px solid #e4bc68;border-radius:8px;text-align:center;pointer-events:none';
  document.body.append(message);setTimeout(()=>{message.remove();if(feedback===message)feedback=null;},2800);
 }
 let field=null;
 function drawBattle(){
  if(!ready||!fight||!frame)return;
  if(field){field.show(fight);return;}
  const p=window.walkPresence?.player();
  frame.contentWindow.postMessage({type:'party-battle-state',code:context.code,auto:true,clockOffset:0,
   member:p?{name:p.name,cls:p.cls,gender:p.gender,country:p.country,level:p.lv}:null,
   run:{...fight,status:fight.status==='active'?'active':'done',presentation:{turn:fight.turn}}},location.origin);
 }
 function show(data){
  if(!data.fight?.battle)return;
  const stored=readBattle();if(stored?.id===data.fight.id&&stored.done)return;
  if(!scene.canMove()){queued=data;return;}
  fight=data.fight;fight.round=data.event.id;fight.respawn=data.respawn;fight.hospital=data.hospital;
  sessionStorage.setItem(doneKey,JSON.stringify({id:fight.id,round:fight.round}));
  frame=document.createElement('iframe');frame.id='regionMenu';frame.title='ต่อสู้กิจกรรมบอสอาณาจักร';
  const opened=frame;
  const legacy=()=>{if(opened!==frame)return;field?.stop();field=null;ready=visible=false;clearTimeout(polling);waitTurn=null;frame.src=new URL('../tools/town-walk-demo/menu.html?v=projectile-2&partyBattle=1&kingdomBoss=1&city='+scene.country+'-capital',import.meta.url);};
  if((context.environment==='live'||(context.environment==='test'&&sessionStorage.getItem('soulbeast-new-battle-test')!=='off'))){
   import('./kingdom-battle-field.mjs?v=kb-tactics-131').then(({kingdomBattleField})=>{
    if(opened!==frame)return;
    field=kingdomBattleField(frame,context.code,scene.country==='blue'?'moon-1':scene.country==='red'?'dragon-1':'training-1',()=>{
     if(fight?.status==='active'&&!withdrawing&&!requesting){withdrawing=true;clearTimeout(polling);void advance(true);}
    },legacy,data.fight.hex?data.fight.seat:null,data.fight.hex?.rules==='lab-v1');
   }).catch(legacy);
  }else legacy();
  frame.style.cssText='position:fixed;inset:0;width:100%;height:100%;border:0;z-index:10000;background:#122b40';
  scene.pause();button.hidden=true;document.body.append(frame);
 }
 function readBattle(){try{return JSON.parse(sessionStorage.getItem(doneKey)||'null');}catch{return null;}}
 function close(){
  clearTimeout(polling);polling=null;field?.stop();field=null;frame?.remove();frame=null;ready=visible=false;waitTurn=null;stayClear=true;
  sessionStorage.setItem(doneKey,JSON.stringify({id:fight.id,round:fight.round,done:true}));
  const respawn=fight.respawn,hospital=fight.hospital,reward=fight.reward;fight=null;
  if(respawn){location.assign(new URL('../tools/town-walk-demo/index.html?city='+encodeURIComponent(respawn)+(hospital?'&arrival=hospital':''),import.meta.url));return;}
  scene.resume();sync(event);
  if(reward)void connection.reloadWalk().then(()=>{scene.refresh();for(const id of ['hudTop','hudBottom'])document.getElementById(id)?.contentWindow?.postMessage({type:'walk-hud-refresh'},location.origin);}).catch(()=>{});
 }
 function schedule(ms=520){clearTimeout(polling);if(visible&&fight?.status==='active'&&!document.hidden)polling=setTimeout(()=>void advance(),ms);}
 async function advance(leave=false){
  if(!fight||requesting||document.hidden||fight.status!=='active'){if(leave)schedule();return;}
  requesting=true;
  const prev=fight,round=prev.round;
  try{
   const data=await send(leave?'leave':'poll',{round,fight:prev.id,turn:prev.turn});update(data);
   if(fight!==prev)return;
   if(!data.fight){fight={...prev,status:'expired',result:'expired'};drawBattle();return;}
   fight={...data.fight,round,respawn:data.respawn,hospital:data.hospital};drawBattle();
   if(fight.status==='active'){
    if(fight.turn!==prev.turn&&fight.battle.effects?.length){waitTurn=fight.turn;schedule(10000);}
    else schedule();
   }
  }catch{report('เชื่อมต่อการต่อสู้ขัดข้อง · กำลังลองใหม่');schedule(2200);}
  finally{requesting=false;withdrawing=false;}
 }
 addEventListener('message',e=>{
  if(e.origin!==location.origin||e.source!==frame?.contentWindow)return;
  const d=field?field.message(e.data):e.data;if(d?.type==='party-battle-ready'){ready=true;drawBattle();return;}
  if(!fight||d?.battle!==fight.id)return;
  if(d.type==='party-battle-visible'){visible=true;if(fight.status==='active')schedule();}
  if(d.type==='party-battle-presented'&&d.turn===waitTurn){waitTurn=null;schedule();}
  if(d.type==='party-battle-done'&&fight.status!=='active')close();
  if(d.type==='kingdom-boss-withdraw'&&!withdrawing&&!requesting){withdrawing=true;clearTimeout(polling);void advance(true);}
 });
 document.addEventListener('visibilitychange',()=>{if(document.hidden)clearTimeout(polling);else if(waitTurn!=null)schedule(1500);else schedule();});

 const returnKey='sb-multiplayer-return:'+[context.environment,context.owner,context.code].join(':');
 let returning=JSON.parse(sessionStorage.getItem(returnKey)||'null'),retryReturnAt=0;
 async function move(){
  if(returning?.kind==='kingdom'&&returning.country===scene.country){
   if(requesting||frame||document.hidden||!scene.canMove()||Date.now()<retryReturnAt)return;
   requesting=true;
   try{
    const data=await send('poll',{round:returning.round,fight:returning.id,turn:-1});
    update(data);
    if(data.fight?.id===returning.id&&data.fight.status==='active')show(data);
    else report('การต่อสู้นี้สิ้นสุดแล้ว');
    returning=null;sessionStorage.removeItem(returnKey);
   }catch{retryReturnAt=Date.now()+4000;report('กำลังเชื่อมต่อห้องบอสอาณาจักรอีกครั้ง');}
   finally{requesting=false;}
   return;
  }
  if(requesting||frame||!active()||!sameMap()||document.hidden||!scene.canMove())return;
  const position=playerPosition;
  const boss=bossPosition();if(!boss)return;
  const distance=Math.hypot(position.x-boss.x,(position.y-boss.y)*.64);
  const home=event.home||event.position,homeDistance=Math.hypot(position.x-home.x,(position.y-home.y)*.64);
  if(distance>110)stayClear=false;
  const prior=readBattle(),resume=!resumed&&prior?.round===event.id&&!prior.done;
  if(queued){const next=queued;queued=null;show(next);if(frame)return;}
  const near=distance<KINGDOM_BOSS_AGGRO_RADIUS+200||event.motion==='chase';
  if(!resume&&(Math.min(distance,homeDistance)>540||stayClear||Date.now()-lastMove<(near?250:700)))return;
  const round=event.id;lastMove=Date.now();requesting=true;
  try{
   let data;
   if(resume){resumed=true;data=await send('poll',{round,fight:prior.id,turn:-1});}
   else{
    if(!scene.canMove()||event?.id!==round||document.hidden)return;
    const {x,y,running}=playerPosition;
    data=await send('move',{round,map:scene.country,x,y,running,deferFight:true});
   }
   const from=bossPosition()||boss;
   update(data);
   if(data.fight)show(data);
   else if(data.contact&&data.event?.id===round&&scene.canMove()&&!document.hidden)await confirmContact(data.contact,round,from);
  }catch(error){lastMove=Date.now()+1200;if(distance<90||error.message==='save_conflict')report(error.message==='save_conflict'?'บันทึกตัวละครก่อนเริ่มสู้กับบอส':'ยังเข้าร่วมไม่ได้ · ลองเดินเข้าหาบอสอีกครั้ง');}
  finally{requesting=false;}
 }
 window.walkKingdomBoss={tick(position,running){
  playerPosition=scene.toServer?scene.toServer({x:position.x,y:position.y,running},event):{x:position.x,y:position.y,running};
  if(impact){
   if(impact.reply&&(impact.painted||!active()||!sameMap())){
    const next=impact.reply;impact=null;scene.resume();show(next);
   }
   return;
  }
  if(!requesting&&!frame)void move();
 },
 drawMinimap(context,worldWidth,worldHeight){
  if(!sameMap()||!active())return;
  const boss=bossPosition();if(!boss)return;
  const local=scene.fromServer?scene.fromServer(boss,event):boss;
  const x=local.x/worldWidth*context.canvas.width;
  const y=local.y/worldHeight*context.canvas.height;
  context.save();
  drawBossMarker(context,x,y,6);
  context.restore();
 },draw(c,x,y,zoom,overview,time,shadows){
  if(!sameMap()||!active())return;
  const boss=bossPosition();if(!boss)return;
  const local=scene.fromServer?scene.fromServer(boss,event):boss;
  const px=x(local.x),py=y(local.y,local.x);c.save();
  const running=!!impact?.to||event.motion==='chase'||event.motion==='return';
  if(overview){drawBossMarker(c,px,py,10);}
  else if(!art?.draw(shadows?.sprite(c,px,py)??c,px,py,154*zoom*1.25,boss.dir||0,running?time*1.7:time,!!event.motion,true)){c.beginPath();c.arc(px,py,20*zoom,0,Math.PI*2);c.fillStyle='#ae272d';c.fill();c.strokeStyle='#ffe283';c.stroke();}
  c.font='bold '+(overview?'13px':'14px')+' Tahoma';c.textAlign='center';c.lineWidth=4;c.strokeStyle='#081924';c.fillStyle='#ffe694';
  const name='♛ '+event.name+' · Lv '+event.level,labelY=py-(overview?16:188*zoom);c.strokeText(name,px,labelY);c.fillText(name,px,labelY);
  if(!overview){
   const latest=health&&health.rev>event.rev?health:event;
   drawBossHealth(c,px,labelY+5,latest.hp,latest.maxHP);
  }
  c.restore();
  if(!overview&&impact?.to&&performance.now()-impact.at>=impactDuration)impact.painted=true;
 }};
}
