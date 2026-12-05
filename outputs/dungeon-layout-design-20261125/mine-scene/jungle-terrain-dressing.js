'use strict';

function jungleTerrainSites(){
 const entry={x:1553,y:853,kind:'returnDesert',name:'กลับชั้น 2 · ทะเลทราย'};
 const gate={x:233,y:204,kind:'gate',name:'ประตูวิหารมังกรตะวันตก',floor:3};
 const secret={x:1088,y:518,kind:'secretGrove',name:'โพรงต้นไม้ยักษ์',floor:3,interactionRadius:14};
 const well={x:990,y:112,rx:12,ry:6,name:'บ่อแช่ฟื้นพลัง'};
 const camps=[
  {camp:1,x:633,y:120,name:'ค่ายหน้าผาเหนือ'},
  {camp:2,x:1521,y:157,name:'ค่ายรากไม้ตะวันออก'},
  {camp:3,x:282,y:724,name:'ค่ายริมแอ่งน้ำ'},
  {camp:4,x:1323,y:668,name:'ค่ายใต้ต้นไม้ยักษ์'}
 ].map(site=>({...site,floor:3}));
 const chests=[
  {x:114,y:354,prop:[108,348],name:'หีบซากหินริมน้ำตก'},
  {x:1495,y:375,name:'หีบลานเสาหินตะวันออก'},
  {x:950,y:794,prop:[952,787],name:'หีบซากหินริมน้ำ'}
 ].map(site=>({...site,kind:'atlasChest'}));
 // Ground-contact points on the original high-resolution rock artwork.
 const torches=[
  [658.5,146.2,19], // Northern ledge
  [191.2,540.8,15], // Rock seam beside the waterfall stairs
  [578.8,613.5,-18], // Rock face at the stone bridge approach
  [1464.7,501,-16], // Gap in the eastern ruins
  [1572,846,-21] // Rocks beside the entrance
 ].map(([x,y,degrees])=>({key:'rockTorch',x,y,w:4,tilt:degrees*Math.PI/180,surface:true}));
 const props=[
  ...camps.map(({x,y})=>({key:'camp',x,y:y-7,w:42,foot:[10,3.6]})),
  ...chests.filter(site=>site.prop).map(({prop:[x,y]})=>({key:'campChest',x,y,w:11})),
  ...torches,
  ...[[609,121],[650,126],[1497,158],[1542,163],[257,724],[307,726],[1298,671],[1347,674],
   [216,204],[251,206],[568,701],[193,582],[1058,573],[1099,570],[1540,848],[1581,851]]
   .map(([x,y])=>({key:'lamp',x,y,w:4.9})),
  ...[[602,116,10],[1546,153,11],[255,704,9],[1339,657,10],[963,111,8],[1057,568,8],[1106,558,12],
   [128,348,8],[925,787,11],[1513,842,9]].map(([x,y,w],i)=>({key:'shrub'+(i%3+1),x,y,w}))
 ];
 return {entry,gate,secret,well,camps,chests,props,interactions:[entry,gate,secret,...camps,...chests]};
}

function createJunglePropLayout(sites,art){
 const propNames={camp:'ค่ายโจร',campChest:'หีบสมบัติ',rockTorch:'คบเพลิงแบบปักซอกหิน',lamp:'โคมไฟตั้งพื้น',
  shrub1:'พุ่มไม้ 1',shrub2:'พุ่มไม้ 2',shrub3:'พุ่มไม้ 3',spring:'บ่อฟื้น HP'};
 const counts=new Map(),catalog=new Map(),movableChests=sites.chests.filter(site=>site.prop);
 const {well,props,chests,interactions}=sites;
 const chestCount=chests.length,interactionCount=interactions.length,addedChests=new Map();
 let activeChests=new Map();
 const spring={key:'spring',x:well.x,y:well.y,w:well.rx*3.04,h:well.ry*4.8,anchorDrop:well.ry*2.22};
 const original=[...props,spring].map(base=>{
  const {key}=base;
  const n=counts.get(key)||0;
  counts.set(key,n+1);
  const visual={...base,h:base.h||base.w*art[key].height/art[key].width};
  if(!catalog.has(key))catalog.set(key,{key,name:propNames[key],visual,addable:key!=='spring'});
  const target=key==='camp'?sites.camps[n]:key==='campChest'?movableChests[n]:key==='spring'?well:null;
  return {id:key+'-'+(n+1),visual,target,origin:target?{...target}:null,required:!!target};
 });
 const byId=new Map(original.map(item=>[item.id,item]));
 let items=[],revision=0;
 function placement(visual,edit={}){
  const scale=edit.scale??1;
  return {...visual,x:edit.x??visual.x,y:edit.y??visual.y,
   w:visual.w*scale,h:visual.h*scale,scale,level:edit.level||'road',
   tilt:edit.angle===undefined?(visual.tilt||0):edit.angle*Math.PI/180,
   anchorDrop:(visual.anchorDrop||0)*scale,foot:visual.foot?.map(v=>v*scale)};
 }
 function apply(edits={}){
  items=[];props.length=0;
  chests.length=chestCount;interactions.length=interactionCount;
  activeChests=new Map();
  for(const {id,visual,target,origin,required} of original){
   const edit=edits[id];
   if(edit?.hidden&&!required)continue;
   const p=placement(visual,edit);
   if(target){
    const dx=(origin.x-visual.x)*p.scale,dy=(origin.y-visual.y)*p.scale;
    const cos=Math.cos(p.tilt),sin=Math.sin(p.tilt);
    Object.assign(target,{x:p.x+dx*cos-dy*sin,y:p.y+dx*sin+dy*cos,level:p.level});
    if(target===well)Object.assign(well,{rx:origin.rx*p.scale,ry:origin.ry*p.scale,tilt:p.tilt});
   }
   items.push({id,p,required});
   if(p.key!=='spring')props.push(p);
  }
  for(const [id,edit] of Object.entries(edits)){
   const type=catalog.get(edit.kind);
   if(byId.has(id)||!type?.addable||edit.hidden)continue;
   const p=placement(type.visual,edit);
   items.push({id,p,required:false});props.push(p);
   if(p.key==='campChest'){
    if(!addedChests.has(id))addedChests.set(id,{kind:'atlasChest'});
    const chest=addedChests.get(id);
    Object.assign(chest,{x:p.x,y:p.y,level:p.level,name:'หีบสมบัติในป่า '+(chests.length-chestCount+1)});
    chests.push(chest);interactions.push(chest);activeChests.set(id,chest);
   }
  }
  revision++;
 }
 function paint(c,{p},{x,y}=p){
  c.save();c.translate(x,y);c.rotate(p.tilt);
  c.drawImage(art[p.key],-p.w/2,p.anchorDrop-p.h,p.w,p.h);c.restore();
 }
 function setChestApproaches(walkable){
  for(const chest of chests){
   const {x,y,level}=chest;
   chest.approach=null;
   let best=Infinity;
   for(let dy=-9;dy<=9;dy++)for(let dx=-9;dx<=9;dx++){
    const distance=Math.hypot(dx,dy-4);
    if(Math.hypot(dx,dy)>9||distance>=best||!walkable(x+dx,y+dy,level))continue;
    best=distance;chest.approach={x:x+dx,y:y+dy};
   }
  }
 }
 function fit(id,walkable){
  const target=byId.get(id)?.target||activeChests.get(id);
  if(target?.kind==='atlasChest')return !!target.approach;
  return !target||walkable(target.x,target.y+(target.camp?1:0),target.level);
 }
 return {apply,paint,fit,setChestApproaches,rotates:true,kinds:[...catalog.values()],get items(){return items},get revision(){return revision}};
}

function makeDungeonWaterEffects(art,basins,rocks,waterfalls=jungleWaterfalls){
 const pools=basins.map((outline,i)=>{
  const xs=outline.map(p=>p[0]),ys=outline.map(p=>p[1]);
  const path=mineShoreline(outline);
  const box=[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];
  for(const [x,y,rx,ry] of rocks){
   if(x<box[0]||x>box[2]||y<box[1]||y>box[3])continue;
   path.moveTo(x+rx,y);path.ellipse(x,y,rx,ry,0,0,Math.PI*2);path.closePath();
  }
  return {path,box,phase:i*.39};
 });
 const cascades=waterfalls.map(([start,end,spread,outline])=>({
  start,end,spread,path:mineShoreline(outline),
  box:[Math.min(...outline.map(p=>p[0])),Math.min(...outline.map(p=>p[1])),
   Math.max(...outline.map(p=>p[0])),Math.max(...outline.map(p=>p[1]))],
  sprayBox:[end[0]-spread*2.25,end[1]-spread*1.8,end[0]+spread*2.25,end[1]+spread]
 }));
 // Bake a soft, irregular cloud once. Each impact reuses it at different ages and sizes.
 const mist=document.createElement('canvas');mist.width=64;mist.height=48;
 const plume=mist.getContext('2d');
 for(const [x,y,r,alpha] of [[31,25,23,.68],[20,29,15,.55],[43,21,17,.46],[27,16,12,.34]]){
  const glow=plume.createRadialGradient(x,y,0,x,y,r);
  glow.addColorStop(0,'rgba(229,249,249,'+alpha+')');
  glow.addColorStop(.53,'rgba(214,241,244,'+alpha*.32+')');
  glow.addColorStop(1,'rgba(201,234,240,0)');
  plume.fillStyle=glow;plume.fillRect(x-r,y-r,r*2,r*2);
 }
 const inView=([l,t,r,b],v)=>l<v.x+v.w&&r>v.x&&t<v.y+v.h&&b>v.y;
 function drawPool(c,pool,texture,scale,time){
  const {path,box:[l,t,r,b],phase}=pool;
  c.save();c.clip(path,'evenodd');c.globalCompositeOperation='screen';
  c.fillStyle=texture;
  texture.setTransform(new DOMMatrix().translate(time*8.5,time*3.4+phase*11).scale(.17*scale,.105*scale));
  c.globalAlpha=.30;c.fillRect(l,t,r-l,b-t);
  texture.setTransform(new DOMMatrix().translate(-time*5.2,time*2.7+phase*19).scale(.244*scale,.14*scale));
  c.globalAlpha=.14;c.fillRect(l,t,r-l,b-t);
  c.globalAlpha=1;
  for(let i=0;i<24;i++){
   const age=(time*(.32+i%4*.052)+i*.376+phase)%1,pulse=Math.sin(age*Math.PI);
   const x=l+(r-l)*(.04+((i*.618)%1)*.9)+age*18;
   const y=t+(b-t)*(.096+((i*.377)%1)*.82)+Math.sin(age*5+i)*3;
   const length=(5+i%6*2.7)*(.44+age*.65);
   const thickness=.60+i%3*.22;
   c.fillStyle='rgba(187,249,234,'+(.54*pulse)+')';
   c.beginPath();c.moveTo(x-length,y+.9);
   c.bezierCurveTo(x-length*.35,y-1.8,x+length*.37,y+1.9,x+length,y-.5);
   c.bezierCurveTo(x+length*.37,y+1.9+thickness,x-length*.35,y-1.8+thickness,x-length,y+.9);
   c.fill();
  }
  c.restore();
 }
 function drawImpact(c,{end:[x,y],spread},time){
  c.save();c.globalCompositeOperation='screen';c.lineWidth=.57;
  for(let i=0;i<4;i++){
   const age=(time*.76+i*.267)%1;
   c.strokeStyle='rgba(205,249,255,'+((1-age)*.68)+')';c.beginPath();
   c.ellipse(x+(i-1.5)*spread*.29,y+2+age*1.4,2+age*spread*.61,.8+age*3.1,0,0,Math.PI*2);c.stroke();
  }
  const count=spread>18?12:spread>8?7:4;
  for(let i=0;i<count;i++){
   const age=(time*(.54+(i%3)*.066)+i/count+x*.013)%1;
   const dx=Math.sin(i*8.23)*(.48+age*.46)*spread+age*spread*.41;
   const px=x+dx,py=y+3-age*(.63+i%3*.22)*spread;
   const w=(.50+age*(.90+(i%4)*.11))*spread,h=w*.62;
   c.globalAlpha=Math.sin(age*Math.PI)*(.25+(i%3)*.05);
   c.drawImage(mist,px-w*.5,py-h*.61,w,h);
  }
  c.restore();
 }
 function draw(c,v,time){
  const visiblePools=pools.filter(p=>inView(p.box,v));
  const visibleFalls=cascades.filter(p=>inView(p.box,v));
  const visibleImpacts=cascades.filter(p=>inView(p.sprayBox,v));
  if(!visiblePools.length&&!visibleFalls.length&&!visibleImpacts.length)return;
  const texture=LiquidEffects.pattern(c,art.water);
  const scale=LiquidEffects.patternScale(texture);
  for(const pool of visiblePools)drawPool(c,pool,texture,scale,time);
  for(const {start:[x,y],end:[ex,ey],spread,path,box:[l,t,r,b]} of visibleFalls){
   c.save();c.clip(path);c.globalCompositeOperation='screen';
   texture.setTransform(new DOMMatrix().translate(x+time*.65,y+time*(spread>20?27:17)).scale(.05*scale,.13*scale));
   c.globalAlpha=.29;c.fillStyle=texture;c.fillRect(l,t,r-l,b-t);c.globalAlpha=1;
   const count=spread>18?14:8;
   for(let i=0;i<count;i++){
    const age=(time*(.62+i%3*.12)+i*.381)%1,dx=Math.sin(i*8.32)*spread*.76;
    const px=x+(ex-x)*age+dx,py=y+(ey-y)*age;
    c.strokeStyle='rgba(205,248,255,'+(.63*Math.sin(age*Math.PI))+')';
    c.lineWidth=.48+i%3*.2;c.beginPath();c.moveTo(px,py);
    c.quadraticCurveTo(px+(ex-x)*.018,py+(ey-y)*.05,px+(ex-x)*.047,py+(ey-y)*.095);c.stroke();
   }
   c.restore();
  }
  for(const impact of visibleImpacts)drawImpact(c,impact,time);
 }
 return draw;
}

const jungleWaterfalls=[
 [[206,296],[263,445],22,[[201,294],[249,294],[267,321],[270,382],[282,426],[273,445],[240,452],[222,423],[213,347]]],
 [[304,291],[343,428],24,[[298,286],[340,294],[359,316],[368,417],[390,426],[373,439],[322,442],[303,410],[302,342]]],
 [[764,426],[660,548],16,[[751,411],[785,423],[786,447],[745,485],[700,527],[682,549],[644,555],[645,532],[695,490],[702,475],[740,447]]],
 [[706,612],[779,693],13,[[693,607],[723,602],[748,625],[747,643],[769,656],[784,675],[808,690],[790,705],[757,691],[732,670],[711,641],[687,628]]],
 [[780,704],[850,770],13,[[762,691],[794,688],[819,705],[835,723],[859,738],[876,755],[856,778],[830,789],[826,765],[811,747],[785,730]]],
 [[583,826],[585,838],12,[[566,822],[599,823],[611,843],[562,845]]],
 [[595,882],[578,920],14,[[575,884],[621,880],[626,903],[605,918],[559,930],[551,911]]],
 [[1371,271],[1371,324],5,[[1366,265],[1378,265],[1380,317],[1375,327],[1365,324]]],
 [[1289,412],[1288,435],5,[[1284,409],[1295,409],[1299,432],[1290,439],[1281,434]]]
];
