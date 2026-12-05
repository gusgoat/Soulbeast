'use strict';

const volcanoWalkways=[
 // Mine entrance and the two dry approaches to the central bridge.
 [36,[[120,810],[146,824],[168,819],[200,799],[225,772],[246,741],[258,711],[265,671],[274,643],[291,624],[314,604],[348,592],[393,580],[447,572],[500,575],[556,578],[609,582],[654,595],[708,606],[759,609],[804,605],[847,598],[889,586],[941,584],[981,596],[1014,612],[1046,630]]],
 [34,[[168,819],[207,823],[254,815],[304,801],[345,793],[381,796],[423,805],[462,811],[503,807],[547,793],[603,780],[657,775],[717,776],[773,782],[832,789],[896,790],[947,787],[989,774],[1029,751],[1056,722],[1071,694],[1068,667],[1055,644],[1046,630]]],
 [32,[[291,624],[253,620],[206,614],[162,602],[125,582],[91,558],[65,529],[52,499],[51,471],[66,443],[94,419],[133,391],[180,370],[228,352],[270,340],[299,330]]],
 [23,[[348,592],[340,575],[319,559],[290,547],[267,533],[267,522],[287,507],[266,499],[228,500]]],
 [22,[[503,807],[480,789],[456,772],[448,752],[456,737],[475,723],[466,709],[440,701],[416,693]]],
 [22,[[1030,626],[1006,646],[972,662],[982,679],[977,696],[951,706],[928,715],[899,713]]],
 // West ascent, old well terrace, and golden gate.
 [24,[[299,330],[282,313],[256,301],[225,283],[216,268],[222,253],[243,240],[265,225],[256,213],[231,207],[202,191],[177,179]]],
 [25,[[299,330],[329,320],[370,313],[410,314],[445,306],[479,287],[511,273],[549,264],[592,264],[631,272],[672,286],[716,301],[762,309],[810,309],[836,315]]],
 [16,[[374,312],[358,302],[353,294],[364,282],[375,269],[385,252],[393,245]]],
 [28,[[836,315],[824,303],[837,287],[858,271],[866,256],[858,243],[838,232],[824,219]]],
 [27,[[299,330],[306,352],[324,376],[346,402],[371,420],[402,438],[433,453],[462,473],[478,493],[487,518],[519,538],[547,543]]],
 [32,[[609,582],[618,561],[626,538],[635,516],[655,501],[692,491],[734,488],[776,483],[815,467],[851,448],[891,436],[915,418],[924,393],[920,369],[898,349],[861,332],[836,315]]],
 // High arch and the east approach, with an independent trail to the water.
 [30,[[898,349],[941,346],[986,342],[1039,334],[1093,322],[1142,310],[1182,284],[1220,248],[1260,222],[1298,208],[1330,208],[1365,214],[1399,227],[1432,243],[1457,257]]],
 [30,[[1142,310],[1176,323],[1213,335],[1255,353],[1288,342],[1327,329],[1369,318],[1407,301],[1441,280],[1457,257],[1485,239],[1506,222],[1518,204],[1508,187],[1520,170],[1540,158]]],
 [22,[[1441,280],[1459,307],[1493,331],[1530,342],[1549,329],[1565,306],[1588,300]]],
 [31,[[1255,353],[1266,374],[1264,396],[1246,417],[1220,437],[1191,459],[1166,482],[1150,506],[1150,529],[1160,549],[1150,567],[1115,590],[1072,613],[1046,630]]],
 [27,[[1150,567],[1190,556],[1231,546],[1277,540],[1312,532],[1351,523],[1377,511],[1374,496],[1362,482],[1368,470],[1401,459],[1428,454]]],
 [24,[[1328,531],[1341,543],[1351,561],[1351,575],[1337,588],[1306,602],[1274,613],[1256,625],[1250,637],[1264,648],[1288,658],[1299,671],[1292,684],[1277,695],[1254,710],[1230,726],[1208,740],[1196,757],[1194,775],[1198,789]]]
];

const volcanoClearings=[
 [168,179,76,24],[391,247,50,18],[824,221,92,17],[1540,153,63,19],
 [227,501,69,22],[1419,455,71,21],[1583,300,43,14],[911,716,44,16],
 [435,696,42,16],[1200,781,28,19]
];
const volcanoPool=[[1252,746],[1281,728],[1302,709],[1326,688],[1353,675],[1399,679],[1430,675],
 [1464,678],[1495,683],[1533,693],[1566,697],[1593,700],[1616,723],[1621,746],[1614,774],
 [1588,792],[1562,804],[1531,823],[1505,846],[1479,863],[1454,887],[1421,898],[1384,896],
 [1335,884],[1298,873],[1273,857],[1249,845],[1226,830],[1210,815],[1220,795],[1240,786]];
const volcanoUpperPools=[
 [[1545,593],[1580,572],[1621,570],[1629,577],[1606,599],[1575,610],[1550,610]],
 [[1561,637],[1583,618],[1616,612],[1620,622],[1592,638],[1563,649]]
];
const volcanoFalls=[
 [[1604,529],[1595,580],10,[[1593,527],[1616,520],[1620,532],[1611,561],[1603,582],[1588,584]]],
 [[1566,597],[1550,633],13,[[1547,590],[1577,590],[1584,600],[1571,627],[1556,635],[1540,633]]],
 [[1457,633],[1447,681],9,[[1445,629],[1466,629],[1470,639],[1460,669],[1452,683],[1437,682]]],
 [[1555,646],[1533,696],15,[[1538,642],[1570,637],[1574,647],[1563,676],[1545,696],[1519,698],[1526,674]]]
];
const volcanoWaterEntry={name:'บันไดลงแอ่งน้ำ',path:[[1197,786],[1212,796],[1228,804],[1242,814],
 [1257,826],[1273,840]],width:26,wetAt:.63};

function volcanoSites(){
 const camps=[
  [168,182,'ค่ายผาบะซอลต์ตะวันตกเฉียงเหนือ'],[1540,157,'ค่ายเหนือสะพานลาวา'],
  [227,505,'ค่ายลานตะวันตกเฉียงใต้'],[1419,459,'ค่ายผาเหนือแอ่งน้ำ']
 ].map(([x,y,name],i)=>({x,y,name,floor:7,camp:i+1}));
 const chests=[
  [1588,300,1588,307,'หีบชานผาตะวันออก'],[429,694,436,698,'หีบชานหินตะวันตกเฉียงใต้'],
  [916,714,910,721,'หีบลานหินฝั่งใต้'],[537,541,531,548,'หีบตีนบันไดกลางหุบเขา'],
  [774,221,779,228,'หีบลานประตูสุริยัน']
 ].map(([x,y,ax,ay,name])=>({x,y,name,kind:'atlasChest',approach:{x:ax,y:ay}}));
 const props=[
  ...camps.map(({x,y})=>({key:'camp',x,y:y+8,w:76,baseOutline:mineCampBaseOutline})),
  ...chests.map(({x,y})=>({key:'campChest',x,y,w:20,foot:[5.4,3]}))
 ];
 return {camps,chests,props,interactions:[...camps,...chests]};
}

function makeVolcanoPreview(art,full=false){
 const width=1672,height=942,preview=art.volcanoMap,tileW=width/2,tileH=height/2;
 const mask=paint=>{
  const canvas=Object.assign(document.createElement('canvas'),{width,height});
  const context=canvas.getContext('2d',{willReadFrequently:true});
  context.lineJoin=context.lineCap='round';paint(context);
  return context.getImageData(0,0,width,height).data;
 };
 const dry=mask(c=>{
  for(const [span,points] of volcanoWalkways){c.lineWidth=span;c.stroke(mineTrailCurve(points))}
  for(const [x,y,rx,ry] of volcanoClearings){c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill()}
 });
 const stairs=mask(c=>{c.lineWidth=volcanoWaterEntry.width;c.stroke(mineTrailCurve(volcanoWaterEntry.path))});
 const pool=mask(c=>c.fill(mineShoreline(volcanoPool)));
 const shore=mineDepthField(pool,width,height);
 const at=(field,x,y)=>x>=0&&y>=0&&x<width&&y<height&&field[(Math.floor(y)*width+Math.floor(x))*4+3]>=128;
 const {path,wetAt}=volcanoWaterEntry;
 const [sx,sy]=path[0],[ex,ey]=path.at(-1),dx=ex-sx,dy=ey-sy,lengthSq=dx*dx+dy*dy;
 const sites=full?volcanoSites():{camps:[],chests:[],props:[],interactions:[]};
 const blockedByProp=mineCollisionIndex(sites.props,art);
 function depth(x,y,level='road'){
  if(level!=='road')return 0;
  const onStairs=at(stairs,x,y);
  if(!onStairs&&(!at(pool,x,y)||at(dry,x,y)))return 0;
  const natural=.72*Math.pow(Math.max(.018,shore(x,y)),.85);
  if(!onStairs)return natural;
  const progress=((x-sx)*dx+(y-sy)*dy)/lengthSq;
  return natural*Math.max(0,Math.min(1,(progress-wetAt)/(1-wetAt)));
 }
 let relief=null;
 const navigation=createTerrainNavigation({width,height,
  baseOpen:(x,y,level,useDefaultPaths)=>level==='road'&&
   (at(stairs,x,y)||at(pool,x,y)||(useDefaultPaths&&at(dry,x,y))),
  clearOfProps:(x,y,level)=>!relief?.inFoot(x,y)&&(level!=='road'||!blockedByProp(x,y))
 });
 function setTerrainEdits(edits){
  relief=desertTerrainRelief(edits.rocks);
  navigation.setNavigationEdits(edits);
 }
 function step(actor,x,y){
  const level=actor.atlasLevel||'road';
  if(level==='road'&&!at(stairs,x,y)&&!at(stairs,actor.x,actor.y)&&
     Boolean(depth(x,y))!==Boolean(depth(actor.x,actor.y))&&navigation.walkable(x,y,level))return;
  navigation.step(actor,x,y);
 }
 const assetPath='floor-7-volcano-detail/';
 function fourTileGround(){
  const tiles=['nw','ne','sw','se'].map((side,i)=>{
   const image=new Image();image.src=assetPath+side+'.webp';
   return {x:i%2*tileW,y:Math.floor(i/2)*tileH,image};
  });
  const drawTiles=makeFourTilePainter(tiles,tileW,tileH);
  return {drawGround(c,view){c.drawImage(preview,0,0,width,height);drawTiles(c,view)},
   get loadedTileCount(){return tiles.filter(tile=>tile.image.naturalWidth).length}};
 }
 const mapArt=full?createTerrainTileRenderer(preview,[0,279,557,836,1115,1393,1672],
  [0,188,377,565,754,942],assetPath):fourTileGround();
 const terrainAuthor=full?{floor:7,title:'แก้แผนที่ภูเขาไฟสุริยัน',storageKey:'soulbeast-volcano-terrain-editor-v1',
  defaults:volcanoAuthoredTerrain,
  levels:{road:'ทางเดิน ลาน และน้ำ',lower:'ทางชั้นล่าง',upper:'ทางสูงและสะพาน'}}:null;
 const drawWater=makeDungeonWaterEffects(art,[volcanoPool,...volcanoUpperPools],[],volcanoFalls);
 const stops=[
  [159,823,'ปากเหมือง · จุดเริ่ม'],[386,247,'ลานหินบะซอลต์ฝั่งตะวันตก'],[757,608,'สะพานกลางหุบเขา'],
  [824,221,'หน้าประตูสุริยัน'],[1287,211,'สะพานข้ามลาวา'],[1536,156,'ลานเหนือฝั่งตะวันออก'],
  [1328,531,'หัวทางลงแอ่งน้ำ'],[1420,455,'ลานผาฝั่งตะวันออก']
 ].map(([x,y,name])=>({x,y,name}));
 if(terrainAuthor)setTerrainEdits(terrainAuthor.defaults);
 return {name:'ชั้น 7 · ภูเขาไฟสุริยัน',volcanoSample:true,volcanoFull:full,atlas:true,scale:.9,width,height,preview,
  spawn:{...stops[0],atlasLevel:'road',under:false},stops,waterExits:[{x:sx,y:sy,name:volcanoWaterEntry.name}],
  ...sites,step,depth,drawWater,terrainAuthor,setTerrainEdits,
  walkable:navigation.walkable,navigationMask:navigation.navigationMask,inspectLink:navigation.inspectLink,
  drawGround:mapArt.drawGround,get relief(){return relief},get loadedTileCount(){return mapArt.loadedTileCount}
 };
}
