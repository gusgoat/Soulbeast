const $=id=>document.getElementById(id);
const panels=new Set(['hero','bag','team','settings','friends','coupon','mail']);
function face(player){
 return window.sealerSpriteCatalog?.[player.cls]?.[player.gender==='female'?'female':'male']?.portrait||'../../assets/media/98e794c91c6a73f8c5c464a5.webp';
}
export function forestHud({read,zone,pause,resume,available}){
 const rows=new Map(),panel=$('panel');
 let frame,depth=0,vitals=null;
 function refresh(step=depth){
  depth=Math.min(10,step);
  const p=read();if(!p)return;
  const max=WalkVitals.maximum(p);
  vitals={hp:p.hp??max.hp,mp:p.mp??max.mp,maxHp:max.hp,maxMp:max.mp};
  $('heroName').textContent=p.name||'ผู้ผนึก';
  $('job').textContent=window.sealerSpriteCatalog?.[p.cls]?.name||'';
  $('portrait').src=$('heroIcon').src=face(p);
  $('level').textContent='Lv '+p.lv+' · '+ForestEntranceData.zones[zone].name+' · ก้าว '+depth;
  $('gold').textContent=Number(p.gold||0).toLocaleString('th-TH');
  if(['blue','red','green'].includes(p.country))$('flag').src='../../assets/ui/country-war/flag-'+p.country+'-v1.webp';
  const pet=window.CompanionFollowers?.first(p),art=window.PartyArt?.[pet?.sp];
  const icon=art?.forms?.[pet?.form]||art?.image;
  $('teamIcon').src=icon?new URL(icon,new URL('../../',location.href)):'../../assets/media/533590be0f60f8f973681e54.webp';
 }
 function receiveVitals(code,v){
  const row=rows.get(code);if(!row||!v)return;
  for(const [key,max] of [['hp','maxHp'],['mp','maxMp']]){
   if(!Number.isFinite(v[key])||!Number.isFinite(v[max]))continue;
   const value=Math.max(0,Math.min(v[key],v[max])),bar=row.querySelector('.'+key);
   bar.firstChild.style.width=100*value/Math.max(1,v[max])+'%';
   bar.title=key.toUpperCase()+' '+value+'/'+v[max];
   bar.setAttribute('aria-label',bar.title);
  }
 }
 function roster(members,self,routes){
  for(const [code,row] of rows)if(!members.some(m=>m.code===code)){row.remove();rows.delete(code)}
  for(const m of members){
   if(m.code===self)continue;
   let row=rows.get(m.code);
   if(!row){
    row=$('member').content.firstElementChild.cloneNode(true);
    rows.set(m.code,row);$('members').append(row);
    row.querySelector('img').src=face(m);
    row.querySelector('b').textContent=m.name;
   }
   row.querySelector('small').textContent='Lv '+(m.level??m.lv??'–');
   const peer=routes[m.code];
   if(peer?.vitals)receiveVitals(m.code,peer.vitals);
  }
 }
 function open(screen){
  if(!panels.has(screen)||!available())return;
  pause();frame?.remove();frame=document.createElement('iframe');
  const city=(read()?.country||'blue')+'-capital';
  frame.src=screen==='coupon'?'coupon.html':'menu.html?'+new URLSearchParams({screen,city,walkScene:'dungeon',partyAux:'1'});
  frame.title=screen;panel.append(frame);if(!panel.open)panel.showModal();
 }
 for(const btn of document.querySelectorAll('[data-menu]'))btn.onclick=()=>open(btn.dataset.menu);
 panel.onclose=()=>{frame?.remove();frame=null;refresh();resume()};
 window.addEventListener('message',e=>{
  if(e.origin!==location.origin||!frame||e.source!==frame.contentWindow)return;
  if(e.data?.type==='town-return')panel.close();
  else if(e.data?.type==='party-menu-open')open(e.data.screen);
 });
 return {roster,refresh,readVitals:()=>vitals,receiveVitals,get open(){return panel.open}};
}
