import {connectDungeonParty,partyMotion} from '../../../client/dungeon-party.mjs?v=party-transition-1';
import {regionalPartyCommand} from '../../../client/regional-dungeon-party.mjs';
import {roomBackExit} from '../../../client/room-back-exit.mjs?v=1';

export async function enterRegionalParty({id,dungeon,onState,onLeave,onError}){
 const connection=connectDungeonParty(),call=regionalPartyCommand(connection,dungeon);
 const request=(action,data)=>call(action,{...data,room:id});
 let state=await request('status');
 if(state.state!=='active')throw Error('ห้องปาร์ตี้ยังไม่เริ่มเดินทาง');
 const prefix=['sb-regional-win',connection.environment,connection.code,id,''].join(':');
 let pendingFlush=null,busy=false,closed=false,motion=null,sceneKey=0;
 const peers=new Map();
 function accept(next){
  if(!closed&&next.revision>=state.revision){
   state=next;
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
 function left(){close();sessionStorage.removeItem('soulbeast-online-party-room-v1');onLeave()}
 function close(){closed=true;clearInterval(timer);guard.close();void motion?.close();removeEventListener('online',refresh)}
 async function leave(){
  try{await flush();await request('leave');left()}
  catch(error){if(['party_not_member','party_unavailable'].includes(error.message)){left()}else onError()}
 }
 const guard=roomBackExit({room:'regional:'+id,leave,prompt:()=>'ออกจากปาร์ตี้ดันเจี้ยนหรือไม่?'});
 const timer=setInterval(refresh,12000);
 addEventListener('online',refresh);addEventListener('pagehide',close,{once:true});
 void partyMotion(connection,{...state,floor:0},(code,p)=>peers.set(code,{...p,at:performance.now()})).then(api=>{
  if(closed)void api.close();else{motion=api;motion.setFloor(sceneKey)}
 }).catch(()=>{});
 void flush().catch(onError);
 return {
  get state(){return state},leave,
  win(floor,camp){localStorage.setItem(prefix+floor+':'+(camp||0),'1');void flush().catch(onError)},
  beastWin(floor,battle){localStorage.setItem(prefix+floor+':beast:'+battle,'1');void flush().catch(onError)},
  move(key,hero){if(key!==sceneKey){sceneKey=key;peers.clear();motion?.setFloor(key)}motion?.send(hero,hero.moving,hero.running)},
  draw(c,project){
   c.save();c.font='bold 12px Tahoma';c.textAlign='center';
   for(const [code,p] of peers){
    const member=state.members.find(m=>m.code===code);if(!member||performance.now()-p.at>6500)continue;
    const [x,y]=project(p.x,p.y);c.fillStyle='#71e9ef';c.beginPath();c.arc(x,y,5,0,Math.PI*2);c.fill();
    c.lineWidth=3;c.strokeStyle='#092530';c.strokeText(member.name,x,y-9);c.fillText(member.name,x,y-9);
   }
   c.restore();
  }
 };
}
