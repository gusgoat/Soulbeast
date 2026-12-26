import {roomBackExit} from '../../client/room-back-exit.mjs?v=1';
import {partyClassFamily,partyClassNames,partyDuplicateFamilies} from '../../client/party-class-families.mjs?v=instant-party-3';
import {connectOnlineWalk} from '../../client/online-walk.mjs?v=revision-retry-1';
import {connectDungeonParty,partySessionKey} from '../../client/dungeon-party.mjs?v=party-field-1';
import {partyRules} from './online-party-rules.mjs?v=party-scale-1';
import {regionalPartyCommand} from '../../client/regional-dungeon-party.mjs';
const selectedDungeon=new URL(location.href).searchParams.get('regional');
const forest=/^forest[1-8]$/.test(selectedDungeon)?Number(selectedDungeon.at(-1)):0;
const regional=forest||['hemant','pana'].includes(selectedDungeon)?selectedDungeon:null;
if(forest){
 const names={"1": "ป่าแสงจันทร์", "2": "หุบเขาหมอกเซียน", "3": "ทะเลทรายสุสานทอง", "4": "ยอดเขามังกรหลับ", "5": "แดนสวรรค์ล่มสลาย", "6": "ปราสาทจอมมาร", "7": "ป่าฝึกหัด", "8": "ป่าทมิฬพันธนาการ"};
 document.title=document.querySelector('h1').textContent='ปาร์ตี้ · '+names[forest];
 document.querySelector('a.back').href='../hemant-walk-demo/index.html';
 document.getElementById('start').textContent='เริ่มเดินป่า';
 document.getElementById('resume').textContent='กลับเข้าป่า';
 const info=document.createElement('p');
 info.textContent='เลเวลสูงสุดกับต่ำสุดในทีมต้องห่างกันไม่เกิน 10 เลเวล · คนที่ถึงทางออกก่อนเลือกทางให้ทั้งปาร์ตี้ · คนที่อยู่ใกล้จะเข้าต่อสู้ด้วยกัน';
 document.querySelector('.intro').append(info);
}else if(regional){
 document.querySelector('h1').textContent=regional==='hemant'?'ปาร์ตี้ · นครน้ำแข็งใต้ขุนเขา':'ปาร์ตี้ · วิหารใต้ธารมรกต';
 document.querySelector('a.back').href='../hemant-walk-demo/index.html?country='+(regional==='hemant'?'blue':'green');
}
function lobbyCall(action,data){
 if(!regional)return connection.call(action,data);
 return regionalPartyCommand(connection,regional)(action==='publicStatus'?'status':action,data);
}
const $=id=>document.getElementById(id);
const errors={forest_level_gap:'เลเวลสูงสุดกับต่ำสุดในปาร์ตี้ป่าห่างกันได้ไม่เกิน 10 เลเวล',wrong_regional_dungeon:'ห้องนี้อยู่คนละดันเจี้ยน · กรุณาเข้าจากประเทศที่ตรงกับห้อง',party_duplicate_class_family:'ปาร์ตี้นี้มีสายอาชีพหลักของคุณแล้ว · สมาชิกต้องต่างกันทั้ง 9 สาย แม้เป็นคนละขั้นอาชีพ',party_class_unknown:'ไม่พบสายอาชีพหลัก กรุณาบันทึกตัวละครแล้วเข้าเกมใหม่',public_room_unavailable:forest?'ยังไม่พบห้องว่างที่สายอาชีพไม่ซ้ำและเลเวลห่างกันไม่เกิน 10 เลเวล':'ยังไม่มีห้องสาธารณะที่ว่าง ลองสร้างห้องสาธารณะเพื่อรอผู้เล่นคนอื่น',login_required:'กรุณาเข้าสู่ระบบออนไลน์ก่อน',party_full:'ห้องนี้มีผู้ผนึกครบ 3 คนแล้ว',
 party_not_ready:'สมาชิกต้องออนไลน์และกดพร้อมทุกคน',party_host_only:'เฉพาะหัวหน้าห้องเท่านั้นที่เริ่มได้',
 save_conflict:'เซฟตัวละครมีการเปลี่ยนแปลง กรุณาเข้าเกมใหม่ก่อนเริ่มปาร์ตี้',party_already_active:'ตัวละครนี้อยู่ในปาร์ตี้แล้ว',party_unavailable:'ไม่พบห้องที่เปิดอยู่ในโลกนี้ · ตรวจรหัสและชื่อโลกให้ตรงกับหัวหน้าห้อง',
 ready_not_confirmed:'เซิร์ฟเวอร์ยังไม่ยืนยันสถานะพร้อม กรุณากดอีกครั้ง',party_started:'ห้องนี้เริ่มดันเจี้ยนแล้ว',party_size:'ต้องมีสมาชิกอย่างน้อย 2 คน',
 one_character_per_account:'หนึ่งบัญชีเข้าร่วมได้หนึ่งตัวละคร',party_run_active:'ปาร์ตี้เริ่มเดินทางแล้ว'};
let connection,walkSave,room=null,busy=false,timer,stopped=false,checked=false,polling=false,actionVersion=0;
const feedback=$('status').parentElement;
const lobbyAnchor=$('joinPanel');
function setEntryDisabled(disabled){
 for(const id of ['create','join','createPublic','joinPublic'])$(id).disabled=disabled;
}
let lobbyGuard=null,guardedRoom=null;
function render(){
 if(guardedRoom!==room?.id){
  lobbyGuard?.close();guardedRoom=room?.id;
  lobbyGuard=room?roomBackExit({room:'lobby:'+room.id,prompt:()=>room?.state==='active'?'ออกจากปาร์ตี้และดันเจี้ยนเดิมหรือไม่?':'ออกจากห้องปาร์ตี้หรือไม่?',leave:()=>update('leave')}):null;
 }
 $('joinPanel').hidden=!!room||!checked;setEntryDisabled(busy);$('roomPanel').hidden=!room;
 if(room&&feedback.parentElement!==$('roomPanel'))$('requirements').after(feedback);
 if(!room&&feedback.parentElement!==lobbyAnchor.parentElement)lobbyAnchor.before(feedback);
 if(!room)return;
 $('publicRoomLabel').hidden=!room.isPublic;
 $('roomId').textContent=room.joinCode||'…';$('copy').disabled=!room.joinCode;
 $('count').textContent=room.members.length+'/'+Math.max(3,room.members.length);$('members').replaceChildren();
 for(const m of room.members){const row=document.createElement('li');row.dataset.ready=String(m.ready&&m.online);
  row.textContent=`${m.name} · ${partyClassNames[partyClassFamily(m.cls)]||'ไม่พบสายอาชีพ'} · Lv ${m.level}${m.code===room.host?' · หัวหน้าห้อง':''} · ${!m.online?'ขาดการเชื่อมต่อ':m.ready?'พร้อมแล้ว':'ยังไม่พร้อม'}`;$('members').append(row);}
 const me=room.members.find(m=>m.code===connection.code);$('ready').textContent=me?.ready?'ยกเลิกพร้อม':'ยืนยันพร้อม';
 $('ready').hidden=room.state!=='waiting';$('ready').disabled=busy;$('leave').disabled=busy;
 $('resume').hidden=room.state!=='active';$('resume').disabled=busy;
 $('start').hidden=room.host!==connection.code||room.state!=='waiting';
 const levels=room.members.map(m=>m.level);
 const levelGap=forest&&Math.max(...levels)-Math.min(...levels)>10;
 $('start').disabled=levelGap||partyDuplicateFamilies(room.members)||busy||room.state!=='waiting'||room.members.length<2||room.members.length>3||!room.members.every(m=>m.ready&&m.online);
 const size=room.startedSize||room.members.length;
 if(forest)$('requirements').textContent='อสูรและบอสตามจำนวนคนที่เข้าสู้ · 2 คน ×1.8 · 3 คน ×2.5 · โจรและนักผจญภัยมาเท่าจำนวนคน';
 else if(regional&&size>=2)$('requirements').textContent='ต่อชั้น · ต้องชนะโจร '+size+' ค่ายเพื่อเปิดประตูบอส';
 else if(size>=2){const rule=partyRules(size);$('requirements').textContent=`ต่อชั้น: อสูรเงา ${rule.shadows} ตัว · โจรป่า ${rule.bandits} ตัว · สู้พร้อมกัน ${size} คน พลังศัตรู ×${rule.enemyMultiplier.toFixed(1)}`;}
 else $('requirements').textContent='รอผู้ผนึกอีกอย่างน้อย 1 คน';
 $('requirements').textContent+=' · สมาชิกต้องไม่ซ้ำสายอาชีพหลักทั้ง 9 สาย';
 if(levelGap&&room.state==='waiting')$('requirements').textContent=errors.forest_level_gap;
 if(partyDuplicateFamilies(room.members)&&room.state==='waiting')$('requirements').textContent='มีสมาชิกสายอาชีพหลักซ้ำกัน · กรุณาจัดทีมใหม่ก่อนเริ่ม';
}
// Some mobile browsers skip scripted history entries on a Back gesture.
let returningRoom=history.state?.departedForParty;
function resume(askBeforeLeaving=false){
 stopped=true;clearInterval(timer);
 history.replaceState({...history.state,departedForParty:room.id},'');
 if(forest){
  location.assign('../town-walk-demo/forest-party.html?dungeon='+regional+'&room='+encodeURIComponent(room.id)+(askBeforeLeaving===true?'#confirm-party-exit':''));return;
 }
 if(regional){
  location.assign('../../outputs/dungeon-layout-design-20261125/mine-walk.html?dungeon='+regional+'&entry=country&room='+encodeURIComponent(room.id));return;
 }
 location.assign('index.html?room='+encodeURIComponent(room.id)+(askBeforeLeaving===true?'#confirm-party-exit':''));
}
async function update(action='status',extra={}){
 if(busy||stopped)return;actionVersion++;busy=true;$('retryLobby').hidden=true;render();
 let saving=false;
 try{
  let refreshFailed=false;
  const wasWaiting=room?.state==='waiting',wasChecked=checked;
  let result;
  if(action==='start'||(action==='ready'&&extra.ready)){
   saving=true;$('status').textContent='กำลังบันทึกตัวละคร…';
   await walkSave.flush(true);saving=false;
   $('status').textContent=action==='ready'?'กำลังยืนยันพร้อม…':'กำลังเริ่มดันเจี้ยน…';
  }
  if(forest&&action==='leave'&&room?.state==='active'){resume(true);return;}
  if(!regional&&action==='leave'&&room?.state==='active'){
   await connection.run(room.id,'leave');
   result={left:true};
   try{await connection.restoreWalk();}catch{refreshFailed=true;}
  }else{
   try{result=await lobbyCall(action==='status'?'publicStatus':action,{room:room?.id,...extra});}
   catch(error){
    if(error.message!=='party_already_active')throw error;
    result=await lobbyCall('publicStatus');
   }
  }
  if(!regional&&result.id&&room?.id!==result.id){
   const route=await regionalPartyCommand(connection,null)('describe',{room:result.id});
   if(route.dungeon){
    const next=new URL(location.href);next.searchParams.set('regional',route.dungeon);
    stopped=true;location.replace(next.href);return;
   }
  }
  if(action==='ready'&&result.members?.find(m=>m.code===connection.code)?.ready!==extra.ready){
   throw Error('ready_not_confirmed');
  }
  checked=true;
  if(result.left){room=null;sessionStorage.removeItem(partySessionKey);}
  else {room={...result,isPublic:result.isPublic??(room?.id===result.id&&room?.isPublic)};sessionStorage.setItem(partySessionKey,JSON.stringify({id:room.id,code:connection.code}));}
  if(action!=='status'||!room||room.state==='active'||!$('status').textContent||!wasChecked)$('status').textContent=room?.state==='active'?'พบปาร์ตี้เดิม · กลับเข้าดันเจี้ยนหรือออกจากห้องได้':action==='leave'?(refreshFailed?'ออกจากห้องแล้ว · โหลดเซฟล่าสุดไม่สำเร็จ กรุณาเข้าเกมใหม่':'ออกจากห้องแล้ว'):'';
  if(action==='status'&&room?.state==='active'&&returningRoom===room.id){returningRoom=null;resume(true);return;}
  if(room?.state==='active'&&wasWaiting)resume();
 }catch(error){
  if(action==='status'&&['party_unavailable','party_not_member'].includes(error.message)){
   room=null;sessionStorage.removeItem(partySessionKey);
  }
  if(action==='status'&&room&&$('status').textContent)return;
  $('status').textContent=errors[error.message]||errors[error.code]||
   (saving?'บันทึกตัวละครก่อนเริ่มดันเจี้ยนไม่สำเร็จ กรุณาลองอีกครั้ง':error.status===401?'กรุณาเข้าสู่ระบบเกมใหม่':error.status===403?'บัญชีนี้ไม่มีสิทธิ์ใช้ตัวละครที่เลือก กรุณาเข้าเกมใหม่':action==='ready'?'ยืนยันพร้อมไม่สำเร็จ กรุณาลองอีกครั้ง':action==='create'?'เซิร์ฟเวอร์สร้างห้องไม่สำเร็จ กรุณาลองอีกครั้ง':'เชื่อมต่อห้องไม่สำเร็จ กรุณาลองอีกครั้ง');
 }
 finally{busy=false;render();}
}
// A background refresh must never disable the ready button or overwrite a newer action.
async function pollRoom(){
 if(!room||busy||stopped||polling||document.hidden)return;
 const id=room.id,version=actionVersion;
 polling=true;
 try{
  const latest=await lobbyCall('publicStatus',{room:id});
  if(stopped||busy||version!==actionVersion||room?.id!==id)return;
  if(latest.left){void update();return;}
  const wasWaiting=room.state==='waiting';
  room=latest;render();
  if(wasWaiting&&room.state==='active')resume();
 }catch(error){
  if(!stopped&&!busy&&version===actionVersion&&['party_unavailable','party_not_member'].includes(error.message))void update();
 }finally{polling=false;}
}
$('create').onclick=()=>update('create');
$('createPublic').onclick=()=>update('createPublic');
$('joinPublic').onclick=()=>update('joinPublic');$('retryLobby').onclick=()=>update();$('joinForm').onsubmit=event=>{event.preventDefault();const id=$('roomCode').value.trim();
 if(/^[a-f0-9]{8}$/i.test(id)){void update('join',{joinCode:id.toUpperCase()});return;}
 if(/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id)){void update('join',{room:id});return;}
 $('status').textContent='กรุณาใส่รหัสห้อง 8 ตัวตามที่หัวหน้าห้องส่งให้';};
$('ready').onclick=()=>update('ready',{ready:!room.members.find(m=>m.code===connection.code)?.ready});
$('start').onclick=()=>update('start');$('leave').onclick=()=>forest&&room?.state==='active'?resume(true):lobbyGuard?.ask();$('resume').onclick=resume;
$('copy').onclick=async()=>{if(!room?.joinCode)return;try{await navigator.clipboard.writeText(room.joinCode);$('status').textContent='คัดลอกรหัสห้องแล้ว';}catch{$('status').textContent='เลือกและคัดลอกรหัสห้องด้านบนได้เลย';}};
const requestedWorld=new URL(location.href).searchParams.get('world');
const worldLabel=world=>world==='test'?'โลกทดสอบ':'โลกจริง';
function chooseCharacter(world,message){
 $('status').textContent=message;
 const link=$('chooseWorld');link.href='../../accounts.html'+(world?'?world='+world:'');
 link.textContent=world?'เลือกตัวละคร'+worldLabel(world):'เข้าสู่ระบบและเลือกตัวละคร';
 link.hidden=false;setEntryDisabled(true);
}
const intended=['test','live'].includes(requestedWorld)?requestedWorld:null;
try{
 connection=connectDungeonParty();
 $('worldName').textContent=' · '+worldLabel(connection.environment);
 if(intended&&connection.environment!==intended){
  chooseCharacter(intended,'ตัวละครในแท็บนี้อยู่'+worldLabel(connection.environment)+' · กรุณาเลือกตัวละคร'+worldLabel(intended)+'เพื่อเข้าห้อง');
 }else{
  walkSave=connectOnlineWalk();void update();timer=setInterval(pollRoom,5000);
 }
}catch{chooseCharacter(intended,errors.login_required);}
addEventListener('pagehide',()=>{stopped=true;clearInterval(timer);});
addEventListener('pageshow',event=>{if(event.persisted)location.reload();});
