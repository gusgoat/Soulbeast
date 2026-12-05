'use strict';

const deepMineWalkways=[
 // Rail yard, lower road, and river crossing.
 [36,[[1538,764],[1508,812],[1462,854],[1397,874],[1278,875],[1154,876],[1052,872],[983,861],[934,842],[879,835],[847,838],[812,853],[767,867],[687,881],[577,889],[464,891],[389,880],[328,864],[277,837],[221,802],[165,772],[99,759],[66,738],[74,710],[111,685],[161,677],[208,665],[247,630],[283,616],[321,608]]],
 [35,[[934,842],[953,820],[943,795],[904,773],[870,750],[840,727],[812,709],[773,696],[727,685],[681,669],[637,649],[589,639],[543,642],[497,649],[454,650],[411,638],[370,621],[321,608]]],
 [36,[[812,709],[850,700],[879,683],[923,670],[968,672],[1021,682],[1078,679],[1136,665],[1195,654],[1248,642],[1307,637],[1365,649],[1406,674],[1424,703],[1457,724],[1445,754],[1472,783],[1510,792]]],
 [28,[[1087,873],[1104,852],[1130,816],[1185,784],[1241,783],[1302,799],[1345,834],[1374,865]]],
 [16,[[948,796],[977,787],[1006,774]]],
 // Main east switchbacks and their two clearing branches.
 [35,[[1406,674],[1410,645],[1441,612],[1496,574],[1542,543],[1563,524],[1574,503],[1572,479],[1558,454],[1534,434],[1497,419],[1481,400],[1455,375],[1444,342],[1461,319],[1498,302],[1528,279],[1538,254],[1506,230],[1467,217],[1420,207],[1383,191],[1337,174],[1287,151],[1238,132],[1189,127],[1133,139],[1082,152],[1040,151],[992,147],[950,133],[917,120]]],
 [33,[[1248,642],[1251,619],[1242,588],[1227,564],[1224,541],[1235,520],[1270,504],[1307,487],[1341,460],[1383,444],[1421,432],[1460,425],[1497,419],[1534,413],[1552,391],[1580,370],[1616,359]]],
 [24,[[1322,641],[1347,611],[1379,587],[1421,568],[1455,551]]],
 [23,[[1462,214],[1464,189],[1483,165],[1516,149],[1543,137]]],
 [22,[[1082,152],[1050,130],[1029,109],[1045,92]]],
 [27,[[1082,152],[1089,174],[1087,197],[1072,216],[1044,231],[1014,239]]],
 [17,[[1435,422],[1416,403],[1398,381],[1382,357],[1363,335],[1345,314],[1331,291],[1319,275]]],
 [14,[[1364,334],[1339,343],[1298,346],[1268,347]]],
 [15,[[1369,183],[1394,209],[1410,230],[1423,252],[1429,271]]],
 // Up the west ridge and across the high stone arch.
 [37,[[321,608],[329,586],[324,554],[306,527],[285,501],[267,476],[261,453],[274,429],[302,416],[328,406],[290,401],[252,389],[219,370],[199,345],[200,318],[228,292],[269,279],[304,261],[321,238],[333,219],[367,206],[411,191],[456,186],[501,180],[530,160],[544,139],[578,126],[622,118],[659,111],[696,100],[724,94]]],
 [41,[[333,219],[301,226],[251,225],[200,218],[148,210],[116,196]]],
 [23,[[456,186],[472,169],[455,151],[430,138],[402,128]]],
 [23,[[242,382],[200,391],[157,387],[119,376],[81,367]]],
 [17,[[328,406],[362,411],[385,390],[399,369],[414,343],[434,322],[456,319],[485,321],[520,320],[553,316]]],
 [17,[[398,370],[422,373],[464,376],[503,377],[543,377],[571,371]]],
 [20,[[279,504],[316,522],[346,533],[386,534],[407,530]]]
];

const deepMineClearings=[
 [1508,137,68,21],[401,129,57,18],[1438,547,67,21],[144,763,77,26],
 [157,211,61,15],[764,196,16,10],[1599,360,32,11],[934,778,25,10]
];
const deepMineLake=[[285,678],[306,667],[322,657],[346,667],[369,679],[410,688],[471,682],
 [525,686],[568,692],[626,710],[665,730],[690,743],[711,763],[722,783],[762,793],
 [789,803],[809,821],[786,841],[752,851],[698,860],[636,867],[580,876],[530,876],
 [482,871],[445,870],[401,865],[365,851],[331,835],[310,812],[298,787],[282,766],[280,741],[288,717]];
const deepMineCascadePool=[[48,514],[77,505],[115,504],[125,529],[149,544],[184,544],
 [207,570],[234,584],[263,597],[246,615],[217,634],[191,649],[153,649],[123,641],[101,628],
 [74,620],[51,604],[45,584],[60,563],[79,551]];
const deepMineOutflow=[[790,882],[823,868],[850,861],[875,864],[910,883],[930,895],[956,919],
 [1003,941],[957,941],[924,928],[886,919],[866,902],[836,894],[808,897]];
const deepMineLakeRocks=[[709,792,34,17]];
const deepMineFalls=[
 [[101,481],[111,504],10,[[90,478],[109,472],[120,482],[122,504],[113,511],[100,506]]],
 [[103,530],[108,560],10,[[83,532],[112,523],[126,532],[123,554],[117,563],[90,563],[88,548]]],
 [[187,574],[196,591],8,[[173,570],[198,569],[211,579],[213,589],[205,596],[178,591]]],
 [[38,580],[46,608],8,[[22,579],[47,577],[57,584],[53,603],[44,610],[32,610]]]
];
const deepMineWaterEntry={name:'บันไดลงทะเลสาบ',path:[[215,664],[241,677],[263,696],[286,721],
 [310,747],[334,770],[354,784],[379,797]],width:43,wetAt:.69};

const deepMineCaveFloor={kind:'add',level:'road',points:[
 [66,508],[76,499],[107,499],[123,505],[138,512],[143,523],[133,531],[94,530],[74,526],[64,517]
]};

function deepMineSites(){
 const camps=[
  [401,132,'ค่ายชานเหมืองตะวันตกเฉียงเหนือ'],[1508,141,'ค่ายลานผาตะวันออกเฉียงเหนือ'],
  [1438,552,'ค่ายลานเหมืองฝั่งตะวันออก'],[144,768,'ค่ายริมทะเลสาบตะวันตก']
 ].map(([x,y,name],i)=>({x,y,name,floor:6,camp:i+1}));
 const chests=[
  [81,368,84,375,'หีบปากอุโมงค์ตะวันตก'],[1045,99,1037,101,'หีบอุโมงค์แร่ด้านเหนือ'],
  [1608,363,1601,369,'หีบชานผาตะวันออก'],[1000,777,995,784,'หีบปากเหมืองริมทางรางแร่'],
  [785,209,792,216,'หีบชานหินใต้เศียรมังกร']
 ].map(([x,y,ax,ay,name])=>({x,y,name,kind:'atlasChest',approach:{x:ax,y:ay}}));
 const shore={x:230,y:646},cave={x:128,y:521};
 const passages=[
  {...shore,destination:cave,kind:'deepMinePassage',name:'เข้าโพรงฟื้นพลัง'},
  {...cave,destination:shore,kind:'deepMinePassage',name:'กลับทางเดินริมฝั่ง'}
 ];
 const props=[
  ...camps.map(({x,y})=>({key:'camp',x,y:y+8,w:76,baseOutline:mineCampBaseOutline})),
  ...chests.map(({x,y})=>({key:'campChest',x,y,w:20,foot:[5.4,3]}))
 ];
 const well={x:94,y:512,rx:12,ry:6,tilt:0,level:'road',name:'บ่อแช่ฟื้นพลัง · โพรงฝั่งตะวันตก',
  landmark:true,approach:shore};
 return {camps,chests,props,passages,well,interactions:[...camps,...chests,...passages]};
}

function makeDeepMinePreview(art,full=false){
 const width=1672,height=942,preview=art.deepMineMap,tileW=width/2,tileH=height/2;
 const mask=paint=>{
  const canvas=Object.assign(document.createElement('canvas'),{width,height});
  const c=canvas.getContext('2d',{willReadFrequently:true});
  c.lineJoin=c.lineCap='round';paint(c);
  return c.getImageData(0,0,width,height).data;
 };
 const dry=mask(c=>{
  for(const [span,points] of deepMineWalkways){c.lineWidth=span;c.stroke(mineTrailCurve(points))}
  for(const [x,y,rx,ry] of deepMineClearings){c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill()}
 });
 const stairs=mask(c=>{c.lineWidth=deepMineWaterEntry.width;c.stroke(mineTrailCurve(deepMineWaterEntry.path))});
 const basin=mask(c=>{
  c.fill(mineShoreline(deepMineLake));
  c.globalCompositeOperation='destination-out';
  for(const [x,y,rx,ry] of deepMineLakeRocks){c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill()}
 });
 const shore=mineDepthField(basin,width,height);
 const within=(x,y)=>x>=0&&y>=0&&x<width&&y<height;
 const at=(field,x,y)=>within(x,y)&&field[(Math.floor(y)*width+Math.floor(x))*4+3]>=128;
 const {path,wetAt}=deepMineWaterEntry;
 const [sx,sy]=path[0],[ex,ey]=path.at(-1),dx=ex-sx,dy=ey-sy,lengthSq=dx*dx+dy*dy;
 const sites=full?deepMineSites():{camps:[],chests:[],props:[],passages:[],well:null,interactions:[]};
 const blockedByProp=mineCollisionIndex(sites.props,art),well=sites.well;
 function springDepth(x,y,level='road'){
  if(!well||level!==well.level)return 0;
  return Math.max(0,1-((x-well.x)/well.rx)**2-((y-well.y)/well.ry)**2);
 }
 function depth(x,y,level='road'){
  if(level!=='road')return 0;
  const spring=springDepth(x,y,level);
  if(spring>0)return .42*spring;
  const onStairs=at(stairs,x,y);
  if(!onStairs&&(!at(basin,x,y)||at(dry,x,y)))return 0;
  const natural=.72*Math.pow(Math.max(.018,shore(x,y)),.85);
  if(onStairs){
   const progress=((x-sx)*dx+(y-sy)*dy)/lengthSq;
   return natural*Math.max(0,Math.min(1,(progress-wetAt)/(1-wetAt)));
  }
  return natural;
 }
 let relief=null;
 const navigation=createTerrainNavigation({width,height,
  baseOpen:(x,y,level,useDefaultPaths)=>level==='road'&&
   (at(stairs,x,y)||at(basin,x,y)||(useDefaultPaths&&at(dry,x,y))),
  clearOfProps:(x,y,level)=>!relief?.inFoot(x,y)&&(level!=='road'||!blockedByProp(x,y))
 });
 function setTerrainEdits(edits){
  relief=desertTerrainRelief(edits.rocks);
  navigation.setNavigationEdits(full?{...edits,zones:[...edits.zones,deepMineCaveFloor]}:edits);
 }
 function step(actor,x,y){
  const level=actor.atlasLevel||'road';
  if(level==='road'&&!at(stairs,x,y)&&!at(stairs,actor.x,actor.y)&&
     !springDepth(x,y)&&!springDepth(actor.x,actor.y)&&
     Boolean(depth(x,y))!==Boolean(depth(actor.x,actor.y))&&navigation.walkable(x,y,level))return;
  navigation.step(actor,x,y);
 }
 const assetPath='floor-6-deep-mine-detail/';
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
 const terrainAuthor=full?{floor:6,title:'แก้แผนที่มหาเหมืองสามเศียร',storageKey:'soulbeast-deep-mine-terrain-editor-v1',
  defaults:deepMineAuthoredTerrain,
  levels:{road:'ทางเดิน ลาน และน้ำ',lower:'ทางชั้นล่าง',upper:'ทางสูงและสะพาน'}}:null;
 const drawWater=makeDungeonWaterEffects(art,[deepMineLake,deepMineCascadePool,deepMineOutflow],deepMineLakeRocks,deepMineFalls);
 const stops=[
  [1484,840,'ลานรางแร่ · จุดเริ่ม'],[1413,549,'ลานผาฝั่งตะวันออก'],[1541,135,'ลานผาด้านบน'],
  [1189,127,'สะพานหินชั้นบน'],[1016,238,'ทางเดินข้างลิฟต์แร่'],[466,376,'ชานหินเศียรมังกร'],
  [147,210,'หน้าประตูสามเศียร'],[402,128,'ลานตะวันตกเฉียงเหนือ'],[144,763,'ลานริมทะเลสาบ']
 ].map(([x,y,name])=>({x,y,name}));
 if(well)stops.push(well);
 if(terrainAuthor)setTerrainEdits(terrainAuthor.defaults);
 return {name:'ชั้น 6 · มหาเหมืองสามเศียร',deepMineSample:true,deepMineFull:full,atlas:true,scale:.9,width,height,preview,
  spawn:{...stops[0],atlasLevel:'road',under:false},stops,waterExits:[{x:sx,y:sy,name:deepMineWaterEntry.name}],
  ...sites,falls:[],step,depth,drawWater,healing:(x,y,level)=>springDepth(x,y,level)>0,terrainAuthor,setTerrainEdits,
  walkable:navigation.walkable,navigationMask:navigation.navigationMask,inspectLink:navigation.inspectLink,
  drawGround:mapArt.drawGround,get relief(){return relief},get loadedTileCount(){return mapArt.loadedTileCount}
 };
}
