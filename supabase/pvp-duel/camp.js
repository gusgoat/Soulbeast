// Record authoritative changes, so watching a finished raid never rolls combat or settles it again.
function campFieldChanges(previous,current,skip){
 const changes=[];
 for(const k of new Set([...Object.keys(previous),...Object.keys(current)])){
  if(k===skip)continue;
  if(!Object.hasOwn(current,k))changes.push([k]);
  else if(JSON.stringify(previous[k])!==JSON.stringify(current[k]))changes.push([k,current[k]]);
 }
 return changes;
}
function campReplayFrame(before,after,event){
 const units=[];
 for(const [i,unit] of after.units.entries()){
  const prior=before.units[i];
  if(prior?.id!==unit.id)units.push([i,unit]);
  else{
   const changed=campFieldChanges(prior,unit);
   if(changed.length)units.push([i,changed]);
  }
 }
 return {event,units,count:after.units.length,state:campFieldChanges(before,after,'units')};
}
function warVital(value,oldMax,newMax,isHp){
 if(value<=0||oldMax<=0)return 0;
 return Math.min(newMax,Math.max(isHp?1:0,Math.round(value*newMax/oldMax)));
}
function settleWarVitals(room,initial,final){
 for(const n of [...room.battle.allies,...room.battle.enemies]){
  const start=initial.units.find(u=>u.nativeId===n.id),end=final.units.find(u=>u.nativeId===n.id);
  if(!end)continue;
  if(start.hp!==end.hp)n.hp=warVital(end.hp,end.max,n.st.hp,true);
  if(start.mp!==end.mp)n.mp=warVital(end.mp,end.maxMp,n.st.mp,false);
 }
}
function simulateAutoRaid(room,profiles){
 const war=room.battle.countryWar;
 const H=war?kingdomWarRules():room.guildWar?guildWarRules():campRules();
 duelStart(room,profiles,H);
 const initial=room.hex.state,frames=[];
 let before=initial;
 while(before.winner===null&&frames.length<(war?120:100)){
  room.hex.state=structuredClone(before);
  duelStep(room,null,H);
  const after=room.hex.state;
  frames.push(campReplayFrame(before,after,room.hex.event));
  before=after;
 }
 delete room.hex;
 room.hexReplay={rules:war?'kingdom-lab-v1':room.guildWar?'guild-lab-v1':'camp-lab-v1',initial,frames};
 if(war){settleWarVitals(room,initial,before);return before.winner??-1;}
 // Leave headroom for the winner, final log entry and storage timestamp before charging a raid.
 const savedBytes=new TextEncoder().encode(JSON.stringify(room)).length;
 if(4*Math.ceil((savedBytes+1024)/3)>(CHUNK-4)*5)pvpFail_('room too big');
 return before.winner??-1;
}
