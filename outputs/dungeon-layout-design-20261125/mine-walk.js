'use strict';
const world=document.querySelector('#world'), ctx=world.getContext('2d');
const panel=document.querySelector('#panel'), questJournal=document.querySelector('#questJournal');
const pad=document.querySelector('#pad'), action=document.querySelector('#action');
const mapWidth=1672, mapHeight=941;
const floorAreaInRegions=8;
const unitsPerPixel=Math.sqrt(floorAreaInRegions*10184279.947916664*.64/(mapWidth*mapHeight));
const zoom=unitsPerPixel*.9;
const sources={map:'floor-1-mine-camps-water-v4.png',idle:'player/idle',walk:'player/walk',run:'player/run'};
const previewOptions=new URLSearchParams(location.search);
const regionalPlan=Object.hasOwn(regionalDungeonPlans,previewOptions.get('dungeon'))?regionalDungeonPlans[previewOptions.get('dungeon')]:null;
const regionalQuestRun=regionalPlan?createRegionalQuestRun(previewOptions.get('dungeon'),previewOptions.get('quests')==='1',previewOptions.get('room')):null;
const dressedPreview=location.hash==='#desert-terrain'&&previewOptions.get('decor')==='1';
const junglePreview=location.hash==='#jungle';
const jungleSample=location.hash==='#jungle-four';
const snowFull=location.hash==='#snow-full';
const snowSample=snowFull||location.hash==='#snow-four';
const castleFull=location.hash==='#castle-full';
const castleSample=castleFull||location.hash==='#castle-four';
const deepMineFull=location.hash==='#deep-mine-full';
const deepMineSample=deepMineFull||location.hash==='#deep-mine-four';
const volcanoFull=location.hash==='#volcano-full';
const volcanoSample=volcanoFull||location.hash==='#volcano-four';
const jungleTerrain=location.hash==='#jungle-full';
const art={};
const hero={x:119,y:752,dir:6,heading:6,phase:0,moving:false,running:false,hp:regionalQuestRun?.health()??65};
const camps=new Set(),keys=new Set();
let target=null,stick=null,dx=0,dy=0,viewW=1,viewH=1,originX=0,originY=0,last=0,hintUntil=0;
const routes=[
 // Entrance and haul road. Coordinates are feet on the illustrated ground.
 [15,[[119,752],[159,737],[186,709],[201,671],[222,627],[253,593],[298,571],[356,561],[381,547],[385,505],[389,472],[416,451],[466,433],[513,407]]],
 [14,[[298,571],[289,550],[266,535],[225,532],[184,545]]],
 [16,[[356,561],[410,568],[467,564],[512,549],[545,526],[579,505],[584,477],[605,454],[643,426],[658,404],[666,365],[658,345]]],
 [15,[[298,571],[294,542],[271,507],[224,480],[188,460],[154,439],[139,410],[137,379],[156,350],[190,325],[218,311],[224,278],[250,250],[297,235],[341,243],[366,247],[404,238],[449,218],[493,208],[535,210],[574,223],[602,250],[617,285],[638,323],[658,345]]],
 [12,[[297,235],[277,218],[238,209],[205,194],[208,172],[228,160],[224,144],[192,140]]],
 [12,[[366,247],[389,221],[392,205],[377,189],[358,175]]],
 [10,[[218,311],[252,321],[290,324],[316,319]]],
 [12,[[467,564],[505,575],[538,595],[555,620],[547,640],[505,650],[466,671],[433,706],[393,737],[362,719],[332,710],[305,711],[259,714],[205,729],[159,737]]],
 [13,[[433,706],[411,690],[383,685],[350,691]]],
 [16,[[555,620],[601,632],[644,637],[687,652],[716,665],[762,647],[808,651],[860,645],[910,637],[948,628],[984,626],[1021,632],[1061,637],[1102,638],[1144,637],[1194,650],[1246,673],[1280,683],[1322,696],[1362,701],[1405,698],[1459,685],[1492,665],[1510,639],[1506,611],[1475,593],[1425,577],[1380,587],[1339,609],[1314,630],[1270,650],[1246,673]]],
 [12,[[1380,587],[1402,566],[1434,552],[1466,552]]],
 [13,[[1510,639],[1477,647],[1440,653],[1410,651]]],
 [14,[[716,665],[685,686],[656,708],[625,731],[586,752],[551,769],[512,788],[476,803],[441,804],[411,784],[393,758],[393,737]]],
 [15,[[658,345],[684,322],[712,301],[747,281],[778,267],[800,250],[834,231],[867,233],[895,240],[940,251],[984,254],[1024,247],[1065,235],[1103,230],[1145,235],[1184,245],[1226,260],[1269,276],[1308,285],[1350,275],[1400,259],[1450,242],[1482,221],[1529,217]]],
 [12,[[834,231],[817,204],[787,183],[757,157],[741,131],[759,119],[792,122]]],
 [12,[[1145,235],[1178,218],[1197,195],[1194,176],[1161,165],[1139,150],[1157,140],[1194,145],[1221,152]]],
 [16,[[1308,285],[1273,310],[1253,341],[1264,370],[1293,395],[1306,415],[1289,442],[1265,468],[1252,494],[1262,520],[1268,539],[1252,562],[1225,588],[1191,618],[1144,637]]],
 [11,[[1306,415],[1340,422],[1388,417],[1438,395],[1486,374],[1540,351],[1581,352]]],
 // Sloping entries to the two natural waters. Keep the bridge decks on land.
 [13,[[579,505],[598,520],[626,521],[662,526],[694,536],[722,538]]],
 [13,[[1268,539],[1235,536],[1211,529],[1183,527]]],
 [13,[[586,752],[611,763],[647,776],[672,784]]],
 [13,[[1459,685],[1495,709],[1512,738],[1509,764],[1492,788],[1455,803],[1408,805],[1366,798],[1330,794]]]
];
const waters=[
 [[685,517],[729,483],[800,461],[870,458],[961,471],[1040,458],[1132,464],[1191,487],[1223,517],[1207,543],[1150,559],[1118,580],[1050,602],[986,609],[918,608],[838,591],[758,571],[704,552]],
 [[470,818],[568,788],[638,767],[717,755],[815,756],[887,733],[965,704],[1040,725],[1126,738],[1202,765],[1283,784],[1354,809],[1464,846],[1530,895],[1467,924],[1250,920],[1135,899],[1068,862],[984,851],[886,843],[806,824],[728,825],[641,840],[539,850]]
];
const stream=[[980,144],[964,193],[972,248],[970,323],[944,388],[927,472],[958,535],[972,598],[979,626],[976,676],[963,733]];
// Gentle shelves at the western waterfall and the lower river inlet.
routes.push([10,[[694,536],[699,517],[710,503],[720,491]]]);
const sites=[
 {x:119,y:752,name:'ปากเหมือง'},
 {x:192,y:140,name:'ค่ายสันหิน',camp:1},{x:350,y:691,name:'ค่ายรางแร่เก่า',camp:2},
 {x:1221,y:152,name:'ค่ายผาน้ำตก',camp:3},{x:1410,y:651,name:'ค่ายโพรงผลึก',camp:4},
 {x:358,y:175,name:'บ่อน้ำศักดิ์สิทธิ์',kind:'well'},
 {x:184,y:545,name:'หีบในโพรงหิน',kind:'chest'},
 {x:1529,y:217,name:'ประตูเวนดิโกหิวโหย',kind:'gate'},
 {x:979,y:626,name:'สะพานหิน'},{x:976,y:253,name:'สะพานแขวน'},{x:513,y:407,name:'ลานขนแร่'}
];
if(regionalPlan===regionalDungeonPlans.pana){
 for(const site of sites){
  if(site.camp)routes.push([6,[[site.x,site.y],[site.x+1,site.y-16]]]);
  if(site.kind==='gate')routes.push([12,[[site.x,site.y],[site.x,site.y-20]]]);
 }
}
let chestOpened=false,room=null,returnPoint=null,healTimer=0,healPulse=0;
const well=sites.find(s=>s.kind==='well');
const wellRadius=(x,y)=>Math.hypot((x-well.x)/17,(y-well.y)/10);
// The mine road approaches the spring from the southeast. Follow its full frontage,
 // from the right rim round to the low stones on the southwest side.
const springFront={start:-Math.PI*.17,end:Math.PI*.67};
function springRimBlocks(x,y){
 const r=wellRadius(x,y);
 if(r<.99||r>1.25)return false;
 const angle=Math.atan2((y-well.y)/10,(x-well.x)/17);
 return angle<springFront.start||angle>springFront.end;
}
const stoneBridge={x:979,y:629,w:92,wood:false};
const bridges=[{x:976,y:252,w:84,wood:true},stoneBridge];
function deckLimits(b,offset){
 const u=Math.min(.48,Math.abs(offset)/b.w);
 if(b.wood){
  const rise=4.9*(u/.48)**2;
  return [b.y-12+rise,b.y+1.4+rise];
 }
 // Project the near lip of the stone arch into walking coordinates. Leave
 // space for both feet, including beside the projecting caps of the end posts.
 const edge=4+3.6*Math.min(1,u/.30);
 const post=Math.min(1,Math.max(0,(u-.40)/.04));
 return [b.y-5.5,b.y+edge-2.5*post];
}
function insideDeck(b,offset,y){
 if(Math.abs(offset)>b.w*(.48+1e-9))return false;
 const [rear,front]=deckLimits(b,offset);
 return y>=rear&&y<=front;
}
function deckAt(x,y){
 return bridges.find(b=>insideDeck(b,x-b.x,y));
}
function crossesBridgeEnd(b,px,py,x,y){
 if(x===px)return false;
 const side=(Math.abs(px-b.x)>Math.abs(x-b.x)?px:x)<b.x?-1:1;
 const offset=side*b.w*.48,t=(b.x+offset-px)/(x-px);
 return t>=-1e-9&&t<=1+1e-9&&insideDeck(b,offset,py+(y-py)*t);
}
function stonePierBlocks(x,y){
 const b=stoneBridge,u=Math.abs(x-b.x)/b.w;
 if(u<.25||u>.50)return false;
 const [rear,front]=deckLimits(b,x-b.x);
 if(y>=rear&&y<=front)return false;
 // The masonry below each approach reaches the bank. The central arch
 // remains open to swimmers on the riverbed.
 return y>b.y&&y<b.y+14+13*Math.min(1,(u-.25)/.065);
}
const falls=[{x:747,y:499,w:66,key:'cascade'},{x:921,y:476,w:96,key:'cascade'},{x:986,y:468,w:57,key:'fall'},{x:965,y:201,w:48,key:'fall'}];
for(const f of falls)f.h=f.w*(f.key==='cascade'?.62:.96);
function foamAt(x,y){return (room&&!room.mineField?room.falls:falls).find(f=>mineFallSurface(f,x,y)===1)}
const wetFields=[];
const collision=document.createElement('canvas');
collision.width=mapWidth;collision.height=mapHeight;
const mask=collision.getContext('2d',{willReadFrequently:true});
function trace(points){mask.beginPath();mask.moveTo(...points[0]);for(const point of points.slice(1))mask.lineTo(...point)}
function captureDepth(){
 wetFields.push(mineDepthField(mask.getImageData(0,0,mapWidth,mapHeight).data,mapWidth,mapHeight));
 mask.clearRect(0,0,mapWidth,mapHeight);
}
mask.fillStyle='#00f';
for(const polygon of waters){mask.fill(mineShoreline(polygon));captureDepth()}
trace(stream);mask.strokeStyle='#00f';mask.lineWidth=44;mask.lineJoin=mask.lineCap='round';mask.stroke();captureDepth();
const trailFloor=mineFloorField(mapWidth,mapHeight,c=>{
 c.lineCap=c.lineJoin='round';
 for(const [radius,points] of routes){c.lineWidth=radius*2;c.stroke(mineTrailCurve(points))}
},5);
mask.drawImage(trailFloor.solid,0,0);
// The sloping apron meets the dry trail across the entire open edge.
mask.beginPath();mask.moveTo(well.x,well.y);
mask.ellipse(well.x,well.y,25.5,15,0,springFront.start-.12,springFront.end+.12);
mask.closePath();mask.fillStyle='#f00';mask.fill();
mask.fillStyle='#00f';
for(const polygon of waters)mask.fill(mineShoreline(polygon));
trace(stream);mask.strokeStyle='#00f';mask.lineWidth=44;mask.stroke();
for(const f of falls){
 for(let y=Math.floor(f.y-f.h*.33);y<=f.y;y++)
  for(let x=Math.floor(f.x-f.w/2);x<=f.x+f.w/2;x++)
   if(mineFallSurface(f,x+.5,y+.5)===1)mask.fillRect(x,y,1,1);
}
mask.beginPath();mask.ellipse(well.x,well.y,17,10,0,0,2*Math.PI);mask.fill();
// Save the actual water bed before adding the upper, dry bridge layer.
const bankMask=document.createElement('canvas');bankMask.width=mapWidth;bankMask.height=mapHeight;
const bankCtx=bankMask.getContext('2d');bankCtx.fillStyle='white';bankCtx.strokeStyle='white';bankCtx.lineWidth=44;bankCtx.lineCap=bankCtx.lineJoin='round';
for(const polygon of waters)bankCtx.fill(mineShoreline(polygon));
const channelPath=new Path2D();channelPath.moveTo(...stream[0]);for(const p of stream.slice(1))channelPath.lineTo(...p);bankCtx.stroke(channelPath);
bankCtx.beginPath();bankCtx.ellipse(well.x,well.y,17,10,0,0,2*Math.PI);bankCtx.fill();
const waterPixels=mask.getImageData(0,0,mapWidth,mapHeight).data;
function riverbed(x,y){const i=4*(Math.floor(y)*mapWidth+Math.floor(x));return waterPixels[i+2]>120&&waterPixels[i+3]>=160}
function terrain(x,y){
 if(x<0||y<0||x>=mapWidth||y>=mapHeight)return 0;
 if(deckAt(x,y))return 1;
 const i=(Math.floor(y)*mapWidth+Math.floor(x))*4;
 return waterPixels[i+3]<160?0:waterPixels[i]>120?1:2;
}
function depthAt(x,y,under=false){
 if(room?.mineField)return mineFieldDepth(x,y,hero.under);
 if(room?.atlas||room?.desertMap)return room.depth(x,y,hero.atlasLevel);
 if(!room)return mineFieldDepth(x,y,under);
 const foam=foamAt(x,y);
 return foam?Math.min(.56,.25+(foam.y-y)/foam.h):0;
}
function mineFieldDepth(x,y,under=false){
 const foam=falls.find(f=>mineFallSurface(f,x,y)===1);
 if(foam)return Math.min(.56,.25+(foam.y-y)/foam.h);
 if(!under&&terrain(x,y)!==2)return 0;
 const w=wellRadius(x,y);
 if(w<1)return 1-w*w;
 const depth=Math.min(1,Math.max(...wetFields.map(field=>field(x,y))));
 return Math.sin(depth*Math.PI/2);
}
// Bake depth colour once. Moving ripples remain on the existing water texture.
const depthTint=document.createElement('canvas');
depthTint.width=Math.ceil(mapWidth/3);depthTint.height=Math.ceil(mapHeight/3);
const tintContext=depthTint.getContext('2d'),tint=tintContext.createImageData(depthTint.width,depthTint.height);
for(let y=0;y<depthTint.height;y++)for(let x=0;x<depthTint.width;x++){
 if(terrain(x*3,y*3)!==2||wellRadius(x*3,y*3)<1)continue;
 const i=(y*depthTint.width+x)*4;
 tint.data[i]=7;tint.data[i+1]=38;tint.data[i+2]=62;tint.data[i+3]=Math.round(depthAt(x*3,y*3)*103);
}
tintContext.putImageData(tint,0,0);
const regionalActors=regionalPlan?createRegionalBeastActors():null;
const scene=createMineScene({art,depthTint,well,trailFloor,bankMask,bridges,falls,routes,waters,stream,terrain,sites,hero,zoom,mapWidth,mapHeight,regionalActors,regionalQuestRun});
const stops={entry:[119,752],falls:[715,502],bank:[698,529],stone:[924,633],wood:[976,253],well:[352,188],camp:[192,140],boss:[1529,217],fork:[1381,588]};
let desertWorld=null,jungleWorld=null,atlasDoor=null;
const regionalFloors=[];
const trapSeed=previewOptions.get('room')||String(Math.random());
let regionalParty=null;
function regionalDoor(map){
 if(!regionalParty)return regionalCampGate(map,1);
 const state=regionalParty.state,wins=state.cleared[map.index+1]||{};
 const defeated=map.camps.filter(site=>wins[site.camp]).length,required=state.members.length;
 return {defeated,required,open:required>0&&defeated>=required};
}
function regionalBeastsLeft(map){
 return regionalParty?(regionalParty.state.beastsLeft?.[map.index+1]??40):map.patrols.length;
}
function trimRegionalPatrols(map){
 const floor=map.index+1,state=regionalParty.state;
 const defeated=new Set(state.cleared[floor]?.patrols||[]);
 // Kills recorded by older clients have no slot. Resolve them identically on every device.
 let older=Math.max(0,40-regionalBeastsLeft(map)-defeated.size);
 for(let slot=39;slot>=0&&older;slot--)if(!defeated.has(slot)){defeated.add(slot);older--;}
 if(map.patrols.some(p=>defeated.has(p.slot)))map.patrols=map.patrols.filter(p=>!defeated.has(p.slot));
}
function applyPartyWins(map,state){
 const wins=state.cleared[map.index+1];
 if(!wins)return;
 for(const [id,at] of Object.entries(wins.blasts||{}))map.blasts.schedule(Number(id),at-(regionalParty?.serverNow()??Date.now()));
 for(const site of [...map.camps,map.bossSite,map.secretSite]){
  if(!site||!wins[site.camp||site.group])continue;
  const progress=mineGuardProgress.get(site)||{opened:false};
  progress.hp=0;mineGuardProgress.set(site,progress);
  if(room?.regionalInterior&&room.site===site&&room.guard&&!activeFight){
   regionalActors.clear();room=makeMineRoom(site,art);target=null;
  }
 }
}
// Six ordinary stretches of walkable ground per authored floor, ordered west
// to east across the northern and southern halves of the map.
const regionalPadPositions={
 1:[[308,248],[816,252],[1336,268],[272,720],[820,660],[1336,684]],
 2:[[264,184],[568,164],[992,188],[248,584],[612,516],[972,480]],
 3:[[344,244],[800,348],[1336,264],[372,724],[780,828],[1320,764]],
 4:[[316,244],[740,184],[1324,288],[336,688],[940,608],[1304,652]],
 5:[[332,268],[820,264],[1344,192],[336,672],[820,728],[1340,656]],
 6:[[320,260],[884,200],[1336,276],[304,712],[820,700],[1336,656]],
 7:[[348,252],[820,300],[1356,212],[336,692],[796,612],[1308,672]]
};
const padNames=['ทางฝั่งตะวันตกเฉียงเหนือ','ทางฝั่งเหนือ','ทางฝั่งตะวันออกเฉียงเหนือ',
 'ทางฝั่งตะวันตกเฉียงใต้','ทางฝั่งใต้','ทางฝั่งตะวันออกเฉียงใต้'];
function makeRegionalTravel(map){
 const pads=regionalPadPositions[map.plan.source].map(([x,y],i)=>({x,y,name:padNames[i],active:false}));
 const radius=9/(map.scale||1),depth=radius*.54;
 function discover(actor){
  if(actor.under||(actor.atlasLevel||'road')!=='road')return;
  for(const pad of pads){
   if(pad.active||((actor.x-pad.x)/radius)**2+((actor.y-pad.y)/depth)**2>1)continue;
   pad.active=true;
   hint('เปิดแท่นวาร์ปแล้ว · '+pad.name);
  }
 }
 function drawPads(c,v,deck){
  for(const {x,y,active} of pads){
   if(x+radius<v.x||x-radius>v.x+v.w||y+depth<v.y||y-depth>v.y+v.h)continue;
   if(deck&&!deck(x,y))continue;
   c.drawImage(active?art.warpActive:art.warpDormant,x-radius,y-depth,radius*2,depth*2);
  }
 }
 return {pads,discover,available:()=>pads.filter(p=>p.active),drawPads};
}
function enterRegionalFloor(index,atBoss=false){
 regionalActors.clear();
 if(regionalParty&&index+1>regionalParty.state.unlocked){hint('รอยืนยันผลต่อสู้ของทีม');return}
 const floorPlan=regionalPlan.floors[index];
 if(!regionalFloors[index]){
  if(floorPlan.source===1)scene.prepare();
  const make={1:()=>({mineField:true,atlas:true,width:mapWidth,height:mapHeight,preview:art.map,
   spawn:sites[0],stops:[{x:924,y:633,name:'สะพานหิน'},{x:698,y:529,name:'ทางลงน้ำตก'}],
   camps:sites.filter(p=>p.camp),chests:sites.filter(p=>p.kind==='chest'),interactions:sites,well,props:scene.props,
   step:(_,x,y)=>scene.move(x,y),walkable:(x,y)=>scene.stepLayer(x,y,false,x,y)!==null,
   depth:(x,y)=>mineFieldDepth(x,y,false),healing:(x,y)=>wellRadius(x,y)<1}),
   2:()=>{
    const map=makeDesertAtlas(sites.find(p=>p.kind==='gate'),art,true,true,true,true);
    map.spawn={x:map.exit.x,y:map.exit.y+3};map.preview=art.regionalDesertMap;return map;
   },3:()=>makeJungleTerrainWalk(art,true),4:()=>makeSnowDetailWalk(art,true),5:()=>makeCastleDetailWalk(art,true),
   6:()=>makeDeepMinePreview(art,true),7:()=>makeVolcanoPreview(art,true)}[floorPlan.source];
  regionalFloors[index]=makeRegionalFloor(make(),floorPlan,index,regionalPlan.floors.length,regionalQuestRun);
  const field=regionalFloors[index];
  field.travel=makeRegionalTravel(field);
  field.blasts=makeRegionalTraps(field,trapSeed,field.travel.pads,unitsPerPixel*(field.scale||1));
  if(index===0&&previewOptions.get('entry')==='country'){
   const map=regionalFloors[index];
   map.interactions.unshift({...map.spawn,level:map.spawn.atlasLevel,kind:'countryExit',name:'ออกไปแผนที่ประเทศ'});
  }
 }
 room=regionalFloors[index];atlasDoor=null;
 if(regionalParty)applyPartyWins(room,regionalParty.state);
 const p=atBoss?room.bossSite:room.spawn;
 Object.assign(hero,{x:p.x,y:p.y,atlasLevel:p.atlasLevel||p.level||'road',under:false});
 resetInput();target=null;update(0);hint(room.name);
}
const desertCamps=new Set(),jungleCamps=new Set(),snowCamps=new Set(),castleCamps=new Set(),deepMineCamps=new Set(),volcanoCamps=new Set();
const campVisitsByFloor=[,camps,desertCamps,jungleCamps,snowCamps,castleCamps,deepMineCamps,volcanoCamps];
function desertWorldFor(site){
 if(junglePreview||jungleTerrain)return desertWorld||(desertWorld=makeDesertAtlas(site,art,true,true,true));
 if(location.hash==='#desert-terrain')return desertWorld||(desertWorld=makeDesertAtlas(site,art,true,true,dressedPreview));
 if(location.hash==='#desert-healing-oasis')return desertWorld||(desertWorld=makeDesertAtlas(site,art,true));
 return desertWorld||(desertWorld=location.hash==='#desert-atlas'?makeDesertAtlas(site,art):makeDesertFloor(site,art));
}
function startDesertPreview(){
 const site=sites.find(s=>s.kind==='gate');
 mineGuardProgress.set(site,{hp:0,opened:false});
 returnPoint={x:site.x,y:site.y,under:false};
 room=desertWorldFor(site);Object.assign(hero,{x:room.exit.x,y:room.exit.y+3,under:false,atlasLevel:'road'});update(0);
}
function enterJungle(){
 room=jungleWorld||(jungleWorld=makeJungleTerrainWalk(art));atlasDoor=null;
 Object.assign(hero,room.spawn);resetInput();update(0);
}
function recoverFromDungeonDefeat(floor){
 const staysAtDoor=atlasDoor&&(atlasDoor.room.regional||floor>=4);
 if(staysAtDoor){
  regionalActors?.clear();
  room=atlasDoor.room;Object.assign(hero,atlasDoor.hero);atlasDoor=null;resetInput();
 }
 else if(floor===3)enterJungle();
 else if(floor===2){
  room=desertWorld;atlasDoor=null;Object.assign(hero,{x:room.exit.x,y:room.exit.y+3,under:false,atlasLevel:'road'});resetInput();
 }else visit('entry');
 hero.hp=Math.max(1,Math.round(heroMaxHp()*.65));hint(staysAtDoor?'พ่ายแพ้ · กลับมาที่ทางเข้าห้อง':floor===3?'พ่ายแพ้ · กลับมาที่ทางเข้าป่าดงดิบ':floor===2?'พ่ายแพ้ · กลับมาที่ทางเข้าทะเลทราย':'พ่ายแพ้ · กลับมาที่ปากเหมือง');
}
function heroIsWet(){return room?((room.atlas||room.desertMap)?depthAt(hero.x,hero.y)>0:!!foamAt(hero.x,hero.y)):terrain(hero.x,hero.y)===2||hero.under}
function visit(stop){const p=stops[stop];if(!p)return;room=null;returnPoint=null;healTimer=healPulse=0;target=null;resetInput();Object.assign(hero,{x:p[0],y:p[1],under:false});if(panel.open)panel.close()}
document.querySelector('#tour').onclick=e=>{if(e.target.dataset.stop)visit(e.target.dataset.stop)};
const atlasTour=document.createElement('div');
document.querySelector('#tour').after(atlasTour);
function tourLanding(point){
 return point.approach||{x:point.x,y:point.y+(point.camp?1:point.kind==='atlasChest'?4:0)};
}
function showAtlasTour(map){
 if(!map?.atlas){atlasTour.hidden=true;return}
 atlasTour.hidden=false;
 atlasTour.replaceChildren();
 const points=map.regional?map.travel.available():
  [...(map.waterExits||[]),...map.stops,...map.camps,...map.chests];
 for(const point of points){
  const landing=tourLanding(point);
  if(point.hidden||(map.jungleTerrain&&point.kind==='atlasChest'&&!point.approach)||
     ((map.regional||map.snowFull||map.castleSample||map.deepMineSample||map.volcanoSample||(map.terrainAuthor&&terrainEditor))&&!map.walkable(landing.x,landing.y,point.level||'road')))continue;
  const button=document.createElement('button');button.textContent=point.name;
  button.onclick=()=>{
   if(map.regional&&(room!==map||!point.active))return;
   resetInput();Object.assign(hero,{...landing,under:false,atlasLevel:point.level||'road'});
   panel.close();update(0);
  };
  atlasTour.append(button);
 }
 if((map.terrainOnly||map.terrainAuthor)&&!terrainEditor&&!map.regional){
  const button=document.createElement('button');
  button.textContent=map.dressed?'แก้ทางเดินและจัดพร็อพ':'แก้ทางเดินและขอบหิน';
  button.onclick=()=>{location.href=map.terrainAuthor?`floor-${map.terrainAuthor.floor}-terrain-editor.html`:
   map.dressed?'floor-2-prop-editor.html':'floor-2-terrain-editor.html'};
  atlasTour.append(button);
  if(map.jungleTerrain){
   const layout=document.createElement('button');layout.textContent='จัดพร็อพชั้น 3';
   layout.onclick=()=>{location.href='floor-3-prop-editor.html'};
   atlasTour.append(layout);
  }
 }
}
const sceneryButton=document.querySelector('#viewFalls');
sceneryButton.onclick=()=>{
 if(room?.jungle&&room.atlas){
  resetInput();Object.assign(hero,{x:room.well.x,y:room.well.y,atlasLevel:'road'});update(0);
 }else if(room?.desertMap){
  if(room.dressed){
   resetInput();Object.assign(hero,{x:room.well.x,y:room.well.y,atlasLevel:room.well.level});update(0);return;
  }
  const stop=room.well.level==='oasis'?room.stops[0]:null;
  resetInput();Object.assign(hero,{x:stop?.x??room.well.x,y:stop?.y??room.well.y+6,atlasLevel:'road'});update(0);
 }
 else visit('falls');
};
function hint(msg,seconds=3){document.querySelector('#hint').textContent=msg;hintUntil=performance.now()+seconds*1000}
function resetInput(){keys.clear();dx=dy=0;stick=null;pad.firstElementChild.style.transform=''}
function resize(){
 const w=innerWidth,h=innerHeight,d=Math.min(devicePixelRatio||1,2);
 // Only scale the world pass. Gameplay coordinates, the editor and DOM controls stay native.
 const framing=regionalPlan&&w>h&&h<=600&&previewOptions.get('edit')!=='1' ? .76 : 1;
 viewW=w/framing;viewH=h/framing;
 world.width=Math.round(w*d);world.height=Math.round(h*d);
 ctx.setTransform(d*framing,0,0,d*framing,0,0);
}
const regionalCountry=regionalPlan===regionalDungeonPlans.hemant?'blue':'green';
let regionalDefeated=false;
function defeatRegionalDungeon(){
 if(regionalDefeated)return;
 regionalDefeated=true;resetInput();regionalLoot?.end();
 const leave=regionalParty?async()=>{
  if(!(await regionalParty.leave())&&!(await regionalParty.leave()))throw Error('Dungeon party departure could not be confirmed');
 }:undefined;
 void import('../../client/dungeon-defeat.mjs?v=dungeon-fallen-1').then(({exitDefeatedDungeon})=>exitDefeatedDungeon({country:regionalCountry,leave}));
}
function leaveRegionalDungeon(){
 if(regionalParty){void regionalParty.leave();return}
 returnToCountry();
}
function returnToCountry(){
 regionalLoot?.end();
 const countryMap=new URL('../hemant-walk-demo/index.html',document.querySelector('script[src$="/hud-vitals.js"]').src);
 countryMap.search=new URLSearchParams({country:regionalCountry,region:'N',arrival:'dungeon'});
 location.assign(countryMap.href);
}
const dungeonHud=regionalPlan?createDungeonHud(hero,regionalCountry,leaveRegionalDungeon,resetInput):null;
const regionalLoot=regionalPlan?createRegionalLoot(previewOptions):null;
function heroMaxHp(){return dungeonHud?.maxHp??100}
const questButton=document.querySelector('#openQuest');
if(regionalQuestRun){
 questButton.hidden=false;
 document.body.classList.add('regional-quests');
}
questButton.onclick=()=>openQuestJournal();
document.querySelector('#closeQuest').onclick=()=>questJournal.close();
function openQuestJournal(giver=null){
 if(!regionalQuestRun||panel.open)return;
 resetInput();
 const details=document.querySelector('#questDetails');
 const add=(parent,tag,label)=>{const item=document.createElement(tag);item.textContent=label;parent.append(item);return item;};
 const button=(parent,label,click)=>{const item=add(parent,'button',label);item.onclick=click;return item;};
 function render(){
  details.replaceChildren();
  document.querySelector('#questTitle').textContent=giver?giver.name:'สมุดเควส';
  const sources=giver?[giver.source]:regionalPlan.floors.map(p=>p.source).filter(regionalQuestRun.discovered);
  if(!sources.length)add(details,'p','ยังไม่มีเควสที่พบ ลองสำรวจห้องลับและคุยกับคนที่อยู่ข้างใน');
  for(const source of sources){
   const quest=regionalQuests[source],progress=regionalQuestRun.step(source),total=quest.steps.length;
   const section=document.createElement('section');details.append(section);
   section.dataset.source=source;
   add(section,'h2',quest.name);
   add(section,'p',quest.story);
   const objective=progress&&progress<=total?quest.steps[progress-1]:null;
   let status='รอรับเควสจาก'+quest.giver;
   if(objective)status=quest.puzzle?'ตราที่ประทับแล้ว '+(progress-1)+'/'+total:
    'ขั้น '+progress+'/'+total+' · '+objective.verb+'ที่'+objective.location;
   if(progress===total+1)status=quest.done;
   if(progress===total+2)status='รับรางวัลแล้ว · '+quest.thanks;
   add(section,'p',status).className='quest-status';
   add(section,'p','รางวัล '+quest.coins+' เหรียญ · ยาฟื้น HP '+quest.tonics+' ขวด');
   if(giver&&progress===0)button(section,'รับเควส',()=>{
    if(regionalQuestRun.accept(source))hint('รับเควส · '+quest.name,4);
    render();update(0);
   });
   if(giver&&progress===total+1)button(section,'ส่งเควสและรับรางวัล',()=>{
    if(regionalQuestRun.claim(source))hint('รับรางวัล · '+quest.coins+' เหรียญและยา '+quest.tonics+' ขวด',5);
    render();update(0);
   });
  }
  if(!giver){
   const wallet=regionalQuestRun.wallet();
   const bag=document.createElement('section');details.append(bag);bag.className='quest-wallet';
   add(bag,'p','รางวัลรอบนี้ '+wallet.coins+' เหรียญ · ยาฟื้น HP '+wallet.tonics+' ขวด');
   const use=button(bag,'ใช้ยา · ฟื้น 30 HP',()=>{
    const hp=regionalQuestRun.useTonic(hero.hp,heroMaxHp());
    if(hp===null)return;
    hero.hp=hp;healPulse=.85;
    hint('ใช้ยาฟื้นพลัง · HP '+hero.hp+'/'+heroMaxHp());render();update(0);
   });
   use.disabled=!wallet.tonics||hero.hp>=heroMaxHp();
  }
  dungeonQuestPages(details,!!giver);
 }
 render();if(!questJournal.open)questJournal.showModal();
}
const regionalBattle=document.getElementById('regionalBattle');
let activeFight=null,safeUntil=0;
regionalBattle.addEventListener('cancel',event=>event.preventDefault());
function regionalSceneKey(){
  if(room?.regional)return (room.index+1)*10;
  return room?.regionalInterior?(room.site.index+1)*10+(room.site.camp||(room.site.group==='boss'?5:6)):0;
}
function nearRegionalFight({scene:sceneId,contact:p}){
 if(sceneId!==regionalSceneKey()||activeFight||panel.open||questJournal.open||dungeonHud.paused)return false;
 if(room.regional&&p.layer!==hero.atlasLevel)return false;
 const distance=Math.hypot(hero.x-p.x,hero.y-p.y);
 if(distance*zoom*(room.scale||1)>220)return false;
 for(let step=1;step<Math.ceil(distance);step++){
  const t=step/distance;
  if(!room.walkable(hero.x+(p.x-hero.x)*t,hero.y+(p.y-hero.y)*t,hero.atlasLevel))return false;
 }
 return true;
}
function startRegionalBattle(enemy){
 if(regionalDefeated||activeFight||!regionalPlan||panel.open||questJournal.open||dungeonHud.paused)return;
 const guard=room.regionalInterior,field=guard?atlasDoor?.room:room;
 if(!field?.regional||guard&&room.progress.hp<=0)return;
 const kind=guard?({boss:'mine-boss',camp:'bandit',secret:'mine-mini'}[room.site.group]):'shadow';
 if(regionalParty){
  if(!regionalParty.fighting&&performance.now()>safeUntil){
   safeUntil=performance.now()+1200;resetInput();dungeonHud.syncHealth();
   void regionalParty.fightNear({kind:guard?room.site.group:'shadow',camp:room.site?.camp,floor:field.index+1,scene:regionalSceneKey(),
    patrol:guard?undefined:enemy.slot,species:enemy.modelId,level:enemy.beastLevel,x:hero.x,y:hero.y,layer:hero.atlasLevel},{enemy,field,guard});
  }
  return;
 }
 const url=new URL('menu.html',document.querySelector('script[src$="/hud-vitals.js"]').src);
 url.search=new URLSearchParams({dungeon:'regional-'+previewOptions.get('dungeon')+'-'+(field.index+1),
  country:regionalCountry,city:regionalCountry+'-capital',encounter:kind,encounterAt:Date.now(),v:'secret-guard-1'});
 if(kind==='bandit')url.searchParams.set('camp',room.site.camp);
 if(!guard){
  url.searchParams.set('species',enemy.modelId);
  url.searchParams.set('beastLevel',enemy.beastLevel);
 }
 const iframe=document.createElement('iframe');iframe.title='สนามต่อสู้หกเหลี่ยม';iframe.allow='autoplay';iframe.src=url.href;
 resetInput();dungeonHud.syncHealth();activeFight={iframe,field,enemy,guard,battleId:regionalParty&&!guard?crypto.randomUUID():null};
 regionalBattle.replaceChildren(iframe);regionalBattle.showModal();
}
addEventListener('message',event=>{
 if(!activeFight||event.origin!==location.origin||event.source!==activeFight.iframe.contentWindow)return;
 const msg=event.data;
 if(msg?.type!=='town-return'&&msg?.type!=='country-encounter-result')return;
 const {field,enemy,guard,battleId}=activeFight;activeFight=null;
 regionalBattle.close();regionalBattle.replaceChildren();resetInput();dungeonHud.refresh();
 if(msg.type==='country-encounter-result'&&msg.result==='win'){
  if(guard){
   if(regionalParty&&['boss','camp'].includes(room.site.group))regionalParty.win(field.index+1,room.site.camp);
   room.progress.hp=0;regionalActors.clear();room=makeMineRoom(room.site,art);
   hint('ชนะผู้เฝ้าห้องแล้ว · เปิดหีบสมบัติได้');
  }else{
   if(regionalParty)regionalParty.beastWin(field.index+1,battleId);
   field.patrols=field.patrols.filter(p=>p!==enemy);hint('ชนะอสูรแล้ว');
  }
 }else if(msg.result==='lose'){
  defeatRegionalDungeon();return;
 }else if(!guard){enemy.x=enemy.homeX;enemy.y=enemy.homeY;enemy.chasing=false}
 safeUntil=performance.now()+3000;target=null;update(0);
});
function interact(){
 if(regionalDefeated||!target||panel.open||questJournal.open)return;
 if(regionalLoot&&regionalLoot.matches(room,target)){
  if(room.regionalInterior&&room.progress.hp>0)return;
  const selected=target,inside=room.regionalInterior;
  try{
   const reward=regionalLoot.open(room,target);
   if(reward.ok||reward.reason==='opened'){
    selected.opened=true;if(inside)room.progress.opened=true;
    hint(reward.ok?'ได้รับ '+reward.gold+' เหรียญ'+(reward.qty?' · '+reward.name+' × '+reward.qty:''):'เปิดหีบนี้แล้ว');
    if(reward.ok)regionalLoot.sync(hint);
   }else hint(reward.reason==='no_player'?'ยังโหลดตัวละครไม่สำเร็จ':'ยังเปิดหีบไม่ได้');
  }catch{hint('ยังเก็บรางวัลไม่ได้ · กดเปิดหีบอีกครั้ง')}
  update(0);return;
 }
 if(target.kind==='countryExit'){
  leaveRegionalDungeon();
  return;
 }
 if(target.kind==='regionalPrevious'||target.kind==='regionalNext'){
  if(target.kind==='regionalPrevious')enterRegionalFloor(room.index-1,true);
  else enterRegionalFloor(room.site.index+1);
  return;
 }
 if(target.kind==='regionalQuest'){
  openQuestJournal(target);return;
 }
 if(target.kind==='regionalQuestObjective'){
  const result=regionalQuestRun.advance(target);
  if(result)hint(result,5);
  update(0);return;
 }
 if(target.kind==='deepMinePassage'){
  const landing=target.destination;
  if(!room.walkable(landing.x,landing.y,'road'))return;
  Object.assign(hero,{...landing,atlasLevel:'road',under:false});
  resetInput();update(0);return;
 }
 if(target.kind==='atlasChest'){
  if(!target.opened){target.opened=true;hint('เปิด'+target.name+'แล้ว')}
  update(0);return;
 }
 if(target.kind==='ascend'||target.kind==='descend'){
  const up=target.kind==='ascend';
  if(up&&room.progress.hp>0)return;
  room=up?desertWorldFor(room.site):makeMineRoom(room.site,art);
  const landing=up?room.exit:room.stairs;
  Object.assign(hero,{x:landing.x,y:landing.y+(up?3:5),dir:up?4:0,heading:up?4:0,under:false,atlasLevel:'road'});
  resetInput();target=null;update(0);hint(room.name);return;
 }
 if(target.kind==='finish'){
  if(!room.progress.hp){
   if(art.jungleTerrainMap){enterJungle();hint(room.name)}
   else hint('พิชิตชั้น 2 แล้ว · กลับมาเปิดหีบสมบัติบอสได้');
  }
  return;
 }
 if(target.kind==='finishJungle'){
  if(!room.progress.hp)hint('พิชิตชั้น 3 แล้ว · เปิดหีบสมบัติบอสได้');
  return;
 }
 if(target.kind==='returnDesert'){
  if(!desertWorld)startDesertPreview();
  room=desertWorld;
  const landing=room.stops?.find(point=>point.name==='หน้าประตูห้องบอส')||{x:room.gate.x,y:room.gate.y+8};
  Object.assign(hero,{x:landing.x,y:landing.y,atlasLevel:'road',under:false});
  resetInput();update(0);hint(room.name);
  return;
 }
 if(target.kind==='sentry'&&target.hp>0){
  target.hp=Math.max(0,target.hp-25);
  if(target.hp){
   hero.hp=Math.max(0,hero.hp-5);hint(target.name+' โต้กลับ · HP ผู้ผนึก '+hero.hp+'/'+heroMaxHp());
   if(!hero.hp){target.hp=target.maxHp;recoverFromDungeonDefeat(2)}
  }else hint('กำจัด'+target.name+'แล้ว');
  update(0);return;
 }
 if(room?.regionalInterior&&target===room.guard)return;
 if(room&&target===room.guard&&room.progress.hp>0){
  // Local encounter for the stand-alone walking prototype.
  room.progress.hp=Math.max(0,room.progress.hp-25);
  if(room.progress.hp===0){
   hint('กำจัด'+room.guard.name+'แล้ว เปิด'+room.chest.name+'ได้');
   regionalActors?.clear();
   room=makeMineRoom(room.site,art);
  }else{
   hero.hp=Math.max(0,hero.hp-(room.boss?8:4));
   hint(room.guard.name+' โต้กลับ · HP ผู้ผนึก '+hero.hp+'/'+heroMaxHp());
   if(!hero.hp){
    room.progress.hp=room.boss?100:room.regionalInterior&&room.site.group==='secret'?75:50;
    recoverFromDungeonDefeat(room.site.floor);
   }
  }
  update(0);return;
 }
 if(room&&target===room.chest){
  if(room.progress.hp>0||room.progress.opened)return;
  room.progress.opened=true;hint('เปิด'+room.chest.name+'แล้ว');update(0);return;
 }
 if(room&&target.kind==='exit'){
  regionalActors?.clear();
  if(atlasDoor){room=atlasDoor.room;Object.assign(hero,atlasDoor.hero);atlasDoor=null}
  else{room=null;Object.assign(hero,returnPoint);returnPoint=null}
  resetInput();target=null;update(0);return;
 }
 if(room?.regional&&target===room.bossSite&&!regionalDoor(room).open)return;
 if(target.camp||target.kind==='gate'||target.kind==='secretTemple'||target.kind==='secretGrove'||target.kind==='regionalRoom'){
  regionalActors?.clear();
  const origin={x:hero.x,y:hero.y,dir:hero.dir,heading:hero.heading,atlasLevel:hero.atlasLevel,under:false};
  if(room?.regional||target.floor>1)atlasDoor={room,hero:origin};else returnPoint=origin;
  room=makeMineRoom(target,art);
  if(target.camp)(campVisitsByFloor[target.floor]??camps).add(target.camp);
  Object.assign(hero,{x:room.exit.x,y:room.exit.y-6,under:false,dir:4,heading:4});
  resetInput();target=null;update(0);hint(room.name);
 }else if(target.kind==='chest'){chestOpened=true;hint('เปิดหีบทดลองแล้ว')}

}
action.onclick=interact;
function moveRoomGuard(players,dt){
 const g=room.guard;
 let range=Infinity,target;
 for(const player of players){
  const distance=Math.hypot(player.x-g.x,player.y-g.y);
  if(distance<range){range=distance;target=player;}
 }
 g.moving=false;
 if(range<=4.5||!target)return;
 const step=Math.min(range,regionalChaseSpeed('bandit',room)*dt),angle=Math.atan2(target.y-g.y,target.x-g.x);
 for(const offset of [0,.45,-.45,.9,-.9,1.4,-1.4]){
  const x=g.x+Math.cos(angle+offset)*step,y=g.y+Math.sin(angle+offset)*step;
  if(!room.walkable(x,y))continue;
  g.heading=-Math.atan2(x-g.x,y-g.y)/(Math.PI/4);
  g.x=x;g.y=y;g.moving=true;break;
 }
}
function stepFieldTraps(canArm){
 const field=room;
 if(!field?.regional)return;
 const floor=field.index+1;
 field.blasts.step(hero,performance.now(),regionalParty?id=>regionalParty.armTrap(floor,id):null,()=>{
  const damage=DungeonTraps.apply('blast',hero,heroMaxHp());
  dungeonHud?.syncHealth();
  if(hero.hp===0)defeatRegionalDungeon();
  else hint('โดนกับดักระเบิด · เสีย '+damage+' HP',2);
 },canArm);
}
function update(dt){
 const x=dx+Number(keys.has('d')||keys.has('arrowright'))-Number(keys.has('a')||keys.has('arrowleft'));
 const y=dy+Number(keys.has('s')||keys.has('arrowdown'))-Number(keys.has('w')||keys.has('arrowup'));
 const mag=Math.hypot(x,y),startX=hero.x,startY=hero.y;
 const wet=heroIsWet();
 const motion=dungeonWalkMotion(x,y,(stick!==null&&mag>.78)||keys.has('shift'),wet);
 hero.running=motion.running;
 if(motion.moving){
  const slope=room?.desertMap?room.surfaceSpeed(hero.x,hero.y,x,y):1;
  const distance=slope*dt/unitsPerPixel/(room?.scale||1);
  hero.heading=-Math.atan2(x,y)/(Math.PI/4);
  hero.dir=(Math.round(hero.heading)+8)%8;
  const nx=hero.x+motion.dx*distance,ny=hero.y+motion.dy*distance;
  if(room){
   const steps=room.atlas||room.desertMap?Math.max(1,Math.ceil(Math.max(Math.abs(nx-hero.x),Math.abs(ny-hero.y))/.65)):1;
   const sx=(nx-hero.x)/steps,sy=(ny-hero.y)/steps;
   for(let i=0;i<steps;i++){
    if(room.atlas){
     if(sx)room.step(hero,hero.x+sx,hero.y);
     if(sy)room.step(hero,hero.x,hero.y+sy);
    }else{
     if(room.walkable(hero.x+sx,hero.y))hero.x+=sx;
     if(room.walkable(hero.x,hero.y+sy))hero.y+=sy;
    }
   }
  }else{
   if(x)scene.move(nx,hero.y);
   if(y)scene.move(hero.x,hero.y+y*distance);
  }
 }
 hero.moving=Math.hypot(hero.x-startX,hero.y-startY)>.004;
 if(regionalParty&&room){
  const sceneKey=room.regional?(room.index+1)*10:(room.site.index+1)*10+(room.site.camp||(room.site.group==='boss'?5:6));
  regionalParty.move(sceneKey,hero,heroIsWet());
 }
 if(dt>0){stepFieldTraps(true);if(regionalDefeated)return;}
 if(hero.moving&&room?.regional)room.travel.discover(hero);
 if(dt>0&&room?.guardPatrol&&room.progress.hp>0){
  if(regionalParty)regionalParty.patrols.step(regionalSceneKey(),room.guardPatrol,hero,players=>moveRoomGuard(players,dt));
  else moveRoomGuard([hero],dt);
  const g=room.guard;
  if(Math.hypot(hero.x-g.x,hero.y-g.y)<=4.5&&performance.now()>safeUntil&&regionalActors.visible(g)){
   startRegionalBattle(g);if(activeFight||regionalParty?.fighting)return;
  }
 }
 if(dt>0&&room?.regional&&!questJournal.open){
  let enemy;
  if(regionalParty){
   trimRegionalPatrols(room);
   const player={x:hero.x,y:hero.y,atlasLevel:hero.atlasLevel,wet:heroIsWet()};
   regionalParty.patrols.step(regionalSceneKey(),room,player,players=>moveRegionalPatrols(room,hero,dt,player.wet,players));
   enemy=room.patrols.find(p=>p.level===(hero.atlasLevel||'road')&&p.water===player.wet&&Math.hypot(p.x-hero.x,p.y-hero.y)<4.5);
  }else enemy=moveRegionalPatrols(room,hero,dt,heroIsWet());
  if(enemy&&regionalBeastsLeft(room)>0&&performance.now()>safeUntil&&regionalActors.visible(enemy)){startRegionalBattle(enemy);return}
 }
 if(hero.moving)hero.phase+=dt*(hero.running?15:10);
 const trap=room?.trap;
 if(trap&&!room.progress.trapSpent){
  const inside=Math.hypot(hero.x-trap.x,hero.y-trap.y)<trap.radius;
  if(inside&&trap.remaining===null){trap.remaining=2;hint('กับดักทำงาน · ออกจากวงภายใน 2 วินาที')}
  if(trap.remaining!==null&&(trap.remaining-=dt)<=0){
   room.progress.trapSpent=true;
   if(inside)hero.hp=Math.max(1,hero.hp-10);
   hint(inside?'โดนกับดัก · เสีย 10 HP':'หลบกับดักสำเร็จ');
  }
 }
 const soaking=room?!!room.healing?.(hero.x,hero.y,hero.atlasLevel):wellRadius(hero.x,hero.y)<1;
 healPulse=Math.max(0,healPulse-dt);
 if(soaking&&hero.hp<heroMaxHp()){
  healTimer+=dt;
  if(healTimer>=1){const ticks=Math.floor(healTimer);healTimer-=ticks;hero.hp=Math.min(heroMaxHp(),hero.hp+3*ticks);healPulse=.85}
 }else{healTimer=0;if(!soaking)healPulse=0}
 dungeonHud?.syncHealth();
 if(!dungeonHud?.hasProfile)regionalQuestRun?.rememberHealth(hero.hp);
 const actorLevel=hero.atlasLevel||'road';
 let closest=null,dist=Infinity;
 const interactions=room?.regional?[...room.interactions,...regionalQuestTargets(room,regionalQuestRun)]:room?room.interactions:sites;
 for(const point of interactions){
  if(point.hidden)continue;
  if(room?.atlas&&(point.level||'road')!==actorLevel)continue;
  const distance=Math.hypot(hero.x-point.x,hero.y-point.y);
  if(distance<dist){closest=point;dist=distance}
 }
 target=(closest?.kind||closest?.camp)&&dist<(closest.interactionRadius??66/unitsPerPixel)?closest:null;
 const landmark=room?.atlas&&room.stops.find(point=>point.landmark&&!point.hidden&&point.level===actorLevel&&
  Math.hypot(hero.x-point.x,hero.y-point.y)<18);
 const label=soaking?'บ่อแช่ฟื้นพลัง':landmark?.name||(
  (room?.atlas||room?.desertMap)&&dist<22?closest.name:room?room.name:hero.under?'ใต้สะพาน':dist<38?closest.name:wet?'แหล่งอสูรน้ำ':'เหมืองสายแร่ · ชั้น 1');
 const title=document.querySelector('#area');if(title.textContent!==label)title.textContent=label;
 const sceneryLabel=room?.jungle?'บ่อฟื้น HP':room?.desertMap?'ชมโอเอซิส':'ชมน้ำตก';
 if(sceneryButton.textContent!==sceneryLabel)sceneryButton.textContent=sceneryLabel;
 sceneryButton.hidden=!!(regionalPlan||room?.jungleSample||room?.jungleTerrain||room?.snowSample||room?.castleSample||room?.deepMineSample||room?.volcanoSample)||!!room?.terrainOnly&&!room.dressed||((room?.desert||room?.jungle)&&!room.desertMap&&!room.atlas);
 const healingStatus='HP '+hero.hp+'/100 · '+(hero.hp<heroMaxHp()?'✚ กำลังฟื้น HP':'HP เต็มแล้ว');
 const beast=room?.guard?.modelId&&regionalActors?.status(room.guard);
 const modelStatus=room?.guard?.modelId?(beast?.error?' · เปิดโมเดล 3D ไม่สำเร็จ':beast?.model?'':' · กำลังโหลดบอส 3D'):'';
 const field=room?.regional?room:room?.regionalInterior?atlasDoor?.room:null;
 const teamStats=room?.regional&&target===room.bossSite
  ?'Lv '+target.plan.level+' · '+dungeonLabel('สมุน 3 ตัว','3 minions','3 名随从')+' Lv '+Math.max(1,target.plan.level-4)
  :field?'อสูรเหลือ '+regionalBeastsLeft(field)+'/40 · โจร '+regionalDoor(field).defeated+'/'+regionalDoor(field).required:'';
 const stats=regionalPlan?(soaking?(hero.hp<heroMaxHp()?'✚ กำลังฟื้น HP':'HP เต็มแล้ว'):(teamStats||regionalPlan.name)+modelStatus):
  room?.jungleTerrain?(soaking?healingStatus:
  wet?'กำลังลุยน้ำ · ตามลูกศรทองไปบันไดขึ้นฝั่ง':
  terrainEditor?'ระดับพื้น · '+terrainEditor.levelName:'HP '+hero.hp+'/100 · สำรวจค่าย '+jungleCamps.size+'/4'):
  room?.secretGrove?'HP '+hero.hp+'/'+heroMaxHp():
  room?.jungleSample?'สะพานรากไม้ · ใช้จอยหรือปุ่มลูกศร':
  room?.snowSample?(soaking?healingStatus:wet?'กำลังลุยน้ำ':terrainEditor?'ระดับพื้น · '+terrainEditor.levelName:
   room.snowFull?'HP '+hero.hp+'/100 · สำรวจค่าย '+snowCamps.size+'/4':'ใช้จอยหรือปุ่มลูกศรเพื่อเดิน'):
  room?.snow||room?.castle||room?.deepMineCamp||room?.volcanoCamp?'HP '+hero.hp+'/'+heroMaxHp():
  room?.castleSample?(soaking?healingStatus:wet?'กำลังลุยน้ำ':terrainEditor?'ระดับพื้น · '+terrainEditor.levelName:
   room.castleFull?'HP '+hero.hp+'/100 · สำรวจค่าย '+castleCamps.size+'/4':'ทดลองขนาด 4 ส่วน · ใช้จอยหรือปุ่มลูกศร'):
  room?.deepMineSample?(soaking?healingStatus:wet?'กำลังลุยน้ำ · กลับขึ้นฝั่งทางบันได':terrainEditor?'ระดับพื้น · '+terrainEditor.levelName:
   room.deepMineFull?'HP '+hero.hp+'/100 · สำรวจค่าย '+deepMineCamps.size+'/4':'ทดลองขนาด 4 ส่วน · ใช้จอยหรือปุ่มลูกศร'):
  room?.volcanoSample?(wet?'กำลังลุยน้ำ · กลับขึ้นฝั่งทางบันได':terrainEditor?'ระดับพื้น · '+terrainEditor.levelName:
   room.volcanoFull?'HP '+hero.hp+'/100 · สำรวจค่าย '+volcanoCamps.size+'/4':'ทดลองขนาด 4 ส่วน · ใช้จอยหรือปุ่มลูกศร'):
  room?.atlas&&terrainEditor?'ระดับพื้น · '+terrainEditor.levelName:
  room?.terrainOnly&&!room.dressed?'ใช้จอยหรือปุ่มลูกศรเพื่อเดิน':
  'HP '+hero.hp+'/'+heroMaxHp()+(soaking?(hero.hp<heroMaxHp()?' · ✚ กำลังฟื้น HP':' · HP เต็มแล้ว'):'')+' · สำรวจค่าย '+(room?.jungle?jungleCamps:room?.desert?desertCamps:camps).size+'/4';
 const status=document.querySelector('#stats');if(status.textContent!==stats)status.textContent=stats;
 let button=target?.camp?'เข้า'+target.name:({exit:'กลับเหมือง',chest:chestOpened?'':'เปิดหีบ',gate:'เข้าห้องบอส',
  secretTemple:'สำรวจวิหาร',secretGrove:'เข้าโพรงต้นไม้'}[target?.kind]||'');
 action.disabled=false;
 if(target?.kind==='regionalRoom')button=(target.camp?'เข้า':'เข้า · ')+target.name;
 if(room?.regional&&target===room.bossSite){
  const gate=regionalDoor(room);
  action.disabled=!gate.open;
  if(!gate.open)button='ประตูบอสล็อก · กำจัดโจรในค่าย '+gate.defeated+'/'+gate.required;
 }
 if(target?.kind==='countryExit'||target?.kind==='regionalNext'||target?.kind==='regionalPrevious'||room?.regionalInterior&&target?.kind==='exit')button=target.name;
 if(target?.kind==='regionalQuest')button='คุยกับ'+target.name;
 if(target?.kind==='regionalQuestObjective')button=target.verb;
 if(target?.kind==='ascend'){
  action.disabled=room.progress.hp>0;
  button=action.disabled?'กำจัดเวนดิโกก่อนขึ้นบันได':'ขึ้นชั้น 2 · ทะเลทรายซากอารยธรรม';
 }
 if(target?.kind==='descend'||target?.kind==='returnDesert')button=target.name;
 if(target?.kind==='atlasChest'){button=target.opened?'เปิดหีบแล้ว':'เปิด'+target.name;action.disabled=target.opened}
 if(target?.kind==='deepMinePassage'||target?.kind==='exit'&&(room.desert||room.jungle||room.snow||room.castle||room.deepMineCamp||room.volcanoCamp))button=target.name;
 if(target?.kind==='sentry'&&target.hp>0)button='โจมตี'+target.name+' · HP '+target.hp;
 if(target?.kind==='finish'){action.disabled=room.progress.hp>0;button=action.disabled?'กำจัดเคอร์เบอรัสก่อน':art.jungleTerrainMap?'ขึ้นชั้น 3 · ป่าดงดิบ':'พิชิตชั้น 2 แล้ว'}
 if(target?.kind==='finishJungle'){action.disabled=room.progress.hp>0;button=action.disabled?'กำจัดมังกรตะวันตกก่อน':'พิชิตชั้น 3 แล้ว'}
 if(room&&target===room.guard)button='โจมตี'+target.name+' · HP '+room.progress.hp;
 if(room&&target===room.chest){
  action.disabled=room.progress.hp>0||room.progress.opened;
  button=room.progress.hp>0?'หีบล็อก · กำจัด'+room.guard.name+'ก่อน':room.progress.opened?'เปิดหีบแล้ว':'เปิด'+target.name;
 }
 if(regionalLoot?.matches(room,target)){
  if(!target.opened&&regionalLoot.opened(room,target))target.opened=true;
  if(target.opened){action.disabled=true;button='เปิดหีบแล้ว'}
  else if(!room.regionalInterior||room.progress.hp<=0){action.disabled=false;button='เปิด'+target.name}
 }
 if(room?.guardPatrol&&target===room.guard)button='';
 action.hidden=!button;if(action.textContent!==button)action.textContent=button;
}
function overview(){
 const mapCanvas=document.querySelector('#overview'),c=mapCanvas.getContext('2d');
 document.querySelector('#mapTitle').textContent=room?room.name:'เหมืองสายแร่ · ชั้น 1';
 document.querySelector('#tour').hidden=!!room;
 showAtlasTour(room);
 panel.classList.toggle('has-warp-grid',!!room?.regional);
 if(room?.regional){
  mapCanvas.width=Math.round(room.width);mapCanvas.height=Math.ceil(room.height);
  c.drawImage(room.preview,0,0,room.width,room.height);
  const points=[[room.camps,'#dc775d'],[room.chests,'#efa44d'],[[room.bossSite],'#f6d789'],
   [room.secretSite?[room.secretSite]:[],'#ca9ef8'],[room.previous?[room.previous]:[],'#83c9df'],
   [room.waterExits||[],'#63dfdc'],[regionalQuestTargets(room,regionalQuestRun),'#a6f069']];
  const quest=regionalQuests[room.plan.source];
  if(quest&&regionalQuestRun.step(room.plan.source)===quest.steps.length+1)points.push([[room.secretSite],'#a6f069']);
  for(const [sites,color] of points)for(const p of sites){
   c.fillStyle=p.group==='camp'&&mineGuardProgress.get(p)?.hp===0?'#a9b8ad':color;c.strokeStyle='#17292d';c.lineWidth=2;
   c.beginPath();c.arc(p.x,p.y,7,0,Math.PI*2);c.fill();c.stroke();
  }
  regionalParty?.draw(c,(x,y)=>[x,y]);
  c.fillStyle='#fff';c.strokeStyle='#17292d';c.lineWidth=2;c.beginPath();c.arc(hero.x,hero.y,5,0,Math.PI*2);c.fill();c.stroke();
  dungeonMapKey(room,atlasTour);
  return;
 }
 if(room?.jungleSample||room?.jungleTerrain||room?.snowSample||room?.castleSample||room?.deepMineSample||room?.volcanoSample){
  const ratio=room.jungleSample?2:1;
  mapCanvas.width=room.width*ratio;mapCanvas.height=room.height*ratio;
  document.querySelector('#mapKey').textContent=room.jungleTerrain?
   'ขาว · ตำแหน่งของคุณ | ทอง · บันไดขึ้นฝั่ง | แดง · ค่าย | ส้ม · หีบ | เขียว · บ่อฟื้น HP | ม่วง · โพรงต้นไม้':
   'จุดสีขาวคือตำแหน่งของคุณ';
  c.save();c.scale(ratio,ratio);
  if(room.jungleTerrain){
   c.drawImage(room.preview,0,0,room.width,room.height);
   for(const [points,color] of [[room.waterExits,'#ffe5a2'],[room.camps,'#f17860'],[room.chests,'#edab63'],
    [[room.well],'#86e2ba'],[[room.secret],'#c5a5ff']]){
    for(const {x,y} of points){
     c.fillStyle=color;c.strokeStyle='#193739';c.lineWidth=3;
     c.beginPath();c.arc(x,y,8,0,Math.PI*2);c.fill();c.stroke();
    }
   }
  }
  else if(room.snowSample||room.castleSample||room.deepMineSample||room.volcanoSample){
   c.drawImage(room.preview,0,0,room.width,room.height);
   document.querySelector('#mapKey').textContent+=room.snowSample?' · จุดทองคือบันไดลงทะเลสาบ':' · จุดทองคือบันไดลงน้ำ';
   if(room.camps.length||room.chests.length)document.querySelector('#mapKey').textContent+=' · แดงคือค่ายโจร · ส้มคือหีบสมบัติ';
   if(room.well)document.querySelector('#mapKey').textContent+=' · เขียวคือบ่อฟื้น HP';
   for(const [points,color] of [[room.waterExits,'#ffe5a2'],[room.camps,'#f17860'],[room.chests,'#edab63']]){
    for(const {x,y,opened} of points){
     c.fillStyle=opened?'#959389':color;c.strokeStyle='#193739';c.lineWidth=3;
     c.beginPath();c.arc(x,y,8,0,Math.PI*2);c.fill();c.stroke();
    }
   }
   if(room.well){
    const {x,y}=room.well;
    c.fillStyle='#86e2ba';c.strokeStyle='#193739';c.lineWidth=3;
    c.beginPath();c.arc(x,y,8,0,Math.PI*2);c.fill();c.stroke();
    c.beginPath();c.moveTo(x-4,y);c.lineTo(x+4,y);c.moveTo(x,y-4);c.lineTo(x,y+4);c.stroke();
   }
  }
  else room.drawGround(c,{x:0,y:0,w:room.width,h:room.height});
  c.fillStyle='white';c.strokeStyle='#193739';c.lineWidth=1.5;c.beginPath();c.arc(hero.x,hero.y,4,0,2*Math.PI);c.fill();c.stroke();
  c.restore();return;
 }
 if(mapCanvas.width!==mapWidth||mapCanvas.height!==mapHeight){mapCanvas.width=mapWidth;mapCanvas.height=mapHeight}
 document.querySelector('#mapKey').textContent=room?'จุดสีขาวคือตำแหน่งของคุณ · วงทองคือ'+room.exit.name:'จุดสีขาวคือตำแหน่งของคุณ · ธงแดงคือค่ายโจร · เครื่องหมาย + คือบ่อฟื้นพลัง';
 if(room?.atlas||room?.desertMap){
  room.loadOverview?.(()=>{if(panel.open)overview()});
  document.querySelector('#mapKey').textContent='จุดขาวคือตำแหน่งของคุณ · ธงแดงคือค่ายโจร · + คือบ่อฟื้นพลัง · ดาวคือห้องบอส';
  c.drawImage(room.atlas&&room.preview.naturalWidth?room.preview:art.desertMap,0,0,mapWidth,mapHeight);
  c.save();c.scale(mapWidth/room.width,mapHeight/room.height);
  if(room.bridge?.image.naturalWidth){
   const b=room.bridge;c.drawImage(b.image,b.x,b.y,b.w,b.h);
  }
  if(room.dressed){
   for(const p of [...room.props].sort((a,b)=>a.y-b.y)){
    const im=art[p.key],h=p.h||p.w*im.height/im.width;
    c.drawImage(im,p.x-p.w/2,p.y-h,p.w,h);
   }
  }
  function mark(p,text,color){c.fillStyle=color;c.beginPath();c.arc(p.x,p.y,9,0,2*Math.PI);c.fill();c.fillStyle='white';c.font='bold 12px Tahoma';c.textAlign='center';c.textBaseline='middle';c.fillText(text,p.x,p.y)}
  for(const s of room.camps)mark(s,s.camp,'#873b27');
  if(room.atlas){
   for(const p of room.chests)mark(p,p.opened?'✓':'◆',p.opened?'#595145':'#8a611a');
   document.querySelector('#mapKey').textContent='จุดขาวคือคุณ · ตัวเลขคือค่ายโจร · ◆ คือหีบ · + คือบ่อฟื้น HP · ★ คือบอส';
  }
  if(room.dressed){
   mark(room.well,'+','#136450');
   mark(room.gate,'★','#764a22');
  }else if(room.terrainOnly){
   document.querySelector('#mapKey').textContent='จุดขาวคือตำแหน่งของคุณ · เลือกจุดด้านล่างเพื่อทดลองเดิน';
  }else{
   mark(room.well,'+','#136450');mark(room.gate,'★','#764a22');
  }
  mark(room.exit,'↓','#595145');
  c.beginPath();c.arc(hero.x,hero.y,5,0,2*Math.PI);c.fillStyle='white';c.fill();c.strokeStyle='#193739';c.lineWidth=1.6;c.stroke();
  c.restore();return;
 }
 if(room){
  c.fillStyle='#182324';c.fillRect(0,0,mapWidth,mapHeight);
  const scale=Math.min(mapWidth/room.width,mapHeight/room.height);
  c.save();c.translate((mapWidth-room.width*scale)/2,0);c.scale(scale,scale);
  c.fillStyle='#6f644e';c.fill(room.floor);
  for(const p of room.props){const im=art[p.key],h=p.h||p.w*im.height/im.width;c.drawImage(im,p.x-p.w/2,p.y-h,p.w,h)}
  if(room.regionalInterior){
   const stair=room.interactions.find(p=>p.kind==='regionalNext');
   const giver=room.interactions.find(p=>p.kind==='regionalQuest');
   if(stair){c.fillStyle='#9fe3c5';c.beginPath();c.arc(stair.x,stair.y,2.2,0,Math.PI*2);c.fill()}
   if(giver){c.fillStyle='#a6f069';c.beginPath();c.arc(giver.x,giver.y,2.2,0,Math.PI*2);c.fill()}
   document.querySelector('#mapKey').textContent='ขาว · ตำแหน่งของคุณ | วงทอง · ทางกลับแผนที่หลัก'+(stair?' | เขียว · ขึ้นชั้นถัดไป':giver?' | เขียว · คนให้เควส':'');
  }
  c.strokeStyle='#ffd078';c.lineWidth=.8;c.beginPath();c.arc(room.exit.x,room.exit.y,3,0,2*Math.PI);c.stroke();
  c.fillStyle='#fff';c.beginPath();c.arc(hero.x,hero.y,1.8,0,2*Math.PI);c.fill();c.restore();return;
 }
 c.drawImage(art.map,0,0);
 c.textAlign='center';c.textBaseline='middle';c.font='bold 24px Tahoma';
 for(const s of sites.filter(s=>s.camp||s.kind==='well')){
  c.fillStyle=s.camp?'#992e20':'#01635a';c.beginPath();c.arc(s.x,s.y,17,0,2*Math.PI);c.fill();c.strokeStyle='#ffe6a5';c.lineWidth=2;c.stroke();c.fillStyle='#fff';c.fillText(s.camp||'+',s.x,s.y);
 }
 c.fillStyle='white';c.strokeStyle='#122d37';c.lineWidth=5;c.beginPath();c.arc(hero.x,hero.y,12,0,2*Math.PI);c.fill();c.stroke();
}
function showMap(){if(!art.map||panel.open||questJournal.open)return;resetInput();overview();panel.showModal()}
document.querySelector('#openMap').onclick=showMap;document.querySelector('#closeMap').onclick=()=>panel.close();
function draw(time){
 const width=room?.width||mapWidth,height=room?.height||mapHeight;
 const cameraZoom=zoom*(room?.scale||1);
 const sw=Math.min(viewW/cameraZoom,width),sh=Math.min(viewH/cameraZoom,height);
 const groundY=hero.y;
 originX=Math.max(0,Math.min(hero.x-sw/2,width-sw));originY=Math.max(0,Math.min(groundY-sh/2,height-sh));
 const offsetX=(viewW-sw*cameraZoom)/2,offsetY=(viewH-sh*cameraZoom)/2;
 ctx.fillStyle='#122026';ctx.fillRect(0,0,viewW,viewH);
 const v={x:originX,y:originY,w:sw,h:sh,offsetX,offsetY};
 if(room&&!room.mineField)scene.drawRoom(ctx,v,room,time,onlyShadow=>drawActor(time,onlyShadow));
 else scene.draw(ctx,v,time,onlyShadow=>drawActor(time,onlyShadow),room?.mineField?room:null);
 const project=(x,y)=>[offsetX+(x-originX)*cameraZoom,offsetY+(y-originY)*cameraZoom];
 room?.blasts?.draw(ctx,hero,project,time,zoom/unitsPerPixel);
 regionalParty?.draw(ctx,project,true);
 regionalActors?.sweep();
}
// Country shadow renderer on a small reusable surface. The map pass places this
// below the scenery while the actor is independently sorted at its feet.
const actorCaster=WalkGroundShadows.create(),actorShade=document.createElement('canvas');
actorShade.width=280;actorShade.height=210;
const shadeCtx=actorShade.getContext('2d');
actorCaster.resize(280,210,280,210);
let walker3D=null;
let actorKey='',actorRevision=0;
async function syncWalker(){
 const key=regionalPlan?document.getElementById('sealerPortrait').dataset.actorKey:'packlord-female';
 if(actorKey===key)return;
 actorKey=key;const revision=++actorRevision;
 walker3D?.dispose();walker3D=null;
 try{
  let actor;
  if(regionalPlan){
   const base=document.querySelector('script[src$="/hud-vitals.js"]').src;
   const catalog=new URL('../hemant-walk-demo/packlord-3d/actor-catalog.mjs?v=motion-126-r1',base);
   const {loadActor}=await import(catalog.href);
   try{actor=await loadActor(key,{primary:true});}catch{
    await new Promise(resolve=>setTimeout(resolve,1500));
    if(revision!==actorRevision)return;
    actor=await loadActor(key,{primary:true});
   }
  }else{
   actor=await MineCountryActors.createActor(window.mineActorUrl,{primary:true,actorKey:key});
  }
  if(revision!==actorRevision)actor.dispose();else walker3D=actor;
 }catch(error){console.warn('Dungeon walker',key,error)}
}
const actorReady=syncWalker();
document.getElementById('dungeonMenu').addEventListener('close',syncWalker);
addEventListener('pageshow',e=>{if(e.persisted&&regionalPlan)location.reload()});
addEventListener('pagehide',e=>{regionalActors?.clear();if(!e.persisted)walker3D?.dispose()});
function drawActor(time,onlyShadow=false){
 const x=hero.x,y=hero.y,wet=heroIsWet();
 const cameraZoom=zoom*(room?.scale||1);
 ctx.save();ctx.translate(x,y);ctx.scale(1/cameraZoom,1/cameraZoom);ctx.translate(-x,-y);
 const motion=hero.moving&&(hero.running?art.run||art.walk:art.walk||art.run);
 const sprite=motion||art.idle;
 const cell=sprite.width/(motion?12:4),col=motion?Math.floor(hero.phase)%12:hero.dir%4,row=motion?hero.dir:Math.floor(hero.dir/4);
 const size=145*.9*1.05625,depth=wet?size*.50*depthAt(x,y,hero.under):0;
 // Use the very same pose for the body and for both lights' projected silhouettes.
 function paintPose(drawImage,px,py){
  if(walker3D?.draw({drawImage},px,py,size,hero.heading,hero.moving,hero.running))return;
  if(regionalPlan){
   const portrait=document.getElementById('sealerPortrait');
   if(portrait.naturalWidth){drawImage(portrait,px-size*.27,py-size*.54,size*.54,size*.54);return;}
   // The HUD image can still be decoding. Mark the player's position visibly.
   ctx.fillStyle='#ffe7a3';ctx.font='bold 15px Tahoma';ctx.textAlign='center';
   if(!onlyShadow)ctx.fillText('ผู้ผนึก',px,py-size*.3);
   return;
  }
  drawImage(sprite,col*cell,row*cell,cell,cell,px-size*.5,py-size*.908,size,size);
 }
 if(onlyShadow){
  if(!wet){
   const groundY=y;
   const near=scene.lampAt(room?.mineField?null:room,x,groundY),ax=140,ay=105;
   shadeCtx.clearRect(0,0,280,210);
   for(const local of (near?[false,true]:[false])){
    const lamps=local?[{x:near.light.x,y:near.light.base}]:[];
    actorCaster.begin(.70,local?1:0,lamps,lx=>ax+(lx-x)*zoom,ly=>ay+(ly-groundY)*zoom,35*zoom/180);
    shadeCtx.globalAlpha=local?near.strength:(1-.5*(near?.strength||0));
    paintPose((...args)=>actorCaster.cast(shadeCtx,ax,ay,0,...args),ax,ay);
    shadeCtx.globalAlpha=1;actorCaster.paintMask(shadeCtx);
   }
   ctx.drawImage(actorShade,x-ax,y-ay);
   ctx.fillStyle='rgba(15,24,27,.22)';ctx.beginPath();ctx.ellipse(x,y-1,14,3.7,0,0,Math.PI*2);ctx.fill();
  }
  ctx.restore();return;
 }
 ctx.save();
 if(wet){ctx.beginPath();ctx.rect(x-size/2,y-size,size,size+1);ctx.clip()}
 paintPose((...args)=>ctx.drawImage(...args),x,y+depth);ctx.restore();
 if(wet){const pulse=(time/(hero.moving?800:1600))%1;ctx.strokeStyle='rgba(195,249,255,'+(.7*(1-pulse))+')';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(x,y,14+17*pulse,5+7*pulse,0,0,Math.PI*2);ctx.stroke()}
 if(healPulse>0){
  const rise=1-healPulse/.85;ctx.globalAlpha=Math.min(1,healPulse*4);ctx.font='bold 22px Tahoma';ctx.textAlign='center';
  ctx.strokeStyle='#153d36';ctx.lineWidth=3;ctx.fillStyle='#9dffbc';const yMark=y-size*.76+depth-rise*24;
  ctx.strokeText('✚',x,yMark);ctx.fillText('✚',x,yMark);
 }
 ctx.restore();
}
let terrainEditor=null;
const dungeonAudioThemes=['','mine','desert','jungle','snow','castle','deepMine','lava'];
const dungeonAudioSurfaces={desert:'forest',jungle:'leaves',snow:'forest',castle:'hall'};
const dungeonAudioSurfaceY=.64;
const dungeonWaterAudio=walkAudioCatalog.countryWater;
const regionalVoices=WalkClimate.voiceActors();
const dungeonAudio=WalkAudio.create({kind:'dungeon',iosAudio:true,
 beastSources:()=>regionalVoices(room?.patrols||[],unitsPerPixel*(room?.scale||1)),
 toggleHost:regionalPlan?document.querySelector('#dungeonSoundSettings'):null,
 waterSrc:dungeonWaterAudio.ambience,steps:{water:dungeonWaterAudio.steps}});
const audioWaterDirections=Array.from({length:12},(_,i)=>{
 const angle=i*Math.PI/6;
 return [Math.cos(angle),Math.sin(angle)/dungeonAudioSurfaceY];
});
let audioRoom,nextWaterProbe=0,audioWaterDistance=Infinity,audioFallDistance=Infinity;
function probeWaterDistance(scale){
 audioFallDistance=Infinity;
 if(room?.regionalInterior)return Infinity;
 const spring=room?.well||(!room?well:null);
 let near=spring?WalkAudio.distance(hero,[{...spring,radius:spring.rx||12}])*scale:Infinity;
 for(const fall of (room&&!room.mineField?room.falls:falls)||[]){
  audioFallDistance=Math.min(audioFallDistance,WalkAudio.distance(hero,[{...fall,radius:fall.w*.35}])*scale);
 }
 near=Math.min(near,audioFallDistance);
 // Reuse the movement water geometry, including the level of bridges and landings.
 for(let dist=64;dist<440&&dist<near;dist+=64){
  if(audioWaterDirections.some(([x,y])=>depthAt(hero.x+x*dist/scale,hero.y+y*dist/scale,hero.under)>0))return dist;
 }
 return near;
}
function tickDungeonAudio(dt,t,blocked){
 const scale=unitsPerPixel*(room?.scale||1);
 const source=room?.plan?.source??(room?.regionalInterior?atlasDoor?.room?.plan?.source:null)??1;
 const music=dungeonAudioThemes[source]||'mine';
 const wet=!blocked&&heroIsWet();
 if(!blocked&&(audioRoom!==room||t>=nextWaterProbe)){
  audioRoom=room;nextWaterProbe=t+150;audioWaterDistance=probeWaterDistance(scale);
 }
 const climate=room?.regionalInterior?'':source===1?'fireflies':source===5?'butterflies':WalkClimate.themes[music];
 dungeonAudio.tick(dt,{music,climate,position:{x:hero.x*scale,y:hero.y*scale},
  moving:hero.moving,running:hero.running,blocked,
  surface:wet?'water':room?.regionalInterior?'stone':dungeonAudioSurfaces[music]||'stone',
  waterfallDistance:audioFallDistance,waterDistance:wet?0:audioWaterDistance});
}
function dungeonAudioBlocked(){return regionalDefeated||panel.open||questJournal.open||!!activeFight||!!regionalParty?.fighting||!!dungeonHud?.paused||!!terrainEditor?.active;}
function frame(t){const dt=Math.min((t-last)/1000,.05);last=t;if(terrainEditor?.active)terrainEditor.paint(t);else if(!dungeonAudioBlocked()){update(dt);draw(t)}else if(!regionalDefeated&&!activeFight&&!regionalParty?.fighting)stepFieldTraps(false);tickDungeonAudio(dt,t,dungeonAudioBlocked());if(t>hintUntil&&document.querySelector('#hint').textContent)document.querySelector('#hint').textContent='';requestAnimationFrame(frame)}
function aim(e){const r=pad.getBoundingClientRect(),x=(e.clientX-r.left-r.width/2)/(r.width*.40),y=(e.clientY-r.top-r.height/2)/(r.height*.40),len=Math.max(1,Math.hypot(x,y)),travel=regionalPlan?r.width*.28:27;dx=x/len;dy=y/len;pad.firstElementChild.style.transform='translate('+dx*travel+'px,'+dy*travel+'px)'}
pad.onpointerdown=e=>{if(stick!==null)return;stick=e.pointerId;pad.setPointerCapture(stick);aim(e)};
pad.onpointermove=e=>{if(stick===e.pointerId)aim(e)};
pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=e=>{if(stick===e.pointerId)resetInput()};
addEventListener('keydown',e=>{const key=e.key.toLowerCase();if(panel.open||questJournal.open||activeFight||dungeonHud?.paused||terrainEditor?.active)return;if(['w','a','s','d','shift','arrowup','arrowdown','arrowleft','arrowright'].includes(key)){e.preventDefault();keys.add(key)}else if(key==='m'&&!e.repeat)showMap();else if(key==='e'&&!e.repeat&&!action.hidden)interact()});
addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));addEventListener('blur',resetInput);document.addEventListener('visibilitychange',resetInput);
addEventListener('resize',resize);resize();
const sceneArt={...sources,...window.mineSceneArt,
 ...(regionalPlan?{warpDormant:'mine-scene/warp-pad-dormant.webp',warpActive:'mine-scene/warp-pad-active.webp'}:{}),
 ...(dressedPreview||junglePreview||jungleTerrain||regionalPlan===regionalDungeonPlans.pana?{...desertDressedArt,jungleDragon:mineJungleArt.jungleDragon,
  jungleTerrainMap:jungleTerrainArt.overview,groveRoots:'floor-3-jungle-detail/secret-grove-roots.webp',
  rockTorch:'floor-3-jungle-detail/unlit-ground-stake-torch-medium.png'}:{}),
 ...(jungleSample?mineJungleDetailArt:{}),
 ...(snowSample?{snowMap:'floor-4-snow-detail/overview-open-paths.webp'}:{}),
 ...(castleSample?{castleMap:'floor-5-castle-detail/overview-water-access.webp'}:{}),
 ...(deepMineSample?{deepMineMap:'floor-6-deep-mine-detail/'+(deepMineFull?'overview-30.webp':'overview.webp')}:{}),
 ...(volcanoSample?{volcanoMap:'floor-7-volcano-detail/'+(volcanoFull?'overview-30.webp':'overview.webp')}:{}),
 ...(regionalPlan===regionalDungeonPlans.hemant?{snowMap:'floor-4-snow-detail/overview-30.webp',
  deepMineMap:'floor-6-deep-mine-detail/overview-30.webp',castleMap:'floor-5-castle-detail/overview-30.webp',
  volcanoMap:'floor-7-volcano-detail/overview-30.webp'}:{}),
 ...(regionalPlan===regionalDungeonPlans.pana?{regionalDesertMap:'floor-2-desert-prop-scale/overview-redrawn-decorated.jpg'}:{})
};
// A loaded HTMLImageElement is drawable. Some mobile decoders reject decode()
// under memory pressure even for images the browser can display normally.
function loadSceneImage(url){
 return new Promise((resolve,reject)=>{
  const image=new Image();
  if(/^https?:/.test(url))image.crossOrigin='anonymous';
  image.onload=()=>resolve(image);
  image.onerror=()=>reject(new Error('image request failed'));
  image.src=url;
 });
}
async function loadSceneArt(){
 const entries=Object.entries(sceneArt);
 let next=0;
 async function worker(){
  while(next<entries.length){
   const [key,source]=entries[next++];
   const primary=window.mineStartupImages?.[source]||source;
   const fallback=typeof regionalMedia==='undefined'?source:regionalMedia[source]||source;
   let loaded=false;
   for(const url of new Set([primary,fallback])){
    try{art[key]=await loadSceneImage(url);loaded=true;break;}catch{}
   }
   if(!loaded&&key!=='walk'&&key!=='run')throw new Error('โหลดภาพ '+key+' ไม่สำเร็จ');
  }
 }
 await Promise.all(Array.from({length:3},worker));
}
if(regionalPlan)document.querySelector('#area').textContent=regionalPlan.name+' · ชั้น 1';
Promise.all([loadSceneArt(),Promise.race([actorReady,new Promise(resolve=>setTimeout(resolve,2500))])]).then(async()=>{
 if(!regionalPlan)scene.prepare();
 if(regionalPlan){
  const id=previewOptions.get('room');
  if(id){
   const {enterRegionalParty}=await import('./mine-scene/regional-party.mjs?v=motion-126-r1');
   regionalParty=await enterRegionalParty({id,dungeon:previewOptions.get('dungeon'),hud:dungeonHud,onLeave:()=>{if(!regionalDefeated)returnToCountry()},
    eligible:nearRegionalFight,
    onTrap:(floor,id,remaining)=>regionalFloors[floor-1]?.blasts.schedule(id,remaining),
    onOpen:(desc,title)=>{
     resetInput();
     if(!desc.run&&!desc.ready){
      draw(performance.now());hint(title,3);
      const p=room?.guard||room?.patrols?.find(p=>p.slot===desc.contact.patrol)||desc.contact;
      const scale=zoom*(room?.scale||1),width=room?.width||mapWidth,height=room?.height||mapHeight;
      const px=(viewW-Math.min(viewW,width*scale))/2+(p.x-originX)*scale;
      const py=(viewH-Math.min(viewH,height*scale))/2+(p.y-originY)*scale;
      ctx.save();ctx.strokeStyle='#ffe197';ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(px,py,25,9,0,0,Math.PI*2);ctx.stroke();ctx.restore();
     }
     return regionalPlan.floors[desc.floor-1].source;
    },
    onReturn:async(session,result,defeated)=>{
     resetInput();dungeonHud.refresh();
     if(result==='win'&&session.contact.kind==='shadow'){
      const field=regionalFloors[session.floor-1];
      if(field)field.patrols=field.patrols.filter(p=>Number.isInteger(session.contact.patrol)?p.slot!==session.contact.patrol:p!==session.local?.enemy);
     }
     if(defeated||result==='lose'||result==='win'&&hero.hp===0){defeatRegionalDungeon();return;}
     safeUntil=performance.now()+3000;target=null;update(0);
     await regionalParty.refresh();
    },
    onState:state=>regionalFloors.forEach(map=>applyPartyWins(map,state)),
    onError:text=>hint(typeof text==='string'?text:'ยังซิงก์ห้องไม่ได้ · เกมจะลองส่งผลอีกครั้ง',5)});
  }
  enterRegionalFloor(regionalParty?regionalParty.state.unlocked-1:0);
 }
 else if(jungleTerrain||junglePreview)enterJungle();
 else if(jungleSample||snowSample||castleSample||deepMineSample||volcanoSample){
  room=volcanoSample?makeVolcanoPreview(art,volcanoFull):deepMineSample?makeDeepMinePreview(art,deepMineFull):castleSample?makeCastleDetailWalk(art,castleFull):
   snowSample?makeSnowDetailWalk(art,snowFull):makeJungleDetailWalk(art);
  Object.assign(hero,room.spawn);update(0);
 }
 else if(['#desert','#desert-atlas','#desert-healing-oasis','#desert-terrain'].includes(location.hash))startDesertPreview();
 else visit(location.hash.slice(1));
 if((room?.terrainOnly||room?.terrainAuthor)&&previewOptions.get('edit')==='1')
  terrainEditor=createTerrainEditor(room,hero,previewOptions.get('props')==='1');
 actorReady.then(()=>{if(!walker3D)hint('โหลดตัวละคร 3D ไม่สำเร็จ · ใช้ภาพผู้ผนึกสำรอง',7)});
 hint('ลากจอยเพื่อเดิน · บนคอมใช้ WASD หรือลูกศร กด Shift เพื่อวิ่ง',7);requestAnimationFrame(frame);
}).catch(error=>{
 console.error('Dungeon startup failed',error);
 document.querySelector('#stats').textContent=error.message?.startsWith('โหลดภาพ ')?error.message:'เปิดฉากเดินไม่สำเร็จ';
 document.querySelector('.controls').hidden=true;
 const retry=document.querySelector('#retryScene');
 retry.hidden=false;
 retry.onclick=()=>location.reload();
});

// These views keep the buttons created by showAtlasTour and openQuestJournal.
// Only discovered pads and discovered quests are provided by those renderers.
function dungeonLabel(th,en,zh){
 return ({en,zh,cn:zh}[window.SoulbeastLocale?.get?.()||document.documentElement.lang]||th);
}
function dungeonNode(tag,cls,name){
 const element=document.createElement(tag);
 element.className=cls;
 if(name!=null)element.textContent=name;
 return element;
}
function dungeonMapKey(map,tour){
 const t=dungeonLabel,key=document.getElementById('mapKey');
 key.replaceChildren();
 const mark=(color,label)=>{
  const item=dungeonNode('span','legend-mark',label);
  item.style.setProperty('--mark',color);
  key.append(item);
 };
 mark('#fff',t('คุณ','You','自己'));
 mark('#dc775d',t('ค่ายโจร','Bandits','山贼'));
 mark('#a9b8ad',t('ชนะแล้ว','Defeated','已击败'));
 mark('#efa44d',t('หีบ','Chest','宝箱'));
 mark('#f6d789',t('บอส','Boss','首领'));
 if(map.secretSite){
  mark('#ca9ef8',t('ห้องลับ','Secret','密室'));
  mark('#a6f069',t('เควส','Quest','任务'));
 }
 if(map.previous)mark('#83c9df',t('ชั้นก่อน','Previous floor','上一层'));
 if(map.waterExits?.length)mark('#63dfdc',t('ขึ้นฝั่ง','Shore','上岸'));
 tour.classList.add('warp-grid');
 const n=tour.childElementCount;
 const heading=dungeonNode('div','warp-heading');
 heading.append(dungeonNode('b','',t('แท่นวาร์ป','Warp pads','传送台')),dungeonNode('strong','',n+' / 6'));
 tour.prepend(heading);
 if(n<6)tour.append(dungeonNode('small','warp-tip',t('เดินผ่านแท่นเพื่อเปิดจุดวาร์ปในรอบนี้','Walk over a pad to unlock it for this run.','踩过传送台即可在本轮解锁。')));
}

function dungeonQuestPages(details,giver){
 const t=dungeonLabel,panels=Array.from(details.querySelectorAll('section[data-source]'));
 const wallet=details.querySelector('.quest-wallet');
 const journal=details.closest('#questJournal');
 journal.classList.toggle('quest-speaker',giver);
 journal.classList.toggle('quest-list-empty',!panels.length);
 if(wallet)details.prepend(wallet);
 if(!panels.length){
  details.querySelector(':scope > p').classList.add('no-dungeon-quest');
  return;
 }
 for(const panel of panels){
  panel.className='dungeon-objective';
  const action=panel.querySelector('button'),reward=panel.querySelector('p:last-of-type');
  reward.classList.add('quest-prize');
  const title=panel.querySelector('h2');
  const top=dungeonNode('div','objective-head');
  top.append(title);
  if(action)top.append(action);
  panel.prepend(top);
 }
 if(giver)return;
 const nav=dungeonNode('nav','journal-pages');
 nav.setAttribute('aria-label',t('เลือกเควส','Select quest','选择任务'));
 const back=dungeonNode('button','','‹'),forward=dungeonNode('button','','›');
 back.setAttribute('aria-label',t('เควสก่อนหน้า','Previous quest','上一个任务'));
 forward.setAttribute('aria-label',t('เควสถัดไป','Next quest','下一个任务'));
 const counter=dungeonNode('span','');
 counter.setAttribute('aria-live','polite');
 let index=0;
 function show(i){
  index=Math.max(0,Math.min(i,panels.length-1));
  panels.forEach((p,j)=>{p.hidden=index!==j});
  const current=panels[index];
  details.dataset.selectedQuest=current.dataset.source;
  counter.textContent=t('หน้า ','Page ','第 ')+(index+1)+' / '+panels.length;
  back.disabled=!index;
  forward.disabled=index===panels.length-1;
  current.scrollTop=0;
 }
 back.onclick=()=>show(index-1);
 forward.onclick=()=>show(index+1);
 if(panels.length>1){
  nav.append(back,counter,forward);
  details.append(nav);
 }
 show(panels.findIndex(p=>p.dataset.source===details.dataset.selectedQuest));
}
