'use strict';
const mineRoomLayouts=[
 {outline:[[15,56],[32,24],[66,18],[105,25],[132,50],[122,77],[83,89],[40,84]],decor:[['campfire',68,59,23],['gear',105,60,13],['lamp',42,67,6],['oreGold',109,39,15]]},
 {outline:[[12,46],[37,21],[80,25],[117,14],[146,38],[135,78],[91,92],[44,87]],decor:[['timber',40,49,29],['cart',54,55,15],['campfire',91,58,23],['gear',119,68,13],['lamp',66,66,6]]},
 {outline:[[14,60],[23,30],[55,13],[77,28],[119,17],[140,48],[116,83],[69,91],[37,77]],decor:[['campfire',68,58,23],['campShelter',108,51,27],['gear',112,58,11],['lamp',89,69,6]]},
 {outline:[[13,46],[41,19],[86,16],[130,28],[143,56],[117,87],[68,92],[36,77]],decor:[['campfire',88,59,23],['orePurple',46,42,24],['oreCyan',32,61,15],['gear',118,71,12],['lamp',56,69,6]]},
 {outline:[[13,60],[36,27],[69,14],[116,13],[152,33],[169,63],[150,89],[99,111],[49,98]],decor:[['stairs',95,41,43],['stalagmites',46,69,23],['oreCyan',147,71,19],['lamp',66,79,6],['lamp',121,78,6]]}
];
const mineRoomTreasure=[
 {guard:[48,49],chest:[83,37]}, {guard:[67,48],chest:[100,37]},
 {guard:[54,47],chest:[77,40]}, {guard:[95,44],chest:[114,46]},
 {guard:[97,62],chest:[128,57]}
];
const mineGuardProgress=new WeakMap();
function mineRoomWalkable(field,width,height,props,art){
 const mask=field.solid.getContext('2d').getImageData(0,0,width,height).data;
 const blocked=mineCollisionIndex(props,art,true);
 return (x,y)=>x>=0&&y>=0&&x<width&&y<height&&
  mask[(Math.floor(y)*width+Math.floor(x))*4+3]>0&&!blocked(x,y);
}
function makeMineSecretTemple(site,art){
 const width=162,height=112;
 const floor=mineShoreline([[35,15],[126,15],[147,35],[147,76],[127,92],[106,92],[101,106],
  [61,106],[56,92],[35,92],[15,76],[15,35]]);
 const field=mineFloorField(width,height,c=>c.fill(floor),3);
 const props=[
  {key:'colonnade',x:81,y:28,w:99},
  {key:'effigy',x:81,y:51,w:31},
  {key:'dressedPillar',x:35,y:47,w:13,h:34},
  {key:'dressedPillar',x:127,y:47,w:13,h:34},
  {key:'brazier',x:55,y:48,w:9},
  {key:'brazier',x:107,y:48,w:9},
  {key:'brazier',x:28,y:73,w:8},
  {key:'brazier',x:134,y:73,w:8},
  {key:'dressedPillar',x:55,y:91,w:12,h:29},
  {key:'dressedPillar',x:107,y:91,w:12,h:29}
 ];
 const rim=[[20,29,29],[16,45,27],[15,61,24],[17,77,30],[31,87,28],[47,95,24],
  [142,29,29],[146,45,27],[147,61,24],[145,77,30],[131,87,28],[115,95,24]];
 for(const [i,[x,y,w]] of rim.entries())props.push({key:'sandstone'+(i%6+1),x,y,w,flip:i>=6});
 const exit={x:81,y:99,kind:'exit',name:'กลับลานหน้าวิหาร'};
 return {name:'ห้องลับใต้วิหาร',site,secretTemple:true,desert:true,width,height,floor,field,props,
  falls:[],exit,interactions:[exit],walkable:mineRoomWalkable(field,width,height,props,art)};
}
function makeMineSecretGrove(site,art){
 const width=160,height=116;
 const floor=mineShoreline([[31,47],[55,34],[81,31],[109,34],[132,44],[142,62],[125,86],
  [99,92],[95,106],[66,106],[61,93],[38,89],[20,74],[23,56]]);
 const field=mineFloorField(width,height,c=>c.fill(floor),3);
 const treasure=site.treasure??={key:'mineChest',kind:'atlasChest',name:'หีบลับใต้รากไม้',x:82,y:46,w:15};
 const props=[
  ...[[45,93,23],[113,93,20],[137,76,15],[22,76,17]].map(([x,y,w],i)=>({key:'bank'+(i%4+1),x,y,w})),
  ...[[42,59,14],[114,58,17],[33,77,13],[121,77,12],[63,36,11]].map(([x,y,w])=>({key:'fungi',x,y,w})),
  {key:'shrub1',x:53,y:45,w:14},{key:'shrub3',x:106,y:46,w:15},
  {key:'lamp',x:58,y:58,w:6},{key:'lamp',x:106,y:61,w:6},
  {key:'lamp',x:60,y:86,w:5},{key:'lamp',x:103,y:86,w:5},treasure
 ];
 const exit={x:81,y:100,kind:'exit',name:'กลับหน้าโพรงต้นไม้'};
 return {name:'ห้องลับใต้รากไม้',site,jungle:true,secretGrove:true,width,height,floor,field,props,
  falls:[],exit,interactions:[exit,treasure],walkable:mineRoomWalkable(field,width,height,props,art)};
}
function makeMineRoom(site,art){
 if(site.kind==='regionalRoom')return makeRegionalRoom(site,art);
 if(site.kind==='secretTemple')return makeMineSecretTemple(site,art);
 if(site.kind==='secretGrove')return makeMineSecretGrove(site,art);
 const boss=site.kind==='gate',layout=mineRoomLayouts[boss?4:site.camp-1];
 const floor=mineShoreline(layout.outline),width=boss?185:154,height=boss?121:101;
 const field=mineFloorField(width,height,c=>c.fill(floor),3);
 const treasure=mineRoomTreasure[boss?4:site.camp-1];
 if(!mineGuardProgress.has(site))mineGuardProgress.set(site,{hp:boss?100:50,opened:false});
 const progress=mineGuardProgress.get(site);
 const desert=site.floor===2;
 const jungle=site.floor===3;
 const snow=site.floor===4;
 const castle=site.floor===5;
 const deepMineCamp=site.floor===6;
 const volcanoCamp=site.floor===7;
 const desertBoss=desert&&boss;
 const desertProps={oreCyan:'desertRock',stalagmites:'desertColumn',stairs:'stairway'};
 const jungleProps={oreGold:'shrub2',orePurple:'bank2',oreCyan:'shrub1',stalagmites:'bank3',cart:'gear'};
 const props=layout.decor.filter(([key])=>!snow||key!=='lamp').map(([key,x,y,w])=>({key:desertBoss?(desertProps[key]||key):jungle?(jungleProps[key]||key):key,x,y,w}));
 const chest={key:site.dressed?'dressedChest':boss?'mineChest':'campChest',kind:'guardedChest',name:boss?'หีบสมบัติบอส':'หีบสมบัติค่าย',x:treasure.chest[0],y:treasure.chest[1],w:boss?20:(snow||castle||deepMineCamp||volcanoCamp)?28:14};
 const guard={key:boss?(jungle?'jungleDragon':desert?'cerberus':'wendigo'):'campGuard'+site.camp,kind:'guard',name:boss?(jungle?'มังกรตะวันตก':desert?'เคอร์เบอรัส':'เวนดิโกหิวโหย'):'โจรเฝ้าค่าย',x:treasure.guard[0],y:treasure.guard[1],w:boss?(jungle?38:30):13};
 props.push(chest);
 if(progress.hp>0)props.push(guard);
 const falls=props.filter(p=>p.key==='cascade');
 for(const f of falls)f.h=f.w*art[f.key].height/art[f.key].width;
 const exit={...(boss?{x:97,y:99}:{x:76,y:81}),kind:'exit',name:volcanoCamp?'กลับภูเขาไฟสุริยัน':deepMineCamp?'กลับมหาเหมืองสามเศียร':castle?'กลับแผนที่ปราสาทแวมไพร์':snow?'กลับแผนที่หิมะนิรันดร์':jungle?'กลับป่าดงดิบ':desert?'กลับทะเลทราย':'ทางกลับเหมือง'};
 for(let i=0;i<layout.outline.length;i++){
  const a=layout.outline[i],b=layout.outline[(i+1)%layout.outline.length];
  const count=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/19);
  for(let j=0;j<count;j++){
   const t=j/count,x=a[0]+(b[0]-a[0])*t,y=a[1]+(b[1]-a[1])*t;
   if(Math.abs(x-exit.x)<21&&y>exit.y-8)continue;
   props.push({key:jungle?'bank'+(1+(i+j)%4):desertBoss?'desertRock':'cliff',x,y,w:23+(i+j)%3*4,h:10+(i+j)%4*2,flip:!!(i%2)});
  }
 }
 const interactions=progress.hp>0?[exit,chest,guard]:[exit,chest];
 const stairs=props.find(p=>p.key==='stairs'||p.key==='stairway');
 if(stairs)interactions.push(Object.assign(stairs,{kind:jungle?'finishJungle':desert?'finish':'ascend',name:jungle?'จบฉากทดลองชั้น 3':desert?'สิ้นสุดชั้น 2':'ขึ้นชั้น 2'}));
 return {name:boss?'ห้องบอส · '+guard.name:site.name,desert,jungle,snow,castle,deepMineCamp,volcanoCamp,width,height,field,
  floor,props,exit,boss,falls,site,chest,guard,progress,stairs,interactions,walkable:mineRoomWalkable(field,width,height,props,art)};
}
