import {connectAccounts,accountRealtimeConfig} from './account-client.mjs?v=admin-session-20261107';
export const partySessionKey='soulbeast-online-party-room-v1';
export function connectDungeonParty({storage=localStorage,session=sessionStorage}={}) {
 const context=JSON.parse(session.getItem('soulbeast-online-walk-v1')||'null');
 if(!context?.code)throw Error('login_required');
 const client=connectAccounts(()=>{},storage);
 async function call(action,{room=null,ready=null,joinCode=null}={}){
  const publicAction={createPublic:'create',joinPublic:'join',publicStatus:'status'}[action];
  const rpc=publicAction?'sb_dungeon_party_public':joinCode?'sb_dungeon_party_join':'sb_dungeon_party_command';
  const actor={p_env:context.environment,p_code:context.code};
  const body=publicAction?{...actor,p_action:publicAction,p_room:room}:joinCode?{...actor,p_join_code:joinCode}:{...actor,p_action:action,p_room:room,p_ready:ready};
  const response=await fetch(accountRealtimeConfig.url+'/rest/v1/rpc/'+rpc,{
   method:'POST',headers:{apikey:accountRealtimeConfig.key,Authorization:'Bearer '+await client.sessions.token(),
    'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(15000)
  });
  const result=await response.json();
  if(!response.ok)throw Object.assign(Error(result.message||result.error||'party_request_failed'),{status:response.status});
  return result;
 }
 const run=async(room,action,data={})=>{
  const response=await client.request(context.environment==='test'?'/functions/v1/soulbeast-dungeon-party-test':'/functions/v1/soulbeast-dungeon-party',{
   code:context.code,environment:context.environment,room,action,data
  },await client.sessions.token());
  return response.result;
 };
 async function restoreWalk(){
  const loaded=await client.game('load',{code:context.code},context.environment);
  const snapshot=JSON.parse(loaded.data);
  if(snapshot?.P?.code!==context.code)throw Error('character_not_owned');
  snapshot.P.gsAt=loaded.at;delete snapshot.P.cpin;delete snapshot.P.walkId;
  session.setItem('soulbeast-walk-preview-player-v1',JSON.stringify(snapshot.P));
  session.setItem('soulbeast-online-walk-v1',JSON.stringify({...context,revision:loaded.at,snapshot}));
  session.removeItem(partySessionKey);
  return snapshot.P;
 }
 const walkRanks=async room=>context.environment==='live'?client.request('/rest/v1/rpc/sb_colosseum_walk_ratings',
  {p_code:context.code,p_scene:'dungeon:'+room+':1',p_peer_ids:[]},await client.sessions.token()):null;
 return {code:context.code,call,run,restoreWalk,walkRanks,config:accountRealtimeConfig,token:()=>client.sessions.token(),environment:context.environment};
}
// Each authenticated member owns its own private broadcast topic. Read access is
// limited to the same active room, and movement never settles combat or rewards.
export async function partyMotion(connection,room,receive,receiveState=()=>{},encounterNotice=()=>{},regional=null) {
 const {createClient}=await import('https://esm.sh/@supabase/supabase-js@2.76.1');
 const api=createClient(connection.config.url,connection.config.key,{accessToken:connection.token});
 await api.realtime.setAuth();
 let floor=room.floor;
 let lastVitals=null,nextVitals=0;
 const channels=[],sequence=new Map();let publisher,ready=false,seq=0,nextSend=0,lastGait=null,lastPosition=null,closed=false;
 const state=api.channel(`sb-party-state:${connection.environment}:${room.id}:${connection.code}`,{config:{private:true}})
  .on('broadcast',{event:'state'},({payload})=>{
   if(!closed&&payload?.id===room.id&&Number.isSafeInteger(payload.revision))receiveState(payload);
  }).subscribe();
 channels.push(state);
 for(const member of room.members) {
  const channel=api.channel(`sb-party:${connection.environment}:${room.id}:${member.code}`,{config:{private:true,broadcast:{self:false}}});
  channels.push(channel);
  if(member.code===connection.code) {
   publisher=channel;channel.subscribe(status=>{ready=status==='SUBSCRIBED';if(ready)lastGait=null;});
  }else {
   if(regional){
    let lastSeq=-1,lastSession=null;
    channel.on('broadcast',{event:'patrols'},({payload:p})=>{
     if(closed||p?.floor!==floor||!Number.isSafeInteger(p.seq)||!Number.isFinite(p.sentAt)||typeof p.session!=='string')return;
     if(lastSession===p.session&&lastSeq>=p.seq)return;
     lastSession=p.session;lastSeq=p.seq;regional.patrols(member.code,p);
    });
   }
   channel.on('broadcast',{event:'regional-encounter'},({payload})=>{if(!closed)encounterNotice(member.code,payload)}).on('broadcast',{event:'motion'},({payload:p})=>{
   if(closed||!p||(!regional&&p.floor!==floor)||!Number.isSafeInteger(p.seq)||p.seq<0||
    !Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<0||p.y<0||p.x>20000||p.y>20000||
    !Number.isFinite(p.dir)||p.dir<0||p.dir>7||typeof p.session!=='string'||p.session.length>40)return;
   const prior=sequence.get(member.code);
   if(prior?.session===p.session&&p.seq<=prior.seq)return;
   sequence.set(member.code,{session:p.session,seq:p.seq});
   if(p.vitals)regional?.receiveVitals?.(member.code,p.vitals);
   if(p.floor===floor)receive(member.code,p);else regional?.away(member.code);
  }).subscribe();
  }
 }
 const session=crypto.randomUUID();
 const refresh=setInterval(()=>void api.realtime.setAuth().catch(()=>{}),60000);
 return {
  setFloor(next){if(next!==floor){floor=next;sequence.clear();lastGait=null;nextSend=0;}},
  patrols(rows){if(regional&&publisher&&ready&&!closed)void publisher.send({type:'broadcast',event:'patrols',payload:{rows,floor,session,seq:++seq,sentAt:performance.now()}}).catch(()=>{});},
  encounter(payload={}){if(publisher&&ready&&!closed)void publisher.send({type:'broadcast',event:'regional-encounter',payload}).catch(()=>{})},
  send(position,moving,running,wet=false) {
   if(!ready||closed)return;
   const time=performance.now(),gait=moving?(running?'run':'walk'):'idle';
   const interval=moving?100:1500;
   const layer=position.atlasLevel||'road';
   const jumped=regional&&lastPosition&&(layer!==lastPosition.layer||Math.hypot(position.x-lastPosition.x,position.y-lastPosition.y)>35);
   if(gait!==lastGait||jumped){
    lastGait=gait;
    nextSend=time+interval;
   }else{
    if(time<nextSend)return;
    // Preserve the cadence through small delays. Skip a slot if it would cause a burst.
    nextSend+=interval;
    if(nextSend-time<interval*.75)nextSend=time+interval;
   }
   if(regional)lastPosition={x:position.x,y:position.y,layer};
   const current=regional?.readVitals?.();
   let vitals;
   if(current&&(time>=nextVitals||!lastVitals||current.hp!==lastVitals.hp||current.mp!==lastVitals.mp||
    current.maxHp!==lastVitals.maxHp||current.maxMp!==lastVitals.maxMp)){
    vitals=lastVitals=current;nextVitals=time+3000;
   }
   void publisher.send({type:'broadcast',event:'motion',payload:{session,seq:++seq,floor,
    ...(regional?{layer,wet,vitals}:{}),x:position.x,y:position.y,sentAt:time,dir:position.dir||0,spriteDir:position.spriteDir,moving:!!moving,running:!!running}}).catch(()=>{});
  },
  async close(){closed=true;ready=false;clearInterval(refresh);await Promise.all(channels.map(c=>api.removeChannel(c)));}
 };
}
