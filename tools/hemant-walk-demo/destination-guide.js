(function(scope){
 'use strict';
 const types=['dungeon','colosseum','forest','islandPort','capital','city','village'];
 const labels=['ดันเจี้ยน','โคลอสเซียม','ป่า','ท่าเรือ','เมืองหลวง','เมือง','หมู่บ้าน'];
 const headings=['สถานที่ในภาคปัจจุบัน','สถานที่ในอาณาจักร','สถานที่ในต่างอาณาจักร'];
 const collator=new Intl.Collator('th',{numeric:true});
 const titleOf=p=>p.type==='village'?'หมู่บ้าน'+p.name:p.name;
 const locationOf=d=>d.map.country+' · '+d.map.regionName;

 function create(countries){
  const destinations=new Map();
  for(const [country,entry] of Object.entries(countries)){
   for(const [region,map] of Object.entries(entry.regions)){
    for(const place of [...map.regionPlaces,...map.forests,...map.cities,...map.villages]){
     if(!types.includes(place.type))continue;
     const key=[country,region,place.id].join('/');
     destinations.set(key,{key,country,region,map,place});
    }
   }
  }
  function groups(data){
   const result=[[],[],[]];
   const sorted=[...destinations.values()].sort((a,b)=>
    types.indexOf(a.place.type)-types.indexOf(b.place.type)||
    (a.place.type==='forest'?(a.place.chapter??0)-(b.place.chapter??0):0)||
    collator.compare(titleOf(a.place),titleOf(b.place))||collator.compare(locationOf(a),locationOf(b)));
   for(const d of sorted)result[d.country!==data.countryId?2:d.region!==data.regionId?1:0].push(d);
   return result;
  }
  function *routes(data,player,domestic=false){
   const start=data.countryId+'/'+data.regionId;
   const queue=[{map:data,path:[]}],seen=new Set([start]);
   // Use the closest first gate when several routes take the same number of crossings.
   const distance=g=>Math.hypot(g.x-player.x,(g.y-player.y)*data.flatten);
   for(let i=0;i<queue.length;i++){
    const {map,path}=queue[i];
    yield {map,path};
    const gates=player&&i===0?[...map.gates].sort((a,b)=>distance(a)-distance(b)):map.gates;
    for(const gate of gates){
     const key=gate.targetCountry+'/'+gate.targetRegion;
     if(seen.has(key)||(domestic&&gate.targetCountry!==data.countryId))continue;
     const next=countries[gate.targetCountry]?.regions[gate.targetRegion];
     if(!next?.gates.some(g=>g.id===gate.id&&g.targetCountry===map.countryId&&g.targetRegion===map.regionId))continue;
     seen.add(key);queue.push({map:next,path:[...path,gate]});
    }
   }
  }
  function gatesTo(data,target,player=null){
   for(const {map,path} of routes(data,player,target.country===data.countryId)){
    if(map.countryId===target.country&&(!target.region||map.regionId===target.region))return path;
   }
   return null;
  }
  function questRegion(country,id,zone){
   for(const region of Object.keys(countries[country]?.regions||{})){
    if(destinations.has([country,region,id||'forest-'+zone].join('/')))return region;
   }
  }
  return {groups,gatesTo,routes,questRegion,lookup:key=>destinations.get(key)};
 }

 function flexiblePoint(data,destination,player,scene){
  const {guide,nav,war,profile,unlocked}=scene;
  const {country,type}=destination;
  function eligible(place){
   if(type==='captureRare')return place.type==='forest'&&place.zoneId!==7&&
    place.levels[0]<=profile.lv&&unlocked(place.zoneId,profile);
   if(place.type!=='village'&&!(type==='defend'&&place.type==='city'))return false;
   const owner=war.owner(place.id)||place.id.split('-')[0];
   return type==='defend'?owner===country:owner!==country&&war.requirement(place.id).allowed;
  }
  const routes=guide?guide.routes(data,player):[{map:data,path:[]}];
  for(const {map,path} of routes){
   const places=type==='captureRare'?map.forests:[...map.villages,...map.cities];
   if(path.length){if(places.some(eligible))return path[0];}
   else{
    const local=[...places].sort((a,b)=>nav.distance(player,a)-nav.distance(player,b)).find(eligible);
    if(local)return local;
   }
  }
  return null;
 }

 // The destination is a place in the full world. Only points on the loaded
 // region have usable coordinates, so return the first crossing on the way.
 function questPoint(data,destination,player,scene){
  if(!destination)return null;
  const {guide,nav,npcs,cast,shadows,bandits,treasures,nearby}=scene;
  const {country,place,zone,type,kind}=destination;
  if(destination.flexible){
   const point=flexiblePoint(data,destination,player,scene);
   if(point)return point;
   // If no objective is available yet, guide back to the training entrance
   // or to the home capital's war menu instead of marking an invalid target.
   const fallback=type==='captureRare'?{country,zone:7}:{country,place:country+'-capital'};
   return questPoint(data,fallback,player,scene);
  }
  const anchor=cast.find(n=>n.road&&n.place===place)?.anchor;
  const id=anchor||place;
  const nearest=points=>points.reduce((best,a)=>!best||nav.distance(player,a)<nav.distance(player,best)?a:best,null);
  if(guide){
   const region=destination.region||guide.questRegion(country,id,zone);
   if(country!==data.countryId||region&&region!==data.regionId){
    return guide.gatesTo(data,{country,region},player)?.[0]||null;
   }
  }else if(country!==data.countryId){
   return nearest(data.gates.filter(g=>g.targetCountry===country));
  }
  if(anchor)return npcs.find(n=>n.place===place)||null;
  const point=nav.places.find(a=>id?a.id===id:zone!=null&&Number(a.zoneId)===Number(zone));
  if(type==='defeat'){
   const actors=kind==='shadow'?shadows:bandits;
   const matches=actors.filter(a=>!place||(a.questPlaces?.length?a.questPlaces.includes(place):nearby(a)===place));
   const actor=nearest(matches.filter(a=>!a.cooldown))||nearest(matches);
   if(actor)return actor;
  }
  if(type==='chest'){
   const matches=treasures.chests.filter(a=>treasures.state(a)!=='opened'&&
    (!place||(a.owner.questChestPlace||a.owner.questPlace||nearby(a))===place));
   if(matches.length)return nearest(matches);
  }
  if(!place&&(type==='chest'||type==='defeat'))return questPoint(data,{country,place:country+'-capital'},player,scene);
  return point||null;
 }

 function render(root,groups,select,extras){
  const make=(tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text)el.textContent=text;return el};
  const tabs=make('div','guide-tabs'),columns=make('div','guide-columns');
  const choose=i=>{
   root.dataset.column=String(i);
   Array.from(tabs.children).forEach((tab,j)=>tab.setAttribute('aria-pressed',String(i===j)));
  };
  groups.forEach((items,i)=>{
   const tab=make('button','guide-tab',headings[i]);tab.onclick=()=>choose(i);tabs.append(tab);
   const col=make('section','guide-column'),heading=make('h3','',headings[i]);
   const list=make('div','guide-list');col.append(heading,list);columns.append(col);
   for(const d of items){
    const p=d.place,row=make('button','guide-place'),sub=labels[types.indexOf(p.type)];
    row.append(make('span','',titleOf(p)),make('small','',sub+' · '+locationOf(d)));
    row.onclick=()=>select(d);list.append(row);
   }
   if(i===0)for(const extra of extras){
    const row=make('button','guide-place',extra.name);row.onclick=extra.open;list.append(row);
   }
  });
  root.replaceChildren(tabs,columns);choose(0);
 }
 const api={create,render,titleOf,locationOf,questPoint};
 scope.CountryDestinationGuide=api;
 if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
