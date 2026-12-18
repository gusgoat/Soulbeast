// From the solo hex battle roster, including stage-specific boosts.
const trainingForestBosses=[
 {id:'jackalope',name:'หัวหน้าฝูงแจ็กคาโลป'},
 {id:'wisp',name:'ราชันย์วิลโอเดอะวิสป์'},
 {id:'mandrake',name:'ราชันย์แมนเดรก'}
];
const forestBossStages={
 'training-1':{name:'ป่าฝึกหัด',level:5,teamKey:'trainingBoss',bosses:trainingForestBosses},
 'moon-1':{name:'ป่าแสงจันทร์',level:9,addEqualLevelHelper:true,teamKey:'moonBoss',bosses:[
   {id:'tanuki',name:'ราชาทานุกิ',stageBoost:{
     hp:[1.5],attack:[1.5,1.15,1.2,1.1],defense:[1.5,1.2,1.2]
   }},
   {id:'lunar-stag',name:'กวางราชันย์จันทร์'},
   {id:'thorn-queen',name:'ราชินีหนาม'}
 ],helpers:['kappa','wisp','mandrake','jackalope','tanuki','raiju','pixie','kodama','redcap','nekomata',
   'amabie','moon-tortoise','iron-armadillo','moss-treant','goblin','silver-fox','moon-cat']},
 'immortal-1':{name:'หุบเขาหมอกเซียน',level:17,bossStatScales:[.90],addEqualLevelHelper:true,teamKey:'mistValleyBoss',bosses:[
   {id:'kitsune',name:'จิ้งจอกพันปี',stageBoost:{
     hp:[1.5],attack:[1.5,1.15,1.1],defense:[1.5,1.3,1.2]
   }},
   {id:'mist-serpent',name:'อสรพิษม่านหมอก'},
   {id:'crow-emperor',name:'จักรพรรดิอีกา'}
 ],helperLevel:14,helpers:['kitsune','tengu','griffin','nilmangkorn','jorogumo','baku','harpy','kelpie','nue','kinnaree','salamander','coral-crab','eagle','mermaid','crocodile']},
 'desert-1':{name:'ทะเลทรายสุสานทอง',level:25,bossStatScales:[1.15,1.10],addEqualLevelHelper:true,teamKey:'goldenTombBoss',bosses:[
   {id:'sphinx',name:'สฟิงซ์ผู้เฝ้าสุสาน',stageBoost:{
     hp:[1.5],attack:[1.5,1.15,1.1,1.1],defense:[1.5,1.3,1.2,1.2]
   }},
   {id:'sand-colossus',name:'ยักษ์ทรายสุริยะ'},
   {id:'scorpion-pharaoh',name:'ฟาโรห์แมงป่อง'}
 ],helperLevel:22,helpers:['sphinx','basilisk','cerberus','manticore','yeti','golem','minotaur','mummy',
   'scarab','cyclops','wendigo','obsidian-rhino','bastion-golem','night-horse','desert-witch','mummy-king']},
 'dragon-1':{name:'ยอดเขามังกรหลับ',level:37,bossStatScales:[1.10,1.10],addEqualLevelHelper:true,teamKey:'sleepingDragonBoss',bosses:[
   {id:'dragon-young-evolved',name:'มังกรเพลิงโบราณ',stageBoost:{
     hp:[1.25],attack:[1.15],defense:[1.2]
   }},
   {id:'storm-wyvern',name:'ไวเวิร์นพายุคลั่ง'},
   {id:'frost-lich',name:'ลิชน้ำแข็งนิรันดร์'}
 ],helperLevel:33,helperCount:2,helpers:['dragon-young','naga','hydra','thunderbird','gargoyle','jiangshi',
   'banshee','bunyip','wyvern','glacier-bear','thunder-gorilla','ice-wolf','fire-imp','stone-lion'],
   equalLevelForms:{'dragon-young':'dragon-young-evolved',naga:'naga-king',thunderbird:'thunderbird-storm',
     gargoyle:'gargoyle-stone',jiangshi:'jiangshi-century'}},
 'heaven-1':{name:'แดนสวรรค์ล่มสลาย',level:50,teamKey:'fallenHeavenBoss',
   stageBoost:{hp:[1.5],attack:[1.5,1.15,1.2],defense:[1.5,1.3,1.1]},
   bosses:[
     {id:'nidhogg',name:'นีดฮ็อกผู้กัดกินรากโลก',pair:true},
     {id:'fallen-seraph',name:'เซราฟปีกหัก'},
     {id:'sun-devourer',name:'อสูรกลืนตะวัน'}
   ],helperLevel:45,helperCount:2,helpers:['behemoth','ifrit','nidhogg','jormungandr','chimera','ammit',
     'roc-king','rajasi-gold','jade-bull','celestial-deer','storm-drake']},
 'castle-throne':{name:'ปราสาทจอมมาร',level:60,teamKey:'demonCastleBoss',
   stageBoost:{hp:[1.4],attack:[1.08],defense:[1.08]},
   bosses:[
     {id:'demonlord',name:'จอมมารผู้ครองรัตติกาล',stageBoost:{hp:[1.4],attack:[1.08,.85],defense:[1.08]}},
     {id:'vampire-queen',name:'ราชินีแวมไพร์'},
     {id:'abyss-emperor',name:'จักรพรรดิอเวจี'}
   ],helperLevel:40,helperCount:2,commanderJobs:[
     'kensei','shogun','sbsummon','sbwar','templar','eternal','warlord','bloodwar',
     'sniper','wildlord','maestro','dirge','archmage','elementalist','necro','enchanter',
     'mastersmith','mechanic','biochem','goldalch','gunsaint','bounty','cannoneer','demolisher',
     'wildgod','packlord','archdruid','stormcaller','masterthief','trickster','ninja','ronin',
     'beastking','sealmaster','soulsage','spiritlord'
   ]},
 'darkforest-1':{name:'ป่าทมิฬพันธนาการ',level:60,bossStatScales:[1.7],teamKey:'darkBindingBoss',
   bosses:[{id:'solar-ferroth',name:'เฟอร์รอธ จักรพรรดิปีศาจเหล็กทมิฬ',partner:{id:'solar-mortivar',name:'มอร์ทิวาร์ จอมเวทอันเดดนิรันดร์'}}],
   fixedHelpers:[{id:'myriapod',level:45},{id:'tricephalos',level:45}]}
};
function selectForestBoss(stage,encounter,rng=Math.random){
 const i=encounter==='rematch'?Math.floor(rng()*stage.bosses.length):0;
 const boss={stageBoost:stage.stageBoost,statScales:stage.bossStatScales??[],...stage.bosses[i],level:stage.level};
 const pickHelper=level=>({id:stage.helpers[Math.floor(rng()*stage.helpers.length)],level});
 if(stage.fixedHelpers)boss.helpers=stage.fixedHelpers.map(h=>({...h}));
 else if(stage.commanderJobs){
   const pool=stage.commanderJobs.slice();
   boss.helpers=Array.from({length:stage.helperCount},()=>{
     const [job]=pool.splice(Math.floor(rng()*pool.length),1);
     return {id:job+'-male',level:stage.helperLevel,commander:true};
   });
 }else boss.helpers=stage.helperLevel?Array.from({length:stage.helperCount??1},()=>pickHelper(stage.helperLevel)):[];
 // Only stages 2–5 add a same-level beast to the original boss roster.
 if(stage.addEqualLevelHelper){
   boss.equalLevelHelper=pickHelper(stage.level);
   boss.equalLevelHelper.id=stage.equalLevelForms?.[boss.equalLevelHelper.id]??boss.equalLevelHelper.id;
 }
 return boss;
}

export function bossFor(zone,rng=Math.random){
 const name=['','moon-1','immortal-1','desert-1','dragon-1','heaven-1','castle-throne','training-1','darkforest-1'][zone];
 return selectForestBoss(forestBossStages[name],'boss',rng);
}
