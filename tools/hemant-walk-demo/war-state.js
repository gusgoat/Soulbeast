(function(scope){'use strict';
const playerKey='soulbeast-walk-preview-player-v1',warKey='soulbeast-walk-war-view-v1';
function read(key){try{return JSON.parse(sessionStorage.getItem(key)||'null')}catch{return null}}
function playerCountry(){
 const player=read(playerKey),id=player?.country;if(['blue','green','red'].includes(id))return id;
 // Old test fixtures have no permanent country. Use their navigation context only;
 // do not assign a country to the character or change live/local character rules.
 const online=read('soulbeast-online-walk-v1');
 return online?.environment==='test'&&online.owner&&player?.code&&online.code===player.code&&online.snapshot?.P?.code===player.code&&['blue','green','red'].includes(online.navigationCountry)?online.navigationCountry:null;
}
let following=false,locations=null,refreshOwners;
function watchOwners(load){
 if(following)return;
 following=true;
 let pending=false,again=false,timer,delay=8000;
 async function refresh(){
  clearTimeout(timer);
  if(document.hidden)return;
  if(pending){again=true;return;}
  pending=true;
  try{
   const owners=await load();
   if(!again&&owners&&typeof owners==='object'&&!Array.isArray(owners)){
    locations=Object.fromEntries(Object.entries(owners).map(([id,owner])=>[id,{id,owner}]));
    delay=8000;
   }
  }catch{delay=Math.min(60000,delay*2);}
  finally{
   pending=false;
   const next=again?0:delay;again=false;
   if(!document.hidden)timer=setTimeout(refresh,next);
  }
 }
 refreshOwners=refresh;
 document.addEventListener('visibilitychange',refresh);
 for(const event of ['pageshow','online','focus'])scope.addEventListener(event,refresh);
 scope.addEventListener('message',e=>{
  if(e.origin===location.origin&&e.data?.type==='walk-war-updated'&&e.source===document.querySelector('#regionMenu,#townMenu,#menuFrame')?.contentWindow)refresh();
 });
 refresh();
}
let cachedView;
function localView(){return cachedView===undefined?(cachedView=read(warKey)):cachedView;}
scope.addEventListener?.('storage',e=>{if(!e.key||e.key===warKey)cachedView=undefined;});
function owner(id){if(following)return locations?(locations[id]?.owner||id.split('-')[0]):null;return localView()?.map?.locations?.find(n=>n.id===id)?.owner||id.split('-')[0]}
function canEnter(id){return !!playerCountry()&&owner(id)===playerCountry()}
function requirement(id){const view=following?null:localView(),top=scope.walkWarTopology;if(top){const current=following?(locations||{}):Object.fromEntries((view?.map?.locations||[]).map(n=>[n.id,n]));return top.attackRequirement({locations:current},playerCountry(),id)}const cached=view?.map?.locations?.find(n=>n.id===id);return cached?.attack||{allowed:false,connected:false,held:0,required:id.includes('-village-')?0:2,total:4}}
const visitKey='soulbeast-war-visit-v1',identity=p=>p?.walkId||p?.code||p?.name+'|'+p?.cls;
function beginVisit(source,target){const token=crypto.randomUUID();sessionStorage.setItem(visitKey,JSON.stringify({token,source,target,player:identity(read(playerKey))}));return token}
function visit(token){const v=read(visitKey);return v&&v.token===token&&v.player===identity(read(playerKey))?v:null}
function endVisit(){sessionStorage.removeItem(visitKey)}

function status(){return read(warKey)}
function update(view){if(!view?.countryWarVersion)return;cachedView=view;sessionStorage.setItem(warKey,JSON.stringify(view));const p=read(playerKey);if(p?.walkId)try{localStorage.setItem('soulbeast-walk-war-save:'+p.walkId,JSON.stringify({view:sessionStorage.getItem(warKey),workbook:sessionStorage.getItem('soulbeast-walk-war-workbook-v1')}))}catch{}}
scope.walkWar={watchOwners,refreshOwners:()=>refreshOwners?.(),playerCountry,owner,canEnter,requirement,status,update,beginVisit,visit,endVisit};
})(typeof window==='undefined'?globalThis:window);
