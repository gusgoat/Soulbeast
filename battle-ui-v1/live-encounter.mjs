// Both the server and the field construct the same board from this immutable encounter input.
import {makeRaidRules,raidActors} from './world-raid-v1.mjs?v=field-ambush-1hit';

export function openEncounter(input){
  const H=makeRaidRules(input.seed,input.version||2,!(input.version>=4||input.shotCover===true),input.ambushV3===true),sides=input.sides;
  H.setBoardRows(input.boardRows===8?8:6);
  if(!Array.isArray(sides)||sides.length!==2)throw Error('invalid encounter');
  const entries=sides.map(members=>{
    if(!Array.isArray(members)||!members.length||members.length>3)throw Error('party size');
    const rows=H.startRows/members.length;
    return members.flatMap((m,seat)=>{
      const used=new Set();
      return m.units.map((unit,slot)=>{
        const {row,depth}=m.spots[slot];
        if(!Number.isInteger(depth)||depth<0||depth>2||!Number.isInteger(row)||row<0||row>=rows||used.has(row*3+depth))throw Error('invalid formation');
        if(!raidActors[unit.art])throw Error('unknown encounter actor '+unit.art);
        used.add(row*3+depth);
        return {id:unit.art,level:unit.level,start:[depth,H.startRow+seat*rows+row],seat,slot,unit};
      });
    });
  });
  const state=H.create('custom',false,entries);
  state.teamLimit=18;
  for(const [team,side] of entries.entries()){
    const units=state.units.filter(u=>u.team===team),owners=new Map();
    for(const [i,entry] of side.entries()){
      const {seat,slot,unit}=entry,u=units[i],rows=H.startRows/sides[team].length,first=H.startRow+seat*rows;
      if(unit.autoSkills)u.autoSkills={...unit.autoSkills};
      Object.assign(u,{name:unit.name,nativeId:unit.id,partySlot:{seat,slot,first,last:first+rows-1},level:unit.level,
        types:unit.types,max:unit.maxHp,hp:unit.hp,maxMp:unit.maxMp,mp:unit.mp,speed:unit.speed,
        criticalRate:unit.crit,deadly:unit.deadly,noCritical:unit.noCritical,
        strength:Math.max(.2,unit.attack/48),defense:Math.max(.5,1+unit.defense/160),reserve:[],bag:{}});
      if(H.human(u))owners.set(seat,u);else if(owners.has(seat))u.owner=owners.get(seat).id;
    }
  }
  state.order=state.units.filter(u=>u.hp>0).sort((a,b)=>b.speed-a.speed).map(u=>u.id);
  if(!state.order.length)throw Error('empty battle');
  state.cursor=0;
  if(input.boardRows===8&&input.version===3)H.placeObstacles(state);
  function step(){
    if(state.winner!==null)return null;
    const actor=H.current(state),before=actor.pos;
    let action=null,path=[];
    if(actor.away){
      const at=H.landings(state)[0];
      if(!at||!H.land(state,at))H.next(state);
    }
    else{
      const foes=state.units.filter(v=>v.team!==actor.team&&v.hp>0&&H.visibleTo(v,actor.team));
      const near=p=>foes.reduce((d,v)=>Math.min(d,H.separation(actor,v,p)),Infinity);
      let best=before,score=near(best);
      for(const route of H.routes(state).values()){
        if(!route.length)continue;
        const p=route.at(-1),d=near(p);
        if(d<score){best=p;score=d;}
      }
      const rescue=H.revivePlan(state);if(rescue)best=rescue.at;
      if(best!==before)path=H.move(state,best)||[];
      if(H.current(state)===actor&&state.winner===null&&!state.afterSkill){
        for(const id of rescue?[rescue.id]:H.autoSkillOrder(state,actor,[...H.shuffleRaid(actor.kit.filter(k=>k!=='slash')),'slash'])){
          if(!H.available(state,actor,id))continue;
          const skill=H.skills[id];
          let v,areaImpact,rotation=0;
          if(rescue){v=rescue.v;rotation=rescue.rotation||0;if(skill.shape)areaImpact=H.areaPreview(state,id,v,rotation);}
          else if(skill.shape){
            const candidates=skill.shape==='field'||skill.shape==='ring'?[actor.pos]:
              skill.helpful?state.units.filter(u=>u.team===actor.team).map(u=>u.pos):foes.map(u=>u.pos);
            for(const p of candidates){
              for(let r=0;r<(skill.shape==='triangle'?6:1);r++){
                const hit=H.areaPreview(state,id,p,r);
                if(hit?.targets.some(t=>skill.helpful?t.team===actor.team:t.team!==actor.team)){
                  v=p;areaImpact=hit;rotation=r;break;
                }
              }
              if(v)break;
            }
          }else{
            const options=H.targets(state,id);
            v=options.find(t=>skill.heal?t.hp<t.max*.8:t.team!==actor.team)||(!skill.heal&&options[0]);
          }
          if(v&&H.act(state,id,v,rotation)){
            action={id,actor:actor.id,target:v.id,point:v.pos||v,areaImpact,
              hits:[...new Set(state.lastHits.filter(h=>h.amount>0).map(h=>h.recipient.id))],dodges:[...new Set(state.lastDodges)],damageEvents:state.damageEvents};
            break;
          }
        }
      }
      if(H.current(state)===actor&&state.winner===null&&!(input.version>=4&&H.skills[action?.id]?.raw?.pas==='class10_parry'))H.next(state);
    }
    return {actor,action,path,before};
  }
  return {H,state,step};
}
