// The map owns commands, rewards and reconnects. The field only presents its snapshots.
import '../../content/beast-names.js';
import '../../battle-ui-v1/map-battle-audio.mjs';
import {partySkills} from './party-skill-display.mjs';
const support=skill=>['heal','buff','rest'].includes(skill?.t);

export function dungeonView(packet,floor,speed,locked,partyRenderer=false){
 const {run,code,auto,clockOffset}=packet,b=run.battle,w=run.waiting;
 const units=[...b.allies.map(u=>({...u,side:'ally'})),...b.enemies.map(u=>({...u,side:'enemy'}))]
  .map(u=>({...u,name:globalThis.SoulbeastBeastNames?.display(u.sp,u.name,u.evo||0)??u.name,maxHp:u.st.hp,maxMp:u.st.mp}));
 const skills=(w?.choices||[]).map(c=>{
  const s=partySkills[c.id]||{};
  return {...s,id:c.id,n:c.name,t:c.type||s.t,rev:c.revive||s.rev,element:s.el,cost:c.mp,cooldown:c.cooldown,available:!c.disabled};
 });
 const ended=run.status!=='active'&&!run.presentation,r=run.rewards?.[code],lines=[];
 const turnOwner=b.allies.find(unit=>unit.kind==='player'&&unit.ownerCode===w?.ownerCode)?.name;
 const partyWait=ended?'':run.loading?'กำลังรอผู้เล่นโหลดสนาม':run.presentation?'กำลังแสดงผลการต่อสู้':
  locked?'กำลังส่งคำสั่ง':w?.ownerCode&&w.ownerCode!==code?'ตาของ '+(turnOwner||'เพื่อนในปาร์ตี้'):
  auto?'ทีมกำลังเล่นอัตโนมัติ':w?'':'กำลังเปิดเทิร์น';
 const partyClock=!!(w&&!ended&&!run.loading&&!run.presentation&&!locked);
 if(r&&packet.regional){
  lines.push('ได้ EXP '+r.xp+' · '+r.gold+' เหรียญ','คะแนนสะสม +'+(r.score||0));
  for(const [key,count] of Object.entries(r.parts||{}))lines.push('ได้ '+(packet.partNames?.[key]||key)+(count>1?' ×'+count:''));
  for(const level of r.levelUps||[])lines.push(level.name+' · Lv '+level.from+' → '+level.to);
 }else if(r){
  lines.push('ได้รับ '+(r.gold||0)+' เหรียญ','ได้รับ EXP '+(r.xp||0));
  for(const [part,count] of Object.entries(r.parts||{}))lines.push(part+' ×'+count);
  for(const level of r.levelUps||[])lines.push(level.name+' · Lv '+level.from+' → '+level.to);
 }
 return {battle:run.id,revision:w?.turn??b.turns??0,turn:b.round||1,current:w?.actor||b.cur,
  clockKey:[run.id,w?.turn,w?.actor,w?.deadline].join('/'),
  seconds:Math.max(0,Math.ceil(((w?.deadline||0)-Date.now()-(clockOffset||0))/1000)),
  context:{mode:'dungeon-party',online:true,stage:typeof floor==='string'?floor:'dungeon-'+floor,autoHospital:false,returnLabel:typeof floor==='string'?'กลับเข้าป่า':'กลับดันเจี้ยน'},
  ...(partyRenderer?{partyWait,partyClock}:{}),auto:!!auto,autoAllowed:!ended,autoPet:!!packet.autoPet,petAutoAllowed:!!packet.regional,speed,
  waiting:locked||run.status!=='active'||!!run.loading||!!run.presentation||!w||w.ownerCode!==code,
  units,skills,queue:b.queue||[],items:w?.items||[],seals:w?.seals||[],captureTargets:w?.captureTargets||[],
  summons:w?.summons||[],canEscape:!!w?.canEscape,log:b.log||[],
  over:ended?{res:run.result,autoReturn:partyRenderer,returnStatus:packet.returnStatus,title:run.result==='win'?(packet.regional?'ชัยชนะ':'ชนะการต่อสู้'):run.result==='lose'?'พ่ายแพ้':'สิ้นสุดการต่อสู้',lines}:null};
}

export function partyField({frame,floor,receive,fallback,regional=false}){
 const channel=crypto.randomUUID(),post=(type,data)=>frame.contentWindow.postMessage({type,channel,...data},location.origin);
 let format,packet,view,visible=false,speed=1,lastSequence=null,animating=null,acked=null,locked=null,lastRequest=0,timer,ackTimer,stamp,nextVisibilityAck=0;
 const emit=(type,extra)=>receive({type:'party-battle-'+type,battle:packet?.run.id,...extra});
 function watch(ms){clearTimeout(timer);timer=setTimeout(()=>fallback(visible?'action timed out':'field timed out'),ms);}
 function acknowledge(){
  const p=packet?.run.presentation;
  if(!visible||!p||animating!==null||acked===p.sequence&&acked!=null)return;
  if(Array.isArray(p.pending)&&!p.pending.includes(packet.code))return;
  acked=p.sequence??p.turn;emit('presented',{turn:p.turn,sequence:p.sequence});
  // Acknowledgements can be lost while offline. The server checks both turn and sequence.
  clearTimeout(ackTimer);ackTimer=setTimeout(()=>{if(packet?.run.presentation?.turn===p.turn){acked=null;acknowledge();}},2200);
 }
 function publish(){if(view)post('ordinary-state',{view});}
 function announceVisibility(force=false){
  if(!visible||!packet||(!force&&!packet.run.loading?.pending?.includes(packet.code))||Date.now()<nextVisibilityAck)return;
  nextVisibilityAck=Date.now()+2200;
  emit('visible');
 }
 function show(next){
  const run=next.run,b=run.battle;if(!b)return;
  if(packet?.run.id!==run.id){
   clearTimeout(ackTimer);visible=false;locked=null;stamp=null;view=null;animating=null;lastSequence=null;acked=null;nextVisibilityAck=0;watch(30000);
  }
  const desired=run.hex?.rules==='party-lab-v1'?'party-lab':run.hex?'hex':'legacy';
  if(format!==desired){
   format=desired;packet=next;view=null;stamp=null;visible=false;animating=null;acked=null;
   frame.src=new URL(desired==='party-lab'?'../../battle-ui-v1/training-forest/arena.html?field=128&tactics=3&mode=dungeonParty&duel=1&play=match&floor='+encodeURIComponent(floor)+forestQuery+'&v=forest-party-1':desired==='hex'?hexUrl:legacyUrl,import.meta.url).href;watch(30000);return;
  }
  const before=view;
  if(locked&&(locked.turn!==run.waiting?.turn||locked.actor!==run.waiting?.actor))locked=null;
  packet=next;view=dungeonView(next,floor,speed,!!locked,true);announceVisibility();
  if(run.hex){
   const seq=run.presentation?.sequence,active=Number.isSafeInteger(seq)&&run.presentation.pending?.includes(next.code);
   if(animating!==null&&animating!==seq)animating=null;
   const key=JSON.stringify([run.id,run.hex.revision,run.status,!!run.loading,seq,!!active,run.waiting,
    next.auto,next.autoPet,speed,!!locked,view.partyWait,view.over?.returnStatus,view.over?.lines]);
   Object.assign(view,{hex:run.hex,floor,canChoose:!view.waiting&&!next.auto,locked:!!locked,endsAt:(run.waiting?.deadline||0)-(next.clockOffset||0),presenting:!!active,sequence:seq});
   if(key!==stamp||!visible){stamp=key;if(active&&seq!==lastSequence){lastSequence=seq;animating=seq;}publish();}
   acknowledge();return;
  }
  const seq=run.effectSequence??run.presentation?.sequence;
  if(visible&&before&&Number.isSafeInteger(seq)&&seq!==lastSequence&&b.effects?.length){
   lastSequence=seq;animating=seq;watch(18000);
   const actor=run.effectActor||b.cur,skill=run.effectSkill||'attack',s=partySkills[skill],
    caster=before.units.find(u=>u.id===actor),friendly=support(s)||skill.startsWith('item:');
   const targets=view.units.filter(u=>friendly?u.side===caster?.side:u.side!==caster?.side);
   const target=targets.find(u=>b.effects.some(e=>e.id===u.id)&&before.units.find(old=>old.id===u.id)?.hp!==u.hp)
    ||targets.find(u=>b.effects.some(e=>e.id===u.id))||targets[0];
   post('ordinary-action',{sequence:seq,before,view,action:{actor,skill,name:s?.n||skill,target:target?.id,friend:target?.id,
    support:friendly,all:!!(s?.all||s?.tg==='team'),range:s?.range||(['m','h'].includes(s?.t)?'ranged':'melee'),events:b.effects}});
  }else{
   if(!visible)lastSequence=seq;
   const key=JSON.stringify([run.id,run.status,run.result,run.rewards,b.turns,run.effectSequence,b.cur,run.waiting,run.presentation?.sequence,!!run.loading,next.auto,!!locked,speed,view.units.map(u=>[u.id,u.hp,u.mp,u.status,u.buffs,u.pas,u.taunt,u.charging,u.charge,u.immune,u.enchant,u.dots,u.form,u.summonLife,u.class10Barrier,u.archerVeil,u.elementalBarrierHits])]);
   if(stamp!==key){stamp=key;publish();}
   acknowledge();
  }
 }
 function message(m){
  if(m?.type==='ordinary-ready'){
   clearTimeout(timer);clearTimeout(ackTimer);
   visible=false;lastRequest=0;nextVisibilityAck=0;stamp=null;animating=null;lastSequence=null;acked=null;
   emit('ready');return;
  }
  if(m?.type==='ordinary-render-error'&&(!m.channel||m.channel===channel)){fallback('renderer error');return;}
  if(!packet||!view||m?.channel!==channel||m.battle!==view.battle)return;
  if(m.type==='ordinary-field-ready'){clearTimeout(timer);visible=true;announceVisibility(true);acknowledge();return;}
  if(m.type==='ordinary-presented'&&m.sequence===animating){clearTimeout(timer);animating=null;acknowledge();return;}
  if(m.type!=='ordinary-command'||!Number.isSafeInteger(m.request)||m.request<=lastRequest||m.revision!==view.revision)return;
  lastRequest=m.request;
  if(m.command==='speed'){speed=m.speed===2?2:1;show(packet);return;}
  if(m.command==='done'&&view.over){emit('done');return;}
  if(m.command==='petAuto'&&regional&&!view.over){emit('auto',{scope:'pet',enabled:!packet.autoPet});return;}
  if(m.command==='auto'&&!view.over){emit('auto',{enabled:!packet.auto});return;}
  const w=packet.run.waiting;
  if(view.waiting||packet.auto||!visible||!w||w.ownerCode!==packet.code)return;
  let data;
  if(m.command==='hex'&&packet.run.hex&&typeof m.id==='string'&&m.id.length<=70){data={skill:'hex:'+m.id,target:m.target,friend:m.friend};}
  else if(m.command==='skill'){
   const c=w.choices.find(c=>c.id===m.id&&!c.disabled);if(!c)return;
   const selected=[m.friend,m.target].find(id=>c.targets?.includes(id));
   if(c.targets?.length&&!selected&&c.targets.length!==1){post('ordinary-notice',{message:'เลือกเป้าหมายที่สกิลนี้ใช้ได้'});return;}
   const id=selected??c.targets?.[0],ally=view.units.some(u=>u.id===id&&u.side==='ally');
   data={skill:c.id,target:ally?m.target:id??m.target,friend:ally?id:m.friend};
  }else if(m.command==='item'&&w.items?.some(x=>x.id===m.id))data={item:m.id,friend:m.friend};
  else if(m.command==='seal'&&w.seals?.some(x=>x.id===m.id)&&w.captureTargets?.includes(m.target))data={seal:m.id,target:m.target};
  else if(m.command==='swap'&&w.summons?.some(x=>String(x.uid)===m.id)){
   const pet=view.units.find(u=>u.kind==='pet'&&u.id===m.friend&&u.ownerCode===packet.code);
   data={swap:w.summons.find(x=>String(x.uid)===m.id).uid,friend:pet?.id};
  }else if(m.command==='flee'&&w.canEscape)data={escape:true};else return;
  locked={request:m.request,turn:w.turn,actor:w.actor};show(packet);
  emit('command',{...data,...locked});
 }
 const forestQuery=typeof floor==='string'?'&forestScene='+encodeURIComponent(floor):'';
 const hexUrl='../../battle-ui-v1/hex-trial.html?field=128&tactics=3&liveDungeon=1'+forestQuery+(regional?'&regional=1&v=party-menu-2':'&v=party-hex-1');
 const legacyUrl='../../battle-ui-v1/test-effects.html?connected=ordinary&ui=colosseum-v3&entry=dungeon';
 return {show,message,setFloor(next){floor=next;},waitForRenderer(){watch(30000);},start(){frame.dataset.loadingOwner='field';format='hex';frame.src=new URL(hexUrl,import.meta.url).href;},
  stop(){clearTimeout(timer);clearTimeout(ackTimer);},
  replied(request,ok){if(request===locked?.request&&!ok){locked=null;show(packet);post('ordinary-notice',{message:'คำสั่งยังไม่สำเร็จ กรุณาลองอีกครั้ง'});}}};
}
