'use strict';

const regionalBeastKinds={fenrir:'walk',mist_serpent:'slither',dawn_valkyrie:'flight',
 legend2_aurorion:'flight',legend2_yggwarden:'walk',solar_cryostag:'walk',solar_thalassyr:'slither',
 wendigo:'walk',ice_wolf:'walk',stone_lion:'walk',silver_fox:'walk',goblin:'walk',
 mummy:'walk',fire_imp:'walk',abyss_turtle:'hover'};

function createRegionalBeastActors(){
 const entries=new Map();
 const sprites=window.LivingBeasts?.create({mode:'2d',cell:96,cacheSize:4});
 const previews=new WeakMap(),painted=new WeakMap();
 let loading=0;
 function remove(owner,entry){
  entries.delete(owner);entry.cancelled=true;entry.model?.dispose();
 }
 function sweep(){
  const now=performance.now();
  for(const [owner,entry] of entries)if(now-entry.seen>1700)remove(owner,entry);
 }
 function shared(owner){
  for(const [other,entry] of entries)if(other.modelId===owner.modelId&&entry.model)return entry;
 }
 function drawModel(ctx,owner,x,y,size,heading,moving){
  const id=owner.modelId,kind=window.LivingBeastModels3D?.models[id]?.kind||regionalBeastKinds[id];
  let entry=entries.get(owner);
  if(entry?.error&&performance.now()>=entry.retryAt){remove(owner,entry);entry=null;}
  if(!entry){
   const existing=shared(owner);
   if(loading||entries.size>=3||existing&&entries.size>=2){
    if(existing)existing.seen=performance.now();
    return existing?.model.draw(ctx,x,y,size,heading,moving,false)??false;
   }
   entry={seen:performance.now(),model:null};entries.set(owner,entry);loading++;
   Promise.resolve(window.LivingBeastModels3D?.models[id]?.url||regionalMedia["models/"+id]).then(url=>{
    if(entry.cancelled)return null;
    if(owner.cls)return import('../../../tools/hemant-walk-demo/packlord-3d/actor-catalog.mjs?v=live-siege-20261124').then(m=>m.loadActor(id));
    return MineCountryActors.createActor(url,{beast:true,locomotionOnly:id!=='solar_cryostag',
     alwaysAnimate:kind==='flight'||kind==='hover',motionKind:kind,renderInterval:.09});
   }).then(model=>{
    if(entry.cancelled)model?.dispose();else entry.model=model;
   }).catch(error=>{entry.error=error;entry.retryAt=performance.now()+12000;console.warn('Dungeon beast GLB',id,error)}).finally(()=>loading--);
  }
  entry.seen=performance.now();
  return entry.model?.draw(ctx,x,y,size,heading,moving,false)??false;
 }
 function draw(ctx,owner,x,y,size,heading,moving){
  const now=performance.now();
  let drawn=drawModel(ctx,owner,x,y,size,heading,moving);
  if(!drawn&&sprites&&!owner.cls){
   let preview=previews.get(owner);
   if(!preview){preview={beastModelId:owner.modelId,firstSeen:now};previews.set(owner,preview);}
   if(now-preview.firstSeen>500){
    preview.x=x;preview.y=y;
    drawn=sprites.draw(ctx,preview,x,y,size,now/1000,{heading,moving});
   }
  }
  if(drawn)painted.set(owner,now);else painted.delete(owner);
  return drawn;
 }
 return {draw,sweep,visible:owner=>performance.now()-(painted.get(owner)??-Infinity)<250,
  status:owner=>entries.get(owner)||shared(owner),clear(){for(const [owner,entry] of entries)remove(owner,entry);}};
}

function patrolGround(map,x,y,level,water){
 if(x<2||y<2||x>map.width-2||y>map.height-2||!map.walkable(x,y,level))return false;
 const depth=map.depth(x,y,level);
 return water?depth>.06&&!map.healing?.(x,y,level):depth===0;
}
function onRegionalShore(map,x,y,level){
 return [[8,0],[-8,0],[0,8],[0,-8],[9,9],[-9,9],[9,-9],[-9,-9]].some(([dx,dy])=>
  ['lower',level].some(layer=>map.depth(x+dx,y+dy,layer)>.06&&!map.healing?.(x+dx,y+dy,layer)));
}
function regionalPatrolRandom(key){
 let seed=2166136261;
 for(const ch of key)seed=Math.imul(seed^ch.charCodeAt(0),16777619);
 return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
}
function shuffleRegionalPool(pool,random=Math.random){
 for(let i=pool.length-1;i>0;i--){
  const j=Math.floor(random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];
 }
 return pool;
}
function makeRegionalPatrols(map,source){
 const partyId=previewOptions.get('room');
 const random=partyId?regionalPatrolRandom(partyId+'/'+source):Math.random;
 const patrols=[], candidates=[[],[]];
 const habitat=regionalHabitats[source],range=regionalLevelRange(source);
 // Shuffle legal grid samples so winding paths and small pools both receive actors.
 for(let y=8;y<map.height-8;y+=12)for(let x=8;x<map.width-8;x+=12){
  if(Math.hypot(x-map.spawn.x,y-map.spawn.y)<44)continue;
  if(map.interactions.some(p=>Math.hypot(p.x-x,p.y-y)<19))continue;
  for(const level of ['road','lower','upper','temple']){
   if(!map.walkable(x,y,level))continue;
   const water=map.depth(x,y,level)>0;
   if(water&&source===2||!patrolGround(map,x,y,level,water))continue;
   candidates[Number(water)].push({x,y,level,water});break;
  }
 }
 function place(pool,count,kinds,shore=false){
  if(!kinds?.length)return;
  shuffleRegionalPool(pool,random);
  let bag=[];
  for(const gap of [32,15,1])for(const point of pool){
   if(!count)return;
   const {x,y,water}=point;
   if(patrols.some(p=>Math.hypot(p.x-x,p.y-y)<gap))continue;
   const angle=random()*2*Math.PI;
   if(!bag.length)bag=shuffleRegionalPool([...kinds],random);
   const modelId=bag.pop(),model=window.LivingBeastCatalog.models.find(m=>m.id===modelId);
   patrols.push({...point,slot:patrols.length,homeX:x,homeY:y,angle,timer:1+random()*3,heading:0,moving:false,
    modelId,beastLevel:regionalBeastLevel(model,range,undefined,random),shore,size:water?22:25});
   count--;
  }
 }
 place(candidates[1],8,habitat.water);
 if(habitat.shore)place(candidates[0].filter(p=>onRegionalShore(map,p.x,p.y,p.level)),2,habitat.shore,true);
 place(candidates[0],40-patrols.length,habitat.land);
 return patrols;
}
function regionalChaseSpeed(kind,map){
 // Country world-units per second, converted to the native coordinates of this map.
 const speed=kind==='water'?95:(kind==='bandit'?330:320)*.68425;
 return speed/(unitsPerPixel*(map.scale||1));
}
function moveRegionalPatrols(map,hero,dt,wet,partyPlayers){
 let contact=null;
 for(const p of map.patrols){
  let target=hero,targetWet=wet;
  if(partyPlayers){
   let nearest=Infinity,nearestAny=Infinity,nearby=hero;
   for(const player of partyPlayers){
    const d=Math.hypot(player.x-p.x,player.y-p.y);
    if(d<nearestAny){nearestAny=d;nearby=player;}
    if((player.atlasLevel||'road')!==p.level||player.wet!==p.water)continue;
    if(d<nearest){nearest=d;target=player;targetWet=player.wet;}
   }
   if(nearest>=56){target=nearby;targetWet=nearby.wet;}
  }
  const dx=target.x-p.x,dy=target.y-p.y,distance=Math.hypot(dx,dy);
  if(distance>145){p.moving=false;p.chasing=false;continue;}
  const sameGround=(target.atlasLevel||'road')===p.level&&p.water===targetWet;
  const chase=sameGround&&distance<(p.chasing?56:38)&&Math.hypot(p.x-p.homeX,p.y-p.homeY)<76;
  p.chasing=chase;p.timer-=dt;
  if(p.timer<=0){
   p.angle=Math.random()*2*Math.PI;p.rest=!p.rest;p.timer=p.rest?.7+Math.random():2+Math.random()*3;
  }
  let angle=p.angle;
  if(chase)angle=Math.atan2(dy,dx);
  else if(Math.hypot(p.x-p.homeX,p.y-p.homeY)>19)angle=Math.atan2(p.homeY-p.y,p.homeX-p.x);
  p.moving=false;
  if((chase||!p.rest)&&dt>0){
   const step=Math.min(chase?distance:1,(chase?regionalChaseSpeed(p.water?'water':'beast',map):5)*dt);
   for(const turn of [0,.8,-.8]){
    const a=angle+turn,x=p.x+Math.cos(a)*step,y=p.y+Math.sin(a)*step;
    if(!patrolGround(map,x,y,p.level,p.water)||p.shore&&!onRegionalShore(map,x,y,p.level))continue;
    p.x=x;p.y=y;p.heading=-Math.atan2(Math.cos(a),Math.sin(a))/(Math.PI/4);p.moving=true;break;
   }
   if(!p.moving&&!chase)p.timer=0;
  }
  if(sameGround&&distance<4.5)contact=p;
 }
 return contact;
}
