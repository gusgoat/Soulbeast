// Run independent server, playback and preload simulations from the same room seed.
export function openWorldLab(input,H,applyFighterProfile,commonBeastScale){
  if(![1,2,3,4,5,6,7,8].includes(input.version))throw Error('Unknown world raid version');
  if(input.shotCover!==true&&H.legacyShotRules)H=H.legacyShotRules();
  if(!H.setBoardRows&&input.boardRows===8)throw Error('Board update required');
 H.setBoardRows?.(input.boardRows===8?8:6);
 H.areaVolleys?.(input.areaVolleys===true); // Recordings keep the skill form they were fought with.
 let seed=input.seed>>>0;
  const random=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
  const members=input.members.map(m=>({leader:m.units[0].art,beasts:m.units.slice(1).map(u=>u.art),
    levels:m.units.map(u=>u.level),spots:m.spots}));
  const seatDamage=members.map(()=>0);
  const state=H.withRandom(random,()=>H.create('worldBoss',false,[members],u=>{
    if(u.team===1){
      if(u.size===4){
        u.worldStartingHp=u.max=u.hp=input.bossHp;
        u.rotateElements=input.version>=2;
        u.worldFormLimit=input.version>=5?3:input.version>=3?8:0;
        if(input.version===5)u.worldPartyMultiplier=[1,1.4,1.8][members.length-1];
        if(input.version===4)u.worldPartyMultiplier=[1,1.2,1.35][members.length-1];
        if(input.version===3)u.worldPartyMultiplier=[1,1.3,1.6][members.length-1];
      }
      u.criticalRate=input.bossCrit;
      u.strength=Math.max(1,input.bossAttack/48);
      u.defense=Math.max(1,1+input.bossDefense/160);
      return;
    }
    const {seat,slot}=u.partySlot,raw=input.members[seat].units[slot];
    const factor=commonBeastScale(u.tier,u.level);
    const stats=Object.fromEntries(Object.entries(raw.stats).map(([key,n])=>[key,Math.round(n*factor)]));
    applyFighterProfile(u,H.skills,{stats,autoSkills:raw.autoSkills,eq:slot===0?{}:null,passives:raw.passives||[],skills:raw.skills,types:raw.types});
    Object.assign(u,{name:raw.name,stab:raw.stab,types:raw.types,atkType:raw.atkType,bag:{},reserve:[]});
  }));
  state.legacyBattleRules=input.companionTactics!==true;state.legacyAmbush=input.ambushV2!==true;if(input.ambushV3!==true){for(const u of state.units)if(u.ambushTurns!=null){u.ambushHits=2;delete u.ambushLimit;}}state.legacyMerchantAuto=input.version<7;
  state.legacyWorldBeastAuto=input.version<8;
  function play(){
    if(state.winner!==null)return null;
    const actor=H.current(state),round=state.round,before={...actor.pos},oldDamage=state.raid.damage;
    let plan=H.plan(state),path=[],action=null;
    if(actor.away){
      if(!plan.landing||!H.land(state,plan.landing))H.next(state);
    }else{
      if(plan.at&&H.key(plan.at)!==H.key(actor.pos))path=H.move(state,plan.at)||[];
      if(H.current(state)===actor&&state.round===round&&state.winner===null){
        if(H.taunter(state,actor))plan=H.plan(state);
        const {id,v,rotation=0}=plan,sk=H.skills[id];
        if(!state.afterSkill&&sk&&v&&H.available(state,actor,id)){
          const point={...(v.pos||v)},areaImpact=sk.shape?H.areaPreview(state,id,v,rotation):null;
          if(H.act(state,id,v,rotation))action={id,charging:actor.pendingCast?.id===id,actor:actor.id,target:v.id,point,areaImpact,
            hits:[...new Set((state.lastHits||[]).filter(h=>h.amount>0).map(h=>h.recipient.id))],
            dodges:[...(state.lastDodges||[])],damageEvents:state.damageEvents||[]};
        }
        if(!action&&H.current(state)===actor&&state.winner===null&&state.round===round){
          delete actor.pendingCast;
          H.next(state);
        }
      }
    }
    const delta=state.raid.damage-oldDamage;
    if(delta){
      const attacker=actor.team===0?actor:state.units.find(u=>u.team===0&&
        state.damageEvents?.some(e=>e.source===u.id&&state.units.some(v=>v.id===e.id&&v.team===1)));
      const seat=attacker?.partySlot?.seat??state.units.find(u=>u.id===attacker?.owner)?.partySlot?.seat;
      if(seat!==undefined)seatDamage[seat]+=delta;
    }
    return action||path.length?{...action,before,path}:null;
  }
  return {state,H,seatDamage,step:()=>{H.setBoardRows?.(input.boardRows===8?8:6);H.areaVolleys?.(input.areaVolleys===true);return H.withRandom(random,play)}};
}
