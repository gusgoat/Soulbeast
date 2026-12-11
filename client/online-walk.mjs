export {mountSaveNotice} from './walk-save-notice.mjs?v=save-retry-20261125';
import {mergeWalkPlayer,backupWalkDraft,backupActiveWalk} from './walk-save-merge.mjs?v=party-auto-return-1';
import {connectAccounts,accountRealtimeConfig,gameSessionId} from './account-client.mjs?v=guild-war-test-20261124';

const contextKey = 'soulbeast-online-walk-v1';
const playerKey = 'soulbeast-walk-preview-player-v1';

const canonical = value => Array.isArray(value) ? value.map(canonical) :
 value && typeof value === 'object'
  ? Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])]))
  : value;
function saveComparable(player) {
 const {gsAt, cpin, walkId, ...data} = player;
 return JSON.stringify(canonical(data));
}

export function enterOnlineWalk(state, environment, owner, serverBaseline=null) {
 const player = structuredClone(state.P);
 let sessionId;
 try{sessionId=gameSessionId(JSON.parse(localStorage.getItem('soulbeast_shop_test_auth_v1')||'null')?.access_token);}catch{}
 delete player.cpin;
 delete player.walkId;
 const country = ['blue','green','red'].includes(player.country) ? player.country : 'blue';
 sessionStorage.setItem(playerKey, JSON.stringify(player));
 sessionStorage.setItem(contextKey, JSON.stringify({
  code: player.code, environment, owner, sessionId, navigationCountry: country, revision: serverBaseline?.P.gsAt??player.gsAt, snapshot: serverBaseline??{...state, P: player}
 }));
 const inviteKey = 'soulbeast-colosseum-test-invite';
 const pendingInvite = sessionStorage.getItem(inviteKey);
 if (pendingInvite && !serverBaseline) {
  sessionStorage.removeItem(inviteKey);
  let invite;
  try { invite = JSON.parse(pendingInvite); } catch {}
  if (environment === 'test' && invite && Date.now() - invite.at < 30 * 60_000 && /^(?:[A-F0-9]{8})?$/.test(invite.code)) {
   const arena = new URL('./tools/colosseum/index.html?world=test&v=room-code-2', location.href);
   if (invite.code) arena.searchParams.set('room', invite.code);
   location.assign(arena.href);
   return;
  }
 }
 location.assign('./tools/town-walk-demo/index.html?city=' + country + '-capital' + (environment==='test'?'&world=test&entry=test-world-entry-20261122-1':''));
}

export function connectOnlineWalk(accountStorage,{client:providedClient}={}) {
 const context = JSON.parse(sessionStorage.getItem(contextKey) || 'null');
 if (!context) return null;
 const client = providedClient||connectAccounts(() => {}, accountStorage);
 let pending = null;
 const lock = task => navigator.locks?.request('soulbeast-walk-save:' + context.code, task) ?? task();
 function syncRevision() {
  const latest = JSON.parse(sessionStorage.getItem(contextKey) || 'null');
  if (latest?.exiting) throw Error('login_required');
  if (!latest || latest.code !== context.code || latest.environment !== context.environment || latest.owner !== context.owner) throw Error('login_required');
  Object.assign(context, latest);
  if (!latest.request) delete context.request;
  if (!latest.statResetRequest) delete context.statResetRequest;
 }
 let stoppedAt = null,nextRetryAt=0;
 const saveVersion = () => context.revision + ':' + (context.reloadId || '');
 function backup(player,reason){return backupWalkDraft(accountStorage??localStorage,context,player,reason);}
 function status(state,error){window.dispatchEvent(new CustomEvent('online-walk-save-status',{detail:{state,at:context.revision,error:error?.code||error?.message||'',conflicts:error?.conflicts||[]}}));if(parent!==window)parent.postMessage({type:'online-walk-save-status',state,at:context.revision,error:error?.code||error?.message||''},location.origin);}


 async function saveWalk() {
  syncRevision();
  const player = JSON.parse(sessionStorage.getItem(playerKey) || 'null');
  if (player?.code !== context.code) return;
  const serialized = JSON.stringify(player);
  backup(player,'autosave');
  if (saveComparable(player) === saveComparable(context.snapshot.P) && !context.request) return;
  let request = context.request || {serialized, id: crypto.randomUUID()};
  let snapshot = {...context.snapshot, P: JSON.parse(request.serialized)};
  const commit = () => {
   context.request = request;
   sessionStorage.setItem(contextKey, JSON.stringify(context));
   return client.game('save', {
    code: context.code, expectedSaveAt: context.revision,
    data: JSON.stringify(snapshot), _sbRequest: request.id
   }, context.environment);
  };
  try {
    status('saving');
    let response;
    try {
     response = await commit();
    } catch (error) {
     if ((error.code || error.message) !== 'save_conflict') throw error;
     const latest = await client.game('load', {code:context.code}, context.environment);
     const server = JSON.parse(latest.data);
     const revision = Number(latest.accountSaveAt || latest.at);
     if (server.P?.code !== context.code || revision <= context.revision || !Number.isFinite(revision)) throw error;
     const currentSerialized=sessionStorage.getItem(playerKey);
     const currentPlayer=JSON.parse(currentSerialized||'null');
     if(currentPlayer?.code!==context.code)throw Error('character_not_owned');
     const merged=mergeWalkPlayer(context.snapshot.P,currentPlayer,server.P);
     if(!merged.ok){error.conflicts=merged.conflicts;throw error;}
     // Preserve independent server updates while keeping unsaved battle progress.
     context.revision = revision;
     context.snapshot = server;
     snapshot = {...server, P:merged.player};
     request = {serialized:JSON.stringify(merged.player), id:crypto.randomUUID()};
     if(sessionStorage.getItem(playerKey)===currentSerialized)
      sessionStorage.setItem(playerKey,JSON.stringify(merged.player));
     response = await commit();
    }
    context.revision = response.accountSaveAt || response.at;
    context.snapshot = snapshot;
    const accountSnapshot = {...snapshot, P: {...snapshot.P, gsAt: context.revision}};
    if (context.owner) {
     try { (accountStorage ?? localStorage).setItem('soulbeast_account_save_v1:' + context.environment + ':' + context.owner + ':' + context.code, JSON.stringify(accountSnapshot)); } catch {}
    }
    delete context.request;
    sessionStorage.setItem(contextKey, JSON.stringify(context));
    nextRetryAt=0;status('saved');
   } catch (error) {
    if (error.status === 401 || ['login_required','session_replaced','character_not_owned'].includes(error.code||error.message)) stoppedAt = saveVersion();
    nextRetryAt=Date.now()+10000;
    backup(JSON.parse(sessionStorage.getItem(playerKey)||'null'),'save-error');
    status('error',error);
    window.dispatchEvent(new CustomEvent('online-walk-save-error', {detail: error.code || error.message}));
    throw error;
  }
 }

 function flush(strict = false, drain = true) {
  backupActiveWalk(accountStorage??localStorage,sessionStorage,'flush');
  if(!strict&&Date.now()<nextRetryAt)return Promise.resolve();
  if (stoppedAt !== null) {
   try { syncRevision(); } catch (error) { return strict ? Promise.reject(error) : Promise.resolve(); }
   // A manual retry must reach the authenticated save path, even at the same revision.
   if (!strict && saveVersion() === stoppedAt) return Promise.resolve();
   stoppedAt = null;
  }
  pending ??= lock(saveWalk).finally(() => { pending = null; });
  if(!strict)return pending.catch(()=>{});
  if(!drain)return pending;
  // An autosave already in flight may contain the inventory before a purchase.
  return pending.then(()=>lock(async()=>{
   while(true){
    syncRevision();
    const player=JSON.parse(sessionStorage.getItem(playerKey)||'null');
    if(player?.code!==context.code)throw Error('character_not_owned');
    if(!context.request&&saveComparable(player)===saveComparable(context.snapshot.P))return;
    await saveWalk();
   }
  }));
 }

 async function reloadWalk({settledBattle=false}={}) {
  return lock(async () => {
   syncRevision();
   backup(JSON.parse(sessionStorage.getItem(playerKey)||'null'),'before-server-reload');
   const current=JSON.parse(sessionStorage.getItem(playerKey)||'null');
   if(!settledBattle&&(context.request||saveComparable(current)!==saveComparable(context.snapshot.P)))await saveWalk();
   const latest = await client.game('load', {code:context.code}, context.environment);
   const snapshot = JSON.parse(latest.data);
   const revision = Number(latest.accountSaveAt || latest.at);
   if (snapshot.P?.code !== context.code || !Number.isFinite(revision) || revision <= 0) throw Error('bad data');
   syncRevision();
   const local=JSON.parse(sessionStorage.getItem(playerKey)||'null');
   if(local?.code!==context.code)throw Error('character_not_owned');
   const changed=saveComparable(local)!==saveComparable(context.snapshot.P);
   if(changed&&!settledBattle)throw Error('unsaved_progress');
   if(settledBattle&&revision<context.revision)throw Error('stale_battle_save');
   // Regional battle rewards are already committed. Rebase independent local
   // changes onto that save without retrying a pre-battle write.
   if(changed)backup(local,'before-battle-result-rebase');
   const rebased=changed?mergeWalkPlayer(context.snapshot.P,local,snapshot.P,{preferRemote:true}).player:null;
   snapshot.P.gsAt = revision;
   delete snapshot.P.cpin;
   delete snapshot.P.walkId;
   context.revision = revision;
   context.snapshot = snapshot;
   context.reloadId = crypto.randomUUID();
   delete context.request;
   const player=rebased?{...rebased,gsAt:revision}:snapshot.P;
   sessionStorage.setItem(playerKey, JSON.stringify(player));
   sessionStorage.setItem(contextKey, JSON.stringify(context));
   stoppedAt = null;
   return player;
  });
 }

 let appearanceKey='', appearanceAt=0, nextAppearanceAttempt=0, appearancePending=null;
 async function heartbeat(scene, position, moving, running) {
  const rows=await client.request('/rest/v1/rpc/sb_walk_heartbeat', {
   p_env: context.environment, p_code: context.code, p_scene: scene,
   p_x: position.x, p_y: position.y, p_direction: position.dir || 0,
   p_moving: !!moving, p_running: !!running
  }, await client.sessions.token());
  const p=JSON.parse(sessionStorage.getItem(playerKey)||'null');
  const signature=JSON.stringify([p?.walkFusion||null,p?.entitlements,p?.carried,p?.party,p?.pets?.map(v=>[v.uid,v.sp])]);
  if(!appearancePending&&Date.now()>=nextAppearanceAttempt&&(signature!==appearanceKey||Date.now()-appearanceAt>60000)){
   appearancePending=(async()=>{
    // Appearance is validated against server ownership independently of full-save revisions.
    // A save conflict must not prevent owned cosmetic forms from reaching other players.
    const result=await client.request('/rest/v1/rpc/sb_walk_appearance',{p_env:context.environment,p_code:context.code,p_fusion:p?.walkFusion||null},await client.sessions.token());
    if((result?.walkFusion||null)!==(p?.walkFusion||null)){nextAppearanceAttempt=Date.now()+3000;return;}
    appearanceKey=signature;appearanceAt=Date.now();nextAppearanceAttempt=0;
   })().catch(error=>{console.warn('Appearance sync failed',error.code||error.message);nextAppearanceAttempt=Date.now()+10000;}).finally(()=>{appearancePending=null;});
  }
  return rows;
 }

 const walkRanks=context.environment==='live'?async (scene,ids)=>client.request(
  '/rest/v1/rpc/sb_colosseum_walk_ratings',
  {p_code:context.code,p_scene:scene,p_peer_ids:ids},await client.sessions.token()
 ):null;

 async function invitations(action, {target = null, invite = null} = {}) {
  return client.request('/rest/v1/rpc/sb_dungeon_invitation', {
   p_env: context.environment, p_code: context.code, p_action: action,
   p_target: target, p_invite: invite
  }, await client.sessions.token());
 }

 const colosseumRankMail=context.environment==='live'?async id=>{
  syncRevision();
  return client.request('/rest/v1/rpc/sb_colosseum_rank_mail',{p_read:id},await client.sessions.token());
 }:null;
 const dismissedMail=async(ids=[])=>{
  syncRevision();
  return client.request('/rest/v1/rpc/sb_walk_mail_dismiss',{
   p_env:context.environment,p_code:context.code,p_ids:ids,
  },await client.sessions.token());
 };
 const send = (action, extra) => client.game(action, {...extra, code: context.code}, context.environment);
 async function island(action, {country,visitId,resumeOnly}){
  return lock(async()=>{
   syncRevision();
   let pending=context.islandRequest;
   if(pending&&(pending.action!==action||pending.country!==country||pending.visitId!==visitId))
    throw Error('island_transaction_pending');
   if(!pending){
    await saveWalk();
    pending={action,country,visitId,resumeOnly,expectedSaveAt:context.revision,_sbRequest:crypto.randomUUID()};
    context.islandRequest=pending;
    sessionStorage.setItem(contextKey,JSON.stringify(context));
   }
   const clear=()=>{delete context.islandRequest;sessionStorage.setItem(contextKey,JSON.stringify(context));};
   let result;
   try{
    const {action,...packet}=pending;
    result=await send(action,packet);
   }catch(error){
    const code=error.code||error.message;
    if(['save_conflict','island_fare','island_bad_country','island_resume_missing','island_visit_missing','island_character_unavailable','island_boss_incomplete'].includes(code))clear();
    throw error;
   }
   const snapshot=JSON.parse(result.data),revision=Number(result.accountSaveAt||result.at);
   if(snapshot.P?.code!==context.code||!Number.isFinite(revision)||revision<=0)throw Error('bad data');
   if(revision>=context.revision){
    snapshot.P.gsAt=revision;
    delete snapshot.P.cpin;delete snapshot.P.walkId;
    context.snapshot=snapshot;context.revision=revision;
    sessionStorage.setItem(playerKey,JSON.stringify(snapshot.P));
    if(context.owner){
     try{(accountStorage??localStorage).setItem('soulbeast_account_save_v1:'+context.environment+':'+context.owner+':'+context.code,JSON.stringify(snapshot));}catch{}
    }
   }
   clear();
   status('saved');
   return {player:JSON.parse(sessionStorage.getItem(playerKey)),outcome:result.outcome,already:result.already};
  });
 }
 const statResetPending = () => {
  syncRevision();
  return !!context.statResetRequest;
 };
 async function buyStatReset() {
  return lock(async () => {
   syncRevision();
   let request=context.statResetRequest;
   if(!request){
    await saveWalk();
    request={item:'statReset',expectedSaveAt:context.revision,_sbRequest:crypto.randomUUID()};
    context.statResetRequest=request;
    sessionStorage.setItem(contextKey,JSON.stringify(context));
   }
   const clear=()=>{
    syncRevision();
    delete context.statResetRequest;
    sessionStorage.setItem(contextKey,JSON.stringify(context));
   };
   let result;
   try{result=await send('walk_coupon_buy',request);}
   catch(error){
    if(['save_conflict','no allocated stat points','not enough coupons','bad stat points','invalid_coupon_item','finish other battle'].includes(error.code||error.message))clear();
    throw error;
   }
   syncRevision();
   const snapshot=JSON.parse(result.data),revision=Number(result.accountSaveAt);
   if(snapshot.P?.code!==context.code||!Number.isFinite(revision)||revision<=0)throw Error('bad data');
   if(revision>context.revision){
    const current=JSON.parse(sessionStorage.getItem(playerKey)||'null');
    if(current?.code!==context.code)throw Error('character_not_owned');
    const base=context.snapshot.P;
    const changedStats=current.free!==base.free||JSON.stringify(canonical(current.pts))!==JSON.stringify(canonical(base.pts));
    const merged=mergeWalkPlayer(base,changedStats?{...current,pts:base.pts,free:base.free}:current,snapshot.P);
    if(changedStats||!merged.ok){
     backup(current,'stat-reset-conflict');
     delete context.request;
    }
    const player={...(merged.ok?merged.player:snapshot.P),gsAt:revision};
    const cleanSnapshot={...snapshot,P:{...snapshot.P,gsAt:revision}};
    context.snapshot=cleanSnapshot;
    context.revision=revision;
    sessionStorage.setItem(playerKey,JSON.stringify(player));
    if(context.owner){
     try{(accountStorage??localStorage).setItem('soulbeast_account_save_v1:'+context.environment+':'+context.owner+':'+context.code,JSON.stringify(cleanSnapshot));}catch{}
    }
    result.recoveryConflict=changedStats||!merged.ok;
   }
   delete context.statResetRequest;
   sessionStorage.setItem(contextKey,JSON.stringify(context));
   status('saved');
   return result;
  });
 }
 const social = (action, extra = {}) => {
  const draw = action === 'gacha_draw';
  const towerMutation = action.startsWith('tower_') && action !== 'tower_status';
  if (!draw && !towerMutation) return send(action, extra);
  return lock(async () => {
   if (draw) syncRevision();
   else await saveWalk();
   const result = await send(action, extra);
   if (draw) {
    syncRevision();
    const snapshot = JSON.parse(result.data);
    const revision = Number(result.accountSaveAt);
    if (snapshot.P?.code !== context.code || !Number.isFinite(revision) || revision <= 0) throw Error('bad data');
    if (revision < context.revision) throw Error('gacha stale');
    const current = JSON.parse(sessionStorage.getItem(playerKey)||'null');
    if (current?.code !== context.code) throw Error('character_not_owned');
    const merged = mergeWalkPlayer(context.snapshot.P, current, snapshot.P);
    if (!merged.ok) {
     backup(current,'gacha-recovery-conflict');
     throw Error('save_conflict');
    }
    const player = {...merged.player, gsAt:revision};
    context.snapshot = snapshot;
    sessionStorage.setItem(playerKey, JSON.stringify(player));
    result.data = JSON.stringify({...snapshot,P:player});
   }
   if (result.accountSaveAt) {
    context.revision = result.accountSaveAt;
    sessionStorage.setItem(contextKey, JSON.stringify(context));
   }
   return result;
  });
 };
 let nextDirectoryRefresh=0, hintUnavailableUntil=0;
 async function pollWalkChallenge(){
  // Refresh occasionally even without invitations so legacy directory maintenance still runs.
  if(Date.now()<nextDirectoryRefresh&&Date.now()>=hintUnavailableUntil){
   try{
    const active=await client.request('/rest/v1/rpc/sb_walk_has_challenge',{
     p_env:context.environment,p_code:context.code
    },await client.sessions.token());
    if(active===false)return null;
   }catch(error){
    if(error.code!=='PGRST202'&&error.status!==404)throw error;
    hintUnavailableUntil=Date.now()+60000;
   }
  }
  const view=await social('social_sync');
  if(view?.ok)nextDirectoryRefresh=Date.now()+120000;
  return view;
 }
 const socialTarget = async peer => client.request('/rest/v1/rpc/sb_walk_social_target', {
  p_env: context.environment, p_code: context.code, p_peer: peer
 }, await client.sessions.token());
 const walkRealtimeTest = context.environment==='live' || (context.environment==='test' && new URLSearchParams(location.search).get('realtimeWalk')==='1');
 const openWalkRealtime = async () => {
  const {connectWalkRealtime}=await import('./walk-realtime-test.mjs?v=smooth-turn-2');
  return connectWalkRealtime({...accountRealtimeConfig,environment:context.environment,token:()=>client.sessions.token(),
   companion:()=>window.CompanionFollowers?.first(window.walkPresence?.player())||null,
   identity:async()=>client.request('/rest/v1/rpc/'+(context.environment==='live'?'sb_walk_live_identity':'sb_walk_test_identity'),{p_code:context.code},await client.sessions.token())
  });
 };
 const territoryOwners=async()=>{
  syncRevision();
  const owners=await client.request('/rest/v1/rpc/sb_walk_territory_owners',{p_env:context.environment,p_code:context.code},await client.sessions.token());
  syncRevision();
  return owners;
 };
 return {territoryOwners,flush, reloadWalk, heartbeat, walkRanks, invitations, island, social, socialTarget, pollWalkChallenge, walkRealtimeTest, openWalkRealtime, colosseumRankMail, dismissedMail, buyStatReset, statResetPending};
}

export function mountDungeonInvitations(connection, peers) {
 const button = document.createElement('button');
 button.textContent = 'ทีมดันเจี้ยน';
 button.style.cssText = 'position:fixed;bottom:calc(var(--walk-bottom, 0px) + 14px);right:58px;z-index:90;transform:scale(.5);transform-origin:right bottom;padding:9px;color:#fff0be;background:#162d3c;border:1px solid #b89860;border-radius:8px';
 const dialog = document.createElement('dialog');
 dialog.style.cssText = 'width:min(90vw,420px);max-height:75vh;overflow:auto;color:#eee1be;background:#102633;border:1px solid #bd9e65;border-radius:12px;padding:16px';
 document.body.append(button, dialog);
 let loading = false;
 function add(label, action) {
  const control = document.createElement('button');
  control.type = 'button';
  control.textContent = label;
  control.style.cssText = 'display:block;margin:8px 0;padding:8px;background:#213f50;color:#fff0be;border:1px solid #b89860;border-radius:6px';
  control.onclick = action;
  dialog.append(control);
 }
 async function update(action, args) {
  if (loading) return;
  loading = true;
  dialog.textContent = 'กำลังโหลดทีม…';
  try {
   if (action) await connection.invitations(action, args);
   const list = await connection.invitations('list');
   dialog.textContent = 'ทีมดันเจี้ยนออนไลน์';
   add('ปิด', () => dialog.close());
   add('ตรวจคำเชิญ', () => update());
   for (const invitation of list) {
    const invite = invitation.id;
    if (invitation.state === 'accepted') {
     add('เข้าห้องดันเจี้ยนกับทีม', async () => {
      await connection.flush();
      sessionStorage.setItem('soulbeast-online-dungeon-v1', invite);
      sessionStorage.removeItem('soulbeast-dungeon-party-v1');
      location.assign(new URL('../tools/labyrinth-demo/index.html?arrival=entrance', import.meta.url));
     });
     add('ออกจากทีม', () => update('leave', {invite}));
    } else if (invitation.incoming) {
     add('ตอบรับคำชวนจาก ' + invitation.host_name, () => update('accept', {invite}));
     add('ปฏิเสธคำชวน', () => update('decline', {invite}));
    } else {
     const status = document.createElement('p');
     status.textContent = 'รออีกฝ่ายตอบรับ';
     dialog.append(status);
    }
   }
   for (const peer of peers.values()) {
    if (peer.player?.id) add('ชวน ' + peer.player.name, () => update('invite', {target: peer.player.id}));
   }
  } catch (error) {
   dialog.textContent = 'เชื่อมต่อทีมไม่ได้ กรุณาลองใหม่';
   add('ลองใหม่', () => update());
   add('ปิด', () => dialog.close());
  } finally {
   loading = false;
  }
 }
 button.onclick = () => { if (!dialog.open) dialog.showModal(); update(); };
}
