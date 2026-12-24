// The match server and each viewer replay the same sequence of arena decisions.
export function openColosseumLab(input,H,applyFighterProfile,commonBeastScale){
 if(input.version!==1)throw Error('Unknown colosseum replay');
 if(!H.setBoardRows&&input.boardRows===8)throw Error('Board update required');
 if(input.shotCover!==true&&H.legacyShotRules)H=H.legacyShotRules();
 H.setBoardRows?.(input.boardRows===8?8:6);
 H.areaVolleys?.(input.areaVolleys===true); // Recordings keep the skill form they were fought with.
 let seed=input.seed>>>0;
 const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const teams=input.sides.map(side=>{
  const rows=(H.startRows??6)/side.length, first=H.startRow??H.firstRow;
  let offset=0;
  return side.flatMap(({units,spots},seat)=>{
   const leader=offset;offset+=units.length;
   return units.map((raw,slot)=>({id:raw.art,level:raw.level,start:[spots[slot].depth,first+seat*rows+spots[slot].row],
    owner:slot&&units[0].hero?leader:-1,reserve:[],raw,partySlot:{seat,slot,first:first+seat*rows,last:first+(seat+1)*rows-1}}));
  });
 });
 const state=H.withRandom(random,()=>H.create('custom',false,teams,u=>{
  const {raw,partySlot}=teams[u.team][Number(u.id.split('-').at(-1))];
  const factor=raw.boss?1:commonBeastScale(u.tier,u.level);
  const stats=Object.fromEntries(Object.entries(raw.stats).map(([k,v])=>[k,Math.round(v*factor)]));
  const skills=raw.skills.map(id=>H.skills[id]?id:'original_'+id).filter(id=>H.skills[id]);
  applyFighterProfile(u,H.skills,{stats,autoSkills:raw.autoSkills,eq:raw.hero?{}:null,skills,passives:raw.passives,types:raw.types});
  Object.assign(u,{nativeId:raw.id,baseAura:raw.baseAura||0,partySlot,name:raw.name,stab:raw.stab,atkType:raw.atkType,types:raw.types,
   hp:vital(raw.hp,raw.stats.hp,u.max),mp:vital(raw.mp,raw.stats.mp,u.maxMp),status:{...raw.status},reserve:[],bag:{}});
  if(raw.boss){u.size=3;u.dungeonBoss=true;u.kit=u.kit.filter(id=>!H.skills[id]?.raw?.summon);}
 }));
 state.legacyBattleRules=input.companionTactics!==true;state.legacyAmbush=input.ambushV2!==true;if(input.ambushV3!==true){for(const u of state.units)if(u.ambushTurns!=null){u.ambushHits=2;delete u.ambushLimit;}}state.teamLimit=18;
 state.order=state.order.filter(id=>state.units.some(u=>u.id===id&&u.hp>0));
 const boss=state.units.find(u=>u.dungeonBoss);
 if(boss)boss.pos=H.cells.filter(p=>H.footprint(boss,p).every(c=>H.inside(c)&&!state.units.some(u=>u!==boss&&H.key(u.pos)===H.key(c)))).sort((a,b)=>H.distance(a,boss.pos)-H.distance(b,boss.pos))[0];
 H.withRandom(random,()=>H.placeObstacles(state));
 if(input.boardRows===8&&input.hillCover!==true)state.hillCover=false; // Old recordings used transparent hills.
 function step(){
  if(state.winner!==null)return null;
  const actor=H.current(state),round=state.round,before={...actor.pos};
  let path=[],action=null,plan=H.plan(state);
  if(actor.away){
   if(!plan.landing||!H.land(state,plan.landing))H.next(state);
  }else{
   if(plan.at&&H.key(plan.at)!==H.key(actor.pos))path=H.move(state,plan.at)||[];
   if(H.current(state)===actor&&state.round===round&&state.winner===null){
    if(H.taunter(state,actor))plan=H.plan(state);
    const {id,v,rotation=0}=plan,sk=H.skills[id];
    if(!state.afterSkill&&sk&&v&&H.available(state,actor,id)){
     const point={...(v.pos||v)},areaImpact=sk.shape?H.areaPreview(state,id,v,rotation):null,count=state.units.length;
     if(H.act(state,id,v,rotation)){
      for(const spawned of state.units.slice(count)){delete spawned.nativeId;spawned.arenaOwner=actor.arenaOwner||actor.nativeId;
       // Golems are built from a fresh profile, without the native team's base bonus.
       if(id==='summon_golem'&&actor.baseAura){
        spawned.baseAura=actor.baseAura;
        const factor=1+actor.baseAura/100;
        spawned.strength*=factor;
        spawned.defense=1+(spawned.defense-1)*factor;
       }}
      action={id,charging:actor.pendingCast?.id===id,target:v.id,point,areaImpact,hits:(state.lastHits||[]).filter(h=>h.amount>0).map(h=>h.recipient.id),
       dodges:state.lastDodges||[],damageEvents:state.damageEvents||[]};
     }
    }
    if(!action&&H.current(state)===actor&&state.round===round&&state.winner===null){delete actor.pendingCast;H.next(state);}
   }
  }
  return {actor,before,path,action};
 }
 return {H,state,step:()=>{H.setBoardRows?.(input.boardRows===8?8:6);H.areaVolleys?.(input.areaVolleys===true);return H.withRandom(random,step)}};
}
export function vital(value,from,to){
 if(value<=0||from<=0)return 0;
 return Math.max(1,Math.min(to,Math.round(value*to/from)));
}
