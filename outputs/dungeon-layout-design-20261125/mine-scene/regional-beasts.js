'use strict';

const regionalBeastKinds={fenrir:'walk',mist_serpent:'slither',dawn_valkyrie:'flight',
 legend2_aurorion:'flight',legend2_yggwarden:'walk',solar_cryostag:'walk',solar_thalassyr:'slither',
 wendigo:'walk',ice_wolf:'walk',stone_lion:'walk',silver_fox:'walk',goblin:'walk',
 mummy:'walk',fire_imp:'walk',abyss_turtle:'hover'};

function createRegionalBeastActors(){
 const entries=new Map();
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
 function draw(ctx,owner,x,y,size,heading,moving){
  const id=owner.modelId,kind=regionalBeastKinds[id];
  let entry=entries.get(owner);
  if(!entry){
   const existing=shared(owner);
   if(loading||entries.size>=3||existing&&entries.size>=2){
    return existing?.model.draw(ctx,x,y,size,heading,moving,false)??false;
   }
   entry={seen:performance.now(),model:null};entries.set(owner,entry);loading++;
   Promise.resolve(regionalMedia["models/"+id]).then(url=>{
    if(entry.cancelled)return null;
    return MineCountryActors.createActor(url,{beast:true,locomotionOnly:id!=='solar_cryostag',
     alwaysAnimate:kind==='flight'||kind==='hover',motionKind:kind,renderInterval:.09});
   }).then(model=>{
    if(entry.cancelled)model?.dispose();else entry.model=model;
   }).catch(error=>{entry.error=error;console.warn('Dungeon beast GLB',id,error)}).finally(()=>loading--);
  }
  entry.seen=performance.now();
  return entry.model?.draw(ctx,x,y,size,heading,moving,false)??false;
 }
 return {draw,sweep,status:owner=>entries.get(owner)||shared(owner),clear(){for(const [owner,entry] of entries)remove(owner,entry);}};
}

function patrolGround(map,x,y,level,water){
 if(x<2||y<2||x>map.width-2||y>map.height-2||!map.walkable(x,y,level))return false;
 const depth=map.depth(x,y,level);
 return water?depth>.06&&!map.healing?.(x,y,level):depth===0;
}
function makeRegionalPatrols(map,source){
 const patrols=[], candidates=[[],[]];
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
 function place(pool,count){
  for(let i=pool.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]]}
  for(const gap of [32,15,1])for(const point of pool){
   if(!count)return;
   const {x,y,water}=point;
   if(patrols.some(p=>Math.hypot(p.x-x,p.y-y)<gap))continue;
   const angle=Math.random()*2*Math.PI;
   patrols.push({...point,homeX:x,homeY:y,angle,timer:1+Math.random()*3,heading:0,moving:false,
    modelId:water?'abyss_turtle':regionalPatrolKinds[source],size:water?22:25});
   count--;
  }
 }
 place(candidates[1],8);place(candidates[0],40-patrols.length);
 return patrols;
}
function moveRegionalPatrols(map,hero,dt,wet){
 let contact=null;
 for(const p of map.patrols){
  const dx=hero.x-p.x,dy=hero.y-p.y,distance=Math.hypot(dx,dy);
  if(distance>145)continue;
  const sameGround=(hero.atlasLevel||'road')===p.level&&p.water===wet;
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
   const step=Math.min(chase?distance:1,(chase?18:5)*dt);
   for(const turn of [0,.8,-.8]){
    const a=angle+turn,x=p.x+Math.cos(a)*step,y=p.y+Math.sin(a)*step;
    if(!patrolGround(map,x,y,p.level,p.water))continue;
    p.x=x;p.y=y;p.heading=-Math.atan2(Math.cos(a),Math.sin(a))/(Math.PI/4);p.moving=true;break;
   }
   if(!p.moving&&!chase)p.timer=0;
  }
  if(sameGround&&distance<4.5)contact=p;
 }
 return contact;
}
