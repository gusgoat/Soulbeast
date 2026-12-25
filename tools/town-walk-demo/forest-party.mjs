import {openForest} from '../../assets/forest-walk/forest-25d.js?v=party-sites-1';
import {WELLS} from '../../assets/forest-walk/wells.js?v=binding-release-1';
import {createWellEffects,startWellAudio} from '../../assets/forest-walk/well-effects.js?v=slopes-1';
import {forestServices,places} from './forest-party-sites.mjs?v=story-panels-2';
import {connectDungeonParty,partyMotion,partySessionKey} from '../../client/dungeon-party.mjs?v=party-vitals-1';
import {regionalPartyCommand} from '../../client/regional-dungeon-party.mjs';
import {regionalFight} from '../../outputs/dungeon-layout-design-20261125/mine-scene/regional-fight.mjs?v=forest-party-1';
import {appendPose,readPose} from '../../outputs/dungeon-layout-design-20261125/mine-scene/party-walk-sync.mjs';
import {roomBackExit} from '../../client/room-back-exit.mjs?v=1';

import {forestHud} from './forest-party-hud.mjs?v=3';
const $=id=>document.getElementById(id),params=new URL(location.href).searchParams;
const room=params.get('room'),key=params.get('dungeon'),zone=Number(key?.at(-1));
const themes=['','moonlight','mist','desert','dragon','heaven','demon','training','binding'];
const backgrounds=['','moon-1','immortal-1','desert-1','dragon-1','heaven-1','castle-throne','training-1','darkforest-1'];
const tracks=['','peace','jungle','desert','snow','castle','lava','jungle','deepMine'];
const forestPartyBosses={"1":{"name":"ราชาทานุกิ","lv":9,"levels":[9]},"2":{"name":"จิ้งจอกพันปี","lv":17,"levels":[14,17]},"3":{"name":"สฟิงซ์ผู้เฝ้าสุสาน","lv":25,"levels":[22,25]},"4":{"name":"มังกรเพลิงโบราณ","lv":37,"levels":[33,33,37]},"5":{"name":"นีดฮ็อกผู้กัดกินรากโลก","lv":50,"levels":[45,45],"pair":"nidhogg"},"6":{"name":"จอมมารผู้ครองรัตติกาล","lv":60,"levels":[40,40],"generals":true},"7":{"name":"หัวหน้าฝูงแจ็กคาโลป","lv":5,"levels":[]},"8":{"name":"เฟอร์รอธ จักรพรรดิปีศาจเหล็กทมิฬ","lv":60,"levels":[45,45],"partner":"solar_mortivar"}};
function partyDoorPreview(zone){
 const b=forestPartyBosses[zone],count=b.levels.length;
 const name=b.partner?'เฟอร์รอธและมอร์ทิวาร์':b.name;
 const allies=b.generals?'แม่ทัพปีศาจ '+count+' คน':count?'สมุน '+count+' ตัว':'ไม่มีสมุน';
 return name+(b.pair?' ×2':'')+' Lv '+b.lv+' · '+allies;
}
const labels={shadow:'ฝูงอสูร',camp:'โจรป่า',stranger:'นักผจญภัยปริศนา',boss:'บอสประจำป่า',entrance:'ทางเข้าป่า'};
let hintTimer,leaving=false,exitResult,exitUncertain=false;
function say(text){
 clearTimeout(hintTimer);$('hint').textContent=text;
 hintTimer=setTimeout(()=>{if(!done&&$('retry').hidden)$('hint').textContent=''},3500);
}
const read=()=>JSON.parse(sessionStorage.getItem('soulbeast-walk-preview-player-v1'));
let route=null;
function partyQuestRoute(player,plan,cleared){
 const id=player?.worldQuests?.tracked;
 if(!id||!window.WalkQuestEngine?.drawRoute)return null;
 const quest=window.WorldQuestData.quests.find(q=>q.id===id);
 const d=window.WalkQuestEngine.trackedDestination(player,quest);
 if(!d)return null;
 if(!plan)return {kind:'return',via:true};
 if(plan.kind==='site')return {kind:'trail',via:true};
 if(plan.kind==='boss'){
  const target=d.type==='boss'&&d.zone===zone&&(zone!==7||d.country===player.country);
  return {kind:'boss',via:!target};
 }
 if(!cleared&&plan.kind!=='entrance')return {kind:'foe',via:true};
 return {kind:'trail',via:true};
}
const peers=new Map(),avatars=new Map();
let session,rpc,state,scene,plan,motion,fight,guard,timer,hero,foe,renderer,mixer;
let loading=false,fetching=false,closed=false,done=false,cleared=false,last=0,retryAt=0;
let water,waterMuted,atExit=false;
const services=forestServices({send:(...args)=>fight.trap(...args),pause,leave:location=>leave(false,location),
 battle:()=>contact(true),fallen:()=>leave(true),
 stop:()=>closed||leaving||done||loading||hud.open||fight.busy,
 async refresh(){
  if(plan.claimed&&plan.chest){plan.chest=false;scene?.finishGladeChest();$('openChest').hidden=true}
  const {connectOnlineWalk}=await import('../../client/online-walk.mjs?v=party-auto-return-1');
  await connectOnlineWalk().reloadWalk({settledBattle:true});
  hero.sync(read());hud.refresh();
 },
 resume(){
  if(done||closed||leaving||fight.busy||hud.open)return;
  scene?.setPaused(false);
  void sync(undefined,false,true);
 }});
const hud=forestHud({read,zone,pause,
 available:()=>!leaving&&!exitResult&&!!scene&&!loading&&!closed&&!fight?.busy&&!services.active,
 resume:()=>{if(!done&&!closed&&!loading&&!fight?.busy){hero?.sync(read());scene?.setPaused(false);void sync()}}});
function peer(code,p){
 if(!p||p.floor!==plan?.scene)return;
 const at=performance.now();peers.set(code,{at,track:appendPose(peers.get(code)?.track,p,at)});
}
function nearby(){
 const list=[];
 for(const [code,p] of peers){
  const member=state.members.find(m=>m.code===code);
  if(!member||performance.now()-p.at>6500)continue;
  if(!avatars.has(code)){
   const avatar=sealerSprites.create();avatar.sync(member);avatars.set(code,avatar);
  }
  const pos=readPose(p.track,performance.now());
  list.push({...pos,name:member.name,avatar:avatars.get(code),x:pos.x-64,z:pos.y-64});
 }
 return list;
}
function move(p){
 if(!plan||loading||closed||fight.busy)return;
 const muted=document.documentElement.dataset.walkAudio!=='enabled';
 if(water&&waterMuted!==muted)water.setMuted(waterMuted=muted);
 motion?.send({x:p.x+64,y:p.z+64,dir:Math.round(p.direction)%8},p.moving,p.running);
 const now=performance.now();mixer.tick(Math.min(.08,(now-last)/1000),{position:{x:p.x*20,y:p.z*20},moving:p.moving,running:p.running});
 last=now;
}
function pause(){
 resetStick();
 scene?.setPaused(true);mixer?.tick(0,{position:{x:0,y:0},blocked:true});
}
function eligible(d){
 if(leaving||exitResult||!scene||hud.open||(services.active&&!plan.trapped)||loading||closed||done||document.hidden||d.scene!==plan.scene)return false;
 const [x,y]=scene.position();return Math.hypot(d.contact.x-x,d.contact.y-y)<=12;
}
function dispose(){
 if(closed)return;
 services.dismiss();water?.close();
 closed=true;clearInterval(timer);guard?.close();scene?.dispose();fight?.stop();mixer?.dispose();hero?.release();foe?.release();
 for(const a of avatars.values())a.release();
 void motion?.close();
}

function exitQuestion(){
 return done?'กลับแผนที่ประเทศหรือไม่?':'ยอมแพ้และกลับโรงพยาบาลหรือไม่? เฉพาะคุณจะเสีย 10% ของเงิน และคุณกับอสูรในทีมเสีย EXP 8% ของค่าที่ใช้ขึ้นเลเวล (เลเวลไม่ลด)';
}
async function leave(defeated=false,safeExit=null){
 if(closed||leaving||fight?.busy)return false;
 leaving=true;pause();
 try{
  if(!exitResult){
   if(fight){
    exitResult=await fight.trap('forestExit',safeExit?{...safeExit,safe:true}:{});
    if(!exitResult?.left)throw Error('exit_unconfirmed');
   }else if(rpc)await rpc('leave',{room});
  }
 }catch(e){
  if(!['party_not_member','party_unavailable'].includes(e.message)){
   leaving=false;exitResult=null;
   if(e.name==='TimeoutError'||e.name==='TypeError')exitUncertain=true;
   say(e.message==='battle_active'?'กรุณาจบการต่อสู้ก่อนออก':'ออกจากห้องไม่สำเร็จ กรุณาลองใหม่');
   if(!done&&!defeated&&!fight?.busy&&!hud.open&&!services.active)scene?.setPaused(false);
   if(e.message==='battle_active')void fight?.find();
   return false;
  }
  exitResult={left:true,returnToHospital:exitUncertain&&!done};
 }
 if(exitResult){
  try{
   const {connectOnlineWalk}=await import('../../client/online-walk.mjs?v=party-auto-return-1');
   await connectOnlineWalk().reloadWalk({settledBattle:true});
  }catch{
   say('ออกจากห้องแล้ว · แตะเพื่อลองโหลดตัวละครอีกครั้ง');
   $('retry').hidden=false;$('retry').onclick=()=>void leave(defeated);leaving=false;
   return false;
  }
 }
 dispose();sessionStorage.removeItem(partySessionKey);
 const country=read()?.country||'blue',loss=exitResult?.loss;
 if(loss){
  const lines=['เสีย '+loss.gold+' เหรียญ · เสีย EXP '+loss.exp+' (เลเวลไม่ลด)'];
  if(loss.item)lines.push('ถูกขโมย '+loss.item.name+' ×'+loss.item.count);
  if(loss.pet)lines.push('ถูกขโมยอสูรสำรอง '+loss.pet.name+' Lv.'+loss.pet.level);
  alert(lines.join('\n'));
 }
 if(loss||defeated||exitResult?.returnToHospital){
  const {exitDefeatedDungeon,hospitalURL}=await import('../../client/dungeon-defeat.mjs');
  if(defeated||loss?.defeat)await exitDefeatedDungeon({country});
  else location.replace(hospitalURL(country).href);
 }else location.replace('../hemant-walk-demo/index.html?country='+country);
 return true;
}
function fail(e){
 console.warn(e);say(({forest_locked:'ยังไม่ปลดล็อกป่านี้',player_defeated:'ต้องฟื้นพลังก่อนเข้าป่า',party_not_member:'ไม่พบปาร์ตี้ที่กำลังเดินป่า',forest_path_locked:'ต้องชนะศัตรูในจุดนี้ก่อน'})[e.message]||'ยังเชื่อมต่อป่าไม่ได้');
 $('retry').hidden=false;
}
function contact(trial=false){
 if(leaving||exitResult||fight.busy||loading||done||(cleared&&trial!==true)||services.active||performance.now()<retryAt)return false;
 const [x,y]=scene.position();pause();
 void fight.start({scene:plan.scene,x,y}).finally(()=>{
  if(!fight.busy&&!closed){
   retryAt=performance.now()+2000;void sync(undefined,true);
  }
 });
 return true;
}
function visit(op='visit'){
 return services.open(plan,scene.position(),op);
}
function report(x,y,visited,area,running,status){
 if(atExit&&Math.hypot(x-(zone===6?0:44),y-(zone===6?38:-15))>4)atExit=false;
 $('openChest').hidden=plan.claimed||(plan.storyId?Math.hypot(x-1.05,y+11.9)>6:status!=='near-chest'||!plan.chest);
 if(!plan.exits?.length)return;
 const onLeft=area.startsWith('Fernstone'),onRight=area.startsWith('Sunbloom');
 $('paths').textContent=plan.exits.map((k,i)=>(i?'ขวา · ':'ซ้าย · ')+places[k])
  .filter((_,i)=>!onLeft&&!onRight||(i===0?onLeft:onRight)).join('  /  ');
}
async function mount(data,reset){
 const previous=plan?.scene===data.plan.scene&&!reset?scene?.position():null;
 services.dismiss();atExit=false;water?.close();water=null;
 $('paths').textContent='';$('openChest').hidden=true;
 scene?.dispose();scene=null;foe?.release();foe=null;
 plan=data.plan;cleared=data.cleared;hud.refresh(plan.depth);
 $('openChest').textContent=plan.storyId?'สำรวจ':'เปิดหีบสมบัติ';
 peers.clear();motion?.setFloor(plan.scene);
 const {kind,depth}=plan,active=!cleared&&kind!=='entrance';
 const map=plan.place||({camp:'bandit',shadow:'footprints'})[kind]||kind;
 const search=['bush','mist','ruins'].includes(map);
 const well=WELLS[map];
 if(well)try{water=startWellAudio();water.setMuted(waterMuted=document.documentElement.dataset.walkAudio!=='enabled')}catch{}
 const trapped=plan.trap>=0&&!plan.trapped&&!plan.claimed&&!cleared;
 const pack=active?plan.pack:null;
 if(pack)renderer??=LivingBeasts.create({preloadFallback:true});
 if(plan.humans){foe=sealerSprites.create();foe.sync(plan.humans[0]);await foe.whenReady?.()}
 $('progress').textContent=kind==='boss'?partyDoorPreview(zone):'ก้าว '+depth+'/10 · '+(places[map]||labels[kind]);
 say('กำลังเปิดเส้นทาง…');
 const next=await openForest($('field'),()=>{},report,{
  minimap:$('map'),questRoute:()=>route,playerAvatar:hero,encounterAvatar:foe,party:{move,nearby},zoneTheme:themes[zone],
  placeMap:plan.storyId?'training':map,training:zone===7,entrance:kind==='entrance',bindingDepth:depth,castleStep:Math.max(1,depth),
  trainingScene:zone===7?plan.storyArt:null,moonlightScene:plan.storyArt,
  footprintPack:pack,beastRenderer:renderer,traveler:map==='stranger'?{}:null,
  soundMix:()=>({enabled:document.documentElement.dataset.walkAudio==='enabled',effectsBus:WalkAudio.effectsBus}),
  landmark:kind==='boss'?'gate':plan.storyId?plan.storyArt?.landmark||'sign':null,
  onLandmark:kind==='boss'?contact:plan.storyId?()=>plan.claimed||visit():null,
  onContact:active&&!search&&['shadow','camp','stranger'].includes(kind)?contact:null,
  onBanditLoot:kind==='camp'?()=>false:null,
  onMeetTraveler:map==='stranger'&&kind==='site'?()=>visit():null,
  trapIndex:trapped?plan.trap:-1,onTrap:trapped?()=>{visit('trap');return 'continue'}:null,
  well,wellEffects:well&&createWellEffects(map),wellAudio:water,
  onUseWell:well?()=>{if(visit())water?.playActivation(map)}:null,
  onPray:map==='shrine'?()=>visit():null,onVisitVillage:map==='village'?()=>visit():null,
  onVisitHealer:map==='hospital'?()=>visit():null,
  onTownExit:map==='exit'?()=>{if(!atExit)atExit=visit()}:null,
  mist:map==='mist',ruins:map==='ruins',
  onSearch:search?()=>{
   if(kind==='shadow')return contact()?'battle':'retry';
   if(plan.chest){say('พบหีบสมบัติ · เข้าใกล้แล้วแตะเปิดหีบ');return 'chest'}
   visit();return 'clear';
  }:null,
  resume:{position:previous,completed:cleared||plan.claimed,chest:plan.chest&&cleared,banditOutcome:cleared?'claimed':'',travelerOutcome:cleared?'clear':''},
  onExit:kind==='boss'?null:side=>{
   if(loading||fight.busy)return;
   if(services.active)return;
   if(!cleared&&kind!=='entrance'&&kind!=='site'){say('เอาชนะ'+labels[kind]+'ก่อนเดินต่อ');return}
   void sync(side==='left'?0:1);
  }
 });
 if(closed){next.dispose();return}
 scene=next;
 const guide={village:'เดินไปที่ทางเข้าหมู่บ้านเพื่อซื้อของ',hospital:'ไปที่ศาลาเพื่อรักษาทั้งทีม',shrine:'เดินเข้าใกล้ศาลเจ้าเพื่อขอพร',exit:zone===6?'เดินไปที่ประตูตรงกลางเพื่อออกอย่างปลอดภัย':'ทางขวาไปประตูออกจากป่าอย่างปลอดภัย',stranger:'เข้าใกล้นักเดินทางปริศนา'};
 say(kind==='boss'?'เดินเข้าใกล้ประตูบอสพร้อมเพื่อน':trapped?'ระวังกับดักข้างหน้า':plan.chest&&cleared?'ผู้เฝ้าล้มแล้ว · เข้าใกล้หีบเพื่อเปิด':guide[map]||(well?'ลงแช่น้ำเพื่อรับผล':search||plan.storyId?'เดินเข้าสำรวจบริเวณตรงกลาง':active?'อยู่ใกล้กันเพื่อเข้าสู้ด้วยกัน':'คนที่ถึงทางออกก่อนเลือกทางให้ทั้งปาร์ตี้'));
}
let pending,requestId=0;
async function sync(side,reset=false,follow=false){
 if(leaving||exitResult||closed||done||fight.busy||services.busy||(hud.open&&!follow))return;
 if(fetching){
  if(side===undefined){
   if(reset||follow){await pending;return sync(undefined,reset,follow)}
   return;
  }
  if(loading)return;
  // Send an exit immediately, even when a background position poll is in flight.
 }
 const id=++requestId;
 fetching=true;
 if(reset||side!==undefined||!scene){loading=true;pause()}
 const [x,y]=scene?.position()||[0,-43.05];
 pending=(async()=>{
  const data=await fight.trap('forestPath',{version:2,from:plan?.scene,x,y,side,vitals:hud.readVitals()});
  if(id!==requestId||closed||leaving||exitResult||fight.busy)return;
  if(data.defeated){await leave(true);return}
  if(data.zone!==zone)throw Error('wrong_regional_dungeon');
  if(data.complete){
   services.dismiss();
   done=true;pause();say('พิชิตบอสแล้ว · ออกจากป่าเพื่อกลับแผนที่');
   // The completed room has no walkable portal. The return button is now the only exit.
   const button=$('exit');
   button.textContent='กลับแผนที่';
   route=null;scene?.refreshRoute();
   if(partyQuestRoute(read(),null,true)){
    const mark=document.createElement('span');mark.textContent='✕ ';mark.style.color='#ffdb32';
    mark.setAttribute('aria-hidden','true');button.prepend(mark);
   }
   return;
  }
  route=partyQuestRoute(read(),data.plan,data.cleared);
  if(!scene||plan.scene!==data.plan.scene||data.cleared!==cleared||reset){
   loading=true;pause();
   if(data.advanced)motion?.encounter({kind:'forestAdvance',scene:data.plan.scene});
   await mount(data,reset);
   if(hud.open||fight.busy)scene?.setPaused(true);
  }
  plan.exits=data.plan.exits;
  hud.roster(state.members,session.code,data.routes);
  for(const m of state.members){
   if(m.code===session.code)continue;
   const p=data.routes[m.code];
   if(!p||p.scene!==plan.scene||Date.now()-p.at>6500)continue;
   if(performance.now()-(peers.get(m.code)?.at??-Infinity)>1800)
    peer(m.code,{floor:p.scene,x:p.x+64,y:p.y+64,dir:4,session:'slow'});
  }
  $('retry').hidden=true;
 })().catch(e=>{if(id===requestId){if(e.message==='battle_active')say('รอเพื่อนจบการต่อสู้ก่อนเดินต่อ');else fail(e)}}).finally(()=>{
  if(id!==requestId)return;
  fetching=false;loading=false;
  if(!closed&&!leaving&&!exitResult&&!done&&!fight.busy&&!hud.open&&!services.active)scene?.setPaused(false);
 });
 await pending;
}
async function start(){
 if(!/^forest[1-8]$/.test(key)||!room)throw Error('bad_request');
 session=connectDungeonParty();rpc=regionalPartyCommand(session,key);
 state=await rpc('status',{room});
 if(state.state!=='active')throw Error('party_not_member');
 $('name').textContent=ForestEntranceData.zones[zone].name;hud.refresh();
 hud.roster(state.members,session.code,{});
 $('forestTab').onclick=()=>say(plan?.kind==='boss'?'เดินเข้าใกล้ประตูบอสพร้อมเพื่อน':'อีก '+(10-(plan?.depth||0))+' ก้าวถึงบอส');
 mixer=WalkAudio.create({kind:'dungeon',music:tracks[zone],weather:false,iosAudio:true,toggleHost:$('sound'),surface:[1,2,7].includes(zone)?'leaves':'stone'});
 hero=sealerSprites.create();hero.sync(read());await hero.whenReady?.();
 fight=regionalFight({connection:session,room,eligible,notify:kind=>motion?.encounter({kind}),
  encounterLabel:d=>labels[d.contact.kind],onError:say,onUnavailable:()=>sync(),
  onOpen:()=>{services.dismiss();pause();return backgrounds[zone]},
  onReturn:async(s,result,dead)=>{
   hud.refresh();
   if(dead){await leave(true);return}
   if(result!=='win')retryAt=performance.now()+1500;
   await sync(undefined,result!=='win'||!!plan?.storyId||!!plan?.chest);
   if(plan?.outcome)say(plan.outcome);
  }});
 guard=roomBackExit({room:'forest:'+room,prompt:exitQuestion,stopMoving:resetStick,leave:()=>leave()});
 await sync();
 if(closed||leaving||exitResult)return;
 if(location.hash==='#confirm-party-exit'){
  history.replaceState(history.state,'',location.pathname+location.search);
  if(done)await leave();else guard.ask();
  if(closed||leaving||exitResult)return;
 }
 void partyMotion(session,{...state,floor:plan?.scene??0},peer,()=>{},(_,notice)=>{
  // Broadcast is only a wake-up. Read the winning branch from the server.
  if(notice?.kind==='forestAdvance'){
   if(notice.scene!==plan?.scene)void sync(undefined,false,true);
  }else if(notice?.kind==='settled')void sync();else void fight.find();
 },{away:code=>peers.delete(code),patrols:()=>{},readVitals:hud.readVitals,receiveVitals:hud.receiveVitals}).then(api=>{if(closed)void api.close();else{motion=api;api.setFloor(plan?.scene??0)}}).catch(()=>{});
 void fight.find();
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)void sync(undefined,false,true)});
 let pulses=0;
 timer=setInterval(()=>{
  if(document.hidden||closed||fight.busy||done)return;
  void sync();
  if(++pulses%6===0)void rpc('status',{room}).then(r=>state=r).catch(fail);
 },1800);
}
$('regionalBattle').oncancel=e=>e.preventDefault();
$('openChest').onclick=()=>visit();
$('exit').onclick=()=>{if(done||!guard||exitResult)void leave();else guard.ask()};
$('retry').onclick=()=>location.reload();
const stick=$('stick');let pointer=null;
function steer(e){
 if(e.pointerId!==pointer)return;
 const r=stick.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;
 const radius=r.width*.33,scale=Math.max(radius,Math.hypot(x,y));
 stick.firstElementChild.style.transform='translate('+x/scale*radius+'px,'+y/scale*radius+'px)';
 scene?.setStick(x/scale,-y/scale);
}
stick.onpointerdown=e=>{if(leaving||exitResult||pointer!==null||!scene||loading||closed||done||fight?.busy||hud.open||e.button!==0)return;pointer=e.pointerId;stick.classList.add('active');stick.setPointerCapture(pointer);steer(e)};
stick.onpointermove=steer;
function resetStick(e){
 if(pointer===null||(e&&e.pointerId!==pointer))return;
 const id=pointer;
 pointer=null;
 if(stick.hasPointerCapture(id))stick.releasePointerCapture(id);
 stick.classList.remove('active');
 scene?.setStick(0,0);
 stick.firstElementChild.style.transform='';
}
stick.onpointerup=stick.onpointercancel=stick.onlostpointercapture=resetStick;
addEventListener('blur',()=>resetStick());
document.addEventListener('visibilitychange',()=>{if(document.hidden)resetStick()});
addEventListener('pagehide',dispose,{once:true});addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
start().catch(fail);
