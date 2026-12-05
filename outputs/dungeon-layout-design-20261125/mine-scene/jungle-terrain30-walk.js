'use strict';

function makeJungleTerrainWalk(art,regional=false){
 const [columns,rows]=[jungleTerrainArt.columns,jungleTerrainArt.rows];
 const width=columns.at(-1),height=rows.at(-1),preview=art.jungleTerrainMap;
 const canvas=()=>Object.assign(document.createElement('canvas'),{width,height});
 const dry=canvas().getContext('2d',{willReadFrequently:true});
 dry.lineJoin=dry.lineCap='round';
 function pavement(span,points){
  dry.lineWidth=span;
  dry.stroke(mineTrailCurve(points));
 }
 function pad(x,y,rx,ry){
  dry.beginPath();dry.ellipse(x,y,rx,ry,0,0,Math.PI*2);dry.fill();
 }
 jungleTrailLayout.forEach(([span,points],i)=>{
  if(i!==2&&i!==3&&i!==16&&i!==17)pavement(Math.min(span,29),points);
 });
 // Keep the original graded approaches and the clear edges of the open decks.
 for(const [span,points] of jungleRootBridgeTrails)pavement(span,points);
 pavement(19,[[658,189],[653,192]]);
 pavement(21,[[802,563],[788,570],[776,572]]);
 pavement(28,[[151,570],[206,581],[276,599],[335,617],[408,624],[466,634],[501,618],[559,586],[620,577],[638,580]]);
 pavement(17,[[620,577],[646,579],[669,576],[697,573],[724,574],[749,577],[775,580],[795,582]]);
 pavement(28,[[790,582],[832,590],[895,601],[958,611],[1022,628],[1039,665],[1061,697],[1104,728],[1157,751]]);
 // Flat sites are walkable. The camps and healing well can be placed later.
 for(const site of [[633,119,42,17],[1521,156,53,20],[282,722,52,22],[1323,667,53,22],
  [990,111,50,17],[231,195,62,19],[1525,824,43,18],[1510,375,32,15],[105,350,32,13],[950,791,36,16]]){
  pad(...site);
 }
 // The southern approach joins the dry landing of the ruins stairs.
 pavement(17,[[501,618],[508,633],[517,647]]);
 const dryMask=dry.getImageData(0,0,width,height).data;

 const water=canvas().getContext('2d',{willReadFrequently:true});
 const basins=[
  [[155,490],[173,463],[211,450],[229,431],[252,435],[273,447],[307,438],[355,435],[391,440],[436,442],
   [481,452],[520,459],[551,471],[580,485],[592,501],[577,520],[550,540],[524,548],
   [491,545],[457,549],[423,559],[382,573],[338,574],[298,568],[267,564],[243,557],[217,556],[187,544],[167,526]],
  [[453,751],[472,731],[492,713],[515,710],[539,701],[565,701],[596,691],[623,691],[655,695],[689,707],
   [717,721],[744,733],[752,752],[735,771],[707,787],[693,805],[651,814],[623,821],[585,828],
   [550,820],[519,810],[488,797],[465,779]]
 ];
 for(const outline of basins)water.fill(mineShoreline(outline));
 // Match the exposed rocks rather than treating their surfaces as water.
 water.globalCompositeOperation='destination-out';
 const wetRocks=[[466,525,17,9],[510,537,13,7],[199,526,12,10],[577,512,11,9],
  [481,769,10,7],[719,747,9,7],[696,800,12,6],[222,445,11,10],[279,438,9,7]];
 for(const [x,y,rx,ry] of wetRocks){
  water.beginPath();water.ellipse(x,y,rx,ry,0,0,Math.PI*2);water.fill();
 }
 const waterMask=water.getImageData(0,0,width,height).data;
 const shoreDepth=mineDepthField(waterMask,width,height);
 const tileRenderer=createTerrainTileRenderer(preview,columns,rows,'floor-3-jungle-detail/');
 const stairs=[
  {name:'บันไดขึ้นฝั่ง · แอ่งใต้น้ำตก',path:[[192,578],[202,563],[219,548],[235,534],[249,522]],width:19,wetAt:.68},
  {name:'บันไดขึ้นฝั่ง · แอ่งซากวิหาร',path:[[516,647],[529,668],[546,687],[560,710],[568,732]],width:20,wetAt:.56}
 ];
 const steps=canvas().getContext('2d',{willReadFrequently:true});
 steps.lineCap=steps.lineJoin='round';
 for(const {path,width} of stairs){
  steps.lineWidth=width;
  steps.stroke(mineTrailCurve(path));
 }
 const stepsMask=steps.getImageData(0,0,width,height).data;
 const inside=(x,y)=>x>=0&&y>=0&&x<width&&y<height;
 const pixel=(x,y)=>(Math.floor(y)*width+Math.floor(x))*4+3;
 const sites=jungleTerrainSites();
 const propLayout=createJunglePropLayout(sites,art);
 let blockers;
 const drawWater=makeDungeonWaterEffects(art,basins,wetRocks);
 const w=sites.well;
 function wellDepth(x,y){
  const dx=x-w.x,dy=y-w.y,cos=Math.cos(w.tilt),sin=Math.sin(w.tilt);
  return Math.max(0,1-((dx*cos+dy*sin)/w.rx)**2-((dy*cos-dx*sin)/w.ry)**2);
 }
 let relief=null;
 const navigation=createTerrainNavigation({width,height,
  baseOpen(x,y,plane,useDefaultPaths){
   if(plane!=='road'||!inside(x,y))return false;
   const i=pixel(x,y);
   return waterMask[i]>=128||stepsMask[i]>=128||(useDefaultPaths&&dryMask[i]>=128);
  },
  clearOfProps:(x,y,plane)=>!relief?.inFoot(x,y)&&!blockers.get(plane)?.(x,y)
 });
 function setTerrainEdits(edits){
  relief=desertTerrainRelief(edits.rocks);
  navigation.setNavigationEdits(edits);
  propLayout.apply(edits.props);
  if(regional)for(const prop of sites.props)if(prop.key==='camp')prop.baseOutline=mineCampBaseOutline;
  blockers=new Map(['road','lower','upper'].map(plane=>[
   plane,mineCollisionIndex(sites.props.filter(p=>p.level===plane),art)
  ]));
  propLayout.setChestApproaches(navigation.walkable);
 }
 function depth(x,y,level='road'){
  if(level===w.level){
   const spring=wellDepth(x,y);
   if(spring>0)return .42*spring;
  }
  if(level==='upper'||!inside(x,y)||waterMask[pixel(x,y)]<128)return 0;
  const natural=.76*Math.pow(Math.max(.018,shoreDepth(x,y)),.85);
  if(level!=='road'||stepsMask[pixel(x,y)]<128)return natural;
  const {path,wetAt}=stairs[y<650?0:1];
  const [ax,ay]=path[0],[bx,by]=path.at(-1);
  const dx=bx-ax,dy=by-ay;
  const progress=((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy);
  return natural*Math.max(0,Math.min(1,(progress-wetAt)/(1-wetAt)));
 }
 function drawWaterGuide(c,actor){
  if((actor.atlasLevel===w.level&&wellDepth(actor.x,actor.y)>0)||!depth(actor.x,actor.y,actor.atlasLevel))return;
  const {path}=stairs[actor.y<650?0:1];
  const target=path.findLastIndex(([x,y])=>Math.hypot(x-actor.x,y-actor.y)<14);
  const [tx,ty]=path[target<0?path.length-1:Math.max(0,target-1)];
  const angle=Math.atan2(ty-actor.y,tx-actor.x);
  c.save();c.translate(actor.x+15*Math.cos(angle),actor.y+15*Math.sin(angle));c.rotate(angle);
  c.beginPath();c.moveTo(5,0);c.lineTo(-3,-3.7);c.lineTo(-1.4,0);c.lineTo(-3,3.7);c.closePath();
  c.strokeStyle='#193739';c.lineWidth=1.1;c.stroke();c.fillStyle='#ffe5a2';c.fill();c.restore();
 }
 const stops=[
  [1590,876,'ทางเข้าป่าดงดิบ'],[231,203,'ลานหน้าวิหารมังกร'],[635,115,'ลานเหนือ'],
  [990,111,'ลานซากวิหารด้านเหนือ'],[1521,156,'ลานตะวันออกเฉียงเหนือ'],
  [625,290,'ทางขึ้นสะพานรากไม้'],[766,341,'กลางสะพานรากไม้'],[846,481,'ทางโค้งใต้รากไม้'],
  [219,548,'ทางลงแอ่งใต้น้ำตก'],[370,501,'แอ่งใต้น้ำตก'],[699,574,'กลางสะพานหิน'],
  [548,689,'บันไดลงแอ่งซากวิหาร'],[605,756,'แอ่งซากวิหาร'],[282,722,'ลานตะวันตกเฉียงใต้'],
  [1323,666,'ลานตะวันออกเฉียงใต้'],[sites.secret.x,sites.secret.y,sites.secret.name]
 ].map(([x,y,name])=>({x,y,name}));
 stops.push(sites.well);
 const waterExits=stairs.map(({path:[[x,y]],name})=>({x,y,name}));
 // Extend the authored landing over the upper stairs to the closed grove door.
 const groveDoorLanding={kind:'add',level:'road',points:[
  [1067,537],[1071,525],[1074,518],[1076,513],[1099,513],[1102,520],[1103,527],[1108,537]
 ]};
 const terrainDefaults={...jungleAuthoredTerrain,zones:[...jungleAuthoredTerrain.zones,groveDoorLanding]};
 setTerrainEdits(terrainDefaults);
 return {name:'ชั้น 3 · ป่าดงดิบรากอารยธรรม',jungle:true,jungleTerrain:true,atlas:true,scale:.90,width,height,preview,
  spawn:{...stops[0],atlasLevel:'road',under:false},stops,falls:[],exit:sites.entry,propLayout,...sites,
  terrainAuthor:{floor:3,title:'แก้แผนที่ป่าดงดิบ',storageKey:'soulbeast-jungle-terrain-editor-v1',
   defaults:terrainDefaults,levels:{road:'ทางเดิน ลาน และน้ำ',lower:'ทางชั้นล่าง',upper:'ทางสูงและสะพาน'}},
  waterExits,depth,drawGround:tileRenderer.drawGround,drawWater,drawWaterGuide,drawBridge(){},surfaceSpeed:()=>1,
  healing:(x,y,level)=>level===w.level&&wellDepth(x,y)>0,
  walkable:navigation.walkable,step:navigation.step,navigationMask:navigation.navigationMask,inspectLink:navigation.inspectLink,setTerrainEdits,
  get relief(){return relief},
  get loadedTileCount(){return tileRenderer.loadedTileCount}
 };
}
