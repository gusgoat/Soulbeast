'use strict';
// The sprite, walking edge and stair opening share these projected contours.
function desertShelf(cx,cy,rx,ry,rise,stairX,stairWidth,{outline,run=0,ramp=false,flight,bend=0,cross=0}={}){
 function reach(x){
  const u=(x-cx)/rx;
  return ry*Math.sqrt(Math.max(0,1-u*u))*(1+.057*Math.sin(13*u)+.034*Math.sin(22*u+.6)+.020*Math.cos(32*u));
 }
 // Each survey column gives the rear and front lip of the same rock formation.
 function edge(x,side){
  if(!outline)return cy+(side===2?1:-1)*reach(x);
  let i=1;while(i<outline.length-1&&x>outline[i][0])i++;
  const a=outline[i-1],b=outline[i],t=Math.max(0,Math.min(1,(x-a[0])/(b[0]-a[0])));
  return a[side]+(b[side]-a[side])*t;
 }
 const front=x=>edge(x,2),back=x=>edge(x,1);
 const lift=rise*.75,lip=flight?flight[0]:front(stairX)-3,toe=flight?flight[1]:front(stairX)+rise+(ramp?10:5);
 const fraction=y=>Math.max(0,Math.min(1,(toe-y)/(toe-lip)));
 const rampX=y=>{const t=1-fraction(y);return stairX+run*t+4*bend*t*(1-t)};
 const top=new Path2D();
 for(let i=0;i<=100;i++){const x=cx-rx+2*rx*i/100;if(i)top.lineTo(x,front(x));else top.moveTo(x,front(x))}
 for(let i=100;i>=0;i--){const x=cx-rx+2*rx*i/100;top.lineTo(x,back(x))}
 top.closePath();
 function blocked(x,y){
  const dx=x-cx,dy=y-cy,margin=2;
  if(Math.abs(dx)>rx+margin||Math.abs(dy)>ry*1.14+rise+margin)return false;
  const py=y-cross*(x-rampX(y))/stairWidth;
  if(Math.abs(x-rampX(py))<stairWidth*.42&&y>back(x)+margin&&py>=Math.min(lip,front(x))-4)return false;
  if(y<back(x)-margin||y>front(x)+rise+margin)return false;
  return Math.abs(dx)>rx-margin||y<=back(x)+margin||y>=front(x)-margin;
 }
 function elevation(x,y){
  const py=y-cross*(x-rampX(y))/stairWidth;
  if(py>=Math.min(lip,front(x))-4&&py<=toe&&Math.abs(x-rampX(py))<stairWidth*.5)return lift*fraction(py);
  return Math.abs(x-cx)<=rx&&y>=back(x)&&y<=front(x)?lift:0;
 }
 return {cx,cy,rx,ry,rise,stairX,stairWidth,front,back,top,blocked,lift,elevation,lip,toe,rampX,run,ramp,cross,base:0};
}
// Both pools sit on the same low shelf. Its outer slope eases into the trail.
function oasisDepression(x,y){
 const radius=Math.hypot((x-231)/66,(y-330)/48);
 const t=Math.max(0,Math.min(1,(1.12-radius)/.48));
 return 7*t*t*(3-2*t);
}
// Coordinates follow the two-region desert survey, at half the atlas resolution.
function makeDesertFloor(site,art){
 const width=836,height=471;
 const roads=[
  [[44,232],[75,232],[102,226],[143,216],[171,212],[205,208],[224,197],[244,176],[265,156],[287,141],[314,132],[345,125],[365,115],[376,103]],
  [[102,226],[99,207],[88,186],[63,158],[55,145],[60,130],[74,115],[100,106],[129,102],[151,101],[177,103],[207,97],[240,85],[264,79],[291,77],[320,80],[348,86],[365,92],[376,103],[399,101],[420,101],[442,106],[465,116],[494,127],[524,132],[548,131],[573,125],[600,118],[626,114],[657,115],[681,112],[706,102],[733,94],[756,92],[781,93],[805,99],[835,115]],
  [[177,103],[163,133],[174,148],[199,167],[205,183],[205,207]],
  [[177,103],[178,92],[170,80],[154,71],[125,64]],
  [[345,81],[367,70],[375,62],[365,48]],[[657,114],[681,103],[690,88],[681,77],[664,70],[644,65]],
  [[657,114],[631,145],[642,175],[665,205],[682,256],[716,250],[756,239],[768,218]],
  [[682,256],[660,252],[646,239],[627,231]],[[534,170],[535,179],[525,190],[514,202],[516,212],[548,232],[568,249],[553,264],[527,273],[493,287],[476,304],[430,329]],
  [[205,208],[218,215],[231,231],[231,256],[240,269],[257,279],[288,291],[306,302],[319,314],[333,325],[350,330],[369,331],[391,329],[413,329],[428,332],[451,345],[475,360],[495,373],[523,376],[555,373],[588,365],[600,346],[615,330],[634,319],[655,307],[671,290],[680,270],[687,255]],
  [[94,228],[65,238],[37,263],[28,292],[49,324],[44,352],[60,380],[107,396],[160,395],[217,382],[269,359],[313,357],[365,335]],
  [[269,359],[249,345],[227,338],[214,323],[204,306]],[[309,299],[288,316],[270,331],[249,345]],
  [[160,395],[134,385],[133,375],[147,363],[137,355],[114,348]],[[589,361],[626,389],[674,407],[706,406],[721,393],[715,380],[699,373],[681,368]],
  [[492,376],[463,393],[456,408],[477,423]],[[100,226],[135,217],[157,205],[162,190],[144,174]],
  [[428,332],[445,322],[466,310],[488,299]],[[474,305],[458,295],[436,256],[405,243],[381,230],[396,202],[404,200],[417,177]],
  [[523,131],[528,118],[524,108],[516,104]]
 ];
 const trails=roads.map(mineTrailCurve);
 const oasis={x:230,y:321,rx:15,ry:8},well={x:239,y:340,rx:9,ry:5};
 function coast(a){return 1+.10*Math.sin(3*a+.6)+.065*Math.cos(5*a-.5)+.04*Math.sin(8*a)}
 const shore=new Path2D();
 for(let i=0;i<=96;i++){
  const a=i*Math.PI/48,r=coast(a),x=oasis.x+oasis.rx*r*Math.cos(a),y=oasis.y+oasis.ry*r*Math.sin(a);
  if(i)shore.lineTo(x,y);else shore.moveTo(x,y);
 }
 shore.closePath();
 const exit={x:44,y:228,kind:'descend',name:'ลงบันไดกลับชั้น 1'};
 const campSites=[[125,64,'ค่ายสันทราย'],[644,65,'ค่ายเสาหิน'],[114,348,'ค่ายทางเกวียน'],[681,368,'ค่ายคาราวาน']];
 const camps=campSites.map(([x,y,name],i)=>({x,y,name,camp:i+1,floor:2}));
 const gate={x:768,y:218,kind:'gate',name:'วิหารเคอร์เบอรัส',floor:2};
 const sentries=[{x:414,y:191,key:'sand_colossus',name:'ยักษ์ทรายผู้เฝ้าซากวิหาร',hp:75},
  {x:477,y:423,key:'manticore',name:'แมนติคอร์',hp:50}];
 for(const s of sentries){s.kind='sentry';s.maxHp=s.hp}
 const interactions=[exit,...camps,gate,...sentries];
 // These lips follow the atlas silhouette. The outer stair approaches the
 // central mesa from the southeast; the two inner flights turn northeast.
 const campRamps=[[153,69,178,94,7],[662,70,686,95,8],[140,356,135,376,8],[697,372,716,394,7]];
 const shelves=[
  desertShelf(389,201,126,65,14,436,18,{run:22,cross:-4,flight:[255,294],outline:[[263,202,202],[287,184,223],[318,166,234],[350,153,239],[390,144,246],[422,141,253],[440,142,252],[475,149,242],[501,162,232],[515,177,177]]}),
  desertShelf(401,193,77,43,9,396,31,{run:-15,cross:5.8,flight:[204,228],outline:[[324,185,185],[343,166,201],[373,157,216],[395,154,217],[428,155,209],[461,164,205],[478,179,179]]}),
  desertShelf(417,171,40,23,7,417,26,{run:-13,cross:4.3,flight:[179,200],outline:[[377,168,168],[391,155,179],[408,149,184],[429,151,184],[444,160,179],[457,167,167]]}),
  ...camps.map((s,i)=>{
   const [x,y,bx,by,bend]=campRamps[i];
   return desertShelf(s.x,s.y-6,38,17,7,x,15,{run:bx-x,flight:[y,by],bend,ramp:true});
  }),
  desertShelf(766,208,34,22,9,765,36,{run:-14,cross:5,flight:[212,237]}),
  desertShelf(364,42,22,13,6,370,12,{run:6,ramp:true}),
  desertShelf(141,168,26,15,6,152,12,{run:9,ramp:true}),
  desertShelf(627,225,23,13,5,637,13,{run:9,ramp:true})];
 const bridge={x:392,y:330,w:54,h:38,top:317};
 // Relative relief inferred from the atlas (it has no height scale). Flat pads
 // preserve the landings. The spaces between survey stations are graded roads.
 const stations=[
  [44,228,22,14,2],[100,225,12,9,4],[176,105,20,11,12],[268,74,15,12,17],
  [345,78,10,8,15],[365,48,31,30,16],[125,64,45,35,13],[644,65,46,36,17],
  [517,119,24,15,12],[591,124,13,9,14],[657,114,19,12,17],[797,99,18,12,21],
  [141,168,39,32,5],[205,207,15,10,7],[230,254,12,9,3],[50,319,12,9,-1],
  [231,331,39,32,0],[163,393,18,10,3],[114,348,46,35,4],[312,355,12,8,8],
  [392,333,33,21,11],[389,200,128,73,11],[460,295,10,7,8],[537,280,12,10,10],
  [627,225,38,32,7],[682,255,15,11,10],[766,208,45,42,14],
  [479,416,42,32,-1],[492,375,15,9,4],[589,361,12,10,8],[681,368,47,36,10]
 ];
 // A small, shared height grid supplies the ground projection and all sprites.
 const spacing=2,cols=Math.ceil(width/spacing)+1,rows=Math.ceil(height/spacing)+1;
 const pins=new Float32Array(stations.length);
 const heights=new Float32Array(cols*rows);
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
  const x=i*spacing,y=j*spacing;let sum=0,weights=0;
  for(let n=0;n<stations.length;n++){
   const [cx,cy,rx,ry,z]=stations[n];
   const dx=Math.max(0,Math.abs(x-cx)-rx),dy=Math.max(0,Math.abs(y-cy)-ry);
   const d=dx*dx+dy*dy;
   const t=d>=144?0:1-Math.sqrt(d)/12;pins[n]=t*t*(3-2*t);
   const w=1/((16+d)*(16+d));sum+=w*z;weights+=w;
  }
  let level=sum/weights;
  for(let n=0;n<stations.length;n++)level+=(stations[n][4]-level)*pins[n];
  heights[j*cols+i]=level-oasisDepression(x,y);
 }
 // Limit the grade between adjacent survey samples. Even the steepest bend
 // must retain a positive projected width in the camera's vertical direction.
 const grade=spacing*.55;
 for(let n=0;n<heights.length;n++){
  if(n%cols)heights[n]=Math.min(heights[n],heights[n-1]+grade);
  if(n>=cols)heights[n]=Math.min(heights[n],heights[n-cols]+grade);
 }
 for(let n=heights.length-1;n>=0;n--){
  if(n%cols<cols-1)heights[n]=Math.min(heights[n],heights[n+1]+grade);
  if(n+cols<heights.length)heights[n]=Math.min(heights[n],heights[n+cols]+grade);
 }
 function baseElevation(x,y){
  const u=Math.max(0,Math.min(cols-1.001,x/spacing)),v=Math.max(0,Math.min(rows-1.001,y/spacing));
  const i=Math.floor(u),j=Math.floor(v),a=j*cols+i,s=u-i,t=v-j;
  return (heights[a]*(1-s)+heights[a+1]*s)*(1-t)+(heights[a+cols]*(1-s)+heights[a+cols+1]*s)*t;
 }
 for(let i=0;i<shelves.length;i++){
  const s=shelves[i];s.base=baseElevation(s.cx,s.cy);
  for(const lower of shelves.slice(0,i))s.base+=lower.elevation(s.cx,s.cy);
 }
 function terrainElevation(x,y){
  let height=baseElevation(x,y);
  for(const shelf of shelves)height+=shelf.elevation(x,y);
  return height;
 }
 function surfaceSpeed(x,y,dx,dy){
  const distance=Math.hypot(dx,dy);if(!distance)return 1;
  const rise=terrainElevation(x+dx/distance,y+dy/distance)-terrainElevation(x,y);
  return 1/Math.hypot(1,rise);
 }
 function onBridge(x,y){return Math.abs(x-bridge.x)<=bridge.w*.48&&Math.abs(y-bridge.y)<=5}
 function bridgeLift(x){
  const u=Math.min(1,Math.abs(x-bridge.x)/(bridge.w*.48));
  return 5.4*(1-u*u);
 }
 const terraces=[[44,221,25,17],[231,333,43,32],[477,419,23,14]];
 const floor=new Path2D();
 for(const [x,y,rx,ry] of terraces){floor.moveTo(x+rx,y);floor.ellipse(x,y,rx,ry,0,0,Math.PI*2)}
 const field=mineFloorField(width,height,c=>{
  c.fill(floor);c.lineJoin=c.lineCap='round';c.lineWidth=17;
  for(const path of trails)c.stroke(path);
  for(const s of shelves){
   c.fill(s.top);c.lineWidth=5;c.stroke(s.top);c.lineWidth=s.stairWidth+2;
   c.beginPath();c.moveTo(s.rampX(s.lip),s.lip);
   for(let y=s.lip+1;y<=s.toe;y++)c.lineTo(s.rampX(y),y);
   c.lineTo(s.rampX(s.toe),s.toe);c.stroke();
  }
 },3);
 function value(x,y){return x>=0&&y>=0&&x<width&&y<height?field.values[Math.floor(y)*width+Math.floor(x)]:0}
 const props=[];
 function place(key,x,y,w){props.push({key,x,y,w})}
 place('temple',422,174,59);place('returnGate',41,224,38);place('desertGate',768,207,58);
 for(const s of camps)place('camp',s.x,s.y-8,44);
 place('desertColumn',329,191,6);place('desertColumn',352,191,6);place('effigy',463,223,19);
 place('desertColumn',118,162,7);place('desertColumn',615,227,5);place('desertColumn',438,417,6);
 place('colonnade',513,100,65);place('brokenArch',362,43,26);
 place('caravanGoods',484,417,10);place('gear',146,173,7);place('gear',637,227,7);
 for(const camp of camps)place('gear',camp.x-12,camp.y+1,6);
 for(const [x,y,w] of [[204,315,23],[216,305,19],[250,310,21],[250,326,13]])place('palm',x,y,w);
 for(const [x,y] of [[117,204],[184,199],[224,201],[160,89],[190,89],[321,66],
  [351,80],[362,100],[255,149],[326,122],[566,244],[614,114],[645,96],
  [685,242],[713,238],[734,202],[789,208],[365,320],[419,322],[484,294],
  [307,291],[61,359],[175,382],[254,345],[502,359],[574,354]])place('brazier',x,y,4);
 // Place rocky ridges in the gaps between the surveyed routes. Check each
 // rock's lower silhouette against the navigation field before keeping it.
 let seed=2077;
 function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 function outcrop(x,y,w){
  const key='sandstone'+(1+Math.floor(random()*8)),im=art[key];
  const h=Math.min(w*.93,w*im.height/im.width);
  const rock={key,x,y,w,h,flip:random()<.5,profile:rockProfile(im)};
  if(Math.abs(x-bridge.x)<bridge.w*.52+w*.45&&Math.abs(y-bridge.y)<19)return;
  for(let py=Math.floor(y-h);py<=y+1;py+=2)for(let px=Math.floor(x-w*.5);px<x+w*.5+1;px+=2)
   if(value(px,py)>120&&hitsMineRock(rock,px,py))return;
  props.push(rock);
 }
 const ridges=[
  [[-18,107],[18,62],[56,33],[111,15],[165,22],[202,61],[227,71]],
  [[269,47],[295,18],[345,7],[405,18],[447,3],[517,31],[572,13],[637,22],[693,42],[714,77]],
  [[758,63],[800,62],[850,89]],[[74,196],[96,162],[135,144],[156,132]],
  [[182,166],[209,137],[229,109],[245,89]],[[272,219],[297,196],[312,173]],
  [[383,90],[402,69],[425,45],[449,33]],[[524,229],[542,204],[572,181],[600,155]],
  [[676,191],[701,161],[732,144],[757,123],[811,130],[843,156]],
  [[63,317],[87,281],[125,262],[157,254],[190,260]],
  [[282,277],[315,256],[341,251]],[[21,432],[81,440],[126,425],[159,412]],
  [[161,467],[188,445],[209,419]],[[368,424],[394,396],[424,378],[451,379]],
  [[635,354],[662,334],[690,325],[716,330],[745,356]],[[733,429],[766,399],[786,367],[827,352]]
 ];
 for(const ridge of ridges)for(let i=1;i<ridge.length;i++){
  const [ax,ay]=ridge[i-1],[bx,by]=ridge[i],len=Math.hypot(bx-ax,by-ay);
  for(let t=0;t<len;t+=10+random()*9)outcrop(ax+(bx-ax)*t/len,ay+(by-ay)*t/len+random()*5,21+random()*29);
 }
 for(let row=4;row<height;row+=11)for(let col=3;col<width;col+=13){
  const x=col+random()*10,y=row+random()*9;
  if(value(x,y)>80)continue;
  const near=value(x+10,y)||value(x-10,y)||value(x,y-10)||value(x,y+10);
  if(random()<(near?.74:.12))outcrop(x,y,near?7+random()*15:8+random()*16);
  else if(!near&&random()<.18)place(random()<.25?'cactus':'dryGrass',x,y,3+random()*4);
 }
 // Embed individual outcrops into the terrace lips. Leave a clear corridor
 // around the entire swept footprint of each angled stair or curved ramp.
 for(const [n,s] of shelves.entries()){
  for(let x=s.cx-s.rx+4;x<s.cx+s.rx-3;x+=6+random()*8){
   const w=(n<3?10:5)+random()*(n<3?12:6),y=s.front(x)+s.rise*.75;
   if(shelves.some(r=>y>=r.lip-w&&y<=r.toe+w&&Math.abs(x-r.rampX(y))<r.stairWidth*.6+w*.6))continue;
   if(interactions.some(p=>Math.hypot(p.x-x,p.y-y)<w*.6+6))continue;
   const key='sandstone'+(1+Math.floor(random()*8)),im=art[key];
   props.push({key,x,y,w,h:Math.min(w*.68,w*im.height/im.width),flip:random()<.5});
  }
 }
 for(const [key,x,y,w] of [
  ['sandstone2',392,169,9],['sandstone7',442,177,10],['sandstone4',348,199,12],
  ['sandstone1',450,215,12],['desertColumn',374,197,6],['desertRock',397,246,6],
  ['dryGrass',365,217,4],['dryGrass',441,198,4],['desertRock',432,187,5],
  ['sandstone4',212,320,8],['sandstone3',243,313,6],['desertRock',220,328,4]
 ])place(key,x,y,w);
 const blocked=mineCollisionIndex(props,art);
 // Baselines of the visible rail runs (atlas pixels at half size). Breaks
 // coincide with junctions, approaches to buildings, and the ends of bridges.
 const railRuns=[
  [[69,116],[88,108],[108,103],[131,100],[152,100]],
  [[193,95],[207,90.7],[220,86],[235,81.2],[250,77.2],[269,74.4],[289,74],[313,75.2]],
  [[388,99],[406,96],[423,97],[440,102],[457,109]],
  [[484,130],[505,136],[528,138],[548,136],[566,132]],
  [[582,118],[605,112],[628,109],[645,109]],
  [[698,102],[718,94],[742,88],[761,86],[783,88],[802,92]],
  [[108,222],[128,216],[150,212],[170,208],[187,205]],
  [[44,375],[55,387],[73,395],[94,399],[119,401],[140,401]],
  [[170,390],[191,386],[211,379],[230,370],[250,363]],
  [[278,361],[296,359],[316,356],[334,352],[351,345]],
  [[454,348],[471,359],[484,365]],[[509,380],[529,381],[549,378],[570,374]],
  [[613,386],[632,399],[654,407],[676,412],[697,411],[712,405]],
  [[702,252],[722,249],[736,245]]
 ];
 const rails=railRuns.flatMap(points=>{
  const pieces=[];
  for(let i=1;i<points.length;i++){
   const [ax,ay]=points[i-1],[bx,by]=points[i],n=Math.ceil(Math.hypot(bx-ax,by-ay)/9);
   for(let j=0;j<n;j++)pieces.push({x:ax+(bx-ax)*j/n,y:ay+(by-ay)*j/n,ex:ax+(bx-ax)*(j+1)/n,ey:ay+(by-ay)*(j+1)/n});
  }
  return pieces;
 });
 function hitsRail(x,y){
  return rails.some(r=>{
   if(x<Math.min(r.x,r.ex)-.55||x>Math.max(r.x,r.ex)+.55||y<Math.min(r.y,r.ey)-.55||y>Math.max(r.y,r.ey)+.55)return false;
   const dx=r.ex-r.x,dy=r.ey-r.y,t=Math.max(0,Math.min(1,((x-r.x)*dx+(y-r.y)*dy)/(dx*dx+dy*dy)));
   return Math.hypot(x-r.x-dx*t,y-r.y-dy*t)<.55;
  });
 }
 function radius(p,x,y){return Math.hypot((x-p.x)/p.rx,(y-p.y)/p.ry)}
 function oasisRadius(x,y){return radius(oasis,x,y)/coast(Math.atan2((y-oasis.y)/oasis.ry,(x-oasis.x)/oasis.rx))}
 function wellRim(x,y){
  const r=radius(well,x,y),a=Math.atan2((y-well.y)/well.ry,(x-well.x)/well.rx);
  return r>.99&&r<1.25&&(a<springFront.start||a>springFront.end);
 }
 return {name:'ชั้น 2 · ทะเลทรายซากอารยธรรม',desert:true,desertMap:true,site,width,height,
  field,floor,roads,trails,rails,props,falls:[],exit,camps,gate,interactions,sentries,well,oasis,shore,shelves,bridge,onBridge,bridgeLift,terrainElevation,baseElevation,surfaceSpeed,
  depth:(x,y)=>Math.max(0,1-Math.min(radius(well,x,y),oasisRadius(x,y))**2),
  healing:(x,y)=>radius(well,x,y)<1,
  walkable:(x,y)=>x>=0&&x<width&&y>=0&&y<height&&value(x,y)>=117&&!hitsRail(x,y)&&!blocked(x,y)&&!wellRim(x,y)&&!shelves.some(s=>s.blocked(x,y))&&
   !(Math.abs(x-bridge.x)<=bridge.w*.48&&Math.abs(y-bridge.y)<22&&!onBridge(x,y))};
}
