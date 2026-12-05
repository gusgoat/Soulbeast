'use strict';
// Ground coordinates use the full-map preview. Art tiles use the original
// 1672 x 941 cutting grid, whose individual rows and columns round differently.
function makeDesertAtlas(site, art, healingOasis=false, terrainOnly=false, dressed=false, regional=false) {
 const width=1254, height=width*941/1672;
 const exit={x:dressed?64:74,y:dressed?359:342,kind:'descend',name:'ลงบันไดกลับชั้น 1'};
 const gate={x:1145,y:healingOasis?309:338,kind:'gate',floor:2,name:'วิหารเคอร์เบอรัส'};
 const well=healingOasis?{x:349,y:482,rx:31,ry:14,level:'oasis'}:{x:346,y:482,rx:31,ry:12,level:'road'};
 const camps=[[180,94,'ค่ายสันทราย'],[962,94,'ค่ายเสาหิน'],[167,517,'ค่ายทางเกวียน'],[1028,551,'ค่ายคาราวาน']]
  .map(([x,y,name],i)=>({x,y:y+6,name,camp:i+1,floor:2,key:'camp',w:healingOasis?39:62,base:y}));
 const chests=[[541,70,'เหนือ'],[220,261,'ตะวันตก'],[951,healingOasis?337:348,'ตะวันออก'],[717,643,'ใต้']]
  .map(([x,y,label])=>({x,y,name:'หีบสมบัติทิศ'+label,kind:'atlasChest',key:'campChest',w:healingOasis?12:17,opened:false}));
 if(dressed){
  well.level='lower';
  for(const index of [0,2,3])chests[index].level='lower';
  for(const chest of chests)Object.assign(chest,{key:'dressedChest',w:10,h:8,foot:[3.5,2.2]});
  gate.dressed=true;
  for(const camp of camps)camp.dressed=true;
 }
 let relief=terrainOnly?desertTerrainRelief():desertRelief(healingOasis);
 const landscape=healingOasis&&!terrainOnly?createDesertLandscape():null;
 // This bridge is a separate prop over the lower ravine. The contact
 // surface follows its visible paving between the two parapets.
 const bridge=terrainOnly?{x:528,y:501,w:100,h:43,image:new Image()}:null;
 if(bridge)bridge.image.src=terrainLocalArt.bridge;
 const arch=t=>Math.max(0,1-(2*t-1)**2);
 const field=document.createElement('canvas');field.width=width*2;field.height=Math.ceil(height*2);
 const nav=field.getContext('2d',{willReadFrequently:true});nav.scale(2,2);nav.lineCap=nav.lineJoin='round';
 function fill(points){nav.beginPath();for(const [i,p] of points.entries())nav[i?'lineTo':'moveTo'](...p);nav.closePath();nav.fill()}
 function corridor(points,w){nav.lineWidth=w;nav.stroke(mineTrailCurve(points))}
 for(const points of desertRoadEdges)if(points.length){
  fill(points);
  if(terrainOnly){nav.lineWidth=2.6;nav.stroke()}
 }
 function pad(x,y,rx,ry){nav.beginPath();nav.ellipse(x,y,rx,ry,0,0,2*Math.PI);nav.fill()}
 for(const p of camps)pad(p.x,p.base-5,60,20);
 for(const p of chests)pad(p.x,p.y,22,9);
 if(!healingOasis)pad(well.x,well.y,well.rx+3,well.ry+3);
 for(const [x,y,rx,ry] of [[151,339,17,10],[266,155,16,9],[306,312,17,11],[565,154,16,8],[985,172,16,8],[1025,387,17,10],[405,538,18,10],[741,555,17,10],[883,551,16,10]])pad(x,y,rx,ry);
 fill([[28,349],[62,331],[86,320],[101,325],[97,339],[72,350],[45,363]]);
 fill([[1083,365],[1106,342],[1124,313],[1181,320],[1163,350],[1140,363],[1116,372]]);
 fill([[701,138],[720,130],[755,137],[791,157],[844,164],[859,169],[838,177],[801,186],[766,177],[734,159]]);
 // Keep the bridge deck between the inner faces of its two curved parapets.
 nav.clearRect(549,475,84,39);
 fill([[541,495],[549,492],[559,491],[571,488.5],[584,487],[596,487],[606,488],[617,491],[626,492],[636,491],[645,487],[647,506],[637,509],[627,504],[613,500],[599,498],[587,498],[574,499.5],[562,503],[550,507],[541,510]]);
 function readFloor(){
  const data=nav.getImageData(0,0,field.width,field.height).data,mask=new Uint8Array(field.width*field.height);
  for(let i=0;i<mask.length;i++)mask[i]=data[i*4+3]>=100;
  nav.clearRect(0,0,width,Math.ceil(height));return mask;
 }
 // These are the only seams on which a step may change the walking plane.
 const westRamp=[[84,563],[107,580],[145,591],[185,596],[224,595],[264,593],[280,590]];
 const southRamp=[[705,646],[716,649],[732,649],[743,645]];
 const stairsToe=[[682,449],[694,446],[706,443]];
 const oasisMouth=[[231,331],[252,328]];
 const ravineMouth=[[932,343],[944,352]];
 if(healingOasis){
  // Two western arms merge into one deck. Keep the gap beneath on its
  // own walking plane and trace the paving between the narrower rails.
  nav.clearRect(508,480,138,42);
  fill([[483,478],[497,487],[508,494],[521,501],[538,502],[551,501],
   [565,498],[581,497],[600,497],[617,499],[629,499],[644,489],[657,480],
   [663,488],[649,497],[640,506],[653,519],[662,525],[653,534],[642,522],
   [629,509],[618,506],[600,504],[580,503],[564,504],[551,507],[537,511],
   [521,515],[506,519],[488,525],[473,530],[476,519],[489,513],[498,505],
   [491,497],[480,489]]);
  // The northeast camp ramp joins the open apron beside the colonnade.
  corridor([[991,167],[965,156],[938,157],[904,157],[879,152],[866,147],[882,142],[903,124],[925,108],[947,97]],17);
  corridor([[238,322],[241,332],[248,343]],17);
  corridor([[1025,386],[1003,380],[979,366],[961,350],[944,345],[936,347],[927,352]],15);
  // Landing below the smaller boss door on the latest artwork.
  pad(1148,312,22,11);
  fill([[1073,300],[1122,297],[1148,298],[1195,305],[1227,316],[1215,327],[1189,329],[1158,321],[1127,320],[1098,320],[1075,315]]);
  corridor([[1145,338],[1144,328],[1148,314],[1148,306]],19);
 }
 if(terrainOnly){
  // End each raised approach on the visible paving. The ravine stays below.
  nav.clearRect(507,479,141,58);
  fill([[496,481],[510,492],[521,501],[531,506],[539,511],[538,516],[532,521],
   [519,525],[507,529],[496,532],[491,522],[510,515],[515,509],[504,498],[493,491]]);
  fill([[659,479],[662,486],[643,494],[631,502],[624,508],[625,514],
   [637,520],[655,528],[652,538],[633,529],[615,523],[613,517],[613,510],
   [622,502],[636,492]]);
  corridor([[628,511],[640,500],[652,489],[667,478],[682,470]],13);
  corridor([[628,517],[650,525],[668,529],[686,538],[706,541],[724,551]],14);
  const stations=Array.from({length:21},(_,i)=>i/20);
  const deckEdge=(t,near)=>[bridge.x+t*bridge.w,bridge.y+(near?.34-.102*arch(t):.205-.10*arch(t))*bridge.h];
  fill([...stations.map(t=>deckEdge(t,false)),...stations.reverse().map(t=>deckEdge(t,true))]);
  // The four empty pads now have a paved perimeter.
  for(const [x,y,rx,ry] of [[177,85,86,32],[956,86,83,31],[168,515,66,31],[1022,544,73,29]]){
   pad(x,y,rx,ry);
  }
  for(const {cut,surface} of desertTerrainRoadCorrections){
   nav.clearRect(...cut);
   fill(surface);
  }
  for(const area of desertTerrainSand.road)fill(area);
 }
 corridor(westRamp,13);corridor(southRamp,14);
 const roadFloor=readFloor();
 corridor(westRamp,13);corridor(southRamp,14);
 fill([[78,561],[101,569],[150,587],[223,587],[278,585],[312,594],[354,596],[394,587],[455,575],[496,559],[541,548],[564,539],[584,540],[598,548],[572,561],[542,569],[508,582],[469,600],[446,615],[425,638],[409,645],[389,633],[402,612],[364,617],[321,624],[292,627],[276,618],[224,613],[192,622],[162,618],[126,607],[98,591]]);
 corridor([[720,650],[731,657],[700,666],[657,676],[612,678],[561,679],[521,668],[489,651],[461,640],[435,625],[417,610],[442,596],[485,580],[521,566],[558,553],[580,542]],19);
 corridor([[582,547],[585,531],[585,517],[584,503],[584,486],[587,471],[601,462],[626,464],[656,460],[680,452],[694,446]],19);
 corridor(stairsToe,9);
 if(healingOasis){
  // Follow the canyon floor through the widened pinch point and up toward
  // the north. Only the marked sandy spur switches to the paved road.
  corridor([[741,548],[773,538],[816,515],[852,490],[896,457],[923,432],[920,413],[892,394],[882,376],[885,358],[878,336],[861,313],[847,292],[853,275],[881,256],[910,230],[938,217]],24);
  corridor([[883,376],[898,367],[914,356],[936,347],[944,345]],17);
 }
 if(terrainOnly){
  for(const area of desertTerrainSand.lower)fill(area);
  // Return to the road plane at the low southern curb. Retain overlap
  // across the lip, without projecting the lower floor onto the paving.
  nav.clearRect(175,568,62,23);
 }
 const lowerFloor=readFloor();
 corridor(stairsToe,9);
 // Three distinct stair flights meet broad landings. Their rock faces stay solid.
 fill([[679,451],[707,444],[667,378],[640,385]]);
 fill([[643,392],[673,383],[665,367],[696,362],[736,347],[751,335],[746,319],[715,318],[697,328],[659,334],[634,327],[595,334],[559,325],[493,305],[454,292],[415,283],[407,292],[435,308],[477,325],[516,338],[558,351],[593,360],[629,371]]);
 fill([[534,341],[600,354],[628,307],[574,297]]);
 fill([[525,302],[571,306],[627,310],[661,299],[658,287],[632,286],[611,293],[566,285],[535,280],[498,267],[477,264],[473,279]]);
 fill([[581,298],[633,308],[654,267],[606,262]]);
 fill([[598,270],[651,276],[668,264],[656,257],[613,255]]);
 const templeFloor=readFloor();
 const floors={road:roadFloor,lower:lowerFloor,temple:templeFloor};
 if(healingOasis){
  corridor([[241,332],[248,345],[256,360],[265,383],[271,409],[284,437],[297,450],[316,459],[333,462],[347,478]],22);
  pad(well.x,well.y,well.rx+3,well.ry+3);
  fill([[316,454],[344,453],[364,466],[378,478],[375,490],[331,496],[313,478],[311,465]]);
  if(terrainOnly)for(const area of desertTerrainSand.oasis)fill(area);
  nav.clearRect(0,0,width,331);
  floors.oasis=readFloor();
 }
 function onSeam(points,x,y,distance){
  return points.slice(1).some(([bx,by],i)=>{
   const [ax,ay]=points[i],dx=bx-ax,dy=by-ay,t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy)));
   return Math.hypot(x-ax-t*dx,y-ay-t*dy)<=distance;
  });
 }
 function clearOfProps(x,y,plane){
  return !relief.inFoot(x,y,plane)&&!landscape?.blocks(x,y,plane)&&!blockers.get(plane)?.(x,y);
 }
 const {setNavigationEdits,navigationMask,inspectLink,step,walkable}=createTerrainNavigation({
  width,height,clearOfProps,
  baseOpen(x,y,plane,useDefaultPaths){
   return useDefaultPaths&&floors[plane]?.[Math.floor(y*2)*field.width+Math.floor(x*2)];
  },
  walkSeams(actor,x,y,plane){
   for(const [curve,depth,a,b] of links){
    const next=plane===a?b:plane===b?a:null;
    if(next&&onSeam(curve,x,y,depth)&&onSeam(curve,actor.x,actor.y,depth)&&walkable(x,y,next)){
     Object.assign(actor,{x,y,atlasLevel:next});return;
    }
   }
  }
 });
 function setTerrainEdits(edits){
  relief=desertTerrainRelief(edits.rocks);
  if(propLayout){propLayout.apply(edits.props);indexProps()}
  const temple=regional&&props.find(p=>p.key==='temple');
  if(temple){
   const {left,right,top,bottom}=mineDoorOpening(temple,temple.h);
   const landing={kind:'add',level:temple.level,points:[[left,top],[right,top],[right,bottom+13],[left,bottom+13]]};
   setNavigationEdits({...edits,zones:[...edits.zones,landing]});
  }else setNavigationEdits(edits);
 }
 const links=[[westRamp,9,'road','lower'],[southRamp,10,'road','lower'],[stairsToe,15,'lower','temple']];
 if(healingOasis)links.push([oasisMouth,27,'road','oasis'],[ravineMouth,22,'road','lower']);
 if(terrainOnly)links.push([[[172,599],[203,599],[236,595]],8,'road','lower']);
 const props=dressed?desertDressedProps(chests,gate,camps,well):terrainOnly?[]:[...camps.map(p=>({key:p.key,x:p.x,y:p.base,w:p.w})),...chests];
 let propLayout=null,blockers;
 function indexProps(){
  if(regional)for(const p of props){
   if(p.key==='camp'){p.baseOutline=mineCampBaseOutline;p.baseOffset=p.w*.09}
   if(p.key==='dressedGate')p.doorway=[.29,.72,.92];
   if(p.key==='temple')p.doorway=[.445,.565,.76];
  }
  blockers=new Map(Object.keys(floors).map(level=>[level,mineCollisionIndex(props.filter(p=>(p.level||'road')===level),art)]));
 }
 const preview=new Image();
 const previewUrl=terrainOnly?'floor-2-desert-prop-scale/overview-terrain-only.png':
  healingOasis?'floor-2-desert-prop-scale/overview-healing-oasis-bridge-narrow.png':'floor-2-desert-20-tiles/preview.jpg';
 preview.src=terrainOnly?terrainLocalArt.preview:previewUrl;
 function loadOverview(onload){
  if(!preview.complete)preview.addEventListener('load',onload,{once:true});
 }
 const tileRoot=terrainOnly?'floor-2-desert-prop-scale/terrain-detail-30/tiles':
  healingOasis?'floor-2-desert-prop-scale/healing-oasis-detail-80/tiles':'floor-2-desert-20-tiles/tiles';
 const pixelWidth=healingOasis?1670:1672,pixelHeight=healingOasis?942:941;
 const tiles=[],loadedTiles=new Map(),rows=terrainOnly?5:healingOasis?8:4,columns=terrainOnly?6:healingOasis?10:5;
 // Match the crop grid's ties-to-even rounding on fractional row boundaries.
 const edge=(n,total,count,span)=>{const p=total*n/count;return (healingOasis&&p%2===.5?Math.floor(p):Math.round(p))*span/total};
 for(let row=0;row<rows;row++)for(let col=0;col<columns;col++){
  tiles.push({l:edge(col,pixelWidth,columns,width),r:edge(col+1,pixelWidth,columns,width),t:edge(row,pixelHeight,rows,height),b:edge(row+1,pixelHeight,rows,height),
   id:'r'+(row+1)+'c'+(col+1)});
 }
 function loadTile(t){
  const image=t.image=new Image();
  image.onerror=()=>{
   if(!terrainOnly){t.failed=true;return}
   image.onerror=()=>{t.failed=true};
   const packet=document.createElement('script');
   packet.src=tileRoot+'/../offline/'+t.id+'.js';
   packet.onload=()=>{
    if(packet.terrainTile)image.src=packet.terrainTile;
    else t.failed=true;
    packet.remove();
   };
   packet.onerror=()=>{t.failed=true;packet.remove()};
   document.head.append(packet);
  };
  image.crossOrigin='anonymous';image.src=regionalMedia[tileRoot+'/'+t.id+'.webp'];
 }
 function drawGround(c,view){
  if(preview.naturalWidth)c.drawImage(preview,0,0,width,height);
  const now=performance.now();
  const m=c.getTransform(),px=x=>(Math.round(m.a*x+m.e)-m.e)/m.a,py=y=>(Math.round(m.d*y+m.f)-m.f)/m.d;
  for(const t of tiles){
   if(t.r<view.x||t.l>view.x+view.w||t.b<view.y||t.t>view.y+view.h)continue;
   if(!t.image&&!t.failed)loadTile(t);
   if(healingOasis){loadedTiles.delete(t);loadedTiles.set(t,now)}
   const left=px(t.l),top=py(t.t),w=px(t.r)-left,h=py(t.b)-top;
   if(t.image?.complete&&t.image.naturalWidth)c.drawImage(t.image,left,top,w,h);
  }
  while(loadedTiles.size>24){
   const [oldest,lastSeen]=loadedTiles.entries().next().value;
   if(now-lastSeen<2000)break;
   loadedTiles.delete(oldest);oldest.image=null;
  }
 }
 function drawBridge(c,hero,front=false){
  if(!bridge?.image.complete||!bridge.image.naturalWidth)return;
  const {x,y,w,h}=bridge;
  if(front&&hero.atlasLevel==='lower'&&hero.y>y+h)return;
  c.save();
  if(!front){
   c.fillStyle='#35231e50';c.beginPath();c.ellipse(x+w*.49,y+h*.84,w*.47,h*.21,-.11,0,Math.PI*2);c.fill();
  }else if(hero.atlasLevel!=='lower'){
   if(hero.y>y+.51*h){c.restore();return}
   c.beginPath();c.moveTo(x,y+.34*h);
   for(let i=1;i<=20;i++)c.lineTo(x+w*i/20,y+h*(.34-.102*arch(i/20)));
   c.lineTo(x+w,y+h);c.lineTo(x,y+h);c.closePath();c.clip();
  }
  c.drawImage(bridge.image,x,y,w,h);c.restore();
 }
 const maxOasisDepth=dressed?.70:1;
 const depth=(x,y,level='road')=>(dressed||!terrainOnly)&&level===well.level?
  maxOasisDepth*Math.max(0,1-((x-well.x)/well.rx)**2-((y-well.y)/well.ry)**2):0;
 const templeDoor={x:629,y:261,level:'temple',floor:2,kind:'secretTemple',name:'วิหารกลาง',landmark:true};
 const stops=terrainOnly?[
   {x:239,y:324,name:'ทางลาดลงแอ่งทราย'},
   {x:196,y:588,name:'ถนนข้างโขดหินใต้'},
   {x:35,y:465,name:'ขอบทรายโค้งตะวันตก'},
   {x:639,y:511,name:'ทางลงสะพานฝั่งตะวันออก'},
   {x:805,y:267,name:'โค้งบนชั้นหิน'},
   {x:874,y:146,level:dressed?'lower':'road',name:'ทางลาดลานด้านเหนือ'},
   {x:917,y:411,name:'ทางขึ้นร่องหุบ',level:'lower'},
   {x:521,y:518,name:'ทางขึ้นสะพานฝั่งตะวันตก'},
   {x:585,y:539,name:'ใต้สะพาน',level:'lower'},
   {x:695,y:449,name:'เชิงบันไดลานกลาง',level:'lower'},
   ...(dressed?[
    {x:exit.x,y:exit.y+3,name:'ประตูทางเข้า'},
    {x:546,y:75,level:'lower',name:'ซุ้มหินด้านเหนือ',landmark:true},
    {x:777,y:165,level:'lower',name:'แนวเสาหินโบราณ',landmark:true},
    templeDoor,
    {x:well.x,y:well.y,level:well.level,name:'บ่อโอเอซิสฟื้น HP'},
    {x:1145,y:317,name:'หน้าประตูห้องบอส'}
   ]:[])
  ]:healingOasis?[
   {x:239,y:324,name:'ทางลาดลงโอเอซิส'},
   {x:874,y:146,name:'ทางลาดเข้าค่ายเสาหิน'},
   {x:917,y:411,name:'ทางขึ้นร่องหุบ',level:'lower'},
   {x:510,y:509,name:'ทางขึ้นสะพาน'},
   {x:586,y:539,name:'ใต้สะพาน',level:'lower'},
   {x:695,y:449,name:'เชิงบันไดวิหาร',level:'lower'},
   {x:1144,y:318,name:'หน้าประตูบอส'}
  ]:[{x:242,y:593,name:'ทางลงหุบทราย'},{x:586,y:539,name:'ใต้สะพาน',level:'lower'},{x:695,y:449,name:'เชิงบันไดวิหาร',level:'lower'}];
 if(dressed){
  const [entry,north,columns,temple,oasis,boss]=stops.slice(-6);
  propLayout=createDesertPropLayout(props,art,bridge,{
   dressedReturnGate:[exit,entry],dressedNorthGate:[north],colonnade:[columns],
   temple:[temple],dressedOasis:[well,oasis],dressedGate:[gate,boss],dressedBridge:stops.slice(0,10).filter(s=>
    ['ทางลงสะพานฝั่งตะวันออก','ทางขึ้นสะพานฝั่งตะวันตก','ใต้สะพาน'].includes(s.name))
  },camps,chests);
  setTerrainEdits(desertAuthoredTerrain);
 }else indexProps();
 return {name:terrainOnly&&!dressed?'ชั้น 2 · ทดลองเดินบนพื้นทะเลทราย':'ชั้น 2 · ทะเลทรายซากอารยธรรม',atlas:true,scale:healingOasis?1.35:2,desert:true,desertMap:true,terrainOnly,dressed,
  width,height,site,props,camps:terrainOnly&&!dressed?[]:camps,chests:terrainOnly&&!dressed?[]:chests,well,gate,exit,preview,loadOverview,drawGround,drawBridge,bridge,stops,propLayout,
  get relief(){return relief},landscape,step,falls:[],setTerrainEdits,navigationMask,inspectLink,
  interactions:terrainOnly&&!dressed?[exit]:[exit,...camps,...chests,gate,...(dressed?[templeDoor]:[])],depth,healing:(x,y,level)=>depth(x,y,level)>0,surfaceSpeed:()=>1,
  walkable};
}
