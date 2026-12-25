import {weighted,isBattle} from './forest-forks.mjs';
import {zones} from './forest-species.mjs';
import {visitStory} from './forest-stories.mjs';

const traps=[['ทรายดูด',20],['บ่อปลิง',12,25],['กำแพงเพลิง',25],['หลุมหนามพิษ',15],['หินถล่ม',22],['เถาวัลย์รัดคอ',10,10]];
const chests={
 bush:{wood:40,jade:24,azure:20,amethyst:10,gold:3,blood:3},
 mist:{wood:14,jade:18,azure:20,amethyst:22,gold:12,blood:14,legend:4},
 ruins:{wood:5,jade:14,azure:18,amethyst:30,gold:19,blood:14,legend:7}
};
const chestNames={wood:'หีบไม้',jade:'หีบหยก',azure:'หีบคราม',amethyst:'หีบอเมทิสต์',gold:'หีบทองคำ',blood:'หีบโลหิต',legend:'หีบโบราณแห่งตำนาน'};
const bonus={wood:.01,jade:.02,azure:.02,amethyst:.03,gold:.06,blood:.08,legend:.08};
const pick=(rng,list)=>list[Math.floor(rng()*list.length)];
const fail=()=>{throw Error('invalid_forest_visit')};
function group(engine,p,all=false){
 const view=engine.inventory(all?{...p,carried:p.pets.map(o=>o.uid)}:p);
 return [{o:p,st:view.stats},...view.pets.map(({uid,st})=>({o:p.pets.find(o=>o.uid===uid),st}))];
}
function restore({o,st},ratio){
 if(o.hp<=0)return;
 for(const key of ['hp','mp'])o[key]=Math.min(st[key],o[key]+Math.round(st[key]*ratio));
}
function hit(engine,p,index){
 const [name,h,m=0]=traps[index];
 for(const {o,st} of group(engine,p))if(o.hp>0&&(o===p||p.party.includes(o.uid))){
  o.hp=Math.max(1,o.hp-Math.round(st.hp*h/100));
  o.mp=Math.max(0,o.mp-Math.round(st.mp*m/100));
 }
 return 'กับดัก'+name+' · ผู้ผนึกและอสูรที่ออกสู้เสีย HP '+h+'%'+(m?' และ MP '+m+'%':'');
}
function syncMember(member){
 const {hp,mp,ailments,lv}=member.save.P;
 Object.assign(member,{hp,mp,ailments:ailments||{},level:lv});
}
// The same check also runs before combat for nearby party members joining early.
export function triggerTrap(engine,member,plan,record){
 if(!(plan.trap>=0)||record.trapped)return '';
 record.trapped=true;
 const msg=hit(engine,member.save.P,plan.trap);
 syncMember(member);
 return msg;
}
function reward(engine,defs,p,zone,plan,rng,warp){
 const [min,max]=zones[zone].levels,tier=zone===7?0:Math.min(5,zone-1);
 const {gear,goods,cures,seals}=defs;
 const out=[],rand=(a,b)=>a+Math.floor(rng()*(b-a+1));
 const add=(id,n=1)=>{p.items[id]=(p.items[id]||0)+n;out.push(goods[id].n+' ×'+n)};
 const coin=n=>{p.gold+=n;out.push(n+' เหรียญ')};
 const equip=id=>{
  if(!gear[id])throw Error('invalid_forest_gear');
  p.owned.push(id);if(gear[id].legend)(p.legend??={})[id]=1;
  out.push(gear[id].n);
 };
 function legendary(){
  if(zone===7)return false;
  const z=zone===8?6:zone;
  p.legend??={};
  const slot=pick(rng,defs.slots.filter(s=>!p.legend[z+'_'+s]));
  if(!slot)return false;
  p.legend[z+'_'+slot]=1;
  equip('lg'+z+'_'+slot+(slot==='weapon'?'_'+defs.weapon(p.cls):''));
  return true;
 }
 const drop=(t,special)=>equip(special?pick(rng,defs.special.filter(k=>gear[k].lv<=max+6)):pick(rng,defs.baseSlots)+'_'+Math.min(t,5));
 const seal=seals[Math.min(4,tier)],pot=['pot','pot','pot2','pot2','pot3','pot3'][tier];
 const team=group(engine,p,plan.place==='cleanse');
 switch(plan.place){
  case 'spring':
   team.forEach(v=>restore(v,.35));return 'ลำธารใสฟื้น HP และ MP 35% ให้ผู้ผนึกและอสูรที่พกมาที่ยังมีสติ';
  case 'cleanse':
   for(const v of team){v.o.ailments={};restore(v,.1)}
   return 'ล้างสถานะผิดปกติให้ผู้ผนึกและอสูรทุกตัว ฟื้น HP และ MP 10% ให้ผู้ที่ยังมีสติ';
  case 'revival':{
   const down=team.filter(({o})=>o!==p&&o.hp<=0);
   for(const {o,st} of down){o.hp=st.hp;o.mp=Math.round(st.mp*.5)}
   if(down.length)return 'ชุบชีวิตอสูร '+down.length+' ตัว ฟื้น HP เต็มและ MP ครึ่งหนึ่ง';
   const target=team.filter(v=>v.o.hp<v.st.hp).sort((a,b)=>a.o.hp/a.st.hp-b.o.hp/b.st.hp)[0];
   if(!target)return 'ทุกคนมี HP เต็มแล้ว';
   const before=target.o.hp;target.o.hp=Math.min(target.st.hp,before+Math.round(target.st.hp*.5));
   return 'ผู้ที่บาดเจ็บหนักที่สุดฟื้น HP '+(target.o.hp-before);
  }
  case 'shrine':{
   const r=rng();
   if(r<.45)return 'เทพประทานพร · ได้ EXP '+engine.forestBlessing(p,max)+' พร้อมอสูรในทีม';
   if(r<.75)add(seal,2);
   else{for(const {o,st} of team)if(o.hp>0)o.mp=st.mp;return 'แสงศักดิ์สิทธิ์ฟื้น MP เต็มให้ผู้ที่ยังมีสติ'}
   return out.join(' · ');
  }
 }
 if(plan.event==='greeting')return 'นักเดินทางกล่าวทักทายแล้วเดินจากไป';
 if(plan.event==='empty')return 'เดินผ่านม่านหมอกมาได้อย่างปลอดภัย แต่ไม่พบอะไร';
 if(plan.event==='gift'){
  if(!(rng()<.15&&legendary())){
   const items=[seal,['pot','pot2','pot2','pot3','pot3','pot3'][tier],pick(rng,cures),'eth'];
   for(const id of items.slice(0,rand(2,4)))add(id);
  }
  return 'นักเดินทางมอบ '+out.join(' · ');
 }
 if(plan.event==='herb'){add('pot');return 'พบสมุนไพร ได้'+out[0]}
 if(plan.event!=='chest')fail();
 const type=weighted(rng,chests[plan.place]),base=rand(6,14)*min+rand(5,20);
 if(warp&&zone!==7&&(type==='blood'||type==='legend')&&rng()<.10)return null;
 let c=type;
 if(c==='legend'){
  if(p.cleared>0&&rng()<.01){equip(pick(rng,defs.eclipse));coin(base*2)}
  else if(legendary())coin(base*2);
  else c='gold';
 }
 if(c==='wood'){coin(base);add(pot,rand(1,2));if(rng()<.4)add(tier>=3?'eth2':'eth')}
 if(c==='jade'){for(let i=0;i<3;i++)add(pick(rng,cures));add(pot);if(rng()<.35)add('allcure')}
 if(c==='azure'){add(seal,rand(2,3));if(rng()<.3&&tier<4)add(seals[tier+1])}
 if(c==='amethyst'){drop(tier+(rng()<.2?1:0),rng()<.35);if(rng()<.15)equip('wp_'+defs.weapon(p.cls)+Math.min(5,tier+2))}
 if(c==='gold'){if(rng()<.12)legendary();coin(base*4);drop(tier+1,rng()<.6);add(seals[Math.min(4,tier+1)]);add(pot,2);add('allcure')}
 if(c==='blood'){
  if(rng()<.18)legendary();
  out.push(hit(engine,p,rand(0,5)));coin(base*3);drop(tier+1,true);drop(tier,false);
  add(seals[Math.min(4,tier+1)],2);add('rev');
 }
 if(rng()<bonus[type])add('revivePotion');
 return chestNames[c]+' · '+out.join(' · ');
}

function stock(defs,p,record,rng){
 const scale=defs.merchant(p.cls)?.85:1;
 if(!record.weapons){
  const pool=Object.keys(defs.gear).filter(k=>{
   const g=defs.gear[k];return g.slot==='weapon'&&g.craft&&!g.legend&&!g.worldLegend&&g.lv<=Math.max(10,p.lv+8);
  });
  record.weapons=[];
  while(pool.length&&record.weapons.length<2)record.weapons.push(pool.splice(Math.floor(rng()*pool.length),1)[0]);
 }
 const items=[];
 for(const [id,g] of Object.entries({...defs.goods,teleportScroll:{n:'ใบเทเลพอร์ต',fixedPrice:30,d:'ใช้เดินทางหลังออกจากป่า'}})){
  const cost=Math.round((g.fixedPrice??Math.round(g.price*scale))*1.25);
  if(g.worldLegend||g.rareLoot||id==='fusionSeal'||!Number.isSafeInteger(cost)||cost<=0)continue;
  const tab=g.seal?1:g.hp||g.mp||g.rev||g.cure?0:2;
  items.push({id,name:g.n,detail:g.d,tab,cost,lv:g.lv||1,held:p.items[id]||0});
 }
 for(const id of record.weapons){
  const g=defs.gear[id];
  items.push({id,name:g.n,tab:3,cost:Math.max(500,Math.round(Math.round(g.price*scale)*1.75)),lv:g.lv,sold:!!record.sold?.includes(id)});
 }
 return items;
}
export function nearSite(zone,place,{x,y}){
 const target=zone===6&&['village','exit'].includes(place)?[0,38]:place==='exit'?[44,-15]:place==='village'?[1.05,-17]:[1.05,-11.9];
 return Number.isFinite(x)&&Number.isFinite(y)&&Math.hypot(x-target[0],y-target[1])<=(place==='exit'?3.5:place==='village'?3:12);
}
export function visit({engine,defs,member,zone,plan,won,record,data,rng=Math.random,warp=false}){
 const p=member.save.P,{op}=data,place=plan.place;
 if(op==='trap'){
  if(!(plan.trap>=0)||!Number.isFinite(data.x)||!Number.isFinite(data.y)||Math.hypot(data.x,data.y+29)>4)fail();
  return {message:triggerTrap(engine,member,plan,record)||'ผ่านกับดักแล้ว'};
 }
 if(!nearSite(zone,place,data)||isBattle(plan)&&!(plan.guard&&won))fail();
 if(record.chestPortal)plan={...plan,place:'warp',storyId:'portal'};
 if(plan.storyId){
  const story=visitStory({engine,defs,member,zone,plan,record,data,rng,team:group(engine,p)});
  syncMember(member);
  return {...story,claimed:!!record.claimed,gold:p.gold};
 }
 const result={};
 const trap=triggerTrap(engine,member,plan,record);
 if(place==='village'){
  if(op!=='visit'&&op!=='buy')fail();
  let items=stock(defs,p,record,rng);
  record.revision??=0;
  if(op==='buy'){
   if(data.revision!==record.revision)throw Error('stale_purchase');
   const item=items.find(it=>it.id===data.id),n=data.quantity;
   if(!item||item.sold||!Number.isSafeInteger(n)||n<1||!Number.isSafeInteger(n*item.cost)||data.unit!==item.cost)fail();
   if(p.gold<n*item.cost)throw Error('insufficient_gold');
   if(item.tab===3){
    if(n!==1)fail();
    (record.sold??=[]).push(item.id);p.owned.push(item.id);
   }else{
    if(item.lv>p.lv||!Number.isSafeInteger(item.held+n))fail();
    p.items[item.id]=item.held+n;
   }
   p.gold-=n*item.cost;record.revision++;
   result.message='ซื้อ'+item.name+' ×'+n+' สำเร็จ';
   items=stock(defs,p,record,rng);
  }
  Object.assign(result,{items,revision:record.revision,level:p.lv});
 }else if(place==='hospital'){
  if(!['visit','heal'].includes(op))fail();
  const team=group(engine,p);
  result.cost=Math.round((5+p.lv*4)*1.5);
  result.full=team.every(({o,st})=>o.hp>=st.hp&&o.mp>=st.mp&&!Object.values(o.ailments||{}).some(Boolean));
  if(op==='heal'&&!record.claimed&&!result.full){
   if(p.gold<result.cost)throw Error('insufficient_gold');
   for(const {o,st} of team){o.hp=st.hp;o.mp=st.mp;o.ailments={}}
   p.gold-=result.cost;record.claimed=true;result.full=true;result.message='รักษาผู้ผนึกและอสูรที่พกมาครบแล้ว';
  }
 }else{
  if(op!=='visit'||place==='exit')fail();
  if(record.claimed)result.message='รับผลจากจุดนี้แล้ว';
  else{
   result.message=reward(engine,defs,p,zone,plan,rng,warp);
   if(result.message===null){
    record.chestPortal=true;
    const gate=visit({engine,defs,member,zone,plan,won,record,data,rng});
    return {...gate,message:trap,portal:true};
   }
   record.claimed=true;
  }
 }
 if(trap)result.message=trap+' · '+result.message;
 syncMember(member);
 return {...result,claimed:!!record.claimed,gold:p.gold};
}
