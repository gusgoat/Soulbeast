import {connectDungeonParty,partyMotion} from '../../../client/dungeon-party.mjs?v=party-vitals-1';
import {regionalPartyCommand} from '../../../client/regional-dungeon-party.mjs';
import {roomBackExit} from '../../../client/room-back-exit.mjs?v=1';

import {appendPose,readPose,sharedPatrolMotion} from './party-walk-sync.mjs';
import {regionalFight} from './regional-fight.mjs?v=party-auto-toggle-1';
export async function enterRegionalParty({id,dungeon,hud,onState,onLeave,onError,onTrap,eligible,onOpen,onReturn}){
 const connection=connectDungeonParty(),call=regionalPartyCommand(connection,dungeon);
 const request=(action,data)=>call(action,{...data,room:id});
 let state=await request('status');
 if(state.state!=='active')throw Error('ห้องปาร์ตี้ยังไม่เริ่มเดินทาง');
 hud?.setPartyMembers?.(state.members,connection.code);
 const prefix=['sb-regional-win',connection.environment,connection.code,id,''].join(':');
 let pendingFlush=null,busy=false,closed=false,motion=null,sceneKey=0;
 const peers=new Map(),avatars=new Map();
 let clockOffset=0;
 async function trapRequest(action,floor,id){
  const result=await fight.trap(action,{floor,id});
  if(closed)return;
  clockOffset=result.serverTime-Date.now();
  if(result.explodeAt)onTrap(floor,id,result.explodeAt-result.serverTime);
  return result;
 }
 const herd=sharedPatrolMotion(connection.code,peers,rows=>motion?.patrols(rows));
 const encounterLabel=desc=>{
  const owner=desc.contact.owner===connection.code?'คุณ':state.members.find(m=>m.code===desc.contact.owner)?.name||'เพื่อน';
  const name=window.LivingBeastCatalog?.models.find(m=>m.id===desc.contact.species)?.name;
  return owner+' พบ '+(desc.contact.kind==='camp'?'โจรประจำค่าย':desc.contact.kind==='boss'?'บอสประจำชั้น':desc.contact.kind==='secret'?'ผู้พิทักษ์ห้องลับ':name||'อสูร');
 };
 const fight=regionalFight({connection,room:id,eligible,onOpen,onReturn,encounterLabel,onUnavailable:refresh,notify:kind=>motion?.encounter({kind}),onError});
 function fightNear(data,local){
  const near=[...peers].filter(([,p])=>p.floor===data.scene&&performance.now()-p.at<=6500&&eligible({scene:p.floor,contact:{x:p.x,y:p.y,layer:p.layer||data.layer}})).map(([code])=>code);
  return fight.start({...data,near},local);
 }
 function avatar(member){
  const key=member.cls+'-'+(member.gender==='female'?'female':'male');
  let slot=avatars.get(member.code);
  if(slot?.key!==key){
   slot?.actor?.dispose();slot={key,next:0};avatars.set(member.code,slot);
  }
  if(!slot.actor&&performance.now()>=slot.next){
   slot.next=Infinity;
   import('../../../tools/hemant-walk-demo/packlord-3d/actor-catalog.mjs?v=live-siege-20261124').then(m=>m.loadActor(key)).then(actor=>{
    if(closed||avatars.get(member.code)!==slot)actor.dispose();else slot.actor=actor;
   }).catch(()=>slot.next=performance.now()+6000);
  }
  return slot.actor;
 }
 function accept(next){
  if(!closed&&next.revision>=state.revision){
   state=next;
   hud?.setPartyMembers?.(state.members,connection.code);
   for(const code of peers.keys())if(!next.members.some(m=>m.code===code))peers.delete(code);
   onState(next);
  }
 }
 async function sendWins(){
  for(;;){
   const key=Object.keys(localStorage).filter(k=>k.startsWith(prefix)).sort()[0];
   if(!key)return;
   const [n,target,battle]=key.slice(prefix.length).split(':'),floor=Number(n);
   if(target==='beast')accept(await request('beastWin',{floor,battle}));
   else accept(await request(Number(target)?'campWin':'bossWin',{floor,camp:Number(target)}));
   localStorage.removeItem(key);
  }
 }
 function flush(){return pendingFlush||(pendingFlush=sendWins().finally(()=>pendingFlush=null))}
 async function refresh(){
  if(busy||closed||document.hidden)return;
  busy=true;
  try{await flush();accept(await request('status'))}
  catch(error){if(['party_not_member','party_unavailable'].includes(error.message)){left()}else onError()}
  finally{busy=false}
 }
 function left(){if(closed)return;close();sessionStorage.removeItem('soulbeast-online-party-room-v1');onLeave()}
 function close(){closed=true;hud?.setPartyMembers?.([],connection.code);fight.stop();for(const s of avatars.values())s.actor?.dispose();avatars.clear();clearInterval(timer);guard.close();void motion?.close();removeEventListener('online',refresh)}
 async function leave(){
  if(closed)return true;
  try{await flush();await request('leave');left();return true}
  catch(error){if(['party_not_member','party_unavailable'].includes(error.message)){left();return true}onError();return false}
 }
 const guard=roomBackExit({room:'regional:'+id,leave,prompt:()=>'ออกจากปาร์ตี้ดันเจี้ยนหรือไม่?'});
 const timer=setInterval(refresh,12000);
 addEventListener('online',refresh);addEventListener('pagehide',close,{once:true});
 void partyMotion(connection,{...state,floor:0},(code,p)=>{
  const at=performance.now(),track=appendPose(peers.get(code)?.track,p,at);
  peers.set(code,{...p,at,track});
 },()=>{},(_code,msg)=>{if(msg?.kind==='blast'){
  if(sceneKey===msg.floor*10&&Number.isInteger(msg.id)&&msg.id>=0&&msg.id<20)
   void trapRequest('trapStatus',msg.floor,msg.id).catch(()=>{});
 }else if(msg?.kind==='settled')void refresh();else void fight.find();},
 {readVitals:hud?.readVitals,receiveVitals:hud?.setPartyVitals,patrols:(code,msg)=>{if(state.members.some(m=>m.code===code))herd.accept(code,msg);},away:code=>peers.delete(code)}).then(api=>{
  if(closed)void api.close();else{motion=api;motion.setFloor(sceneKey)}
 }).catch(()=>{});
 void flush().catch(onError);
 return {
  get state(){return state},get fighting(){return fight.busy},fightNear,refresh,leave,
  serverNow:()=>Date.now()+clockOffset,
  async armTrap(floor,id){
   const result=await trapRequest('armTrap',floor,id);
   if(result?.explodeAt>result?.serverTime)motion?.encounter({kind:'blast',floor,id});
  },
  win(floor,camp){localStorage.setItem(prefix+floor+':'+(camp||0),'1');void flush().catch(onError)},
  beastWin(floor,battle){localStorage.setItem(prefix+floor+':beast:'+battle,'1');void flush().catch(onError)},
  patrols:herd,
  move(key,hero,wet){if(key!==sceneKey){sceneKey=key;peers.clear();motion?.setFloor(key)}motion?.send(hero,hero.moving,hero.running,wet)},
  draw(c,project,models=false){
   c.save();c.font='bold 12px Tahoma';c.textAlign='center';
   for(const [code,peer] of peers){
    const p=readPose(peer.track,performance.now());
    const member=state.members.find(m=>m.code===code);if(!member||performance.now()-peer.at>6500)continue;
    const [x,y]=project(p.x,p.y);if(models){c.fillStyle='#11212860';c.beginPath();c.ellipse(x,y,17,5,0,0,Math.PI*2);c.fill();avatar(member)?.draw(c,x,y,138,p.dir,p.moving,p.running)}else{c.fillStyle='#71e9ef';c.beginPath();c.arc(x,y,5,0,Math.PI*2);c.fill()}
    c.lineWidth=3;c.strokeStyle='#092530';c.strokeText(member.name,x,y-(models?115:9));c.fillText(member.name,x,y-(models?115:9));
   }
   c.restore();
  }
 };
}
