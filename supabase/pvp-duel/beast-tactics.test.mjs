import assert from 'node:assert/strict';
import {duelLab as H} from '../functions/soulbeast-accounts/duel-lab.mjs';

function board(id,allies=[],foes=['mandrake']){
  const team=ids=>ids.map(id=>({id,level:60}));
  const s=H.create('custom',false,[team([id,...allies]),team(foes)]);
  s.props=[];s.blocked=new Map();s.economyMode='pvp';
  s.cursor=s.order.indexOf(s.units[0].id);
  for(const u of s.units){u.hp=u.max=12000;u.mp=u.maxMp=2000;}
  return s;
}
function setPos(s,coords){coords.slice(0,s.units.length).forEach(([x,y],i)=>s.units[i].pos=H.cell(x,y));}
function play(s,p){
  assert(p.id,'expected action');const actor=H.current(s);
  if(H.key(p.at)!==H.key(actor.pos))assert(H.move(s,p.at));
  assert(H.act(s,p.id,p.v,p.rotation||0),p.id+' action was rejected');
}
const count={fly:0,burrow:0};
for(const [id,d] of Object.entries(H.legacy.actors)){
  if(!d.species||d.form||d.base)continue;
  const s=board(id),[u,foe]=s.units;
  const k=u.kit.find(k=>['fly','burrow'].includes(H.skills[k].tactic));
  if(!k)continue;
  // Isolate the movement skill and use a durable enemy so an immediate kill is unavailable.
  u.kit=['slash',k];foe.kit=['slash'];setPos(s,[[1,2],[4,2]]);
  const p=H.plan(s);assert.equal(p.id,k,id+' takeoff');
  play(s,p);assert.equal(u.away,k);
  s.cursor=s.order.indexOf(u.id);s.afterSkill=false;s.spent=0;
  const {landing}=H.plan(s);assert(H.landings(s).some(c=>H.key(c)===H.key(landing)));
  assert.equal(H.separation(u,foe,landing),1,id+' landing');
  assert(H.land(s,landing));assert.equal(u.strike,k);
  const strike=H.plan(s);assert.equal(strike.v,foe);play(s,strike);assert(!u.away);
  count[H.skills[k].tactic]++;
}
console.log('Takeoff, landing and return strike',count);
const examples=[
 ['tengu-dai','s_tengu'],['scarab','bug_aoe'],['griffin','normal_aoe'],
 ['kappa','water_aoe'],['demonlord','s_demon'],
 ['pixie','teamheal'],['qilin','s_qilin'],['amabie-seer','s_amabie'],
 ['phoenix','s_phoenix'],['dawn-valkyrie','mist_sig_dawn_valkyrie'],['solar-cryostag','solar_cryostag_s6'],
 ['emerald-gorgon','yuria_gorgon_gaze'],['violet-dread-rider','velkar_survivor_banner']
];
for(const [id,k] of examples){
  const sk=H.skills[k],support=sk.helpful||sk.heal;
  const s=board(id,support?['mandrake','mandrake','mandrake']:[],support?['mandrake']:['mandrake','mandrake','mandrake']);
  const u=s.units[0];assert(u.kit.includes(k),id);u.kit=[k];s.spent=H.movementBudget(s);
  setPos(s,[[3,2],[2,2],[3,1],[4,2],[7,4]]);
  const friends=s.units.filter(t=>t.team===u.team&&t!==u);
  for(const t of friends)t.hp=sk.raw?.revAll?0:Math.floor(t.max/2);
  const weight=t=>sk.raw?.revAll?!t.hp:sk.heal?t.hp<t.max:true;
  function countHits(point,angle){return H.areaPreview(s,k,point,angle)?.targets.filter(weight).length||0;}
  const options=H.aimCells(s,k).flatMap(v=>Array.from({length:sk.shape==='triangle'?6:1},(_,rotation)=>({v,rotation,n:countHits(v,rotation)})));
  const optimum=Math.max(...options.map(p=>p.n));assert(optimum>=2,k+' fixture coverage '+optimum);
  const action=H.plan(s);assert.equal(action.id,k,k+' selected');
  const actual=countHits(action.v,action.rotation||0);assert.equal(actual,optimum,k);
  const affected=H.areaPreview(s,k,action.v,action.rotation||0).targets.filter(weight);
  play(s,action);if(sk.raw?.revAll)assert(affected.every(t=>t.hp>0),k);
  console.log(k,sk.shape,actual+'/'+optimum);
}
const roles={guard:0,taunt:0,hide:0,hair:0};
for(const [id,d] of Object.entries(H.legacy.actors)){
  if(!d.species||d.form||d.base)continue;
  const s=board(id,['mage-male'],['mandrake','mandrake']);
  const [u,ally,a,b]=s.units;
  const k=u.kit.find(k=>{const sk=H.skills[k];return sk.guard||sk.taunt||sk.tactic==='hide'||sk.raw?.summon==='hair';});
  if(!k)continue;
  const sk=H.skills[k],role=sk.guard?'guard':sk.taunt?'taunt':sk.tactic==='hide'?'hide':'hair';
  setPos(s,[[3,2],[2,2],[2,1],[4,2]]);
  a.kit=b.kit=['slash'];
  if(role==='guard')ally.hp=3;
  if(role==='hide')u.hp=3;
  const p=H.plan(s);assert.equal(p.id,k,id+' '+role+' setup');
  play(s,p);roles[role]++;
  if(role==='guard')assert.equal(H.protector(s,ally),u);
  if(role==='taunt')assert([a,b].some(t=>H.taunter(s,t)===u));
  if(role==='hair')assert(s.units.some(t=>t.cloneOwner===u.id&&t.hp>0));
  if(role==='hide'){assert(u.hiddenTurns);const retreat=H.plan(s);assert(!retreat.id);assert(H.routes(s).has(H.key(retreat.at)));}
}
console.log('Full-kit situational choices',roles);

for(const [id,k,kind] of [['manticore','ground_p1','hitsBurrow'],['griffin','flying_p2','hitsAir']]){
  const s=board(id),[u,foe]=s.units;setPos(s,[[2,2],[3,2]]);
  u.kit=['slash',k];foe.hp=1;
  const hit=H.plan(s);assert.equal(hit.id,'slash',id+' finishing attack');
  if(kind==='hitsAir')foe.pos=H.cell(5,2);
  const counter=kind==='hitsAir'?'ar_rain':'ground_aoe';
  assert(H.skills[counter][kind]);foe.kit=[counter];foe.hp=foe.max;u.hp=1;
  assert.notEqual(H.plan(s).id,k,id+' avoids lethal counter');
}

{
  const s=board('kappa',[],['mandrake','mandrake','mandrake']),[u,...foes]=s.units;
  setPos(s,[[1,2],[3,2],[5,2],[4,3]]);
  u.kit=['water_aoe'];s.spent=H.movementBudget(s);
  const p=H.plan(s);assert.equal(p.id,'water_aoe');
  assert(!foes.some(t=>H.key(t.pos)===H.key(p.v)),'expected an empty centre');
  assert.equal(H.areaPreview(s,p.id,p.v,p.rotation).targets.length,3);
  play(s,p);
}
