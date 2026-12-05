'use strict';

function desertDressedProps(chests,gate,camps,well){
 const lampSites=[
  [173,328],[264,151],[322,313],[363,387],[371,525],[479,114],[545,120],
  [718,455],[858,384],[969,160],[1016,368],[1049,373],[1161,372],[755,556],
  [266,581],[69,480],[675,532],[1120,304],[1172,303],
  [562,334],[613,341],[600,259,'temple'],[652,263,'temple'],
  [529,69,'lower'],[566,76,'lower'],[738,159,'lower'],[816,162,'lower'],
  [313,503,'lower'],[379,508,'lower'],[936,345,'lower'],[707,636,'lower']
 ];
 const treeSites=[
  [98,102,16],[148,53,21],[217,91,15],[280,132,18],[165,224,19],[397,129,17],[472,146,17],
  [708,154,20],[853,145,22],[907,112,17],[1005,108,15],[935,332,15],
  [1018,482,17],[1042,611,19],[166,558,17],[128,577,16],[386,507,19],[741,642,16]
 ];
 const lamps=lampSites.map(([x,y,level])=>({x,y,level,w:6.2,h:12,foot:[1.7,1.4],key:'dressedLamp'}));
 const trees=treeSites.map(([x,y,w],i)=>({x,y,w,h:w*.84,foot:[1.9,1.5],flip:i%2===1,key:'dressedTree'}));
 const entrance={x:gate.x,y:295,w:56,h:58,foot:[25,4.5],key:'dressedGate',castsShadow:false};
 const pillarBase=[[.00,.89],[.19,.83],[.78,.81],[.99,.86],[.99,.91],[.60,1],[.01,.94]];
 const pillars=[[1069,309,19,47],[1095,305,15,40],[1200,314,15,40],[1221,322,19,47]]
  .map(([x,y,w,h])=>({x,y,w,h,baseOutline:pillarBase,key:'dressedPillar'}));
 // Ground anchors match the illustrated plan before its props were removed.
 // The cleaned floor retains the stairs, ramps and four camp terraces.
 const landmarks=[
  {key:'dressedReturnGate',x:58,y:363,w:78,frontSlope:[6,-25],castsShadow:false,
   baseOutline:[[.12,.77],[.23,.65],[.67,.51],[.80,.57],[.67,.66],[.27,.82]]},
  {key:'dressedNorthGate',x:546,y:67,w:51,foot:[18,3],level:'lower',castsShadow:false},
  {key:'temple',x:629,y:252,w:143,level:'temple',
   baseOutline:[[.035,.765],[.125,.712],[.257,.667],[.35,.615],[.46,.588],[.55,.589],
    [.66,.615],[.752,.662],[.872,.713],[.965,.764],[.971,.83],[.884,.892],
    [.785,.958],[.758,.979],[.699,.984],[.367,.982],[.234,.981],[.209,.954],
    [.153,.916],[.106,.887],[.036,.838]]},
  {key:'colonnade',x:775,y:156,w:119,level:'lower',
   baseOutline:[[.047,.873],[.088,.805],[.20,.81],[.23,.79],[.34,.81],[.91,.819],
    [.96,.863],[.959,.93],[.903,.95],[.57,.945],[.15,.938],[.068,.938]]},
  {key:'dressedPillar',x:510,y:287,w:9,h:24,baseOutline:pillarBase,level:'temple'},
  {key:'dressedPillar',x:539,y:291,w:8,h:17,baseOutline:pillarBase,level:'temple'},
  {key:'effigy',x:703,y:330,w:37,level:'temple'},
  {key:'dressedOasis',x:well.x,y:well.y+18,w:87,h:41,surface:true,castsShadow:false}
 ];
 const shrubs=[
  [88,71,19],[133,51,11],[230,69,16],[239,136,15],[130,145,18],[61,185,12],
  [71,231,17],[186,181,12],[185,254,20],[236,298,15],[271,267,17],[287,326,12],
  [197,359,23],[319,329,11],[409,284,20],[423,257,13],[461,260,17],[493,282,14,'temple'],
  [567,269,12,'temple'],[670,264,11,'temple'],[681,333,12,'temple'],[666,358,20,'temple'],
  [495,113,14],[527,101,17],[566,87,11],[614,137,14],[677,156,23],[741,143,14],
  [805,159,15],[849,132,14],[914,69,14],[1002,119,19],[1083,152,17],[1185,135,20],
  [974,314,15],[916,355,14],[889,392,15,'lower'],[810,361,15],[813,418,13],
  [126,465,18],[105,524,14],[208,552,17],[293,469,11,'lower'],[387,469,14,'lower'],
  [335,539,19],[437,523,11],[631,554,15,'lower'],[748,585,16],[872,522,16],
  [959,525,17],[1005,501,13],[1071,576,18],[1119,524,17],[935,624,20]
 ].map(([x,y,w,level],i)=>({x,y,w,h:w*.66,level,foot:[w*.25,w*.10],flip:i%2===1,key:'dressedBush'}));
 const campProps=camps.map(p=>({key:'camp',x:p.x,y:p.base,w:p.w,foot:[13,4]}));
 const outcrops=[
  [474,251,24,'temple'],[696,260,22,'temple'],[727,297,29,'temple'],
  [314,455,20,'lower'],[377,461,12,'lower'],[403,483,18,'lower'],
  [719,163,14,'lower'],[836,150,15,'lower'],[640,560,23,'lower'],
  [117,67,18],[152,524,15],[931,72,18],[1045,545,16],[1073,319,13]
 ].map(([x,y,w,level],i)=>({x,y,w,level,flip:i%2===0,key:'sandstone'+(1+i%8)}));
 return [...landmarks,...lamps,...trees,...shrubs,...outcrops,entrance,...pillars,...campProps,...chests];
}

const desertPropNames={
 dressedReturnGate:'บันไดกลับชั้น 1',dressedNorthGate:'ซุ้มหินเหนือ',
 temple:'วิหาร',colonnade:'แนวเสาหิน',dressedPillar:'เสาหิน',effigy:'รูปสลัก',
 dressedOasis:'โอเอซิส',dressedLamp:'โคมไฟ',dressedTree:'ต้นไม้',dressedBush:'พุ่มไม้',
 dressedGate:'ประตูบอส',camp:'ค่ายโจร',dressedChest:'หีบสมบัติ',dressedBridge:'สะพานหิน',
 ...Object.fromEntries(Array.from({length:8},(_,i)=>['sandstone'+(i+1),'โขดหิน '+(i+1)]))
};

function createDesertPropLayout(props,art,bridge,links,camps,chests){
 const bridgeProp={key:'dressedBridge',x:bridge.x+bridge.w/2,y:bridge.y+bridge.h,w:bridge.w,h:bridge.h};
 art.dressedBridge=bridge.image;
 const counts=new Map(),catalog=new Map();
 const originals=[bridgeProp,...props].map(p=>{
  const n=(counts.get(p.key)||0)+1;
  counts.set(p.key,n);
  const id=p.key+'-'+n, h=p.h||p.w*art[p.key].height/art[p.key].width;
  const {key,w,x,y,foot,baseOutline,frontSlope,castsShadow,flip,surface,level}=p;
  const visual={key,w,h,foot,baseOutline,frontSlope,castsShadow,flip,surface,level};
  if(!catalog.has(key))catalog.set(key,{key,name:desertPropNames[key]||key,visual});
  const camp=p.key==='camp'?camps[n-1]:null;
  const targets=(camp?[camp]:links[p.key]||[]).map(site=>({site,x:site.x,y:site.y,rx:site.rx,ry:site.ry}));
  return {id,p,x,y,visual,targets,required:!!(camp||chests.includes(p)||p===bridgeProp||
   ['dressedReturnGate','dressedGate','dressedOasis'].includes(p.key))};
 });
 const originalsById=new Map(originals.map(item=>[item.id,item]));
 let items=[],revision=0;
 function configure(p,visual,x,y,scale){
  Object.assign(p,visual,{x,y,w:visual.w*scale,h:visual.h*scale,scale,
   foot:visual.foot?.map(v=>v*scale),frontSlope:visual.frontSlope?.map(v=>v*scale)});
  return p;
 }
 function apply(layout={}){
  items=[];props.length=0;
  for(const {id,p,x,y,visual,targets,required} of originals){
   const edit=layout[id],scale=edit?.scale??1;
   configure(p,visual,edit?.x??x,edit?.y??y,scale);
   const hidden=edit?.hidden&&!required;
   for(const target of targets){
    Object.assign(target.site,{x:p.x+(target.x-x)*scale,y:p.y+(target.y-y)*scale,hidden});
    if(target.rx)Object.assign(target.site,{rx:target.rx*scale,ry:target.ry*scale});
   }
   if(hidden)continue;
   items.push({id,p,required});
   if(p===bridgeProp)Object.assign(bridge,{x:p.x-p.w/2,y:p.y-p.h,w:p.w,h:p.h});
   else props.push(p);
  }
  for(const [id,edit] of Object.entries(layout)){
   const source=catalog.get(edit.kind);
   if(originalsById.has(id)||!source||edit.hidden)continue;
   const p=configure({},source.visual,edit.x,edit.y,edit.scale);
   p.level=edit.level;
   if(p.key==='dressedBridge'){p.surface=true;p.castsShadow=false}
   items.push({id,p,required:false});
   props.push(p);
  }
  revision++;
 }
 function paint(c,item,point=item.p){
  const p=item.p,im=art[p.key];
  if(!im.naturalWidth)return;
  c.save();c.translate(point.x,point.y);if(p.flip)c.scale(-1,1);
  c.drawImage(im,-p.w/2,-p.h,p.w,p.h);c.restore();
 }
 function fit(id,walkable){
  const info=originalsById.get(id);
  if(!info||(!info.required&&!info.targets.some(({site})=>site.kind==='secretTemple'&&!site.hidden)))return true;
  const {p,targets}=info;
  if(chests.includes(p))return walkable(p.x,p.y+4,p.level||'road');
  return targets.every(({site})=>!site.hidden&&(site.kind||site.camp||site.rx)?
   walkable(site.x,site.y+(site.kind==='descend'?3:site.camp?1:0),site.level||'road'):true);
 }
 return {apply,fit,paint,kinds:[...catalog.values()],get items(){return items},get revision(){return revision}};
}
