'use strict';

const regionalQuests={
 4:{name:'แสงเหนือในถ้ำ',giver:'นายพรานแห่งขุนเขา',npc:'campGuard2',
  story:'พายุหิมะดับดวงผลึกที่ใช้บอกทางกลับถ้ำ ช่วยจุดให้ครบทั้งสามแล้วกลับมาบอกข้าที',
  done:'จุดผลึกครบแล้ว กลับไปหานายพรานในโถงผลึก',thanks:'จากนี้คนเดินทางจะมองเห็นทางกลับถ้ำแล้ว',
  coins:60,tonics:1,steps:[
   {x:466,y:602,location:'แยกริมผา',name:'ผลึกนำทางริมผา',key:'oreCyan',verb:'จุดผลึก',stays:true},
   {x:829,y:192,location:'สะพานไม้เหนือธารน้ำแข็ง',name:'ผลึกนำทางเหนือธารน้ำแข็ง',key:'oreCyan',verb:'จุดผลึก',stays:true},
   {x:1235,y:290,location:'ลานหิมะตะวันออกเฉียงเหนือ',name:'ผลึกนำทางลานหิมะ',key:'oreCyan',verb:'จุดผลึก',stays:true}]},
 6:{name:'รอกที่หยุดกลางเหว',giver:'ช่างรอกประจำเหมือง',npc:'campGuard3',
  story:'รอกขนแร่หยุดกลางเหว ช่วยตามหาเฟืองกับชุดเครื่องมือ แล้วเอาไปซ่อมที่ทางเดินข้างลิฟต์แร่',
  done:'ซ่อมรอกสำเร็จ กลับไปหาช่างรอกในคลังแร่เก่า',thanks:'รอกเดินอีกครั้งแล้ว ข้าจะกลับไปขนแร่ได้เสียที',
  coins:90,tonics:1,steps:[
   {x:1413,y:549,location:'ลานผาฝั่งตะวันออก',name:'เฟืองทองเหลือง',key:'gear',verb:'เก็บเฟือง'},
   {x:1189,y:127,location:'สะพานหินชั้นบน',name:'ชุดเครื่องมือช่างรอก',key:'gear',verb:'เก็บเครื่องมือ'},
   {x:1016,y:238,location:'ทางเดินข้างลิฟต์แร่',name:'รอกขนแร่',key:'cart',verb:'ซ่อมรอก',stays:true}]},
 3:{name:'เสียงเรียกหลังม่านน้ำ',giver:'ผู้ดูแลโพรงรากไม้',npc:'campGuard2',
  story:'นักสำรวจของเราหายไประหว่างตามทางน้ำตก ลองตามรอยที่ทิ้งไว้จนเจอตัวเขา แล้วกลับมาบอกข้าที่โพรงนี้',
  done:'พบนักสำรวจและบอกทางกลับแล้ว ไปแจ้งผู้ดูแลโพรงรากไม้',thanks:'เขารู้ทางกลับแล้ว ขอบใจที่ไปตามหาถึงใต้น้ำตก',
  coins:60,tonics:1,steps:[
   {x:699,y:574,location:'สะพานหินกลางป่า',name:'รอยเชือกบนสะพานหิน',key:'gear',verb:'ตรวจร่องรอย'},
   {x:219,y:548,location:'ทางลงแอ่งใต้น้ำตก',name:'นักสำรวจที่หลงทาง',key:'campGuard1',verb:'ช่วยนักสำรวจ',stays:true}]},
 2:{name:'จารึกใต้สายน้ำ',giver:'นักอ่านจารึกแห่งวิหาร',npc:'campGuard4',
  story:'จารึกเปิดเมื่อแตะตราตามคำใบ้ «สายน้ำให้กำเนิด ดวงตะวันชี้ทาง ศิลาปิดผนึก» ลงไปหาตราทั้งสาม แล้วกลับมาหาข้าที่วิหาร',
  done:'ปลดผนึกจารึกแล้ว กลับไปหานักอ่านจารึกในห้องใต้ฐานวิหาร',thanks:'จารึกบันทึกทางน้ำเก่าของวิหาร ตอนนี้ข้าอ่านต่อได้แล้ว',
  coins:120,tonics:2,puzzle:true,steps:[
   {x:239,y:324,location:'ทางลาดลงโอเอซิส',name:'ตราสายน้ำ',key:'oreCyan',verb:'แตะตราสายน้ำ',stays:true},
   {x:546,y:75,level:'lower',location:'ซุ้มหินด้านเหนือ',name:'ตราดวงตะวัน',key:'oreGold',verb:'แตะตราดวงตะวัน',stays:true},
   {x:629,y:282,level:'temple',location:'ลานวิหารกลาง',name:'ตราศิลา',key:'dressedPillar',h:13,verb:'แตะตราศิลา',stays:true}]}
};

function createRegionalQuestRun(dungeon,questPreview,room){
 const key='soulbeast-regional-quests-v1:'+dungeon+(questPreview?':preview':'');
 const rollKey=source=>room?room.toLowerCase()+'/'+source:source;
 let data=null;
 try{data=JSON.parse(sessionStorage.getItem(key));}catch{}
 data??={};data.rolls??={};data.steps??={};data.used??=0;
 function save(){try{sessionStorage.setItem(key,JSON.stringify(data));}catch{}}
 function step(source){return data.steps[source]??0;}
 function setStep(source,value){data.steps[source]=value;save();}
 function wallet(){
  let coins=0,tonics=-data.used;
  for(const [source,quest] of Object.entries(regionalQuests))if(step(source)===quest.steps.length+2){
   coins+=quest.coins;tonics+=quest.tonics;
  }
  return {coins,tonics:Math.max(0,tonics)};
 }
 return {
  step,wallet,health:()=>data.hp??65,discovered:source=>data.rolls[rollKey(source)]==='quest'||step(source)>0,
  outcome(site){
   const source=site.plan.source,id=rollKey(source);
   if(site.outcome)return site.outcome;
   if(!data.rolls[id]){
    data.rolls[id]=room?partySecretOutcome(room,source):questPreview?'quest':regionalSecretOutcome(Math.random());
    save();
   }
   return data.rolls[id];
  },
  accept(source){if(step(source)!==0)return false;setStep(source,1);return true;},
  advance(point){
   const position=step(point.source),quest=regionalQuests[point.source];
   if(position<1||position>quest.steps.length)return null;
   if(position!==point.order+1){
    if(!quest.puzzle)return null;
    setStep(point.source,1);return 'ลำดับตราไม่ถูก · ตราทั้งสามคืนสภาพ ลองอ่านคำใบ้ในสมุดเควส';
   }
   const next=position+1;
   setStep(point.source,next);
   return next>quest.steps.length?quest.done:point.verb+'สำเร็จ · '+(quest.puzzle?'ประทับตราแล้ว '+position+'/'+quest.steps.length:
    'ไปที่'+quest.steps[next-1].location);
  },
  claim(source){
   const quest=regionalQuests[source];
   if(step(source)!==quest.steps.length+1)return false;
   setStep(source,quest.steps.length+2);return true;
  },
  rememberHealth(hp){if(data.hp!==hp){data.hp=hp;save();}},
  useTonic(hp,maximum=100){
   if(hp>=maximum||!wallet().tonics)return null;
   data.used++;save();return Math.min(maximum,hp+30);
  }
 };
}

function makeRegionalQuestPoints(map,source){
 const quest=regionalQuests[source];
 if(!quest)return [];
 return quest.steps.map((spec,order)=>{
  const level=spec.level||'road';
  const walkable=(x,y)=>map.walkable(x,y,level)&&!map.depth(x,y,level)&&
   map.interactions.every(point=>point.hidden||(point.level||'road')!==level||Math.hypot(x-point.x,y-point.y)>15);
  const spot=regionalApproach({...map,walkable},{...spec,level});
  return {...spec,...spot,source,order,kind:'regionalQuestObjective',w:spec.key==='cart'?13:9};
 });
}

function regionalQuestTargets(map,run){
 if(!map?.questPoints?.length||!run)return [];
 const source=map.plan.source,progress=run.step(source),quest=regionalQuests[source];
 if(progress<1||progress>quest.steps.length)return [];
 return quest.puzzle?map.questPoints:[map.questPoints[progress-1]];
}

function regionalQuestProps(map,run){
 if(!map?.questPoints?.length||!run)return [];
 const step=run.step(map.plan.source),active=regionalQuestTargets(map,run);
 return map.questPoints.flatMap(point=>{
  const done=point.order+1<step;
  if(!active.includes(point)&&!(done&&point.stays))return [];
  return [{point,done}];
 });
}
