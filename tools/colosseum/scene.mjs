import {Ravine, drift, gallery, footShadow} from './ravine.mjs?v=ridges-2';
import {healingCircle,aegisCast,meteorSigil,barrier,drawMine,skillAura,prepareMeteor,fieldGround,fieldEffects,reticle,prepareSkills,bird} from './ability-art.mjs?v=field-balance-2';
import {GrandWalk,prepareGrand} from './grand-walk.mjs?v=2';
import {prepareTowerFx,drawTowerShots,drawTowerFire} from './tower-fx.mjs?v=field-fx-3';
import {prepareFieldFx,fieldStyle,renderStrike} from './field-fx.mjs?v=field-fx-3';
import '../../assets/living-beasts/catalog.js?v=field-size-1';
import '../town-walk-demo/beast-habitats.js?v=living-177-2';
import '../town-walk-demo/living-beasts.js?v=field-size-1';
import '../town-walk-demo/sealer-sprite-catalog.js?v=world-walk16-20261117';
import '../town-walk-demo/sealer-sprites.js?v=repair-pose-1';
import {shieldFor,shieldUrl} from './ranking.mjs?v=shields-2';
const assets = new URL('../../assets/',import.meta.url).pathname;
import {BASES, BASE_RECALL_MS, BASE_REPAIR_MS, BASE_REPAIR_RANGE, CELL, COLORS, FLAT, TEAM_ARENA, WARP_PADS, WARP_PAD_RANGE, baseDamageStage, capitalSpawn, distance} from './arena.mjs?v=tower-repair-1';
import {inSight,SIGHT_RANGE} from './sight.mjs?v=walk-skills-3';
import {SURVIVAL_ARENA} from './survival-arena.mjs';
import rareArt from './rare-art.mjs';
import maleSiegeArt from './siege-male-catalog.mjs?v=1';
import femaleSiegeArt from './siege-female-catalog.mjs?v=1';
import pvpCardArt from './pvp-card-art.mjs?v=battle-parity-1';
import {createArenaTraps,drawArenaTraps} from './arena-traps.mjs?v=blast-vfx-20261121';
import {drawInfantry} from './infantry-art.mjs?v=tower-repair-1';
const TILE=CELL*FLAT;
const WALL_HEIGHT=54;
const WALK_SECTOR=Math.PI/4;

// The match clears repairingBase on pause, movement or completion. Do not
// infer a repair from proximity or expose a hidden opponent's activity.
export function repairAction(p,bases,pose,now,reduced){
 const base=p.repairingBase!=null&&bases.get(p.repairingBase);
 if(!base||p.phase!=='walk'||p.connected===false||p.recallEndsAt||
    (p.baseCls||p.cls)!=='merchant'||base.side!==p.side||!(base.hp>0&&base.hp<base.maxHp)){
  pose.repairId=null;
  return null;
 }
 if(pose.repairId!==base.id){pose.repairId=base.id;pose.repairAt=now;}
 // Two short strokes per HP tick. Only the owner receives the tick deadline.
 const age=Math.max(0,now-pose.repairAt);
 const cycle=Number.isFinite(p.repairNextAt)?(now-p.repairNextAt)/BASE_REPAIR_MS:age/BASE_REPAIR_MS;
 const beat=cycle*2;
 return {base,action:{kind:'repair',progress:reduced?.64:beat-Math.floor(beat),
   blend:reduced?1:Math.min(1,age/145),reduced}};
}

export function updateWalkPose(pose,p,now){
 const x=p.x,y=p.y*FLAT;
 const dx=p.walkDX??x-pose.x,dy=p.walkDY??y-pose.y;
 const distance=Math.hypot(dx,dy);
 const elapsed=Math.max(1,now-pose.at);
 const samePositionStream=pose.warp===p.warp;
 const walking=(p.phase??'walk')==='walk';
 if(!samePositionStream||now>=pose.movingUntil)pose.vx=pose.vy=0;
 if(samePositionStream&&walking&&distance>.18&&distance<80){
  // Smooth the observed velocity and keep a small margin between direction sectors.
  const rate=1-Math.exp(-elapsed/(p.walkDX===undefined?68:35));
  pose.vx+=(dx/elapsed-pose.vx)*rate;
  pose.vy+=(dy/elapsed-pose.vy)*rate;
  const heading=-Math.atan2(pose.vx,pose.vy);
  const difference=heading-pose.dir*WALK_SECTOR;
  const turn=Math.abs(Math.atan2(Math.sin(difference),Math.cos(difference)));
  if(turn>WALK_SECTOR*.64)pose.dir=(Math.round(heading/WALK_SECTOR)+8)%8;
  pose.spriteDir=globalThis.sealerSprites.heading(pose.vx,pose.vy);
  pose.phase+=distance/15;
  pose.movingUntil=now+105;
 }else if(!samePositionStream||!walking){
  pose.movingUntil=0;
 }
 Object.assign(pose,{x,y,warp:p.warp,at:now});
}
const img=url=>Object.assign(new Image(),{src:url});
const shieldImages=new Map();
const ready=i=>i?.complete&&i.naturalWidth>0;
const shieldEffects={
 diamond:{color:'#79dfff',glow:.42,period:2800},
 guardian:{color:'#58f0a1',glow:.55,period:3200},
 legend:{color:'#b583ff',glow:.64,period:2700},
 eclipse:{color:'#ff6a28',glow:.82,period:2050},
};
const shieldGlows=new Map();
const reducedShieldMotion=matchMedia('(prefers-reduced-motion: reduce)');

function shieldGlow(id,color){
 if(!shieldGlows.has(id)){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=40;
  const ctx=canvas.getContext('2d');
  const glow=ctx.createRadialGradient(20,20,2,20,20,20);
  glow.addColorStop(0,color);
  glow.addColorStop(1,'transparent');
  ctx.fillStyle=glow;
  ctx.fillRect(0,0,40,40);
  shieldGlows.set(id,canvas);
 }
 return shieldGlows.get(id);
}

function shieldSpark(ctx,x,y,r){
 ctx.beginPath();
 ctx.moveTo(x-r,y);
 ctx.lineTo(x,y-r*.25);
 ctx.lineTo(x+r*.25,y-r);
 ctx.lineTo(x+r*.35,y-r*.15);
 ctx.lineTo(x+r,y);
 ctx.lineTo(x+r*.3,y+r*.25);
 ctx.lineTo(x,y+r);
 ctx.lineTo(x-r*.25,y+r*.25);
 ctx.closePath();
 ctx.fill();
}

function drawRankShield(ctx,badge,id,x,y,now){
 const effect=shieldEffects[id];
 if(!effect||reducedShieldMotion.matches){
  ctx.drawImage(badge,x,y,22,22);
  return;
 }
 const phase=(now%effect.period)/effect.period;
 const angle=phase*2*Math.PI;
 const pulse=.5+.5*Math.cos(angle);
 const alpha=ctx.globalAlpha;
 ctx.save();
 ctx.globalAlpha=alpha*effect.glow*(.24+.76*pulse);
 const glowSize=24+pulse*(id==='eclipse'?9:5);
 ctx.drawImage(shieldGlow(id,effect.color),x+11-glowSize/2,y+11-glowSize/2,glowSize,glowSize);
 ctx.globalAlpha=alpha;
 ctx.drawImage(badge,x,y,22,22);
 ctx.fillStyle=id==='diamond'?'#eaffff':'#fff0af';
 if(id==='eclipse'){
  ctx.globalAlpha=alpha*(.50+.40*pulse);
  for(const offset of [0,Math.PI]){
   shieldSpark(ctx,x+11+Math.cos(angle+offset)*9.5,y+11+Math.sin(angle+offset)*8.5,1.15+pulse*.45);
  }
 }else if(id==='legend'){
  ctx.globalAlpha=alpha*pulse**3;
  shieldSpark(ctx,x+4,y+7+pulse*3,1.7);
  shieldSpark(ctx,x+18,y+7+pulse*3,1.7);
 }else if(id==='diamond'){
  ctx.globalAlpha=alpha*Math.sin(Math.PI*phase)**8;
  shieldSpark(ctx,x+5+12*phase,y+5+4*phase,2.6);
 }
 ctx.restore();
}

const catalog=globalThis.sealerSpriteCatalog;
const siteAsset=path=>path?.replace(/^\/Soulbeast\/assets\//,assets);
export const sealerGender=u=>['male','female'].includes(u.gender)?u.gender:u.cls==='swordsman'?'male':'female';
export const portrait=u=>u.sp
 ? rareArt[u.sp]?.portrait?.replace(/^\/assets\//,assets)??assets+'companions/'+u.sp+'.webp'
 : siteAsset(catalog[u.cls]?.[sealerGender(u)]?.portrait);
const atlases=new Map(), beastArt=new Map(), rareAtlases=new Map();
function getAtlas(player){
 const gender=sealerGender(player);
 const key=`${player.cls}-${gender}`;
 if(!atlases.has(key)){
  const entry=catalog[player.cls]?.[gender];
  if(!entry?.ready)return null;
  atlases.set(key,{entry});
 }
 return atlases.get(key);
}
const hash=(x,y)=>Math.abs((Math.imul(x,733)^Math.imul(y,1499))%997)/997;
const treasure=img(assets+'country-walk/temperate-chest.png.webp');
const grassArt=img('./art/tall-hedge-v2.webp');
const wallArt=img('./art/maze-wall-v1.webp');
const baseArt=['ice','fire'].map(theme=>({
 main:img(`./art/${theme}-castle-main-v1.webp`),
 small:img(`./art/${theme}-castle-small-v1.webp`),
 damaged:Object.fromEntries(['small','medium','large'].map(tier=>[tier,
  [75,50,25].map(hp=>img(`./art/${theme}-castle-${tier}-hp-${hp}.webp`))])),
}));
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
const flagArt=['sapphire','ruby'].map(team=>img(`./art/capture-flag-${team}-v1.webp`));
const warpPadArt=['sapphire','ruby'].map(team=>img(`./art/warp-pad-${team}-v1.webp`));
const siegeArt=Object.fromEntries(['archer','magic','gunner','melee','hammer','collapse']
 .map(kind=>[kind,img(`./art/siege-${kind}.webp`)]));
const siegePoses=new Map();
const siegeCatalogs={male:maleSiegeArt,female:femaleSiegeArt};
const siegeSheets=new Map();
const siegeDirection=(dx,dy)=>(Math.round(-Math.atan2(dx,dy)/WALK_SECTOR)+8)%8;

function siegeSheet(player){
 const gender=sealerGender(player);
 const catalog=siegeCatalogs[gender];
 if(!Object.hasOwn(catalog,player.cls))return null;
 const key=`${gender}/${player.cls}`;
 if(!siegeSheets.has(key)){
  const image=img(new URL(`./art/siege-${gender}-v1/${player.cls}.webp`,import.meta.url).href);
  siegeSheets.set(key,{image,...catalog[player.cls]});
 }
 return siegeSheets.get(key);
}
// Weapon positions in the release pose, clockwise from facing down.
const weaponTips={
 archer:{
  female:[[.67,.37],[.25,.32],[.36,.29],[.29,.29],[.39,.27],[.82,.37],[.80,.38],[.76,.39]],
  male:[[.65,.40],[.24,.30],[.35,.31],[.34,.30],[.36,.31],[.80,.34],[.78,.39],[.73,.39]],
 },
 gunner:{
  female:[[.53,.18],[.24,.23],[.23,.20],[.28,.17],[.57,.16],[.74,.19],[.76,.23],[.67,.25]],
  male:[[.38,.25],[.21,.19],[.29,.14],[.45,.12],[.76,.14],[.81,.17],[.70,.23],[.59,.20]],
 },
 magic:{
  female:[[.29,.21],[.33,.18],[.41,.18],[.56,.15],[.70,.17],[.70,.19],[.59,.20],[.41,.17]],
  male:[[.28,.22],[.28,.17],[.44,.19],[.56,.16],[.71,.18],[.74,.19],[.59,.20],[.44,.19]],
 },
 melee:[[.38,.54],[.18,.62],[.05,.55],[.18,.43],[.56,.47],[.85,.47],[.95,.55],[.84,.60]],
 hammer:[[.39,.44],[.24,.53],[.24,.50],[.43,.40],[.61,.44],[.77,.49],[.76,.52],[.62,.46]],
};
const lashTips=[[.69,.54],[.25,.63],[.27,.63],[.27,.49],[.31,.49],[.77,.65],[.80,.66],[.76,.53]];
function tipOnSprite(sheet,row,frame,tip){
 if(!ready(sheet?.image))return tip;
 sheet.tips??=new Map();
 const key=[row,...tip].join('/');
 if(sheet.tips.has(key))return sheet.tips.get(key);
 const {cell,image}=sheet;
 const canvas=document.createElement('canvas');
 canvas.width=canvas.height=cell;
 const ctx=canvas.getContext('2d',{willReadFrequently:true});
 ctx.drawImage(image,frame*cell,row*cell,cell,cell,0,0,cell,cell);
 const {data}=ctx.getImageData(0,0,cell,cell);
 const tx=Math.round(tip[0]*cell),ty=Math.round(tip[1]*cell);
 const radius=Math.ceil(cell*.12);
 let closest=radius*radius,point=tip;
 for(let y=Math.max(0,ty-radius);y<Math.min(cell,ty+radius+1);y++){
  for(let x=Math.max(0,tx-radius);x<Math.min(cell,tx+radius+1);x++){
   const distance=(x-tx)**2+(y-ty)**2;
   if(distance<closest&&data[(y*cell+x)*4+3]>96){
    closest=distance;point=[x/cell,y/cell];
   }
  }
 }
 sheet.tips.set(key,point);
 return point;
}
function siegeRelease(player,kind,base){
 const gender=sealerGender(player);
 const sheet=siegeSheet(player);
 const row=siegeDirection(base.x-player.x,(base.y-player.y)*FLAT);
 const size=145*(getAtlas(player)?.entry.renderScale||1);
 const tips=kind==='magic'&&player.cls==='summoner'&&gender==='female'?lashTips:
  (weaponTips[kind]?.[gender]??weaponTips[kind]??weaponTips.melee);
 const frames=sheet?.frames??4;
 const frame=Math.floor(frames/2);
 const [x,y]=tipOnSprite(sheet,row,frame,tips[row]);
 return {x:player.x+(x-.5)*size,y:player.y*FLAT+(y-(sheet?.feet[row]??.9))*size,at:frame/frames};
}
const pavingArt=img('./art/arena-paving-v1.webp');
const crowdArt=img('./art/arena-crowd-v1.webp');
const columnArt=img('./art/arena-column-v1.webp');
const ruinsArt=img('./art/arena-ruins-v1.webp');
const countryArt=[
 {tree:img(assets+'hemant-walk-preview/pine-v2.png.webp'),rock:img(assets+'dungeon-later-v1/snow-rock-v2.webp')},
 {tree:img(assets+'country-walk/red/tree.png.webp'),rock:img(assets+'dungeon-later-v1/lava-rock-v2.webp')},
];
const terrainLayouts=new WeakMap();
function terrainLayout(arena){
 if(terrainLayouts.has(arena))return terrainLayouts.get(arena);
 // Keep the curved seating outside the existing collision grid, including the corner corridors.
 const x=CELL-118,y=TILE-83,width=arena.width-2*x,height=arena.height*FLAT-2*y;
 const rx=365,ry=234;
 const outline=inset=>{
  const path=new Path2D();
  path.roundRect(x+inset,y+inset,width-2*inset,height-2*inset,{x:rx-inset,y:ry-inset});
  return path;
 };
 const floor=outline(0);
 const seats=[];
 const stamp=(px,py,angle)=>seats.push({x:px,y:py,angle});
 const edge=(x1,y1,x2,y2,angle)=>{
  const count=Math.ceil(Math.hypot(x2-x1,y2-y1)/115);
  for(let i=0;i<count;i++){
   const t=(i+.5)/count;
   stamp(x1+(x2-x1)*t,y1+(y2-y1)*t,angle);
  }
 };
 const margin=58;
 edge(x+rx,y-margin,x+width-rx,y-margin,0);
 edge(x+rx,y+height+margin,x+width-rx,y+height+margin,0);
 edge(x-margin,y+ry,x-margin,y+height-ry,Math.PI/2);
 edge(x+width+margin,y+ry,x+width+margin,y+height-ry,Math.PI/2);
 for(const [cx,cy,start] of [
  [x+rx,y+ry,Math.PI],[x+width-rx,y+ry,Math.PI*1.5],
  [x+width-rx,y+height-ry,0],[x+rx,y+height-ry,Math.PI/2],
 ])for(let i=0;i<6;i++){
  const a=start+(i+.5)*Math.PI/12;
  const dx=Math.cos(a),dy=Math.sin(a);
  let angle=Math.atan2((ry+margin)*dx,-(rx+margin)*dy);
  if(Math.abs(angle)>Math.PI/2)angle-=Math.sign(angle)*Math.PI;
  stamp(cx+(rx+margin)*dx,cy+(ry+margin)*dy,angle);
 }
 const layout={floor,seats,outline,centerX:arena.width/2,centerY:arena.height*FLAT/2,mapRim:outline(-45),innerRim:outline(14),walls:new Map()};
 terrainLayouts.set(arena,layout);
 return layout;
}

function wallShape(arena,x,y){
 const {walls}=terrainLayout(arena),id=y*arena.cols+x;
 if(walls.has(id))return walls.get(id);
 const {maze,cols,rows}=arena;
 const points=[[0,0],[CELL+1,0],[CELL+1,TILE+1],[0,TILE+1]];
 const normals=[[0,1],[-1,0],[0,-1],[1,0]];
 const exposed=[
  y===1||maze[y-1][x],x===cols-2||maze[y][x+1],
  y===rows-2||maze[y+1][x],x===1||maze[y][x-1],
 ];
 const curve=new Path2D(),ledges=new Path2D(),front=new Path2D();
 const inset=points.map((_,i)=>exposed[i]&&exposed[(i+3)%4]?19+hash(x*5+i,y)*13:0);
 const toward=(from,to,length)=>{
  const dx=to[0]-from[0],dy=to[1]-from[1],t=length/Math.hypot(dx,dy);
  return [from[0]+dx*t,from[1]+dy*t];
 };
 for(let i=0;i<4;i++){
  const next=(i+1)%4,a=points[i],b=points[next];
  const start=toward(a,b,inset[i]),end=toward(b,a,inset[next]);
  const [nx,ny]=normals[i],dent=exposed[i]?7+hash(x+11*i,y+7)*13:0;
  const mid=[(start[0]+end[0])/2+nx*dent,(start[1]+end[1])/2+ny*dent];
  const after=toward(b,points[(i+2)%4],inset[next]);
  if(i===0)curve.moveTo(...start);
  curve.quadraticCurveTo(...mid,...end);
  if(inset[next])curve.quadraticCurveTo(...b,...after);
  if(exposed[i]){
   ledges.moveTo(...start);
   ledges.quadraticCurveTo(...mid,...end);
   if(inset[next])ledges.quadraticCurveTo(...b,...after);
  }
  if(i===2&&exposed[i]){
   // Use the same curve for the stone cap and the foot of the wall.
   const before=toward(a,points[1],inset[i]);
   front.moveTo(...before);
   if(inset[i])front.quadraticCurveTo(...a,...start);
   front.quadraticCurveTo(...mid,...end);
   if(inset[next])front.quadraticCurveTo(...b,...after);
   front.lineTo(after[0],after[1]-WALL_HEIGHT);
   if(inset[next])front.quadraticCurveTo(b[0],b[1]-WALL_HEIGHT,end[0],end[1]-WALL_HEIGHT);
   front.quadraticCurveTo(mid[0],mid[1]-WALL_HEIGHT,start[0],start[1]-WALL_HEIGHT);
   if(inset[i])front.quadraticCurveTo(a[0],a[1]-WALL_HEIGHT,before[0],before[1]-WALL_HEIGHT);
   front.closePath();
  }
 }
 curve.closePath();
 const shape={curve,ledges,front};
 walls.set(id,shape);
 return shape;
}

function stonePattern(ctx){
 // Mirror the unframed center of the source art so neighboring walls share one surface.
 const texture=document.createElement('canvas');
 const size=180;
 texture.width=texture.height=size*2;
 const stone=texture.getContext('2d');
 for(const x of [0,1])for(const y of [0,1]){
  stone.setTransform(1-2*x,0,0,1-2*y,2*x*size,2*y*size);
  stone.drawImage(wallArt,wallArt.naturalWidth*.16,wallArt.naturalHeight*.16,
   wallArt.naturalWidth*.68,wallArt.naturalHeight*.44,0,0,size,size);
 }
 return ctx.createPattern(texture,'repeat');
}

const miniatures=new Map();
function mapBackground(arena){
 if(miniatures.has(arena))return miniatures.get(arena);
 const {cols,rows,maze,bushAt}=arena;
 const c=document.createElement('canvas');miniatures.set(arena,c);
 c.width=cols*8;c.height=rows*6;
 const m=c.getContext('2d');
 const {floor,mapRim}=terrainLayout(arena);
 m.fillStyle='#11121b';m.fillRect(0,0,c.width,c.height);
 m.save();
 m.scale(8/CELL,6/TILE);
 m.fillStyle='#8b7056';m.fill(mapRim);
 m.fillStyle='#28232a';m.fill(floor);
 m.restore();
 for(let y=0;y<rows;y++)for(let x=0;x<cols;x++)if(maze[y][x]){
  const bush=bushAt({x:(x+.5)*CELL,y:(y+.5)*CELL})!==null;
  m.fillStyle=bush?'#496c57':arena===SURVIVAL_ARENA?'#827965':x===Math.floor(cols/2)?'#a28b69':x<cols/2?'#4b626f':'#705856';
  // Round only exposed corners. Preserve every connection and ping location.
  const up=maze[y-1]?.[x],down=maze[y+1]?.[x],left=maze[y][x-1],right=maze[y][x+1];
  const corners=[!up&&!left,!up&&!right,!down&&!right,!down&&!left];
  m.beginPath();m.roundRect(x*8,y*6,8,6,corners.map(v=>v?2.85:0));m.fill();
 }
 return c;
}
export function drawMap(canvas,state,players,me,zoom=1){
 const solo=state.mode==='survival',arena=solo?SURVIVAL_ARENA:TEAM_ARENA;
 const bg=mapBackground(arena), w=bg.width*zoom,h=bg.height*zoom;
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
 const m=canvas.getContext('2d');
 m.drawImage(bg,0,0,w,h);
 const mapX=x=>x/arena.width*w, mapY=y=>y/arena.height*h;
 const zone=state.zone;
 if(zone?.step){
  m.fillStyle='#4ba55392';m.beginPath();m.rect(0,0,w,h);
  if(zone.remaining)m.rect(mapX(zone.min),mapY(zone.min),mapX(zone.max-zone.min),mapY(zone.max-zone.min));
  m.fill('evenodd');
  if(zone.remaining){m.strokeStyle='#b4f081';m.lineWidth=zoom;m.strokeRect(mapX(zone.min),mapY(zone.min),mapX(zone.max-zone.min),mapY(zone.max-zone.min));}
 }
 const bases=(state.bases??BASES).filter(b=>b.hp!==0);
 for(const flag of state.bases??[]){
  if(flag.flagSide==null)continue;
  m.save();m.translate(mapX(flag.x),mapY(flag.y));
  m.strokeStyle='#fff0bd';m.fillStyle=COLORS[flag.flagSide];m.lineWidth=zoom;
  m.beginPath();m.moveTo(-3*zoom,4*zoom);m.lineTo(-3*zoom,-4*zoom);
  m.lineTo(5*zoom,-3*zoom);m.lineTo(-3*zoom,zoom);m.fill();m.stroke();m.restore();
 }
 const side=state.players.find(p=>p.id===state.me)?.side;
 for(const base of bases)for(const id of base.links||[]){
  const target=bases.find(b=>b.id===id);
  if(!target)continue;
  m.strokeStyle=target.side===base.side?COLORS[base.side]+'99':'#fff0bd99';
  m.lineWidth=zoom;m.beginPath();m.moveTo(mapX(base.x),mapY(base.y));m.lineTo(mapX(target.x),mapY(target.y));m.stroke();
 }
 for(const b of bases){
  m.save();m.translate(mapX(b.x),mapY(b.y));if(b.main)m.rotate(Math.PI/4);
  const r=(b.main?4.4:b.tier==='medium'?4:3)*zoom;
  m.fillStyle=COLORS[b.side];m.strokeStyle='#17131c';m.lineWidth=1.4*zoom;
  m.fillRect(-r,-r,r*2,r*2);m.strokeRect(-r,-r,r*2,r*2);m.restore();
  if(b.underAttack&&b.side===side){
   m.strokeStyle='#ffcf65';m.lineWidth=1.5*zoom;
   m.beginPath();m.arc(mapX(b.x),mapY(b.y),(r/zoom+3)*zoom,0,2*Math.PI);m.stroke();
   m.fillStyle='#fff2b3';m.font=`bold ${10*zoom}px sans-serif`;m.textAlign='center';
   m.fillText('!',mapX(b.x)+8*zoom,mapY(b.y)-4*zoom);
  }
 }
 const rendered=new Map(players.map(p=>[p.id,p]));
 const focus=state.spectating||state.me;
 if(state.mapUnits)for(const unit of state.mapUnits){
  const pos=unit.id===focus?me:unit;
  const r=(unit.kind==='boss'?5:unit.kind==='infantry'?3:3.5)*zoom;
  m.save();
  m.translate(mapX(pos.x),mapY(pos.y));
  m.lineWidth=1.4*zoom;
  m.strokeStyle='#10151d';
  m.fillStyle=unit.id===focus?'#fff2a4':unit.kind==='boss'?'#ffda72':
   unit.kind==='shadow'?'#d6a6ff':COLORS[unit.side];
  m.beginPath();
  if(unit.kind==='infantry'){
   m.moveTo(0,-r);m.lineTo(r,r);m.lineTo(-r,r);m.closePath();
  }else if(unit.kind==='boss'){
   m.moveTo(0,-r);m.lineTo(r*.28,-r*.28);m.lineTo(r,0);m.lineTo(r*.28,r*.28);
   m.lineTo(0,r);m.lineTo(-r*.28,r*.28);m.lineTo(-r,0);m.lineTo(-r*.28,-r*.28);m.closePath();
  }else m.arc(0,0,r,0,2*Math.PI);
  if(unit.kind==='shadow'){
   m.stroke();m.strokeStyle=m.fillStyle;m.lineWidth=zoom;m.stroke();
  }else {m.stroke();m.fill();}
  m.restore();
 }
 if(!state.mapUnits)for(const p of state.players)if((solo?p.id===focus:p.side===side)&&p.connected&&p.phase!=='dead'){
  const pos=p.id===focus?me:(rendered.get(p.id)??{x:p.mapX??p.x,y:p.mapY??p.y});
  if(!Number.isFinite(pos?.x)||!Number.isFinite(pos?.y))continue;
  m.fillStyle=p.id===focus?'#fff2a4':'#d5f5ff';
  m.strokeStyle='#10151d';m.lineWidth=1.6*zoom;
  m.beginPath();m.arc(mapX(pos.x),mapY(pos.y),(p.id===state.me?3.9:3.0)*zoom,0,2*Math.PI);m.stroke();m.fill();
 }
 if(!solo&&!state.spectating&&me?.phase==='dead'){
  const p=BASES.find(b=>b.side===side&&b.main);
  m.strokeStyle='#fff2a4';m.lineWidth=1.5*zoom;m.beginPath();m.arc(mapX(p.x),mapY(p.y),7*zoom,0,Math.PI*2);m.stroke();
 }
}
export class Scene{
 constructor(canvas){this.beastSprites=globalThis.LivingBeasts.create();this.canvas=canvas;this.c=canvas.getContext('2d',{alpha:false});this.camera=null;this.anim=new Map();this.siegeOrigins=new Map();this.towerShots=new Map();prepareTowerFx();prepareSkills();this.grand=new GrandWalk();this.traps=createArenaTraps();this.arena=TEAM_ARENA;}
 render(me,entities,now,chests=[],bases=BASES,traps=[],serverTime=0,zone=null,pan=null,baseEffects=[],warpArrivals=[],walker=null){
  const canvas=this.canvas,c=this.c,w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h||!me)return;
  const dpr=Math.min(2,devicePixelRatio||1), baseZoom=Math.min(1.3,Math.max(.84,w/590))*1.08;
  // Give short landscape displays headroom under the scoreboard. Keep the
  // camera in world units so touch targeting uses the same projection.
  const landscape=w>h&&h<=600;
  this.mobileLandscape=landscape;
  const normalZoom=landscape?Math.min(baseZoom*.64,h/438):baseZoom;
  if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
   canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
  }
  const {width,obstacles}=this.arena;
  const edgeLook=Math.min(74,Math.max(0,(w-285)*.42))*Math.max(0,1-Math.max(0,Math.min(me.x,width-me.x)-430)/390);
  const home=this.arena===TEAM_ARENA&&(me.side===0||me.side===1)?capitalSpawn(me.side):null;
  const framing=home?Math.max(0,Math.min(1,(300-distance(me,home))/110)):0;
  const fieldX=me.x+(me.x<width/2?-edgeLook:edgeLook);
  const courtyardX=home?home.x+(me.side?-102:102):fieldX;
  const lookX=fieldX+(courtyardX-fieldX)*framing+(pan?.x||0);
  const headroom=landscape?Math.max(h*.11,90+142*normalZoom-h/2)*(1-framing)/normalZoom:0;
  const lookY=(me.y+(home?home.y-me.y:0)*framing)*FLAT-146*framing-headroom+(pan?.y||0);
  const homeZoom=Math.min(normalZoom,.94,w/610,h/555);
  const targetZoom=(normalZoom+(homeZoom-normalZoom)*framing)/(me.flying?1.5:1);
  if(!this.camera||this.camera.warp!==me.warp)this.camera={x:lookX,y:lookY,zoom:targetZoom,warp:me.warp};
  const cam=this.camera;
  cam.x+=(lookX-cam.x)*.18;cam.y+=(lookY-cam.y)*.18;
  cam.zoom+=(targetZoom-cam.zoom)*.18;
  const zoom=cam.zoom;
  const left=cam.x-w/2/zoom, top=cam.y-h/2/zoom, right=left+w/zoom, bottom=top+h/zoom;
  c.setTransform(dpr,0,0,dpr,0,0);c.fillStyle='#241f26';c.fillRect(0,0,w,h);
  c.setTransform(dpr*zoom,0,0,dpr*zoom,-left*dpr*zoom,-top*dpr*zoom);
  // ภาพสกิลชุดใหม่ ถ้าเครื่องไม่พร้อมหรือผู้เล่นลดการเคลื่อนไหวไว้ จะวาดชุดเดิมทั้งหมด
  if(!reducedMotion.matches)prepareGrand();
  const grand=!reducedMotion.matches&&!this.classicSkills&&this.grand.begin({left,top,w:right-left,h:bottom-top,cssW:w,cssH:h,scale:dpr},
   {fx:this.fieldFx||[],players:entities.filter(p=>p.id===me.id||inSight(me,p)),mines:this.mines||[],now:serverTime});
  this.grandOn=grand;
  const jolt=grand&&this.grand.shake(me);
  if(jolt){
   // ขยายภาพเล็กน้อยพร้อมกัน ขอบจอจึงไม่โผล่ตอนสั่น
   const x=(left+right)/2,y=(top+bottom)/2;
   c.translate(x+jolt.x,y+jolt.y);c.scale(jolt.zoom(right-left,bottom-top),jolt.zoom(right-left,bottom-top));c.translate(-x,-y);
  }
  this.canCacheWall=true;
  const walls=this.drawTerrain(left,top,right,bottom,now);
  if(!reducedMotion.matches){
   if(this.brush?.arena!==this.arena)this.brush=new LocalBrush(this.arena);
   this.brush.draw(c,left,top,right,bottom,now,walker===me?walker:null);
  }else this.brush?.clear();
  if(!this.meteorPrepared&&entities.some(e=>(e.baseCls||e.cls)==='mage')){
   prepareMeteor();this.meteorPrepared=true;
  }
  fieldGround(c,this.fieldFx||[],serverTime);
  if(grand)this.grand.ground(c);
  const castles=bases.filter(b=>b.hp!==0&&inSight(me,b)&&b.x>left-125&&b.x<right+125&&b.y*FLAT>top-60&&b.y*FLAT<bottom+240);
  for(const pad of WARP_PADS){
   if(!bases.some(b=>b.main&&b.side===pad.side&&b.hp!==0)||pad.side!==me.side&&!inSight(me,pad))continue;
   const art=warpPadArt[pad.side];
   if(ready(art)){
    const width=2*WARP_PAD_RANGE,height=width*art.naturalHeight/art.naturalWidth;
    c.drawImage(art,pad.x-width/2,pad.y*FLAT-height*.45,width,height);
   }
  }
  const flags=bases.filter(b=>b.flagSide!=null&&inSight(me,b));
  // Track the top of each crew's nameplates as the actors are drawn.
  const repairs=new Map();
  for(const b of castles){
   if(b.side!==me.side||b.hp>=b.maxHp)continue;
   const active=entities.some(p=>p.repairingBase===b.id&&distance(p,b)<=BASE_REPAIR_RANGE);
   if(active)repairs.set(b.id,Infinity);
   this.repairRing(b,active);
  }
  for(const box of chests)if(inSight(me,box)&&box.x>left-55&&box.x<right+55&&box.y*FLAT>top-55&&box.y*FLAT<bottom+55)this.chest(box,now);
  drawArenaTraps(this.traps,c,traps.filter(trap=>!trap.detected&&inSight(me,trap)),serverTime,FLAT);
  for(const m of traps)if(m.detected&&inSight(me,m)&&!(grand&&this.grand.mine(c,{...m,enemy:true},now)))drawMine(c,{...m,enemy:true},reducedMotion.matches?0:now);
  for(const m of this.mines||[])if(!(grand&&this.grand.mine(c,m,now)))drawMine(c,m,reducedMotion.matches?0:now);
  const seen=entities.filter(p=>p.id===me.id||inSight(me,p));
  for(const e of seen){meteorSigil(c,e,serverTime,reducedMotion.matches);if(!grand)healingCircle(c,e,serverTime,reducedMotion.matches);}
  const attacks=new Map(baseEffects.filter(e=>weaponTips[e.kind]&&e.until>serverTime)
   .map(e=>[e.playerId,e]));
  const baseById=new Map([...bases,...seen].map(target=>[target.id,target]));
  const alive=new Set(seen.map(p=>p.id));
  for(const [id,pose] of this.anim)if(!alive.has(id)){pose.model?.release();pose.hawk?.dispose();this.anim.delete(id);}
  const props=obstacles.filter(p=>inSight(me,p)&&p.x>=left-75&&p.x<=right+75&&p.y*FLAT>=top-80&&p.y*FLAT<=bottom+100);
  for(const e of [...walls,...castles,...flags,...seen,...props].sort((a,b)=>Number(!!a.flying)-Number(!!b.flying)||a.y-b.y)){
   if(e.wall){
    this.wall(e.col,e.row,e.wall);
    continue;
   }
   if(e.flagSide!=null){this.captureFlag(e,now);continue;}
   if(e.main!==undefined){
    // A merchant working on the far side can disappear completely behind
    // the keep. Fade just that tower for the repairer's own view.
    const obscured=me.repairingBase===e.id&&me.phase==='walk'&&me.y<e.y&&repairs.has(e.id);
    if(obscured){c.save();c.globalAlpha*=.36;}
    this.base(e,now);
    if(obscured)c.restore();
    if(repairs.has(e.id))this.repairSparks(e,now);
    continue;
   }
   if(e.x<left-160||e.x>right+160||e.y*FLAT<top-180||e.y*FLAT>bottom+100)continue;
   if(e.infantry)drawInfantry(c,e,COLORS[e.side],serverTime,baseById.get(e.aimId));
   else if(e.radius)this.drawProp(e);
   else{
    if(e.recallEndsAt)this.recallCircle(e,serverTime);
    let attack=attacks.get(e.id);
    if(e.thunderAngle!=null&&serverTime<e.activeUntil){
     // One uninterrupted 3D action; sheet fallback still uses three hits.
     attack={kind:'thunder',at:e.activeUntil-1500,until:e.activeUntil,targetInfantry:{x:e.x+Math.cos(e.thunderAngle)*100,y:e.y+Math.sin(e.thunderAngle)*100/FLAT}};
    }
    this.actor(e,now,e.id===me.id,attack,baseById,serverTime,repairs);
    if(!grand)barrier(c,e,serverTime,reducedMotion.matches);
   }
   if(e.healUntil>serverTime)this.healSparks(e,serverTime);
  }
  this.drawBaseEffects(baseEffects,bases,seen,serverTime);
  if(grand){fieldEffects(c,(this.fieldFx||[]).filter(f=>f.kind==='meteor'),serverTime,false);this.grand.front(c);}
  else fieldEffects(c,this.fieldFx||[],serverTime,reducedMotion.matches);
  for(const base of castles)this.drawBaseStatus(base,repairs.get(base.id));
  for(const arrival of warpArrivals)if(arrival.recallEndsAt>serverTime)this.recallCircle(arrival,serverTime,true);
  this.sightMask(me,left,top,right,bottom);
  if(zone?.step)this.fog(zone,left,top,right,bottom,now);
  if(this.aim){
   // A held finger stays fixed on screen even when the joystick moves the camera.
   this.refreshAim?.();
   if(!this.aim)return;
   const point=this.aim.waiting?me:this.aim;
   c.save();c.setLineDash([10,8]);c.lineWidth=2;c.strokeStyle='#ffd87ebd';
   c.beginPath();c.arc(me.x,me.y*FLAT,SIGHT_RANGE,0,Math.PI*2);c.stroke();c.restore();
   reticle(c,point.x,point.y*FLAT,175,this.aim.valid===false?'#ff4658':'#ffbe46');
  }
 }
 captureFlag(base,now){
  const image=flagArt[base.flagSide];
  if(!ready(image))return;
  const c=this.c,width=82,height=width*image.naturalHeight/image.naturalWidth;
  const [anchorX,anchorY]=base.flagSide===0?[.316,.95]:[.285,.88];
  const x=base.x-width*anchorX,y=base.y*FLAT-height*anchorY;
  if(reducedMotion.matches){c.drawImage(image,x,y,width,height);return;}
  // The pole is stationary. Only the cloth to its right moves.
  const strips=24,step=image.naturalWidth/strips,drawStep=width/strips;
  for(let i=0;i<strips;i++){
   const loose=Math.max(0,(i/strips-.40)/.60);
   const offset=Math.sin(now/145-i*.65+base.x*.01)*loose*3.5;
   c.drawImage(image,i*step,0,step,image.naturalHeight,x+i*drawStep,y+offset,drawStep+.16,height);
  }
 }
 prepareGround(solo){
  const arena=solo?SURVIVAL_ARENA:TEAM_ARENA;
  if(this.ground?.arena!==arena)this.ground=new Ravine(arena,solo);
 }
 drawTerrain(left,top,right,bottom,now){
  const c=this.c,{cols,rows,width,height}=this.arena;
  const layout=terrainLayout(this.arena),{floor,seats,innerRim}=layout;
  this.prepareGround(this.arena===SURVIVAL_ARENA);
  const nearEdge=left<CELL+24||right>width-CELL-24||top<TILE+24||bottom>height*FLAT-TILE-24;
  if(nearEdge)gallery(c,layout,crowdArt,left,top,right,bottom);
  c.save();
  if(nearEdge)c.clip(floor);
  const sculpted=this.ground.draw(c,left,top,right,bottom);
  if(sculpted){
   if(!reducedMotion.matches)drift(c,left,top,right,bottom,this.arena===SURVIVAL_ARENA,now);
  }else{
   // Keep the standard terrain playable while the first ground image loads.
   if(!this.paving&&ready(pavingArt)){
    this.paving=c.createPattern(pavingArt,'repeat');
    this.paving?.setTransform(new DOMMatrix().scale(.68,.5));
   }
   const spanX=right-left,spanY=bottom-top;
   c.fillStyle=this.paving||'#9b815c';c.fillRect(left,top,spanX,spanY);
   const wash=c.createLinearGradient(0,0,width,0);
   const survival=this.arena===SURVIVAL_ARENA;
   wash.addColorStop(0,survival?'#33293946':'#25476263');
   wash.addColorStop(.5,'#65442537');
   wash.addColorStop(1,survival?'#33293946':'#77382659');
   c.fillStyle=wash;c.fillRect(left,top,spanX,spanY);
  }
  c.restore();
  if(nearEdge){
   c.save();c.clip(floor);
   c.strokeStyle='#38292070';c.lineWidth=100;c.stroke(floor);
   c.strokeStyle='#38292065';c.lineWidth=56;c.stroke(floor);
   c.restore();
   c.strokeStyle='#332720';c.lineWidth=22;c.stroke(floor);
   c.strokeStyle='#ad8b62';c.lineWidth=8;c.stroke(floor);
   c.strokeStyle='#675340';c.lineWidth=5;c.stroke(innerRim);
  }
  if(sculpted)return [];
  const x0=Math.max(1,Math.floor(left/CELL)-1),x1=Math.min(cols-1,Math.ceil(right/CELL)+1);
  const y0=Math.max(1,Math.floor(top/TILE)-1),y1=Math.min(rows-1,Math.ceil((bottom+WALL_HEIGHT)/TILE)+1);
  const walls=[];
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
   if(this.arena.maze[y][x]){
    this.tile(x,y);
    continue;
   }
   const wall=wallShape(this.arena,x,y);
   c.save();c.translate(x*CELL+3,y*TILE+6);
   c.lineJoin='round';c.lineCap='round';
   c.strokeStyle='#281b1945';c.lineWidth=22;c.stroke(wall.ledges);
   c.strokeStyle='#281b196d';c.lineWidth=11;c.stroke(wall.ledges);
   c.restore();
   walls.push({col:x,row:y,y:(y+1)*CELL,wall});
  }
  return walls;
 }
 sightMask(me,left,top,right,bottom){
  const c=this.c,x=me.x,y=me.y*FLAT,r=SIGHT_RANGE*(me.flying?1.5:1);
  const dx=Math.max(Math.abs(x-left),Math.abs(x-right)),dy=Math.max(Math.abs(y-top),Math.abs(y-bottom));
  if(dx*dx+dy*dy<=r*r*.7)return;
  // Preserve the exact reveal radius. Ease the previous hard dark disc into
  // the surroundings, with a faint contour at the true targeting boundary.
  c.save();
  const shade=c.createRadialGradient(x,y,r*.84,x,y,r*1.16);
  shade.addColorStop(0,'#101e3100');
  shade.addColorStop(.46,'#101e311f');
  shade.addColorStop(.54,'#101e313f');
  shade.addColorStop(1,'#101e315e');
  c.fillStyle=shade;c.fillRect(left,top,right-left,bottom-top);
  c.strokeStyle='#e5d6a540';c.lineWidth=1;
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.stroke();c.restore();
 }
 fog(zone,left,top,right,bottom,now){
  const c=this.c,{min,max,remaining}=zone;
  c.save();c.beginPath();c.rect(left,top,right-left,bottom-top);
  if(remaining)c.rect(min,min*FLAT,max-min,(max-min)*FLAT);
  c.clip('evenodd');
  c.fillStyle='#388c4587';c.fillRect(left,top,right-left,bottom-top);
  for(let i=0;i<9;i++){
   const x=left+(right-left)*(i+.5)/9+90*Math.sin(now/2600+i*2.1);
   const y=top+(bottom-top)*hash(i,21)+48*Math.sin(now/1800+i*1.3);
   const cloud=c.createRadialGradient(x,y,6,x,y,130);
   cloud.addColorStop(0,'#a5ee7265');cloud.addColorStop(1,'#80d06b00');
   c.fillStyle=cloud;c.fillRect(x-130,y-130,260,260);
  }
  c.restore();
  if(!remaining)return;
  c.strokeStyle='#a8e876c0';c.lineWidth=3;
  c.strokeRect(min,min*FLAT,max-min,(max-min)*FLAT);
 }
 tile(x,y){
  const {bushAt}=this.arena;
  const c=this.c,px=x*CELL,py=y*TILE;
  if(x===15&&(this.arena===TEAM_ARENA||y===15)){
   c.strokeStyle='#e0b66499';c.lineWidth=2;
   c.beginPath();c.arc(px+CELL/2,py+TILE/2,32,0,Math.PI*2);c.stroke();
   c.strokeRect(px+CELL/2-21,py+TILE/2-21,42,42);
  }
  if(bushAt({x:px+1,y:y*CELL+1})!==null)this.bush(px,py,x,y);
 }
 wall(x,y,shape){
  const px=x*CELL,py=y*TILE;
  this.wallTiles??=new Map();
  const textured=!!ready(wallArt);
  let tile=this.wallTiles.get(shape);
  if(this.canCacheWall && (!tile||tile.textured!==textured)){
   // Rasterize at most one new tile per frame while moving into a new area.
   this.canCacheWall=false;
   const image=document.createElement('canvas'),scale=Math.min(2,devicePixelRatio||1);
   image.width=Math.ceil((CELL+4)*scale);
   image.height=Math.ceil((TILE+WALL_HEIGHT+4)*scale);
   const brush=image.getContext('2d');
   brush.setTransform(scale,0,0,scale,(2-px)*scale,(2+WALL_HEIGHT-py)*scale);
   this.paintWall(brush,px,py,shape);
   tile={image,scale,textured};
   if(this.wallTiles.size>=32&&!this.wallTiles.has(shape))this.wallTiles.delete(this.wallTiles.keys().next().value);
   this.wallTiles.set(shape,tile);
  }
  if(tile&&tile.textured===textured)this.c.drawImage(tile.image,px-2,py-WALL_HEIGHT-2,tile.image.width/tile.scale,tile.image.height/tile.scale);
  else this.paintWall(this.c,px,py,shape);
  this.decorateWall(x,y,px,py-WALL_HEIGHT);
 }
 paintWall(c,px,py,{curve,ledges,front}){
  c.save();c.translate(px,py);
  c.save();c.clip(front);
  const faceTop=TILE-WALL_HEIGHT-18,faceHeight=WALL_HEIGHT+20;
  c.fillStyle='#554438';c.fillRect(0,faceTop,CELL+1,faceHeight);
  if(ready(wallArt)){
   c.drawImage(wallArt,0,wallArt.naturalHeight*.71,wallArt.naturalWidth,wallArt.naturalHeight*.29,
    0,faceTop,CELL+1,faceHeight);
  }
  const shade=c.createLinearGradient(0,faceTop,0,TILE);
  shade.addColorStop(0,'#37261920');shade.addColorStop(.65,'#2e211c24');shade.addColorStop(1,'#1d1617a6');
  c.fillStyle=shade;c.fillRect(0,faceTop,CELL+1,faceHeight);
  c.restore();
  c.translate(0,-WALL_HEIGHT);
  c.lineJoin='round';c.lineCap='round';
  c.clip(curve);
  if(!this.stone&&ready(wallArt))this.stone=stonePattern(c);
  c.translate(-px,-py);
  c.fillStyle=this.stone||'#54463d';c.fillRect(px,py,CELL+1,TILE+1);
  c.translate(px,py);
  c.strokeStyle='#3c2d26';c.lineWidth=24;c.stroke(ledges);
  c.strokeStyle='#ba9970';c.lineWidth=10;c.stroke(ledges);
  c.strokeStyle='#dbc398';c.lineWidth=3;c.stroke(ledges);
  c.restore();
 }
 decorateWall(x,y,px,py){
  const roll=hash(x+43,y+29);
  const region=countryArt[x<Math.floor(this.arena.cols/2)?0:1];
  const art=roll<.18?region.tree:roll<.32?region.rock:roll<.42?columnArt:roll<.55?ruinsArt:null;
  if(!ready(art))return;
  const height=art===columnArt||art===region.tree?100:62;
  const width=Math.min(132,height*art.naturalWidth/art.naturalHeight);
  this.c.drawImage(art,px+CELL/2-width/2,py+TILE*.68-height,width,height);
 }
 drawProp(prop){
  const art={...countryArt[prop.side],column:columnArt,ruins:ruinsArt}[prop.kind];
  if(!ready(art))return;
  const height=prop.kind==='tree'||prop.kind==='column'?88:50;
  const width=Math.min(78,height*art.naturalWidth/art.naturalHeight);
  const y=prop.y*FLAT;
  const c=this.c;
  c.fillStyle='#20170c66';c.beginPath();c.ellipse(prop.x,y,prop.radius,prop.radius*.65,0,0,2*Math.PI);c.fill();
  c.drawImage(art,prop.x-width/2,y-height+5,width,height);
 }
 bush(px,py,x,y){
  const c=this.c;
  if(ready(grassArt)){
   c.fillStyle='#30412a75';c.beginPath();c.ellipse(px+CELL/2,py+TILE*.65,CELL*.48,TILE*.31,0,0,2*Math.PI);c.fill();
   c.save();
   if(x%2){c.translate(px*2+CELL,0);c.scale(-1,1);}
   c.drawImage(grassArt,px-4,py-19,CELL+8,TILE+33);
   c.restore();
   return;
  }
  c.fillStyle='#204932a8';c.fillRect(px,py,CELL,TILE);
  for(let i=0;i<25;i++){
   const a=hash(x*17+i,y),b=hash(x+i*29,y*9+i);
   const rx=px+12+a*(CELL-24),ry=py+11+b*(TILE-22);
   c.fillStyle=a>.65?'#588349':a>.34?'#3c663e':'#244a35';
   c.beginPath();c.ellipse(rx,ry,13+a*15,6+a*9,a*3,0,2*Math.PI);c.fill();
   c.strokeStyle='#96b66477';c.lineWidth=1;
   c.beginPath();c.moveTo(rx-7,ry+2);c.lineTo(rx+9,ry-4);c.stroke();
  }
 }
 chest(box,now){
  const c=this.c,x=box.x,y=box.y*FLAT;
  const glow=c.createRadialGradient(x,y,2,x,y,52);glow.addColorStop(0,'#ffc96f88');glow.addColorStop(1,'#ffb25500');
  c.fillStyle=glow;c.fillRect(x-52,y-52,104,104);
  if(ready(treasure))c.drawImage(treasure,x-39,y-43,78,52);
  else{c.fillStyle='#8a4d24';c.fillRect(x-24,y-24,48,30);c.strokeStyle='#f2be6c';c.strokeRect(x-24,y-24,48,30);}
  this.label('หีบสมบัติ',x,y+21+Math.sin(now/450),'#ffdc90');
 }
 flame(x,y,now){
  const c=this.c,r=12+2*Math.sin(now/85);
  const light=c.createRadialGradient(x,y,2,x,y,38);
  light.addColorStop(0,'#ffaa5388');light.addColorStop(1,'#ffaa5300');c.fillStyle=light;c.fillRect(x-38,y-38,76,76);
  c.fillStyle='#ffb756';c.beginPath();c.ellipse(x,y-4,5,r,0,0,Math.PI*2);c.fill();
  c.fillStyle='#ffe7a9';c.beginPath();c.ellipse(x,y,2.5,6,0,0,Math.PI*2);c.fill();
 }
 healSparks(player,now){
  const c=this.c,progress=Math.max(0,1-(player.healUntil-now)/850);
  c.save();
  c.strokeStyle='#a8ffc5';c.shadowColor='#69eea7';c.shadowBlur=8;c.lineWidth=2;
  for(let i=0;i<5;i++){
   const x=player.x+Math.sin(i*2.4)*27,y=player.y*FLAT-18-progress*49+Math.cos(i*2.4)*18;
   const size=4+(i%2)*2;
   c.globalAlpha=Math.sin(progress*Math.PI);
   c.beginPath();c.moveTo(x-size,y);c.lineTo(x+size,y);c.moveTo(x,y-size);c.lineTo(x,y+size);c.stroke();
  }
  c.restore();
 }
 recallCircle(player,now,arrival=false){
  const c=this.c;
  const progress=Math.max(0,Math.min(1,1-(player.recallEndsAt-now)/BASE_RECALL_MS));
  const turn=progress*Math.PI*2;
  c.save();
  c.translate(player.x,player.y*FLAT);
  c.scale(1,.59);
  c.shadowBlur=12;
  c.shadowColor='#77dfff';
  c.lineWidth=2;
  c.strokeStyle=arrival?'#fff1bd':'#87e6ff';
  c.fillStyle=arrival?'#f9c56559':'#4baee942';
  c.beginPath();c.arc(0,0,37,0,2*Math.PI);c.fill();c.stroke();
  c.rotate(turn);
  for(let i=0;i<2;i++){
   c.beginPath();
   for(let j=0;j<3;j++){
    const angle=(i*Math.PI)+j*2*Math.PI/3;
    const x=Math.cos(angle)*30,y=Math.sin(angle)*30;
    if(j===0)c.moveTo(x,y);else c.lineTo(x,y);
   }
   c.closePath();c.stroke();
  }
  c.rotate(-turn);
  c.strokeStyle='#fff1bd';c.lineWidth=4;
  c.beginPath();c.arc(0,0,42,-Math.PI/2,turn-Math.PI/2);c.stroke();
  c.restore();
  if(arrival)this.label('กำลังวาร์ปลง',player.x,player.y*FLAT-32,'#fff1bd');
 }
 repairRing(b,active){
  const c=this.c,x=b.x,y=b.y*FLAT;
  c.save();
  c.beginPath();c.arc(x,y,BASE_REPAIR_RANGE,0,Math.PI*2);
  c.strokeStyle='#101b20d9';c.lineWidth=7;c.stroke();
  c.fillStyle=active?'#61f1ac26':'#61f1ac12';c.fill();
  c.strokeStyle=active?'#a6ffcd':'#a7dfc4';c.lineWidth=3;
  if(!active)c.setLineDash([11,7]);
  c.stroke();c.restore();
 }
 repairSparks(b,now){
  const c=this.c,x=b.x,y=b.y*FLAT;
  c.save();c.strokeStyle='#d3ffe3';c.lineWidth=2;
  for(let i=0;i<7;i++){
   const age=(now/1100+i/7)%1,theta=i*2.39996;
   const px=x+Math.cos(theta)*(50+age*22),py=y-10+Math.sin(theta)*22-age*58;
   c.globalAlpha=Math.sin(age*Math.PI)*.94;
   c.beginPath();c.moveTo(px-4,py);c.lineTo(px+4,py);c.moveTo(px,py-4);c.lineTo(px,py+4);c.stroke();
  }
  c.restore();
 }
 baseHealth(b,x,y,color){
  if(!b.maxHp)return;
  const c=this.c,w=b.main?90:72;
  c.fillStyle='#160e15';c.fillRect(x-w/2,y,w,7);
  c.fillStyle=color;c.fillRect(x-w/2+1,y+1,(w-2)*(b.hp??b.maxHp)/b.maxHp,5);
  c.strokeStyle='#d6b786';c.lineWidth=1;c.strokeRect(x-w/2,y,w,7);
 }
 drawBaseEffects(effects,bases,entities,now){
  const c=this.c;
  drawTowerShots(c,this.towerShots,effects,bases,entities,now,FLAT,reducedMotion.matches,b=>this.baseAppearance(b).castle);
  for(const [id,origin] of this.siegeOrigins)if(now>=origin.until)this.siegeOrigins.delete(id);
  const colors={archer:'#ff963d',gunner:'#ffcb72',magic:'#aa90ff',melee:'#ffe1a3'};
  for(const e of effects){
   if(e.kind==='tower'||e.kind==='tower-fall'||e.kind==='respawn'||e.kind==='infantry-slash')continue;
   const base=bases.find(b=>b.id===e.baseId)||
    (e.targetInfantry&&(entities.find(unit=>unit.id===e.baseId)||e.targetInfantry));
   const player=entities.find(p=>p.id===e.playerId);
   if(!base||now>=e.until)continue;
   let t=Math.max(0,(now-e.at)/(e.until-e.at));
   if(e.explosive)continue;
   const art=siegeArt[e.kind];
   if(e.kind==='collapse'){
    const size=(base.main?268:194)*(.55+t*.65);
    c.save();c.globalAlpha=Math.sin(Math.PI*Math.min(.99,t*1.25+.08));
    if(ready(art)){
     const height=size*art.naturalHeight/art.naturalWidth;
     c.drawImage(art,base.x-size/2,base.y*FLAT-height*.82,size,height);
    }
    else{
     c.fillStyle='#ff9f42';
     c.beginPath();c.arc(base.x,base.y*FLAT-38,size*.23,0,2*Math.PI);c.fill();
    }
    c.restore();
    continue;
   }
   if(!player)continue;
   const bx=base.x,by=base.y*FLAT-34;
   const model=this.anim.get(player.id)?.model;
   const style=!player.infantry&&weaponTips[e.kind]&&fieldStyle(player.cls);
   if(style){
    const hand=model?.attackOrigin??(model?.ready?{x:player.x,y:player.y*FLAT-68}:siegeRelease(player,e.kind,base));
    const feet=base.y*FLAT;
    renderStrike(c,style,this.siegeOrigins,e,t,hand,player.x,player.y*FLAT,
     {x:bx,y:feet-(e.targetInfantry?49:base.main?72:51),feet},reducedMotion.matches,art,
     player.cls+'-'+sealerGender(player),this.anim.get(player.id)?.spriteDir);
    continue;
   }
   const release=this.siegeOrigins.get(e.id)??(model?.ready?{...(model.attackOrigin||{x:player.x,y:player.y*FLAT-70}),at:.5}:siegeRelease(player,e.kind,base));
   if(release){
    if(t<release.at)continue;
    release.until=e.until;
    this.siegeOrigins.set(e.id,release);
    t=(t-release.at)/(1-release.at);
   }
   const x=release.x,y=release.y,tx=bx,ty=by;
   const dx=tx-x,dy=ty-y,angle=Math.atan2(dy,dx);
   const melee=e.kind==='melee'||e.kind==='hammer';
   const travel=melee?t*Math.min(1,24/Math.max(1,Math.hypot(dx,dy))):t;
   c.save();
   c.translate(x+dx*travel,y+dy*travel);c.rotate(angle);
   c.strokeStyle=colors[e.kind]??COLORS[e.side];c.fillStyle=c.strokeStyle;
   c.shadowColor=c.strokeStyle;c.shadowBlur=11;c.lineWidth=3;c.lineCap='round';
   if(ready(art)){
    const width=melee?108:e.kind==='gunner'?78:91;
    const height=width*art.naturalHeight/art.naturalWidth;
    if(melee)c.globalAlpha=1-t*.82;
    c.drawImage(art,-width*(melee?.46:.72),-height/2,width,height);
   }else if(e.kind==='melee'||e.kind==='hammer'){
    c.globalAlpha=1-t;
    c.beginPath();c.ellipse(0,0,21,31,0,-1.25,1.25);c.stroke();
   }else if(e.kind==='gunner'){
    c.beginPath();c.arc(0,0,7,0,2*Math.PI);c.fill();
    c.globalAlpha=.55;c.beginPath();c.moveTo(-20,0);c.lineTo(-7,0);c.stroke();
   }else{
    c.beginPath();c.moveTo(-Math.min(22,Math.hypot(dx,dy)*t),0);c.lineTo(0,0);c.stroke();
    if(e.kind==='archer'){
     c.beginPath();c.moveTo(-7,-4);c.lineTo(1,0);c.lineTo(-7,4);c.stroke();
    }else{
     c.fillStyle='#fff3dc';c.beginPath();c.arc(0,0,4,0,2*Math.PI);c.fill();
    }
   }
   c.restore();
  }
 }
 baseAppearance(b){
  const art=baseArt[b.side];
  const damage=baseDamageStage(b);
  const worn=art.damaged[b.tier]?.[damage];
  const castle=ready(worn)?worn:art[b.main?'main':'small'];
  return {castle,damage};
 }
 drawBaseStatus(b,ceiling=Infinity){
  const {castle}=this.baseAppearance(b);
  const width=b.main?225:b.tier==='medium'?177:136;
  const height=ready(castle)?width*castle.naturalHeight/castle.naturalWidth:75;
  const x=b.x,y=Math.min(b.y*FLAT-height,ceiling),color=COLORS[b.side];
  this.baseHealth(b,x,y-15,color);
  this.label(`${b.label} · ${b.hp??b.maxHp}/${b.maxHp} HP`,x,y-20,color);
 }
 base(b,now){
  const c=this.c,x=b.x,y=b.y*FLAT,color=COLORS[b.side],r=b.main?74:b.tier==='medium'?59:47;
  const {castle,damage}=this.baseAppearance(b);
  if(ready(castle)){
   const width=b.main?225:b.tier==='medium'?177:136, height=width*castle.naturalHeight/castle.naturalWidth;
   // Use the base's ground point for both the sprite and its contact shadow.
   c.save();c.translate(x,y-width*.035);c.scale(width*.49,width*.11);
   const shadow=c.createRadialGradient(0,0,0,0,0,1);
   shadow.addColorStop(0,'#100b09a6');
   shadow.addColorStop(.58,'#100b0961');
   shadow.addColorStop(1,'#100b0900');
   c.fillStyle=shadow;c.fillRect(-1,-1,2,2);
   c.restore();
   c.drawImage(castle,x-width/2,y-height,width,height);
   if(damage>=0)drawTowerFire(c,b,x,y,width,height,damage,now,reducedMotion.matches);
   return;
  }
  c.fillStyle='#221c25c7';c.strokeStyle=color;c.lineWidth=2;
  c.beginPath();c.ellipse(x,y,r,r*.63,0,0,2*Math.PI);c.fill();c.stroke();
  c.strokeStyle='#d5b57a';c.beginPath();c.ellipse(x,y,r-7,(r-7)*.63,0,0,2*Math.PI);c.stroke();
  for(const d of [-1,1])this.flame(x+d*(r-7),y-13,now+100*d);
  c.fillStyle='#a08568';c.fillRect(x-3,y-72,6,65);
  c.fillStyle=color;c.beginPath();c.moveTo(x-25,y-70);c.lineTo(x+25,y-70);c.lineTo(x+25,y-36);c.lineTo(x,y-23);c.lineTo(x-25,y-36);c.fill();
  c.fillStyle='#17202b';c.font='bold 20px sans-serif';c.textAlign='center';c.fillText(b.main?'◆':'✦',x,y-43);
 }
 label(text,x,y,color,rating=null,now=0){
  const c=this.c;
  c.textAlign='center';c.font='bold 15px system-ui,sans-serif';
  const shield=shieldFor(rating);
  if(shield&&!shieldImages.has(shield.id))shieldImages.set(shield.id,img(shieldUrl(shield)));
  const badge=shield&&shieldImages.get(shield.id);
  const shieldSpace=shield?30:0,w=c.measureText(text).width+12+shieldSpace;
  const left=x-w/2;
  c.fillStyle='#15101de6';c.fillRect(left,y-16,w,21);
  if(ready(badge))drawRankShield(c,badge,shield.id,left+5,y-17,now);
  c.fillStyle=color;c.fillText(text,x+shieldSpace/2,y);
 }
 actor(p,now,isMe,attack,bases,serverTime,repairs){
  const c=this.c,x=p.x,y=p.y*FLAT,color=p.sp?(p.boss?'#ffc479':p.rare?'#eed079':'#bd9af3'):
   this.arena===SURVIVAL_ARENA?(isMe?'#f1d680':'#ff827a'):COLORS[p.side];
  if(!p.sp&&this.anim.get(p.id)?.fxClass!==p.cls)prepareFieldFx(p.cls);
  const prev=this.anim.get(p.id)??{x,y,dir:0,phase:0,movingUntil:0,warp:p.warp,at:now,vx:0,vy:0};
  prev.fxClass=p.cls;
  updateWalkPose(prev,p,now);
  this.anim.set(p.id,prev);
  if(globalThis.sealerSprites.use3d&&!p.sp){
   prev.model??=globalThis.sealerSprites.createModel({beast:!!p.sp,primary:isMe});
   prev.model.sync(p.sp||p.cls+'-'+sealerGender(p));
  }
  const heading=prev.spriteDir??prev.dir;
  const moving=prev.movingUntil>now;
  // Use the same shared WebGL renderer as the human rig. Keep both poses
  // ready so switching back on an obstacle never shows a missing actor.
  if((p.flying||(p.baseCls||p.cls)==='druid')&&!prev.hawk&&!prev.loadingHawk&&
     globalThis.sealerSprites.use3d&&!reducedMotion.matches&&now>=(prev.retryHawk??0)){
   prev.loadingHawk=true;
   import('../hemant-walk-demo/packlord-3d/world-actors.mjs?v=repair-pose-1')
    .then(({createActor})=>createActor(new URL('./art/field-fx/skyfeather.glb',import.meta.url).href,
     {beast:true,primary:isMe,locomotionOnly:true,alwaysAnimate:true,phaseOffset:Math.random()*3,renderInterval:isMe?.033:.05}))
    .then(hawk=>{if(this.anim.get(p.id)===prev)prev.hawk=hawk;else hawk.dispose();})
    .catch(()=>{prev.retryHawk=performance.now()+30000;})
    .finally(()=>{prev.loadingHawk=false;});
  }
  if(p.flying){
   bird(c,x,y,heading,reducedMotion.matches?0:now,reducedMotion.matches?null:prev.hawk);
   this.label(p.name,x,y-181,color);return;
  }
  if(!this.grandOn)skillAura(c,p,serverTime,reducedMotion.matches);
  c.save();if(p.hiddenWalk)c.globalAlpha=.48;else if(!p.sp&&this.arena.bushAt(p)!==null)c.globalAlpha=.5;
  footShadow(c,x,y,p.boss);
  c.strokeStyle=color;c.fillStyle=p.boss?'#5d2150ad':'#100c1877';c.lineWidth=p.boss?3:isMe?3:1.5;
  c.beginPath();c.ellipse(x,y,p.boss?55:25,p.boss?25:12,0,0,2*Math.PI);c.fill();c.stroke();
  if(p.sp){
   if(this.arena===TEAM_ARENA&&p.rare&&!p.boss){
    c.save();
    c.translate(x,y-6);c.scale(1,.57);
    const aura=c.createRadialGradient(0,0,12,0,0,42);
    const pulse=reducedMotion.matches?1:.90+.10*Math.sin(now/240);
    aura.addColorStop(0,'#2a155e00');
    aura.addColorStop(.76,`rgba(139,89,233,${.5*pulse})`);
    aura.addColorStop(1,'#7242d500');
    c.fillStyle=aura;c.fillRect(-42,-42,84,84);c.restore();
   }
   const fieldSize=145*(p.boss?1.25:1);
   const spec=rareArt[p.sp];
   const current=globalThis.LivingBeasts.model(p.sp,p.evo??p.form??globalThis.LivingBeasts.formFor(p.sp,p.lv));if(current){if(prev.livingActor?.beastModelId!==current.id)prev.livingActor={sp:p.sp,lv:p.lv,evo:p.evo??p.form};Object.assign(prev.livingActor,{x:p.x,y:p.y,moving});}const rendered=current?(this.beastSprites.draw(c,prev.livingActor,x,y,fieldSize,now/1000,{heading,flatten:FLAT}),true):prev.model?.draw(c,x,y,fieldSize,heading,moving,false);
   if(!rendered&&spec&&prev.model?.supported===false){
    if(!rareAtlases.has(p.sp))rareAtlases.set(p.sp,img(assets+'rare-beast-walk-20261103/'+p.sp+'-walk-v1.webp'));
    const a=rareAtlases.get(p.sp),size=fieldSize;
    const col=moving?Math.floor(now/1000/spec.cycle*spec.frames)%spec.frames:0;
    const [ax,ay]=spec.anchors?.[prev.dir]??spec.anchor??[.5,.9];
    if(ready(a))c.drawImage(a,col*spec.cell,prev.dir*spec.cell,spec.cell,spec.cell,x-size*ax,y-size*ay,size,size);
   }else if(!rendered){
    if(!beastArt.has(p.sp))beastArt.set(p.sp,img(portrait(p)));
    const a=beastArt.get(p.sp),size=fieldSize, lift=Math.sin(now/135+prev.phase)*3;
    if(ready(a))c.drawImage(a,x-size/2,y-size+lift,size,size);
   }
   this.label(`${p.boss?'♛ ':''}${p.label} · Lv ${p.lv}`,x,y-fieldSize,color);
   if(p.boss||p.maxHp&&p.hp<p.maxHp){
    c.fillStyle='#231525';c.fillRect(x-44,y-119,88,9);
    c.fillStyle='#e07e4e';c.fillRect(x-43,y-118,86*Math.max(0,p.hp/p.maxHp),7);
    c.strokeStyle='#ffca79';c.lineWidth=1;c.strokeRect(x-44,y-119,88,9);
   }
  }else{
   const atlas=getAtlas(p);
   const pose=moving?(p.walkRunning===false?'walk':'run'):'idle';
   const entry=atlas?.entry;
   const [,ay]=entry?.anchor||[.5,.962],size=145*(entry?.renderScale||1);
   const repair=repairAction(p,bases,prev,serverTime,reducedMotion.matches);
   const cast=!repair&&aegisCast(p,serverTime,moving,reducedMotion.matches);
   const target=repair?.base||(!cast&&attack&&(bases.get(attack.baseId)||attack.targetInfantry||attack.explosive&&attack));
   const timeline=attack?Math.max(0,Math.min(1,(serverTime-attack.at)/Math.max(1,attack.until-attack.at))):0;
   const progress=repair?repair.action.progress:attack?.kind==='thunder'?Math.min(.9999,timeline)*3%1:timeline;
   const attackHeading=target&&(target.x!==p.x||target.y!==p.y)?globalThis.sealerSprites.heading(target.x-p.x,(target.y-p.y)*FLAT):heading;
   if(target){prev.spriteDir=attackHeading;prev.dir=globalThis.sealerSprites.nearestDirection(attackHeading);}
   let gesture=repair?.action||cast||(target?{kind:attack.kind,progress:timeline,reduced:reducedMotion.matches}:null);
   // Set the hammer down without another strike. Movement and combat
   // interrupt the release immediately, even within the same frame.
   if(repair){
    prev.workPose=gesture;prev.releaseUntil=serverTime+140;
   }else if(prev.workPose){
    const remaining=(prev.releaseUntil-serverTime)/140;
    if(!moving&&!gesture&&!reducedMotion.matches&&p.phase==='walk'&&remaining>0&&remaining<1)
     gesture={...prev.workPose,blend:prev.workPose.blend*remaining};
    else prev.workPose=null;
   }
   const rendered3d=prev.model?.draw(c,x,y,145,attackHeading,target?false:moving,target?false:pose==='run',gesture);
   const attackSheet=!rendered3d&&target&&siegeSheet(p);
   const directional=ready(attackSheet?.image);
   const action=!rendered3d&&target&&!directional&&pvpCardArt[`${p.cls}-${sealerGender(p)}`];
   const close=!!repair||attack?.kind==='thunder'||attack?.kind==='melee'||attack?.kind==='hammer';
   const posePath=action&&(progress<.25?action.windup:close?action.melee:action.power);
   if(posePath&&!siegePoses.has(posePath))siegePoses.set(posePath,img(posePath.replace(/^\/assets\//,assets)));
   const strike=siegePoses.get(posePath);
   if(directional){
    const {image,cell,frames,feet}=attackSheet;
    const dx=target.x-p.x,dy=(target.y-p.y)*FLAT;
    const row=dx||dy?siegeDirection(dx,dy):prev.dir;
    const frame=Math.min(frames-1,Math.floor(progress*frames));
    globalThis.sealerSprites.drawColoredFrame(c,image,frame*cell,row*cell,cell,cell,x-size*.5,y-size*feet[row],size,size);
   }else if(ready(strike)){
    const reach=Math.sin(Math.PI*Math.min(1,progress))*(close?14:5);
    const direction=Math.sign(target.x-x)||1;
    const height=size*.87,width=height*strike.naturalWidth/strike.naturalHeight;
    c.save();c.translate(x+direction*reach,y);c.scale(direction,1);
    globalThis.sealerSprites.drawColoredFrame(c,strike,0,0,strike.naturalWidth,strike.naturalHeight,-width/2,-height,width,height);
    c.restore();
   }else if(!rendered3d){
    const face=portrait(p);
    if(face&&!beastArt.has(face))beastArt.set(face,img(face));
    const image=beastArt.get(face),width=size*.55;
    if(ready(image))c.drawImage(image,x-width/2,y-width,width,width);
    else{c.fillStyle=color;c.fillRect(x-12,y-48,24,44);}
   }
   const labelHeight=this.mobileLandscape&&rendered3d?110:(atlas?size*ay:55);
   const inlinePoints=this.mobileLandscape&&isMe&&this.arena!==SURVIVAL_ARENA&&Number.isFinite(p.points);
   const name=inlinePoints?[p.name,p.streakTitle,p.points].filter(v=>v!=null).join(' · '):p.name;
   const longHandle=gesture?.kind==='repair'&&(p.cls==='mastersmith'||p.cls==='mechanic');
   const spriteTop=y-labelHeight-(longHandle?18:cast&&rendered3d?43*Math.sin(Math.PI*cast.progress):0);
   this.label(`${name}${p.phase==='battle'?' ⚔':''}`,x,spriteTop-16,isMe?'#fff2af':color,p.rating??0,now);
   if(p.phase==='walk'&&Number.isFinite(p.hp)&&p.maxHp>0){
    const width=64,height=7,barY=spriteTop-9;
    const ratio=Math.max(0,Math.min(1,p.hp/p.maxHp));
    c.fillStyle='#17121e';c.fillRect(x-width/2,barY,width,height);
    c.fillStyle=ratio<=.25?'#ff7474':ratio<=.5?'#ffc55e':'#75e3a2';
    c.fillRect(x-width/2+1,barY+1,(width-2)*ratio,height-2);
   }
   const scoreLine=!inlinePoints&&this.arena!==SURVIVAL_ARENA&&Number.isFinite(p.points);
   if(scoreLine)this.label([p.streakTitle,p.points].filter(value=>value!=null).join(' · '),x,spriteTop-39,'#ffe19a');
   if(repair&&repairs?.has(repair.base.id)){
    const top=spriteTop-(scoreLine?55:32);
    repairs.set(repair.base.id,Math.min(repairs.get(repair.base.id),top));
   }
  }
  c.restore();
 }
}

// Local brush contact. The renderer never samples the entity list or the
// camera target: another player walking in cover must not leave a tell.
let canopySheet;
const crownWidths=[1.36,1.50,1.34,1.58,.60,1.12,.71,1.34];
class LocalBrush {
 constructor(arena){
  this.arena=arena;
  this.patches=[];
  this.active=null;
  this.restingUntil=0;
  this.pressure=0;
  canopySheet??=img('data:image/webp;base64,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');
  // Follow the same one- and two-cell cover regions as the minimap.
  // Seed from each root's tile; never consume any game randomness.
  for(let row=1;row<arena.rows-1;row++){
   let previous=null;
   for(let col=1;col<arena.cols-1;col++){
    const x=col*CELL,y=row*TILE;
    const id=arena.bushAt({x:x+CELL*.5,y:(row+.5)*CELL});
    if(id===null){previous=null;continue}
    if(!previous||previous.id!==id){
     previous={id,x,y,right:x+CELL,roots:[]};
     this.patches.push(previous);
    }
    previous.right=x+CELL;
    let seed=(row*1987+col*3631)>>>0;
    const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    for(let band=0;band<3;band++){
     for(let k=0;k<10;k++){
      const reed=(k+band)%3===1;
      const tile=(reed?4:0)+Math.floor(rnd()*4);
      const h=(reed?24:31)+rnd()*24;
      const w=h*crownWidths[tile];
      previous.roots.push({
       x:x+(k+.5)*CELL/10+(rnd()-.5)*15, y:y+(band+.81)*TILE/3+(rnd()-.5)*23,
       sx:2+76*(tile%4),sy:2+76*(tile>>2),w,h,
       opacity:(band===2?.68:band===0?.81:.92)-(tile===2?.13:0),
       stiffness:17+rnd()*8,phase:rnd()*Math.PI*2,dx:0,dy:0,vx:0,vy:0
      });
     }
    }
   }
  }
  for(const patch of this.patches)patch.roots.sort((a,b)=>a.y-b.y);
 }
 clear(){
  if(this.active)for(const p of this.active.roots)p.dx=p.dy=p.vx=p.vy=0;
  this.active=null;
  this.pressure=0;
 }
 draw(c,left,top,right,bottom,now,walker){
  // walkDX/Y are client input displacement in projected units, before
  // reconciliation. Idle pose, network corrections and camera pans are inert.
  const elapsed=now-(this.last??now-16);
  this.last=now;
  if(!walker||walker.flying||walker.bot||walker.sp||walker.phase!=='walk'||
     walker.warp!==this.warp||walker.id!==this.owner||elapsed>250){
   this.clear();
   this.owner=walker?.id;this.warp=walker?.warp;
   walker=null;
  }
  const step=walker&&Math.hypot(walker.walkDX,walker.walkDY);
  const id=step>.02&&step<40?this.arena.bushAt(walker):null;
  if(id!==null){
   if(this.active?.id!==id){
    this.clear();
    this.active=this.patches.find(p=>p.id===id);
   }
   this.restingUntil=now+620;
  }else if(this.active&&now>=this.restingUntil)this.clear();
  if(!ready(canopySheet)){this.clear();return}
  const alpha=c.globalAlpha;
  for(const patch of this.patches){
   if(patch.right+65<left||patch.x-65>right||patch.y+TILE+40<top||patch.y-72>bottom)continue;
   const flex=patch===this.active;
   if(flex)this.bend(c,patch,now,Math.min(.078,Math.max(0,elapsed*.001)),id===null?null:walker,step);
   for(const p of patch.roots){
    c.globalAlpha=alpha*p.opacity;
    if(flex&&Math.abs(p.dx)+Math.abs(p.dy)>.06){
     // Keep each stem planted; its crown folds down and fans away.
     c.save();
     c.transform(1,0,-p.dx/p.h,1-p.dy/p.h,p.x,p.y);
     c.drawImage(canopySheet,p.sx,p.sy,72,72,-p.w*.5,-p.h,p.w,p.h);
     c.restore();
    }else c.drawImage(canopySheet,p.sx,p.sy,72,72,p.x-p.w*.5,p.y-p.h,p.w,p.h);
   }
   c.globalAlpha=alpha;
  }
 }
 bend(c,patch,now,dt,walker,step){
  const x=walker?.x,y=walker?.y*FLAT;
  const vx=walker?walker.walkDX/step:0,vy=walker?walker.walkDY/step:0;
  if(walker){this.trackX=x;this.trackY=y}
  // The parted crowns expose the deeper shade beneath the leaves.
  this.pressure+=((walker?1:0)-this.pressure)*(1-Math.exp(-dt*(walker?20:11)));
  c.save();
  c.globalAlpha*=.89*this.pressure;
  c.translate(this.trackX,this.trackY-9);
  c.scale(1,.69);
  const depth=c.createRadialGradient(0,0,4,0,0,62);
  depth.addColorStop(0,'#091917');depth.addColorStop(.6,'#0b1a176b');depth.addColorStop(1,'#0b1a1700');
  c.fillStyle=depth;c.fillRect(-63,-63,126,126);c.restore();
  for(const p of patch.roots){
   let tx=0,ty=0;
   if(walker){
    const rx=p.x-x,ry=(p.y-p.h*.29-y)*1.2;
    const radius=rx*rx+ry*ry;
    if(radius<76*76){
     const press=1-radius/(76*76),side=Math.tanh((ry*vx-rx*vy)/10);
     const pulse=Math.sin(now*.022+p.phase);
     const force=press*press*(.92+.075*pulse);
     tx=p.h*Math.tanh(force*(.49*vx-.94*vy*side+.35*Math.tanh(rx/14)));
     ty=p.h*force*(.185+.31*vy+.445*vx*side+.045*pulse);
    }
   }
   // Analytic damped spring response is stable across different frame rates.
   if(!tx&&!ty&&!p.dx&&!p.dy)continue;
   const frequency=p.stiffness,loss=frequency*.63;
   const fall=Math.exp(-dt*loss),s=Math.sin(frequency*dt)/frequency,co=Math.cos(frequency*dt);
   const k=loss*loss+frequency*frequency;
   const dx=p.dx-tx,dy=p.dy-ty;
   p.dx=tx+fall*(dx*co+(p.vx+loss*dx)*s);
   p.dy=ty+fall*(dy*co+(p.vy+loss*dy)*s);
   p.vx=fall*(p.vx*co-(loss*p.vx+k*dx)*s);
   p.vy=fall*(p.vy*co-(loss*p.vy+k*dy)*s);
  }
 }
}
