import {roomBackExit} from '../../client/room-back-exit.mjs?v=1';
import {personalParty} from './online-party-personal.mjs?v=party-hex-1';
import {partyAudio} from './online-party-audio.mjs?v=forest-party-1';
import {partyMenu} from './online-party-menu.mjs?v=expedition-1';
import {expeditionTravel} from './expedition-travel.mjs';
import {partyArt} from './online-party-art.mjs?v=expedition-1';
import {connectDungeonParty,partyMotion} from '../../client/dungeon-party.mjs?v=party-transition-1';
import {partyScene} from './online-party-scene.mjs?v=instant-party-3';
import {localPartyWorld} from './online-party-local.mjs?v=instant-party-3';
import {partyRunController} from './online-party-controller.mjs?v=party-nearby-1';
import {bindWalkJoystick} from '../colosseum/walk-joystick.mjs?v=1';
const $=id=>document.getElementById(id),canvas=$('world'),ctx=canvas.getContext('2d');
const vitals={update(members){
 const player=members.find(m=>m.code===connection?.code);
 if(player)expeditionHud.update(player,members.filter(m=>m.code!==player.code));
}};
const base=new URL('../../',import.meta.url),images=new Map(),keys=new Set(),peers=new Map();
const visuals=partyArt();let selfDir=0,selfSpriteDir=0,selfPhase=0,selfMoving=false,selfRunning=false;
const localWorld=localPartyWorld();let trapPlacements=[];
const sceneAudio=partyAudio();
let camera=null,travel=null;
let personal,bossReadyPending=false,bossReadyId=null;
let controller,connection,maze,nav,config,world={},traps=[],me=null,position=null,last=performance.now(),frameId,ready=false,seenBattle='';
let partyRanks={},partyRankPoll=0,partyRankPending=false;
let nextPulse=0,nextContact=0,contactPending=false,nextSave=0,saving=false,savePending=false,heartbeatTimer,localCombat;
const combatReady=import('./online-party-solo.mjs?v=expedition-1').then(({localPartyCombat})=>{
 localCombat=localPartyCombat({publish:run=>drawBattle(run,true),finish:data=>controller.command('soloFinish',{...data,deferAccountSave:true}),completePersonal:data=>personal.complete(data),report:failure});
 if(controller?.state?.battle?.localCombatVersion)syncLocal(controller.state);
});
function syncLocal(state){
 if(personal?.active||shownBattle?.localCombatVersion===2&&seenBattle!==shownBattle.id)return;
 const active=state.battle?.status==='active'&&state.battle.localCombatVersion===1;
 localCombat?.stop(active?state.battle.id:null);
 if(active&&state.soloStart)void localCombat?.start(state.soloStart).then(()=>{
  if(visibleBattleId===state.battle.id)localCombat.visible(state.battle.id);
 }).catch(failure);
}
addEventListener('visibilitychange',()=>{if(!document.hidden)localCombat?.resumed();});
const actionButton=$('action'),actionLabel='สำรวจ / เปิดประตู';
actionButton.hidden=false;actionButton.disabled=true;actionButton.title=actionLabel;actionButton.setAttribute('aria-label',actionLabel);
const asset=value=>{try{const u=new URL(String(value).replace(/^\//,''),base);return u.origin===base.origin?u.href:null;}catch{return null;}};
let portraits={};void fetch(new URL('party-portraits.json',import.meta.url)).then(r=>r.json()).then(v=>{portraits=v;if(controller?.state?.battle)drawBattle(controller.state.battle);}).catch(()=>{});
function portrait(unit){const key=unit.sp||unit.img;if(unit.cls&&!unit.sp)return sealerSpriteCatalog[unit.cls]?.[unit.gender==='male'?'male':'female']?.portrait;return portraits[key+':'+(unit.evo||0)]||portraits[key]||(String(key).includes('/')?key:null);}
function picture(value){const src=asset(value);if(!src)return null;if(!images.has(src)){const im=new Image();im.src=src;images.set(src,im);}const im=images.get(src);return im.complete&&im.naturalWidth?im:null;}
let noticeTimer;
function notice(text){const toast=$('toast');toast.textContent=text;toast.style.opacity=1;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>toast.style.opacity=0,4000);}
const stick=$('joystick'),knob=stick.querySelector('b');
knob.textContent='';
for(const type of ['selectstart','contextmenu'])document.addEventListener(type,event=>{
 if(stick.classList.contains('active')||stick.contains(event.target))event.preventDefault();
},true);
const joystick=bindWalkJoystick(stick,knob,{
 canStart:()=>ready&&!contactPending&&!DungeonFeedback.isOpen&&!menus.open&&$('battle').hidden&&$('mapPanel').hidden&&!window.WalkControls?.editing
});
function clearMovement(){keys.clear();joystick.reset();}
const walkFraming=()=>innerWidth>innerHeight&&innerHeight<=600 ? .76 : 1;
const showShadowLesson=WalkTutorial.watchShadowSight({
 actors:()=>localWorld.enemies.values(),
 visible:enemy=>{
  if(enemy.kind!=='shadow'||!enemy.position||!position||!maze)return false;
  const focus=camera||position;
  return Math.abs((enemy.position.x-focus.x)*.9)<innerWidth/2/walkFraming()&&
   Math.abs((enemy.position.y-focus.y)*.9*maze.flatten)<innerHeight/2/walkFraming();
 },
 read:()=>window.townQuests.read()||me,
 stop:clearMovement,
});
function freeze(){ready=false;clearMovement();$('action').disabled=true;}
let exitGuard;
function offerReturn(city,automatic=false,defeated=false){
 const recovery=defeated?import('../../client/dungeon-defeat.mjs?v=dungeon-fallen-1'):null;
 const fallen=recovery?.then(({playDungeonDefeat})=>playDungeonDefeat()).catch(error=>console.warn('Defeat scene',error));
 exitGuard?.close();
 $('leaveParty').hidden=true;$('retry').hidden=true;
 const button=$('returnHome');button.hidden=false;button.textContent=defeated?'ไปโรงพยาบาลเมืองหลวง':'กลับหน้าดันเจี้ยน';
 button.onclick=async()=>{
  if(button.disabled)return;button.disabled=true;
  try{
   const player=await connection.restoreWalk();
   if(defeated){
    await fallen;
    const {hospitalURL}=await recovery;
    location.replace(hospitalURL(player.country,city).href);
   }else location.replace(new URL('../hemant-walk-demo/index.html?country=red&arrival=dungeon',import.meta.url));
  }catch{notice('โหลดเซฟล่าสุดไม่สำเร็จ · กดกลับไปฉากเดินอีกครั้ง');button.disabled=false;}
 };
 if(automatic)void button.onclick();
}
const menus=partyMenu({canOpen:()=>ready&&!contactPending&&!DungeonFeedback.isOpen&&$('battle').hidden&&controller?.state?.battle?.status!=='active',localInventory:()=>personal?.grant?.actionsVersion===3?personal.inventory():null,request:data=>personal?.grant?.actionsVersion===3?Promise.resolve().then(()=>personal.inventory(data)):personal.exclusive(async()=>{const result=await connection.run(new URL(location.href).searchParams.get('room'),'inventory',data);if(result.snapshot)await controller.receive(result.snapshot);return result;}),refresh:()=>controller.refresh(),getFloor:()=>config?.id,onOpen:()=>{clearMovement();selfMoving=false;}});
let clockOffset=0, shownBattle=null, battleFrameReady=false, visibleBattleId=null, victory=null, queuedBattle=null;
const battleFrame=$('partyBattleFrame'),encounterPanel=$('partyEncounter'),openingAttack=$('partyOpeningAttack');
 let warmFloor,encounter=null;
 openingAttack.onclick=()=>{
  if(!encounter)return;
  encounter.attack=!encounter.attack;
  openingAttack.textContent=encounter.attack?'เลือกโจมตีแล้ว · ยกเลิก':'โจมตีเมื่อถึงเทิร์นแรก';
  openingAttack.setAttribute('aria-pressed',String(encounter.attack));
 };
 function clearEncounter(){
  encounterPanel.hidden=true;
  encounter=null;
 }
 function tryOpeningAttack(){
  const run=shownBattle;
  if(!encounter||run?.id!==visibleBattleId)return;
  encounterPanel.hidden=true;
  if(!encounter.battle)return;
  if(!encounter.attack||encounter.battle!==run.id||run.status!=='active'){clearEncounter();return;}
  if(run.loading||run.presentation)return;
  const local=!!run.localCombatVersion;
  const state=local?localCombat?.current():run;
  const turn=state?.waiting;
  if(turn?.ownerCode!==connection.code)return;
  const target=turn.choices?.find(choice=>choice.id==='attack')?.targets?.[0];
  clearEncounter();
  if(!target)return;
  const command={battle:run.id,actor:turn.actor,turn:turn.turn,presentationVersion:2,skill:'attack',target};
  if(local){
   void localCombat.command(run.id,command);
  }else void controller.command('battleCommand',command);
 }
 function openEncounter(action,details){
  const pending={action,attack:false,battle:null};
  encounter=pending;contactPending=true;clearMovement();
  openingAttack.textContent='โจมตีเมื่อถึงเทิร์นแรก';
  openingAttack.setAttribute('aria-pressed','false');
  $('partyEncounterTitle').textContent=action==='bossContact'?'เผชิญบอส':'เผชิญอสูร';
  encounterPanel.hidden=false;
  if(action==='claim'&&personal?.grant){
   controller.broadcast({...position,dir:selfDir,spriteDir:selfSpriteDir},false,false);
   try{const start=personal.begin(details.enemy,!!controller.state?.autoPlayers?.[connection.code]);if(!start){contactPending=false;clearEncounter();return;}
    pending.battle=start.run.id;void localCombat.start(start).catch(failure).finally(()=>{contactPending=false;});
   }catch(error){contactPending=false;clearEncounter();failure(error);}return;
  }
  let rejection;
  void partyCommand(action,details,error=>{rejection=error.message;}).then(ok=>{
   contactPending=false;
   if(encounter!==pending||(pending.battle&&(ok||shownBattle?.id===pending.battle)))return;
   clearEncounter();
   if(shownBattle?.status==='active')return;
   if(rejection==='enemy_unavailable'){
    localWorld.enemies.delete(details.enemy);
    notice('เพื่อนร่วมทีมเริ่มสู้กับอสูรตัวนี้แล้ว');
   }
   else if(rejection)notice('อสูรพ้นระยะต่อสู้แล้ว');
   else notice('ยังเริ่มต่อสู้ไม่ได้ · ลองเดินเข้าใกล้อีกครั้ง');
  });
 }
let field=null;
function warmBattleFrame(force=false){
 const floor=config?.id||'mine-floor-1';
 if(warmFloor===floor&&!force)return;
 warmFloor=floor;
 const backdrop=new Image();
 backdrop.src=asset(config?.battleArt||'assets/ui/battle-scenes/training-v2.webp');
 encounterPanel.style.setProperty('--party-encounter-art',`url("${backdrop.src}")`);
 void backdrop.decode?.().catch(()=>{});
 if(field&&battleFrameReady&&!force){field.setFloor(config.floor);return;}
 battleFrameReady=false;field?.stop();field=null;
 const recovery=$('partyFieldRecovery');
 recovery.hidden=true;
 const failed=reason=>{console.warn('Dungeon field not ready:',reason);recovery.hidden=false;};
 const legacy=()=>{recovery.hidden=true;field?.stop();field=null;battleFrameReady=false;delete battleFrame.dataset.loadingOwner;battleFrame.src=`../town-walk-demo/menu.html?screen=hero&v=beasts-3d-six-20261121&partyBattle=party-controls-20261107&dungeon=${encodeURIComponent(warmFloor)}`;};
 if(connection?.environment==='live'||(connection?.environment==='test'&&(new URLSearchParams(location.search).get('battleUi')==='new'||sessionStorage.getItem('soulbeast-new-battle-test')!=='off'))){
  $('retryPartyField').onclick=()=>warmBattleFrame(true);
  $('oldPartyField').onclick=legacy;
  import('./online-party-field.mjs?v=party-auto-toggle-1').then(({partyField})=>{
   if(warmFloor!==floor)return;
   field=partyField({frame:battleFrame,floor:config.floor,regional:true,receive:receiveBattle,fallback:failed});
   field.start();if(shownBattle)field.waitForRenderer();
  }).catch(error=>{console.error('Dungeon field import failed',error);if(warmFloor===floor)failed(error.message);});
 }else legacy();
}
function sendBattle(){
 if(!shownBattle||!battleFrameReady)return;
 const packet={type:'party-battle-state',run:shownBattle,code:connection.code,
  auto:localCombat?.active(shownBattle.id)?localCombat.auto():!!controller?.state?.autoPlayers?.[connection.code],regional:true,autoPet:localCombat?.active(shownBattle.id)?localCombat.autoPet():!!controller?.state?.autoPets?.[connection.code],clockOffset:localCombat?.active(shownBattle.id)?0:clockOffset,member:me};
 if(field)field.show(packet);else battleFrame.contentWindow.postMessage(packet,location.origin);
}
addEventListener('message',event=>{
 if(event.origin!==location.origin||event.source!==battleFrame.contentWindow)return;
 if(field){field.message(event.data);return;}
 receiveBattle(event.data);
});
let returning=false,returnTimer;
function returnAfterBattle(id){
 if(returning||shownBattle?.id!==id||shownBattle.status==='active'||shownBattle.presentation)return;
 clearTimeout(returnTimer);
 if(controller.state.proximityHex&&shownBattle.status==='finished'&&shownBattle.localCombatVersion!==2){
  if(!shownBattle.settled)return;
  returning=true;
  void controller.command('battleReturn',{battle:id}).then(ok=>{
   if(!ok||shownBattle?.id!==id)return;
   seenBattle=id;victory=null;queuedBattle=null;clearMovement();drawBattle(controller.state.battle);window.focus();
  }).finally(()=>{
   returning=false;
   if(shownBattle?.id===id&&seenBattle!==id)returnTimer=setTimeout(()=>returnAfterBattle(id),2500);
  });
  return;
 }
 const next=queuedBattle;queuedBattle=null;victory=null;
 seenBattle=id;clearMovement();drawBattle(next);if(!next)window.focus();
}
function receiveBattle(message){
 if(message?.type==='party-battle-ready'){battleFrameReady=true;$('partyFieldRecovery').hidden=true;sendBattle();return;}
 if(!shownBattle||$('battle').hidden||message?.battle!==shownBattle.id)return;
 if(message.type==='party-battle-visible'){$('partyFieldRecovery').hidden=true;visibleBattleId=shownBattle.id;
  if(shownBattle.localCombatVersion)localCombat?.visible(shownBattle.id);
  else{
   if(shownBattle.loading?.pending.includes(connection.code))void controller.fieldVisible(shownBattle.id);
   if(nextPulse!==Infinity)nextPulse=performance.now();
  }
  tryOpeningAttack();return;}
 if(message.type==='party-battle-done'&&shownBattle.status!=='active'&&!shownBattle.presentation){
  returnAfterBattle(shownBattle.id);return;
 }
 if(message.type==='party-battle-presented'){
  $('partyFieldRecovery').hidden=true;
  if(shownBattle.localCombatVersion)localCombat?.presented(shownBattle.id,message.turn,message.sequence);
  else void controller.command('battleReady',{battle:shownBattle.id,turn:message.turn,sequence:message.sequence});return;
 }
 if(shownBattle.status!=='active')return;
 if(message.type==='party-battle-auto'){
  if(shownBattle.localCombatVersion)localCombat?.setAuto(shownBattle.id,!!message.enabled,message.scope);
  else void controller.command('battleAuto',{battle:shownBattle.id,enabled:!!message.enabled,scope:message.scope});
 }
 if(message.type==='party-battle-command'){
  const turn=shownBattle.waiting;
  const battleId=shownBattle.id;
  const reply=ok=>{
   if(shownBattle?.id!==battleId)return;
   if(field){field.replied(message.request,ok);return;}
   battleFrame.contentWindow.postMessage({type:'party-battle-command-result',battle:battleId,request:message.request,ok},location.origin);
  };
  if(turn?.ownerCode!==connection.code||message.turn!==turn.turn||message.actor!==turn.actor){reply(false);return;}
  if(encounter?.battle===battleId)clearEncounter();
  const command={battle:battleId,actor:turn.actor,turn:turn.turn,presentationVersion:2,skill:message.skill,item:message.item,seal:message.seal,escape:message.escape,swap:message.swap,target:message.target,friend:message.friend};
  const local=!!shownBattle.localCombatVersion;
  const choice=local?localCombat?.command(battleId,command):controller.command('battleCommand',command);
  if(!choice){reply(false);return;}
  void choice.then(ok=>{reply(ok);if(!ok&&!local)void controller.refresh();});
 }
}
function drawBattle(run,local=false){
 if(!local&&(personal?.active||shownBattle?.localCombatVersion===2&&seenBattle!==shownBattle.id)&&!(run?.kind==='boss'&&run.status==='active'))return;
 if(run?.status==='active')WalkTutorial.dismissShadow();
 if(victory&&run?.id!==victory.id){if(run)queuedBattle=run;return;}
 if(victory&&run?.status==='active')return;
 if(!local&&run?.localCombatVersion&&run.status==='active'&&localCombat?.active(run.id))return;
 if(!local&&run?.status==='finished'&&localCombat?.active(run.id))localCombat.stop(null);
 if(!run||(run.status!=='active'&&seenBattle===run.id)){
  if(encounter?.battle&&shownBattle?.id===encounter.battle)clearEncounter();
  shownBattle=null;$('battle').hidden=true;$('battleError').hidden=true;
  if(run)clearMovement();
  return;
 }
 if(menus.open)menus.close();
 if(shownBattle?.id!==run.id){
  clearMovement();visibleBattleId=null;warmBattleFrame();if(field&&!battleFrameReady)field.waitForRenderer();
 }
 if(run.status==='finished'&&run.result==='win'&&!run.presentation)victory=run;
 const previous=shownBattle;
 shownBattle=run;$('battle').hidden=false;sendBattle();tryOpeningAttack();
 if(run.status!=='active'&&!run.presentation&&
    (run.status!=='finished'||!controller.state.proximityHex||run.localCombatVersion===2||run.settled)&&
    (previous?.id!==run.id||previous.status!==run.status||previous.presentation||!previous.settled&&run.settled)){
  clearTimeout(returnTimer);returnTimer=setTimeout(()=>returnAfterBattle(run.id),1200);
 }
}
const view={
 loadFloor(floor){config=MineFloors.get(floor);warmBattleFrame();window.prewarmDungeonBoss?.(floor,connection?.environment);maze=MineLabyrinth.create(config.seed,{floor});visuals.setFloor(maze,config);sceneAudio.setFloor(config,maze);peers.clear();localWorld.reset();trapPlacements=[];travel=null;position=null;camera=null;document.documentElement.dataset.floor=floor;document.querySelector('header small').textContent=`มหาเขาวงกต · ชั้น ${floor} / 7`;document.querySelector('header h1').textContent=config.name;document.querySelector('#mapPanel small').textContent=`ชั้น ${floor} · ${config.name}`;document.title=`มหาเขาวงกต · ${config.name}`;},
 vitals:members=>vitals.update(members.map(m=>m.code===connection?.code&&personal?.state&&!personal.grant.suspended?{...m,...personal.state.member}:m)),
 roster(members){for(const code of peers.keys())if(!members.some(m=>m.code===code))peers.delete(code);me=members.find(m=>m.code===connection.code);if(personal?.state&&!personal.grant.suspended)me={...me,...personal.state.member};menus.update(me);},
 world(data,serverTime,grant){if(grant)personal?.receive(grant);world={...(data||{})};if(personal?.grant?.actionsVersion===3){world.kills=personal.counts(world);world.doorOpen=world.doorOpen||(world.kills.shadow>=world.rules?.shadows&&world.kills.bandit>=world.rules?.bandits);}nav=MineLabyrinth.navigation(maze,{bossDoorOpen:world.doorOpen,bossCleared:world.boss==='defeated',discovered:{mini:true},treasureDoorOpen:world.boss==='defeated'});
  travel??=expeditionTravel(maze,nav,{activate:async p=>{
   const ok=await partyCommand('activatePad',{pad:p.id});if(ok)notice('เปิดแท่นวาร์ปแล้ว');return ok;
  },warp:async p=>{
   if(!ready||!$('battle').hidden||contactPending)return;
   await partyCommand('warpPad',{pad:p.id});
  }});
  localWorld.receive(world,connection.code,performance.now(),serverTime);
  const blastOnly=world.blastOnly===true,count=blastOnly?20:35;
  if(trapPlacements.length!==count)trapPlacements=globalThis.DungeonTrapArt.create(maze,nav,{}, {seed:config.seed+71371,count,blastOnly}).list;

  $('progress').textContent=`อสูรเงา ${world.kills?.shadow||0}/${world.rules?.shadows||0} · โจร ${world.kills?.bandit||0}/${world.rules?.bandits||0} · กับดักเหลือ ${trapPlacements.length-(personal?.state?Object.keys(personal.state.traps).length:(world.traps||[]).filter(t=>t.state==='spent').length)} · ${world.doorOpen?'เปิดห้องบอสแล้ว':'รวบรวมยอดปราบเพื่อเปิดห้องบอส'}`;},
 peer:(member,p)=>peers.set(member.code,{member,...p}),traps:value=>{traps=value;},
 stopSolo(){localCombat?.stop(null);clearMovement();if(!victory)$('battle').hidden=true;},enterBoss(){clearMovement();notice('รวมทีมต่อสู้บอส · เลือกคำสั่งในเทิร์นของคุณ');},battle:drawBattle,
 respawn(destination,reason){personal?.forget();clearEncounter();victory=null;queuedBattle=null;drawBattle(null);freeze();notice(reason==='left'?'ออกจากดันเจี้ยนและปาร์ตี้แล้ว':'พ่ายแพ้ · ออกจากปาร์ตี้แล้ว');
  // Navigation is restricted to our own town page; never use a server-supplied URL.
  const city=typeof destination==='string'?destination:destination?.city;
  offerReturn(city,true,reason!=='left');},
 complete(){personal?.forget();clearEncounter();freeze();$('battle').hidden=true;notice('พิชิตดันเจี้ยนสำเร็จแล้ว');
  offerReturn();
 }
};
async function partyCommand(action,data={},rejected){try{
 if(personal.grant?.actionsVersion===3&&['chest','heal'].includes(action)){
  const result=personal.action(action,{...data,position:{...position}});clearMovement();
  if(action==='chest')await DungeonFeedback.reward(result);else notice('ฟื้นพลังผู้ผนึกและอสูรแล้ว');return true;
 }
 return await personal.exclusive(()=>controller.command(action,data,rejected));}catch(error){failure(error);return false;}}
let floorSyncPending=false,nextFloorSync=0;
function ensureFloorGrant(state){
 if(!state||state.proximityHex||state.state!=='active'||state.departure||state.battle?.status==='active'||floorSyncPending||performance.now()<nextFloorSync)return;
 const grant=personal?.grant;
 if(grant?.floor===state.floor&&!(grant.suspended&&!state.bossGather&&state.dungeon?.boss==='defeated'))return;
 floorSyncPending=true;
 void controller.refresh().finally(()=>{floorSyncPending=false;nextFloorSync=performance.now()+1200;});
}
async function maybeBossReady(){
 const state=controller?.state,g=state?.bossGather;
 if(!personal||!g||g.ready?.includes(connection.code)||bossReadyPending||bossReadyId===g.id||personal.active||personal.grant?.floor!==g.floor)return;
 personal.join(true);bossReadyPending=true;
 try{await personal.flush();const ok=await controller.command('personalBossReady',{gather:g.id,grant:personal.grant.id,afterSeq:personal.seq});if(ok)bossReadyId=g.id;}
 catch(error){failure(error);}finally{bossReadyPending=false;}
}
function failure(error){
 $('loading').hidden=true;
 if(!$('battle').hidden){
  const errorBox=$('battleError');errorBox.hidden=false;
  errorBox.textContent='อัปเดตการต่อสู้ไม่สำเร็จ ('+String(error.code||error.message||'network')+') · ระบบจะลองเชื่อมต่ออีกครั้ง';
 }
 if(['party_unavailable','party_not_member'].includes(error.message)){
  freeze();$('battle').hidden=true;notice('ห้องปาร์ตี้สิ้นสุดแล้วหรือคุณออกจากห้องแล้ว');
  offerReturn();return;
 }
 if(['trap_not_due','trap_unavailable','trap_out_of_reach','movement_wrong_floor'].includes(error.message))return;
 if(['not_your_turn','stale_turn','invalid_skill','invalid_item','invalid_target','invalid_auto_mode'].includes(error.message)){
  notice('คำสั่งใช้ไม่ได้หรือเทิร์นเปลี่ยนแล้ว · เลือกคำสั่งใหม่');return;
 }
 if(error.message==='already_fighting'){notice('รอให้สมาชิกที่กำลังต่อสู้รับผลก่อน');return;}
 if(error.message==='boss_battle_active'){notice('เพื่อนกำลังสู้กับบอสอยู่');return;}
 if(error.message==='floor_quota_incomplete'){const a=Math.max(0,(world.rules?.shadows||0)-(world.kills?.shadow||0)),b=Math.max(0,(world.rules?.bandits||0)-(world.kills?.bandit||0));notice('ต้องปราบอสูรเงาอีก '+a+' ตัว และโจรป่าอีก '+b+' ตัว');return;}
 if(error.message==='login_required')freeze();$('retry').hidden=false;notice(error.message==='login_required'?'กรุณาเข้าสู่ระบบออนไลน์ก่อน':'กำลังเชื่อมต่อปาร์ตี้ใหม่ · เดินต่อได้ รอยืนยันกิจกรรม');
}
try{
 await combatReady;
 connection=connectDungeonParty();const roomId=new URL(location.href).searchParams.get('room');
 if(!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(roomId||''))throw Error('invalid_room');
 personal=personalParty({roomId,code:connection.code,send:data=>connection.run(roomId,'personalFinish',data),receive:next=>controller.receive(next),changed:()=>{
  if(me&&personal?.state&&!personal.grant.suspended){me={...me,...personal.state.member};menus.update(me);vitals.update((controller?.state?.members||[]).map(m=>m.code===connection.code?{...m,...personal.state.member}:m));}
  if(personal?.grant&&world.floor===personal.grant.floor){view.world(controller?.state?.dungeon||world,controller?.state?.serverTime||Date.now());}
  queueMicrotask(()=>void maybeBossReady());
 },report:error=>{if(navigator.onLine)notice('ผลการต่อสู้อยู่ในคิว · จะส่งซ้ำอัตโนมัติ');}});
 localWorld.setPersonal(personal);
 const scene=partyScene({code:connection.code,roomId,view});
 controller=partyRunController({onResult:async(action,result)=>{
  if(action==='warpPad'&&result.position){position={...result.position};camera={...position};clearMovement();showMap(false);}
  if(action==='bossContact'&&result.gathering){clearEncounter();notice('รอเพื่อนจบการต่อสู้ แล้วรวมทีมเข้าห้องบอส');}
  if(action==='nextFloor'&&result.gathering)notice('กำลังรวมปาร์ตี้เพื่อขึ้นชั้นถัดไป');
  if(encounter?.action===action&&result.battle){encounter.battle=result.battle;tryOpeningAttack();}
  if(action==='chest'){clearMovement();await DungeonFeedback.reward(result)}if(action==='trapResolve'&&result?.hit){clearMovement();await DungeonFeedback.trap(result.type,result.damage?'เสีย '+result.damage+' HP':'')}},canAdvanceBattle:b=>visibleBattleId===b.id,connection,roomId,scene,openMotion:partyMotion,onError:failure,personalExploration:true,localExploration:true,getPosition:()=>position?{...position}:null,onState:(state,queued=[])=>{
  travel?.restore(state.visitedPads);
  if(state.personal)personal.receive(state.personal);
  clockOffset=state.serverTime-Date.now();
  if(state.departure||state.state!=='active')return;
  const member=state.members.find(m=>m.code===connection.code);
  // Reconcile the overlay even if the scene already consumed this revision.
  syncLocal(state);drawBattle(state.battle);
  if(personal.active&&!localCombat.current())void localCombat.start(personal.active).catch(failure);
  ensureFloorGrant(state);
  if(state.bossGather)personal.join(true);else if(!personal.grant?.suspended)personal.join(false);
  void maybeBossReady();
  if(state.savePending&&!savePending)nextSave=performance.now()+150000;
  savePending=!!state.savePending;
  if(nextPulse===0)nextPulse=performance.now()+controller.pollDelay;
  $('battleError').hidden=true;
  if(!position&&member?.position)position={...member.position};
  if((state.bossGather||state.dungeon?.doorOpen||state.battle?.status==='active'||state.battle?.presentation)&&nextPulse!==Infinity)nextPulse=Math.min(nextPulse,performance.now()+controller.pollDelay);
  ready=!!position&&(state.proximityHex||personal.grant?.floor===state.floor);if(ready)window.WalkLoading.ready();$('retry').hidden=true;$('action').disabled=!ready;

 }});
 exitGuard=roomBackExit({room:roomId,prompt:()=>'ออกจากดันเจี้ยนและปาร์ตี้เพื่อกลับหน้าปากถ้ำหรือไม่?',stopMoving:clearMovement,leave:async()=>{
  const button=$('leaveParty');button.disabled=true;
  try{
   while(controller.busy)await new Promise(resolve=>setTimeout(resolve,50));
   if(!button.hidden)await partyCommand('leave');
  }finally{button.disabled=false;}
 }});
 $('leaveParty').onclick=exitGuard.ask;
 expeditionHud.bind({ready:()=>ready&&!menus.open&&!contactPending&&$('battle').hidden&&$('mapPanel').hidden,
  stop:clearMovement,open:screen=>menus.show(screen),confirmLeave:exitGuard.ask});
 if(location.hash==='#confirm-party-exit'){
  history.replaceState(history.state,'',location.pathname+location.search);
  exitGuard.ask();
 }
 $('retry').onclick=()=>void controller.refresh();
 $('action').onclick=()=>{
  if(DungeonFeedback.isOpen||menus.open||!ready||!position)return;
  const confirmed=position;if(!confirmed)return;
  const near=p=>nav.distance(confirmed,p)<210;
  const door=maze.rooms.find(r=>r.id==='boss').gate;
  const chest=maze.chests.find(c=>!(personal.grant?.actionsVersion===3?(personal.state.chests?.[c.id]||c.big&&personal.state.player.labyrinthBossChests?.[c.id]):controller.state?.chestClaims?.[c.id])&&nav.distance(confirmed,c)<145&&nav.clear(confirmed,c));
  if(chest)void partyCommand('chest',{chest:chest.id});
  else if(nav.distance(confirmed,maze.mini)<180&&nav.clear(confirmed,maze.mini))void partyCommand('heal');
  else if(near(door)&&!world.doorOpen){const a=Math.max(0,(world.rules?.shadows||0)-(world.kills?.shadow||0)),b=Math.max(0,(world.rules?.bandits||0)-(world.kills?.bandit||0));if(a||b)notice('ยังเปิดประตูไม่ได้ · ต้องปราบอสูรเงาอีก '+a+' ตัว และโจรป่าอีก '+b+' ตัว');else{world.doorOpen=true;view.world(world,Date.now());}}
  else if(near(maze.stairs)&&world.boss==='defeated')void partyCommand('nextFloor',{floor:controller.state.floor});
  else notice('เดินเข้าใกล้หีบ บ่อน้ำ ประตูห้องบอส หรือประตูชั้นถัดไป');
 };
 void controller.refresh();
 function pulseIfDue(){
  const state=controller.state;
  const transition=state?.bossGather||state?.dungeon?.doorOpen||state?.battle?.loading;
  if(personal?.active||(document.hidden&&!transition)||!ready||contactPending||controller.busy||performance.now()<nextPulse)return;
  nextPulse=Infinity;
  void controller.pulse().finally(()=>{nextPulse=performance.now()+controller.pollDelay;});
 }
 // Walking submits its pulse after checking contact in the current frame.
 // Combat progression is independent of the canvas.
 heartbeatTimer=setInterval(()=>{
  if(!document.hidden)ensureFloorGrant(controller.state);
  if(!$('battle').hidden||menus.open||!$('mapPanel').hidden||DungeonFeedback.isOpen||performance.now()-last>250) pulseIfDue();
  if(!document.hidden&&ready&&!personal.active&&!personal.pending&&savePending&&!saving&&!contactPending&&!controller.busy&&performance.now()>=nextSave){
   saving=true;
   void controller.flushSave().finally(()=>{saving=false;nextSave=performance.now()+1500;});
  }
 },100);
 function frame(now){
  const dt=Math.min(.05,(now-last)/1000);last=now;selfMoving=selfRunning=false;
  const wet=!!(position&&maze&&config&&WaterInteraction.speedFactor(LiquidEffects.wellWater(position,maze.mini,config.wellSize||330,maze.flatten))<1);
  if(!expeditionHud.paused&&!WalkTutorial.active()&&!DungeonFeedback.isOpen&&$('battle').hidden&&!menus.open&&$('mapPanel').hidden&&!window.WalkControls?.editing&&ready&&position&&nav&&controller.state?.battle?.status!=='active'&&(contactPending||!showShadowLesson())){
   const dx=joystick.x+Number(keys.has('ArrowRight')||keys.has('d'))-Number(keys.has('ArrowLeft')||keys.has('a'));
   const dy=joystick.y+Number(keys.has('ArrowDown')||keys.has('s'))-Number(keys.has('ArrowUp')||keys.has('w'));
   const length=Math.hypot(dx,dy),tilt=Math.hypot(joystick.x,joystick.y);
   const motion=dungeonWalkMotion(dx,dy,tilt>.78||keys.has('Shift'),wet);
   selfMoving=motion.moving&&!contactPending;
   selfRunning=selfMoving&&motion.running;
   if(selfMoving&&(controller.state.proximityHex||personal.available)){
    selfSpriteDir=(-Math.atan2(dx,dy)/(Math.PI/4)+8)%8;
    selfDir=Math.round(selfSpriteDir)%8;
    selfPhase+=dt*(selfRunning?12:8);
    const point={x:position.x+motion.dx*dt,y:position.y+motion.dy*dt/maze.flatten};
    if(nav.clear(position,point)&&controller.move(point,position)){position=point;travel?.step(position);}
   }
   controller.broadcast({...position,dir:selfDir,spriteDir:selfSpriteDir},selfMoving,selfRunning);
   localWorld.reconcile(world,connection.code,position,nav,{...(camera||position),width:innerWidth/walkFraming(),height:innerHeight/walkFraming(),flatten:maze.flatten});
   localWorld.update(dt,position,nav,world,maze.boss,now);
   if(controller.state.proximityHex||personal.available)localWorld.trigger(trapPlacements,position,nav,now);
   traps=[...localWorld.effects.values()];
   const trapRequest=localWorld.request();
   if(trapRequest?.action==='personalTrap'&&personal.available){try{const result=personal.trap(trapRequest.effect);trapRequest.effect.resolved=true;if(result?.hit)void DungeonFeedback.trap(result.type,result.damage?'เสีย '+result.damage+' HP':'');}catch(error){failure(error);}}
   else if(trapRequest&&trapRequest.action!=='personalTrap'&&!contactPending&&!controller.busy&&now>=nextContact){
    nextContact=now+750;void controller.command(trapRequest.action,{trap:trapRequest.trap,position:trapRequest.position});
   }
   const confirmed=position,bossPosition=localWorld.boss?.position||world.bossPosition||maze.boss;
   if((controller.state.proximityHex?world.boss!=='defeated':personal.available&&!personal.grant.bossDefeated)&&!trapRequest&&!contactPending&&confirmed&&now>=nextContact){const target=[...localWorld.enemies.entries()].find(([,e])=>e.state==='roaming'&&e.position&&(e.kind!=='shadow'||visuals.readyEnemy(e))&&nav.distance(confirmed,e.position)<38&&nav.clear(confirmed,e.position));
    if(target){
     nextContact=now+500;
     openEncounter('claim',{floor:controller.state.floor,enemy:target[0],enemyPosition:{...target[1].position},
      ...(localCombat&&!controller.state.proximityHex?{localCombatVersion:1}:{})});
    }
    else if(world.doorOpen&&world.boss==='guarding'&&nav.distance(confirmed,bossPosition)<65&&nav.clear(confirmed,bossPosition)){
     nextContact=now+500;
     openEncounter('bossContact',{enemyPosition:{...bossPosition}});
    }}
  }
  if($('battle').hidden) pulseIfDue();
  if(position){
   if(!camera)camera={...position};
   const follow=1-Math.exp(-dt*24);
   camera.x+=(position.x-camera.x)*follow;
   camera.y+=(position.y-camera.y)*follow;
  }
  const showMap=$('battle').hidden;
  if(showMap)scene.frame();
  if(showMap){render();renderMinimap();}
  sceneAudio.tick(dt,{position,enemies:localWorld.enemies,moving:selfMoving,running:selfRunning,wet,ready,world,nav,traps,blocked:expeditionHud.paused||menus.open||!$('mapPanel').hidden||!$('battle').hidden||!!window.WalkControls?.editing});

  frameId=requestAnimationFrame(frame);
 }
 frameId=requestAnimationFrame(frame);
}catch(error){failure(error);}
const moveKeys=new Set(['w','a','s','d','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Shift']);
const moveKey=key=>key.length===1?key.toLowerCase():key;
addEventListener('keydown',e=>{const key=moveKey(e.key);if(!menus.open&&moveKeys.has(key)){e.preventDefault();keys.add(key);}});
addEventListener('keyup',e=>keys.delete(moveKey(e.key)));
addEventListener('blur',clearMovement);document.addEventListener('visibilitychange',()=>{if(document.hidden)freeze();else{ready=!!position&&(controller?.state?.proximityHex||personal?.state?.member.hp>0);personal?.background();void controller?.refresh();}});
addEventListener('pagehide',()=>{freeze();personal?.close();clearInterval(heartbeatTimer);cancelAnimationFrame(frameId);sceneAudio.dispose();void controller?.close();});
const daylight=CountryDaylight.create('dungeon');
function render(){
 const k=walkFraming(),w=innerWidth/k,h=innerHeight/k,dpr=Math.min(devicePixelRatio||1,1.5);
 const pw=Math.round(innerWidth*dpr),ph=Math.round(innerHeight*dpr);
 if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph;}
 ctx.setTransform(dpr*k,0,0,dpr*k,0,0);
 ctx.fillStyle='#07131c';ctx.fillRect(0,0,w,h);
 if(!maze||!position)return;
 const focus=camera||position;
 const screen=p=>({x:w/2+(p.x-focus.x)*scale,y:h/2+(p.y-focus.y)*scale*F});
 if(!partyRankPending&&performance.now()>=partyRankPoll&&connection?.walkRanks&&me?.code){
  partyRankPending=true;partyRankPoll=performance.now()+120_000;
  const roomId=new URLSearchParams(location.search).get('room');
  if(roomId)void connection.walkRanks(roomId).then(result=>{
   if(result)partyRanks={...result.peers,[connection.code]:result.own};
  }).catch(()=>{}).finally(()=>{partyRankPending=false;});
  else partyRankPending=false;
 }
 visuals.draw(ctx,w,h,focus,{...position,dir:selfDir,spriteDir:selfSpriteDir,phase:selfPhase,moving:selfMoving,running:selfRunning},me,peers,world,localWorld,personal?.grant?.actionsVersion===3?{...personal.state.player.labyrinthBossChests,...personal.state.chests}:controller?.state?.chestClaims,traps,performance.now()/1000,partyRanks,travel);
 daylight.draw(ctx,w,h,CountryDaylight.at(Date.now()));
}

// Cache static maze pixels; only markers refresh at 5 Hz.
const miniLayers=new WeakMap();let miniAt=0;
function renderMinimap(){
 if(!maze||!position||performance.now()-miniAt<200)return;miniAt=performance.now();
 drawMinimap($('mini'));
 if(!$('mapPanel').hidden)drawMinimap($('atlas'));
}
function drawMinimap(target){
 const c=target.getContext('2d'),sx=target.width/maze.width,sy=target.height/maze.height;
 const key=JSON.stringify([world.doorOpen,world.boss==='defeated']);
 let cached=miniLayers.get(target);
 if(cached?.maze!==maze||cached.key!==key){
  const canvas=document.createElement('canvas');canvas.width=target.width;canvas.height=target.height;
  const layer=canvas.getContext('2d');layer.fillStyle=config.theme==='jungle'?'#102d1c':config.theme==='desert'?'#332218':'#071018';layer.fillRect(0,0,canvas.width,canvas.height);
  layer.fillStyle=config.theme==='jungle'?'#a3aa6b':config.theme==='desert'?'#c19a60':'#526771';
  for(let y=0;y<maze.rows;y++)for(let x=0;x<maze.cols;x++){
   if(world.boss!=='defeated'&&maze.rooms.some(r=>r.lockedByBoss&&x>=r.x0&&x<=r.x1&&y>=r.y0&&y<=r.y1))continue;
   if(maze.grid[y][x]===1||maze.grid[y][x]===2&&maze.rooms.some(r=>r.door[0]===x&&r.door[1]===y&&(r.secret||r.bossEntrance&&world.doorOpen||r.lockedByBoss&&world.boss==='defeated')))layer.fillRect(x*maze.cell*sx,y*maze.cell*sy,maze.cell*sx+.2,maze.cell*sy+.2);
  }
  layer.strokeStyle='#2592a3';layer.lineWidth=Math.max(1,canvas.width/300);layer.beginPath();maze.river.forEach((p,i)=>i?layer.lineTo(p.x*sx,p.y*sy):layer.moveTo(p.x*sx,p.y*sy));layer.stroke();
  cached={maze,key,canvas};miniLayers.set(target,cached);
 }
 c.drawImage(cached.canvas,0,0);
 const mark=(p,kind,color,size)=>WalkMapSymbols.draw(c,kind,p.x*sx,p.y*sy,size,color);
 mark(maze.exit,'gate','#82d6b6',10);mark(maze.stairs,'gate',world.boss==='defeated'?'#88ffdf':'#bf9d65',10);
 if(world.boss!=='defeated')mark(maze.boss,'boss','#e99d6a',12);
 if(config.rest)mark(maze.mini,'well','#72ffe7',10);
 for(const chest of maze.chests)if((!chest.room||world.boss==='defeated')&&!(personal?.grant?.actionsVersion===3?(personal.state.chests?.[chest.id]||chest.big&&personal.state.player.labyrinthBossChests?.[chest.id]):controller.state?.chestClaims?.[chest.id])&&nav.distance(chest,position)<650)mark(chest,'chest','#eac779',target.id==='mini'?7:12);
 for(const peer of peers.values())if(peer.member.exploring!==false)mark(peer,'person','#78deed',12);
 mark(position,'person','#fff3a0',14);
}
function showMap(open){$('mapPanel').hidden=!open;clearMovement();miniAt=0;renderMinimap();}
$('mapButton').onclick=()=>showMap(true);
$('closeMap').onclick=()=>showMap(false);
$('guide').onclick=()=>notice('เดินสำรวจพร้อมเพื่อน · กด E เพื่อสำรวจ · กด M เพื่อเปิดแผนที่');
addEventListener('keydown',event=>{
 if(menus.open||!$('battle').hidden||event.repeat)return;
 if(event.key.toLowerCase()==='m')showMap($('mapPanel').hidden);
 if(event.key==='Escape'&&!$('mapPanel').hidden)showMap(false);
 if(event.key.toLowerCase()==='e'&&$('mapPanel').hidden)$('action').click();
});
