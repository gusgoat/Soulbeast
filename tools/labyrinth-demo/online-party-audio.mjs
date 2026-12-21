// Presentation only: reuse the solo dungeon mixer without network requests.
export function partyAudio(create=options=>window.WalkAudio.create(options)){
 let floor=null,map=null,falls=[],previousDoor,wasChasing=false;const soundedTraps=new Set();
 const water=globalThis.walkAudioCatalog?.countryWater;
 const voices=globalThis.WalkClimate?.voiceActors();let beasts=[];
 const options={kind:'dungeon',beastSources:()=>beasts,iosAudio:true,music:'mine',surface:'stone',
  waterSrc:water?.ambience,steps:water&&{water:water.steps},waterfallSources:()=>falls,waterSources:()=>{
  if(!floor||!map)return [];
  const sources=floor.theme==='lava'?[]:[{points:map.river,width:64}];
  if(floor.rest)sources.push({...map.mini,radius:150});
  return sources.concat(falls);
 }};
 const mixer=create(options);
 function setFloor(config,maze){
  soundedTraps.clear();floor=config;map=maze;previousDoor=undefined;wasChasing=false;
  falls=[];
  if(floor.theme!=='lava')for(const fraction of [.2,.55,.83]){
   const point=map.river[Math.floor(map.river.length*fraction)];if(point)falls.push({...point,radius:70});
  }
  options.music=config.floor===6?'deepMine':config.theme;
  options.surface=config.theme==='castle'?'hall':config.theme==='jungle'?'leaves':['snow','desert'].includes(config.theme)?'forest':'stone';
 }
 function tick(dt,{position,enemies,moving,running,wet,blocked,ready,world,nav,traps=[]}){
  if(!floor||!map||!position)return;
  if(previousDoor===false&&world.doorOpen)mixer.boss('door',floor.bossModel);
  previousDoor=!!world.doorOpen;
  const chasing=!!(ready&&!blocked&&world.doorOpen&&world.boss==='guarding'&&nav&&nav.distance(position,map.boss)<850);
  if(chasing&&!wasChasing)mixer.boss('chase',floor.bossModel);
  wasChasing=chasing;
  beasts=voices&&enemies?voices(enemies.values()):[];
  mixer.tick(dt,{position,moving:!!moving,running:!!running,blocked:!ready||!!blocked,chasing,surface:wet?'water':undefined});
  for(const effect of traps){if(effect.done&&effect.burst>0&&!soundedTraps.has(effect.id)){soundedTraps.add(effect.id);if(ready&&!blocked)mixer.trap(effect.type);}}
 }
 return {setFloor,tick,dispose:()=>mixer.dispose()};
}
