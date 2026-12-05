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

const regionalPatrolKinds={1:'goblin',2:'mummy',3:'silver_fox',4:'ice_wolf',5:'wendigo',6:'stone_lion',7:'fire_imp'};
function regionalBattleFloor(id,species){
 const match=/^regional-(hemant|pana)-([1-4])$/.exec(id||'');
 if(!match)return null;
 const floors=regionalDungeonPlans[match[1]].floors,index=Number(match[2])-1,plan=floors[index];
 if(!plan)return null;
 const base=MineFloors.get(plan.source),helper=regionalPatrolKinds[plan.source];
 return {...base,id,name:plan.name,regional:true,boss:plan.beast,bossName:plan.boss,bossLevel:plan.level,bossForm:0,
  helper,helperName:species[helper].n,helperForm:0,helperLevel:Math.max(1,plan.level-4),mini:'wendigo',miniName:'ผู้พิทักษ์ห้องลับ',miniLevel:plan.level,
  minLevel:index===0?1:floors[index-1].level+1,maxLevel:plan.level};
}

function regionalEncounterPlan(floor,kind,species,catalog){
 if(!floor?.regional||!['bandit','shadow'].includes(kind))return null;
 const level=floor.minLevel+Math.floor(Math.random()*(floor.maxLevel-floor.minLevel+1));
 const local=regionalPatrolKinds[floor.floor],zone=floor.battleZone||1;
 let units;
 if(kind==='bandit'){
  const classes=catalog.classes.filter(c=>c.tier===(level>=40?2:level>=25?1:0));
  const cls=classes[Math.floor(Math.random()*classes.length)];
  units=[{type:'human',cls:cls.id,lv:level},...Array.from({length:Math.min(2,cls.capacity)},()=>({type:'pet',sp:local,lv:level}))];
 }else{
  const sp=floor.floor!==2&&species==='abyss_turtle'?species:local;
  units=[{type:'beast',sp,lv:level}];
 }
 return {kind:kind==='bandit'?'bandit':'wild',zoneId:zone,zoneIds:[zone],units};
}
