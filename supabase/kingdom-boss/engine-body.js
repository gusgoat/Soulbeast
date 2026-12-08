/* Injected into the authoritative account engine by install-engine.py. */
const kbPool=Object.entries(SP).filter(([,s])=>s.rare&&!s.legendary&&!s.solar).map(([id])=>({id,rare:true}));
const kbPoints=__KINGDOM_BOSS_POINTS__;
function kbSummary(s){
 const beast=SP[s.species],winner=s.winnerName;
 return {id:String(s.start),start:s.start,end:s.end,country:s.country,species:s.species,name:beast?.n||s.species,
  level:s.level,status:s.status,position:s.position,home:s.home,idleSince:s.idleSince??s.start,
  motion:s.chase?.returning?'return':s.chase?'chase':'patrol',motionAt:s.lastTick,contactProtocol:1,
  hp:s.hp,maxHP:s.stats.hp,...(winner?{winner}:{}),rev:s.rev};
}
function kbState(now,testing){
 const w=kingdomBossWindow(now,testing),last=guildRead_('kb:current');
 const old=last&&guildRead_(last.id);
 if(old&&old.status==='active'&&now<old.end)return old; // keep in-flight rounds when the schedule changes
 if(old?.status==='active'){kingdomBossExpire(old,now);guildWrite_(old.id,old);guildWrite_('kb:public',kbSummary(old));}
 if(!w)return old||null;
 const existing=guildRead_(w.id);if(existing)return existing;
 const s=kingdomBossSpawn(now,{testing,species:kbPool,points:kbPoints,baseStats:(sp,lv)=>calcPet({sp,lv,form:formFor(sp,lv),pts:{}})});
 // Terminal results and reward letters have separate durable records. Keep only
 // the current round's large battle data in the workbook snapshot.
 const sheet=sheet_('GuildState',GUILD_HEAD),rows=sheet.getDataRange().getValues();
 for(let i=rows.length-1;i>0;i--)if(/^kb:\d+$/.test(rows[i][0]))sheet.deleteRow(i+1);
 guildWrite_(s.id,s);guildWrite_('kb:current',{id:s.id});guildWrite_('kb:public',kbSummary(s));return s;
}
function kbBoss(s){
 const boss=wildUnit(s.species,s.level,0,false);
 Object.assign(boss,{boss:true,bossAura:true,noseal:true,kingdomBoss:true,owner:-1,st:{...s.stats},hp:s.hp,mp:s.mp});
 boss.skills=boss.skills.filter(k=>!SK[k]?.summon&&!SK[k]?.seal);return boss;
}
function kbHexSnapshot(board){
 const state={};
 for(const k of ['units','order','round','cursor','scene','props','terrainRolled','terrainVersion','teamLimit','spent','afterSkill','bonusSteps','winner','justHid','tauntSequence'])if(board[k]!==undefined)state[k]=board[k];
 return JSON.parse(JSON.stringify(state,(_,v)=>v instanceof Set?[...v]:v));
}
function kbInitHex(s,f,profiles){
 const H=f.kind==='pvp'?duelLab:kingdomBossRules(),rosters=[f.battle.allies,f.battle.enemies];
 const teams=rosters.map((team,side)=>{
  const profile=profiles[side],keys=team.map(n=>n.cls?'hero':String(n.uid)),layout=hexFormation(1,profile?.hexFormations,keys);
  return team.map((n,i)=>({id:duelRosterArt(H,n,profile?.gender),level:n.lv,
   start:[layout[keys[i]].depth,H.firstRow+layout[keys[i]].row],owner:profile&&i?0:-1,reserve:[]}));
 });
 const state=H.create('custom',false,teams,u=>{
  const slot=Number(u.id.split('-').at(-1)),n=rosters[u.team][slot];
  duelApplyLiveProfile(H,u,n,n.kingdomBoss?1:undefined);
  Object.assign(u,{nativeId:n.id,name:n.name,duelSeat:u.team,types:n.types||[],stab:n.stab||[],atkType:n.atkType,
   bag:{},reserve:[],coins:profiles[u.team]?.gold||0,partySlot:{seat:0,slot,first:H.firstRow,last:H.firstRow+H.rows-1}});
  if(n.kingdomBoss){
   u.kingdomBoss=true;u.hp=s.hp;u.mp=s.mp;
   u.kit=u.kit.filter(id=>!H.skills[id]?.raw?.summon&&!H.skills[id]?.raw?.seal);
  }else{n.st={...n.st,hp:u.max,mp:u.maxMp};n.hp=u.hp;n.mp=u.mp;}
 });
 if(f.kind==='boss'){
  const boss=state.units.find(u=>u.kingdomBoss);boss.size=3;
  boss.pos=H.cells.filter(p=>H.footprint(boss,p).every(c=>H.inside(c)&&!state.units.some(u=>!u.team&&H.key(u.pos)===H.key(c)))).sort((a,b)=>H.distance(a,boss.pos)-H.distance(b,boss.pos))[0];
 }
 H.placeObstacles(state);f.hex={rules:'lab-v1',revision:0,state:duelSnapshot(state)};
}
function kbLabTurn(s,f,now){
 const H=f.kind==='pvp'?duelLab:kingdomBossRules(),x=f.hex,state=x.state,b=f.battle,actor=H.current(state),boss=state.units.find(u=>u.kingdomBoss);
 if(boss){
  boss.hp=s.hp;boss.mp=s.mp;boss.status={};
  if(actor===boss&&f.bossPowerRound!==state.round){
   f.bossPowerRound=state.round;
   const factor=1+.1*++f.bossPowerTurns,n=b.enemies[0];
   for(const k of ['patk','matk','pdef','mdef'])n.st[k]=Math.round(s.stats[k]*factor);
   boss.strength=Math.max(.2,Math.max(n.st.patk,n.st.matk)/48);
   boss.defense=1+(n.st.pdef+n.st.mdef)/320;
  }
 }
 duelStep(f,null,H);
 return kbSettleHex(s,f,now,x.state,actor,x.state.units.find(u=>u.kingdomBoss));
}
function kbHexTurn(s,f,now){
 if(f.hex.rules==='lab-v1')return kbLabTurn(s,f,now);
 const b=f.battle,x=f.hex,run=openEncounter({...f.hexInput,seed:(f.hexInput.seed+Math.imul(x.revision+1,2654435761))>>>0});
 const {state,H}=run;Object.assign(state,x.state);
 for(const u of state.units)for(const k of ['usedOnce','attackers','previousAttackers'])if(u[k])u[k]=new Set(u[k]);
 state.blocked=new Map();for(const prop of state.props)for(const p of prop.parts)state.blocked.set(H.key(p),prop);
 const boss=f.kind==='boss'?state.units.find(u=>u.nativeId===b.enemies[0].id):null;
 if(boss){
  boss.hp=s.hp;boss.mp=s.mp;boss.status={};
  if(H.current(state)===boss){
   const factor=1+.1*++f.bossPowerTurns,n=b.enemies[0];
   for(const k of ['patk','matk','pdef','mdef'])n.st[k]=Math.round(s.stats[k]*factor);
   boss.strength=Math.max(.2,Math.max(n.st.patk,n.st.matk)/48);
   boss.defense=1+(n.st.pdef+n.st.mdef)/320;
  }
 }
 const {actor,path,action,before}=run.step();
 x.revision++;x.event={revision:x.revision,actor:actor.id,from:before,path,action:action?{id:action.id,actor:actor.id,target:action.target,point:action.point,hits:action.hits,dodges:action.dodges,damageEvents:action.damageEvents,
  area:action.areaImpact?{area:[...action.areaImpact.area],targets:action.areaImpact.targets.map(v=>v.id)}:null}:null};
 x.state=kbHexSnapshot(state);
 return kbSettleHex(s,f,now,x.state,actor,boss&&x.state.units.find(u=>u.id===boss.id));
}
function kbSettleHex(s,f,now,state,actor,boss){
 const b=f.battle,x=f.hex;
 for(const u of state.units){const n=[...b.allies,...b.enemies].find(v=>v.id===u.nativeId);if(n){n.hp=u.hp;n.mp=u.mp;}}
 b.turns=x.revision;b.round=state.round;b.cur=actor.nativeId;b.effects=[{k:'hex'}];f.touched=now;f.nextAt=now+450;
 if(boss){
  kingdomBossResolve(s,f.id,f.turn,{damage:Math.max(0,s.hp-boss.hp),mp:boss.mp,defeated:state.winner===1,left:b.turns>=180},now,{dropPart:s.species+'|0'});
  b.enemies[0].hp=boss.hp=s.hp;b.enemies[0].mp=boss.mp=s.mp;
 }else if(state.winner!==null||b.turns>=120){
  f.loser=state.winner===0?f.members[1]:state.winner===1?f.members[0]:null;
  kingdomBossResolve(s,f.id,f.turn,{loser:f.loser,draw:!f.loser},now);
 }else f.turn++;
 if(s.status==='defeated')kbFinish(s,now);
 return true;
}
function kbStart(s,f){
 const profiles=f.members.map(code=>campRaw_(code).P);
 const teams=profiles.map((profile,seat)=>pvpTeam_(profile,seat,'world').team);
 if(f.kind==='pvp')teams[1].forEach(u=>u.side='enemy');
 f.battle={kind:'kingdomBoss',allies:teams[0],enemies:f.kind==='boss'?[kbBoss(s)]:teams[1],round:1,turns:0,queue:[],cur:null,log:[],fx:[],effects:[]};
 f.nextAt=f.started;f.touched=f.started;
 if(f.kind==='boss')f.bossPowerTurns=0;
 kbInitHex(s,f,profiles);
}
function kbFinish(s,now){
 if(s.status!=='defeated')return;
 s.winnerName=campRaw_(s.killer).P.name;
 for(const [code,letter] of Object.entries(s.letters)){
  const key='cw:mail:'+code+':kingdom-boss:'+s.start;
  if(!guildRead_(key))guildWrite_(key,{...letter,id:key,code,at:now,slot:s.start,kind:'kingdomBoss',from:'กิจกรรมบอสอาณาจักร',
    subject:'รางวัลปราบ '+(SP[s.species]?.n||s.species),read:false,delivered:false,country:s.participants[code]});
 }
}
function kbAdvance(s,f,now){
 if(!f.battle||f.status!=='active'||now<f.nextAt)return false;
 if(f.hex)return kbHexTurn(s,f,now);
 const b=f.battle;S={P:{gold:0},battle:b};
 const boss=f.kind==='boss'?b.enemies[0]:null;
 if(boss){boss.hp=s.hp;boss.mp=s.mp;boss.status={};boss.dots=[];boss.buffs=[];}
 const alive=xs=>xs.some(u=>u.hp>0);
 if(!b.queue.length){if(b.turns)b.round++;b.queue=[...b.allies,...b.enemies].filter(u=>u.hp>0).sort((a,z)=>eff(z,'spd')-eff(a,'spd')).map(u=>u.id);}
 let u;while(b.queue.length&&!u){const next=uById(b.queue.shift());if(next?.hp>0)u=next;}
 b.fx=[];b.effects=[];
 if(u){
  b.cur=u.id;
  if(u===boss){
   f.bossPowerTurns=(f.bossPowerTurns??0)+1;
   const bonus=10*f.bossPowerTurns;
   for(const stat of ['patk','matk','pdef','mdef'])boss.st[stat]=Math.round(s.stats[stat]*(100+bonus)/100);
   b.log.push(boss.name+' เพิ่มพลังโจมตีและป้องกันเป็น +'+bonus+'%');
  }
  if(!turnStart(u)){
   const move=pvpAutoChoice_(u);
   if(!act(u,move.id,move.target,move.friend))act(u,'rest',null,u);
  }
  b.turns++;
 }
 b.log=b.log.slice(-12);f.nextAt=now+450;f.touched=now;
 if(boss){
  kingdomBossResolve(s,f.id,f.turn,{damage:Math.max(0,s.hp-boss.hp),mp:boss.mp,defeated:!alive(b.allies),left:b.turns>=180},now,{dropPart:s.species+'|0'});
  boss.hp=s.hp;boss.mp=s.mp;
 }else if(!alive(b.allies)||!alive(b.enemies)||b.turns>=120){
  const loser=alive(b.allies)===alive(b.enemies)?null:f.members[alive(b.allies)?1:0];
  f.loser=loser;kingdomBossResolve(s,f.id,f.turn,{loser,draw:!loser},now);
 }else f.turn++;
 if(s.status==='defeated')kbFinish(s,now);
 return true;
}
function kbView(s,code,requestedFight=null){
 const summary=kbSummary(s),p=s.players[code],f=s.fights[p?.fight||p?.lastFight];
 if(!f||(requestedFight===null?f.status!=='active':f.id!==requestedFight)){
  const contact=requestedFight===null&&s.status==='active'?p?.contact:null;
  return {event:summary,fight:null,...(contact?{contact:{id:contact.id,kind:contact.kind,position:contact.position}}:{})};
 }
 const seat=f.members.indexOf(code);if(seat<0)return {event:summary,fight:null};
 const battle=structuredClone(f.battle);
 const hex=f.hex?.rules==='lab-v1'?duelSideView(f,seat):f.hex&&structuredClone(f.hex);
 if(hex&&f.kind==='boss'){const boss=hex.state.units.find(u=>u.nativeId===battle.enemies[0].id);boss.hp=s.hp;boss.mp=s.mp;}
 if(f.kind==='boss'){battle.enemies[0].hp=s.hp;battle.enemies[0].mp=s.mp;}
 if(seat===1)[battle.allies,battle.enemies]=[battle.enemies,battle.allies];
 if(seat===1){battle.allies.forEach(u=>u.side='ally');battle.enemies.forEach(u=>u.side='enemy');}
 return {event:summary,respawn:p.respawn||null,hospital:!!p.hospital,
  fight:{id:f.id,kind:f.kind,status:f.status,turn:f.turn,battle,...(hex?{hex,seat}:{}),
   result:f.status==='won'||(f.loser&&f.loser!==code)?'win':p.respawn?'lose':f.status==='expired'?'expired':'ended',reward:!!s.letters[code]}};
}
function kbCleanup(s,now){
 for(const f of Object.values(s.fights))if(f.status==='active'&&now-f.touched>180000){
  f.status='ended';for(const code of f.members){const p=s.players[code];if(p?.fight===f.id){p.fight=null;p.lastFight=f.id;}}
 }
 for(const [id,f] of Object.entries(s.fights))if(f.status!=='active'&&now-f.touched>300000)delete s.fights[id];
 for(const [id,p] of Object.entries(s.players))if(!p.fight&&!p.respawn&&now-p.seen>300000)delete s.players[id];
}
function kbDispatch(d){
 try{
  const now=Date.now(),testing=d._kbTesting===true;
  if(d.action==='kingdom_boss_tick'){
   if(d._kbInternal!==true)return {ok:false,error:'account_action_not_supported'};
   const s=kbState(now,testing);return {ok:true,event:s?kbSummary(s):null};
  }
  // The gateway has already checked the character owner and the service has
  // verified the PIN from the same snapshot. Avoid the write-heavy load path.
  const code=code_(d.code),P=campRaw_(code).P,nation=cwMember(code)?.country||P.country;
  communityAllowed_(code);if(!KB_COUNTRIES.includes(nation))pvpFail_('country required');
  const s=kbState(now,testing);if(!s)return {ok:true,event:null,fight:null};
  if(d.round!==String(s.start))return {ok:true,event:kbSummary(s),fight:null};
 if(d.action==='kingdom_boss_move')kbCleanup(s,now);
 const p=s.players[code],current=s.fights[p?.fight];
  let changed=false;
 const wasMoving=!!s.chase;
  if(d.action==='kingdom_boss_move'&&s.status==='active'){
   if(d.confirmContact!=null){
    if(!current&&p?.contact?.id===d.confirmContact){
     const sheet=sheet_(SV_SHEET,SV_HEAD),row=findRow_(sheet,code);
     const savedAt=new Date(sheet.getRange(row,6,1,1).getValues()[0][0]).getTime();
     if(!Number.isFinite(savedAt)||savedAt<=0||d.expectedSaveAt!==savedAt)pvpFail_('save_conflict');
     const f=kingdomBossConfirmContact(s,code,d.confirmContact,now);
     if(f)kbStart(s,f);
     changed=true;
    }
   }else{
    const x=Number(d.x),y=Number(d.y),map=String(d.map||'');
    if(map!==s.country||!Number.isFinite(x)||!Number.isFinite(y)||x<0||y<0||x>50000||y>50000||
       Math.min(Math.hypot(x-s.home.x,(y-s.home.y)*.64),Math.hypot(x-s.position.x,(y-s.position.y)*.64))>650)pvpFail_('bad position');
    if(p&&!p.respawn&&now-p.seen<=3000&&Math.hypot(x-p.x,(y-p.y)*.64)>110+430*(now-p.seen)/1000)pvpFail_('position too far');
    if(!current){
     const f=kingdomBossMove(s,{id:code,country:nation},{country:map,x,y,running:d.running===true},now,{deferFight:d.deferFight===true});
     if(f)kbStart(s,f);
     changed=true;
    }
   }
  }else if(d.action==='kingdom_boss_poll'&&s.status==='active'){
   if(current?.id===d.fight&&current.turn===d.turn)changed=kbAdvance(s,current,now);
  }else if(d.action==='kingdom_boss_leave'&&current?.id===d.fight&&current.status==='active'){
   current.touched=now;
   if(current.kind==='pvp'){current.loser=code;kingdomBossResolve(s,current.id,current.turn,{loser:code},now);}
   else kingdomBossResolve(s,current.id,current.turn,{left:true},now);
   changed=true;
  }
 if(changed){
  guildWrite_(s.id,s);
  if(d.action==='kingdom_boss_poll'||wasMoving||s.chase||!guildRead_('kb:public')?.home)guildWrite_('kb:public',kbSummary(s));
 }
 return {ok:true,...kbView(s,code,d.action==='kingdom_boss_move'?null:d.fight)};
 }catch(e){return {ok:false,error:e.message||String(e)};}
}
function kbApplyRewards(P,code){
 const letters=guildRows_('cw:mail:'+code+':kingdom-boss:');if(!letters.length)return;
 const applied=P.kingdomBossClaimed||(P.kingdomBossClaimed={});
 for(const l of letters){
  if(!l.delivered){
   const wallet=campState_(code);wallet.delta+=l.gold;campWrite_(wallet);
   communityCredit_(code,l.id,'kingdom-boss',l.coupons);l.delivered=true;guildWrite_(l.id,l);
  }
  if(applied[l.slot])continue;
  P.parts||={};if(l.part)P.parts[l.part]=(P.parts[l.part]||0)+1;
  if(l.pet){const previous=S;try{S={P:{uid:5000000000000+l.slot}};const pet=mkPet(l.pet.species,10);if(!P.pets?.some(p=>p.uid===pet.uid))gachaGrant(P,[{type:'pet',pet}]);}finally{S=previous;}}
  applied[l.slot]=true;
 }
 campAdjust_(P,campState_(code));
}
const kbLoadBase=loadGame_,kbSaveBase=saveGame_;
loadGame_=function(d){const r=JSON.parse(kbLoadBase(d).getContent());if(r.ok){const data=JSON.parse(r.data),code=code_(d.code);kbApplyRewards(data.P,code);r.account=campAccount_(code);r.data=JSON.stringify(data);}return json_(r);};
saveGame_=function(d){try{const data=JSON.parse(d.data||'{}'),code=code_(d.code);if(data.P)kbApplyRewards(data.P,code);return kbSaveBase({...d,data:JSON.stringify(data)});}catch(e){return json_({ok:false,error:e.message||String(e)});}};
