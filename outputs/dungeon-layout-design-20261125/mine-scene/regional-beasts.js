'use strict';

const regionalBeastKinds={fenrir:'walk',mist_serpent:'slither',dawn_valkyrie:'flight',
 legend2_aurorion:'flight',legend2_yggwarden:'walk',solar_cryostag:'walk',solar_thalassyr:'slither',
 wendigo:'walk',ice_wolf:'walk',stone_lion:'walk',silver_fox:'walk',goblin:'walk',
 mummy:'walk',fire_imp:'walk',abyss_turtle:'hover'};
const regionalPatrolKinds={1:'goblin',2:'mummy',3:'silver_fox',4:'ice_wolf',5:'wendigo',6:'stone_lion',7:'fire_imp'};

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
 function draw(ctx,owner,x,y,size,heading,moving){
  const id=owner.modelId,kind=regionalBeastKinds[id];
  let entry=entries.get(owner);
  if(!entry){
   if(loading||entries.size>=3)return false;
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
 return {draw,sweep,status:owner=>entries.get(owner),clear(){for(const [owner,entry] of entries)remove(owner,entry);}};
}

function makeRegionalPatrols(map,source){
 const patrols=[];
 function add(point,water=false){
  const level=point.level||'road',rx=water?9:8,ry=water?6:5;
  const valid=(x,y)=>{
   if(!map.walkable(x,y,level)||Math.hypot(x-map.spawn.x,y-map.spawn.y)<20||
    map.interactions.some(p=>p.kind==='regionalRoom'&&Math.hypot(x-p.x,y-p.y)<24))return false;
   const depth=map.depth(x,y,level);
   if(water)return depth>=.34&&!map.healing?.(x,y,level);
   return depth===0;
  };
  const offsets=[0,15,27,42,57,76];
  for(const offset of offsets)for(let i=0;i<(offset?16:1);i++){
   const a=i*Math.PI/8,x=point.x+offset*Math.cos(a),y=point.y+offset*Math.sin(a);
   if(patrols.some(p=>Math.hypot(p.x-x,p.y-y)<40)||!valid(x,y))continue;
   if(!Array.from({length:32},(_,j)=>j*Math.PI/16).every(a=>valid(x+rx*Math.cos(a),y+ry*Math.sin(a))))continue;
   patrols.push({modelId:water?'abyss_turtle':regionalPatrolKinds[source],x,y,rx,ry,water,
    size:water?22:25,phase:patrols.length*2.2});return true;
  }
  return false;
 }
 add({...map.spawn,level:map.spawn.atlasLevel});
 for(const stop of map.stops){if(add(stop))break;}
 if(source!==2){
  const nearWater=[...(map.waterExits||[]),...(map.stops||[])];
  if(!nearWater.some(p=>add({...p,level:p.waterLevel||p.level},true))){
   for(let y=32;y<map.height;y+=28){
    let found=false;
    for(let x=32;x<map.width;x+=28){
     const level=['road','water','lower'].find(l=>map.walkable(x,y,l)&&map.depth(x,y,l)>=.34);
     if(level&&add({x,y,level},true)){found=true;break;}
    }
    if(found)break;
   }
  }
 }
 return patrols;
}
