export function regionalPartyCommand(connection,dungeon) {
 return async (action,{room,joinCode,ready,floor,camp,battle}={})=>{
  const beast=action==='beastWin';
  const rpc=beast?'sb_regional_beast_victory':'sb_regional_dungeon_party';
  const response=await fetch(connection.config.url+'/rest/v1/rpc/'+rpc,{
   method:'POST',signal:AbortSignal.timeout(15000),
   headers:{apikey:connection.config.key,Authorization:'Bearer '+await connection.token(),'Content-Type':'application/json'},
   body:JSON.stringify({p_env:connection.environment,p_code:connection.code,p_dungeon:dungeon,p_room:room,p_floor:floor,...(beast?{p_battle:battle}:{p_action:action,p_join:joinCode,p_ready:ready,p_camp:camp})})
  });
  const data=await response.json();
  if(!response.ok)throw Object.assign(Error(data.message||'party_request_failed'),{status:response.status});
  return data;
 };
}
