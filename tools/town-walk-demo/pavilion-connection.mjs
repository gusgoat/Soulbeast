// Loaded only when the pavilion RPC has been installed and checked for this environment.
import {connectOnlineWalk} from '../../client/online-walk.mjs?v=walk-db-load-1';
import {connectAccounts} from '../../client/account-client.mjs?v=guild-war-test-20261124';
export async function startPavilion({win=window,account=connectAccounts,walk=connectOnlineWalk,channel='web',payments=null}={}){
 const session=key=>JSON.parse(win.sessionStorage.getItem(key)||'null');
 const sessionKey='soulbeast-online-walk-v1',playerKey='soulbeast-walk-preview-player-v1';
 const context=session(sessionKey);
 if(!context?.code||!context.environment||!context.owner)return false;
 const character=()=>{
  const c=session(sessionKey),p=session(playerKey);
  if(!p||p.code!==context.code||c?.owner!==context.owner||c.code!==context.code||c.environment!==context.environment||c.exiting)throw Error('character_not_owned');
  return {name:p.name,code:p.code,job:p.cls??p.job,level:p.lv};
 };
 const hero=character(),client=account(()=>{}),connection=walk(undefined,{client});
 if(!connection)return false;
 const who=hero.name||hero.code;
 const rpc=async(action,data={})=>{
  const token=await (action==='claim'||action==='timed_claim'?client.verifySession():client.sessions.token());
  character();
  const result=await client.request('/rest/v1/rpc/sb_pavilion_command',{p_env:context.environment,p_code:context.code,p_action:action,p_data:data},token);
  character();
  return result;
 };
 const info=await rpc('preview'),cap=info?.capabilities;
 if(!cap?.daily)return false;
 const sale=cap[channel]===true&&payments?.channel===channel&&typeof payments?.buy==='function';
 const mutex='soulbeast-pavilion:'+context.environment+':'+context.code;
 let busy=false;
 const claim=async(action,data)=>{
  if(busy)throw Error('claim_in_progress');
  busy=true;
  const execute=async()=>{
   character();
   await connection.flush(true);
   character();
   const place=win.pavilionPosition?.();
   if(!place?.scene||![place.x,place.y].every(Number.isFinite))throw Error('approach_elder');
   await connection.heartbeat(place.scene,place,false,false);
   const result=await rpc(action,data);
   // The commit has happened. Get the new revision from the account system;
   // never adjust coins or inventory locally, even if the response is retried.
   await connection.reloadWalk({settledBattle:true});
   character();
   return result;
  };
  try{return await (win.navigator.locks?.request(mutex,execute)??execute())}finally{busy=false}
 };
 const bridge=win.createPavilionBridge({who,channel,readRewards:()=>rpc('preview'),
  claimRewards:request_id=>claim('claim',{request_id}),
  purchase:sale?id=>{character();return payments.buy(id,hero.code)}:undefined});
 win.SBPavilionBridge=bridge;
 if(sale&&cap.timed===true&&typeof payments.charge==='function'){
  win.SBTimedBridge=win.createTimedBridge({character,provider:channel,charge:args=>{character();return payments.charge(args,hero.code)},
   command:({action,...fields})=>action==='claim'?claim('timed_claim',fields):rpc('timed_'+action,fields)});
 }
 if(sale){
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
