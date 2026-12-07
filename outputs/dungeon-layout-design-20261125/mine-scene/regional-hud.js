'use strict';
function dungeonWalkMotion(x,y,fast,wet){
 const magnitude=Math.hypot(x,y);
 const moving=magnitude>.10,running=moving&&!wet&&fast;
 const pace=(running?360:220)*.68425*(wet?.5:1)/Math.max(1,magnitude);
 return {moving,running,dx:moving?x*pace:0,dy:moving?y*pace:0};
}
function setupDungeonJoystick(reset,pad=document.getElementById('pad')){
 const get=id=>document.getElementById(id);
 const prefs=window.WalkDevicePrefs, key='soulbeast-dungeon-joystick-v1';
 const gear=get('joystickGear'),dialog=get('joystickSettings');
 const size=get('stickSize'),x=get('stickX'),y=get('stickY');
 const header=document.querySelector('header'),nav=get('dungeonNav');
 const party=get('partyStatus');
 const defaults={size:100,...prefs.defaults.joystick};
 let saved={size:100,...prefs.read().joystick};
 try{
  const data=JSON.parse(localStorage.getItem(key));
  if(data && Number.isFinite(data.size)&&data.size>=70&&data.size<=150&&
     Number.isFinite(data.x)&&data.x>=0&&data.x<=1&&Number.isFinite(data.y)&&data.y>=0&&data.y<=1)saved=data;
 }catch{}
 function draft(){return {size:size.valueAsNumber,x:x.valueAsNumber/100,y:y.valueAsNumber/100}}
 function fields(p){size.value=p.size;x.value=Math.round(p.x*100);y.value=Math.round(p.y*100)}
 function layout(){
  const p=dialog.open?draft():saved;
  const top=Math.max(header.getBoundingClientRect().bottom,gear.getBoundingClientRect().bottom,party?.getBoundingClientRect().bottom||0);
  const navTop=nav.getBoundingClientRect().top;
  const diameter=Math.max(40,Math.min((innerWidth<=600?90:99)*p.size/100,innerWidth-24,navTop-top-26));
  const pos=prefs.position(innerWidth,innerHeight,diameter,diameter,top,innerHeight-navTop,p);
  Object.assign(pad.style,{width:diameter+'px',height:diameter+'px',left:pos.left+'px',bottom:pos.bottom+'px'});
  document.body.classList.toggle('dungeon-stick-right',p.x>.5);
  const marker=dialog.querySelector('.stick-preview i');
  marker.style.width=p.size*.25+'px';marker.style.left=p.x*100+'%';marker.style.top=p.y*100+'%';
  marker.style.transform='translate('+(-p.x*100)+'%,'+(-p.y*100)+'%)';
  dialog.querySelector('output').value=p.size+'%';
 }
 gear.hidden=false;
 gear.onclick=()=>{reset();fields(saved);dialog.returnValue='';dialog.showModal();layout()};
 dialog.oninput=layout;
 get('defaultStick').onclick=()=>{fields(defaults);layout()};
 dialog.addEventListener('close',()=>{
  if(dialog.returnValue==='save'){
   saved=draft();try{localStorage.setItem(key,JSON.stringify(saved))}catch{}
  }
  reset();layout();
 });
 const observer=new ResizeObserver(layout);observer.observe(header);observer.observe(nav);if(party)observer.observe(party);
 addEventListener('resize',layout);layout();
 return dialog;
}
function dungeonStatusElements(){
 const get=id=>document.getElementById(id);
 const assets=new URL('../../assets/',document.querySelector('script[src$="/hud-vitals.js"]').src);
 const partyRows=new Map();
 function portraitUrl(cls,gender){
  const path=window.sealerSpriteCatalog?.[cls]?.[gender==='female'?'female':'male']?.portrait||'media/98e794c91c6a73f8c5c464a5.webp';
  return new URL(path.replace(/^\/(?:Soulbeast\/)?assets\//,''),assets).href;
 }
 function setPartyMembers(members,self){
  const list=get('partyStatus');if(!list)return;
  const friends=members.filter(m=>m.code!==self);
  for(const [code,row] of partyRows)if(!friends.some(m=>m.code===code)){row.remove();partyRows.delete(code);}
  friends.forEach((member,index)=>{
   let row=partyRows.get(member.code);
   if(!row){row=get('partyStatusRow').content.firstElementChild.cloneNode(true);partyRows.set(member.code,row);}
   const name=row.querySelector('b'),portrait=row.querySelector('img'),src=portraitUrl(member.cls,member.gender);
   if(name.textContent!==member.name)name.textContent=member.name;
   if(portrait.src!==src)portrait.src=src;
   if(list.children[index]!==row)list.insertBefore(row,list.children[index]||null);
  });
  list.hidden=!friends.length;
 }
 function setPartyVitals(code,v){
  const row=partyRows.get(code);
  if(!row||!v)return;
  for(const [key,maximum] of [['hp','maxHp'],['mp','maxMp']]){
   if(!Number.isFinite(v[key])||!Number.isFinite(v[maximum])||v[maximum]<0)continue;
   const bar=row.querySelector('.party-'+key),max=Math.max(1,v[maximum]),value=Math.max(0,Math.min(v[key],v[maximum]));
   if(bar.max!==max)bar.max=max;
   if(!bar.hasAttribute('value')||bar.value!==value)bar.value=value;
  }
 }
 return {portraitUrl,setPartyMembers,setPartyVitals};
}
function setupDungeonNav(){
 const get=id=>document.getElementById(id),nav=get('dungeonNav');
 const assets=new URL('../../assets/',document.querySelector('script[src$="/hud-vitals.js"]').src);
 const icons={team:'media/533590be0f60f8f973681e54.webp',bag:'media/37b22ac5cdb395aa00137a62.webp'};
 for(const [screen,path] of Object.entries(icons))nav.querySelector('[data-screen="'+screen+'"] img').src=new URL(path,assets).href;
 const leaveButton=get('leaveDungeon');
 for(const [id,icon] of [['openMap','ui/dungeon-map-scroll-v1.webp'],['openQuest','media/f1a44ab79c10c68d59fcaa05.webp']]){
  const button=get(id),image=new Image();image.alt='';image.src=new URL(icon,assets);button.prepend(image);
  nav.insertBefore(button,leaveButton);
 }
 nav.hidden=false;
}
function createDungeonHud(actor,country,leave,reset){
 const get=id=>document.getElementById(id);
 const profileKey='soulbeast-walk-preview-player-v1';
 const nav=get('dungeonNav'),menu=get('dungeonMenu'),exit=get('exitDungeonDialog');
 const base=document.querySelector('script[src$="/hud-vitals.js"]').src;
 const assets=new URL('../../assets/',base);
 const {portraitUrl,setPartyMembers,setPartyVitals}=dungeonStatusElements();
 setupDungeonNav();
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
  const src=portraitUrl(cls,sex);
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
 refresh();nav.hidden=false;get('sealerStatus').hidden=false;
 const joystick=setupDungeonJoystick(reset);
 return {syncHealth,refresh,setPartyMembers,setPartyVitals,readVitals:()=>player?{hp:actor.hp,maxHp,mp,maxMp}:null,
  get maxHp(){return maxHp},get hasProfile(){return !!player},get paused(){return menu.open||exit.open||joystick.open}};
}
