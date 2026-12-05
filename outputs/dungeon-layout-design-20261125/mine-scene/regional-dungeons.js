'use strict';

const regionalDungeonPlans={
 hemant:{name:'นครน้ำแข็งใต้ขุนเขา',floors:[
  {source:4,name:'ปากถ้ำหิมะ',theme:'ice',boss:'เฟนเรียร์',beast:'fenrir',level:15,gate:[1516,193],secret:[455,132,'โถงผลึกหลังม่านน้ำแข็ง']},
  {source:6,name:'เหมืองใต้ธารน้ำแข็ง',theme:'mine',boss:'ออโรริออน มังกรแสงเหนือ',beast:'legend2_aurorion',level:29,gate:[142,199],secret:[793,202,'คลังแร่เก่าในหน้าผา']},
  {source:5,name:'นครหิมะที่ถูกฝัง',theme:'ice',boss:'วาลคิรีรุ่งอรุณ',beast:'dawn_valkyrie',level:44,gate:[406,220]},
  {source:7,name:'วิหารใต้ธารน้ำแข็ง',theme:'ice',boss:'คริโอสเทล กวางมงกุฎเหมันต์',beast:'solar_cryostag',level:60,gate:[836,207]}
 ]},
 pana:{name:'วิหารใต้ธารมรกต',floors:[
  {source:3,name:'โพรงหลังน้ำตก',theme:'roots',boss:'อสรพิษม่านหมอก',beast:'mist_serpent',level:15,gate:[226,192],secretName:'โถงรากไม้ใต้ดิน'},
  {source:1,name:'ถ้ำลำน้ำมรกต',theme:'roots',boss:'อิกดราซิล ผู้พิทักษ์รากจักรวาล',beast:'legend2_yggwarden',level:44},
  {source:2,name:'ซากวิหารมรกต',theme:'temple',boss:'ธาลัสซีร์ นาคราชมหาสมุทร',beast:'solar_thalassyr',level:60,secretName:'ห้องใต้ฐานวิหาร'}
 ]}
};

// Keep drawn routes and collision authoritative. Move a doorway prompt only
// to the nearest available part of its approach when a prop occupies its base.
function regionalApproach(map,point){
 const level=point.level||'road';
 const near=(x,y)=>map.walkable(x,y,level)&&(point.kind==='atlasChest'||!map.depth(x,y,level));
 if(near(point.x,point.y))return {x:point.x,y:point.y,level};
 for(let r=2;r<=56;r+=2)for(let i=0;i<32;i++){
  const angle=i*Math.PI/16,x=point.x+r*Math.cos(angle),y=point.y+r*Math.sin(angle);
  if(near(x,y))return {x,y,level};
 }
 throw Error('No walkable approach for '+point.name+' on '+map.name);
}

function makeRegionalFloor(map,plan,index,total,questRun){
 const doorPoint=prop=>{
  const opening=mineDoorOpening(prop,prop.h??prop.w);
  return {x:(opening.left+opening.right)/2,y:opening.top+2,level:prop.level};
 };
 const gate=plan.gate?{x:plan.gate[0],y:plan.gate[1]}:
  doorPoint(map.props.find(p=>p.key===(map.mineField?'bossGate':'dressedGate')));
 const secret=map.interactions.find(p=>p.kind==='secretTemple'||p.kind==='secretGrove');
 const special=(p,group,name)=>{
  const orig=regionalApproach(map,{...p,name});
  return {...orig,name,group,kind:'regionalRoom',plan,index,total,camp:p.camp,floor:plan.source,
   interactionRadius:p.interactionRadius??(group==='camp'?11:14)};
 };
 const bossSite=special(gate,'boss','ห้องบอส · '+plan.boss);
 const campProps=map.props.filter(p=>p.key==='camp');
 const camps=map.camps.map(site=>{
  // Camp sites can be moved and scaled by the map's authored prop layout.
  const distance=p=>Math.hypot(p.x-site.x,p.y-site.y);
  const p=campProps.reduce((best,prop)=>distance(prop)<distance(best)?prop:best);
  const point={...site,x:p.x+p.w*.015,y:p.y+(p.baseOffset||0)-(p.h??p.w)*.16+1,level:p.level};
  return special(point,'camp',site.name);
 });
 const secretPoint=secret?.kind==='secretTemple'?doorPoint(map.props.find(p=>p.key==='temple')):
  secret||(plan.secret&&{x:plan.secret[0],y:plan.secret[1]});
 const secretSite=secretPoint&&special(secretPoint,'secret',plan.secretName||plan.secret[2]);
 if(secretSite)secretSite.questRun=questRun;
 const spawn=regionalApproach(map,{...map.spawn,level:map.spawn.atlasLevel,name:'จุดเริ่ม'});
 const previous=index>0?{...spawn,kind:'regionalPrevious',name:'กลับชั้น '+index}:null;
 const interactions=[...map.interactions.filter(p=>p.kind==='atlasChest'||p.kind==='deepMinePassage'||p.kind==='chest'),
  ...camps,bossSite,...(secretSite?[secretSite]:[]),...(previous?[previous]:[])];
 Object.assign(map,{name:'ชั้น '+(index+1)+' / '+total+' · '+plan.name,regional:true,plan,index,total,
  spawn:{x:spawn.x,y:spawn.y,atlasLevel:spawn.level,under:false},camps,bossSite,secretSite,previous,interactions});
 map.patrols=makeRegionalPatrols(map,plan.source);
 map.questPoints=makeRegionalQuestPoints(map,plan.source);
 return map;
}

function makeRegionalRoom(site,art){
 const {group,plan,camp,index,total}=site,boss=group==='boss',secret=group==='secret';
 const width=group==='camp'?154:185,height=group==='camp'?101:121;
 const layout=mineRoomLayouts[group==='camp'?camp-1:4];
 const outline=secret?[[17,57],[35,28],[65,16],[120,14],[150,30],[171,55],[157,81],[126,91],
  [112,107],[73,110],[56,95],[33,88]]:layout.outline;
 const floor=mineShoreline(outline),field=mineFloorField(width,height,c=>c.fill(floor),3);
 const palette={ice:['oreCyan','orePurple','cliff'],mine:['oreGold','oreCyan','cliff'],
  roots:['fungi','shrub2','bank1'],temple:['oreCyan','dressedPillar','sandstone1']}[plan.theme];
 const decor=group==='camp'?layout.decor.map(([key,x,y,w])=>({key:key.startsWith('ore')?palette[0]:key,x,y,w})):
  [{key:palette[0],x:41,y:74,w:17},{key:palette[1],x:147,y:77,w:17},
   {key:'lamp',x:58,y:81,w:6},{key:'lamp',x:128,y:83,w:6},{key:palette[0],x:123,y:26,w:18}];
 const exit={x:group==='camp'?76:93,y:group==='camp'?81:99,kind:'exit',name:'กลับแผนที่ชั้น '+(index+1)};
 const props=[...decor];
 for(let i=0;i<outline.length;i++){
  const [x,y]=outline[i], [bx,by]=outline[(i+1)%outline.length],n=Math.ceil(Math.hypot(bx-x,by-y)/20);
  for(let j=0;j<n;j++){
   const px=x+(bx-x)*j/n,py=y+(by-y)*j/n;
   if(Math.abs(px-exit.x)<22&&py>exit.y-9)continue;
   props.push({key:palette[2],x:px,y:py,w:22+(i+j)%3*3,h:10+(i+j)%3,flip:!!(i%2)});
  }
 }
 if(secret&&!site.outcome)site.outcome=site.questRun.outcome(site);
 const guarded=!secret||site.outcome==='sentry';
 if(!mineGuardProgress.has(site))mineGuardProgress.set(site,{hp:guarded?(boss?100:secret?75:50):0,opened:false});
 const progress=mineGuardProgress.get(site);
 const interactions=[exit];
 let guard,chest,trap;
 if(guarded&&progress.hp){
  const spot=group==='camp'?mineRoomTreasure[camp-1].guard:[85,61];
  const size=boss?(plan.beast==='solar_thalassyr'?57:39):secret?29:13;
  guard={key:'campGuard'+(camp||1),kind:'guard',name:boss?plan.boss+' Lv '+plan.level:secret?'ผู้พิทักษ์ห้องลับ':'โจรเฝ้าค่าย',
   x:spot[0],y:spot[1],w:size};
  if(boss||secret)Object.assign(guard,{modelId:boss?plan.beast:'wendigo',h:guard.w,foot:boss?[8,4]:[5,3],castsShadow:false});
  props.push(guard);interactions.push(guard);
 }
 if(!secret||['treasure','sentry'].includes(site.outcome)){
  const spot=group==='camp'?mineRoomTreasure[camp-1].chest:[116,59];
  chest={key:boss||secret?'mineChest':'campChest',kind:'guardedChest',
   name:guarded?(group==='camp'?'หีบสมบัติค่าย':'หีบสมบัติบอส'):'หีบสมบัติห้องลับ',x:spot[0],y:spot[1],w:19};
  props.push(chest);interactions.push(chest);
 }
 if(boss&&index+1<total){
  const stair={key:'stairs',kind:'regionalNext',name:'ขึ้นชั้น '+(index+2),x:91,y:39,w:35};
  props.push(stair);interactions.push({...stair,y:48});
 }
 if(secret&&site.outcome==='quest'){
  const quest=regionalQuests[plan.source];
  const giver={key:quest.npc,kind:'regionalQuest',name:quest.giver,source:plan.source,x:91,y:59,w:13};
  props.push(giver,{key:'gear',x:108,y:62,w:10});interactions.push(giver);
 }
 if(secret&&site.outcome==='trap'&&!progress.trapSpent)trap={x:93,y:63,radius:12,remaining:null};
 return {name:boss?'ห้องบอส · '+plan.boss:site.name,regionalInterior:true,site,progress,guard,chest,trap,
  width,height,floor,field,props,exit,boss,falls:[],interactions,walkable:mineRoomWalkable(field,width,height,props,art)};
}
