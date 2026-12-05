'use strict';

const castlePreviewTrails=[
 // The east gate and the loop along the south shore.
 [24,[[1444,735],[1412,710],[1384,690],[1360,665],[1344,641]]],
 [25,[[1344,641],[1304,636],[1261,641],[1221,650],[1174,657],[1128,671],[1088,686],[1052,704],
  [1022,721],[987,731],[942,733],[897,734],[850,738],[801,738],[754,742],[700,743],[651,742],
  [602,738],[553,728],[507,711],[461,699],[412,688],[367,677],[326,660],[300,638],[286,613],
  [285,584],[298,555],[319,530],[344,515]]],
 [24,[[1344,641],[1361,610],[1380,571],[1399,536],[1418,510],[1418,491],[1400,466],
  [1376,445],[1348,426],[1327,417]]],
 // The west road, its castle terrace and the paved east bridge.
 [24,[[344,515],[319,492],[283,475],[242,461],[200,445],[163,428],[137,406],
  [128,382],[118,363],[98,349],[88,329],[91,309],[116,288],[154,274],[189,268],[233,269],[276,269],[319,271],[365,271],[413,271]]],
 [25,[[344,515],[396,513],[437,503],[475,483],[507,461],[546,445],[591,436],[640,426],
  [683,409],[729,394],[783,376],[835,365],[877,367],[926,373],[973,380],[1016,386],[1062,393],
  [1111,398],[1162,403],[1208,410],[1253,415],[1292,422],[1327,417]]],
 [25,[[1327,417],[1337,394],[1352,371],[1380,352],[1422,340],[1465,333],[1511,328],[1544,318],
  [1559,304],[1566,289],[1557,268],[1538,250],[1510,230],[1479,214],[1448,210],[1413,200],
  [1374,190],[1333,181],[1292,176],[1260,167],[1237,154],[1213,142],[1190,135],[1154,142],[1128,155],
  [1108,180],[1095,209],[1088,243],[1088,274],[1076,299],[1051,313],[1014,323],[974,331],[931,345],[894,357],[877,367]]],
 // Stairs between the rose plaza, the bridge road and the lakeside promenade.
 [36,[[775,376],[750,359],[738,342],[719,325],[696,313]]],
 [36,[[617,433],[635,458],[656,482],[676,505],[693,520]]],
 [18,[[693,520],[713,529],[749,532],
  [786,540],[828,550],[863,557],[898,562],[943,564],[984,574],[1027,585],
  [1053,598],[1075,613],[1084,637],[1066,662],[1043,687],[1022,721]]],
 [22,[[481,285],[493,260],[489,230],[528,197],[568,176],[611,155],[643,151],[670,148]]],
 // The empty pads left for later camp and treasure placement.
 [20,[[189,270],[169,252],[147,237],[139,220],[147,208],[172,195],[182,180],[157,164],[126,155]]],
 [18,[[1479,214],[1495,198],[1500,182],[1490,166],[1468,151],[1478,137],[1509,128]]],
 [19,[[300,638],[269,660],[246,677],[241,697],[260,718],[264,736],[245,752],[210,766],[164,757]]],
 [19,[[1221,650],[1246,670],[1255,689],[1245,709],[1238,727],[1251,748],[1219,778],[1181,787]]],
 [18,[[1076,299],[1124,301],[1165,298],[1190,283],[1200,261],[1224,246],[1264,235]]],
 [19,[[801,738],[777,752],[752,773],[736,797],[740,820],[768,842],[807,846],[835,831]]],
 [17,[[1418,510],[1444,519],[1487,516],[1520,506],[1548,491],[1580,481]]],
 [16,[[200,445],[225,432],[256,423],[277,418]]]
];

const castleCourt=[[345,250],[391,224],[450,223],[495,224],[536,194],[574,170],[630,165],
 [694,178],[746,177],[814,177],[886,190],[895,218],[866,244],[841,283],[804,297],
 [751,300],[710,319],[662,325],[614,319],[568,311],[528,300],[480,292],[424,279],[375,282],[344,270]];
const castleLowerLake=[[361,660],[408,626],[460,590],[521,562],[604,546],[672,541],[724,542],
 [776,551],[833,562],[899,573],[954,572],[997,584],[1042,598],[1068,621],[1070,646],
 [1049,673],[1008,703],[972,714],[925,716],[868,718],[808,720],[750,726],[690,725],
 [626,728],[576,720],[523,703],[476,689],[428,678],[389,672]];
const castleFallsBasin=[[782,475],[846,453],[884,461],[915,469],[959,476],[1007,481],[1051,488],
 [1109,496],[1160,502],[1217,516],[1268,523],[1301,535],[1342,550],[1367,557],[1340,603],
 [1315,616],[1262,622],[1206,632],[1167,620],[1132,598],[1093,580],[1047,565],[1001,558],
 [952,544],[893,534],[830,523],[780,516]];
const castleFallsWalkWater=[[807,503],[856,493],[906,495],[954,500],[1003,503],[1050,510],
 [1104,516],[1162,522],[1214,527],[1259,533],[1287,553],[1317,563],[1352,570],
 [1337,605],[1313,620],[1272,627],[1236,629],[1205,628],[1169,616],[1130,599],
 [1094,578],[1046,564],[1000,558],[951,543],[897,533],[843,521],[798,514]];
const castleWaterEntries=[
 {name:'บันไดลงแอ่งคูปราสาท',path:[[1097,634],[1085,635],[1072,639],[1061,645],[1049,651],[1037,657]],width:24,wetAt:.65},
 {name:'บันไดลงแอ่งน้ำตก',path:[[1251,642],[1249,632],[1246,622],[1242,612],[1238,602],[1232,591]],width:27,wetAt:.57}
];
const castleFall=[[[1334,488],[1309,555],16,[[1308,484],[1347,474],[1355,488],[1343,519],
 [1329,552],[1315,561],[1291,557],[1290,541],[1302,515]]]];
const castleIslands=[[577,626,137,36]];

function castleTerrainSites(){
 const campLocations=[
  [126,155,'ค่ายสวนกุหลาบตะวันตกเฉียงเหนือ'],[1509,128,'ค่ายลานผาตะวันออกเฉียงเหนือ'],
  [164,746,'ค่ายป่ากุหลาบตะวันตกเฉียงใต้'],[1181,781,'ค่ายริมคูปราสาทตะวันออกเฉียงใต้']
 ];
 const camps=campLocations.map(([x,y,name],i)=>({x,y,name,camp:i+1,floor:5}));
 const chests=[
  [1264,235,1264,241,'หีบลานผาตะวันออก'],[276,429,270,431,'หีบข้างซุ้มกุหลาบตะวันตก'],
  [835,835,830,842,'หีบซุ้มกุหลาบริมคู'],[1580,480,1573,484,'หีบซุ้มหินฝั่งน้ำตก'],
  [644,131,640,136,'หีบซากระเบียงเหนือ']
 ].map(([x,y,ax,ay,name])=>({x,y,name,kind:'atlasChest',approach:{x:ax,y:ay}}));
 const props=[
  ...camps.map(({x,y})=>({key:'camp',x,y:y+8,w:76,baseOutline:mineCampBaseOutline})),
  ...chests.map(({x,y})=>({key:'campChest',x,y,w:20,foot:[5.4,3]}))
 ];
 return {camps,chests,props,interactions:[...camps,...chests]};
}

function drawCastleSpringEntry(c,well,view){
 if(well.x+9<view.x||well.x-9>view.x+view.w||well.y+26<view.y||well.y>view.y+view.h)return;
 c.save();c.translate(well.x,well.y);
 const stone=c.createLinearGradient(-8,13,9,24);
 stone.addColorStop(0,'#d6b5b5');stone.addColorStop(.56,'#b68d99');stone.addColorStop(1,'#947287');
 const slabs=[
  [[-6,12],[5.5,11.5],[7,15.6],[-6.8,16.2]],
  [[-6.8,16],[7,15.5],[7.2,19.8],[-7.7,20.1]],
  [[-7.7,19.9],[7.2,19.6],[8.6,23.4],[6.7,24.5],[-6.5,24.7],[-8.6,23.7]]
 ];
 for(const slab of slabs){
  const surface=desertTerrainPath(slab);
  c.fillStyle='#5a4659';c.save();c.translate(0,1.1);c.fill(surface);c.restore();
  c.fillStyle=stone;c.fill(surface);
  c.strokeStyle='#896d80';c.lineWidth=.28;c.stroke(surface);
 }
 c.restore();
}

function makeCastleDetailWalk(art,full=false){
 const width=1672,height=942,preview=art.castleMap,tileW=width/2,tileH=height/2;
 const context=()=>Object.assign(document.createElement('canvas'),{width,height}).getContext('2d',{willReadFrequently:true});
 const land=context();land.lineJoin=land.lineCap='round';
 for(const [span,points] of castlePreviewTrails){land.lineWidth=span;land.stroke(mineTrailCurve(points))}
 land.fill(mineShoreline(castleCourt));
 for(const [x,y,rx,ry] of [[126,155,56,24],[1509,128,53,21],[164,746,60,26],[1181,781,53,22],
  [1264,235,37,16],[831,834,40,16],[1580,481,30,14],[277,419,23,10],[644,131,39,17],[1082,635,16,12]]){
  land.beginPath();land.ellipse(x,y,rx,ry,0,0,Math.PI*2);land.fill();
 }
 land.globalCompositeOperation='destination-out';
 land.beginPath();land.ellipse(654,270,55,13,0,0,Math.PI*2);land.fill();
 const ground=land.getImageData(0,0,width,height).data;
 const stairs=context();stairs.lineCap=stairs.lineJoin='round';
 for(const {path,width} of castleWaterEntries){stairs.lineWidth=width;stairs.stroke(mineTrailCurve(path))}
 const steps=stairs.getImageData(0,0,width,height).data;
 const pool=context();pool.fill(mineShoreline(castleLowerLake));pool.fill(mineShoreline(castleFallsWalkWater));
 pool.globalCompositeOperation='destination-out';
 for(const [x,y,rx,ry] of castleIslands){pool.beginPath();pool.ellipse(x,y,rx,ry,0,0,Math.PI*2);pool.fill()}
 const water=pool.getImageData(0,0,width,height).data,shore=mineDepthField(water,width,height);
 const inBounds=(x,y)=>x>=0&&y>=0&&x<width&&y<height;
 const alpha=(x,y)=>(Math.floor(y)*width+Math.floor(x))*4+3;
 const atStairs=(x,y)=>inBounds(x,y)&&steps[alpha(x,y)]>=128;
 const sites=full?castleTerrainSites():{camps:[],chests:[],props:[],interactions:[]};
 const well=full?{x:730,y:220,rx:16,ry:7,tilt:0,level:'road',name:'บ่อแช่ฟื้นพลัง · ลานกุหลาบ',
  landmark:true,approach:{x:730,y:250}}:null;
 // The basin replaces the blocked center of the rose ring. Its south entry joins the plaza.
 const wellAccess=well?{kind:'add',level:'road',points:[
  [709,229],[709,216],[715,211],[744,211],[751,216],[751,229],[736,232],[736,246],[724,246],[724,232]
 ]}:null;
 const blockedByProp=mineCollisionIndex(sites.props,art);
 let relief=null;
 const navigation=createTerrainNavigation({width,height,
  baseOpen(x,y,level,useDefaultPaths){
   if(level!=='road'||!inBounds(x,y))return false;
   const i=alpha(x,y);
   return steps[i]>=128||water[i]>=128||(useDefaultPaths&&ground[i]>=128);
  },
  clearOfProps:(x,y,level)=>!relief?.inFoot(x,y)&&(level!=='road'||!blockedByProp(x,y))
 });
 function setTerrainEdits(edits){
  relief=desertTerrainRelief(edits.rocks);
  navigation.setNavigationEdits(wellAccess?{...edits,zones:[...edits.zones,wellAccess]}:edits);
 }
 function springDepth(x,y,level='road'){
  if(!well||level!==well.level)return 0;
  return Math.max(0,1-((x-well.x)/well.rx)**2-((y-well.y)/well.ry)**2);
 }
 function depth(x,y,level='road'){
  if(!inBounds(x,y)||level==='upper')return 0;
  const spring=springDepth(x,y,level);
  if(spring>0)return .42*spring;
  const i=alpha(x,y);
  if(level==='road'&&steps[i]>=128){
   const {path,wetAt}=castleWaterEntries[x<1152?0:1];
   const [ax,ay]=path[0],[bx,by]=path.at(-1),dx=bx-ax,dy=by-ay;
   const progress=((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy);
   const submersion=Math.max(0,Math.min(1,(progress-wetAt)/(1-wetAt)));
   return submersion*.72*Math.pow(Math.max(.018,shore(x,y)),.85);
  }
  return water[i]>=128&&(level!=='road'||ground[i]<128) ? .72*Math.pow(Math.max(.018,shore(x,y)),.85) : 0;
 }
 function step(actor,x,y){
  const level=actor.atlasLevel||'road';
  if(level==='road'&&!atStairs(x,y)&&!atStairs(actor.x,actor.y)&&
     !springDepth(x,y)&&!springDepth(actor.x,actor.y)&&
     Boolean(depth(x,y))!==Boolean(depth(actor.x,actor.y))&&navigation.walkable(x,y,level))return;
  navigation.step(actor,x,y);
 }
 const waterExits=castleWaterEntries.map(({path:[[x,y]],name})=>({x,y,name}));
 const stops=[
  [1412,710,'ทางเข้าฝั่งตะวันออก'],[413,271,'ลานหน้าปราสาท'],[730,full?250:220,'ลานกุหลาบ'],
  [1030,388,'สะพานหินข้ามคูปราสาท'],[1417,506,'ทางเดินข้างน้ำตก'],
  [1187,135,'ทางโค้งบนหน้าผา'],[126,155,'ลานตะวันตกเฉียงเหนือ'],[1509,128,'ลานตะวันออกเฉียงเหนือ'],
  [164,746,'ลานตะวันตกเฉียงใต้'],[1181,781,'ลานตะวันออกเฉียงใต้'],[835,831,'ซุ้มกุหลาบริมคู']
 ].map(([x,y,name])=>({x,y,name}));
 if(well)stops.push(well);
 function fourTileGround(){
  const tiles=['nw','ne','sw','se-water-access'].map((key,i)=>{
   const image=new Image();image.src='floor-5-castle-detail/'+key+'.webp';
   return {x:i%2*tileW,y:Math.floor(i/2)*tileH,image};
  });
  const paintTiles=makeFourTilePainter(tiles,tileW,tileH);
  return {drawGround(c,view){c.drawImage(preview,0,0,width,height);paintTiles(c,view)},
   get loadedTileCount(){return tiles.filter(({image})=>image.naturalWidth).length}};
 }
 const artMap=full?createTerrainTileRenderer(preview,[0,279,557,836,1115,1393,1672],
  [0,188,377,565,754,942],'floor-5-castle-detail/'):fourTileGround();
 const drawWater=makeDungeonWaterEffects(art,[castleLowerLake,castleFallsBasin],castleIslands,castleFall);
 const terrainAuthor=full?{floor:5,title:'แก้แผนที่ปราสาทแวมไพร์รัตติกาล',storageKey:'soulbeast-castle-terrain-editor-v2',
  defaults:castleAuthoredTerrain,
  levels:{road:'ทางเดิน ลาน และน้ำ',lower:'ทางชั้นล่าง',upper:'ทางสูงและสะพาน'}}:null;
 if(terrainAuthor)setTerrainEdits(terrainAuthor.defaults);
 return {name:'ชั้น 5 · ปราสาทแวมไพร์รัตติกาล',castleSample:true,castleFull:full,atlas:true,scale:.9,width,height,preview,
  spawn:{...stops[0],atlasLevel:'road',under:false},stops,waterExits,well,falls:[],...sites,
  drawGround(c,view){artMap.drawGround(c,view);if(well)drawCastleSpringEntry(c,well,view)},
  drawWater,depth,step,healing:(x,y,level)=>springDepth(x,y,level)>0,terrainAuthor,setTerrainEdits,
  walkable:navigation.walkable,navigationMask:navigation.navigationMask,inspectLink:navigation.inspectLink,
  get relief(){return relief},
  get loadedTileCount(){return artMap.loadedTileCount}
 };
}
