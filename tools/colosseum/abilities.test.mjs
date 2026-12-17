import {Match} from './match.mjs';
import {distance,TEAM_ARENA,FLAT,cellCenter,canRaidBase} from './arena.mjs?v=team-bot-tactics-1';
import {updateSkills,fieldWalk} from './abilities.mjs';
import {inSight} from './sight.mjs';
function ok(n,msg='check'){if(!n)throw Error(msg)}
function eq(a,b){ok(a===b||Math.abs(a-b)<1e-6,a+' != '+b)}
function setup(cls,mode='team'){
 const room=new Match('DEBUG',0,Math.random,mode),p=room.join({cls,name:'S',botCareer:true}),q=room.join({cls:'mage',name:'T'}),ally=room.join({cls:'mage',name:'A'});
 if(mode==='team')room.join({cls:'mage',name:'B'});
 for(const u of room.players)room.command(u,{type:'ready',ready:true},0);
 room.command(p,{type:'start'},0);
 for(const u of room.players)Object.assign(u,{x:630,y:270,hp:1000,maxHp:1000,safeUntil:0});
 eq(p.baseCls,cls);
 const cast=(now=3000,pos={})=>room.command(p,{type:'fieldSkill',...pos},now);
 const mob=(x,y,side=1)=>{const u={id:crypto.randomUUID(),side,x,y,hp:100,maxHp:100,infantry:true};room.infantry.push(u);return u};
 return {p,q,room,ally,cast,mob};
}
Deno.test('meteor validates range and values server side then hits only the 350 diameter at impact',()=>{
 const {room,p,q,ally,mob,cast}=setup('mage'),base=room.bases.find(b=>canRaidBase(0,b,room.bases));
 for(const u of [p,q,ally])Object.assign(u,{x:base.x,y:base.y});
 const edge=mob(p.x,p.y+175/FLAT),out=mob(p.x+175.1,p.y);
 for(const pos of [{},{x:NaN,y:1},{x:p.x+301,y:p.y}])cast(3000,pos);
 eq(room.meteors.length,0);
 cast(3000,{x:p.x,y:p.y});cast(3100,{x:p.x,y:p.y});eq(room.meteors.length,1);
 updateSkills(room,3649);eq(q.hp,1000);updateSkills(room,3650);
 eq(q.hp,750);eq(p.hp,1000);eq(ally.hp,1000);eq(edge.hp,50);eq(out.hp,100);eq(base.hp,base.maxHp*.75);
 cast(62999,{x:p.x,y:p.y});eq(room.meteors.length,0);cast(63000,{x:p.x,y:p.y});eq(room.meteors.length,1);
});
for(const cls of ['archer','thief'])Deno.test(cls+' hidden from enemy view and map, ambush on collision, +25% for 15s',()=>{
 const {room,p,q,cast,ally}=setup(cls);
 Object.assign(p,cellCenter(3,1));Object.assign(q,cellCenter(3,1));ally.x+=1000;room.players[3].x+=1300;room.traps.controller.list=[];
 cast();ok(p.hiddenWalk);ok(!room.snapshot(q,3050).players.find(u=>u.id===p.id).x);
 ok(!room.teamMapUnits(1).some(u=>u.id===p.id));
 const x=p.x;fieldWalk(room.arena,null,p,1,0,.05);eq(p.x-x,15);
 room.tick(3100,.05);eq(p.phase,'battle');eq(q.hp,750);
 ok(!p.hiddenWalk);
});
Deno.test('druid lands safely automatically or manually inside wall; 450 sight',()=>{
 for(const manual of [true,false]){
  const {p,room,cast}=setup('druid');cast();
  ok(inSight(p,{x:p.x+450,y:p.y}));ok(!inSight(p,{x:p.x+451,y:p.y}));
  let wall;
  for(let i=2;i<20&&!wall;i++)if(!room.arena.fits(i*180+90,450))wall=cellCenter(i,2);
  Object.assign(p,wall);ok(!room.arena.fits(p.x,p.y));
  if(manual)cast(3200);else updateSkills(room,18000);
  ok(!p.flying&&room.arena.fits(p.x,p.y));eq(p.skillReady,63000);cast(18500);ok(!p.flying);
 }
});
Deno.test('summoner blink retains facing on release and crosses obstacles, ends on valid floor',()=>{
 const {p,room,cast}=setup('summoner');
 let found=false;
 for(let y=270;y<5000&&!found;y+=180)for(let x=270;x<4000;x+=180){
  if(TEAM_ARENA.fits(x,y)&&TEAM_ARENA.fits(x+800,y)&&!TEAM_ARENA.clearPath({x,y},{x:x+800,y})){
   Object.assign(p,{x,y});found=true;break;
  }
 }
 ok(found);const start={...p};
 for(const seq of [1,2])room.command(p,{type:'move',seq,x:seq===1?1:0,y:0},2999);
 cast();eq(distance(p,start),800);eq(p.x,start.x+800);ok(room.arena.fits(p.x,p.y));
});
Deno.test('merchant oldest mine removed, friendly units, boss and shadows ignored; 100 radius',()=>{
 const {p,room,q,ally,cast,mob}=setup('merchant');
 for(let i=0;i<3;i++){p.x=600+i*400;cast(3000+60000*i)}
 eq(room.mines.length,2);eq(room.mines[0].x,1000);
 ally.x=1000;mob(1000,p.y,0);q.x=600;room.shadows.push({x:1000,y:p.y});room.bosses.push({x:1000,y:p.y});
 updateSkills(room,123001);eq(room.mines.length,2);
 const s=mob(1000,p.y),out=mob(1101,p.y);q.x=1100;updateSkills(room,123050);
 eq(s.hp,25);eq(q.hp,600);eq(p.hp,1000);eq(ally.hp,1000);eq(out.hp,100);eq(room.mines.length,1);
});
Deno.test('gunner enhanced shots hit players, troop and tower once per shot for 5 s',()=>{
 const {p,q,room,cast,mob,ally}=setup('gunner');
 const b=room.bases.find(b=>canRaidBase(0,b,room.bases));
 for(const u of [p,q,ally])Object.assign(u,{x:b.x,y:b.y});
 const s=mob(b.x+80,b.y),out=mob(b.x+101,b.y);mob(b.x+160,b.y,0);
 cast();
 for(let t=3000;t<=8200;t+=50)updateSkills(room,t);
 eq(q.hp,750);eq(ally.hp,1000);eq(p.hp,1000);eq(s.hp,85);eq(out.hp,100);eq(b.hp,b.maxHp-25);eq(p.activeUntil,0);
});
Deno.test('survival has no friendly team and skill KO credited exactly once',()=>{
 const {room,p,q,cast}=setup('mage','survival');
 q.hp=50;cast(3000,{x:p.x,y:p.y});updateSkills(room,3650);updateSkills(room,3670);
 eq(q.phase,'dead');eq(p.kills,1);eq(p.points,20);eq(p.hp,1000);
});

import {serve} from './server.mjs';
Deno.test('two actual local clients can cast a valid field skill and observe cooldown on the server',async()=>{
 const abort=new AbortController(),server=serve({port:0,signal:abort.signal,onListen(){}});
 const host='127.0.0.1:'+server.addr.port,clients=[];
 const connect=async()=>{
  const w=new WebSocket('ws://'+host+'/ws',{headers:{Origin:'http://'+host}}),msgs=[];
  clients.push(w);w.onmessage=e=>msgs.push(JSON.parse(e.data));
  await new Promise((yes,no)=>{w.onopen=yes;w.onerror=no});
  return {send:m=>w.send(JSON.stringify(m)),wait:async test=>{
   for(let i=0;i<100;i++){const msg=msgs.find(test);if(msg)return msg;await new Promise(r=>setTimeout(r,25))}
   throw Error(JSON.stringify(msgs.slice(-2).map(m=>[m.type,m.phase,m.message,m.skillReady])));
  }};
 };
 try{
  for(const f of ['abilities.mjs','ability-art.mjs','art/field-fx/circle5.webp','art/field-fx/smoke14.webp','art/field-fx/skyfeather.glb','art/field-fx/hawk.png',
   'meteor-vfx.generated.mjs','art/field-fx/meteor_rock.webp','art/field-fx/meteor_atlas.webp',
   'art/field-fx/meteor_projectile.png','art/field-fx/meteor_fracture.png']){
   const res=await fetch('http://'+host+'/'+f);eq(res.status,200);await res.arrayBuffer();
  }
  const a=await connect();a.send({type:'create',name:'Mage',cls:'mage'});
  const welcome=await a.wait(m=>m.type==='welcome');
  const b=await connect();b.send({type:'join',name:'Scout',cls:'archer',code:welcome.room});
  await b.wait(m=>m.type==='welcome');
  a.send({type:'ready',ready:true});b.send({type:'ready',ready:true});
  await a.wait(m=>m.canStart);a.send({type:'start'});
  const start=await a.wait(m=>m.phase==='match'),me=start.players.find(u=>u.id===start.me);
  await b.wait(m=>m.phase==='match');
  a.send({type:'fieldSkill',x:me.x,y:me.y});b.send({type:'fieldSkill'});
  const seen=await a.wait(m=>m.fieldFx?.some(e=>e.kind==='meteor'));
  eq(seen.skillReady,seen.fieldFx.find(e=>e.kind==='meteor').at+60000);
  const hidden=await b.wait(m=>m.skillReady>0);
  ok(hidden.players.find(u=>u.id===hidden.me).hiddenWalk);
 }finally{for(const w of clients)w.close();abort.abort();await server.finished}
});
Deno.test('storm hits on three contacts half a second apart, checks front, allies, occlusion, tower and enemy movement',()=>{
 const {room,p,q,ally,cast,mob}=setup('swordsman');
 Object.assign(p,{x:450,faceX:1,faceY:0});
 const edge=mob(750,270),beyond=mob(750.1,270),behind=mob(449,270),friend=mob(490,270,0);
 const blocked=mob(490,270),wide=mob(460,270+105/FLAT);
 room.arena={...room.arena,clearPath:(a,b)=>b!==blocked};
 const b=room.bases.find(b=>b.side===1);Object.assign(b,{x:480,y:270});const hp=b.hp;
 cast();eq(p.skillReady,63000);
 updateSkills(room,3249);eq(q.hp,1000);
 updateSkills(room,3250);eq(q.hp,880);eq(edge.hp,85);
 p.faceX=-1;cast(3400);
 updateSkills(room,3749);eq(edge.hp,85);q.x=430;
 updateSkills(room,3750);eq(edge.hp,70);eq(q.hp,880);
 q.x=600;updateSkills(room,4250);updateSkills(room,4500);
 eq(edge.hp,55);eq(q.hp,760);eq(ally.hp,1000);eq(b.hp,hp);eq(p.activeUntil,0);
 for(const m of [beyond,behind,friend,blocked,wide])eq(m.hp,100);
});
Deno.test('storm late tick resolves exactly three slashes, shield halves each slash',()=>{
 const {room,p,q,cast}=setup('swordsman');
 Object.assign(q,{baseCls:'gladiator',x:670});p.faceX=1;p.faceY=0;
 room.arena={...room.arena,clearPath:()=>true};
 room.command(q,{type:'fieldSkill'},3000);cast();
 updateSkills(room,4570);updateSkills(room,5000);
 eq(q.hp,820);
});
Deno.test('storm golden shield halves tower impact and trap before lethal clamp, expires exactly at eight seconds',()=>{
 const {room,p,cast}=setup('gladiator');
 cast();eq(p.activeUntil,11000);eq(p.skillReady,63000);
 const bolt=at=>{room.baseBolts=[{base:room.bases.find(b=>b.side===1),side:1,target:p,warp:p.warp,damage:80,at}];room.siegeBases(at)};
 bolt(3050);eq(p.hp,960);
 room.hitWalker(p,30,3200);eq(p.hp,930);
 room.traps.controller.update=()=>[{kind:'explode',trap:{type:'blast'},hit:[p.id]}];
 p.hp=60;room.updateTraps(3600,.05);eq(p.hp,10);
 p.hp=1000;bolt(10999);eq(p.hp,960);bolt(11000);eq(p.hp,880);
});
Deno.test('storm shield protects from meteor and enemy merchant mines',()=>{
 for(const kind of ['merchant','mage']){
  const {room,p,q,cast}=setup(kind);
  q.baseCls='gladiator';room.command(q,{type:'fieldSkill'},3000);
  cast(3000,{x:p.x,y:p.y});updateSkills(room,3700);
  eq(q.hp,kind==='merchant'?800:875);
 }
});

Deno.test('meteor crater lasts until hex fade-out, without another hit',()=>{
 const {room,p,q,cast}=setup('mage');
 cast(3000,{x:p.x,y:p.y});
 const f=room.fieldFx.find(e=>e.kind==='meteor');
 eq(f.impactAt,3650);eq(f.end,6030);
 for(const now of [3650,3800,5000,6029]){
  updateSkills(room,now);eq(q.hp,750);ok(room.fieldFx.includes(f));
 }
 updateSkills(room,6030);ok(!room.fieldFx.includes(f));eq(q.hp,750);
});

import {aegisCast,meteorSigil} from './ability-art.mjs';
Deno.test('axe invocation plays once over running while protection stays on',()=>{
 const {room,p,q,cast}=setup('gladiator');cast();
 const view=room.snapshot(q,3475).players.find(u=>u.id===p.id);
 const action=aegisCast(view,3475,true,false);
 ok(action?.moving&&action.kind==='aegis');eq(action.progress,475/1100);
 for(const t of [2999,4100,7999,8000])ok(!aegisCast(view,t,false,false));
 ok(!aegisCast(view,3475,true,true));eq(view.activeUntil,11000);
});
Deno.test('meteor sigil follows the caster and never moves the impact',()=>{
 const {room,p,q,cast}=setup('mage');
 const x=p.x;cast(3000,{x,y:p.y});p.x+=44;
 const view=room.snapshot(q,3430).players.find(u=>u.id===p.id);
 eq(view.activeUntil,3950);
 const starts=[];
 const ctx=new Proxy({translate:(...point)=>starts.push(point),createRadialGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]??(()=>{})});
 for(const t of [2999,3430,3950])meteorSigil(ctx,view,t,false);
 eq(starts.length,1);eq(starts[0][0],x+44);eq(starts[0][1],view.y*FLAT);
 eq(room.fieldFx.find(f=>f.kind==='meteor').x,x);
 updateSkills(room,3950);eq(p.activeUntil,0);
});

for(const mode of ['team','survival']){
 Deno.test(mode+' thunder wounds transfer to hex and cannot affect bosses',()=>{
  const {p,room,cast}=setup('swordsman',mode),beast=room.shadows[0];
  Object.assign(beast,{x:p.x+30,y:p.y});p.faceX=1;p.faceY=0;
  const boss={...beast,boss:true};room.bosses=[boss];
  cast();updateSkills(room,4250);
  eq(beast.hp,beast.maxHp*.55);eq(boss.hp,boss.maxHp);
  room.encounter(p,beast,4300,true);
  const enemy=room.battles.get(p.battle).enemies[0];
  eq(enemy.hp,beast.hp);eq(enemy.st.hp,beast.maxHp);
 });
 Deno.test(mode+' thunder kills a wounded beast once',()=>{
  const {p,room,cast}=setup('swordsman',mode),beast=room.shadows[0];
  room.shadows=[beast];Object.assign(beast,{x:p.x+30,y:p.y,hp:1});p.faceX=1;p.faceY=0;
  cast();updateSkills(room,3250);eq(beast.phase,'rest');eq(beast.hp,0);
  const credit=room.solo?p.points:p.beastKills;ok(credit>0);
  updateSkills(room,4550);eq(room.solo?p.points:p.beastKills,credit);
 });
 Deno.test(mode+' ambush carries 75% HP into the fight for the contact target only',()=>{
  const {p,q,ally,room,cast}=setup('thief',mode);
  q.baseCls='mage';q.hp=q.maxHp=100;cast();room.encounter(q,p,3001);
  const b=room.battles.get(p.battle);
  eq([...b.allies,...b.enemies].find(u=>u.kind==='player'&&u.sealer===q.id).hp,75);
  eq(ally.hp,1000);ok(!p.hiddenWalk);eq(p.skillReady,63000);
 });
}
Deno.test('veil KO does not bring a dead opponent into the hex match',()=>{
 const {p,q,room,cast}=setup('archer');q.hp=240;cast();room.encounter(p,q,3010);
 eq(p.kills,1);eq(p.phase,'walk');eq(q.phase,'dead');ok(!p.hiddenWalk);eq(room.battles.size,0);
});
Deno.test('hawk heals on exact seconds and reveals enemies and explosives only to the flying observer',()=>{
 const {p,q,ally,room,cast}=setup('druid');p.hp=400;
 Object.assign(q,{x:p.x+400,baseCls:'thief'});
 room.command(q,{type:'fieldSkill'},3000);room.mines=[{owner:q,x:q.x,y:q.y}];
 room.traps.controller.list=[{id:'near',x:p.x+10,y:q.y,type:'blast'}];
 const check=()=>room.snapshot(p,3010);
 cast();updateSkills(room,3999);eq(p.hp,400);
 const snap=check();eq(snap.players.find(e=>e.id===q.id).x,q.x);ok(snap.mines[0].enemy);ok(snap.traps[0].detected);
 ok(snap.mapUnits.some(e=>e.id===q.id));ok(!room.snapshot(ally,3010).mapUnits.some(e=>e.id===q.id));
 updateSkills(room,4000);eq(p.hp,420);updateSkills(room,5100);eq(p.hp,440);
 cast(6100);eq(p.hp,460);ok(!p.flying);eq(check().mines.length,0);eq(check().traps.length,0);
 updateSkills(room,8000);eq(p.hp,460);
});
Deno.test('hawk awards exactly 15 ticks and caps HP',()=>{
 const {p,room,cast}=setup('druid');p.hp=500;cast();updateSkills(room,18010);eq(p.hp,800);ok(!p.flying);
 p.hp=995;cast(63001);updateSkills(room,64001);eq(p.hp,1000);
});
Deno.test('blink heals the caster, nearby team and troops for six ticks in a moving 200 diameter',()=>{
 const {p,q,room,cast,mob,ally}=setup('summoner');p.faceX=1;p.faceY=0;
 p.hp=100;cast();eq(p.activeUntil,9000);
 Object.assign(q,{x:p.x,hp:200});Object.assign(ally,{x:p.x+100,hp:500});
 const u=mob(p.x,p.y+99/FLAT,0),dead=mob(p.x,p.y,0),enemy=mob(p.x,p.y);
 u.hp=20;dead.hp=0;enemy.hp=10;
 updateSkills(room,3999);eq(p.hp,100);updateSkills(room,4000);eq(ally.hp,600);eq(u.hp,30);
 p.x-=120;updateSkills(room,5000);eq(ally.hp,600);eq(u.hp,30);
 p.x+=120;updateSkills(room,9100);eq(p.hp,700);eq(ally.hp,1000);eq(u.hp,70);
 eq(q.hp,200);eq(dead.hp,0);eq(enemy.hp,10);eq(p.activeUntil,0);
});
Deno.test('ammo fires to 400 units, never past that distance or after expiration',()=>{
 const {room,p,q,cast}=setup('gunner');room.bases=[];room.players=[p,q];
 room.arena={...room.arena,clearPath:()=>true,canSeeOpponent:()=>true};
 q.x=p.x+400.1;cast();updateSkills(room,3000);eq(q.hp,1000);
 q.x=p.x+400;updateSkills(room,3010);eq(q.hp,950);
 updateSkills(room,8000);eq(q.hp,950);
});


Deno.test('veil expires without damaging a late contact',()=>{
 const {p,q,room,cast}=setup('thief');
 cast();updateSkills(room,18000);ok(!p.hiddenWalk);
 room.encounter(p,q,18001);eq(q.hp,1000);eq(q.phase,'battle');
});
Deno.test('gladiator guard halves the ambush before combat',()=>{
 const {p,q,room,cast}=setup('archer');q.baseCls='gladiator';
 room.command(q,{type:'fieldSkill'},3000);cast();room.encounter(p,q,10999);
 eq(q.hp,875);eq(q.phase,'battle');
});
Deno.test('solo blink never heals bystanders even when standing inside the aura',()=>{
 const {p,q,room,cast}=setup('summoner','survival');p.hp=200;
 p.faceX=1;p.faceY=0;cast();Object.assign(q,{x:p.x,y:p.y,hp:300});
 updateSkills(room,9000);eq(p.hp,800);eq(q.hp,300);
});

for(const mode of ['team','survival']){
 for(const [cls,damage] of Object.entries({archer:250,thief:250,swordsman:120,mage:250,merchant:400,gunner:50})){
  Deno.test(mode+' '+cls+' exact lethal and overkill both give one normal kill without a duel',()=>{
   for(const excess of [0,1]){
    const {room,p,q,cast}=setup(cls,mode);
    for(const other of room.players)if(other!==q&&other!==p)other.x+=1200;
    room.bases=[];room.shadows=[];p.faceX=1;p.faceY=0;
    q.hp=damage-excess;q.earned=200;q.x=p.x+10;
    const before=room.score?.[p.side]||0;
    cast(3000,{x:q.x,y:q.y});
    if(p.hiddenWalk)room.encounter(q,p,3010);
    else updateSkills(room,3650);
    eq(q.hp,0);eq(q.phase,'dead');eq(p.phase,'walk');eq(room.battles.size,0);
    room.hitWalker(q,10,3650,null,p);updateSkills(room,4600);
    eq(p.kills,1);
    if(room.solo)eq(p.points,20);
    else{
     eq(q.deaths,1);eq(p.earned,cls==='thief'?50:40);
     eq(room.score[p.side]-before,cls==='thief'?30:20);
    }
   }
  });
 }
}
Deno.test('skill and ordinary soldier attacks award the same five points only on the killing hit',()=>{
 const {p,room,mob,cast}=setup('swordsman');p.faceX=1;p.faceY=0;
 const unit=mob(p.x+30,p.y);unit.hp=15;
 cast();updateSkills(room,3250);eq(unit.hp,0);eq(p.earned,5);
 updateSkills(room,4500);room.attackInfantry(p,unit,4600);eq(p.earned,5);
 const next=mob(p.x+30,p.y);next.hp=1;
 p.infantryStrike={id:next.id,nextAt:4700};room.attackInfantry(p,next,4700);eq(p.earned,10);
});

import {stepBot} from './practice.mjs';
function fieldBot(cls,mode='team'){
 const setupBot=setup(cls,mode),{p,q,ally,room}=setupBot;
 for(const other of room.players)if(other!==p&&other!==q)other.x+=1300;
 room.shadows=[];room.chests=[];room.infantry=[];room.bases=[];room.bosses=[];
 p.bot={routeSeed:1,role:'hunter',patrol:0,lane:0,planAt:9000,goal:{type:'patrol',point:{x:p.x+90,y:p.y}}};
 q.x+=105;
 return setupBot;
}
for(const cls of ['mage','swordsman','thief','archer','gladiator','gunner','merchant','druid','summoner']){
 Deno.test('field bot '+cls+' uses career skill with player cooldown',()=>{
  const {p,q,room,ally}=fieldBot(cls);
  const x=p.x;
  if(cls==='summoner'){
   room.arena={...room.arena,fits:()=>true};
   ally.hp=350;ally.x=p.x+800;
  }
  if(cls==='druid')p.hp=500;
  stepBot(room,p,3000,.05);
  eq(p.skillReady,63000);
  if(cls==='mage'){eq(room.meteors.length,1);eq(room.meteors[0].x,q.x)}
  if(cls==='swordsman'){eq(p.thunderHit,0);eq(p.thunderAngle,0)}
  if(cls==='thief'||cls==='archer'){ok(p.hiddenWalk);ok(p.x>x)}
  if(cls==='merchant')eq(room.mines.length,1);
  if(cls==='gladiator')eq(p.activeUntil,11000);
  if(cls==='gunner')eq(p.activeUntil,8000);
  if(cls==='druid'){ok(p.flying);ok(p.x>x)}
  updateSkills(room,4000);
  if(cls==='summoner'){eq(p.x,ally.x);eq(ally.hp,450)}
  if(cls==='druid')eq(p.hp,520);
  if(cls==='gunner')eq(q.hp,950);
  stepBot(room,p,4010,.05);eq(p.skillReady,63000);
 });
}
Deno.test('mage bot weighs clustered targets, ignores stealth and does not cast beyond sight',()=>{
 const {p,q,room,mob}=fieldBot('mage');
 q.x=p.x+301;stepBot(room,p,3000,0);ok(!p.skillReady);
 q.x=p.x+120;q.hiddenWalk=true;stepBot(room,p,3300,0);ok(!p.skillReady);
 const a=mob(p.x+45,p.y),b=mob(p.x+260,p.y);
 stepBot(room,p,3600,0);
 eq(room.meteors.length,1);
 for(const unit of [a,b])ok(distance(unit,room.meteors[0])<=175);
});
Deno.test('survival mage can cast on a visible opponent with the same side id',()=>{
 const {p,q,room}=fieldBot('mage','survival');
 const pt=room.sites.find(pos=>room.arena.bushAt(pos)===null&&room.arena.fits(pos.x+60,pos.y));
 Object.assign(p,pt);Object.assign(q,{x:p.x+60,y:p.y});
 stepBot(room,p,3000,0);eq(room.meteors.length,1);
});
