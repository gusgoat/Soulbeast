import {stories} from './forest-stories-data.mjs';
import {storyPanel} from './forest-panels.mjs';
import {zones} from './forest-species.mjs';

const inZone=(list,z)=>list.find(d=>d.zone===z);
const pick=(rng,list)=>list[Math.floor(rng()*list.length)];
const fail=(reason='invalid_forest_visit')=>{throw Error(reason)};
const pending=(p,z)=>stories.quests.find(d=>{
 const q=p.secrets?.tales?.quests?.[d.id];
 return q?.status==='active'&&q.kind!=='short'&&q.targets?.[q.progress]===z;
});
function completed(p,d){
 return p.secrets?.locations?.[d.id]?.completed||p.secrets?.claims?.[d.id+':decision'];
}
function seen(p,d){
 return completed(p,d)||(d.zone!==8&&p.secrets?.locations?.[d.id]?.discovered);
}
export function storyOptions(players,zone){
 const secret=inZone(stories.locations,zone),event=inZone(stories.special,zone);
 return {skipSecret:players.every(p=>!!seen(p,secret)),
  skipEvent:players.every(p=>!!p.secrets?.tales?.consequences?.['special:'+event.id]),
  skipStatue:players.every(p=>!!p.falseBossTrial?.completed),followQuest:players.some(p=>!!pending(p,zone))};
}
function state(p){
 const s=p.secrets??={version:1,runs:0};
 s.locations??={};s.flags??={};s.relations??={};s.pending??=[];s.claims??={};s.burdens??={};
 const t=s.tales??={version:1,serial:0,visits:{},quests:{},effects:[],consequences:{},rumors:[],heard:{},shortClaims:{},ending:null};
 t.aftermaths??={};t.followupsSeen??={};
 return t;
}
export function beginStoryRun(p,zone){
 const t=state(p);
 p.secrets.runs=(p.secrets.runs||0)+1;
 t.serial++;t.visits[zone]=(t.visits[zone]||0)+1;
 for(const q of Object.values(t.quests))if(q.kind==='short'&&q.status==='active'&&q.run!==t.serial)q.status='expired';
}
export function trialUnits(engine,zone,p,trial){
 const z=zones[zone],units=[];
 function human(cls,lv,name){
  const h=engine.human(cls,lv,'human0');h.name=name;units.push(h);
 }
 function beast(sp,lv){
  const u=engine.beast(sp,lv,'wild'+units.length);
  if(units[0]?.kind==='human')u.kind='npcpet';
  units.push(u);
 }
 if(trial==='warp'){
  const u=engine.forestWarpBoss(zone);
  for(const k of ['patk','matk','pdef','mdef','mp','spd'])u.st[k]=Math.round(u.st[k]*(k==='spd'?1.1:k==='mp'?1.15:1.3));
  u.mp=u.st.mp;
  return [u];
 }
 if(trial==='mirror'){
  human(p.cls,p.lv,'เงาของ'+p.name);
  for(const o of p.pets)if(p.party.includes(o.uid)&&o.hp>0)beast(o.sp,o.lv);
 }else if(trial==='guard'){
  if(zone===8)human('masterthief',55,'โจรป่าเฝ้าคลัง');
  beast(inZone(stories.locations,zone).enemy,zone===8?55:z.levels[1]);
 }else if(trial==='tale')beast(pick(Math.random,z.normal),z.levels[1]);
 else fail();
 return units.map(u=>Object.assign(u,{noseal:true,temporary:true}));
}
const modifiers=['seal','price','guard','bossAttack','maxMP','mpCost','potionHP','potionMP','trap','hospital','petXP','bossGuard','elementGuard','encounter'];
function effects(t,e,zone,source,title){
 for(const kind of modifiers){
  if(!e[kind])continue;
  t.effects=t.effects.filter(x=>x.source!==source||x.kind!==kind);
  const charge=kind==='hospital'&&e.charges,span=Math.max(1,e.duration||3)-1;
  const x={source,title,kind,amount:e[kind],zone:charge||e.globalForest?0:zone,homeZone:zone,element:e.element||null};
  if(charge)x.charges=e.charges;
  else if(kind==='seal'&&e.repairBound)x.repairBound=true;
  else if(e.globalForest)x.expiresSerial=t.serial+span;
  else x.until=t.visits[zone]+span;
  t.effects.push(x);
 }
 for(const [flag,kind] of [['allyBoss','dragonAid'],['protectorAid','protectorAid']]){
  if(e[flag]&&!t.effects.some(x=>x.source===source&&x.kind===kind))
   t.effects.push({source,title,kind,amount:flag==='allyBoss'?-.20:.15,zone:0,once:true,created:t.serial});
 }
}
function allowed(p,a){
 const t=p.secrets.tales,done=Object.values(t.quests).filter(q=>q.status==='completed');
 return (a.requires||[]).every(c=>c.quest?t.quests[c.quest]?.status==='completed':
  c.afterZone?Object.values(t.aftermaths||{}).some(x=>x.zone===c.afterZone&&x.repaired):
  c.completed?done.length>=c.completed:c.longCompleted?done.filter(q=>q.kind==='long').length>=c.longCompleted:
  c.secretCompleted?stories.locations.filter(d=>completed(p,d)).length>=c.secretCompleted:false);
}
const warnings={gold:'เสียเหรียญ',item:'เสียไอเทม 1 ชิ้น หรือเหรียญ 10%',pet:'สูญเสียอสูรที่พกมาเลเวลต่ำสุด 1 ตัวอย่างถาวร ยกเว้นอสูรตำนานและอสูรที่ผนึกไม่ได้ หากไม่มีจะเสียเหรียญ 10%',
 poison:'ผู้ผนึกและอสูรติดพิษ',death:'ต้องออกจากป่าและกลับโรงพยาบาล',clone:'ต้องต่อสู้กับทีมเงาของตนเอง'};

export function visitStory({engine,defs,member,zone,plan,record:r,data,rng,team}){
 const p=member.save.P,z=zones[zone],{place,storyId}=plan,wt=defs.weapon(p.cls);
 const {gear,goods,species}=defs;
 if(!['choose','visit'].includes(data.op))fail();
 if(r.claimed)return {message:'จบเหตุการณ์นี้แล้ว'};
 r.revision??=0;
 const choosing=data.op==='choose';
 if(choosing&&(!Number.isInteger(data.choice)||data.revision!==r.revision))fail('stale_story');
 const out=[];
 const t=state(p);
 if(!t.visits[zone])beginStoryRun(p,zone);
 const picture=(index=-1)=>storyPanel(zone,plan,r,index+1);
 const outcomeImage=()=>picture(r.branch??(choosing?data.choice:-1));
 function menu(title,text,choices,warning=''){
  return {story:{title,text,warning,image:picture(),choices:choices.map((c,id)=>({
   id,label:c.label||c.name,detail:c.detail,locked:!allowed(p,c),image:picture(id)
  }))},revision:r.revision};
 }
 function finish(msg){
  r.claimed=true;r.revision++;
  return {message:[msg,...out].filter(Boolean).join(' · '),image:outcomeImage()};
 }
 function trial(kind,message){
  r.trial=kind;return {trial:true,message,image:outcomeImage()};
 }
 if(r.trial)return trial(r.trial,'เข้าสู้เพื่อดำเนินเรื่องต่อ');
 if(r.trialWon==='mirror')return finish('ผ่านการต่อสู้กับทีมเงาแล้ว');
 if(r.trialWon==='warp')return finish('ชนะบอสต้องห้ามแล้ว · เดินทางต่อในป่าเดิม');
 const take=choices=>{
  const c=choices[data.choice];
  if(!choosing||!c||!allowed(p,c))fail();
  r.revision++;return c;
 };
 const coin=n=>{p.gold+=n;out.push(n+' เหรียญ')};
 function item(id,n=1){
  if(!goods[id])fail();
  p.items[id]=(p.items[id]||0)+n;out.push(goods[id].n+' ×'+n);
 }
 function equip(id){
  if(!gear[id])fail();
  p.owned.push(id);if(gear[id].worldLegend||gear[id].legend)(p.legend??={})[id]=1;
  out.push(gear[id].n);
 }
 function pet(pool,lv){
  if(p.pets.length>=defs.maxPets)fail('camp_full');
  const sp=pick(rng,pool);
  if(!species[sp])fail();
  if(!Number.isSafeInteger(p.uid))p.uid=1+Math.max(0,...p.pets.map(o=>Number(o.uid)||0));
  const active=[...p.party];
  engine.keepHexCapture(p,{sp,lv,hp:1,st:{hp:1}});
  p.party=active;(p.seen??={})[sp]=1;out.push(species[sp].n+' Lv.'+lv);
 }
 const usable=id=>gear[id].slot!=='weapon'||gear[id].wt===wt;
 function crafted(area){
  // The solo iron forest uses the castle riddle pool.
  if(area===8)area=6;
  const local=[6,7].includes(area)?Object.keys(gear).filter(k=>gear[k].eventCraft&&gear[k].riddleZone===area):
   Object.keys(defs.craft).filter(k=>defs.craft[k].zi===area-1).map(k=>'cf_'+k+(defs.craft[k].sl==='weapon'?'_'+wt:''));
  equip(pick(rng,local.filter(k=>gear[k]?.craft&&usable(k)&&!gear[k].legend&&!gear[k].worldLegend)));
 }
 function heal(hp=0,mp=0){
  for(const {o,st} of team)if(o.hp>0){
   o.hp=Math.min(st.hp,o.hp+Math.round(st.hp*hp));o.mp=Math.min(st.mp,o.mp+Math.round(st.mp*mp));
  }
 }
 function fall(){
  p.hp=Math.max(1,Math.round(team[0].st.hp*.3));
  return {...finish('หมดสติ · กลับโรงพยาบาลและฟื้น HP 30%'),defeated:true};
 }
 function pay(e){
  if(e.costGold){if(p.gold<e.costGold)fail('insufficient_gold');p.gold-=e.costGold}
  if(e.costHP)p.hp=Math.max(1,p.hp-Math.ceil(team[0].st.hp*e.costHP));
  if(e.costMP){
   const cost=Math.ceil(team[0].st.mp*e.costMP);
   if(p.mp<cost)fail('missing_cost');
   p.mp-=cost;
  }
  if(e.costGear){
   const id=data.gear,g=gear[id];
   if(!g||!p.owned.includes(id)||g.legend||g.worldLegend||/^(sun|wl_|lg)/.test(id)||Object.values(p.eq).includes(id))fail('missing_cost');
   p.owned.splice(p.owned.indexOf(id),1);
  }
  if(e.costItem||e.costPotion){
   const id=e.costItem||Object.keys(goods).filter(k=>goods[k].hp>0&&!goods[k].rev&&!goods[k].revAll&&p.items[k]>0).sort((a,b)=>goods[a].hp-goods[b].hp)[0];
   if(!(p.items[id]>0))fail('missing_cost');
   if(!--p.items[id])delete p.items[id];
  }
 }
 function apply(e,source,title){
  if(e.heal)heal(e.heal,e.heal);
  if(e.item)item(e.item);
  for(const [id,n] of Object.entries(e.items||{}))item(id,n);
  effects(t,e,zone,source,title);
 }
 if(place==='warp'){
  const target=Math.min(6,zone+1),boss=defs.bosses[target-1];
  if(!choosing)return menu('กับดักวาร์ป · ประตูบอสต้องห้าม',zones[target].name+' · '+boss.n+' Lv.'+(boss.lv+(zone===6?8:0))+
   '\nโจมตีและป้องกันเพิ่ม 30% · MP เพิ่ม 15% · ความเร็วเพิ่ม 10% ชนะแล้วจะไม่ปลดล็อกป่าถัดไป',
   [{label:'ท้าสู้คนเดียว'},{label:'ถอยกลับทางเดิม'}]);
  take([{},{}]);
  return data.choice===0?trial('warp','ประตูเปิดแล้ว'):finish('ถอยจากประตูต้องห้ามแล้ว');
 }
 if(place==='falseBoss'){
  if(p.falseBossTrial?.completed)return finish('คุณผ่านห้องเทวรูปแล้ว');
  if(r.question==null){
   if(!choosing)return menu('ห้องเทวรูป · ปราสาทจอมมาร',stories.stone,[{label:'อ่านศิลาแล้วก้าวเข้าไป'},{label:'ถอยกลับทางเดิม'}]);
   take([{},{}]);if(data.choice===1)return finish('ถอยจากห้องเทวรูปแล้ว');
   p.falseBossTrial={...p.falseBossTrial,attempts:(p.falseBossTrial?.attempts||0)+1};
   r.question=0;r.entry=p.hp;r.max=team[0].st.hp;
  }else if(choosing){
   const q=stories.statue[r.question];
   take(q.names.map(()=>({})));
   if(q.ids[data.choice]!==['tree','run','circle'][r.question])return fall();
   if(++r.question===3){
    const hit=Math.floor(r.max*.5);
    if(r.entry>hit){
     p.hp=Math.max(1,Math.min(p.hp,r.entry-hit));
     return finish('รอดจากสายฟ้า · ได้ EXP '+engine.forestBlessing(p,0,3000));
    }
    equip('wl_'+wt);Object.assign(p.falseBossTrial,{completed:true,weapon:'wl_'+wt});
    p.hp=team[0].st.hp;p.mp=team[0].st.mp;return finish('คุณคือผู้ถูกเลือกจากพระเจ้า');
   }
  }
  const q=stories.statue[r.question];
  return menu(q.title,q.text,q.names.map(label=>({label})),'ตอบผิดต้องออกจากป่าและกลับโรงพยาบาล');
 }
 if(place==='specialEvent'){
  const d=inZone(stories.repeatableEvents,zone);
  if(!choosing)return menu(d.name,d.text,d.choices);
  const c=take(d.choices);pay(c);
  if(c.pet)pet(z.normal,Math.min(p.lv,z.levels[1]));
  if(c.gear) equip(pick(rng,defs.baseSlots)+'_'+(zone===7?0:Math.min(5,zone-1)));
  if(c.weapon)equip('wp_'+wt+Math.min(5,zone-1));
  if(c.gold)coin(d.gold);
  if(c.xp)out.push('EXP '+engine.forestBlessing(p,0,d.xp));
  heal(c.hp,c.mp);
  return finish(c.outcome);
 }
 if(place==='riddleReward'||place==='riddleHazard'){
  const d=stories.riddles.find(d=>d.id===storyId),{kind,rate}=d.penalty;
  if(!choosing)return menu(d.name,d.text+'\n'+d.question,d.choices,'ตอบผิดจะ'+warnings[kind]+(rate?' '+Math.round(rate*100)+'%':''));
  const c=take(d.choices);
  if(c.id===d.answer){
   if(d.group==='reward')crafted(zone);
   return finish('ตอบถูก · ผ่านทางได้อย่างปลอดภัย');
  }
  if(kind==='clone')return trial('mirror','ตอบผิด · เงาของคุณปรากฏตัว');
  if(kind==='death')return fall();
  if(kind==='poison'){
   for(const {o} of team)if(o.hp>0){o.ailments??={};o.ailments.poison=Math.max(2,o.ailments.poison||0)}
   return finish('ตอบผิด · ติดพิษ');
  }
  if(kind==='pet'){
   const o=p.pets.filter(o=>p.carried.includes(o.uid)&&species[o.sp]&&!species[o.sp].legendary&&!species[o.sp].noseal).sort((a,b)=>a.lv-b.lv||a.uid-b.uid)[0];
   if(o){
    p.pets=p.pets.filter(x=>x.uid!==o.uid);
    for(const k of ['party','carried'])p[k]=p[k].filter(uid=>uid!==o.uid);
    return finish('สูญเสีย '+species[o.sp].n+' Lv.'+o.lv);
   }
  }
  if(kind==='item'){
   const id=pick(rng,Object.keys(p.items).filter(k=>goods[k]&&p.items[k]>0&&!goods[k].rareLoot&&k!=='godSeal'));
   if(id){if(!--p.items[id])delete p.items[id];return finish('เสีย '+goods[id].n+' ×1')}
  }
  const loss=Math.floor(p.gold*(rate||.1));p.gold-=loss;
  return finish('ตอบผิด · เสีย '+loss+' เหรียญ');
 }
 // A costly branch is locked only after the server validates and commits its cost.
 function actions(title,text,list,warning=''){
  const visible=list.map((a,i)=>{
   const e=a.effects||{},costs=[a.detail,e.costGold&&e.costGold+' เหรียญ',e.costItem&&goods[e.costItem].n,
    e.costPotion&&'ยาฟื้น HP 1 ขวด',e.costGear&&'เลือกอุปกรณ์ 1 ชิ้น',e.costHP&&'HP '+Math.round(e.costHP*100)+'%',
    e.costMP&&'MP '+Math.round(e.costMP*100)+'%',(e.battle||a.requireVictory)&&'ต้องชนะการต่อสู้'].filter(Boolean);
   return {...a,detail:costs.join(' · ')};
  });
  if(!choosing&&r.branch==null){
   const result=menu(title,text,visible,warning);
   for(const c of result.story.choices)if(list[c.id].effects?.costGear){
    c.gear=[...new Set(p.owned)].filter(id=>gear[id]&&!gear[id].legend&&!gear[id].worldLegend&&!/^(sun|wl_|lg)/.test(id)&&!Object.values(p.eq).includes(id))
     .map(id=>({id,name:gear[id].n}));
   }
   return result;
  }
  if(r.branch==null){
   const a=take(list);
   pay(a.effects||{});
   r.branch=data.choice;
  }
  const a=list[r.branch];
  if((a.requireVictory||a.effects?.battle)&&!r.trialWon)return trial(place==='secret'?'guard':'tale','ต้องชนะการต่อสู้เพื่อดำเนินเรื่องต่อ');
  return null;
 }
 if(place==='secret'){
  const d=inZone(stories.locations,zone),override=inZone(stories.secrets,zone);
  const s=p.secrets;
  if(completed(p,d))return finish('คุณเคยรับรางวัลสถานที่ลับนี้แล้ว');
  if(!r.entered&&seen(p,d))return finish('คุณเคยสำรวจสถานที่ลับนี้แล้ว');
  r.entered=true;
  const site=s.locations[d.id]??={choices:{},completed:false};site.discovered=true;
  if(d.answers?.length&&!r.solved){
   if(!choosing)return menu(d.thai||d.name,[d.intro,d.clue,d.question].filter(Boolean).join('\n'),
    d.answers.map(label=>({label})),'ตอบผิดเสีย HP 50% ของพลังสูงสุด หากหมดสติจะออกจากป่า');
   if(!d.answers[data.choice])fail();
   r.revision++;
   if(data.choice!==d.correct){
    p.hp-=Math.ceil(team[0].st.hp*.5);
    return p.hp<=0?fall():finish('ตอบผิด · เสีย HP 50% ของพลังสูงสุด');
   }
   r.solved=true;
   return visitStory({engine,defs,member,zone,plan,record:r,data:{op:'visit'},rng,team});
  }
  const list=d.choices.map((c,i)=>({...override?.actions[i],label:override?.actions[i]?.label||c.name,
   detail:(!override||zone===7)?c.detail:'',requireVictory:c.requireVictory,effects:override?.actions[i]?.effects||{}}));
  if(choosing&&d.choices[data.choice]?.effects.some(e=>['stageSevenPet','questPet','trainingPet'].includes(e.type))&&p.pets.length>=defs.maxPets)fail('camp_full');
  const view=actions(d.thai||d.name,override?.scene||d.decision||d.intro,list);
  if(view)return view;
  const a=list[r.branch],choice=d.choices[r.branch];
  for(const e of choice.effects){
   if(e.type==='questPet')pet(z.rare,Math.min(e.level,p.lv));
   if(e.type==='trainingPet')pet(z.normal.filter(k=>species[k].ev?.length===2&&!species[k].legendary),1);
   if(e.type==='trainingWeapon'||e.type==='questWeapon'){
    if(e.quality==='legend')equip('lg'+zone+'_weapon_'+wt);
    else equip(pick(rng,Object.keys(gear).filter(k=>{
     const g=gear[k];return g.slot==='weapon'&&g.wt===wt&&(g.craft||g.rare)&&!g.legend&&!g.worldLegend&&g.lv<=(e.maxLevel||15);
    })));
   }
   if(e.type==='stageSevenGear')equip(pick(rng,defs.eclipse.filter(usable)));
   if(e.type==='stageSevenPet')pet(Object.keys(species).filter(k=>species[k].legendary&&!species[k].solar&&!species[k].noseal),60);
  }
  if(d.gold)coin(d.gold);
  for(const [id,n] of Object.entries(d.rewardItems||{}))item(id,n);
  apply(a.effects,'secret:'+d.id,d.thai||d.name);
  Object.assign(site,{completed:true,choices:{main:choice.id},guardWon:!!r.trialWon,outcome:a.outcome||choice.outcome,results:out});
  s.flags[d.id+':evidence']=true;s.claims[d.id+':decision']=true;
  return finish(site.outcome);
 }
 if(place==='taleEvent'){
  const d=inZone(stories.special,zone),key='special:'+d.id;
  if(t.consequences[key])return finish('คุณเคยพบเหตุการณ์นี้แล้ว');
  const view=actions(d.title,d.scene,d.actions);if(view)return view;
  const a=d.actions[r.branch];apply(a.effects,key,d.title);
  t.consequences[key]={key,zone,branch:r.branch,outcome:a.outcome,title:d.title,at:t.serial};
  return finish(a.outcome);
 }
 if(!['villager','taleFollow'].includes(place))fail();
 if(!r.quest){
  const active=pending(p,zone)||stories.quests.find(d=>d.zone===zone&&d.kind==='short'&&t.quests[d.id]?.status==='active');
  const candidates=stories.quests.filter(d=>d.zone===zone&&(!t.quests[d.id]||d.kind==='short'));
  const d=active||pick(rng,candidates);
  if(!d||!active&&Object.values(t.quests).filter(q=>q.status==='active').length>=6)return finish('ชาวบ้านทักทายคุณ · ไม่มีภารกิจใหม่');
  r.quest=d.id;
 }
 const d=stories.quests.find(o=>o.id===r.quest);
 let q=t.quests[d.id];
 if(q?.status!=='active'){
  if(q?.status==='completed'&&d.kind!=='short')return finish('จบภารกิจไปแล้ว');
  if(!choosing)return menu(d.title,d.intro,[{label:'รับภารกิจ',detail:d.targets.length?'เดินทางต่อไปยัง'+zones[d.targets[0]].name:'ติดตามชาวบ้านที่ทางแยกถัดไป'}]);
  take([{}]);
  q=t.quests[d.id]={id:d.id,kind:d.kind,status:'active',run:t.serial,acceptedAt:t.serial,progress:0,targets:[...d.targets],nextDepth:plan.depth+1,repeat:!!t.shortClaims[d.id]};
  if(d.kind==='short'&&place==='villager')return {...finish('รับภารกิจแล้ว · ตามชาวบ้านที่ทางแยกถัดไป'),shortFollow:plan.depth+1};
  if(d.kind!=='short')return finish('รับภารกิจแล้ว · เดินทางไปยัง'+zones[d.targets[0]].name);
  return visitStory({engine,defs,member,zone,plan,record:r,data:{op:'visit'},rng,team});
 }
 if(d.kind!=='short'&&q.targets[q.progress]!==zone)return finish('จุดหมายถัดไป · '+zones[q.targets[q.progress]].name);
 if(q.progress+1<q.targets.length){
  if(!choosing)return menu(d.title,d.clues?.[q.progress]||d.scene,[{label:'ตรวจสอบเบาะแส'}]);
  take([{}]);q.progress++;return finish('พบเบาะแส · ไปต่อที่'+zones[q.targets[q.progress]].name);
 }
 const view=actions(d.title,d.scene,d.actions);if(view)return view;
 const a=d.actions[r.branch],e=a.effects,short=d.kind==='short';
 const source='quest:'+d.id;
 const [min,max]=zones[d.zone].levels;
 const base=(short?35:d.kind==='medium'?100:180)+min*(short?4:10);
 apply(e,source,d.title);
 coin(Math.round(base*(q.repeat ? .25 : 1)));
 t.shortClaims[d.id]=t.serial;
 if(short)item('pot');
 else{
  const pool=Object.keys(gear).filter(id=>{
   const g=gear[id];
   return (g.craft||g.rare||g.rareLoot)&&!g.legend&&!g.worldLegend&&!g.eventCraft&&!/^(lg|sun|wl_)/.test(id)&&g.lv<=Math.min(p.lv,max)&&usable(id);
  });
  if(pool.length)equip(pick(rng,pool));
 }
 t.consequences[source]??={key:source,zone:d.zone,title:d.title,branch:r.branch,outcome:a.outcome,at:t.serial};
 Object.assign(q,{status:'completed',completedAt:t.serial,branch:r.branch,outcome:a.outcome});
 return finish(a.outcome);
}
