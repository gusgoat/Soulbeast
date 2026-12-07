'use strict';

function makeRegionalTraps(map,seed,pads,worldScale){
 const random=regionalPatrolRandom(seed+'/blast/'+map.plan.source);
 const candidates=[],spots=[],protectedPoints=[...map.interactions,...pads,...(map.questPoints||[])];
 const radius=DungeonTraps.RADIUS/worldScale;
 // Sample the authored collision map. Keep a safe landing around doors, pads and the spawn.
 for(let y=10;y<map.height-10;y+=16)for(let x=10;x<map.width-10;x+=16){
  if(Math.hypot(x-map.spawn.x,y-map.spawn.y)<Math.max(44,800/worldScale))continue;
  if(protectedPoints.some(p=>Math.hypot(x-p.x,y-p.y)<radius+3))continue;
  for(const level of ['road','lower','upper','temple']){
   if(!patrolGround(map,x,y,level,false)||map.healing?.(x,y,level))continue;
   candidates.push({x,y,level});break;
  }
 }
 shuffleRegionalPool(candidates,random);
 for(const spacing of [550/worldScale,275/worldScale,1]){
  for(const p of candidates){
   if(spots.length===20)break;
   if(spots.every(t=>Math.hypot(t.x-p.x,t.y-p.y)>=spacing))spots.push({...p,id:spots.length});
  }
  if(spots.length===20)break;
 }
 function schedule(id,remaining,now=performance.now()){
  const t=spots[id];
  if(!t||t.deadline!==undefined||!Number.isFinite(remaining))return;
  t.deadline=now+remaining;
  // An old room snapshot restores spent traps without replaying a hit.
  t.spent=remaining<=0;
 }
 let lastStep=-Infinity;
 function step(actor,now,arm,onHit,canArm=true){
  const continuous=now-lastStep<500;lastStep=now;
  for(const t of spots){
   if(t.spent)continue;
   const near=!actor.under&&actor.atlasLevel===t.level?Math.hypot(actor.x-t.x,actor.y-t.y):Infinity;
   if(t.deadline!==undefined){
    if(now>=t.deadline){
     t.spent=true;
     if((continuous||now-t.deadline<150)&&near<=radius)onHit();
    }
   }else if(canArm&&near<=32/worldScale&&!(now<t.retryAt)){
    if(!arm)schedule(t.id,DungeonTraps.DELAY*1000,now);
    else{
     t.retryAt=Infinity;
     arm(t.id).catch(()=>{t.retryAt=performance.now()+2000;});
    }
   }
  }
 }
 function draw(c,actor,project,now,scale){
  for(const t of spots){
   if(t.deadline===undefined||actor.under||actor.atlasLevel!==t.level)continue;
   const remaining=(t.deadline-now)/1000;
   if(remaining<=-.8)continue;
   const [x,y]=project(t.x,t.y);
   c.save();c.translate(x,y);c.scale(scale,scale);
   DungeonTraps.drawOne(c,{x:0,y:0},'blast',{remaining:Math.max(0,remaining),done:remaining<=0,burst:Math.max(0,.8+remaining)},1);
   c.restore();
  }
 }
 return {spots,step,draw,schedule};
}
