'use strict';
function createRegionalLoot(options){
 const dungeon=options.get('dungeon'),roomId=options.get('room');
 const ctx=JSON.parse(sessionStorage.getItem('soulbeast-online-walk-v1')||'null');
 const runKey=['regional-loot-run',ctx?.environment,ctx?.code,dungeon].join(':');
 let run=roomId||sessionStorage.getItem(runKey);
 if(!run){run=crypto.randomUUID();sessionStorage.setItem(runKey,run)}
 const storageKey='soulbeast-walk-preview-player-v1';
 const cache=new Set();
 let connection;
 function chest(room,target){
  const site=room.site,plan=room.plan||site.plan,index=room.index??site.index;
  const isBoss=site?.group==='boss',key=dungeon+'-'+(index+1);
  const id=site?site.group+(site.camp||''):'field-'+target.x+'-'+target.y;
  return {key,id,permanent:isBoss,big:isBoss||site?.outcome==='sentry',token:key+'/'+id,
   floor:plan.level<=15?1:plan.level<=29?3:plan.level<=44?5:7,level:plan.level};
 }
 const initial=JSON.parse(sessionStorage.getItem(storageKey)||'null');
 for(const [key,f] of Object.entries(initial?.regionalDungeonLoot||{})){
  for(const id of Object.keys(f.run===run?f.opened||{}:{}))cache.add(key+'/'+id);
  if(f.boss)cache.add(key+'/boss');
 }
 function matches(room,target){return !!room&&!!target&&(room.regional&&['atlasChest','chest'].includes(target.kind)||room.regionalInterior&&room.chest===target)}
 return {matches,end(){if(!roomId)sessionStorage.removeItem(runKey)},
  opened(room,target){return cache.has(chest(room,target).token)},
  open(room,target){
   if(!matches(room,target)||room.regionalInterior&&room.progress.hp>0)return {reason:'locked'};
   const p=JSON.parse(sessionStorage.getItem(storageKey)||'null');
   if(!p||ctx&&ctx.code!==p.code)return {reason:'no_player'};
   const c=chest(room,target),records=p.regionalDungeonLoot??={},f=records[c.key]??={};
   if(f.run!==run){f.run=run;f.opened={}}
   if(f.opened[c.id]||c.permanent&&f.boss){cache.add(c.token);return {reason:'opened'}}
   const reward=MineState.award(p,c,DungeonLootCatalog,{floor:c.floor,bossLevel:c.level});
   if(!reward.ok)return reward;
   f.opened[c.id]=reward;if(c.permanent)f.boss=reward;
   sessionStorage.setItem(storageKey,JSON.stringify(p));cache.add(c.token);return reward;
  },
  sync(hint){
   if(!ctx)return;
   connection??=import('../../../client/online-walk.mjs?v=revision-retry-1').then(m=>m.connectOnlineWalk());
   connection.then(c=>c.flush(true)).catch(()=>hint('เก็บรางวัลในเครื่องแล้ว · รอซิงก์ตัวละคร'));
  }
 };
}
