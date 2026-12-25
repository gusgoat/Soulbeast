import {teamPanel} from './team-panel.mjs?v=team-voice-1';
import {bindMeteorAim} from './meteor-aim.mjs?v=meteor-drag-1';
import {inSight as withinSight} from './sight.mjs?v=walk-skills-3';
import {fieldWalk,skillOf} from './abilities.mjs?v=tower-repair-1';
import {ROOM_SIZE, TEAM_SIZE} from './team-limits.mjs';
import {roomBackExit} from '../../client/room-back-exit.mjs?v=1';
import {companionPortrait} from './companion-portraits.mjs';
import {paintActionControl} from './control-art.mjs?v=ornate-controls-20261124';
const assets = new URL('../../assets/',import.meta.url).pathname;
import {BASE_RECALL_MS, BASE_REPAIR_MS, BASE_REPAIR_RANGE, CHEST_COUNT, CLASSES, COLORS, FLAT, HEAL_TARGET, RAID_TARGET, REPAIR_TARGET, TEAM_ARENA, TEAMS, WIDTH, HEIGHT, WARP_ACCESS, WARP_TARGET, canRaidBase, distance, personalCombatBonus, siegeProfile} from './arena.mjs?v=tower-repair-1';
import {SURVIVAL_ARENA, insideFogSafe, walkInArena} from './survival-arena.mjs';
import {Scene, drawMap, portrait, sealerGender} from './scene.mjs?v=grand-walk-repair-1';
import {teamResults} from './ranking.mjs?v=team-balance-2';
import {SHIELDS,shieldFor,shieldUrl} from './ranking.mjs?v=shields-2';
import {premadeRankTotal} from './matchmaking.mjs?v=rank-team-1';
import {battlePresentation} from './battle-presentation.mjs?v=arena-hex-1-trap-sfx-20261121';
import {siegeAudio} from './siege-audio.mjs?v=regiments-1';
import {clientAnnouncer} from './client-announcer.mjs?v=team-warp-1';
import {killCallouts} from './match-announcer.mjs?v=team-warp-1';
import {bindJoystickPosition,bindWalkJoystick} from './walk-joystick.mjs?v=colosseum-walk-tools-1';
import pvpCardArt,{beastPortraits} from './pvp-card-art.mjs?v=battle-parity-1';

const battleAsset=path=>path?.replace(/^\/assets\//,assets);
const $=id=>document.getElementById(id);
const node=(tag,content,className)=>{
 const e=document.createElement(tag);if(content!=null)e.textContent=content;if(className)e.className=className;return e;
};
const scene=new Scene($('world')), actors=new Map(), keys=new Set();
const presentation=battlePresentation($('battle-vfx'));
const siegeSounds=siegeAudio(presentation.playSiege,sealerGender);
const announcerVoice=window.SoulbeastVoicePlayer({enabled:()=>presentation.enabled,volume:()=>.72,duck:presentation.duckMusic});
const announcer=clientAnnouncer(announcerVoice);
const mapDialog=$('large-map');
let warpMap=false,warpMapKey='';
let ws,state,battle,me,local,lastInput='',seq=0,offset=0,retry,packet;
let lobbyKey='',battleKey='',teamHpKey='',survivalRankKey='',selected=null,pendingTurn=null,now=0,previous=performance.now(),lastMap=0;
let showBattleLog=false;
let characterKey="";
let resultKey='',liveScoreKey='';
const characterDialog=$('walk-character');
const characterIcon=$('walk-character-icon'),characterLabel=$('walk-character-label');
let characterIconSource;
function showCharacterIcon(loaded){
 characterIcon.hidden=!loaded;
 characterLabel.hidden=true;
 characterIcon.parentElement.dataset.portraitReady=String(loaded);
}
characterIcon.onload=()=>showCharacterIcon(true);
characterIcon.onerror=()=>showCharacterIcon(false);
const walkModalOpen=()=>radio.open||mapDialog.open||teamScoresDialog.open||characterDialog.open||stickEditor.active;
const teamScoresDialog=$('live-team-scores');
const battleUpdates=[];
const spectatorPan={x:0,y:0};
let spectatorDrag=null;
const watchedPlayer=()=>state?.spectating&&state.players.find(p=>p.id===state.spectating);
const spectatablePlayers=()=>state?.players.filter(p=>p.connected&&['walk','battle'].includes(p.phase)&&
 (state.mode==='survival'||p.side===me?.side))??[];
const viewingBattle=()=>state?.phase==='match'&&(me?.phase==='battle'||watchedPlayer()?.phase==='battle');
let pendingChest=null, pendingMoves=[], correction=null, oneWay=0, bestRtt=Infinity;
function acceptPong(message){
 const rtt=performance.now()-message.echo;
 if(rtt>=0&&rtt<bestRtt){bestRtt=rtt;oneWay=Math.min(rtt/2,180);}
}
function replayMovement(player,snapshot){
 const predicted={x:player.x,y:player.y,baseCls:player.baseCls,hiddenWalk:player.hiddenWalk,flying:player.flying};
 if(player.recallEndsAt)return predicted;
 const end=snapshot.now+oneWay;
 let at=snapshot.now,input=snapshot.input||[0,0];
 const advance=until=>{
  while(at<until){
   const step=Math.min(16,until-at);at+=step;
   fieldWalk(scene.arena,snapshot.zone,predicted,...input,step/1000);
  }
 };
 for(const move of pendingMoves){
  advance(Math.min(end,Math.max(at,move.at)));
  input=[move.x,move.y];
 }
 advance(end);
 return predicted;
}
const gameWeb=location.origin==='https://soulbeast.online'||location.pathname.toLowerCase().startsWith('/soulbeast/');
const serverURL=document.querySelector('meta[name="colosseum-server"]').content;
const params=new URLSearchParams(location.search);
let selectedCharacter=null,accountContext=null,selectedRating=null;
try{
 selectedCharacter=JSON.parse(sessionStorage.getItem('soulbeast-walk-preview-player-v1')||'null');
 accountContext=JSON.parse(sessionStorage.getItem('soulbeast-online-walk-v1')||'null');
 if(accountContext&&selectedCharacter?.code!==accountContext.code)selectedCharacter=null;
}catch{}
const testArena=accountContext?.environment==='test' && !!selectedCharacter;
const onlineField=!!selectedCharacter&&['test','live'].includes(accountContext?.environment);
const arenaWorld=testArena?'โลกทดสอบ':'โลกจริง';
if(accountContext && selectedCharacter){
 $('arena-environment').textContent=arenaWorld;
 $('arena-environment').hidden=false;
}
const channel=testArena?'soulbeast-colosseum-test-session':'soulbeast-colosseum-session';
const endpoint=(path,base)=>new URL((testArena?'/test':'')+path,base);
const field=(await import('./connected-field.mjs?v=field-ambush-1hit')).createConnectedField(
 (turn,skill,target)=>send({type:'combat',turn,skill,target}),
 enabled=>send({type:'combatAuto',enabled}),{get enabled(){return presentation.enabled},effectsBus:presentation.effectsBus,toggle:toggleSound});
const practiceType=type=>type==='practice'||type==='survivalPractice';
const onlineEnabled=!gameWeb||/^https:\/\//i.test(serverURL);
function practiceSocket(){
 const worker=new Worker(new URL('./practice-worker.mjs?v=field-ambush-1hit',import.meta.url),{type:'module'});
 const socket={readyState:WebSocket.OPEN,local:true,send:data=>worker.postMessage(JSON.parse(data)),close:()=>worker.terminate()};
 worker.onmessage=({data})=>socket.onmessage?.({data:JSON.stringify(data)});
 worker.onerror=()=>socket.onmessage?.({data:JSON.stringify({type:'error',message:'เปิดสนามทดลองไม่ได้'})});
 return socket;
}
async function onlineTicket(base){
 if(!accountContext?.code||!['test','live'].includes(accountContext.environment))throw Error('กรุณาเข้าสู่ระบบและเลือกตัวละครออนไลน์');
 const {connectAccounts}=await import('../../client/account-client.mjs?v=admin-session-20261107');
 const client=connectAccounts(()=>{});
 const result=await fetch(endpoint('/ticket',base),{
  method:'POST',headers:{Authorization:'Bearer '+await client.sessions.token(),'Content-Type':'application/json'},
  body:JSON.stringify({code:accountContext.code}),signal:AbortSignal.timeout(12000),
 });
 const body=await result.json();
 if(!result.ok)throw Error(body.error||'ตรวจสอบตัวละครไม่สำเร็จ');
 return body.ticket;
}
const send=m=>{if(ws?.readyState===WebSocket.OPEN){ws.send(JSON.stringify(m));return true;}return false;};
const own=()=>state?.players.find(p=>p.id===state.me);
const clock=ms=>{const t=Math.max(0,Math.ceil(ms/1000));return [Math.floor(t/60),t%60].map(x=>String(x).padStart(2,'0')).join(':');};
const radio=teamPanel({
 send, release, voice:announcerVoice, clock:()=>performance.now()+offset,
 canChat:()=>state?.phase==='match'&&state.mode!=='survival'&&!stickEditor.active,
 isWarp:()=>warpMap
});
function saved(){try{return JSON.parse(sessionStorage.getItem(channel)||'null');}catch{return null;}}
function store(value){try{if(value)sessionStorage.setItem(channel,JSON.stringify(value));else sessionStorage.removeItem(channel);}catch{}}
async function waitForHost(base,payload){
 const deadline=Date.now()+105_000;
 const url=endpoint('/healthz',base);
 while(packet===payload&&Date.now()<deadline){
  try{
   const response=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(12_000)});
   if(response.status===204)return;
  }catch{}
  await new Promise(resolve=>setTimeout(resolve,2500));
 }
 throw Error('เซิร์ฟเวอร์ยังเปิดไม่สำเร็จ กรุณาลองอีกครั้ง');
}
let opening=false,queued=false,leaving=false,leaveTimer;
function updateEntryControls(){
 $('country-return').hidden=!$('country-return').hasAttribute('href')||opening||queued||Boolean(state);
 for(const button of $('entry-form').querySelectorAll('button[type="submit"]')){
  button.disabled=opening||(testArena&&['ranked','createRankTeam'].includes(button.value))||(!onlineEnabled&&!practiceType(button.value));
 }
}
async function connect(payload){
 clearTimeout(retry);packet=payload;opening=true;updateEntryControls();
 pendingMoves=[];pendingChest=null;correction=null;oneWay=0;bestRtt=Infinity;
 const useWorker=practiceType(payload.type)&&Boolean(selectedCharacter);
 const base=new URL(gameWeb&&serverURL?serverURL:location.origin);
 const url=endpoint('/ws',base);
 url.protocol=base.protocol==='https:'?'wss:':'ws:';
 $('notice').textContent='กำลังเชื่อมต่อสนาม…';
 let ticket=null;
 if(gameWeb&&!useWorker){
  try{
   if(!accountContext?.code||!['test','live'].includes(accountContext.environment))throw Error('กรุณาเข้าสู่ระบบและเลือกตัวละครออนไลน์');
   $('notice').textContent='กำลังเปิดเซิร์ฟเวอร์สนาม อาจใช้เวลาประมาณหนึ่งนาที…';
   await waitForHost(base,payload);
   if(packet!==payload)return;
   if(payload.type==='ranked'||payload.type==='createRankTeam'){
    const ready=await fetch(new URL(payload.type==='ranked'?'/ranked-health':'/ranked-team-health',base),{cache:'no-store',signal:AbortSignal.timeout(10_000)});
    if(ready.status!==204)throw Error('ระบบจัดอันดับยังไม่พร้อม กรุณาลองใหม่อีกครั้ง');
    if(packet!==payload)return;
   }
   ticket=await onlineTicket(base);
   if(packet!==payload)return;
   $('notice').textContent='กำลังเชื่อมต่อสนาม…';
  }catch(error){
   if(packet===payload)reset(error.message);
   return;
  }
 }
 const socket=useWorker?practiceSocket():new WebSocket(url);
 ws=socket;
 socket.onopen=()=>{if(ws===socket)send(ticket?{...payload,ticket}:payload);};
 socket.onmessage=({data})=>{
  if(ws!==socket)return;
  const m=JSON.parse(data);
  if(m.type==='teamSync'){radio.sync(m);return;}
  if(m.type==='error'&&(m.action==='teamChat'||m.action==='teamPing')){radio.reject(m.action,m.message);return;}
  if(m.type==='rankQueue'){
   showRankQueue(m);
  }else if(m.type==='welcome'){
   queued=false;
   $('rank-queue').hidden=true;
   seq=Math.max(seq,m.seq);if(!socket.local)store({type:'resume',code:m.room,token:m.token});
   send({type:'ping',echo:performance.now()});
   $('signal').hidden=true;$('notice').textContent='';
  }else if(m.type==='left'){reset(m.message||'',true);}
  else if(m.type==='pong'){acceptPong(m);}
  else if(m.type==='chest-result'){pendingChest=null;}
  else if(m.type==='error'){
   if(m.action==='combat')field?.rejected();
   if(m.action==='chest')pendingChest=null;
   if(opening||queued&&m.action==='ranked'){
    if(m.action==='join' && m.message==='ไม่พบห้อง'){
     reset('ไม่พบห้อง '+payload.code+' ใน'+arenaWorld+' · ตรวจว่าเจ้าห้องยังอยู่และทั้งสองคนเลือกตัวละครในโลกเดียวกัน');
     if(!testArena && gameWeb){
      const link=node('a','เลือกตัวละครโลกทดสอบเพื่อเข้าห้องนี้');
      const url=new URL(location.pathname,location.href);
      url.search=new URLSearchParams({world:'test',room:payload.code,v:'room-code-2'}).toString();
      link.href=url.href;
      $('notice').append(document.createElement('br'),link);
     }
    }else reset(m.message);
    return;
   }
   if(m.action==='leave'){leaving=false;clearTimeout(leaveTimer);$('leave').disabled=false;}
   if(state?.phase==='match'){
    $('signal').textContent=m.message;$('signal').hidden=false;
    setTimeout(()=>{if(ws?.readyState===WebSocket.OPEN)$('signal').hidden=true;},1800);
   }else $('notice').textContent=m.message;
  }else if(m.type==='state')applyState(m);
  else if(m.type==='battle'){announcer.battle(m.battle);receiveBattle(m.battle);}
 };
 socket.onclose=event=>{
  if(ws!==socket)return;
  presentation.setSiegeAudio(false,false);presentation.setTrapAudio(false);
  release();lastInput='';
  radio.disconnect();
  if(event.code===4001){reset('เปิดห้องเดิมในอีกแท็บแล้ว');return;}
  if(event.code===1000&&event.reason==='left'){reset('',true);return;}
  if(event.code===1000&&event.reason==='room closed'){reset('ห้องเดิมปิดแล้ว',true);return;}
  if(leaving){leaving=false;clearTimeout(leaveTimer);$('leave').disabled=false;}
  const p=saved();
  if(p&&state?.phase!=='finished'){
   $('signal').textContent='กำลังเชื่อมต่อกลับเข้าสนาม…';$('signal').hidden=false;
   if(gameWeb&&accountContext)window.dispatchEvent(new Event('sb-room-reconnect'));else retry=setTimeout(()=>connect(p),900);
  }else if(packet&&state?.phase!=='finished')reset('เชื่อมต่อสนามไม่ได้ ลองอีกครั้ง');
 };
 socket.onerror=()=>{};
 if(useWorker){store(null);send({type:payload.type,character:selectedCharacter,rating:selectedRating});}
}
let autoRequested='';
function receiveBattle(next){
 if(!next||next.auto)autoRequested='';
 else if(me?.phase==='battle'&&!next.finished&&next.roster.includes(me.id)&&autoRequested!==next.id+':'+next.turn){
  autoRequested=next.id+':'+next.turn;send({type:'combatAuto',enabled:true});
 }
 if(presentation.busy){
  const queued=battleUpdates.at(-1);
  if(battleUpdates.length&&queued?.id===next?.id&&queued?.last?.n===next?.last?.n)
   battleUpdates[battleUpdates.length-1]=next;
  else battleUpdates.push(next);
  return;
 }
 if(next?.id!==battle?.id){
  presentation.setActive(false);
  showBattleLog=false;
  delete $('battle').dataset.battleId;
  delete $('battle').dataset.last;
 }
 if(next?.id!==battle?.id||next?.turn!==battle?.turn||next?.auto!==battle?.auto||next?.finished){
  selected=null;pendingTurn=null;
 }
 if(!next?.hex)presentation.holdHp(battle,next);
 battle=next;battleKey='';
 if(battle)renderBattle();
 else hideBattle();
}
function continueBattle(){
 if(battleUpdates.length)receiveBattle(battleUpdates.shift());
 else if(!viewingBattle())hideBattle();
 else{battleKey='';renderBattle();}
}
function hideBattle(){
 field?.close();
 if(presentation.busy)return;
 $('battle').hidden=true;
 presentation.setActive(false);
}
let backGuard;
function enableRoomBack(){
 backGuard??=roomBackExit({room:'colosseum',stopMoving:release,prompt:()=>queued?'ยกเลิกการค้นหาแมตช์หรือไม่?':state?.ranked&&state.phase==='match'?'ออกก่อนจบจะเสีย 2 แต้มและถูกระงับการเล่นจัดอันดับ ต้องการออกจากแมตช์หรือไม่?':'ออกจากห้องโคลอสเซียมหรือไม่?',leave:requestRoomExit});
}
function requestRoomExit(){
 if(leaving)return;
 const type=queued?'cancelRank':state?.practice?'leavePractice':state?.ranked&&state.phase!=='lobby'?'rankLeave':'leave';
 const feedback=state?.phase==='match'?$('signal'):$('notice');
 if(!send({type})){feedback.textContent='ยังติดต่อห้องไม่ได้ กรุณาลองออกอีกครั้ง';feedback.hidden=false;return;}
 leaving=true;$('leave').disabled=true;
 feedback.textContent='กำลังออกจากห้อง…';feedback.hidden=false;
 leaveTimer=setTimeout(()=>{leaving=false;$('leave').disabled=false;feedback.textContent='ยังไม่ได้รับการยืนยันจากห้อง กรุณาลองอีกครั้ง';feedback.hidden=false;},8000);
}
function reset(message='',clearInvite=false){
 radio.reset();
 meteorAim.cancel();
 backGuard?.close();backGuard=null;
 field?.reset();
 battleUpdates.length=0;
 spectatorPan.x=spectatorPan.y=0;spectatorDrag=null;
 presentation.walk(false);
 presentation.setActive(false);
 presentation.setMusicScene('lobby');
 presentation.setSiegeAudio(false,false);presentation.setTrapAudio(false);
 siegeSounds.reset();
 announcer.reset();
 hideBattle();
 opening=queued=leaving=false;clearTimeout(leaveTimer);$('leave').disabled=false;
 if(clearInvite){
  $('code').value='';
  const url=new URL(location.href);
  if(url.searchParams.has('room')){url.searchParams.delete('room');history.replaceState(history.state,'',url);}
 }
 store(null);packet=null;clearTimeout(retry);const current=ws;ws=null;current?.close();
 release();
 state=me=local=battle=null;actors.clear();scene.siegeOrigins.clear();scene.camera=null;lobbyKey='';battleKey='';teamHpKey='';survivalRankKey='';lastInput='';
 pendingMoves=[];pendingChest=null;correction=null;
 resultKey='';
 $('match-results').hidden=true;
 $('survival-standings').open=false;
 $('arena').hidden=$('room').hidden=$('rank-queue').hidden=true;$('lobby').hidden=$('entry').hidden=false;$('notice').textContent=message;
 updateEntryControls();
 if(mapDialog.open)mapDialog.close();
 if(characterDialog.open)characterDialog.close();
 stickEditor.close();
 if(teamScoresDialog.open)teamScoresDialog.close();
}
function showRankQueue(message){
 enableRoomBack();
 const first=!queued;
 opening=false;
 queued=true;
 store({type:'ranked',mode:message.mode});
 $('entry').hidden=$('room').hidden=true;
 $('rank-queue').hidden=false;
 $('notice').textContent='';
 $('rank-queue-title').textContent=message.mode==='team'?'ค้นหาแมตช์ทีม 5 ต่อ 5':'ค้นหาแมตช์เอาตัวรอด 10 คน';
 const count=message.count+' / '+ROOM_SIZE+' ผู้เล่นที่เข้ากลุ่มได้';
 if($('rank-queue-count').textContent!==count)$('rank-queue-count').textContent=count;
 const elapsed=message.elapsed;
 $('rank-queue-detail').textContent=elapsed<240_000?'ขยายช่วงระดับโล่ใน '+clock(240_000-elapsed):
  elapsed<360_000?'กำลังค้นหาข้ามระดับโล่ · เติมบอทได้ใน '+clock(360_000-elapsed):
  message.mode==='team'?'กำลังจัดผู้เล่นจริงให้เท่ากันทั้งสองทีมก่อนเติมบอท':'กำลังจัดแมตช์และเติมบอท';
 updateEntryControls();
 if(first)$('cancel-rank-queue').focus();
}
$('cancel-rank-queue').onclick=()=>{
 if(!send({type:'cancelRank'}))reset();
};
function abandonRanked(){
 if(!state?.ranked||state.phase!=='match')return;
 if(!confirm(window.SoulbeastLocale?.text('ออกก่อนจบจะเสีย 2 แต้มและถูกระงับการเล่นจัดอันดับ ต้องการออกจากแมตช์หรือไม่?')??'ออกก่อนจบจะเสีย 2 แต้มและถูกระงับการเล่นจัดอันดับ ต้องการออกจากแมตช์หรือไม่?'))return;
 if(!send({type:'rankLeave'})){
  $('signal').textContent='กำลังเชื่อมต่อกลับเข้าสนาม…';
  $('signal').hidden=false;
 }
}
$('rank-leave').onclick=abandonRanked;
$('rank-leave-respawn').onclick=abandonRanked;

const entryForm=$('entry-form');
const selectedMode=()=>entryForm.elements.mode.value;
function updateModeOptions(){
 const survival=selectedMode()==='survival';
 $('ranked-solo').textContent=survival?'ค้นหาแมตช์เอาตัวรอด':'ค้นหาแมตช์คนเดียว';
 $('ranked-premade').hidden=survival;
 $('ranked-premade-hint').hidden=survival;
 $('create-private').textContent=survival?'สร้างห้องเอาตัวรอด':'สร้างห้องทีม';
 $('practice-label').textContent=survival?'ทดลองเอาตัวรอด 10 คน':'ทดลอง 5 ต่อ 5 กับบอท';
 $('practice-detail').textContent=survival?'คุณ 1 คน · คู่แข่งบอท 9 ตัว':'เล่นคนเดียว · เพื่อนบอท 4 · คู่แข่งบอท 5';
 for(const section of $('rules').querySelectorAll('[data-rules-mode]')){
  section.hidden=section.dataset.rulesMode!==selectedMode();
 }
}
entryForm.addEventListener('change',event=>{
 if(event.target.name==='mode')updateModeOptions();
});
updateModeOptions();
$('open-rules').onclick=()=>$('rules').showModal();

function applyState(next){
 const arrival=performance.now();
 const entering=opening||!state;
 if(next.spectating!==state?.spectating){
  spectatorPan.x=spectatorPan.y=0;spectatorDrag=null;scene.camera=null;
  if(next.spectating||state?.spectating){
   field.reset();
   battleUpdates.length=0;battle=null;battleKey='';
   presentation.setActive(false);hideBattle();
  }
 }
 enableRoomBack();opening=false;state=next;offset=next.now+oneWay-arrival;
 if(state.phase==='lobby'||state.phase==='match'){if(onlineField||state.spectating)field.warm();}
 else field.reset();
 presentation.setMusicScene(state.phase==='match'?'arena':state.phase==='finished'?'results':'lobby');
 const player=own();
 const fieldAudio=state.mode!=='survival'&&(state.phase==='match'&&player?.phase==='walk'||
  state.phase==='finished'&&state.reason==='base-captured'&&player?.phase!=='battle');
 const repairing=fieldAudio&&state.phase==='match'&&state.players.some(p=>p.repairingBase&&p.phase==='walk');
 presentation.setSiegeAudio(fieldAudio,repairing,fieldAudio?player?.recallEndsAt:null,state.now);
 const trapViewer=state.phase==='match'?(watchedPlayer()||player):null;
 presentation.setTrapAudio(trapViewer?.phase==='walk');
 siegeSounds.sync(state,fieldAudio?player:null,trapViewer?.phase==='walk'?trapViewer:null);
 announcer.sync(state);
 if(entering)updateEntryControls();
 $('lobby').hidden=state.phase!=='lobby';$('arena').hidden=state.phase==='lobby';
 $('entry').hidden=true;$('room').hidden=false;
 const liveTeam=state.phase==='match'&&state.mode!=='survival';
 radio.state(liveTeam?player:null);
 $('open-team-scores').hidden=!liveTeam;
 if(!liveTeam&&teamScoresDialog.open)teamScoresDialog.close();
 if(teamScoresDialog.open)renderLiveScores();
 if(state.phase==='lobby'){renderLobby();return;}
 me=own();
 if(me?.recallEndsAt&&!local?.recallEndsAt){release();pendingMoves=[];}
 if(state.rankSaved&&Number.isFinite(me?.rating)&&selectedRating!==me.rating){
  selectedRating=me.rating;
  renderRankProfile();
 }
 if(characterDialog.open){
  if(state.phase==='match'&&me?.phase==='walk')renderWalkCharacter(me);
  else characterDialog.close();
 }
 if(state.phase!=='match'||me?.phase!=='walk'||me.recallEndsAt)stickEditor.close();
 renderMatchResults();
 if(!me||!Number.isFinite(me.x))return;
 const characterArt=portrait(me);
 if(characterArt!==characterIconSource){
  characterIconSource=characterArt;
  showCharacterIcon(false);
  if(characterArt)characterIcon.src=characterArt;
  else characterIcon.removeAttribute('src');
 }
 const solo=state.mode==='survival';
 scene.arena=solo?SURVIVAL_ARENA:TEAM_ARENA;
 $('blue-label').textContent=solo?'เหลือผู้รอด':'ไพลิน';
 $('red-label').textContent=solo?'พื้นที่ปลอดภัย':'ทับทิม';
 $('vitals-label').textContent=solo?'พลังของคุณ':'HP ทีมเรา';
 $('map-legend').textContent=solo?'กรอบเขียว พื้นที่ปลอดภัย · ◎ ตำแหน่งมุมมอง':'● ผู้ผนึก · ▲ พลทหาร · ✦ บอส · ○ อสูรเงา · ◆ ฐานใหญ่ · ▣ ฐานกลาง · □ ฐานเล็ก · ! ฐานถูกโจมตี';
 renderTeamHp();
 renderSurvivalRank(solo);
 pendingMoves=pendingMoves.filter(move=>move.seq>next.ack);
 if(!local||local.warp!==me.warp||local.phase!==me.phase){
  local={...me};correction=null;pendingMoves=[];if(me.phase!=='walk')release();
 }else{
  const expected=me.phase==='walk'?replayMovement(me,next):me;
  const err=distance(local,expected);
  if(me.recallEndsAt||err>145||(!me.flying&&!scene.arena.fits(local.x,local.y))){local.x=expected.x;local.y=expected.y;correction=null;}
  else correction=err>7?{x:expected.x-local.x,y:expected.y-local.y}:null;
  for(const k of ['flying','hiddenWalk','thunderAngle','guardAt','activeUntil','phase','connected','safeUntil','repairingBase','recallEndsAt','rating','points','streakTitle','healUntil','hp','maxHp'])local[k]=me[k];
 }
 const visible=[...next.players.filter(p=>p.id!==me.id&&Number.isFinite(p.x)&&p.connected&&p.phase!=='dead'),...next.shadows,...next.bosses,...(next.infantry??[])];
 const ids=new Set(visible.map(p=>p.id));
 for(const id of actors.keys())if(!ids.has(id))actors.delete(id);
 for(const p of visible){
  const q=actors.get(p.id);
  if(!q||q.warp!==p.warp||distance(q.samples.at(-1),p)>160)actors.set(p.id,{...p,samples:[{x:p.x,y:p.y,at:next.now}]});
  else{
   const {x,y}=q;Object.assign(q,p,{x,y,healUntil:p.healUntil});
   if(next.now>q.samples.at(-1).at)q.samples.push({x:p.x,y:p.y,at:next.now});
   if(q.samples.length>6)q.samples.shift();
  }
 }
 if((state.phase!=='match'||me.phase!=='walk'&&!state.spectating)&&mapDialog.open)mapDialog.close();
 if(mapDialog.open&&warpMap)renderWarpTargets();
 if(!viewingBattle())hideBattle();
}
function shieldIcon(score){
 const shield=shieldFor(score);
 if(!shield)return null;
 const icon=node('img',null,'rank-shield');
 icon.src=shieldUrl(shield);
 icon.dataset.rank=shield.id;
 icon.alt=icon.title=shield.name;
 icon.width=24;
 icon.height=24;
 return icon;
}
function scoreTable(label,side,team,players,final){
 const card=node('div',null,'result-team');
 card.dataset.side=side;
 const table=node('table',null,'rank-table');
 table.append(node('caption',label));
 const header=node('tr');
 for(const heading of ['ผู้เล่น','คะแนน','สังหาร','อสูร','บอส','ตาย']){
  const cell=node('th',heading);
  cell.scope='col';
  header.append(cell);
 }
 const thead=node('thead');
 thead.append(header);
 const tbody=node('tbody');
 for(const result of team){
  const profile=players.get(result.id);
  const tr=node('tr');
  tr.classList.toggle('result-mvp',final&&result.mvp);
  const player=node('th',null,'result-player');
  player.scope='row';
  const identity=node('div',null,'rank-name result-name');
  const name=node('span',result.name,'result-player-name');
  name.setAttribute('data-user-content','');
  const badge=shieldIcon(profile?.rating??result.rating??0);
  if(badge)identity.append(badge);
  identity.append(name);
  const details=node('div',null,'result-identity');
  details.append(identity);
  if(final&&result.mvp)details.append(node('small','MVP','mvp-label'));
  if(profile){
   const career=profile.className||CLASSES[profile.baseCls]||CLASSES[profile.cls];
   const detail=[career,Number.isFinite(profile.lv)?'Lv '+profile.lv:''].filter(Boolean).join(' · ');
   if(detail)details.append(node('small',detail,'result-career'));
  }
  const figure=node('div',null,'result-character');
  const image=profile&&portrait(profile);
  if(image){
   const face=node('img',null,'result-portrait');
   face.src=image;face.alt='';face.width=32;face.height=32;
   face.addEventListener('error',()=>face.remove(),{once:true});
   figure.append(face);
  }
  figure.append(details);
  player.append(figure);
  tr.append(player,node('td',String(result.points),'result-points'),...['kills','beastKills','bossKills','deaths'].map(field=>node('td',String(result[field]??0))));
  tbody.append(tr);
 }
 table.append(thead,tbody);
 card.append(table);
 return card;
}
function scoreSections(teams,roster,final){
 const players=new Map(roster.map(profile=>[profile.id,profile]));
 return teams.map((team,i)=>scoreTable(TEAMS[i],i,team,players,final));
}
function renderLiveScores(){
 const teams=teamResults(state.players.map(p=>({...p,earned:p.points??0})));
 const key=JSON.stringify(teams);
 if(key===liveScoreKey)return;
 liveScoreKey=key;
 $('live-score-results').replaceChildren(...scoreSections(teams,state.players,false));
}
function openTeamScores(){
 if(state?.phase!=='match'||state.mode==='survival'||teamScoresDialog.open)return;
 release();
 liveScoreKey='';
 renderLiveScores();
 teamScoresDialog.showModal();
}
function renderMatchResults(){
 const panel=$('match-results');
 panel.hidden=state.phase!=='finished';
 if(panel.hidden)return;
 const roster=state.results?state.players.map(({id,cls,baseCls,className,gender,lv,rating})=>({id,cls,baseCls,className,gender,lv,rating})):[];
 const key=JSON.stringify([state.finishedAt,state.results,roster,state.rankDelta,state.rankSaved,state.rankingAvailable,state.rankPending,state.placement,me?.rating]);
 if(key===resultKey)return;
 resultKey=key;
 const sections=scoreSections(state.results||[],roster,true);
 if(state.rankDelta!=null){
  const delta=state.rankDelta>0?'+'+state.rankDelta:String(state.rankDelta);
  const message=state.rankSaved?'แต้มสะสม '+delta+' · รวม '+me.rating
   :state.rankingAvailable?'กำลังบันทึกแต้มสะสม '+delta:'แต้มสะสมยังไม่พร้อมใช้งาน';
  sections.push(node('p',message,'rank-result'));
 }else if(state.reason!=='error'){
  sections.push(node('p',state.rankPending?'กำลังตรวจสอบผลจัดอันดับ…':'แมตช์นี้ไม่คิดแต้มสะสม','rank-result'));
 }
 panel.replaceChildren(...sections);
}

function renderLobby(){
 const key=JSON.stringify([state.players,state.canStart,state.host,state.canManageBots,state.premade,state.rankSearching]);if(key===lobbyKey)return;lobbyKey=key;
 $('room-code').textContent=state.code;
 $('public-room-label').hidden=!state.isPublic;
 $('rank-team-label').hidden=!state.premade;
 const p=own();
 if(state.premade){
  const box=node('div',null,'roster'),list=node('ul');
  box.append(node('h2',`ทีมของคุณ · ${state.players.length}/${TEAM_SIZE}`),list);
  list.append(...state.players.map(lobbySeat));
  if(state.canManageBots)box.append(addBotButton(0,state.players.length>=TEAM_SIZE,'เพิ่มบอท'));
  $('rosters').replaceChildren(box);$('rosters').classList.add('survival');
 }else if(state.mode==='survival'){
  const box=node('div',null,'roster'), list=node('ul');
  box.append(node('h2',`เอาตัวรอด · ${state.players.length}/10 คน`),list);
  list.append(...state.players.map(lobbySeat));
  if(state.canManageBots)box.append(addBotButton(null,state.players.length>=10));
  $('rosters').replaceChildren(box);$('rosters').classList.add('survival');
 }else{
 $('rosters').classList.remove('survival');
 $('rosters').replaceChildren(...TEAMS.map((name,i)=>{
  const list=state.players.filter(u=>u.side===i), box=node('div',null,'roster');box.style.setProperty('--team',COLORS[i]);
  box.append(node('h2',`${name} · ${list.length}/${TEAM_SIZE}`));
  const ul=node('ul');
  ul.append(...list.map(lobbySeat));
  box.append(ul);
  if(state.canManageBots)box.append(addBotButton(i,list.length>=TEAM_SIZE));
  if(p.side!==i){
   const btn=node('button',`ย้ายไปทีม${name}`,'secondary');btn.disabled=list.length>=TEAM_SIZE;btn.onclick=()=>send({type:'team',side:i});box.append(btn);
  }
  return box;
 }));
 }
 const status=$('rank-team-status');
 status.hidden=!state.premade;
 if(state.premade){
  const detail=state.rankSearching?'กำลังค้นหาทีมคู่แข่ง…':'รอผู้เล่นทุกคนกดพร้อมและจัดทีมให้ครบ 5 ที่นั่ง';
  status.textContent='แต้มรวมของทีม '+premadeRankTotal(state)+' · '+detail;
 }
 $('ready').textContent=p.ready?'ยกเลิกพร้อม':'ยืนยันพร้อม';
 $('ready').disabled=Boolean(state.rankSearching);
 $('start').hidden=p.id!==state.host;
 $('start').textContent=state.premade?(state.rankSearching?'ยกเลิกการค้นหา':'เริ่มค้นหาแมตช์ทีม'):'เปิดประตูสนาม';
 $('start').disabled=state.premade?!(state.rankSearching||state.canSearchRankTeam):!state.canStart;
}
function lobbySeat(u){
 const li=node('li',`${u.name} · Lv ${u.lv}${u.bot?' · '+(u.className||CLASSES[u.baseCls]||''):u.ready?' ✓':''}${u.connected?'':' · หลุด'}`);
 li.dataset.ready=String(u.ready);
 const badge=shieldIcon(u.rating);
 if(badge)li.prepend(badge);
 if(u.bot&&state.canManageBots){
  const remove=node('button','เอาออก','secondary remove-bot');
  remove.setAttribute('aria-label','เอา '+u.name+' ออกจากห้อง');
  remove.onclick=()=>send({type:'removeBot',id:u.id});
  li.append(remove);
 }
 return li;
}
function addBotButton(side,full,label=side===null?'เพิ่มบอท':`เพิ่มบอททีม${TEAMS[side]}`){
 const button=node('button',label,'secondary add-bot');
 button.disabled=full;
 button.onclick=()=>send({type:'addBot',side});
 return button;
}
const classEmblems={swordsman:'sword',archer:'bow',mage:'arcane',summoner:'summon'};
const statusLabels={burn:'ไฟไหม้',poison:'พิษ',para:'อัมพาต',sleep:'หลับ',freeze:'แช่แข็ง',
 confuse:'สับสน',charm:'หลงเสน่ห์',chill:'หนาวเย็น',static:'ไฟฟ้าสถิต',love:'หลงรัก'};
function ailmentIcon(status){
 const icon=node('img');
 icon.src=assets+'ui/status/'+status+'.webp';
 icon.alt=icon.title=statusLabels[status];
 return icon;
}
function frameArt(unit){
 if(unit.kind==='player')return assets+'ui/element-card-scenes/class-'+(classEmblems[unit.baseCls||unit.cls]||'sword')+'.webp';
 return assets+'ui/element-card-scenes/element-'+(unit.types?.[0]||'normal')+'.webp';
}
function combatPose(unit){
 if(unit.form&&pvpCardArt['form:'+unit.form])return pvpCardArt['form:'+unit.form];
 if(unit.kind==='player'||(unit.kind==='summon'&&unit.cls&&!unit.sp)){
  return pvpCardArt[`${unit.cls}-${sealerGender(unit)}`];
 }
 const form=unit.evo||0,pose=pvpCardArt[`${unit.sp}:${form}`];
 return pose||(beastPortraits[unit.sp]?.[form]?undefined:pvpCardArt[`${unit.sp}:0`]);
}
function unitCard(unit,current,selectable,choose){
 const card=node(selectable?'button':'div',null,'card');
 card.title=`${unit.name} · Lv ${unit.lv} · HP ${unit.hp}/${unit.maxHp} · MP ${unit.mp}/${unit.maxMp}`;
 const aura=unit.baseAura===true?20:unit.baseAura;
 const auraLabel=`ออร่าฐาน โจมตี +${aura}% · ป้องกัน +${aura}%`;
 if(aura)card.title+=' · '+auraLabel;
 card.dataset.unitId=unit.id;
 card.dataset.dead=String(unit.hp<=0);
 card.dataset.current=String(unit.id===current);
 const portraits=beastPortraits[unit.sp];
 card.dataset.frame=unit.kind==='player'?'black':portraits?.length>=3?'blue':portraits?.length===2?'green':'purple';
 card.style.setProperty('--painted-card-bg',`url("${frameArt(unit)}")`);
 if(selectable){card.classList.add('battle-target');card.onclick=choose;}
 const face=node('span',null,'battle-face');
 const pose=combatPose(unit);
 const art=node('img');
 const fallback=unit.sp?battleAsset(portraits?.[unit.evo||0]||portraits?.[0]):portrait(unit);
 const source=battleAsset(pose?.idle)||fallback;
 art.alt='';
 if(source)art.src=source;
 if(pose?.idle){
  art.dataset.pvpIdle=pose.motion||'breathe';
  art.dataset.pose='idle';
  for(const phase of ['idle','melee','windup','hit','threat','power','meleeEffect'])
   if(pose[phase])art.dataset[phase]=battleAsset(pose[phase]);
  if(pose.origin)art.dataset.origin=pose.origin.join(',');
  if(pose.windupDuration)art.dataset.windupDuration=pose.windupDuration;
 }
 art.onerror=()=>{
  const phase=art.dataset.pose;
  if(phase&&phase!=='idle'){
   delete art.dataset[phase];art.dataset.pose='idle';art.src=art.dataset.idle;
  }else{
   delete art.dataset.pvpIdle;art.onerror=null;
   if(fallback&&art.getAttribute('src')!==fallback)art.src=fallback;
   else art.removeAttribute('src');
  }
 };
 face.append(art);
 const name=node('b',unit.name);
 const badge=unit.kind==='player'&&shieldIcon(state.players.find(p=>p.id===battle?.roster[unit.owner])?.rating);
 if(badge)name.prepend(badge);
 const meters=[['HP',unit.hp,unit.maxHp],['MP',unit.mp,unit.maxMp]].map(([label,value,max])=>{
  const meter=node('meter',null,label.toLowerCase());
  meter.min=0;meter.max=Math.max(1,max);meter.value=value;
  meter.setAttribute('aria-label',label);
  return meter;
 });
 const stats=node('div',null,'battle-meter');
 if(Number.isFinite(unit.personalPoints)){
  const score=node('span',String(unit.personalPoints),'battle-personal-score');
  score.title='คะแนนส่วนตัว';
  stats.append(score);
 }
 const level=node('small',`Lv ${unit.lv}`,'battle-level');
 if(aura){
  const badge=node('span','◆','battle-base-aura');
  badge.title=auraLabel;badge.setAttribute('aria-label',auraLabel);
  level.append(' ',badge);
 }
 stats.append(name,level,...meters);
 const statuses=(unit.statuses||[]).filter(status=>Object.hasOwn(statusLabels,status));
 const badges=unit.badges||[];
 if(statuses.length||badges.length){
  const strip=node('span',null,'battle-statuses');
  strip.append(...statuses.map(ailmentIcon));
  for(const {icon,label,down} of badges){
   const painted=Number.isInteger(icon);
   const badge=node('span',painted?null:icon,painted?'battle-badge painted':down?'battle-badge down':'battle-badge');
   badge.setAttribute('role','img');badge.setAttribute('aria-label',label);badge.title=label;
   if(painted)badge.style.backgroundPosition=`${icon%6*20}% ${Math.floor(icon/6)*100/3}%`;
   strip.append(badge);
  }
  stats.append(strip);
 }
 card.append(face,stats);
 return card;
}
function skillButton(skill,enabled,onClick){
 const button=node('button',null,'battle-skill');
 button.disabled=!enabled;button.onclick=onClick;
 const icon=node('img');
 icon.src=assets+(skill.id==='defend'?'ui/unit-frames/shield.svg':'skills/painted-v2/'+skill.id+'.webp');icon.alt='';
 icon.onerror=()=>{icon.onerror=null;icon.src=assets+'ui/unit-frames/sword.svg';};
 const caption=node('span',skill.name);
 const detail=skill.id==='rest'?'ฟื้น MP 30%':skill.id==='defend'?'ป้องกัน +50%':skill.mp?`${skill.mp} MP`:'ไม่ใช้ MP';
 button.append(icon,caption,node('small',detail));
 return button;
}
function renderBattle(){
 const panel=$('battle'),inCombat=me?.phase==='battle'&&state?.phase==='match',watch=watchedPlayer();
 if(!battle||(!viewingBattle()&&panel.hidden))return;
 const spectating=state?.phase==='match'&&watch?.phase==='battle';
 if(spectating && !battle.teams.some(team=>team.includes(watch.id))){panel.hidden=true;field.close();return;}
 if(spectating||(battle.hex||onlineField)&&inCombat&&!watch){
  if(field.show(battle,watch||me,state.mode,()=>performance.now()+offset,!!spectating)){panel.hidden=true;return;}
  if(spectating){
   if(!panel.querySelector('.retry-spectator-field')){
    const retry=node('button','ลองเปิดสนามที่กำลังชมอีกครั้ง','retry-spectator-field');
    retry.onclick=()=>{field.reset();renderBattle()};
    panel.replaceChildren(retry);
   }
   panel.hidden=false;return;
  }
 }
 field?.close();
 const b=battle,effectKey=`${b.id}:${b.last?.n??0}`,playEffect=panel.dataset.last!==effectKey&&!!b.last;
 const can=false; // Commands are chosen by the arena server.

 const position=watch||me,inFog=!insideFogSafe(state.zone,position.x,position.y);
 const key=`${b.id}:${b.turn}:${b.last?.n}:${b.finished}:${b.auto}:${can}:${selected?.id}:${pendingTurn}:${inFog}`;
 if(battleKey===key)return;
 const first=panel.dataset.battleId!==b.id;
 const previousStage=panel.querySelector('.battle-stage')?.scrollTop||0;
 const previousCommands=panel.querySelector('.commands')?.scrollTop||0;
 const previousFooter=panel.dataset.battleTurn===String(b.turn)?panel.querySelector('.battle-footer')?.scrollTop||0:0;
 panel.dataset.battleTurn=b.turn;
 battleKey=key;panel.dataset.last=effectKey;panel.dataset.battleId=b.id;panel.hidden=false;
 presentation.setActive(true);
 const isPvp=b.teams[1].length>0;
 const duel=isPvp&&b.teams.every(team=>team.length===1);
 const host=node('div',null,duel?'battle-inner battle-duel':'battle-inner'), title=node('div',null,'battle-title');
 title.append(node('b',isPvp?`PvP · ${b.teams[0].length} ต่อ ${b.teams[1].length}`:b.boss?'ศึกบอสโคลอสเซียม':'ปะทะอสูรเงา'),
  node('span',inFog?'☠ หมอกพิษ · เสีย HP 2%/วิ':`รอบ ${b.round}`,inFog?'battle-fog':null));
 const stage=node('div',null,'battle-stage');
 host.append(title,stage);
 const known=[...b.allies,...b.enemies], current=known.find(u=>u.id===b.cur);
 const solo=state.mode==='survival',order=b.teams[1].includes(position.id)?[0,1]:[1,0];
 function act(skill,target){
  if(send({type:'combat',turn:b.turn,skill,target})){
   pendingTurn=b.turn;selected=null;renderBattle();
   setTimeout(()=>{if(battle?.id===b.id&&pendingTurn===b.turn){pendingTurn=null;renderBattle();}},1000);
  }
 }
 for(const side of order){
  const units=side?b.enemies:b.allies, slots=b.teams[side];
  const own=side===order[1];
  const section=node('div',null,`battle-side${slots.length<=1?' solo':''}`);
  if(slots.length)section.style.setProperty('--team',solo?(own?'#e9ca85':COLORS[1]):COLORS[isPvp?side:me.side]);
  const sideName=slots.length?(solo?(own?(watch?'ผู้เล่นที่กำลังชม':'ฝ่ายเรา'):'คู่ต่อสู้'):`${own?'ทีมเรา':'ฝ่ายตรงข้าม'} · ${TEAMS[isPvp?side:me.side]}`):b.boss?'ออร่าบอสโคลอสเซียม':'อสูรเงา';
  const header=node('div',null,'battle-side-title');
  header.append(node('b',sideName),node('small',`${units.filter(unit=>presentation.hp(unit)>0).length}/${units.length}`));
  section.append(header);
  for(const owner of slots.length?slots:[null]){
   const group=units.filter(u=>owner===null||b.roster[u.owner]===owner);
   const row=node('div',null,'battle-row');row.style.setProperty('--cols',Math.max(slots.length>1?4:1,group.length));
   if(slots.length>1)section.append(node('small',group.find(unit=>unit.kind==='player')?.name,'battle-owner'));
   for(const u of group){
    row.append(unitCard({...u,hp:presentation.hp(u)},b.cur,can&&selected?.targets.includes(u.id),()=>act(selected.id,u.id)));
   }
   for(let i=group.length;slots.length>1&&i<4;i++){
    const empty=node('span',null,'battle-slot-empty');empty.setAttribute('aria-hidden','true');row.append(empty);
   }
   section.append(row);
  }
  stage.append(section);
 }
 const footer=node('div',null,'battle-footer'), controls=node('div',null,'battle-controls');
 const status=node('b',b.finished?'จบการต่อสู้':pendingTurn===b.turn?'ส่งคำสั่งแล้ว':b.commands.length?`ตาของ ${current?.name??''}`:`รอ ${current?.name??'เทิร์นถัดไป'}`);
 const heading=node('div',null,'battle-turn');
 heading.append(status);
 if(!b.finished){const timer=node('time');timer.id='turn-timer';heading.append(timer);}
 const logButton=node('button',showBattleLog?'ย่อรายงาน':'รายงาน','secondary');
 logButton.setAttribute('aria-expanded',String(showBattleLog));
 logButton.onclick=()=>{showBattleLog=!showBattleLog;battleKey='';renderBattle();};
 const soundButton=node('button',presentation.enabled?'ปิดเสียง':'เปิดเสียง','secondary');
 soundButton.setAttribute('aria-label','เสียงฉากต่อสู้');
 soundButton.setAttribute('aria-pressed',String(presentation.enabled));
 soundButton.onclick=()=>{
  toggleSound();
  soundButton.textContent=presentation.enabled?'ปิดเสียง':'เปิดเสียง';
  soundButton.setAttribute('aria-pressed',String(presentation.enabled));
 };
 const actions=node('div',null,'battle-control-buttons');
 actions.append(logButton,soundButton);
 if(!solo){
  const scores=node('button','ตารางคะแนน','secondary');
  scores.setAttribute('aria-haspopup','dialog');
  scores.onclick=openTeamScores;
  actions.append(scores);
 }
 controls.append(heading,actions);
 footer.append(controls);
 if(solo&&state.nextEliminationAt){
  const cut=node('p',null,'battle-survival-score');cut.id='battle-elimination-clock';footer.append(cut);
 }
 const recent=b.log.at(-1);
 if(recent||b.last){
  const log=node('div',null,'battle-log');
  if(showBattleLog)log.append(...b.log.map(line=>node('p',line)));
  else log.append(node('p',b.finished?recent:b.last?`${known.find(u=>u.id===b.last.actor)?.name??''} · ${b.last.skill}`:recent));
  footer.append(log);
 }
 if(state.ranked&&!watch&&!b.finished){
  const leave=node('button','ออกจากแมตช์จัดอันดับ','secondary battle-rank-leave');
  leave.onclick=abandonRanked;
  footer.append(leave);
 }
 host.append(footer);
 panel.replaceChildren(host);
 presentation.syncPoses();
 if(!first)stage.scrollTop=previousStage;
 if(!first&&!selected){cmds.scrollTop=previousCommands;footer.scrollTop=previousFooter;}
 if(playEffect)presentation.action(b.last,[...b.allies,...b.enemies].find(unit=>unit.id===b.last.actor),b.effects||[],b.fx||[],b.finished,()=>{
  battleKey='';renderBattle();
 },continueBattle);
 else if(battleUpdates.length&&!presentation.busy)continueBattle();
}

function renderRankProfile(){
 const rating=selectedRating??0,shield=shieldFor(rating);
 for(const [image,text] of [['mode-rank-shield','mode-rank-text'],['queue-rank-shield','queue-rank-text']]){
  $(image).replaceChildren(shieldIcon(rating));
  $(text).textContent=shield.name+' · '+rating+' แต้ม';
 }
}
function renderRankLadder(){
 const list=$('rank-ladder-list');
 list.replaceChildren(...SHIELDS.map((shield,i)=>{
  const item=node('li');
  const upper=SHIELDS[i+1]?.minimum-1;
  const range=i===0?'10 แต้มลงไป':i===SHIELDS.length-1?'101 แต้มขึ้นไป':shield.minimum+'–'+upper+' แต้ม';
  item.append(shieldIcon(i===0?0:shield.minimum),node('b',shield.name),node('small',range));
  return item;
 }));
}
function showSelectedProfile(){
 const label=selectedCharacter.name+' · Lv '+selectedCharacter.lv;
 $('selected-profile').textContent=label;
}
async function loadSelectedRating(){
 try{
  const {accountRealtimeConfig:{url,key}}=await import('../../client/account-client.mjs?v=admin-session-20261107');
  const response=await fetch(new URL('/rest/v1/rpc/sb_colosseum_rating',url),{
   method:'POST',headers:{apikey:key,'Content-Type':'application/json'},
   body:JSON.stringify({p_code:accountContext.code}),signal:AbortSignal.timeout(8000),
  });
  if(!response.ok)return;
  const rating=await response.json();
  if(!Number.isInteger(rating)||selectedRating!==null)return;
  selectedRating=rating;
  renderRankProfile();
  if(ws?.local)send({type:'displayRating',rating});
 }catch{}
}
renderRankProfile();
renderRankLadder();
for(const [id,name] of Object.entries(CLASSES))$('cls').add(new Option(name,id));
const fromLink=params.get('room'),country=params.get('country')||selectedCharacter?.country;
if(['blue','green','red'].includes(country)){
 $('country-return').href='../hemant-walk-demo/?country='+country+'&arrival=colosseum';
}
if(selectedCharacter){
 $('demo-profile').hidden=$('demo-profile').disabled=true;
 showSelectedProfile();
 $('selected-profile').hidden=false;
}
if(gameWeb&&accountContext?.environment==='live'&&selectedCharacter){
 void loadSelectedRating();
}
if(!onlineEnabled){
 $('code').disabled=true;
 $('notice').textContent='โหมดออนไลน์กำลังรอเปิดเซิร์ฟเวอร์ · ทดลองกับบอทได้';
}
updateEntryControls();
if(/^[A-F0-9]{8}$/i.test(fromLink??''))$('code').value=fromLink.toUpperCase();
$('entry-form').onsubmit=event=>{
 event.preventDefault();
 if(opening||queued||state)return;
 const action=event.submitter?.value??'create',mode=selectedMode(),code=$('code').value.trim().toUpperCase();
 let type=action;
 if(mode==='survival'){
  if(action==='create')type='survival';
  if(action==='practice')type='survivalPractice';
 }
 if(!practiceType(type)&&!onlineEnabled)return;
 if(gameWeb&&!selectedCharacter){location.assign('../../accounts.html');return;}
 if(type==='join'&&!/^[A-F0-9]{8}$/.test(code)){$('notice').textContent='กรอกรหัสห้อง 8 ตัวก่อน';return;}
 if(ws){const old=ws;ws=null;old.close();}
 scene.prepareGround(mode==='survival');
 connect({type,code,mode,name:$('name').value,cls:$('cls').value,lv:$('level').value});
};
$('ready').onclick=()=>{if(!leaving)send({type:'ready',ready:!own()?.ready});};
$('start').onclick=()=>{
 if(!leaving)send({type:state?.premade?(state.rankSearching?'rankTeamCancel':'rankTeamStart'):'start'});
};
$('leave').onclick=()=>backGuard?.ask();
function leavePractice(){
 if(!send({type:'leavePractice'}))reset();
}
$('back').onclick=()=>state?.practice?leavePractice():reset();
$('spectator-leave').onclick=$('back').onclick;
function cycleSpectator(step){
 const survivors=spectatablePlayers();
 if(survivors.length<2)return;
 const current=survivors.findIndex(p=>p.id===state.spectating);
 send({type:'spectate',target:survivors[(current+step+survivors.length)%survivors.length].id});
}
$('spectator-prev').onclick=()=>cycleSpectator(-1);
$('spectator-next').onclick=()=>cycleSpectator(1);
const world=$('world');
const castButton=$('field-skill'),aimNotice=$('field-aim');
const skillTitles={thunder:'ดาบอัสนีย์กัมปนาท',aegis:'โล่ศักดิ์สิทธิ์',flight:'แปลงร่างเหยี่ยว',veil:'ล่องหน',meteor:'อุกกาบาตถล่ม',blink:'เทเลพอร์ต',ammo:'กระสุนระเบิด',mine:'วางระเบิด'};
const skillIcons={thunder:'⚡',aegis:'♜',meteor:'☄',flight:'❧',veil:'◐',blink:'✧',ammo:'✹',mine:'✷'};
const fieldAtlas=new Image();
fieldAtlas.onload=()=>{
 castButton.style.setProperty('--field-art','url("'+fieldAtlas.src+'")');
};
fieldAtlas.src=new URL('./art/field-fx/field-skills.webp',import.meta.url).href;
function fieldButton(time){
 const kind=me&&skillOf(me);
 const visible=!!kind&&state.phase==='match'&&me.phase==='walk'&&!me.recallEndsAt&&!state.baseRepair&&!field.coversArena&&!walkModalOpen();
 const cd=Math.max(0,Math.ceil((state.skillReady-time)/1000)||0);
 if(!visible||cd||kind!=='meteor'){if(scene.aim)meteorAim.cancel()}
 aimNotice.hidden=!scene.aim;
 castButton.hidden=!visible;
 if(!visible)return;
 const active=Math.max(0,Math.ceil((me.activeUntil-time)/1000)||0);
 castButton.disabled=cd>0&&!me.flying;
 castButton.classList.toggle('live',!!active||!!scene.aim);
 const caption=scene.aim?'ยกเลิก':me.flying?'คืนร่าง':skillTitles[kind];
 const icon=me.flying?'human':kind;
 if(castButton.dataset.icon!==icon)castButton.dataset.icon=icon;
 const line=active?active+' วิ':cd?cd+' วิ':scene.aim?'×':fieldAtlas.naturalWidth?'':skillIcons[kind];
 if(castButton.firstElementChild.textContent!==line)castButton.firstElementChild.textContent=line;
 const label=scene.aim||me.flying?caption:({thunder:'ดาบอัสนีย์',flight:'เหยี่ยว',meteor:'อุกกาบาต',ammo:'ยิงระเบิด',aegis:'โล่ศักดิ์สิทธิ์'})[kind]||caption;
 if(castButton.lastElementChild.textContent!==label){
  castButton.lastElementChild.textContent=label;
  castButton.title=caption;castButton.setAttribute('aria-label',caption);
 }
}
const meteorAim=bindMeteorAim({
 button:castButton,world,
 enabled:()=>me&&local&&scene.camera&&state?.phase==='match'&&me.phase==='walk'&&skillOf(me)==='meteor'&&
  !castButton.disabled&&!castButton.hidden&&!me.recallEndsAt&&!state.baseRepair&&!field.coversArena&&!walkModalOpen(),
 project(clientX,clientY){
  const cam=scene.camera,r=world.getBoundingClientRect(),a=scene.arena;
  const x=cam.x+((clientX-r.left)/r.width-.5)*world.clientWidth/cam.zoom;
  const y=(cam.y+((clientY-r.top)/r.height-.5)*world.clientHeight/cam.zoom)/FLAT;
  const valid=clientX>=r.left&&clientX<=r.right&&clientY>=r.top&&clientY<=r.bottom&&
   x>=0&&y>=0&&x<=a.width&&y<=a.height&&withinSight(local,{x,y})&&withinSight(me,{x,y});
  return {x,y,valid};
 },
 cast:dest=>send({type:'fieldSkill',...dest}),
 show(point){
  scene.aim=point;
  aimNotice.hidden=!point;
  if(!point)return;
  const message=point.waiting?'ลากไปยังเป้าหมาย · ระยะ 300':point.valid?'ปล่อยเพื่อร่าย · ลากกลับปุ่มเพื่อยกเลิก':'นอกระยะ · ปล่อยเพื่อยกเลิก';
  if(aimNotice.textContent!==message)aimNotice.textContent=message;
  aimNotice.toggleAttribute('data-invalid',point.valid===false);
 }
});
scene.refreshAim=meteorAim.refresh;
castButton.onclick=e=>{
 if(!me||castButton.disabled||castButton.hidden)return;
 if(skillOf(me)==='meteor'){
  if(e.detail===0)meteorAim.toggle(); // keyboard / accessibility activation
 }else send({type:'fieldSkill'});
};

world.addEventListener('pointerdown',e=>{
 if(!state?.spectating)return;
 world.setPointerCapture(e.pointerId);
 spectatorDrag={id:e.pointerId,x:e.clientX,y:e.clientY};
});
world.addEventListener('pointermove',e=>{
 if(spectatorDrag?.id!==e.pointerId)return;
 const pan=(value,delta)=>Math.max(-480,Math.min(480,value+delta));
 spectatorPan.x=pan(spectatorPan.x,spectatorDrag.x-e.clientX);
 spectatorPan.y=pan(spectatorPan.y,spectatorDrag.y-e.clientY);
 spectatorDrag.x=e.clientX;spectatorDrag.y=e.clientY;
});
world.addEventListener('lostpointercapture',()=>{spectatorDrag=null;});
$('leave-practice').onclick=leavePractice;
$('copy').onclick=async()=>{
 const code=$('room-code').textContent.trim();
 if(!/^[A-F0-9]{8}$/.test(code))return;
 let copied=false;
 try{await navigator.clipboard.writeText(code);copied=true;}catch{
  const range=document.createRange();
  range.selectNodeContents($('room-code'));
  const selection=window.getSelection();
  if(selection){
   selection.removeAllRanges();selection.addRange(range);
   try{copied=document.execCommand('copy');}catch{}
   if(copied)selection.removeAllRanges();
  }
 }
 $('notice').textContent=copied?'คัดลอกรหัสห้อง '+code+' แล้ว':'เลือกรหัส '+code+' ไว้แล้ว · กดคัดลอก หรือกด Ctrl+C';
};
function renderWarpTargets(){
 if(!me||me.phase!=='walk'||me.recallEndsAt||!WARP_ACCESS(me,state.bases)){mapDialog.close();return;}
 const ownSmall=state.bases.filter(b=>b.side===me.side&&b.tier==='small');
 const available=state.bases.filter(b=>WARP_TARGET(me,b));
 const key=available.map(b=>b.id).join('/');
 $('warp-map-help').textContent=available.length?'แตะป้อมเล็กหรือธงของทีมเพื่อเริ่มวาร์ป 5 วินาที':'ยังไม่มีจุดวาร์ปที่ใช้ได้';
 if(key===warpMapKey)return;
 warpMapKey=key;
 const markers=$('warp-map-targets');
 markers.dataset.side=me.side;
 markers.replaceChildren(...available.map(base=>{
  const number=ownSmall.indexOf(base)+1;
  const button=node('button',base.flagSide!=null?'⚑':String(number),'secondary');
  if(base.flagSide!=null)button.dataset.flag='';
  button.type='button';
  button.title=base.flagSide!=null?`วาร์ปไปธงที่${base.label}เดิมของฝ่ายตรงข้าม`:`วาร์ปไป${base.label}`;
  button.setAttribute('aria-label',button.title);
  button.style.left=`${base.x/WIDTH*100}%`;
  button.style.top=`${base.y/HEIGHT*100}%`;
  button.onclick=()=>{if(send({type:'warpSmallBase',id:base.id}))mapDialog.close();};
  return button;
 }));
}
function openArenaMap(selectWarp=false){
 release();
 warpMap=selectWarp;
 warpMapKey=null;
 $('map-title').textContent=warpMap?'เลือกป้อมเล็กหรือธงที่จะวาร์ปไป':'แผนที่สนาม';
 for(const id of ['warp-map-targets','warp-map-help'])$(id).hidden=!warpMap;
 for(const id of ['map-legend','map-chests'])$(id).hidden=warpMap;
 radio.showMap();
 mapDialog.showModal();
 if(warpMap)renderWarpTargets();
}
$('map').onclick=()=>openArenaMap();
$('open-team-scores').onclick=$('dead-team-scores').onclick=openTeamScores;
const objectivesPanel=$('objectives-panel'),objectivesToggle=$('objectives-toggle');
function updateObjectivesToggle(){
 const expanded=!objectivesPanel.hidden,language=window.SoulbeastLocale?.get();
 const labels=language==='en'?['Show information panel','Hide information panel']:
  language==='zh-CN'?['显示信息栏','隐藏信息栏']:['แสดงแถบข้อมูล','ซ่อนแถบข้อมูล'];
 const label=labels[Number(expanded)];
 objectivesToggle.textContent=expanded?'‹':'›';
 objectivesToggle.setAttribute('aria-expanded',String(expanded));
 objectivesToggle.setAttribute('aria-label',label);
 objectivesToggle.title=label;
}
objectivesToggle.onclick=()=>{objectivesPanel.hidden=!objectivesPanel.hidden;updateObjectivesToggle();};
addEventListener('soulbeast-language-change',updateObjectivesToggle);
updateObjectivesToggle();
function objective(){
 if(me?.flying||me?.hiddenWalk)return null;
 if(!me||state.phase!=='match'||me.phase!=='walk')return null;
 if(state.baseRepair)return {type:'stopRepair',label:'หยุดซ่อมฐาน'};
 if(state.mode!=='survival'&&WARP_ACCESS(me,state.bases)){
  const enabled=state.bases.some(b=>WARP_TARGET(me,b));
  return {type:'selectWarp',disabled:!enabled,label:enabled?'เลือกจุดวาร์ป':'ยังไม่มีจุดวาร์ปที่ใช้ได้'};
 }
 const repair=state.bases.find(b=>REPAIR_TARGET(me,b));
 if(repair)return {type:'repairBase',id:repair.id,label:`ซ่อม${repair.label}`};
 if(now>=me.safeUntil){
  const chest=state.chests.find(c=>scene.arena.chestInReach(local||me,c));
  if(chest)return {type:'chest',id:chest.id,disabled:pendingChest===chest.id,
   label:pendingChest===chest.id?'กำลังเปิดหีบ…':state.mode==='survival'?'เปิดหีบ · +5 คะแนน':'เปิดหีบสมบัติ'};
 }
 const nearby=state.bases.filter(b=>b.side!==me.side&&b.hp>0&&distance(me,b)<=siegeProfile(me).range)
  .sort((a,b)=>distance(me,a)-distance(me,b)||a.id.localeCompare(b.id));
 const attacking=nearby.find(b=>b.id===state.siegeBaseId&&RAID_TARGET(me,b)&&canRaidBase(me.side,b,state.bases));
 const base=attacking||nearby.find(b=>RAID_TARGET(me,b)&&canRaidBase(me.side,b,state.bases))||nearby[0];
 if(base){
  let label;
  if(attacking)label=`กำลังโจมตี${base.label} · ${base.hp}/${base.maxHp} HP`;
  else if(!canRaidBase(me.side,base,state.bases))label=base.main?'ทำลายฐานกลางที่เชื่อมอยู่ก่อน':'ทำลายฐานเล็กที่เชื่อมอยู่ก่อน';
  else if(!RAID_TARGET(me,base))label='มีสิ่งกีดขวาง · ขยับให้เห็นป้อม';
  else if(now<me.safeUntil)label='รอหมดเวลาคุ้มกันก่อนตีป้อม';
  else label=`เตรียมโจมตี${base.label}`;
  return {disabled:true,label};
 }
 const friendly=state.bases.find(b=>HEAL_TARGET(me,b));
 return friendly?{disabled:true,label:`เขตฟื้นพลัง${friendly.label} · ${friendly.points*3}% ต่อวินาที`}:null;
}

$('raid').onclick=()=>{
 const target=objective();
 if(target?.type==='selectWarp'&&!target.disabled){openArenaMap(true);return;}
 if(target&&!target.disabled&&send({type:target.type,id:target.id})&&target.type==='chest')pendingChest=target.id;
};
function renderTeamHp(){
 const team=state.players.filter(p=>p.side===me.side&&Number.isFinite(p.maxHp));
 const {mp,maxMp}=state.vitals??{};
 const key=JSON.stringify([team.map(p=>[p.id,p.hp,p.maxHp]),mp,maxMp]);
 if(key===teamHpKey)return;
 teamHpKey=key;
 $('team-hp').replaceChildren(...team.map(p=>{
  const label=p.id===me.id?p.name+' (คุณ)':p.name;
  const li=node('li'), name=node('span',label), value=node('span',`${Math.ceil(p.hp)}/${p.maxHp}`), bar=node('meter');
  name.title=label;bar.max=p.maxHp;bar.value=p.hp;bar.setAttribute('aria-label',`HP ${label}`);
  li.append(name,value,bar);return li;
 }));
 $('own-mp').textContent=Number.isFinite(maxMp)?`MP คุณ ${Math.ceil(mp)}/${maxMp}`:'';
}
function characterVitals(unit,subtitle){
 const card=node('article',null,'character-vitals');
 const art=node('img',null,'character-portrait');
 const source=unit.sp?companionPortrait(unit):null;
 const fallback=unit.sp?battleAsset(combatPose(unit)?.idle):portrait(unit);
 art.alt='';
 if(source||fallback)art.src=source||fallback;
 art.onerror=()=>{
  art.onerror=()=>art.removeAttribute('src');
  if(source&&fallback&&source!==fallback)art.src=fallback;
  else art.removeAttribute('src');
 };
 const info=node('div',null,'character-vitals-info');
 const heading=node('div',null,'character-unit-heading');
 const name=node('h3',unit.name);name.title=unit.name;
 heading.append(name,node('small',subtitle));
 if(unit.sp&&unit.hp===0)heading.append(node('small','หมดสติ','character-ailment'));
 info.append(heading);
 for(const [label,value,max] of [['HP',unit.hp,unit.maxHp],['MP',unit.mp,unit.maxMp]]){
  const line=node('div',null,'character-vital '+label.toLowerCase());
  const range=node('meter');
  range.max=Math.max(1,max);range.value=value;range.setAttribute('aria-label',label+' '+unit.name);
  line.append(node('span',label),node('span',`${value}/${max}`),range);
  info.append(line);
 }
 card.append(art,info);
 return card;
}
function renderWalkCharacter(player){
 const {mp,maxMp,ailments=[],companions=[]}=state.vitals??{};
 const roundVitals=unit=>({...unit,hp:Math.ceil(unit.hp??0),mp:Math.ceil(unit.mp??0)});
 const hero=roundVitals({name:player.name,cls:player.cls,gender:player.gender,hp:player.hp,maxHp:player.maxHp,mp,maxMp});
 const pets=companions.map(roundVitals);
 const key=JSON.stringify([hero,player.lv,player.className,player.points,ailments,pets]);
 if(characterKey===key)return;
 characterKey=key;
 const profile=characterVitals(hero,`Lv ${player.lv} · ${player.className}`);
 const status=node('div',null,'character-conditions');
 const score=node('div',null,'character-score');
 score.append(node('b',`คะแนนส่วนตัว ${player.points??0}`),
  node('span',`โจมตีและป้องกัน +${personalCombatBonus(player.points)}%`,'character-score-bonus'));
 status.append(score,node('strong','สถานะผิดปกติ'));
 const active=node('div',null,'character-ailments');
 active.append(...ailments.filter(ailment=>Object.hasOwn(statusLabels,ailment)).map(ailmentIcon));
 if(!active.childElementCount){
  const empty=node('span','—');
  empty.setAttribute('role','img');
  empty.setAttribute('aria-label','ไม่มีสถานะผิดปกติ');
  active.append(empty);
 }
 status.append(active);
 const roster=node('div',null,'character-companions');
 roster.append(...pets.map(pet=>characterVitals(pet,`Lv ${pet.lv}`)));
 if(!pets.length)roster.append(node('p','ไม่มีอสูรคู่หูในทีม'));
 $('walk-character-profile').replaceChildren(profile,status,node('h3','อสูรคู่หู'),roster);
}
function renderSurvivalRank(solo){
 const enabled=solo&&Number.isFinite(me.points);
 $('survival-standings').hidden=!enabled;
 $('elimination-clock').hidden=!enabled||!state.nextEliminationAt;
 if(!enabled)return;
 const ranks=state.players.filter(p=>p.phase!=='dead').sort((a,b)=>b.points-a.points||a.scoreAt-b.scoreAt);
 const key=JSON.stringify([me.points,ranks.map(p=>[p.id,p.points])]);
 if(key===survivalRankKey)return;
 survivalRankKey=key;
 $('survival-points').textContent=`คะแนนคุณ ${me.points} · ดูอันดับ`;
 $('survival-ranks').replaceChildren(...ranks.map((p,i)=>{
  const item=node('li'),name=node('span',`${i+1}. ${p.name}`);
  name.title=p.name;
  if(p.id===me.id)item.setAttribute('aria-current','true');
  item.append(name,node('b',p.points));return item;
 }));
}
$('open-walk-character').onclick=()=>{
 if(state?.phase!=='match'||me?.phase!=='walk'||walkModalOpen())return;
 release();
 renderWalkCharacter(me);
 characterDialog.showModal();
};
const keyboard=['arrowleft','arrowright','arrowup','arrowdown','w','a','s','d'];
addEventListener('keydown',e=>{
 const k=e.key.toLowerCase();
 if(me?.phase==='walk'&&!walkModalOpen()&&keyboard.includes(k)){if(!keys.has(k)){keys.add(k);sendMove(...direction());}e.preventDefault();}
});
addEventListener('keyup',e=>{if(keys.delete(e.key.toLowerCase())&&me?.phase==='walk')sendMove(...direction());});
addEventListener('blur',release);
document.addEventListener('visibilitychange',()=>{if(document.hidden)release();});
function release(){
 keys.clear();stick.reset();
 if(me?.phase==='walk')sendMove(0,0);
}
const sendDirection=()=>sendMove(...direction());
$('base-recall-button').onclick=()=>{
 if(me?.phase!=='walk'||state?.phase!=='match'||state.mode==='survival')return;
 release();
 send({type:me.recallEndsAt?'cancelRecall':'recallBase'});
};
const stick=bindWalkJoystick($('stick'),$('thumb'),{
 canStart:()=>me?.phase==='walk'&&state?.phase==='match'&&!me.recallEndsAt&&!state.baseRepair&&!walkModalOpen(),
 onStart:sendDirection,onStop:sendDirection
});
const stickEditor=bindJoystickPosition($('stick'),{
 button:$('stick-settings-button'),panel:$('stick-settings'),
 save:$('stick-save'),reset:$('stick-default'),cancel:$('stick-cancel'),
 canEdit:()=>state?.phase==='match'&&me?.phase==='walk'&&!me.recallEndsAt&&!walkModalOpen(),
 onEdit:editing=>{
  if(editing)release();
  for(const id of ['scoreboard','objectives','map','walk-tools','base-recall','raid','team-chat-open'])$(id).inert=editing;
 }
});
function direction(){
 if(!me||me.phase!=='walk'||state?.phase!=='match'||me.recallEndsAt||state.baseRepair||walkModalOpen()||ws?.readyState!==WebSocket.OPEN)return [0,0];
 const k=(...names)=>Number(names.some(name=>keys.has(name)));
 return [stick.x+k('d','arrowright')-k('a','arrowleft'),stick.y+k('s','arrowdown')-k('w','arrowup')].map(x=>Math.max(-1,Math.min(1,x)));
}
function sendMove(x,y){
 const text=`${x.toFixed(2)}:${y.toFixed(2)}`;
 if((x||y||text!==lastInput)&&send({type:'move',seq:++seq,x,y})){
  lastInput=text;
  pendingMoves.push({seq,x,y,at:performance.now()+offset});
  if(pendingMoves.length>48)pendingMoves.shift();
 }
}
setInterval(()=>{if(state?.phase==='match')sendMove(...direction());},55);
setInterval(()=>{if(state?.phase==='match')send({type:'ping',echo:performance.now()});},5000);
const hudText=new WeakMap();
function setHudText(node,value){
 const text=String(value??'');
 if(hudText.get(node)!==text){
  hudText.set(node,text);
  node.textContent=text;
 }
}
let nextHudPaint=0,lastHudState,lastHudWatch;
function frame(t){
 const dt=Math.min(.05,(t-previous)/1000);previous=t;
 if(state&&local&&state.phase!=='lobby'){
  now=t+offset;
  const solo=state.mode==='survival',zone=state.zone;
  const startX=local.x,startY=local.y;
  const [dx,dy]=direction();
  if(state.phase==='match'&&local.phase==='walk'&&(dx||dy))fieldWalk(scene.arena,zone,local,dx,dy,dt);
  // Corrections move the rendered position without changing the player's gait.
  local.walkDX=local.x-startX;
  local.walkDY=(local.y-startY)*FLAT;
  const stepped=Math.hypot(local.x-startX,local.y-startY)>.02;
  if(stepped)local.walkRunning=Math.hypot(dx,dy)>.72;
  if(correction&&!state.baseRepair){
   const weight=Math.min(1,dt*10),cx=correction.x*weight,cy=correction.y*weight;
   const x=local.x+cx,y=local.y+cy;
   if((local.flying||scene.arena.fits(x,y))&&(!insideFogSafe(zone,local.x,local.y)||insideFogSafe(zone,x,y))){
    local.x=x;local.y=y;correction.x-=cx;correction.y-=cy;
   }else correction=null;
  }
  for(const p of actors.values()){
   const renderAt=now-120;
   while(p.samples.length>2&&p.samples[1].at<=renderAt)p.samples.shift();
   const [from,to=from]=p.samples;
   const a=to===from?0:Math.max(0,Math.min(1,(renderAt-from.at)/(to.at-from.at)));
   p.x=from.x+(to.x-from.x)*a;p.y=from.y+(to.y-from.y)*a;
  }
  local.repairNextAt=state.baseRepair?.nextAt;
  const all=[...actors.values(),...(local.phase==='dead'||!solo&&local.phase==='battle'?[]:[local])];
  const watch=watchedPlayer(),focus=watch?(actors.get(watch.id)||watch):local;
  scene.mines=state.mines;scene.fieldFx=state.fieldFx;fieldButton(now);
  if(!field.showsBattle)scene.render(focus,all,t,state.chests,state.bases,state.traps,now,zone,watch?spectatorPan:null,state.baseEffects,state.warpArrivals,
    !watch&&state.phase==='match'&&local.phase==='walk'&&local.id===state.me&&!me.bot?local:null);
  const walking=state.phase==='match'&&me.phase==='walk';
  presentation.walk(walking,stepped&&!me.flying?(scene.arena.bushAt(local)!==null?'leaves':'stone'):null);
  // Input and camera updates run every frame. Timers and map labels use a separate cadence.
  renderBattle();
  if(field.coversArena)lastHudState=null;
  else if(t>=nextHudPaint || lastHudState!==state || lastHudWatch!==watch?.id){
  nextHudPaint=t+80;lastHudState=state;lastHudWatch=watch?.id;
   setHudText($('blue'),solo?state.survivors:state.score[0]);
   setHudText($('red'),solo?`${Math.round(zone.remaining*100)}%`:state.score[1]);
   setHudText($('clock'),solo?(zone.nextAt?clock(zone.nextAt-(state.finishedAt??now)):'☠'):clock(state.ends-(state.finishedAt??now)));
   let activity;
   for(let i=state.events.length-1;i>=0;i--)if(state.events[i].type!=='boss'){activity=state.events[i];break;}
   const event=activity&&now-activity.at<4800?activity:null;
   const callouts=(state.announcements??[]).filter(e=>e.name&&killCallouts[e.clip]&&now-e.at<3800);
   const callout=callouts.at(-1);
   const calloutText=callout?`${callout.name} · ${callouts.filter(e=>e.name===callout.name&&e.at===callout.at).map(e=>killCallouts[e.clip]).join(' · ')}`:'';
   if($('kill-announcement').textContent!==calloutText)setHudText($('kill-announcement'),calloutText);
   const bossEvent=state.bossEvent;setHudText($('boss-announcement'),bossEvent&&now-bossEvent.at<8500?bossEvent.text:'');
   const heal=state.baseHeal;
   const healing=heal&&now-heal.at<3300&&(!event||heal.at>=event.at);
   setHudText($('event'),healing?[heal.source,heal.hp?`HP +${heal.hp}`:'',heal.mp?`MP +${heal.mp}`:'',
    heal.petsRecovered?`ฟื้นพลังอสูร ${heal.petsRecovered} ตัว`:'',heal.petsRevived?`ชุบอสูร ${heal.petsRevived} ตัว`:'',
    heal.cleansed?'ล้างสถานะผิดปกติ':''].filter(Boolean).join(' · '):event?.text??(walking&&scene.arena.bushAt(local)!==null?'อยู่ในพุ่มไม้ · ความเร็วครึ่งหนึ่ง':''));

   const recall=walking&&me.recallEndsAt;
   $('stick').hidden=!walking||Boolean(recall);$('map').hidden=!walking&&!watch;
   $('base-recall').hidden=!walking||solo||me.flying;
   const recallButton=$('base-recall-button');
   const recallLabel=recall?'ยกเลิกวาร์ป':'วาร์ปกลับฐานใหญ่';
   paintActionControl(recallButton,recallLabel,{image:'recall-base',channeling:Boolean(recall)});
   $('base-recall-progress').hidden=!recall;
   if(recall)$('base-recall-progress').value=Math.max(0,Math.min(1,1-(recall-now)/BASE_RECALL_MS));
   $('arena').toggleAttribute('data-spectating',Boolean(watch));
   $('spectator').hidden=!watch;
   $('spectator-leave').hidden=!solo;
   if(watch){
    const label=`${state.placement?'อันดับ '+state.placement+' · ':''}ชม ${watch.name}`;
    if($('spectator-name').textContent!==label)setHudText($('spectator-name'),label);
    const timer=$('spectator-respawn');
    timer.hidden=solo;
    const timeLabel=solo?'':`เกิดใหม่ใน ${clock(state.respawnAt-now)}`;
    if(timer.textContent!==timeLabel)timer.textContent=timeLabel;
    const canSwitch=spectatablePlayers().length>1;
    $('spectator-prev').disabled=$('spectator-next').disabled=!canSwitch;
   }
   $('walk-tools').hidden=!walking;
   $('stick-settings-button').hidden=!walking||Boolean(recall);

   $('objectives').hidden=!walking;
   const repair=walking&&state.baseRepair;
   const repairBase=repair&&state.bases.find(b=>b.id===repair.id&&distance(local,b)<=BASE_REPAIR_RANGE);
   $('base-repair').hidden=!repairBase;
   if(repairBase){
    const label=`กำลังซ่อม${repairBase.label} · ${repairBase.hp}/${repairBase.maxHp}`;
    const text=$('base-repair-label');if(text.textContent!==label)text.textContent=label;
    const elapsed=BASE_REPAIR_MS-Math.max(0,repair.nextAt-now);
    $('base-repair-progress').value=Math.max(0,Math.min(BASE_REPAIR_MS,elapsed))/BASE_REPAIR_MS;
   }
   $('leave-practice').hidden=!state.practice;
   $('rank-leave').hidden=!state.ranked||!walking;
   const treasure=`หีบเหลือ ${state.chestsLeft}/${state.chestsTotal??CHEST_COUNT}`;
   setHudText($('chest-count'),treasure);setHudText($('map-chests'),treasure);
   setHudText($('boss-clock'),solo?(!insideFogSafe(zone,focus.x,focus.y)?'อยู่ในหมอกพิษ · เสีย HP 2%/วิ':zone.nextAt?`หมอกเข้ามาอีก ${clock(zone.nextAt-now)}`:'หมอกปกคลุมทั้งสนาม'):
    state.nextBossAt?`บอสเกิดอีก ${clock(state.nextBossAt-now)}`:'ไม่มีบอสเกิดเพิ่ม');
   const target=walking&&!recall&&objective();
   $('raid').hidden=!target;
   if(target){const button=$('raid');paintActionControl(button,target.label,{image:target.type==='selectWarp'?'select-warp':null});button.dataset.action=target.type;button.disabled=Boolean(target.disabled);}
   if(!field.showsBattle&&(walking||watch)&&t-lastMap>=80){
    drawMap($('mini'),state,all,focus);
    if(mapDialog.open)drawMap($('full-map'),state,all,focus,2);
    lastMap=t;
   }
   const ended=state.phase==='finished',dead=me.phase==='dead';
   $('dead-team-scores').hidden=ended||solo||!dead;
   const showingCollapse=ended&&state.reason==='base-captured'&&state.baseEffects?.some(
    effect=>effect.kind==='collapse'&&effect.until>now);
   $('rank-leave-respawn').hidden=ended||solo||!dead||!state.ranked;
   $('overlay').hidden=(!$('battle').hidden)||Boolean(watch)||showingCollapse||!ended&&!dead;$('back').hidden=!ended&&!(solo&&dead);
   if(ended||dead){
    if(solo){
     setHudText($('overlay-title'),ended?(state.winner===me.id?'คุณรอดเป็นคนสุดท้าย!':state.winnerName?'จบการประลอง':'เสมอ'):'คุณตกรอบ');
     const result=ended?(state.winnerName?`${state.winnerName} เป็นผู้รอดคนสุดท้าย`:state.reason==='error'?'สนามยุติการเล่น':'ผู้เล่นคนสุดท้ายล้มพร้อมกัน'):
      `เหลือผู้รอด ${state.survivors} คน`;
     setHudText($('overlay-text'),[state.placement?'อันดับ '+state.placement:'',state.eliminationCause,result,Number.isFinite(me.points)?`คะแนนคุณ ${me.points}`:''].filter(Boolean).join(' · '));
    }else{
     setHudText($('overlay-title'),ended?(state.winner===-1?'เสมอ':state.winner===me.side?'ทีมคุณชนะ!':'ทีมคุณแพ้'):'ผู้ผนึกล้มลง');
     setHudText($('overlay-text'),ended?`${state.reason==='base-captured'?`${TEAMS[state.winner]} ทำลายฐานใหญ่ · `:state.reason==='error'?'สนามยุติการเล่น · ':''}${TEAMS[0]} ${state.score[0]} : ${state.score[1]} ${TEAMS[1]}`:`เกิดใหม่ที่ฐานใหญ่ใน ${clock(state.respawnAt-now)}`);
    }
   }


   if(state.nextEliminationAt){
    const cut=`คัดคะแนนต่ำสุดใน ${clock(state.nextEliminationAt-now)}`;
    setHudText($('elimination-clock'),cut);
    const battleCut=$('battle-elimination-clock');
    if(battleCut)battleCut.textContent=`คะแนนคุณ ${me.points} · ${cut}`;
   }
   const turn=$('turn-timer');if(turn&&battle)turn.textContent=clock(battle.deadline-now);
  }
 }
 requestAnimationFrame(frame);
}
function syncWalkSound(){
 const button=$('walk-sound');
 button.textContent=presentation.enabled?'🔊':'🔇';
 button.setAttribute('aria-pressed',String(presentation.enabled));
 button.title=presentation.enabled?'ปิดเสียงโคลอสเซียม':'เปิดเสียงโคลอสเซียม';
}
function toggleSound(){presentation.toggle();if(!presentation.enabled)announcerVoice.clear();syncWalkSound();}
$('walk-sound').onclick=toggleSound;
syncWalkSound();
window.addEventListener('sb-arena-room-closed',()=>{
 if(!opening&&ws?.readyState!==WebSocket.OPEN&&(state||queued||saved()))reset('ห้องเดิมสิ้นสุดแล้ว',true);
});
const previousRoom=saved();
if(onlineEnabled&&previousRoom&&(!fromLink||previousRoom.code===fromLink.toUpperCase())){
 if(!gameWeb||!accountContext)connect(previousRoom);
 else if(sessionStorage.getItem('sb-arena-return')===accountContext.code){
  sessionStorage.removeItem('sb-arena-return');connect(previousRoom);
 }else setTimeout(()=>window.dispatchEvent(new Event('sb-room-reconnect')),0);
}
requestAnimationFrame(frame);
