// The authenticated room dispatcher owns turns, receipts, stakes and rewards.
const DUEL_TURN_MS=30000;
function duelStart(r){
 const profiles=r.players.map(p=>campRaw_(p.code).P);
 kbInitHex(null,r,profiles);
 r.hex.seed=r.hexInput.seed;delete r.hexInput;
 const s=r.hex.state;
 r.battle.cur=s.units.find(u=>u.id===s.order[s.cursor]).nativeId;
 r.battle.round=s.round;r.turnTimerVersion=1;r.deadline=Math.min(r.expires,Date.now()+DUEL_TURN_MS);
}
function duelOwner(r){
 const s=r.hex.state;return s.units.find(u=>u.id===s.order[s.cursor]).team;
}
function duelView(r,seat){
 const x=r.hex,s=structuredClone(x.state);
 const hidden=new Set();
 for(const u of s.units){
  if(u.team!==seat&&u.hiddenTurns){hidden.add(u.id);u.pos={q:-99,r:-99};delete u.displayPos;}
  u.team=u.team===seat?0:1;
 }
 if(s.winner===0||s.winner===1)s.winner=s.winner===seat?0:1;
 const event=hidden.has(x.event?.actor)?null:x.event;
 return {revision:x.revision,state:s,event,owner:duelOwner(r)};
}
function duelStep(r,cmd){
 const x=r.hex,s=x.state,H=makeRaidRules((x.seed+Math.imul(x.revision+1,2654435761))>>>0,3);
 for(const u of s.units)for(const k of ['usedOnce','attackers','previousAttackers'])if(u[k])u[k]=new Set(u[k]);
 s.blocked=new Map();for(const prop of s.props)for(const p of prop.parts)s.blocked.set(H.key(p),prop);
 const actor=H.current(s),round=s.round,from={...actor.pos};
 const invalid=()=>pvpFail_('illegal skill');
 const point=k=>H.cells.find(p=>H.key(p)===k);
 let path=[],action=null;
 function cast(id,v,rotation){
  if(!v||!H.skills[id]||!H.available(s,actor,id)||s.afterSkill)return false;
  const gold=(H.skills[id].raw?.gc||0)*actor.level;
  if(gold>r.players[actor.team].gold)return false;
  const area=H.skills[id].shape?H.areaPreview(s,id,v,rotation):null,at={...(v.pos||v)};
  if(!H.act(s,id,v,rotation))return false;
  r.players[actor.team].gold-=gold;
  action={id,actor:actor.id,target:v.id,point:at,rotation,hits:(s.lastHits||[]).filter(h=>h.amount>0).map(h=>h.recipient.id),dodges:s.lastDodges||[],damageEvents:s.damageEvents||[],area:area?{area:[...area.area],targets:area.targets.map(t=>t.id)}:null};
  return true;
 }
 if(cmd){
  if(!cmd.skill?.startsWith('hex:'))invalid();
  const id=cmd.skill.slice(4),p=point(cmd.target),v=s.units.find(u=>u.id===cmd.target);
  if(id==='move'){if(!p||!(path=H.move(s,p)))invalid();}
  else if(id==='land'){if(!p||!H.land(s,p))invalid();}
  else if(id==='pass'){
   if(H.taunter(s,actor)&&!s.afterSkill&&H.targets(s,'slash').length)invalid();
   H.next(s);
  }else{
   const rotation=Number(cmd.friend||0);
   if(!Number.isInteger(rotation)||rotation<0||rotation>5||!cast(id,v||p,rotation))invalid();
  }
 }else{
  const plan=H.plan(s);
  if(actor.away){if(!plan.landing||!H.land(s,plan.landing))H.next(s);}
  else{
   if(plan.at&&H.key(plan.at)!==H.key(actor.pos))path=H.move(s,plan.at)||[];
   if(H.current(s)===actor&&s.winner===null&&!s.afterSkill&&plan.id)cast(plan.id,plan.v,plan.rotation||0);
   if(H.current(s)===actor&&s.winner===null&&round===s.round&&!(action&&H.skills[action.id]?.raw?.pas==='class10_parry'))H.next(s);
  }
 }
 const next=H.current(s),turnEnded=next!==actor||round!==s.round||s.winner!==null,b=r.battle;
 x.revision++;x.event={revision:x.revision,actor:actor.id,from,path,action};x.state=kbHexSnapshot(s);
 for(const n of [...b.allies,...b.enemies]){
  const u=s.units.find(v=>v.nativeId===n.id);if(u){n.hp=u.hp;n.mp=u.mp;n.status={...u.status};}
 }
 b.cur=next.nativeId||(next.team?b.enemies:b.allies)[0].id;b.round=s.round;
 r.rev++;r.last={seat:actor.team,actor:actor.nativeId,skill:action?.id||cmd?.skill||'hex',automatic:!cmd};r.hexNextAt=Date.now()+650;
 if(turnEnded){b.turns++;r.deadline=Math.min(r.expires,Date.now()+DUEL_TURN_MS);}
 if(s.winner!==null)pvpFinish_(r,s.winner,'การประลองจบลง');
 else if(b.turns>=PVP_MAX_TURNS)pvpFinish_(r,-1,'เสมอ: ครบ 60 เทิร์นแล้วยังไม่มีผู้ชนะ');
}
