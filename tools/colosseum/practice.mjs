import {ROOM_SIZE} from './team-limits.mjs';
import {BASE_HEAL_RANGE, BASE_FIRE_RANGE, BASE_INFANTRY_SUPPORT_RANGE, CHEST_TARGET, COLS, FLAT, HEAL_TARGET, INFANTRY_HEAL_RANGE, RADIUS, RAID_TARGET, REPAIR_TARGET, TEAM_ARENA, WOUNDED_INFANTRY, canRaidBase, canSeeOpponent, cellCenter, distance, hasInfantrySupport, indexAt, nextCell, walkSpeed} from './arena.mjs?v=tower-repair-1';
import {inSight} from './sight.mjs';
import {fieldWalk,skillOf,blink} from './abilities.mjs?v=tower-repair-1';
import {fogZone, insideFogSafe} from './survival-arena.mjs';

export function startPractice(match, profile, now, character=null) {
 const player = match.join(profile,character);
 player.ready = true;
 for (let i = 1; i < ROOM_SIZE; i++) match.addBot(match.solo?0:i%2,player.lv);
 match.practice = true;
 match.start(now);
 return player;
}

const patrolTiles=TEAM_ARENA.maze.flatMap((row,y)=>row.flatMap((open,x)=>{
 const point=cellCenter(x,y);
 return open&&TEAM_ARENA.fits(point.x,point.y)?[{...point,col:x,row:y}]:[];
}));
const nearestTo=(bot,points)=>points.reduce((best,p)=>!best||distance(bot,p)<distance(bot,best)?p:best,null);
function patrolPoint(bot){
 const brain=bot.bot,upper=(brain.lane+Math.floor(brain.patrol/2))%2===0;
 const guard=brain.role==='guard';
 const points=patrolTiles.filter(p=>{
  const col=bot.side===0?p.col:COLS-1-p.col;
  return (upper?p.row<17:p.row>25)&&col>=3&&col<=(guard?12:Math.floor(COLS*.63));
 });
 return points[(brain.routeSeed+brain.patrol*19)%points.length];
}

const WAVE_FOLLOW_RANGE=105;
const activeInfantry=(bot,match)=>match.infantry.filter(unit=>unit.side===bot.side&&unit.hp>0);
const canSee=(observer,target)=>inSight(observer,target)&&canSeeOpponent(observer,target);

const routeCells=new Map(patrolTiles.map(point=>[indexAt(point),point]));
const routeEdges=new Map([...routeCells].map(([key,p])=>[key,
 [[-1,0],[1,0],[0,-1],[0,1]].map(([dx,dy])=>routeCells.get((p.row+dy)*COLS+p.col+dx))
  .filter(q=>q&&Math.abs(q.col-p.col)+Math.abs(q.row-p.row)===1&&TEAM_ARENA.clearPath(p,q,RADIUS))
  .map(q=>[indexAt(q),distance(p,q)*(1+(Number(TEAM_ARENA.bushAt(p)!==null)+Number(TEAM_ARENA.bushAt(q)!==null))/2)])]));
const routesToCell=new Map();

function routesTo(target){
 const dest=indexAt(target);
 if(routesToCell.has(dest))return routesToCell.get(dest);
 const cost=new Map([[dest,0]]),next=new Map(),queue=[dest],queued=new Set(queue);
 for(let i=0;i<queue.length;i++){
  const cell=queue[i];
  queued.delete(cell);
  for(const [neighbor,length] of routeEdges.get(cell)??[]){
   const candidate=cost.get(cell)+length;
   if(candidate+0.001>=(cost.get(neighbor)??Infinity))continue;
   cost.set(neighbor,candidate);next.set(neighbor,cell);
   if(!queued.has(neighbor)){queued.add(neighbor);queue.push(neighbor);}
  }
 }
 const route={cost,next};
 routesToCell.set(dest,route);
 return route;
}

function routeDistance(from,to){
 const start=indexAt(from),dest=indexAt(to);
 if(start===dest||TEAM_ARENA.clearPath(from,to,RADIUS))return distance(from,to);
 const route=routesTo(to);
 if(!route.cost.has(start))return Infinity;
 return distance(from,routeCells.get(start))+route.cost.get(start)+distance(routeCells.get(dest),to);
}

function defenseTime(bot,unit){
 if(RAID_TARGET(bot,unit)&&canSeeOpponent(bot,unit))return 0;
 // Route costs include bushes. Use each career's speed on open ground.
 const speed=walkSpeed(TEAM_ARENA,bot)*(TEAM_ARENA.bushAt(bot)===null?1:2);
 return routeDistance(bot,unit)/speed;
}

const lowVitals=u=>u.hp<u.maxHp*.58||u.mp<u.maxMp*.34;
const needsRecovery=bot=>lowVitals(bot)||[...bot.petVitals.values()].some(lowVitals);

export function dispatchTeamDefense(match,now){
 if(match.nextDefensePlanAt>now)return;
 match.nextDefensePlanAt=now+250;
 const bots=match.players.filter(p=>p.bot);
 for(const p of bots)delete p.bot.defense;
 match.threatenedForts=new Set();
 const forts=new Map(match.bases.filter(b=>b.hp>0).map(b=>[b.id,b]));
 const infantry=match.infantry.filter(u=>u.hp>0);
 const walkers=match.players.filter(p=>!p.hiddenWalk&&!p.flying&&p.connected&&p.phase==='walk'&&p.hp>0&&now>=p.safeUntil);
 const threats=new Map(),scouts=[...walkers,...infantry,...forts.values()];
 for(const unit of infantry){
  const goal=unit.path.find((point,i)=>i>=unit.waypoint&&forts.has(point.baseId));
  const fort=unit.target?.tier&&unit.target.hp>0?unit.target:forts.get(goal?.baseId);
  if(!fort||fort.side===unit.side||distance(fort,unit)>600)continue;
  const seen=scouts.some(q=>q.side===fort.side&&canSee(q,unit));
  if(!seen)continue;
  const front=threats.get(fort);
  if(!front||distance(fort,unit)<distance(fort,front))threats.set(fort,unit);
 }
 const available=new Set(walkers.filter(p=>p.bot&&!p.recallEndsAt&&!needsRecovery(p)));
 const ordered=[...threats].sort(([a,u],[b,v])=>Number(b.main)-Number(a.main)||
  distance(a,u)-distance(b,v)||a.hp/a.maxHp-b.hp/b.maxHp);
 for(const [fort,unit] of ordered){
  match.threatenedForts.add(fort.id);
  let defender,time=Infinity;
  for(const bot of available)if(bot.side===fort.side){
   const eta=defenseTime(bot,unit);
   if(eta<time){defender=bot;time=eta;}
  }
  if(!defender)continue;
  available.delete(defender);
  defender.bot.defense={type:'fightInfantry',point:unit,fort};
 }
}

function threatenedPlayer(match,bot,bases,opponents){
 const threats=bases.flatMap(base=>{
  if(!base.main&&bot.bot.role!=='guard'&&distance(bot,base)>650)return [];
  const point=nearestTo(bot,opponents.filter(p=>p.siege?.id===base.id||
   distance(base,p)<=BASE_FIRE_RANGE&&(canSee(bot,p)||canSee(base,p))&&match.arena.clearPath(base,p)));
  return point?[{base,type:'intercept',point}]:[];
 });
 return threats.sort((a,b)=>Number(b.base.main)-Number(a.base.main)||
  distance(bot,a.point)-distance(bot,b.point))[0];
}

function merchantDetour(match,bot,fort,enemies,pick){
 if(bot.repair||fort.hp<fort.maxHp*.6||match.threatenedForts?.has(fort.id)||
  enemies.some(p=>distance(p,fort)<=320&&canSee(fort,p)))return null;
 const direct=routeDistance(bot,fort);
 return pick(match.chests.filter(chest=>!chest.opened&&canSee(bot,chest)&&
  distance(bot,chest)<=220&&routeDistance(bot,chest)+routeDistance(chest,fort)<=direct+240));
}

function pushWithInfantry(match,bot,allies,pick){
 if(!allies.length)return null;
 const raidBases=match.bases.filter(base=>canRaidBase(bot.side,base,match.bases));
 const supported=pick(raidBases.filter(base=>hasInfantrySupport(base,bot.side,allies,BASE_FIRE_RANGE)));
 const raidIds=new Set(raidBases.map(base=>base.id));
 const frontByLane=new Map();
 for(const unit of allies){
  const advancing=unit.path.some((point,i)=>i>=unit.waypoint&&raidIds.has(point.baseId));
  if(supported?distance(unit,supported)>BASE_FIRE_RANGE:!advancing)continue;
  const front=frontByLane.get(unit.lane);
  if(!front||unit.waypoint>front.waypoint)frontByLane.set(unit.lane,unit);
 }
 const wave=pick([...frontByLane.values()]);
 if(!wave)return null;
 const enemy=pick(match.infantry.filter(unit=>unit.side!==bot.side&&unit.hp>0&&canSee(wave,unit)&&
  (distance(wave,unit)<=BASE_INFANTRY_SUPPORT_RANGE||unit.target===wave)));
 if(enemy)return {type:'fightInfantry',point:enemy};
 if(supported)return {type:'raid',point:supported};
 return {type:'followInfantry',point:wave};
}

function chooseObjective(match,bot,now){
 const {role,skipPoint}=bot.bot;
 const pick=points=>nearestTo(bot,points.filter(p=>p!==skipPoint||now>=bot.bot.skipUntil));
 const alliedBases=match.bases.filter(base=>base.side===bot.side&&base.hp>0);
 const career=bot.baseCls||bot.cls;
 const enemies=match.players.filter(p=>p.side!==bot.side&&!p.hiddenWalk&&!p.flying&&p.connected&&p.phase==='walk'&&now>=p.safeUntil);
 const defense=threatenedPlayer(match,bot,alliedBases,enemies);
 if(defense)return defense;
 const repair=career==='merchant'&&pick(alliedBases.filter(b=>b.hp<b.maxHp&&
  !match.players.some(p=>p!==bot&&p.repair?.baseId===b.id)));
 if(repair){
  const chest=merchantDetour(match,bot,repair,enemies,pick);
  if(chest)return {type:'chest',point:chest};
  if(!match.threatenedForts?.has(repair.id))return {type:'repairBase',point:repair};
 }

 const visible=p=>canSee(bot,p);
 const opponents=enemies.filter(visible);
 const allies=match.players.filter(p=>p!==bot&&p.side===bot.side&&!p.hiddenWalk&&!p.flying&&p.connected&&p.phase==='walk');
 const thief=career==='druid'&&pick(opponents.filter(p=>p.baseCls==='thief'));
 const opponent=thief||pick(opponents);
 const infantry=activeInfantry(bot,match);
 const active=p=>p.phase==='walk'&&!p.claimed&&now>=(p.safeUntil||0)&&visible(p);
 const beastHunter=role==='hunter'||career==='swordsman'||career==='summoner';
 const boss=beastHunter&&pick(match.bosses.filter(active));
 if(boss)return {type:'hunt',point:boss};
 if(career==='swordsman'&&bot.hp>=bot.maxHp*.72){
  const shadow=pick(match.shadows.filter(p=>p.phase==='walk'&&now>=(p.safeUntil||0)&&
   distance(bot,p)<=570&&routeDistance(bot,p)<=760));
  if(shadow)return {type:'hunt',point:shadow};
 }
 const chest=pick(match.chests.filter(p=>!bot.hiddenWalk&&!p.opened&&visible(p)&&(role!=='guard'||distance(bot,p)<160)));
 if(chest&&['thief','merchant'].includes(career))return {type:'chest',point:chest};

 const push=pushWithInfantry(match,bot,infantry,pick);
 if((push?.type==='fightInfantry'||push?.type==='raid')&&(role!=='guard'||distance(bot,push.point)<=360))return push;
 if(career==='summoner'){
  const wounded=infantry.filter(unit=>WOUNDED_INFANTRY(bot,unit)&&distance(bot,unit)<=360)
   .sort((a,b)=>a.hp-b.hp||distance(bot,a)-distance(bot,b))[0];
  if(wounded)return {type:'healInfantry',point:wounded};
 }
 if(push&&(role==='raider'||role==='escort'))return push;
 if(opponent&&(thief||role==='guard'||role==='escort'||(role==='hunter'||career==='thief')&&bot.hp>bot.maxHp*.78))
  return {type:'intercept',point:opponent};
 if(chest)return {type:'chest',point:chest};
 const shadow=beastHunter&&pick(match.shadows.filter(active));
 if(shadow)return {type:'hunt',point:shadow};
 if(push&&role!=='guard')return push;

 if(role==='escort'){
  const partner=pick(allies.filter(p=>!p.bot&&distance(bot,p)>180&&distance(bot,p)<720));
  if(partner)return {type:'escort',point:partner};
 }
 return {type:'patrol',point:patrolPoint(bot)};
}

function currentObjective(match, bot, now) {
 const brain = bot.bot;
 const goal = brain.goal;
 const expired = goal?.type === 'chest' && goal.point.opened ||
  goal?.type==='raid'&&(!canRaidBase(bot.side,goal.point,match.bases)||!hasInfantrySupport(goal.point,bot.side,match.infantry,BASE_FIRE_RANGE)) ||
  (goal?.type==='fightInfantry'||goal?.type==='followInfantry')&&goal.point.hp<=0 ||
  goal?.type==='healInfantry'&&!WOUNDED_INFANTRY(bot,goal.point) ||
  goal?.type==='repairBase'&&match.threatenedForts?.has(goal.point.id) ||
  goal?.type==='repairBase'&&(goal.point.side!==bot.side||goal.point.hp<=0||goal.point.hp>=goal.point.maxHp) ||
  goal?.type === 'hunt' && (goal.point.claimed || goal.point.phase !== 'walk') ||
  goal?.type === 'intercept' && (goal.point.hiddenWalk || goal.point.flying || goal.point.phase !== 'walk' || !canSeeOpponent(bot, goal.point)) ||
  goal?.type === 'escort' && (goal.point.phase !== 'walk' || distance(bot,goal.point)<145);
 if (!goal || expired || now >= brain.planAt) {
  if (expired) brain.waypoint = null;
  brain.goal = chooseObjective(match,bot,now);
  brain.planAt = now+1200+brain.routeSeed%700;
 }
 return brain.goal;
}

function walkToward(bot, point, dt, defense=false) {
 const brain = bot.bot;
 if(defense&&TEAM_ARENA.clearPath(bot,point,RADIUS))return walkStep(bot,point,dt,TEAM_ARENA);
 const destination = indexAt(point);
 // Finish a step to the center of a tile before turning into the next
 // corridor. Steering diagonally from an edge can wedge a bot at a corner.
 if (!brain.waypoint || distance(bot, brain.waypoint) < 2) {
  const here = indexAt(bot);
  const center = cellCenter(here % COLS, Math.floor(here / COLS));
  if (here === destination) brain.waypoint = {x: point.x, y: point.y};
  else if (distance(bot, center) > 2) brain.waypoint = center;
  else {
   const next = defense?routesTo(point).next.get(here)??here:nextCell(here,destination);
   brain.waypoint = cellCenter(next % COLS, Math.floor(next / COLS));
  }
 }
 walkStep(bot, brain.waypoint, dt, TEAM_ARENA);
}

function walkStep(bot, point, dt, arena, zone) {
 const dx = point.x - bot.x;
 const dy = (point.y - bot.y) * FLAT;
 const length = Math.hypot(dx, dy);
 if (length < 0.01) return;
 const speed = walkSpeed(arena,bot)*(bot.hiddenWalk?1.25:1);
 fieldWalk(arena, zone, bot, dx / length, dy / length, Math.min(dt, length / speed));
}

const inside = (zone, point) => insideFogSafe(zone, point.x, point.y);

function survivalRoutes(arena, bot, zone) {
 const {cols, maze, indexAt} = arena;
 const key = indexAt(bot), confined = inside(zone, bot);
 const start = cellCenter(key % cols, Math.floor(key / cols));
 if (confined) {
  start.x = Math.min(zone.max, Math.max(zone.min, start.x));
  start.y = Math.min(zone.max, Math.max(zone.min, start.y));
 }
 const origin = {point: start, parent: null, steps: 0};
 const nodes = new Map([[key, origin]]), queue = [key];
 for (const cell of queue) {
  const x = cell % cols, y = Math.floor(cell / cols), parent = nodes.get(cell);
  for (const [a,b] of [[x+1,y],[x-1,y],[x,y+1],[x,y-1]]) {
   const next = b*cols+a, point = cellCenter(a,b);
   if (!maze[b]?.[a] || nodes.has(next) || (confined && !inside(zone, point))) continue;
   nodes.set(next, {point, parent, steps: parent.steps+1});
   queue.push(next);
  }
 }
 return nodes;
}

function survivalObjective(match, bot, danger, preferredZone, now, routes) {
 const {arena} = match;
 const route = point => routes.get(arena.indexAt(point));
 const pickNearest = targets => targets.sort((a,b) => route(a).steps-route(b).steps || distance(bot,a)-distance(bot,b))[0];
 if (danger) {
  const shelter = [...routes.values()].find(({point}) => inside(danger,point));
  if (shelter) return {type:'escape', point:shelter.point};
 }
 const viable = point => route(point) && (!preferredZone?.remaining || inside(preferredZone,point));
 const chests = match.chests.filter(chest => !bot.hiddenWalk && !chest.opened && distance(bot,chest)<=900 && viable(chest));
 const enemies = match.players.filter(p => p!==bot && !p.hiddenWalk && !p.flying && p.connected && p.phase==='walk' && now>=p.safeUntil &&
  distance(bot,p)<=750 && arena.canSeeOpponent(bot,p) && arena.clearPath(bot,p) && viable(p));
 const lowPower = bot.hp<bot.maxHp*.75 || bot.mp<bot.maxMp*.65 || Object.keys(bot.ailments).length>0;
 if (chests.length && (lowPower || bot.bot.role!=='hunter' || !enemies.length)) return {type:'chest', point:pickNearest(chests)};
 if (enemies.length) return {type:'intercept', point:pickNearest(enemies)};
 const safeRoutes = [...routes.values()].filter(({point}) => viable(point));
 const routesAhead = safeRoutes.filter(n => n.steps>=3 && n.steps<=9);
 const patrol = routesAhead.length ? routesAhead : safeRoutes.length ? safeRoutes : [...routes.values()];
 const node = patrol[Math.floor(match.random()*patrol.length)];
 return {type:'patrol', point:node.point};
}

function stepSurvivalBot(match, bot, now, dt) {
 const {arena, zone} = match, brain = bot.bot;
 const next = zone.nextAt && zone.nextAt-now<=12_000 ? fogZone(match.started,zone.nextAt) : null;
 const danger = zone.remaining && !inside(zone,bot) ? zone : next?.remaining && !inside(next,bot) ? next : null;
 const preferredZone = next?.remaining ? next : zone;
 const goal = brain.goal;
 const lostEnemy = goal?.type==='intercept' && (!goal.point.connected || goal.point.phase!=='walk' ||
  goal.point.hiddenWalk || goal.point.flying || !arena.canSeeOpponent(bot,goal.point) || arena.indexAt(goal.point)!==brain.goalCell);
 if (!goal || brain.zoneStep!==zone.step || brain.dangerStep!==danger?.step || brain.preferredStep!==preferredZone.step || lostEnemy ||
   (goal.type==='chest' && goal.point.opened)) {
  if (!goal && now<brain.retryAt && brain.zoneStep===zone.step && brain.dangerStep===danger?.step) return;
  const routes = survivalRoutes(arena,bot,zone);
  brain.goal = survivalObjective(match,bot,danger,preferredZone,now,routes);
  brain.goalCell = arena.indexAt(brain.goal.point);
  brain.zoneStep = zone.step;
  brain.dangerStep = danger?.step;
  brain.preferredStep = preferredZone.step;
  brain.retryAt = now+500;
  brain.path = [];
  for (let node=routes.get(brain.goalCell);node;node=node.parent) brain.path.push(node.point);
 }
 if(skillStep(match,bot,now,dt,brain.goal))return;
 const {type, point} = brain.goal;
 if (type==='chest' && arena.chestInReach(bot,point)) {
  match.command(bot,{type,id:point.id},now);
  brain.goal = null;
  return;
 }
 while (brain.path.length && distance(bot,brain.path.at(-1))<2) brain.path.pop();
 if (brain.path.length) walkStep(bot,brain.path.at(-1),dt,arena,zone);
 else if (type==='intercept' && distance(bot,point)>2) walkStep(bot,point,dt,arena,zone);
 else brain.goal = null;
}

// Use the same commands as players. Never aim an offensive skill at a
// concealed unit, or use the location of an undiscovered mine as a hint.
function chooseBlast(bot,targets){
 let best,score=0;
 const points=targets.slice();
 for(let i=0;i<targets.length;i++)for(const b of targets.slice(i+1)){
  const a=targets[i];
  if(distance(a,b)<=350)points.push({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
 }
 for(const point of points){
  const value=targets.reduce((sum,t)=>sum+(distance(point,t)<=175?
   (t.infantry?1:3)+(t.hp<=t.maxHp*(t.infantry ? .5 : .25)?2:0):0),0);
  if(value>score){best=point;score=value}
 }
 return best;
}
function face(bot,target){
 bot.faceX=target.x-bot.x;bot.faceY=(target.y-bot.y)*FLAT;
}
function useBotSkill(match,bot,now,goal){
 const kind=skillOf(bot),brain=bot.bot;
 if(!kind||bot.flying||bot.repair||bot.recallEndsAt||bot.activeUntil>now||now<bot.skillReady||now<brain.thinkSkillAt)return;
 brain.thinkSkillAt=now+200;
 const near=t=>inSight(bot,t)&&match.arena.canSeeOpponent(bot,t);
 const path=t=>match.arena.clearPath(bot,t);
 const enemies=match.players.filter(p=>p!==bot&&(match.solo||p.side!==bot.side)&&p.connected&&
  p.phase==='walk'&&p.hp>0&&!p.hiddenWalk&&!p.flying&&now>=p.safeUntil&&near(p));
 const troops=match.infantry.filter(p=>p.side!==bot.side&&p.hp>0&&near(p));
 const forts=match.bases.filter(b=>canRaidBase(bot.side,b,match.bases)&&inSight(bot,b));
 // A merchant at a guarded tower must be challenged before damaging the tower.
 if(forts.some(f=>RAID_TARGET(bot,f)&&enemies.some(p=>p.repair?.baseId===f.id&&path(p))))return;
 const point=goal?.point;
 const use=target=>match.command(bot,target?{type:'fieldSkill',x:target.x,y:target.y}:{type:'fieldSkill'},now);
 switch(kind){
  case 'meteor':{
   const aim=chooseBlast(bot,[...forts,...enemies,...troops]);
   if(aim)use(aim);
   break;
  }
  case 'thunder':{
   // Save the combo if a teammate already covers the sole soldier.
   const covered=troops.length===1&&match.players.some(q=>q!==bot&&q.side===bot.side&&q.bot?.defense?.point===troops[0]);
   const beasts=match.shadows.filter(b=>b.phase==='walk'&&b.hp>0&&near(b));
   const target=nearestTo(bot,enemies.filter(path))||nearestTo(bot,[...beasts,...(covered?[]:troops)].filter(path));
   if(target){face(bot,target);use()}
   break;
  }
  case 'aegis':
   if(match.baseBolts.some(b=>b.target===bot)||match.meteors.some(m=>
     (match.solo||m.owner.side!==bot.side)&&m.owner!==bot&&distance(m,bot)<=175)||
     forts.some(b=>distance(bot,b)<=BASE_FIRE_RANGE)||enemies.some(p=>distance(bot,p)<=220))use();
   break;
  case 'veil':
   if(enemies.length)use();
   break;
  case 'mine':
   if([...enemies,...troops].some(p=>distance(bot,p)<=185&&path(p))&&
      !match.mines.some(m=>m.owner===bot&&distance(m,bot)<100))use();
   break;
  case 'ammo':
   if([...forts,...troops,...enemies].some(path))use();
   break;
  case 'flight':
   if(bot.hp<bot.maxHp*.8||goal?.type==='escape'||point&&distance(bot,point)>370&&!path(point)){
    use();
    if(bot.flying)brain.flightTarget=point?{x:point.x,y:point.y}:{x:bot.x,y:bot.y};
   }
   break;
  case 'blink':{
   // Predict the actual landing, including walls and the survival boundary.
   const help=match.solo?[]:[...match.players.filter(p=>p!==bot&&p.phase==='walk'&&p.connected),...match.infantry]
    .filter(p=>p.side===bot.side&&p.hp>0&&p.hp<p.maxHp*.75&&distance(bot,p)>100)
    .sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp);
   for(const dest of [...help,point]){
    if(!dest)continue;
    const toward=dest===point,dist=distance(bot,dest);
    if(toward&&dist<640)continue;
    const test={...bot};face(test,dest);
    const end=blink(match,test);
    if(!end||distance(end,dest)>(toward?dist-350:95))continue;
    face(bot,dest);use();
    if(bot.activeUntil>now){
     resetBotRoute(bot);
     if(distance(bot,dest)<=100&&dest.hp<dest.maxHp*.75)brain.healTarget=dest;
    }
    break;
   }
   break;
  }
 }
}
function skillStep(match,bot,now,dt,goal){
 const brain=bot.bot,warp=bot.warp;
 useBotSkill(match,bot,now,goal);
 if(bot.flying){
  const target=brain.flightTarget||bot;
  if(match.zone?.remaining){
   target.x=Math.max(match.zone.min,Math.min(match.zone.max,target.x));
   target.y=Math.max(match.zone.min,Math.min(match.zone.max,target.y));
  }
  const dx=target.x-bot.x,dy=(target.y-bot.y)*FLAT,len=Math.hypot(dx,dy);
  if(len>8){
   fieldWalk(match.arena,match.zone,bot,dx/len,dy/len,dt);
  }else if(bot.hp>=bot.maxHp*.95){
   match.command(bot,{type:'fieldSkill'},now);
   resetBotRoute(bot);
  }
  return true;
 }
 if(bot.hiddenWalk){
  // Chests cannot be opened in stealth. Pursue a visible contact first.
  const victim=nearestTo(bot,match.players.filter(p=>p!==bot&&(match.solo||p.side!==bot.side)&&
   p.connected&&p.phase==='walk'&&!p.hiddenWalk&&!p.flying&&p.hp>0&&now>=p.safeUntil&&
   inSight(bot,p)&&match.arena.canSeeOpponent(bot,p)&&match.arena.clearPath(bot,p,RADIUS)));
  if(victim){
   walkStep(bot,victim,dt,match.arena,match.zone);
   brain.waypoint=null;brain.goal=null;
   return true;
  }
  if(goal?.type==='chest'){brain.goal=null;return true}
 }
 if(brain.healTarget){
  const t=brain.healTarget;
  if(bot.activeUntil>now&&t.hp>0&&t.hp<t.maxHp&&distance(bot,t)<=100&&(!t.phase||t.phase==='walk'))return true;
  delete brain.healTarget;
 }
 return bot.warp!==warp;
}

export function stepBot(match, bot, now, dt) {
 if (now < bot.safeUntil) return;
 if(bot.flying)return skillStep(match,bot,now,dt,bot.bot.goal);
 if(bot.bot.flightTarget){delete bot.bot.flightTarget;resetBotRoute(bot)}
 if (match.solo) return stepSurvivalBot(match,bot,now,dt);
 const brain = bot.bot;
 if(needsRecovery(bot)){
  const home=match.bases.find(b=>b.main&&b.side===bot.side&&b.hp>0);
  if(home){
   if(brain.goal?.type!=='recover'){
    resetBotRoute(bot);
    brain.goal={type:'recover',point:home};
   }
   // Recall lands at the team's spawn, outside the recovery radius. Walk
   // the final stretch instead of recalling again from the landing pad.
   if(distance(bot,home)>distance(bot.spawn,home)+BASE_HEAL_RANGE){
    match.command(bot,{type:'recallBase'},now);
   }else{
    if(bot.repair)match.command(bot,{type:'stopRepair'},now);
    if(!HEAL_TARGET(bot,home))walkToward(bot,home,dt,true);
   }
   return;
  }
 }
 if(brain.goal?.type==='recover')resetBotRoute(bot);
 const defense=brain.defense?.point.hp>0?brain.defense:null;
 if(brain.defending!==defense?.point){
  brain.defending=defense?.point;
  brain.waypoint=null;
  brain.blockedAt=null;
 }
 const objective=defense||currentObjective(match,bot,now);
 if(skillStep(match,bot,now,dt,objective))return;
 const {type, point}=objective;
 if(bot.repair){
  if(type==='repairBase'&&bot.repair.baseId===point.id)return;
  match.command(bot,{type:'stopRepair'},now);
 }
 if(((type==='raid'||type==='fightInfantry')&&RAID_TARGET(bot,point)&&
  (type==='raid'||canSeeOpponent(bot,point)))||
  (type==='followInfantry'&&distance(bot,point)<=WAVE_FOLLOW_RANGE&&match.arena.clearPath(bot,point))||
  (type==='healInfantry'&&distance(bot,point)<=INFANTRY_HEAL_RANGE))return;
 if((type==='repairBase'&&REPAIR_TARGET(bot,point))||(type==='chest'&&CHEST_TARGET(bot,point))){
  match.command(bot,{type,id:point.id},now);
  brain.goal=null;
  return;
 }
 if (type === 'patrol' && distance(bot, point) < 12) {
  brain.patrol++;
  brain.goal = null;
  return;
 }
 const x=bot.x,y=bot.y;
 walkToward(bot,point,dt,Boolean(defense));
 if(Math.hypot(bot.x-x,bot.y-y)>.02)brain.blockedAt=null;
 else if(now-(brain.blockedAt??=now)>700){
  brain.skipPoint=point;brain.skipUntil=now+3500;
  brain.patrol++;brain.goal=null;brain.waypoint=null;brain.blockedAt=null;
 }
}

export function resetBotRoute(bot) {
 if (!bot.bot) return;
 delete bot.bot.healTarget;delete bot.bot.flightTarget;
 bot.bot.waypoint = null;
 bot.bot.goal = null;
 bot.bot.retryAt = 0;
 bot.bot.blockedAt = null;
}
