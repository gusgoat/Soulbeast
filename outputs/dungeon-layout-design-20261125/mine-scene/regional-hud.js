'use strict';
function createDungeonHud(actor,country,leave,reset){
 const get=id=>document.getElementById(id);
 const profileKey='soulbeast-walk-preview-player-v1';
 const nav=get('dungeonNav'),menu=get('dungeonMenu'),exit=get('exitDungeonDialog');
 const base=document.querySelector('script[src$="/hud-vitals.js"]').src;
 const assets=new URL('../../assets/',base);
 const icons={team:'media/533590be0f60f8f973681e54.webp',bag:'media/37b22ac5cdb395aa00137a62.webp'};
 let player,maxHp=100,maxMp,mp,lastHp,frame;
 function read(){
  try{return JSON.parse(sessionStorage.getItem(profileKey))}catch{return null}
 }
 function refresh(){
  player=read();
  if(player){
   const max=window.WalkVitals?.maximum(player)||{hp:Math.max(100,player.hp||0),mp:Math.max(1,player.mp||0)};
   maxHp=max.hp;maxMp=max.mp;
   actor.hp=Math.min(maxHp,Math.max(0,player.hp??maxHp));
   mp=Math.min(maxMp,Math.max(0,player.mp??maxMp));
  }else{
   // A direct visit uses the same level-three swordsman as the country menu.
   maxMp=window.WalkVitals?.maximum({cls:'swordsman',lv:3}).mp??25;mp=maxMp;
  }
  const cls=player?.cls||'swordsman',sex=player?.gender==='female'?'female':'male';
  const src=window.sealerSpriteCatalog?.[cls]?.[sex]?.portrait||new URL('media/98e794c91c6a73f8c5c464a5.webp',assets).href;
  get('sealerPortrait').dataset.actorKey=cls+'-'+sex;get('sealerPortrait').src=src;nav.querySelector('[data-screen="hero"] img').src=src;
  get('sealerName').textContent=player?.name||player?.n||'ผู้ผนึก';
  get('dungeonHp').max=maxHp;get('dungeonHp').value=actor.hp;
  get('dungeonMp').max=maxMp;get('dungeonMp').value=mp;
  lastHp=actor.hp;
 }
 function syncHealth(){
  if(actor.hp===lastHp)return;
  get('dungeonHp').value=actor.hp;
  const current=player&&read();
  if(current&&(current.walkId||current.code)===(player.walkId||player.code)){
   current.hp=actor.hp;
   try{sessionStorage.setItem(profileKey,JSON.stringify(current))}catch{}
  }
  lastHp=actor.hp;
 }
 function open(screen){
  const control=nav.querySelector('[data-screen="'+screen+'"]');
  if(!control)return;
  reset();syncHealth();
  const url=new URL('menu.html',base);
  url.search=new URLSearchParams({screen,city:country+'-capital',walkScene:'dungeon',partyAux:'1'});
  frame?.remove();frame=document.createElement('iframe');
  frame.title=control.textContent;frame.src=url.href;
  get('dungeonMenuTitle').textContent=control.textContent;
  menu.append(frame);if(!menu.open)menu.showModal();
 }
 nav.addEventListener('click',event=>{
  const button=event.target.closest('button');
  if(button?.dataset.screen)open(button.dataset.screen);
  if(button===get('leaveDungeon')){reset();exit.showModal()}
 });
 get('closeDungeonMenu').onclick=()=>menu.close();
 menu.addEventListener('close',()=>{frame?.remove();frame=null;refresh();reset()});
 addEventListener('message',event=>{
  if(!frame||event.source!==frame.contentWindow||event.origin!==location.origin)return;
  if(event.data?.type==='town-return')menu.close();
  if(event.data?.type==='party-menu-open'&&['hero','bag','team'].includes(event.data.screen))open(event.data.screen);
 });
 get('stayDungeon').onclick=()=>exit.close();
 get('confirmDungeonExit').onclick=leave;
 for(const [screen,path] of Object.entries(icons))nav.querySelector('[data-screen="'+screen+'"] img').src=new URL(path,assets).href;
 const leaveButton=get('leaveDungeon');
 for(const [id,icon] of [['openMap','ui/walk-skin-20261103/minimap-frame.png.webp'],['openQuest','media/f1a44ab79c10c68d59fcaa05.webp']]){
  const button=get(id),image=new Image();image.alt='';image.src=new URL(icon,assets);button.prepend(image);
  nav.insertBefore(button,leaveButton);
 }
 refresh();nav.hidden=false;get('sealerStatus').hidden=false;
 return {syncHealth,refresh,get maxHp(){return maxHp},get hasProfile(){return !!player},get paused(){return menu.open||exit.open}};
}
