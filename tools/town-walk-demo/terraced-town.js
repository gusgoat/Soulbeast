/* World coordinates stay unprojected. Terraces, routes and collision use the same profiles. */
window.TownTerraces=(()=>{
'use strict';
function create(profile,theme){
 const capital=!!profile.capital,village=!!profile.village,country=theme.id,F=.64;
 const width=capital?3850:village?1600:2450,height=capital?3000:village?1500:1900;
 const cx=capital?1925:village?800:970,cy=capital?1660:village?984:1030;
 const spawn={x:cx,y:capital?1830:village?1110:1215},south={x:cx,y:height-(village?65:80)};
 const base=village?window.villageLayout.geometry:window.townGeometry;
 const stream=capital?TownStream.create(country,width,F):null;
 const bath=capital?TownBath.create(country,F):null,spring=bath?.spring;
 const fountain=village?null:{x:cx,y:cy,drawType:'fountain'};
 const blocks=[],lamps=[],landmarks=[],trees=[],decor=[],roads=[],plazas=[];
 const tree=(x,y)=>trees.push({x,y,type:trees.length%4});
 const light=(x,y)=>lamps.push({x,y});
 const road=(x,y,X,Y,w)=>roads.push({a:{x,y},b:{x:X,y:Y},width:w});
 const route=(w,...points)=>{for(let i=1;i<points.length;i++)road(...points[i-1],...points[i],w)};
 const plaza=(x,y,r,ry=r*F)=>plazas.push({x,y,rx:r,ry});
 const landmark=(kind,x,y,w,mirror=false)=>{
  landmarks.push({drawType:'quarter',kind,x,y,w,mirror});
  blocks.push({x,y,rx:w*(kind==='palace'?.35:.375),back:w*(kind==='palace'?.40:.43),front:10});
 };
 const add=(id,x,y,w,r)=>decor.push({id,x,y,w,r});
 const positions=capital?{
   west:[130,cy],east:[width-130,cy],exit:[cx,south.y],
   guild:[470,685],hall:[1130,685],library:[2700,690],tower:[3330,655],
   camp:[415,1415],hospital:[3370,1400],questboard:[2235,1575],
   forge:[425,2500],shop:[1420,2520],gacha:[2315,2465],coupon:[2880,2500],
   personal:[1660,1740]
 }:village?{
   hall:[800,496],hospital:[1170,919],shop:[427,930],questboard:[569,1155],personal:[1012,1094]
 }:{
   hall:[970,515],hospital:[1580,540],library:[2060,516],
   shop:[410,823],forge:[490,1480],coupon:[1910,1480],gacha:[2140,895],
   questboard:[1280,1360],personal:[1460,1120]
 };
 // Each gap is a walkable stair flight. The upper crest and foot are sampled
 // from the same curve for the masonry, the stair treads and the walk mask.
 const tier=capital?{y:1055,h:164,paths:[[700,192],[1925,336],[3150,192]]}:
   village?{y:723,h:82,paths:[[260,112],[800,186],[1340,112]]}:
   {y:764,h:104,paths:[[635,134],[970,226],[1730,168],[1930,110]]};
 const wave=x=>capital?-44*Math.cos((x-cx)/310)+18*Math.cos((x-cx)/119):
   village?18*Math.cos((x-cx)/147):22*Math.sin((x-cx)/176);
 const middle=x=>tier.y+wave(x);
 function edge(x,y,buffer=0){
  if(Math.abs(y-middle(x))>=tier.h/2+buffer)return false;
  return !tier.paths.some(([mid,w])=>Math.abs(mid-x)<w/2-9-buffer*.35);
 }
 const geometry={...base,depth:o=>o.depth??base.depth(o),
   npcPoint(s){
    if(s.kind==='elder')return {x:s.x,y:s.y};
    if(!capital)return base.npcPoint(s);
    return s.id==='west'?{x:245,y:1780}:s.id==='east'?{x:3605,y:1780}:
     s.id==='exit'?{x:2175,y:2860}:{x:s.x,y:s.y+65};
   },
   exitGate(x,y){
    if(!capital)return base.exitGate(x,y);
    if(y>=1625&&y<=1710)return x<=62?'west':x>=width-62?'east':null;
    return y>=height-45&&Math.abs(x-cx)<=70?'south':null;
   },
   boundaryBlocked(x,y){
    if(!capital)return base.boundaryBlocked(x,y);
    if(x<40||x>width-40||y<230||y>height-30)return true;
    const side=Math.min(x,width-x);
    if(side<150&&(y<1625||y>1710))return true;
    if(side<195&&(y>1530&&y<1625||y>1710&&y<1790))return true;
    const dx=Math.abs(x-cx);
    return dx>70&&(y>height-100||y>height-130&&dx<200);
   },
   treeOnLawn(x,y){return x>170&&x<width-170&&y>396&&y<height-170&&
      !edge(x,y,21)&&!spring?.contains(x,y)&&(!stream||Math.abs(y-stream.yAt(x))>180);}
 };
 function blocked(x,y){
  return spring?.blocked(x,y)||(spring&&Math.hypot((x-spring.x)/50,((y-spring.y)-6)/41)<1)||(!village&&y>height-270&&Math.abs(x-cx)>70&&Math.abs(x-cx)<220)||geometry.boundaryBlocked(x,y)||edge(x,y)||stream?.blocked(x,y)||
   !!(fountain&&((x-cx)/130)**2+((y-cy)*F/70)**2<1)||
   blocks.some(b=>Math.abs(x-b.x)<b.rx&&y>b.y-b.back&&y<b.y+b.front)||
   decor.some(o=>Math.hypot(x-o.x,(y-o.y)*F)<o.r);
 }
 function place(sites){
  for(const s of sites){
   const a=positions[s.kind==='personal'?'personal':s.id];if(a)[s.x,s.y]=a;
   if(s.kind!=='gate'&&s.kind!=='personal')plaza(s.x,s.y+40,Math.max(70,s.w*.71));
  }
  if(bath)sites.push(bath.stop);
 }
 if(capital){
  landmark('palace',cx,721,country==='blue'?390:645);
  route(190,[cx,660],[cx,1380],[cx,cy],[cx,2290],[cx,2630]);
  route(134,[cx,2630],[cx,height]);
  route(113,[0,cy],[width,cy]);
  route(93,[395,814],[700,814],[1125,836],[cx,825],[2710,835],[3150,810],[3440,810]);
  for(const x of [700,3150]){
   route(110,[x,790],[x,cy],[x,2620]);
   for(const y of [874,1190,1840,2295])for(const side of [-1,1])light(x+side*106,y);
  }
  route(81,[414,1470],[700,1510],[758,cy]);
  road(spring.x,1585,spring.x,cy,98);
  route(81,[2240,cy],[2600,1490],[3000,1510],[3150,1490],[3400,1470]);
  route(75,[700,1820],[1220,1840],[1520,1820],[cx,cy+75],[2400,1840],[2880,1850],[3150,1830]);
  route(132,[368,2620],[960,2660],[1420,2620],[cx,2630],[2370,2580],[2880,2620],[3380,2600]);
  for(const x of [470,1130,2700,3330])road(x,685,x,822,80);
  for(const x of [425,1420,2315,2880])road(x,2490,x,2610,76);
  plaza(cx,cy,249,161);plaza(cx,820,283,101);plaza(cx,2615,213,108);
  for(const side of [-1,1]){
   for(const y of [860,1165,1385,1820,2290])light(cx+side*(y===1820?221:171),y);
   for(const [dx,y] of [[358,790],[441,758],[573,690],[959,675],[1120,635],[1470,905],
     [434,1220],[592,1405],[935,1290],[1570,1810],[698,1886],[259,2370],[741,2335],[1563,2310]])
      tree(cx+side*dx,y);
   for(const dx of [284,369,455,532])add('bush',cx+side*dx,860,99,24);
  }
  for(let i=trees.length-1;i>=0;i--)if(spring.contains(trees[i].x,trees[i].y))trees.splice(i,1);
  for(const [x,y,w,m] of [[2640,1375,184],[2915,1412,229,1],
    [405,1875,164],[3450,1880,186,1],[3550,830,189,1],[268,710,161]])landmark('home',x,y,w,m);
  landmark('pavilion',2450,1920,204);landmark('pavilion',1430,1906,170,true);
  for(const [x,y,w] of [[980,2498,170],[1170,2475,144],[1668,2514,144],[2590,2488,167],[3320,2490,146],[3480,2460,128]])
    landmark('stall',x,y,w,x>cx);
  add('cart',1185,2255,132,32);add('cart',2690,2275,143,34);
  add('well',1000,1810,109,28);add('well',2830,1795,102,27);
  for(const x of [350,1480,2360,3490]){light(x,1636);light(x,2430)}
 } else if(village){
  route(91,[800,507],[800,920],[800,1498]);route(82,[350,1040],[800,1045],[1230,1020]);
  route(56,[260,1020],[260,630],[800,610],[1340,620],[1340,1020]);
  route(56,[575,1220],[800,1200],[1130,1240]);
  plaza(800,1045,123);plaza(800,590,143,64);
  for(const [x,y] of [[672,622],[925,622],[501,1033],[1090,1040],[556,1235],[1025,1235]])light(x,y);
  for(const [x,y] of [[174,544],[607,510],[1255,493],[1415,837],[177,1082],[425,1280],[1270,1280]])tree(x,y);
  landmark('home',442,563,151);landmark('home',1105,564,160,true);
  landmark('stall',296,958,108);add('well',1140,1230,93,26);
  for(const [x,y] of [[564,716],[1060,736],[337,1225],[1300,1155]])add('bush',x,y,84,21);
 }else{
  route(126,[cx,501],[cx,1900]);route(100,[0,cy],[width,cy]);
  route(72,[350,626],[970,630],[1530,659],[2050,630]);
  route(72,[635,633],[635,cy],[692,1510]);route(84,[1730,642],[1730,cy],[1680,1560]);
  route(77,[416,1587],[970,1540],[1400,1510],[1950,1550]);
  road(1925,635,1930,cy,67);road(2145,924,2145,cy,64);
  plaza(cx,cy,206,124);plaza(cx,610,160,73);
  for(const [x,y] of [[815,646],[1120,646],[771,938],[1170,950],[780,1205],[1130,1210],[330,927],[2070,1115],[678,1490],[1530,1490],[2100,1490]])light(x,y);
  for(const [x,y] of [[256,590],[1270,536],[1785,520],[312,1530],[2160,1515],[1570,1430],[780,1520],[1304,911],[1810,1240]])tree(x,y);
  landmark('home',1380,930,145);landmark('home',2030,1280,165,true);
  landmark('stall',453,934,123);landmark('pavilion',1450,1455,142,true);
  add('cart',365,1260,125,27);add('well',1620,1240,106,28);
  for(const [x,y] of [[764,661],[1160,594],[620,1555],[1270,1540]])add('bush',x,y,90,24);
 }
 // Keep regional living props, without placing a track across a flight or the canal.
 const sources=(!village?[{x:cx,y:cy,radius:120}]:[]);
 if(spring)sources.push({x:spring.x,y:spring.y,radius:235});
 if(stream)for(let x=200;x<width;x+=310)sources.push({x,y:stream.yAt(x),radius:122});
 const names=[['เขตพระราชวัง','Royal Heights','王宫高地'],['ย่านชุมชน','Residential Quarter','居民区'],
  ['ลานน้ำพุ','Fountain Square','喷泉广场'],['ริมน้ำ','Riverside','河畔'],['ตลาดล่าง','Lower Market','下城区集市']];
 function district(x,y){
  if(!capital)return '';
  if(spring.contains(x,y))return bath.place();
  const lang=document.documentElement.lang||'th';
  const i=y<middle(x)+tier.h*.5?0:y>2260?4:y>=1880?3:Math.abs(x-cx)>486?1:2;
  return names[i][lang.startsWith('en')?1:lang.startsWith('zh')?2:0];
 }
 return {capital,village,country,cx,cy,width,height,F,geometry,spawn,south,stream,fountain,sources,spring,bath,
   tier,middle,blocked,place,lamps,landmarks,trees,decor,layout:{roads,plazas},district};
}
return {create};
})();
