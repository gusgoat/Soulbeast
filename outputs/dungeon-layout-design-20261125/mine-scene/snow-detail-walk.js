'use strict';

const snowPreviewTrails=[
 // The west and east lake roads and the lower entry share the same forecourt.
 [23,[[811,939],[811,923],[819,906],[819,878]]],
 [23,[[819,906],[763,897],[716,891],[686,882],[658,866],[637,855],[601,850],[552,852],
  [506,851],[459,841],[410,823],[366,794],[342,765],[328,737],[316,710]]],
 [22,[[819,906],[868,898],[918,896],[953,885],[987,865],[1028,855],[1072,854],[1134,857],
  [1196,860],[1242,860],[1280,849],[1325,836],[1365,827],[1409,815],[1453,802],[1499,790],
  [1546,773],[1582,752],[1608,725],[1616,699],[1610,673],[1590,647],[1565,627],[1525,607],
  [1485,590],[1441,577],[1392,558]]],
 [22,[[316,710],[265,714],[214,704],[166,690],[119,674],[83,652],[62,624],[65,598],[88,573],
  [121,552],[164,534],[211,519],[253,509],[283,498],[324,500],[365,514],[399,525],[431,539]]],
 [20,[[316,710],[345,687],[378,668],[423,651],[455,625],[471,602],[463,575],[452,553],[431,539]]],
 [20,[[283,498],[276,471],[251,444],[220,430],[173,414],[121,401],[85,372],[75,343],[88,318],
  [123,300],[159,287],[201,279],[239,281],[278,303],[317,312],[363,319],[406,333],[448,352],
  [481,362],[518,374],[550,386],[582,403],[608,427],[617,449],[602,468],[570,482],[536,491],
  [489,500],[455,515],[431,539]]],
 [19,[[239,281],[253,259],[281,239],[311,219],[347,214],[393,210],[433,208],[483,208],[534,213],
  [577,207],[620,198],[668,190],[719,182],[765,186],[803,194],[847,191],[896,183],[941,171],
  [983,154],[1023,130],[1056,114],[1090,104],[1132,101],[1174,103],[1216,114],[1249,125],
  [1274,139],[1264,155],[1231,170],[1204,187],[1194,199],[1219,209],[1262,214],[1316,219],
  [1369,229],[1418,240],[1465,250],[1508,262],[1538,277],[1544,294],[1518,310],[1475,323],
  [1435,334],[1389,348],[1350,359],[1322,373],[1315,382],[1348,397],[1395,407],[1437,424],
  [1469,444],[1481,466],[1462,485],[1428,500],[1400,517],[1382,537],[1392,558]]],
 [19,[[471,621],[514,622],[555,607],[598,598],[643,590],[688,589],[728,591],[765,600],[807,614],
  [847,620],[882,618],[922,612],[958,603],[995,589],[1027,576],[1062,564],[1094,556],[1130,557],
  [1164,566],[1200,576],[1244,582],[1286,584],[1329,582],[1368,571],[1392,558]]],
 // Empty landings for the props that will be added later.
 [15,[[311,219],[286,200],[251,189],[226,176],[206,164],[226,149],[260,137],[281,118],
  [266,103],[233,88],[194,83],[159,91],[131,103]]],
 [15,[[427,207],[448,197],[459,181],[450,168],[432,155],[443,148],[457,143]]],
 [14,[[182,415],[195,403],[209,395],[213,389]]],
 [15,[[281,713],[255,694],[232,677],[224,663],[240,650],[263,637],[246,622],[209,620]]],
 [17,[[1443,247],[1465,232],[1506,219],[1510,205]]],
 [13,[[1518,267],[1497,270],[1479,290],[1466,309],[1458,329]]],
 [15,[[1322,373],[1312,352],[1294,335],[1288,323],[1309,306],[1294,299],[1266,290],[1235,290]]],
 [15,[[1480,467],[1515,454],[1546,443],[1578,433]]],
 [15,[[1280,849],[1290,824],[1283,805],[1264,789],[1255,779]]],
 [17,[[1379,816],[1420,807],[1452,788],[1466,766],[1457,746],[1428,733],[1399,721],[1372,708]]]
];

const snowLakeStairs=[
 {name:'บันไดลงทะเลสาบฝั่งตะวันตก',path:[[849,618],[853,628],[861,638],[868,647],[877,658],[885,669],[895,680],[903,691]],width:17,wetAt:.73},
 {name:'บันไดลงทะเลสาบฝั่งตะวันออก',path:[[1352,576],[1352,590],[1340,603],[1331,615],[1319,628],[1304,641],[1291,653],[1279,663],[1267,682]],width:18,wetAt:.68}
];
const snowLakeOutline=[
 [493,740],[511,731],[540,719],[575,709],[611,702],[648,697],[695,696],[728,694],
 [768,687],[799,683],[827,680],[850,677],[872,676],[892,679],[911,670],
 [951,661],[983,651],[1018,644],[1046,637],[1070,625],[1096,621],[1119,622],
 [1140,629],[1170,639],[1202,645],[1235,652],[1264,660],[1278,659],[1294,668],[1319,679],[1332,681],
 [1344,693],[1326,710],[1314,724],[1294,733],[1277,727],[1261,714],[1245,721],
 [1226,739],[1200,759],[1184,776],[1164,784],[1171,802],[1211,794],[1245,795],
 [1266,805],[1273,818],[1253,830],[1209,835],[1169,832],[1114,833],[1077,831],
 [1040,833],[1001,822],[965,820],[943,818],[923,807],[900,796],[875,781],
 [848,773],[824,762],[797,754],[771,754],[748,742],[719,758],[688,765],
 [660,776],[645,779],[613,783],[587,783],[550,786],[529,781],[508,773],[496,758]
];

// Exposed water above the bridge, for the water and waterfall effects.
const snowBridgePool=[
 [828,551],[865,551],[898,545],[931,542],[969,537],[1010,537],[1050,538],
 [1090,538],[1124,539],[1150,540],[1163,544],[1157,550],[1130,545],
 [1104,543],[1080,546],[1056,552],[1031,562],[1005,572],[975,580],
 [939,586],[903,593],[867,600],[838,599],[819,586],[807,571],[806,560]
];
const snowWaterfalls=[
 [[410,236],[411,283],13,[[393,233],[432,234],[440,242],[435,270],[425,285],[398,287],[393,268]]],
 [[591,235],[608,277],10,[[575,231],[607,234],[617,246],[620,265],[623,279],[599,284],[585,275],[586,249]]],
 [[983,415],[999,531],29,[[945,413],[976,417],[1009,421],[1041,433],[1044,502],[1039,531],[1008,539],[968,533],[951,514]]],
 [[1063,422],[1066,533],20,[[1038,424],[1072,423],[1094,418],[1085,443],[1086,490],[1084,525],[1070,540],[1040,531],[1042,501]]],
 [[1148,428],[1129,536],18,[[1133,428],[1171,418],[1165,456],[1152,480],[1145,514],[1140,536],[1101,540],[1111,519],[1117,480]]]
];
function prepareSnowTerrainDraft(draft){
 if(draft.snowUnderpass!==true)return draft;
 // Remove the retired underpass from drafts saved by the previous editor.
 const {snowUnderpass,zones,...restored}=draft;
 restored.zones=zones.filter(zone=>{
  if(zone.level!=='lower'&&zone.to!=='lower')return true;
  const xs=zone.points.map(([x])=>x),ys=zone.points.map(([,y])=>y);
  return Math.max(...xs)<805||Math.min(...xs)>1165||Math.max(...ys)<514||Math.min(...ys)>653;
 });
 return restored;
}

function snowTerrainSites(){
 const campLocations=[
  [163,112,'ค่ายลานหิมะเหนือ'],[1235,290,'ค่ายผาน้ำแข็งตะวันออก'],
  [208,619,'ค่ายหุบหิมะตะวันตก'],[1450,697,'ค่ายริมทะเลสาบ']
 ];
 // Follow the palisade footprint. The interaction point sits just outside its gate.
 const camps=campLocations.map(([x,y,name],i)=>({x,y:y-15,name,camp:i+1,floor:4}));
 const chests=[
  [440,149,'หีบถ้ำธารน้ำแข็งเหนือ'],[214,389,'หีบโพรงหิมะตะวันตก'],
  [1578,431,'หีบถ้ำน้ำแข็งตะวันออก'],[1255,779,'หีบถ้ำริมทะเลสาบ'],
  [785,601,'หีบริมทางก่อนสะพานหิน']
 ].map(([x,y,name])=>({x,y,name,level:'road',kind:'atlasChest',approach:{x,y:y+4}}));
 const props=[
  ...campLocations.map(([x,y])=>({key:'camp',x,y:y-7,w:76,baseOutline:mineCampBaseOutline})),
  ...chests.map(({x,y,level})=>({key:'campChest',x,y,level,w:20,foot:[5.4,3]}))
 ];
 return {camps,chests,props,interactions:[...camps,...chests]};
}

function makeSnowDetailWalk(art,full=false){
 const width=1672,height=942,tileW=width/2,tileH=height/2,preview=art.snowMap;
 const field=Object.assign(document.createElement('canvas'),{width,height});
 const pen=field.getContext('2d',{willReadFrequently:true});
 pen.lineJoin=pen.lineCap='round';
 for(const [span,points] of snowPreviewTrails){
  pen.lineWidth=span;pen.stroke(mineTrailCurve(points));
 }
 for(const [x,y,rx,ry] of [[819,903,28,11],[163,112,39,17],[208,619,32,16],
  [1235,290,42,16],[1390,699,39,16],[1509,210,52,14],[214,389,17,8],[1578,431,18,8]]){
  pen.beginPath();pen.ellipse(x,y,rx,ry,0,0,Math.PI*2);pen.fill();
 }
 const stairs=Object.assign(document.createElement('canvas'),{width,height}).getContext('2d',{willReadFrequently:true});
 stairs.lineCap=stairs.lineJoin='round';
 for(const {path,width} of snowLakeStairs){
  stairs.lineWidth=width;stairs.stroke(mineTrailCurve(path));
 }
 const steps=stairs.getImageData(0,0,width,height).data;
 const ground=pen.getImageData(0,0,width,height).data;
 const water=Object.assign(document.createElement('canvas'),{width,height}).getContext('2d',{willReadFrequently:true});
 water.fill(mineShoreline(snowLakeOutline));
 const lakeRocks=[[579,761,30,13],[625,774,18,9],[681,767,17,10],[1225,808,13,6]];
 water.globalCompositeOperation='destination-out';
 for(const [x,y,rx,ry] of lakeRocks){
  water.beginPath();water.ellipse(x,y,rx,ry,0,0,Math.PI*2);water.fill();
 }
 const lake=water.getImageData(0,0,width,height).data;
 const shoreDepth=mineDepthField(lake,width,height);
 const inside=(x,y)=>x>=0&&x<width&&y>=0&&y<height;
 const alpha=(x,y)=>(Math.floor(y)*width+Math.floor(x))*4+3;
 const sites=full?snowTerrainSites():{camps:[],chests:[],props:[],interactions:[]};
 const well=full?{x:585,y:824,rx:12,ry:6,tilt:0,level:'road',name:'บ่อแช่ฟื้นพลัง',
  landmark:true,approach:{x:585,y:848}}:null;
 const blocked=new Map(['road','lower'].map(plane=>[plane,mineCollisionIndex(sites.props.filter(p=>(p.level||'road')===plane),art)]));
 let relief=null;
 const navigation=createTerrainNavigation({width,height,
  baseOpen(x,y,plane,useDefaultPaths){
   if(plane!=='road'||!inside(x,y))return false;
   const i=alpha(x,y);
   return steps[i]>=128||lake[i]>=128||(useDefaultPaths&&ground[i]>=128);
  },
  clearOfProps:(x,y,plane)=>!relief?.inFoot(x,y)&&!blocked.get(plane)?.(x,y)
 });
 function setTerrainEdits(edits){
  relief=desertTerrainRelief(edits.rocks);
  navigation.setNavigationEdits(full?prepareSnowTerrainDraft(edits):edits);
 }
 function springDepth(x,y,level='road'){
  if(!well||level!==well.level)return 0;
  return Math.max(0,1-((x-well.x)/well.rx)**2-((y-well.y)/well.ry)**2);
 }
 function depth(x,y,level='road'){
  if(level==='upper'||!inside(x,y))return 0;
  const spring=springDepth(x,y,level);
  if(spring>0)return .42*spring;
  const i=alpha(x,y);
  if(lake[i]<128)return 0;
  const natural=.76*Math.pow(Math.max(.018,shoreDepth(x,y)),.85);
  if(level!=='road'||steps[i]<128)return natural;
  const {path,wetAt}=snowLakeStairs[x<1100?0:1];
  const [ax,ay]=path[0],[bx,by]=path.at(-1);
  const dx=bx-ax,dy=by-ay;
  const progress=((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy);
  return natural*Math.max(0,Math.min(1,(progress-wetAt)/(1-wetAt)));
 }
 const stops=[
  [819,903,'จุดเริ่ม · ลานสามทาง'],[812,932,'ทางลงจากขอบล่าง'],[601,850,'ทางฝั่งตะวันตก'],
  [1090,856,'ทางฝั่งตะวันออก'],[200,696,'ทางเลียบทะเลสาบตะวันตก'],[466,602,'แยกริมผา'],
  [1094,556,'สะพานหินเหนือทะเลสาบ'],[829,192,'สะพานไม้เหนือธารน้ำแข็ง'],
  [163,112,'ลานหิมะตะวันตกเฉียงเหนือ'],[1235,290,'ลานหิมะตะวันออกเฉียงเหนือ'],
  [1509,210,'ลานหน้าประตูบอส'],[1390,702,'ลานหิมะตะวันออกเฉียงใต้'],[1055,726,'กลางทะเลสาบ']
 ].map(([x,y,name])=>({x,y,name}));
 if(well)stops.push(well);
 const waterExits=snowLakeStairs.map(({path:[[x,y]],name})=>({x,y,name}));
 function fourTileGround(){
  const tiles=['nw','ne','sw','se'].map((side,i)=>{
   const image=new Image();image.src='floor-4-snow-detail/'+side+'.webp';
   return {x:i%2*tileW,y:Math.floor(i/2)*tileH,image};
  });
  const paintTiles=makeFourTilePainter(tiles,tileW,tileH);
  return {drawGround(c,v){c.drawImage(preview,0,0,width,height);paintTiles(c,v)},
   get loadedTileCount(){return tiles.filter(({image})=>image.naturalWidth).length}};
 }
 const artMap=full?createTerrainTileRenderer(preview,[0,279,557,836,1115,1393,1672],[0,188,377,565,754,942],'floor-4-snow-detail/'):fourTileGround();
 const drawWater=full?makeDungeonWaterEffects(art,[snowLakeOutline,snowBridgePool],lakeRocks,snowWaterfalls):null;
 const terrainAuthor=full?{floor:4,title:'แก้แผนที่หิมะนิรันดร์',storageKey:'soulbeast-snow-terrain-editor-v2',
  defaults:snowAuthoredTerrain,prepareDraft:prepareSnowTerrainDraft,
  levels:{road:'ทางเดิน ลาน และน้ำ',lower:'ทางชั้นล่าง',upper:'ทางสูงและสะพาน'}}:null;
 if(terrainAuthor)setTerrainEdits(terrainAuthor.defaults);
 return {name:'ชั้น 4 · หิมะนิรันดร์'+(full?'':' · ทดลอง 4 ส่วน'),snowSample:true,snowFull:full,atlas:true,scale:.9,width,height,preview,
  spawn:{...stops[0],atlasLevel:'road',under:false},stops,waterExits,well,falls:[],...sites,
  drawGround:artMap.drawGround,drawWater,
  depth,healing:(x,y,level)=>springDepth(x,y,level)>0,surfaceSpeed:()=>1,terrainAuthor,setTerrainEdits,
  walkable:navigation.walkable,step:navigation.step,navigationMask:navigation.navigationMask,inspectLink:navigation.inspectLink,
  get relief(){return relief},
  get loadedTileCount(){return artMap.loadedTileCount}
 };
}
