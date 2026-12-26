// The invited friend must be on the hex field from the first turn, act alone and keep their wounds.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8').replace(/\r\n/g,'\n');
const menu=read('tools/town-walk-demo/menu.html'),arena=read('battle-ui-v1/training-forest/arena.html');
// The bridge as the game ships it: from its header to the floor lookup that follows it.
const start=menu.indexOf("// Runs in the original game's lexical scope, before the opening initiative roll.");
const bridge=menu.slice(start,menu.indexOf('const dungeonFloor=',start));
assert(start>0&&bridge.length>1000);

function encounter({floor='mine-floor-1',host='HOST',friendLevel=20}={}){
 const friend={code:'PAL',name:'Pal',cls:'mage',gender:'female',lv:friendLevel,eq:{},hp:70,mp:30,party:[7,8],
  pets:[{uid:7,sp:'wisp',hp:40,mp:9},{uid:8,sp:'golem',hp:0,mp:0}]};
 const store={'soulbeast-dungeon-party-v1':JSON.stringify({host,friend})};
 const c=vm.createContext({params:new URLSearchParams({dungeon:floor}),
  sessionStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=v;}},
  document:{createElement:()=>({}),head:{appendChild(){}},documentElement:{dataset:{}}},
  PERSISTENT_AILMENTS:['poison'],CLS:{mage:{}},SP:{wisp:{},golem:{}},SK:{attack:{},hire:{gc:1}}});
 vm.runInContext(`
  let S={P:{code:'HOST',name:'Host',cls:'mage',lv:20,hp:90,mp:50,party:[1],pets:[{uid:1,sp:'golem',hp:60,mp:5}]}};
  const B=()=>S.battle,clsSum=()=>2,blog=()=>{};let rounds=0;
  function playerUnit(){return {id:'P',kind:'player',side:'ally',name:S.P.name,cls:S.P.cls,lv:S.P.lv,hp:S.P.hp,mp:S.P.mp,skills:['attack','hire'],status:{}}}
  function petUnit(p){return {id:'pet'+p.uid,uid:p.uid,kind:'pet',side:'ally',sp:p.sp,hp:p.hp,mp:p.mp,status:{}}}
  function battleSlotGroup(){}function battleHasRoom(){}function battlePlaceUnit(){}function vBattle(){}function battleAction(){}
  function syncBack(){}function portrait(){}function newRound(){rounds++}function checkEnd(){}function endBattle(){}
  S.battle={allies:[playerUnit(),petUnit(S.P.pets[0])],enemies:[{id:'e0',hp:100,st:{hp:100,patk:10,matk:10,pdef:10,mdef:10,spd:10}}],used:[]};`,c);
 vm.runInContext(bridge,c);
 return {run:code=>vm.runInContext(code,c),store};
}
const ids=e=>JSON.parse(e.run('JSON.stringify(B().allies.map(u=>[u.id,u.owner]))'));
for(const floor of ['mine-floor-1','desert-floor-2','jungle-floor-3','snow-floor-4','castle-floor-5','deep-mine-floor-6','lava-floor-7']){
 const e=encounter({floor});e.run('joinDungeonFriend()');
 assert.deepEqual(ids(e),[['P','P'],['pet1','P'],['dungeon-friend','dungeon-friend'],['dungeon-friend-pet','dungeon-friend']],floor);
 assert.equal(e.run('JSON.stringify(B().enemies[0])'),JSON.stringify({id:'e0',hp:180,st:{hp:180,patk:18,matk:18,pdef:18,mdef:18,spd:10}}),'two fighters meet stronger enemies');
 assert.equal(e.run('rounds'),0,'joining does not start a legacy round');
 e.run('newRound()');assert.equal(ids(e).length,4,'a later legacy round cannot add the friend twice');
 e.run(`B().allies[2].hp=11;B().allies[3].hp=3;syncBack()`);
 const saved=JSON.parse(e.store['soulbeast-dungeon-party-v1']).friend;
 assert.equal(saved.hp,11);assert.equal(saved.pets[0].hp,3);
}
{const e=encounter({friendLevel:5});e.run('joinDungeonFriend()');assert.equal(ids(e).length,4,'levels gained inside do not drop the friend');}
for(const other of [{host:'OTHER'},{floor:'regional-1'}]){const e=encounter(other);e.run('joinDungeonFriend()');assert.equal(ids(e).length,2);assert.equal(e.run('B().enemies[0].hp'),100);}
{const e=encounter();e.run('newRound()');assert.equal(ids(e).length,4,'legacy field still joins the friend');}

assert.match(menu,/startBattle\(enemies,plan\.kind,plan\.zoneId,undefined,entry\);if\(soloDungeon\)joinDungeonFriend\(\);render\(\);/);
const rule=arena.match(/const friendly=.*\n const automatic=.*/)[0];
const s={units:[{id:'a'},{id:'b',owner:'a'},{id:'c',partyFriend:true},{id:'d',owner:'c'},{id:'e',owner:'d'}]};
const automatic=vm.runInNewContext(rule.replace('const automatic','var automatic')+';automatic',{s,liveDungeon:false,auto:false,petAuto:false,H:{current:()=>s.units[0],human:()=>true}});
assert.deepEqual(s.units.map(u=>automatic(u)),[false,false,true,true,true]);
console.log('Dungeon friend joins the hex field on all seven floors.');
