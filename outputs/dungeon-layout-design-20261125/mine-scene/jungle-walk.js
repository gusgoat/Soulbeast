'use strict';

// Surveyed along the middle of the paving on the concept map.
const jungleTrailLayout=[
  [40,[[1650,910],[1579,873],[1523,839],[1471,803],[1403,778],[1326,767],[1237,758],[1157,751],[1100,765],[1056,800],[1010,829],[952,835],[891,833],[841,832],[769,849],[689,865],[601,861],[535,857],[473,842],[417,821],[366,803],[315,783],[256,778],[200,764],[136,741],[106,710],[99,679],[106,631],[131,595],[151,570]]],
  [34,[[151,570],[116,536],[93,503],[94,475],[129,449],[171,427],[188,401],[179,381],[145,367],[110,354]]],
  [32,[[151,570],[206,581],[276,599],[335,617],[408,624],[466,634],[501,618],[559,586],[620,574],[671,569],[721,565],[776,570],[832,590],[895,601],[958,611],[1022,628],[1039,665],[1061,697],[1104,728],[1157,751]]],
  [38,[[780,572],[804,542],[823,503],[854,470],[889,443],[926,421],[952,393],[948,375],[914,362],[864,350],[810,340],[766,326],[704,310],[650,299],[600,282],[575,257],[587,235],[620,211],[658,189]]],
  [30,[[1022,628],[1041,606],[1070,575],[1078,553]]],
  [31,[[1400,777],[1425,745],[1471,715],[1510,679],[1530,643],[1529,616],[1505,598],[1445,580],[1370,569],[1305,557],[1240,532]]],
  [35,[[1529,616],[1565,603],[1592,571],[1587,542],[1560,520],[1500,502],[1445,487],[1383,461],[1350,432],[1344,394],[1314,368],[1274,343],[1249,315],[1254,286],[1282,257]]],
  [30,[[1344,394],[1372,375],[1418,359],[1452,362],[1500,375]]],
  [34,[[1282,257],[1327,247],[1372,231],[1408,203],[1454,186],[1501,174],[1521,150]]],
  [38,[[1282,257],[1246,230],[1207,209],[1155,195],[1090,188],[1023,201],[964,196],[912,181],[856,165],[800,168],[752,180],[704,187],[658,189],[610,185],[561,174],[511,170],[463,188],[417,216],[366,232],[315,233],[273,215],[231,200]]],
  [29,[[658,189],[674,169],[692,148],[689,136],[667,125],[633,114]]],
  [26,[[1090,188],[1101,172],[1089,153],[1053,143],[1031,132],[1013,117],[990,105]]],
  [29,[[1252,761],[1227,740],[1206,719],[1211,694],[1248,673],[1287,671],[1323,663]]],
  [28,[[315,783],[340,758],[333,738],[308,730],[282,717]]],
  [26,[[1471,803],[1511,800],[1518,785],[1544,802],[1556,833]]],
  [25,[[952,835],[948,811],[953,792]]],
  [24,[[501,618],[518,644],[535,672],[555,699]]],
  [23,[[208,582],[236,564],[261,550]]]
 ];

function makeJungleWalk(art){
 const width=1672,height=941,preview=art.jungleMap;
 const field=document.createElement('canvas');
 field.width=width;field.height=height;
 const pen=field.getContext('2d',{willReadFrequently:true});
 pen.lineCap=pen.lineJoin='round';
 for(const [w,points] of jungleTrailLayout){pen.lineWidth=w;pen.stroke(mineTrailCurve(points))}
 const entry={x:1556,y:833,kind:'returnDesert',name:'กลับชั้น 2 · ทะเลทราย'};
 const gate={x:231,y:200,kind:'gate',name:'ประตูวิหารมังกรตะวันตก',floor:3};
 const well={x:990,y:105,rx:24,ry:10};
 const camps=[
  {x:633,y:121,name:'ค่ายหน้าผาเหนือ',camp:1,floor:3},
  {x:1521,y:156,name:'ค่ายรากไม้ตะวันออก',camp:2,floor:3},
  {x:282,y:727,name:'ค่ายริมแอ่งน้ำ',camp:3,floor:3},
  {x:1323,y:674,name:'ค่ายใต้ต้นไม้ยักษ์',camp:4,floor:3}
 ];
 const chests=[
  {x:108,y:348,name:'หีบซากหินริมน้ำตก',kind:'atlasChest'},
  {x:1514,y:375,name:'หีบลานเสาหินตะวันออก',kind:'atlasChest'},
  {x:948,y:789,name:'หีบซากหินริมน้ำ',kind:'atlasChest'}
 ];
 const water=[{x:393,y:499,rx:184,ry:64},{x:605,y:754,rx:140,ry:54}];
 function addEllipse(x,y,rx,ry){pen.beginPath();pen.ellipse(x,y,rx,ry,0,0,Math.PI*2);pen.fill()}
 for(const p of [entry,gate,...camps,...chests])addEllipse(p.x,p.y,27,15);
 for(const b of [well,...water])addEllipse(b.x,b.y,b.rx,b.ry);
 pen.lineWidth=26;pen.stroke(mineTrailCurve([[264,552],[286,545],[303,531]]));
 pen.lineWidth=22;pen.stroke(mineTrailCurve([[555,699],[565,714],[574,727]]));
 const mask=pen.getImageData(0,0,width,height).data;
 const walkable=(x,y)=>x>=0&&y>=0&&x<width&&y<height&&mask[4*(Math.floor(y)*width+Math.floor(x))+3]>=128;
 function step(actor,x,y){if(walkable(x,y)){actor.x=x;actor.y=y}}
 const basinDepth=(b,x,y)=>Math.max(0,1-((x-b.x)/b.rx)**2-((y-b.y)/b.ry)**2);
 const depth=(x,y)=>.76*Math.max(basinDepth(well,x,y),...water.map(b=>basinDepth(b,x,y)));
 const stops=[
  {x:1601,y:865,name:'ทางเข้าป่าดงดิบ'},
  {x:363,y:516,name:'แอ่งน้ำใต้น้ำตก'},
  {x:716,y:569,name:'สะพานหินกลางป่า'},
  {x:812,y:340,name:'สะพานรากไม้'},
  {x:1066,y:582,name:'โคนต้นไม้ยักษ์',level:'road',landmark:true},
  {x:605,y:772,name:'แอ่งน้ำซากวิหาร'},
  {...well,name:'บ่อฟื้น HP'},
  {...gate,name:'หน้าประตูวิหารมังกรตะวันตก'}
 ];
 function drawGround(c,v){
  const x=Math.max(0,Math.floor(v.x)),y=Math.max(0,Math.floor(v.y));
  const w=Math.min(width-x,Math.ceil(v.x+v.w)-x),h=Math.min(height-y,Math.ceil(v.y+v.h)-y);
  c.drawImage(preview,x,y,w,h,x,y,w,h);
 }
 const fish=[
  {key:'moon_tortoise',x:694,y:756,rx:23,ry:12,phase:.2},
  {key:'amabie',x:508,y:502,rx:33,ry:14,phase:.6}
 ];
 return {name:'ชั้น 3 · ป่าดงดิบรากอารยธรรม',jungle:true,atlas:true,scale:.90,width,height,
  preview,drawGround,drawBridge(){},relief:{pieces:[]},props:[],falls:[],entry,exit:entry,gate,well,camps,chests,stops,fish,
  spawn:{x:1590,y:858,atlasLevel:'road',under:false},interactions:[entry,gate,...camps,...chests],
  step,walkable,depth,healing:(x,y)=>basinDepth(well,x,y)>0,surfaceSpeed:()=>1};
}
