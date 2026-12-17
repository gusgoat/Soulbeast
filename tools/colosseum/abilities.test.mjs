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
 eq(q.hp,750);eq(p.hp,1000);eq(ally.hp,1000);eq(edge.hp,50);eq(out.hp,100);eq(base.hp,base.maxHp*.85);
 cast(62999,{x:p.x,y:p.y});eq(room.meteors.length,0);cast(63000,{x:p.x,y:p.y});eq(room.meteors.length,1);
});
for(const cls of ['archer','thief'])Deno.test(cls+' hidden from enemy view, map and collision, +25% for 15s',()=>{
 const {room,p,q,cast,ally}=setup(cls);
 Object.assign(p,cellCenter(3,1));Object.assign(q,cellCenter(3,1));ally.x+=1000;
 cast();ok(p.hiddenWalk);ok(!room.snapshot(q,3050).players.find(u=>u.id===p.id).x);
 ok(!room.teamMapUnits(1).some(u=>u.id===p.id));
 const x=p.x;fieldWalk(room.arena,null,p,1,0,.05);eq(p.x-x,15);
 room.tick(3100,.05);eq(p.phase,'walk');
 updateSkills(room,18000);ok(!p.hiddenWalk);ok(room.snapshot(q,18000).players.find(u=>u.id===p.id).x);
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
 updateSkills(room,3250);eq(q.hp,880);eq(edge.hp,88);
 p.faceX=-1;cast(3400);
 updateSkills(room,3749);eq(edge.hp,88);q.x=430;
 updateSkills(room,3750);eq(edge.hp,76);eq(q.hp,880);
 q.x=600;updateSkills(room,4250);updateSkills(room,4500);
 eq(edge.hp,64);eq(q.hp,760);eq(ally.hp,1000);eq(b.hp,hp);eq(p.activeUntil,0);
 for(const m of [beyond,behind,friend,blocked,wide])eq(m.hp,100);
});
Deno.test('storm late tick resolves exactly three slashes, shield halves each slash',()=>{
 const {room,p,q,cast}=setup('swordsman');
 Object.assign(q,{baseCls:'gladiator',x:670});p.faceX=1;
 room.arena={...room.arena,clearPath:()=>true};
 room.command(q,{type:'fieldSkill'},3000);cast();
 updateSkills(room,4570);updateSkills(room,5000);
 eq(q.hp,820);
});
Deno.test('storm golden shield halves tower impact and trap before lethal clamp, expires exactly at five seconds',()=>{
 const {room,p,cast}=setup('gladiator');
 cast();eq(p.activeUntil,8000);eq(p.skillReady,63000);
 const bolt=at=>{room.baseBolts=[{base:room.bases.find(b=>b.side===1),side:1,target:p,warp:p.warp,damage:80,at}];room.siegeBases(at)};
 bolt(3050);eq(p.hp,960);
 room.hitWalker(p,30,3200);eq(p.hp,930);
 room.traps.controller.update=()=>[{kind:'explode',trap:{type:'blast'},hit:[p.id]}];
 p.hp=60;room.updateTraps(3600,.05);eq(p.hp,10);
 p.hp=1000;bolt(7999);eq(p.hp,960);bolt(8000);eq(p.hp,880);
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
 ok(!aegisCast(view,3475,true,true));eq(view.activeUntil,8000);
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
