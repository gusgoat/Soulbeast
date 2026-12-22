// Loaded only when the pavilion RPC has been installed and checked for this environment.
import {connectOnlineWalk} from '../../client/online-walk.mjs?v=walk-db-load-1';
import {connectAccounts} from '../../client/account-client.mjs?v=guild-war-test-20261124';
export async function startPavilion({win=window,account=connectAccounts,walk=connectOnlineWalk,channel, payments}={}){
 const session=key=>JSON.parse(win.sessionStorage.getItem(key)||'null');
 const sessionKey='soulbeast-online-walk-v1',playerKey='soulbeast-walk-preview-player-v1';
 const context=session(sessionKey);
 if(!context?.code||!context.environment||!context.owner)return false;
 const character=()=>{
  const c=session(sessionKey),p=session(playerKey);
  if(!p||p.code!==context.code||c?.owner!==context.owner||c.code!==context.code||c.environment!==context.environment||c.sessionId!==context.sessionId||c.exiting)throw Error('character_not_owned');
  return {name:p.name,code:p.code,job:p.cls??p.job,level:p.lv};
 };
 const hero=character(),client=account(()=>{}),connection=walk(undefined,{client});
 if(!connection)return false;
 const who=hero.name||hero.code;
 const rpc=async(action,data={},verifiedToken)=>{
  const token=verifiedToken??await client.sessions.token();
  character();
  const result=await client.request('/rest/v1/rpc/sb_pavilion_command',{p_env:context.environment,p_code:context.code,p_action:action,p_data:data},token);
  character();
  return result;
 };
 const info=await rpc('preview'),cap=info?.capabilities;
 if(!cap?.daily)return false;
 const mutex='soulbeast-pavilion:'+context.environment+':'+context.code;
 // A lost response or failed reload can leave a committed grant out of the
 // visible save. Record only the need to sync, never a grant or a balance.
 const syncKey=mutex+':sync:'+context.owner;
 let needsSync=win.sessionStorage.getItem(syncKey)==='1';
 const mark=value=>{
  needsSync=value;
  try{if(value)win.sessionStorage.setItem(syncKey,'1');else win.sessionStorage.removeItem(syncKey)}catch{}
 };
 const reload=async()=>{
  character();
  await connection.reloadWalk({settledBattle:true});
  character();
  mark(false);
  for(const id of ['hudTop','hudBottom']){
   win.document.getElementById(id)?.contentWindow?.postMessage({type:'walk-hud-refresh'},win.location.origin);
  }
 };
 let busy=false;
 const recover=async()=>{
  if(needsSync&&!busy&&typeof win.pavilionPosition==='function')await reload();
 };
 await recover();
 const claim=async(action,data)=>{
  if(busy)throw Error('claim_in_progress');
  busy=true;
  const execute=async()=>{
   if(typeof win.pavilionPosition!=='function')throw Error('approach_elder');
   if(needsSync)await reload();
   for(let attempt=0;attempt<2;attempt++){
    character();
    await connection.flush(true);
    // Refresh first. The server accepts only an eight-second heartbeat.
    const token=await client.verifySession();
    character();
    const place=win.pavilionPosition();
    if(!place?.scene||![place.x,place.y].every(Number.isFinite))throw Error('approach_elder');
    await connection.heartbeat(place.scene,place,false,false);
    let result;
    mark(true);
    try{result=await rpc(action,data,token)}
    catch(err){
     const conflict=err.message==='pavilion_save_conflict'||err.code==='pavilion_save_conflict';
     if(conflict)await reload();
     else if(err.message==='pavilion_not_near_elder'||err.status>=400&&err.status<500)mark(false);
     // Retry only an explicit rollback, using the original UUID and a fresh
     // position. A failed pre-claim save never reaches this retry block.
     if(!attempt&&(conflict||err.message==='pavilion_not_near_elder'))continue;
     throw err;
    }
    // The grant has committed. Only the authoritative save updates inventory.
    await reload();
    return result;
   }
  };
  try{return await (win.navigator.locks?.request(mutex,execute)??execute())}finally{busy=false}
 };
 // Make free claims available before loading optional billing code or waking Play.
 const daily={who,channel,readRewards:async()=>{await recover();return rpc('preview')},claimRewards:request_id=>claim('claim',{request_id})};
 win.SBPavilionBridge=win.createPavilionBridge(daily);
 const timed=async({action,...fields})=>{
  if(action==='claim')return claim('timed_claim',fields);
  if(action==='preview')await recover();
  const first=await rpc('timed_'+action,fields);
  // A level-up may still be in the walking autosave queue. Never display a
  // first chance while the server is behind the character's second threshold.
  if(action!=='preview'||!(first.level<character().level))return first;
  await connection.flush(true);
  const second=await rpc('timed_preview');
  if(second.level<character().level)throw Error('waiting_for_level_sync');
  return second;
 };
 const provider=(channel==='web'||channel==='play')&&cap[channel]===true;
 if(provider&&payments===undefined){
  try{
   const {createPavilionPayments}=await import('./pavilion-payments.mjs?v=128-2');
   payments=await createPavilionPayments({win,channel,client,character,env:context.environment,timed:cap.timed===true});
  }catch{payments=null}
 }
 character();
 const sale=provider&&payments?.channel===channel&&typeof payments.buy==='function';
 const offer=sale&&cap.timed===true&&payments.timed!==false&&typeof payments.charge==='function';
 if(offer){
  win.SBTimedBridge=win.createTimedBridge({character,provider:channel,command:timed,
   charge:args=>{character();return payments.charge(args,hero.code)},resume:payments.resume,orderState:payments.orderState});
 }else if(typeof win.pavilionPosition==='function'){
  // Existing paid rights survive a billing outage or a sales pause. Only the
  // elder can expose this claim-only view. It cannot start a new timer.
  try{
   const state=await rpc('timed_preview');
   if(Object.values(state.offers).some(o=>o.status==='owned')){
    win.SBTimedBridge=win.createTimedBridge({character,provider:channel,command:timed});
   }
  }catch{/* Older servers may only support daily rewards. */}
 }
 if(sale){
  win.SBPavilionPrices=payments.prices;
  win.SBPavilionBridge=win.createPavilionBridge({...daily,
   purchase:id=>{character();return payments.buy(id,hero.code)},orderState:payments.orderState});
  win.SBPavilionSales=true;
  const button=win.document.getElementById('pavilionPacks');
  if(button){button.hidden=false;button.style.removeProperty('display')}
  win.dispatchEvent(new win.Event('sb-sales-enabled'));
 }
 return true;
}
export async function bootstrapPavilion(options){
 for(const pause of [0,2200,8000]){
  if(pause)await new Promise(r=>setTimeout(r,pause));
  try{return await startPavilion(options)}catch(e){
   if(['character_not_owned','session_replaced'].includes(e.message))return false;
  }
 }
 return false;
}
