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
// Keys are the authored map numbers, shared by walking and hex encounters.
// Each catalog model (including evolutions) belongs to exactly one habitat.
const regionalHabitats={
 4:{land:'ice_wolf silver_fox jackalope yeti eagle moon_cat griffin harpy raiju wendigo roc redcap',
    water:'kelpie mermaid'},
 6:{land:'glacier_bear iron_armadillo cyclops golem goblin obsidian_rhino salamander fire_imp wisp_ghostfire redcap_coldblood gargoyle dragon_young',
    water:'abyss_turtle kelpie_haunt'},
 5:{land:'bastion_golem night_horse zombie golem_steel yeti_mountain gargoyle_stone jiangshi jiangshi_century banshee demon_knight wisp_death_lantern nekomata_evolved nue_dark cerberus cerberus_orthros griffin_war wendigo_hungry',
    water:'bunyip bunyip_death kelpie_spirit'},
 7:{land:'celestial_deer yeti_king raiju_deity storm_drake thunderbird_storm thunderbird_lord griffin_king golem_adamant wyvern_storm gargoyle_demon roc_king nue_king behemoth dragon nidhogg cyclops_smith tengu_dai',
    water:'amabie_seer jormungandr naga_great moon_tortoise'},
 3:{land:'mandrake kodama tanuki pixie pixie_flower kitsune tengu nekomata baku kinnaree',
    water:'crocodile naga kappa amabie',shore:'coral_crab'},
 1:{land:'moss_treant thunder_gorilla jorogumo jorogumo_maiden jorogumo_queen kodama_ancient kodama_sacred mandrake_screamer mandrake_queen tanuki_shifter tanuki_thousand pixie_titania tengu_karasu raiju_thunder kitsune_six thunderbird nue void_mantis wisp',
    water:'kappa_warrior kappa_king nilmangkorn nilmangkorn_war nilmangkorn_royal naga_king hydra'},
 2:{land:'stone_lion jade_bull minotaur sphinx mummy mummy_king jiangshi_king desert_witch scarab scarab_gold scarab_khepri basilisk basilisk_stone basilisk_king rajasi rajasi_gold ifrit manticore ammit chimera cerberus_final salamander_lord dragon_young_evolved redcap_king kitsune_nine kinnaree_queen wyvern'}
};
for(const habitat of Object.values(regionalHabitats)){
 for(const key of Object.keys(habitat))habitat[key]=habitat[key].split(' ');
}
function regionalLevelRange(source){
 for(const {floors} of Object.values(regionalDungeonPlans)){
  const i=floors.findIndex(p=>p.source===source);
  if(i>=0)return [i?floors[i-1].level+1:1,floors[i].level];
 }
}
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

function regionalBeastLevel(model,range,requested,random=Math.random){
 const evo=window.LivingBeastCatalog.species[model.sp].ev[model.form-1];
 const max=range[1],min=Math.min(max,Math.max(range[0],evo?.[0]||1));
 if(Number.isInteger(requested)&&requested>=min&&requested<=max)return requested;
 return min+Math.floor(random()*(max-min+1));
}
function regionalWildPack(source,contact,random=Math.random){
 const habitat=regionalHabitats[source];
 const pool=Object.values(habitat).find(ids=>ids.includes(contact));
 if(!pool)throw Error('unknown_regional_patrol');
 const count=globalThis.hemantEncounterRules.rollShadowCount(random);
 return [contact,...Array.from({length:count-1},()=>pool[Math.floor(random()*pool.length)])];
}
globalThis.regionalWildPack=regionalWildPack;

function regionalSecretOutcome(roll){
 return roll<.35?'treasure':roll<.65?'quest':roll<.85?'sentry':'trap';
}
function partySecretOutcome(room,source){
 if(!Object.values(regionalDungeonPlans).some(plan=>plan.floors.some(f=>f.source===source&&(f.secret||f.secretName))))return null;
 let hash=2166136261;
 for(const ch of source+'/'+room.toLowerCase())hash=Math.imul(hash^ch.charCodeAt(0),16777619);
 return regionalSecretOutcome((hash>>>0)/4294967296);
}
globalThis.partySecretOutcome=partySecretOutcome;

// Six rows. The guardian occupies both central rows with its three-cell footprint.
function regionalBossSpots(helpers){
 const spots=[{row:3,depth:1}];
 for(let i=0;i<helpers;i++){
  const flank=Math.floor(i/2);
  spots.push({row:i%2?4+flank%2:1-flank%2,depth:[1,2,0][Math.floor(flank/2)%3]});
 }
 return spots;
}
globalThis.regionalBossSpots=regionalBossSpots;

function regionalGuardIdentity(source,level,camp){
 const classes=level>=40?['shogun','dirge','archmage','ninja']:level>=25?['samurai','ranger','sage','assassin']:['swordsman','archer','mage','thief'];
 const index=(source+camp-1)%classes.length;
 return {cls:classes[index],gender:(source+camp)%2?'male':'female'};
}
globalThis.regionalGuardIdentity=regionalGuardIdentity;
function regionalEncounterPlan(floor,kind,species,catalog,requestedLevel,camp=1){
 if(!floor?.regional||!['bandit','shadow'].includes(kind))return null;
 const local=regionalPatrolKinds[floor.floor],zone=floor.battleZone||1;
 let units;
 if(kind==='bandit'){
  const level=floor.maxLevel;
  const guard=regionalGuardIdentity(floor.floor,level,camp);
  const cls=catalog.classes.find(c=>c.id===guard.cls);
  units=[{type:'human',cls:guard.cls,gender:guard.gender,lv:level},...Array.from({length:Math.min(2,cls.capacity)},()=>({type:'pet',sp:local,lv:level}))];
 }else{
  const range=[floor.minLevel,floor.maxLevel];
  units=regionalWildPack(floor.floor,species).map((id,index)=>{
   const model=window.LivingBeastCatalog.models.find(m=>m.id===id);
   return {type:'beast',sp:model.sp,form:model.form,lv:regionalBeastLevel(model,range,index===0?requestedLevel:undefined)};
  });
 }
 return {kind:kind==='bandit'?'bandit':'wild',zoneId:zone,zoneIds:[zone],units};
}
