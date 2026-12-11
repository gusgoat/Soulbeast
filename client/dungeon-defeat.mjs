import {fallenSequence} from './fallen-scenes.mjs?v=1';

const profileKey='soulbeast-walk-preview-player-v1';
let presentation;

export function hospitalURL(country,city){
 const name=/^(blue|green|red)-capital$/.test(city||'')?city:
  (['blue','green','red'].includes(country)?country:'blue')+'-capital';
 const url=new URL('../tools/town-walk-demo/index.html',import.meta.url);
 url.search=new URLSearchParams({city:name,screen:'hospital'});
 return url;
}

export function playDungeonDefeat(){
 return presentation??=(async()=>{
  const scene=fallenSequence(),started=performance.now();
  let playing=true,frame,voice;
  function draw(time){
   scene.update((time-started)/1000);
   frame=requestAnimationFrame(draw);
  }
  scene.update(0);
  frame=requestAnimationFrame(draw);
  void import('./game-system-voices.mjs?v=fallen-end-1').then(module=>{
   if(!playing)return;
   voice=window.SoulbeastGameVoice;
   return module.fallenVoice(()=>playing);
  }).catch(()=>{});
  await new Promise(resolve=>setTimeout(resolve,10500));
  playing=false;cancelAnimationFrame(frame);voice?.clear();scene.close();
 })();
}

export async function exitDefeatedDungeon({country,leave}={}){
 let player,save;
 try{
  player=JSON.parse(sessionStorage.getItem(profileKey)||'null');
  // Battles and the party server may have already applied the normal recovery.
  if(player&&player.hp<=0){
   const maximum=window.WalkVitals?.maximum(player)?.hp??100;
   player.hp=Math.max(1,Math.round(maximum*.3));
   sessionStorage.setItem(profileKey,JSON.stringify(player));
   if(player.walkId)localStorage.setItem('soulbeast-walk-save:'+player.walkId,JSON.stringify(player));
   if(sessionStorage.getItem('soulbeast-online-walk-v1')){
    save=import('./online-walk.mjs?v=revision-retry-1').then(({connectOnlineWalk})=>connectOnlineWalk().flush(true));
   }
  }
 }catch(error){console.warn('Dungeon recovery profile',error)}
 const results=await Promise.allSettled([playDungeonDefeat(),save,Promise.resolve().then(leave)]);
 for(const result of results)if(result.status==='rejected')console.warn('Dungeon recovery',result.reason);
 for(const key of ['soulbeast-dungeon-entry-v1','soulbeast-dungeon-party-v1','soulbeast-online-party-room-v1','soulbeast-online-dungeon-v1']){
  sessionStorage.removeItem(key);
 }
 location.replace(hospitalURL(player?.country||country).href);
}
