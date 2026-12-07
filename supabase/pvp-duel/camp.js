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
function simulateAutoRaid(room,profiles){
 const H=room.guildWar?guildWarRules():campRules();
 duelStart(room,profiles,H);
 const initial=room.hex.state,frames=[];
 let before=initial;
 while(before.winner===null&&frames.length<100){
  room.hex.state=structuredClone(before);
  duelStep(room,null,H);
  const after=room.hex.state;
  frames.push(campReplayFrame(before,after,room.hex.event));
  before=after;
 }
 delete room.hex;
 room.hexReplay={rules:room.guildWar?'guild-lab-v1':'camp-lab-v1',initial,frames};
 // Leave headroom for the winner, final log entry and storage timestamp before charging a raid.
 const savedBytes=new TextEncoder().encode(JSON.stringify(room)).length;
 if(4*Math.ceil((savedBytes+1024)/3)>(CHUNK-4)*5)pvpFail_('room too big');
 return before.winner??-1;
}
