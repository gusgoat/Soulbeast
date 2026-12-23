(()=>{'use strict';if(window.walkTownAccess===false)return;
const $=id=>document.getElementById(id),canvas=$('world'),surface=canvas.getContext('2d'),mini=$('minimap').getContext('2d');
const sceneProfile=window.townProfiles.get(new URLSearchParams(location.search).get('city')),VILLAGE=!!sceneProfile.village,plan=TownTerraces.create(sceneProfile,window.townTheme),geometry=plan.geometry;
const landscapeCountry=window.townTheme.id;
 const sceneCountry=sceneProfile.country||sceneProfile.id.split('-')[0];
 const useBlenderTrees=sceneCountry===landscapeCountry&&['green','blue','red'].includes(landscapeCountry);
 const townShadows=useBlenderTrees?WalkGroundShadows.create():null;
 const daylight=CountryDaylight.create(window.townTheme.id);
 let c=surface;
 const shadows=()=>overview?null:townShadows;
 const sprite=(x,y)=>shadows()?.sprite(c,x,y)??c;
 const SIZE=plan.height,MAP_WIDTH=plan.width,F=plan.F,p={...plan.spawn,dir:0},cam={...p},joy={x:0,y:0,id:null},keys=new Set();let W,H,dpr,t=0,last=0,phase=0,moving=false,running=false,overview=false,near=null,menu=false,toastTime=7,grassDisplacement=null;
window.pavilionPosition=()=>({scene:'town:'+sceneProfile.id,x:p.x,y:p.y,dir:p.dir});
const avatar=window.sealerSprites.create({preloadDirections:true});const syncAvatar=()=>avatar.sync().catch(e=>console.error('Player animation:',e));
const buildingArt={};for(const id of ['shop','hospital','guild','hall','camp','tower','forge','gate','gacha','coupon','library']){const im=new Image();im.src=window.townTheme.asset(id+'-building-v'+(['forge','gate'].includes(id)?2:1)+'.png.webp');buildingArt[id]=im;}
const fountainArt=new Image();fountainArt.src=window.townTheme.asset('fountain-v1.png.webp');
const flagsByCountry={},emptyFlag=new Image();
let nationalFlag=emptyFlag;
for(const country of ['blue','green','red']){
 const flag=new Image();
 flag.onload=()=>{const tile=document.createElement('canvas');tile.width=104;tile.height=70;tile.getContext('2d').drawImage(flag,0,0,104,70);flag.raster=tile;};
 flag.src='/Soulbeast/assets/ui/country-war/flag-'+country+'-v1.webp';
 flagsByCountry[country]=flag;
}
const detailArt={};for(const [id,file]of Object.entries({npc:'npcs-v2.png.webp',tree:'ornamental-tree-v1.png.webp',sidegate:'side-gate-v3.png.webp',gateback:'gate-back-v1.png.webp',gatefront:'gate-front-v1.png.webp'})){const im=new Image();im.src=id==='npc'?window.NpcDialogue.serviceAtlas:window.townTheme.asset(file);detailArt[id]=im;}
const sites=[
 {id:'gacha',x:1930,y:1110,w:95,h:75,name:'ตู้กาชาปอง',npc:'ตู้กาชาปองแห่งพันผนึก',color:'#d3ad59',kind:'machine',choices:[['gacha','เปิดเมนูกาชาปอง']]},
 {id:'coupon',x:2040,y:1570,w:160,h:100,name:'ร้านคูปอง',npc:'ผู้ดูแลร้านคูปอง',color:'#6c8fb0',kind:'shop',choices:[['coupon','เปิดร้านคูปอง']]},
 {id:'library',x:1980,y:650,w:180,h:110,name:'ห้องสมุดผู้ผนึก',npc:'บรรณารักษ์ประจำเมือง',color:'#b2a477',kind:'library',choices:[['guide','คู่มือผู้ผนึก'],['replay','รับชมคลิปเนื้อเรื่องย้อนหลัง'],['story','บันทึกแห่งผนึก']]},
 {id:'questboard',x:1130,y:1320,w:130,h:70,name:'ป้ายประกาศรับเควส',npc:'ป้ายประกาศรับเควส',color:'#bc934d',kind:'notice',choices:[]},
 {id:'shop',x:550,y:1100,w:190,h:100,name:'ร้านค้าประจำเมือง',npc:'มีนา · แม่ค้าประจำเมือง',color:'#965b49',kind:'shop',choices:[['shop','ซื้อขายอุปกรณ์ ยา และผนึก']]},
 {id:'guild',x:520,y:590,w:220,h:130,name:'ปราสาทกิล',npc:'เจ้าหน้าที่กิล',color:'#485a83',kind:'castle',choices:[['guild','ติดต่อกิล']]},
 {id:'hall',x:970,y:410,w:250,h:140,name:'ที่ว่าการเมือง',npc:'เจ้าหน้าที่กิจกรรม',color:'#63786c',kind:'hall',choices:[['countrywar','สงครามอาณาจักร'],['leader','หอเกียรติยศ'],['pvp','PVP'],['world','บอสโลก']]},
 {id:'camp',x:1400,y:1230,w:200,h:100,name:'ค่ายของผู้ผนึก',npc:'หัวหน้าค่าย',color:'#6c7150',kind:'camp',choices:[['camp','จู่โจมค่าย']]},
 {id:'hospital',x:1260,y:770,w:200,h:110,name:'โรงพยาบาลวิหารขาว',npc:'ผู้ดูแลวิหาร',color:'#9ea89e',kind:'hospital',choices:[['hospital','เข้ารับการรักษา']]},
 {id:'tower',x:1490,y:450,w:145,h:125,name:'หอคอยประลองยุทธ',npc:'ผู้คุมหอคอย',color:'#665e85',kind:'tower',choices:[['arena','หอคอยประลองยุทธ']]},
 {id:'forge',x:500,y:1480,w:200,h:100,name:'โรงหลอมเทพอสูร',npc:'ช่างหลอม',color:'#735143',kind:'forge',choices:[['forge','หลอมอุปกรณ์']]},
 {id:'west',x:130,y:1030,w:120,h:60,name:'ประตูเมืองตะวันตก',npc:'ทหารประตูฝั่งซ้าย',color:'#556d64',kind:'gate',choices:[]},
 {id:'east',x:2320,y:1030,w:120,h:60,name:'ประตูเมืองตะวันออก',npc:'ทหารประตูฝั่งขวา',color:'#556d64',kind:'gate',choices:[]},
 {id:'exit',x:970,y:1820,w:230,h:60,name:'ทางออกสู่ป่า',npc:'ทหารเฝ้าประตู',color:'#556d64',kind:'gate',choices:[]}
];
function resize(){
 const ratio=Math.min(devicePixelRatio||1,2);
 if(W===innerWidth&&H===innerHeight&&dpr===ratio)return;
 W=innerWidth;H=innerHeight;dpr=ratio;canvas.width=W*dpr;canvas.height=H*dpr;surface.setTransform(dpr,0,0,dpr,0,0);townShadows?.resize(canvas.width,canvas.height,W,H);}addEventListener('resize',resize);resize();
const lamps=plan.lamps;canvas.setAttribute('aria-label','แผนที่'+sceneProfile.name);if(VILLAGE){$('places').setAttribute('aria-label','สถานที่ในหมู่บ้าน');$('mapToggle').setAttribute('aria-label','ดูแผนที่หมู่บ้านทั้งหมด')}const townProfile=sceneProfile;if(VILLAGE)window.townDecor.objects.splice(0);sites.splice(0,sites.length,...window.townProfiles.sites(sites,townProfile));const resident=window.WorldQuestData.cast.find(n=>!n.road&&n.place===townProfile.id);if(resident){const portrait=new Image();portrait.src=resident.portrait;sites.push({id:resident.id,x:VILLAGE?950:1190,y:VILLAGE?1050:1110,w:0,h:0,name:resident.name+' · '+resident.role,npc:resident.intro,color:'#edca76',kind:'personal',choices:[],portrait})}for(const site of sites)site.npc=window.townQuests.npcName(site.id)||site.npc;
plan.place(sites);
// Some village stories require talking to the records keeper. The village has no library building.
if(VILLAGE&&!sites.some(s=>s.id==='library')&&window.WorldQuestData.quests.some(q=>
 q.steps.some(o=>o.type==='talk'&&o.place===townProfile.id&&o.target==='library'))){
 const hall=sites.find(s=>s.id==='hall'),name=window.townQuests.npcName('library');
 sites.push({id:'library',kind:'npc',x:hall.x+195,y:hall.y,w:0,h:0,name,npc:name,color:'#b2a477',choices:[]});
}
window.townDecor.objects.splice(0,window.townDecor.objects.length,...plan.decor);
const ramparts=TownRamparts.create({profile:townProfile,width:MAP_WIDTH,height:SIZE,sites,
  theme:window.townTheme,detailArt,buildingArt,nation:()=>nationalFlag});
const walls=ramparts.items,scenery=TownScenery.create(plan,window.townEnvironment.images);
document.title='Soulbeast · '+window.townTheme.name;canvas.dataset.city=townProfile.id;canvas.dataset.sites=sites.map(s=>s.id).join(',');document.querySelector('.country-link').href=window.townProfiles.exitURL(townProfile.id);document.querySelector('.country-link').setAttribute('aria-label','แผนที่ประเทศ'+(townProfile.countryName||'เหมันตคีรี'));document.querySelector('#townDialog>small').textContent=window.townTheme.name+' · จุดบริการ';document.querySelector('.location h1').textContent=window.townTheme.name;document.querySelector('.location>span').textContent=window.townTheme.winter?'✦ HEMANTAKHIRI ✦':'✦ SOULBEAST ✦';document.querySelector('.location p').textContent=!townProfile.capital?townProfile.description:window.townTheme.winter?'เมืองหลวงแห่งเหมันตคีรี':'พัก เตรียมตัว และออกผจญภัย';
let focusSite=null;
 // Ease the camera back as the player approaches a palace. The whole royal
 // facade stays in frame even on a short phone without shrinking the HUD.
 let projection=null;
 function royalView(){
   if(!plan.capital)return 0;
   const k=Math.max(0,Math.min(1,(750-Math.hypot(cam.x-plan.cx,(cam.y-794)*F*1.6))/490));
   return k*k*(3-2*k);
 }
 function centerY(){return projection?.center??(overview?.50:W>H?.58+.095*royalView():.55)}
 function z(){
   if(projection)return projection.scale;
   if(overview)return Math.min((W-24)/(MAP_WIDTH+60),Math.max(105,H-129)/(SIZE*F+55));
   const normal=W>H?Math.min(.73,Math.max(.47,H/673)):Math.min(.80,Math.max(.61,W/565));
   const vista=W>H?Math.min(.61,Math.max(.32,H/1030)):Math.min(.76,Math.max(.45,W/764));
   return normal-(normal-vista)*royalView();
 }
const sx=x=>(x-(overview?MAP_WIDTH/2:cam.x))*z()+W/2,sy=y=>(y-(overview?SIZE/2:cam.y))*F*z()+H*centerY();
function oval(ctx,x,y,rx,ry,color){ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,7);ctx.fill()}
function poly(ctx,pts,color){ctx.fillStyle=color;ctx.beginPath();pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fill()}
function line(ctx,pts,color,width){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap='round';ctx.beginPath();pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke()}
// Ground is cached once; building silhouettes remain sortable against the player.
const ground=document.createElement('canvas');ground.width=MAP_WIDTH;ground.height=SIZE*F;const g=ground.getContext('2d');g.fillStyle='#49735a';g.fillRect(0,0,MAP_WIDTH,SIZE*F);







const treeKey=variant=>(useBlenderTrees?'country-tree:':'')+window.townTheme.id+'-tree-'+variant;
 const streetTreeOrder=[4,1,3,5,2,1,4];
 const treeWidths=VILLAGE?[134,104,123,135,115]:[156,116,144,154,138];
 const trees=plan.trees.map((placement,index)=>{
  const variant=useBlenderTrees?streetTreeOrder[index%streetTreeOrder.length]:
   1+(Math.round(placement.x)+Math.round(placement.y))%5;
  return {...placement,key:treeKey(variant),w:useBlenderTrees?treeWidths[variant-1]:160,
   anchor:useBlenderTrees?.89:.94};
 });
function blocked(x,y){return plan.blocked(x,y)||
 townLife.objects.some(o=>o.r&&Math.hypot(x-o.x,(y-(o.collisionY??o.y))*F)<o.r+12)||
 sites.some(s=>!['gate','personal','elder','npc'].includes(s.kind)&&Math.abs(x-s.x)<s.w/2+14&&y>s.y-s.h-10&&y<s.y+18)||
 trees.some(o=>Math.hypot(x-o.x,(y-o.y)*F)<23)}
const townLife=LivingEnvironment.town(townProfile,sites,geometry,(x,y)=>
   plan.blocked(x,y)||plan.spring?.contains(x,y)||Math.abs(x-plan.cx)<268&&y>plan.south.y-352||y>plan.south.y-(VILLAGE?135:287)||
   plan.landmarks.some(o=>Math.hypot(x-o.x,(y-o.y)*F)<o.w*.48+48)||
   plan.decor.some(o=>Math.hypot(x-o.x,(y-o.y)*F)<o.r+75)||
   trees.some(o=>Math.hypot(x-o.x,(y-o.y)*F)<65),plan);
const landscaping=useBlenderTrees?{country:landscapeCountry,seed:LivingEnvironment.hash(sceneProfile.id),
 layout:plan.layout,art:{}}:null;
 if(landscaping){
  const files={road0:CountryPathArt.assetFiles(landscapeCountry).road0,
   ...CountryGrassClumps.assetFiles(landscapeCountry),...CountryMeadowDetails.plantFiles(landscapeCountry)};
  for(const [key,src] of Object.entries(files)){const image=new Image();image.src=src;landscaping.art[key]=image;}
 }
 const decorSprites=window.townDecor.objects.map(o=>landscaping?.country==='red'&&o.id==='bush'?
  {...o,kind:'shrub',art:'shrub'+(1+LivingEnvironment.hash(o.x+','+o.y)%4),drawType:'meadowPlant'}:
  {...o,drawType:'decor'});
 function onSettlementLawn(x,y){
   if(!geometry.treeOnLawn(x,y)||blocked(x,y))return false;
   if(plan.capital&&y<=plan.middle(x)+plan.tier.h/2)return false;
   if(y>plan.south.y-(Math.abs(x-plan.cx)<250?340:VILLAGE?95:180))return false;
   if(lamps.some(o=>Math.hypot(x-o.x,(y-o.y)*F)<27))return false;
   return !sites.some(site=>{
    const point=geometry.npcPoint(site);
    return Math.hypot(x-point.x,(y-point.y)*F)<24;
   });
 }
 const settlementGrass=landscaping?CountryGrassClumps.settlement(landscaping.layout,MAP_WIDTH,SIZE,F,
  LivingEnvironment.hash(townProfile.id+':lawn'),onSettlementLawn,landscapeCountry):[];
 const meadowPlants=landscaping?CountryMeadowDetails.settlement(landscaping.layout,settlementGrass,F,
  LivingEnvironment.hash(townProfile.id+':meadow-plants'),onSettlementLawn,landscapeCountry).map(plant=>({...plant,drawType:'meadowPlant'})):[];
// Follow the actual exit triggers, not the guards who stand beside them.
const questGates=[
 {id:'south',x:plan.south.x,y:SIZE-40,via:true},
 {id:'west',x:55,y:plan.cy,via:true},
 {id:'east',x:MAP_WIDTH-55,y:plan.cy,via:true}
].filter(g=>geometry.exitGate(g.x,g.y)===g.id);
const questDistance=point=>Math.hypot(point.x-p.x,(point.y-p.y)*F);
let questRoute=null,trackedDestination;
function townQuestRoute(destination){
 if(!destination)return null;
 if(!WalkQuestEngine.needsTownExit(destination,townProfile.id)){
  // A quest can also be turned in at the board. Prefer its named contact.
  const tracked=s=>window.townQuests.markerStyle(s.id)==='tracked';
  const site=sites.find(s=>s.id!=='questboard'&&tracked(s))||sites.find(tracked);
  if(site){
   const board=site.id==='questboard';
   return {id:site.id,...(board?{x:site.x,y:site.y}:geometry.npcPoint(site)),
    lift:board?105:site.kind==='personal'?185:147,via:false};
  }
 }
 return questGates.reduce((best,g)=>questDistance(g)<questDistance(best)?g:best);
}
function siteQuestMark(site,x,y,scale){
 const style=window.townQuests.markerStyle(site.id);
 // Tracked marks are drawn once above the weather, scenery and nameplates.
 if(style!=='tracked')window.townQuests.drawTarget(c,x,y,scale,style);
}
function drawTownRoute(route){
 const x=sx(route.x),y=sy(route.y);
 if(overview){window.townQuests.drawTarget(c,x,y,.88,'tracked');return;}
 const landscape=W>H,side=Math.min(W*.16,landscape?120:55);
 const rect={left:side,right:W-side,top:Math.min(H*.26,landscape?100:150),bottom:H-Math.min(H*.25,landscape?85:183)};
 window.townQuests.drawRoute(c,x,y-(route.lift||0)*z(),sx(p.x),sy(p.y),{rect,via:route.via,scale:1});
}
function drawTownMini(route){
 mini.drawImage(miniBase,0,0);
 const mx=x=>x/MAP_WIDTH*180,my=y=>y/SIZE*180;
 let count=0;
 for(const site of sites)if(window.townQuests.markerStyle(site.id)==='active'){
  window.townQuests.drawTarget(mini,mx(site.x),my(site.y),.7,'active');count++;
 }
 for(const peer of window.walkPresence.peers.values())WalkMapSymbols.draw(mini,'person',mx(peer.x),my(peer.y),12,'#95ddff');
 WalkMapSymbols.draw(mini,'person',mx(p.x),my(p.y),16,'#fff2aa');
 if(route)window.townQuests.drawRoute(mini,mx(route.x),my(route.y),mx(p.x),my(p.y),{via:route.via,scale:.82});
 $('minimap').dataset.questTargets=count+(route?1:0);
 $('minimap').dataset.questRoute=route?.id||'';
}
 function building(s){if(s.kind==='gate'||s.kind==='elder'||s.kind==='npc')return;const X=sx(s.x),Y=sy(s.y),Z=z(),im=buildingArt[s.id],width=(s.w||300)*1.7,height=im?.naturalWidth?width*im.naturalHeight/im.naturalWidth:500;if(X+width*Z<0||X-width*Z>W||Y+200*Z<0||Y-(height+180)*Z>H)return;if(s.kind==='personal')return;if(s.id==='questboard'&&overview)return;if(s.id==='questboard'){window.townDecor.drawBoard(c,sx(s.x),sy(s.y),z(),s.name,shadows());c.fillStyle='#ffe178';c.font='bold 26px Tahoma';c.textAlign='center';const mark=window.townQuests.marker('questboard');if(mark==='X')siteQuestMark(s,sx(s.x),sy(s.y)-105*z(),z());else c.fillText(mark,sx(s.x),sy(s.y)-105*z());return}if(s.id==='exit'){window.townEnvironment.drawSouthGate(c,sx(s.x),sy(s.y),z(),shadows());return}if(s.id==='west'||s.id==='east')return drawSideGate(s,'back');const x=sx(s.x),y=sy(s.y),q=z();c.save();c.translate(x,y);c.scale(q,q);if(!overview&&p.y<s.y&&Math.abs(p.x-s.x)<width*.45&&(s.y-p.y)*F<height*.9)c.globalAlpha=.31;const w=s.w,h=s.h;
if(!shadows())oval(c,12,8,w*.62,25,'#102e3155');
const art=buildingArt[s.id]||(s.kind==='gate'?buildingArt.gate:null),artWidth=w*1.7,artHeight=art?.naturalWidth?artWidth*art.naturalHeight/art.naturalWidth:0;
if(art?.naturalWidth){sprite(x,y).drawImage(art,-artWidth/2,-artHeight*.9,artWidth,artHeight);if(s.id==='hospital')hospitalDetail(-artWidth/2,-artHeight*.9,artWidth,artHeight)}else if(s.kind==='camp'){poly(c,[[-w/2,0],[0,-130],[w/2,0]],s.color);poly(c,[[0,-130],[25,-20],[w/2,0]],'#414f39');poly(c,[[-20,0],[0,-65],[22,0]],'#253e32');line(c,[[-w/2,0],[w/2,0]],'#c4b683',5);for(const x of [-90,90])line(c,[[x,5],[x,-45]],'#7f6540',7)}
else if(s.kind==='gate'){for(const x of [-95,95]){c.fillStyle='#8c9b8e';c.fillRect(x-19,-135,38,140);for(let j=0;j<3;j++)c.fillRect(x-22+j*17,-148,11,19)}line(c,[[-85,-108],[85,-108]],'#627e6e',22);c.fillStyle='#173d2c';c.fillRect(-72,-100,144,100);line(c,[[-60,0],[0,-40],[60,0]],'#c6be8e',3)}
else{
 c.fillStyle=s.kind==='hospital'?'#d7dbce':'#b5b098';c.fillRect(-w/2,-h,w,h);poly(c,[[w/2,-h],[w/2+20,-h-16],[w/2+20,-15],[w/2,0]],'#727d71');
 const roofY=-h-28;poly(c,[[-w/2-17,-h+2],[0,roofY-42],[w/2+17,-h+2]],s.color);line(c,[[-w/2-17,-h+2],[0,roofY-42],[w/2+17,-h+2]],'#d4c58a',4);
 for(const x of [-w*.32,w*.32]){c.fillStyle='#384e50';c.fillRect(x-13,-h+24,26,33);line(c,[[x,-h+24],[x,-h+57]],'#bda970',2);line(c,[[x-13,-h+40],[x+13,-h+40]],'#bda970',2)}
 c.fillStyle='#354642';c.fillRect(-19,-53,38,53);oval(c,0,-53,19,15,'#354642');c.fillStyle='#bca06a';c.fillRect(10,-24,3,3);
 if(['castle','tower','hall'].includes(s.kind))for(const x of [-w/2,w/2]){c.fillStyle='#91a398';c.fillRect(x-22,-h-42,44,h+42);poly(c,[[x-30,-h-42],[x,-h-104],[x+30,-h-42]],s.color);line(c,[[x,-h-102],[x,-h-130]],'#b9ae75',3);if(nationalFlag.naturalWidth)WalkIdleArt.drawFlag(c,nationalFlag,x,-h-130,30,20,overview?null:t,(s.x+x)*.013);else poly(c,[[x,-h-130],[x+30,-h-120],[x,-h-111]],'#bb9253')}
 if(s.kind==='hospital'){c.fillStyle='#f4eede';c.fillRect(-12,-h-43,24,34);c.fillStyle='#8fb6a3';c.fillRect(-3,-h-39,6,26);c.fillRect(-10,-h-30,20,6)}
 if(s.kind==='shop'){for(let i=0;i<8;i++){c.fillStyle=i%2?'#e2c99b':'#9d6551';c.fillRect(-w/2+i*w/8,-65,w/8,23)}for(const x of [-75,75]){c.fillStyle='#8c6540';c.fillRect(x-15,-25,30,25);oval(c,x,-27,18,5,'#c6a770')}}
 if(s.kind==='forge'){c.fillStyle='#66594e';c.fillRect(w*.26,-h-58,25,66);oval(c,w*.26+12,-h-66,15,8,'#cad1c055');poly(c,[[-60,-8],[-48,-31],[-18,-31],[-8,-8]],'#344b4e');oval(c,-34,-35,29,6,'#8c9a99');oval(c,57,-40,18,22,'#c88a4966')}
}
if(s.id==='hall'&&nationalFlag.naturalWidth){for(const x of [-135,135]){line(c,[[x,6],[x,-92]],'#baa66a',3);WalkIdleArt.drawFlag(sprite(X+x*q,Y),nationalFlag,x+2,-90,52,35,overview?null:t,(s.x+x)*.013)}}
if(overview){c.restore();return}c.textAlign='center';c.font='bold '+Math.max(14,10/q)+'px Tahoma';c.shadowColor='#0b211d';c.shadowBlur=5;c.fillStyle='#fff0bb';c.fillText(window.SoulbeastLocale?.text(s.name)??s.name,0,artHeight?-artHeight*.9-8:-h-(s.kind==='camp'?50:s.kind==='gate'?108:110));c.shadowBlur=0;
c.restore()}
function drawNPC(s){if(s.kind==='elder'){
      const extent=350*z();
      if(sx(s.x)<-extent||sx(s.x)>W+extent||sy(s.y)<-extent||sy(s.y)>H+extent)return;
      plan.bath.draw(c,sx(s.x),sy(s.y),z(),t,p,overview,scenery.atlas,sprite);
      return;
    }if(overview)return;const point=geometry.npcPoint(s),X=sx(point.x),Y=sy(point.y),Z=z();if(X+100*Z<0||X-100*Z>W||Y+20*Z<0||Y-200*Z>H)return;if(s.kind==='personal'){const n=geometry.npcPoint(s),x=sx(n.x),y=sy(n.y),q=z();if(!shadows())oval(c,x,y,18*q,6*q,'#132d2766');if(s.portrait.naturalWidth){const h=150*q,w=h*s.portrait.naturalWidth/s.portrait.naturalHeight;WalkIdleArt.drawNpc(sprite(x,y),s.portrait,null,x-w/2,y-h,w,h,overview?null:t,s)}c.textAlign='center';c.font='bold '+16*q+'px Tahoma';c.fillStyle='#ffe9a3';c.fillText(window.SoulbeastLocale?.text(s.name)??s.name,x,y-161*q);const mark=window.townQuests.marker(s.id);if(mark==='X')siteQuestMark(s,x,y-185*q,q);else c.fillText(mark||'◇',x,y-185*q);return}const n=geometry.npcPoint(s),x=sx(n.x),y=sy(n.y),q=z(),appearance=window.NpcDialogue.resolve(s.id,townProfile.id,s.npc),frame=window.NpcDialogue.frameRect(appearance,detailArt.npc.naturalWidth,detailArt.npc.naturalHeight);if(!shadows())oval(c,x,y,16*q,6*q,'#132d2766');if(frame)WalkIdleArt.drawNpc(sprite(x,y),detailArt.npc,frame,x-75*q,y-144*q,150*q,150*q,overview?null:t,s);c.textAlign='center';c.font='bold '+20*q+'px Georgia';c.fillStyle='#ffe9a3';const mark=window.townQuests.marker(s.id);if(mark==='X')siteQuestMark(s,x,y-147*q,q);else c.fillText(mark||'◇',x,y-147*q)}
function drawSideGate(s,layer){const x=sx(s.x),y=sy(s.y),q=z();c.save();c.translate(x,y);if(s.id==='east')c.scale(-1,1);const art=layer==='front'?detailArt.gatefront:detailArt.gateback,w=330*q,h=w*art.naturalHeight/art.naturalWidth;sprite(x,y+h*.32).drawImage(art,-w*.5,-h*.68,w,h);c.restore();c.textAlign='center';c.font=(overview?8:12)+'px Tahoma';c.fillStyle='#fff0bb';if(layer==='back')c.fillText(window.SoulbeastLocale?.text(s.name)??s.name,x,y-235*q)}
function tree(o){
  const x=sx(o.x),y=sy(o.y),q=z();
  if(LivingEnvironment.draw(c,o,x,y,q,t,p,shadows()))return;
  c.save();
  if(Math.abs(p.x-o.x)<60&&p.y<o.y&&o.y-p.y<190)c.globalAlpha=.45;
  sprite(x,y).drawImage(o.type?window.townEnvironment.images['tree'+o.type]:detailArt.tree,x-80*q,y-154*q,160*q,160*q);
  c.restore();
 }
function drawMeadowPlant(plant,zoom){
 const image=landscaping.art[plant.art];
 if(!image?.naturalWidth)return;
 const x=sx(plant.x),y=sy(plant.y),w=plant.w*zoom,h=w*image.naturalHeight/image.naturalWidth;
 const anchor=plant.kind==='shrub'?.84:.78;
 if(x+w<0||x-w>W||y+h*.22<0||y-h>H)return;
 sprite(x,y).drawImage(image,x-w/2,y-h*anchor,w,h);
}
const miniBase=document.createElement('canvas');miniBase.width=miniBase.height=180;let groundTiles;const miniDue=CountryRenderBudget.cadence(.1),diagnosticsDue=CountryRenderBudget.cadence(.25);
function makeMiniBase(){const m=miniBase.getContext('2d');m.drawImage(ground,0,0,180,180);m.lineWidth=2;m.strokeStyle='#ece5cc';
 m.strokeRect((VILLAGE?100:130)/MAP_WIDTH*180,(VILLAGE?280:230)/SIZE*180,
            (MAP_WIDTH-(VILLAGE?200:260))/MAP_WIDTH*180,(SIZE-(VILLAGE?340:310))/SIZE*180);
 if(plan.capital)WalkMapSymbols.draw(m,'house',90,721/SIZE*180,13,'#dba041');
 sites.forEach(s=>WalkMapSymbols.draw(m,s.kind==='gate'?'gate':'house',s.x/MAP_WIDTH*180,s.y/SIZE*180,11,s.color))}
// Cache only translucent water in world coordinates. Camera movement, wading and character
// animation always use the current frame. Keep a margin for panning along the stream.
function waterSurface(body,x,y,width,height){
 if(!body)return null;
 let layer=null,brush,left,stamp=-Infinity;
 const top=y-height/(2*F);
 function draw(c,scale,time){
   const screenX=sx(x),screenY=sy(top);
   if(screenX>W||screenX+width*scale<0||screenY>H||screenY+height*scale<0)return;
   const a=Math.max(x,x-screenX/scale),b=Math.min(x+width,x+(W-screenX)/scale);
   const span=Math.min(width,Math.ceil((W/scale+448)/256)*256);
   if(!layer){
     layer=document.createElement('canvas');layer.width=span;layer.height=height;
     brush=layer.getContext('2d');
   }
   if(!brush)return body.water(c,sx,sy,scale,time,W,H);
   const moved=left===undefined||a<left||b>left+layer.width;
   if(moved||time-stamp>=1/24){
     if(moved){
       if(layer.width<span)layer.width=span;
       left=Math.max(x,Math.min(x+width-layer.width,Math.floor(a-200)));
     }
     brush.clearRect(0,0,layer.width,height);
     body.water(brush,v=>v-left,v=>(v-top)*F,1,time,layer.width,height);
     stamp=time;
   }
   c.drawImage(layer,sx(left),screenY,layer.width*scale,height*scale);
 }
 function release(){if(layer)layer.width=layer.height=1;layer=brush=null}
 return {draw,release};
}
const streamSurface=waterSurface(plan.stream,0,2070,MAP_WIDTH,208);
const springSurface=plan.spring&&waterSurface(plan.spring,plan.spring.x-400,plan.spring.y,800,384);
// Sort fixed scenery once instead of cloning every tree and sorting the whole city on each step.
const depthOf=o=>o.depthY??geometry.depth(o);
const compareDepth=(a,b)=>depthOf(a)-depthOf(b);
const props=townLife.objects.filter(o=>!o.track).map(o=>({...o,drawType:'livingProp'}));
const movingProps=townLife.objects.filter(o=>o.track);
const floorProps=townLife.objects.filter(o=>o.floorSplit);
const fixedTown=[...props,...walls,...(scenery.court?[scenery.court.section]:[]),...decorSprites,...lamps.map(o=>({...o,drawType:'lamp'})),...plan.landmarks,...(plan.fountain?[plan.fountain]:[]),...sites.filter(s=>!['questboard','gacha'].includes(s.id)).map(s=>({x:geometry.npcPoint(s).x,y:geometry.npcPoint(s).y,site:s,drawType:'npc'})),...trees.map(o=>({...o,drawType:'tree'}))];
const buildings=[...sites.map(o=>({...o,drawType:'building'}))];
const mapOrder=[...fixedTown,...buildings].sort(compareDepth);
const streetOrder=[...fixedTown,...settlementGrass,...meadowPlants,...buildings].sort(compareDepth);
const visibleOrder=[];
function townOrder(zoom){
 const movingItems=movingProps.map(o=>({...LivingEnvironment.motion(o,t),drawType:'livingProp'}));
 movingItems.push({...p,drawType:'player'});
 if(!overview)for(const item of window.walkPresence.objects()){
   // Keep network interpolation and companion simulation live even outside the camera.
   const pad=320*zoom+24,x=sx(item.x),y=sy(item.y);
   if(x>=-pad&&x<=W+pad&&y>=-pad&&y<=H+pad)movingItems.push(item);
 }
 movingItems.sort(compareDepth);
 visibleOrder.length=0;
 let at=0;
 for(const obj of overview?mapOrder:streetOrder){
   if(!overview){
     // Cull small props only. Keep wide architecture and ramparts even when the anchor is offscreen.
     const type=obj.drawType;
     if(type==='quarter'&&obj.kind!=='palace'){
       const span=obj.w*zoom,x=sx(obj.x),y=sy(obj.y);
       if(x < -span*1.3||x>W+span*1.3||y+span*.25<0||y-span*1.1>H)continue;
     }
     if(type==='grassClump'||type==='meadowPlant'||type==='tree'||type==='livingProp'||type==='lamp'){
       const pad=Math.max(270,obj.w*2||0)*zoom+18;
       const x=sx(obj.x),y=sy(obj.y);
       if(x < -pad||x>W+pad||y < -pad||y>H+pad)continue;
     }
   }
   while(at<movingItems.length&&compareDepth(movingItems[at],obj)<0)visibleOrder.push(movingItems[at++]);
   visibleOrder.push(obj);
 }
 while(at<movingItems.length)visibleOrder.push(movingItems[at++]);
 return visibleOrder;
}
// Animate the small water details independently of camera movement. The screen
// blend is applied over the current building, including any player cut-away.
function waterDetail(paint){
 let image,brush,stamp=-Infinity;
 return (x,y,w,h)=>{
   if(!image){
     image=document.createElement('canvas');image.width=512;image.height=Math.ceil(512*h/w);
     brush=image.getContext('2d');
   }
   if(!brush)return paint(c,x,y,w,h,t);
   if(t-stamp>=1/24){
     brush.clearRect(0,0,image.width,image.height);
     paint(brush,0,0,image.width,image.height,t);stamp=t;
   }
   c.save();c.globalCompositeOperation='screen';c.drawImage(image,x,y,w,h);c.restore();
 };
}
const fountainDetail=waterDetail(window.drawFountainWater),hospitalDetail=waterDetail(window.drawHospitalWater);
function draw(light){
 projection={scale:z(),center:centerY()};
 const zoom=projection.scale,showNight=!overview&&light.night>.005;
 const visibleLamps=showNight?lamps.map(lamp=>({x:sx(lamp.x),y:sy(lamp.y)}))
  .filter(({x,y})=>x+176*zoom>=0&&x-126*zoom<=W&&y+82*zoom>=0&&y-151*zoom<=H):[];
 LivingEnvironment.viewport(c,W,H);if(diagnosticsDue(t)){
 const questStatus=window.townQuests.status();
 canvas.dataset.questsAccepted=questStatus.accepted;canvas.dataset.questsCompleted=questStatus.completed;
 canvas.dataset.peerCount=window.walkPresence.peers.size;
 canvas.dataset.environmentProps=townLife.objects.length;canvas.dataset.environmentSignature=townLife.signature;canvas.dataset.treeVariants=5;document.body.classList.toggle('overview',overview);canvas.dataset.questTargets=JSON.stringify(sites.filter(s=>window.townQuests.marker(s.id)==='X').map(s=>s.id));canvas.dataset.owner=window.walkWar?.owner(sceneProfile.id)||sceneProfile.country;canvas.dataset.x=p.x.toFixed(1);canvas.dataset.y=p.y.toFixed(1);canvas.dataset.direction=p.dir;canvas.dataset.moving=moving;canvas.dataset.running=running;canvas.dataset.location=near?.id||'';canvas.dataset.overview=overview;}document.body.classList.toggle('overview',overview);$('closeOverview').hidden=!overview;c.clearRect(0,0,W,H);c.fillStyle=window.townTheme.winter?'#c5dbe7':window.townTheme.id==='red'?'#794f37':'#294d3c';c.fillRect(0,0,W,H);groundTiles.draw(c,{left:(overview?MAP_WIDTH/2:cam.x)-W/2/z(),right:(overview?MAP_WIDTH/2:cam.x)+W/2/z(),top:(overview?SIZE/2:cam.y)*F-H*centerY()/z(),bottom:(overview?SIZE/2:cam.y)*F+H*(1-centerY())/z()},sx,sy,z(),F);streamSurface?.draw(c,zoom,t);springSurface?.draw(c,zoom,t);
 for(const {x,y} of visibleLamps)window.townEnvironment.glowOnGround(c,x,y,zoom,light.night);for(const o of floorProps)LivingEnvironment.groundPart(c,o,sx(o.x),sy(o.y),z());
window.walkPresence.tick(sceneProfile.id,p,moving,running);
 const shadowLayer=shadows();
 if(shadowLayer){
  c=shadowLayer.begin(F,light.night,lamps,sx,sy,zoom);
  LivingEnvironment.viewport(c,W,H);
 }
// Fountain, benches and lamps establish the central meeting square.
for(const o of townOrder(zoom)){
if(o.drawType==='presence'){
       const level=plan.spring?.depth(o.x,o.y);
       if(level>0)plan.bath.bathe(c,o,level,sx,sy,z(),t,o.peer?.moving||o.companion?.body?.moving,
         ()=>window.walkPresence.drawObject(c,o,sx,sy,z(),null));
       else window.walkPresence.drawObject(c,o,sx,sy,z(),shadowLayer);
     }else if(o.drawType==='livingProp')LivingEnvironment.draw(c,o,sx(o.x),sy(o.y),z(),t,p,shadowLayer);else if(o.drawType==='decor')window.townDecor.draw(c,o,sx(o.x),sy(o.y),z(),shadowLayer);else if(o.drawType==='lamp')window.townEnvironment.drawLamp(c,sx(o.x),sy(o.y),z(),t,shadowLayer);else if(o.drawType==='gateFront')drawSideGate(o.site,'front');else if(o.drawType==='npc')drawNPC(o.site);else if(o.drawType==='courtRail')scenery.court.draw(c,sx(0),sy(o.y),z());else if(o.drawType==='wall')ramparts.draw(c,o,sx(o.x),sy(o.y),z(),shadowLayer,t,p,overview);else if(o.drawType==='quarter')scenery.draw(c,o,sx(o.x),sy(o.y),z(),p,overview,sprite,t);else if(o.drawType==='tree')tree(o);else if(o.drawType==='grassClump')CountryGrassClumps.draw(c,landscaping.art[o.art],o,sx(o.x),sy(o.y),zoom,p,grassDisplacement,t,F,shadowLayer,W,H);else if(o.drawType==='meadowPlant')drawMeadowPlant(o,zoom);else if(o.drawType==='building')building(o);else if(o.drawType==='fountain'){const x=sx(o.x),y=sy(o.y),q=z(),w=340*q,h=w*fountainArt.naturalHeight/fountainArt.naturalWidth;if(x+w/2<0||x-w/2>W||y+50*q<0||y-h>H)continue;c.save();if(!overview&&p.y<o.y&&o.y-p.y<(h/q-34)/F&&Math.abs(p.x-o.x)<165)c.globalAlpha=.25;if(!shadowLayer)oval(c,x,y+5*q,132*q,55*q,'#173a3444');if(fountainArt.naturalWidth){sprite(x,y).drawImage(fountainArt,x-w/2,y-h+48*q,w,h);fountainDetail(x-w/2,y-h+48*q,w,h)}c.restore()}
else{
      const x=sx(p.x),y=sy(p.y),q=z(),level=!overview&&plan.spring?.depth(p.x,p.y);
      if(level>0)plan.bath.bathe(c,p,level,sx,sy,q,t,moving,()=>avatar.draw(c,x,y,158*q,p.spriteDir??p.dir,phase,moving,running));
      else{
       if(!shadowLayer)oval(c,x,y,23*q,8*q,'#183a3266');
       avatar.draw(sprite(x,y),x,y,158*q,p.spriteDir??p.dir,phase,moving,running);
      }
    }}
for(const site of sites.filter(s=>['shop','library','forge'].includes(s.id))){const im=buildingArt[site.id];if(!im?.naturalWidth)continue;const w=site.w*1.7*z(),h=w*im.naturalHeight/im.naturalWidth,x=sx(site.x),y=sy(site.y);if(x+w<0||x-w>W||y<0||y-h-120*z()>H)continue;if(site.id==='forge')LivingEnvironment.smoke(c,x+w*.23,y-h*.75,z(),t,3);else LivingEnvironment.bird(c,x+w*.14,y-h*.79,z(),t,site.x)}



if(shadowLayer){
  c=surface;
  shadowLayer.finish(c);
 }
 if(!overview){
  daylight.draw(c,W,H,light,showNight?mask=>{
   for(const {x,y} of visibleLamps)window.townEnvironment.openNightLamp(mask,x,y,zoom);
  }:null);
  for(const {x,y} of visibleLamps)window.townEnvironment.glowAtBulb(c,x,y,zoom,light.night);
 }
 if(overview)scenery.map(c,sx,sy,zoom,sites,focusSite,p);
 const destination=window.townQuests.destination();
 if(miniDue(t)||destination!==trackedDestination){
  trackedDestination=destination;
  questRoute=townQuestRoute(destination);
  drawTownMini(questRoute);
 }
 $('toast').style.opacity=t<toastTime?1:0;if(!overview)window.countryWeather.draw(c,W,H,t,window.townTheme.id);if(window.townTheme.winter&&!overview){c.fillStyle='#fff9';for(let i=0;i<46;i++){const x=((i*193+t*(9+i%7))%W),y=((i*127+t*(19+i%11))%H);c.beginPath();c.arc(x,y,i%3===0?1.7:.9,0,7);c.fill()}};
if(!overview)plan.bath?.label(c,sx,sy,z(),W,H,p);
if(!overview){
 window.walkPresence.drawLabels(c,sx,sy,z());
  // Anchor the bottom of the plaque to the head, including when the model sinks in the pool.
  const q=Math.min(W>H&&H<=600 ? .77 : .93,W/425);
  const level=plan.spring?.depth(p.x,p.y)||0;
  const bodyHeight=avatar.renderer==='3d'?124:158*.54;
  let head=sy(p.y)-(bodyHeight-66*level)*zoom;
  // If a vendor is directly behind the player, leave their face and quest marker visible too.
  if(near&&near.kind!=='elder'){
    const npc=geometry.npcPoint(near),clearance=near.kind==='personal'?198:164;
    const gap=Math.hypot(p.x-npc.x,(p.y-npc.y)*F);
    const lift=Math.max(0,head-Math.max(133*q+6,sy(npc.y)-clearance*zoom));
    head-=lift*Math.min(1,Math.max(0,(86-gap)/22));
  }
  c.save();c.scale(q,q);
  window.walkPresence.label(c,sx(p.x)/q,(head-6)/q-12,window.walkPresence.player());c.restore();
}
 if(questRoute)drawTownRoute(questRoute);
 projection=null;
}
window.walkAnnouncementBusy=()=>WalkTutorial.active()||overview||!!window.WalkControls?.editing;function reset(){keys.clear();joy.x=joy.y=0;joy.id=null;running=false;moving=false;$('stick').style.transform='translate(0,0)'}
function update(dt){if(WalkTutorial.active()||document.documentElement.hasAttribute('data-event-announcement-open'))return;if(window.WalkControls?.editing||menu||$('townDialog').open||window.walkSocial.isOpen||window.walkAtlas.isOpen())return;let x=joy.x,y=joy.y;if(keys.has('w')||keys.has('arrowup'))y--;if(keys.has('s')||keys.has('arrowdown'))y++;if(keys.has('a')||keys.has('arrowleft'))x--;if(keys.has('d')||keys.has('arrowright'))x++;let len=Math.hypot(x,y),tilt=Math.min(1,Math.hypot(joy.x,joy.y)),keyboard=['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].some(k=>keys.has(k));moving=len>.12;running=moving&&(keys.has('shift')||tilt>(running ? .62 : .72));if(moving){p.spriteDir=sealerSprites.heading(x,y);p.dir=(Math.round(-Math.atan2(x,y)/(Math.PI/4))+8)%8;let speed=.805*(keyboard?(running?225:140):140*Math.min(1,tilt/.72)+85*Math.max(0,(tilt-.72)/.28)),wading=plan.spring?.depth(p.x,p.y)||0,pace=speed*(1-.45*wading),nx=p.x+x/len*pace*dt,ny=p.y+y/len*pace*dt/F;if(!blocked(nx,p.y))p.x=nx;if(!blocked(p.x,ny))p.y=ny;phase+=dt*(pace/140)*14}const gate=geometry.exitGate(p.x,p.y);if(gate){menu=true;reset();location.href=window.townProfiles.exitURL(townProfile.id,gate);return}cam.x+=(p.x-cam.x)*Math.min(1,dt*7);cam.y+=(p.y-cam.y)*Math.min(1,dt*7);const previousNear=near;near=sites.find(s=>{const n=geometry.npcPoint(s);return Math.hypot(p.x-n.x,(p.y-n.y)*F)<86});if(near&&near!==previousNear)WalkIdleArt.greetNpc(near,t);const area=near?.name||plan.district(p.x,p.y)||window.townTheme.name;
 if($('nearby').hidden!==!near)$('nearby').hidden=!near;
 if($('nearbyName').textContent!==(near?.npc||''))$('nearbyName').textContent=near?.npc||'';
 if($('interact').disabled!==!near)$('interact').disabled=!near;
 if($('area').textContent!==area)$('area').textContent=area}
function openMenu(screen,speaker){if(screen==='wild')return;let warVisit='';if(screen==='countrywar'){const hall=sites.find(s=>s.id==='hall'),q=hall&&geometry.npcPoint(hall);if(!q||Math.hypot(p.x-q.x,(p.y-q.y)*F)>=86)return;warVisit='&target='+encodeURIComponent(townProfile.id)+'&visit='+encodeURIComponent(window.walkWar.beginVisit('town-hall',townProfile.id))}$('townDialog').close();reset();menu=true;const f=document.createElement('iframe');f.id='townMenu';f.allow='autoplay';f.title='เมนูสถานที่ในเมือง';f.src=screen==='coupon'?'coupon.html?v=referral-1':'menu.html?v=kingdom-ambush-1hit&screen='+screen+'&city='+encodeURIComponent(townProfile.id)+(speaker?'&speaker='+encodeURIComponent(speaker):'')+warVisit+(screen==='pvp'&&!sessionStorage.getItem('soulbeast-online-walk-v1')?'&localDuel=1':'');f.style='position:fixed;inset:0;width:100%;height:100%;border:0;z-index:10000;background:#12252b';if(screen==='countrywar'){const audio=WalkAudio.settings();const enter=()=>{f.src+='&warIntroPlayed=1';document.body.append(f)};if(window.SoulbeastCinematics?.playCountryWar({muted:!audio.enabled,volume:audio.volume,onFinish:enter}))return;}document.body.append(f)}
function showSite(s){window.NpcDialogue.clear($('townDialog'));$('townDialog').classList.remove('places-list');reset();if(s.kind==='elder')return plan.bath.present($('townDialog'));window.townQuests.talk(s.id);if(s.kind==='personal'){window.townQuests.show(false,s.id);return}if(s.id==='questboard'){window.townQuests.show();if(VILLAGE)$('dialogTitle').textContent=s.name;return}if(s.id==='exit')window.townQuests.visit('exit');$('dialogTitle').textContent=s.name;$('dialogText').textContent=s.kind==='npc'?'สอบถามเรื่องราวจากบันทึกประจำหมู่บ้าน':s.choices.length?(window.townQuests.npcName(s.id)||s.npc)+' ยินดีต้อนรับ เลือกบริการที่ต้องการ':s.npc+' · ออกสู่แผนที่ประเทศ แล้วเดินไปยังทางเข้าป่าที่ต้องการ';window.NpcDialogue.set($('townDialog'),s.id,townProfile.id,s.npc);$('dialogChoices').replaceChildren();for(const [id,label]of s.choices){let b=document.createElement('button');window.WalkServiceArt.decorate(b,id,label);b.onclick=()=>openMenu(id,s.id);$('dialogChoices').append(b)}if(s.kind==='gate'){const a=document.createElement('a');a.className='country-route';a.href=window.townProfiles.exitURL(townProfile.id);a.textContent='ออกสู่แผนที่ประเทศ';$('dialogChoices').append(a)}window.townQuests.append(s.id);$('townDialog').showModal()}
function interact(){if(near?.kind==='elder'&&!menu)return showSite(near);if(window.walkSocial.talkNear(p))return;if(near&&!menu)showSite(near)}$('interact').onclick=interact;$('closeDialog').onclick=()=>$('townDialog').close();$('townDialog').addEventListener('close',reset);
$('places').onclick=()=>{window.NpcDialogue.clear($('townDialog'));$('townDialog').classList.add('places-list');reset();$('dialogTitle').textContent='สถานที่ใน'+window.townTheme.name;$('dialogText').textContent='ดูตำแหน่งจากหมายเลขบนแผนที่ แล้วเดินไปหา NPC หน้าอาคาร';$('dialogChoices').replaceChildren();sites.forEach((s,i)=>{let b=document.createElement('button');b.textContent=(i+1)+'. '+s.name;b.onclick=()=>{focusSite=s.id;overview=true;$('townDialog').close();$('toast').textContent=(i+1)+'. '+s.name+' · '+(s.x<plan.width*.5?'ฝั่งตะวันตก':'ฝั่งตะวันออก');toastTime=t+7};$('dialogChoices').append(b)});$('townDialog').showModal()};

function closeTownOverview(){overview=false;focusSite=null;reset();cam.x=p.x;cam.y=p.y;$('mapToggle').focus({preventScroll:true});}
$('closeOverview').onclick=closeTownOverview;
function toggleTownOverview(){if(overview)closeTownOverview();else{reset();overview=true;}}
$('mapToggle').onclick=toggleTownOverview;
function joyMove(e){if(e.pointerId!==joy.id)return;const r=$('joystick').getBoundingClientRect(),max=r.width*.33;let x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2,len=Math.hypot(x,y);if(len>max){x=x/len*max;y=y/len*max}joy.x=x/max;joy.y=y/max;$('stick').style.transform=`translate(${x}px,${y}px)`;e.preventDefault()}
$('joystick').onpointerdown=e=>{
 if(joy.id!==null||e.button!==0)return;
 joy.id=e.pointerId;$('joystick').setPointerCapture(e.pointerId);joyMove(e)};$('joystick').onpointermove=joyMove;for(const ev of ['pointerup','pointercancel','lostpointercapture'])$('joystick').addEventListener(ev,e=>{
 if(e.pointerId!==joy.id)return;
 joy.x=joy.y=0;joy.id=null;$('stick').style.transform='translate(0,0)'});

addEventListener('keydown',e=>{if(WalkTutorial.active()||$('townDialog').open||menu||window.walkAtlas.isOpen())return;keys.add(e.key.toLowerCase());if(e.key==='e'&&!e.repeat)interact();if(e.key==='m'&&!e.repeat)toggleTownOverview();if(e.key==='Escape'&&overview){closeTownOverview();e.preventDefault();}if(e.key.startsWith('Arrow'))e.preventDefault()});addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));addEventListener('blur',reset);addEventListener('soulbeast-announcement-visibility',e=>{if(e.detail?.open){reset();}});document.addEventListener('visibilitychange',()=>{if(document.hidden)reset()});
addEventListener('message',e=>{if(e.origin===location.origin&&[$('hudTop')?.contentWindow,$('hudBottom')?.contentWindow].includes(e.source)&&e.data?.type==='walk-menu'&&!menu){if(e.data.screen==='quests'){reset();window.townQuests.show(true);return}const allowed=['mail','hero','team','bag','friends','settings','coupon'];if(allowed.includes(e.data.screen))openMenu(e.data.screen);return}if(e.origin===location.origin&&e.source===$('townMenu')?.contentWindow&&(['town-return','town-open-quests'].includes(e.data?.type))){window.walkWar.endVisit();$('townMenu').remove();menu=false;reset();syncAvatar();if(e.data.type==='town-open-quests')window.townQuests.show(true);for(const id of ['hudTop','hudBottom'])$(id)?.contentWindow.postMessage({type:'walk-hud-refresh'},location.origin)}});
canvas.addEventListener('click',e=>{if(overview)return;const s=sites.find(s=>Math.abs(e.clientX-sx(geometry.npcPoint(s).x))<Math.max(23,30*z())&&Math.abs(e.clientY-sy(geometry.npcPoint(s).y)+50*z())<Math.max(28,65*z()));if(s&&near===s)showSite(s)});
window.walkAtlas.bind({pause:reset,resume:reset,snapshot:()=>({kind:'town',place:townProfile.id,country:townProfile.country||townProfile.id.split('-')[0],x:p.x,y:p.y})});
const sceneAudio=WalkAudio.create({kind:'town',music:window.townTheme.id==='green'||VILLAGE?'peace':'town',surface:VILLAGE?'forest':'stone',waterSources:plan.sources,waterSrc:walkAudioCatalog.countryWater.ambience,steps:{water:walkAudioCatalog.countryWater.steps}});
window.walkSocial.bind({canvas,place:()=>sceneProfile.id,canInteract:()=>!menu&&!overview&&!$('townDialog').open&&!window.walkAtlas.isOpen(),stop:reset,duel:()=>openMenu('pvp'),closeMenu:()=>{$('townMenu')?.remove();menu=false;reset();syncAvatar()}});
addEventListener('pagehide',e=>{if(!e.persisted){ramparts.release?.();groundTiles?.release();streamSurface?.release();springSurface?.release();townShadows?.release();avatar.release();canvas.width=canvas.height=1}});
function frame(now){nationalFlag=flagsByCountry[window.walkWar.owner(sceneProfile.id)]||emptyFlag;const dt=Math.min((now-last)/1000||0,.04);last=now;t+=dt;
 const previousX=p.x,previousY=p.y;
 update(dt);
 const dx=p.x-previousX,dy=(p.y-previousY)*F,length=Math.hypot(dx,dy);
 grassDisplacement=length>.02?{x:dx/length,y:dy/length}:null;
 if(!$('townMenu')&&!$('regionMenu'))draw(CountryDaylight.at(Date.now()));sceneAudio.tick(dt,{position:p,moving,running,surface:plan.spring?.depth(p.x,p.y)>.045?'water':undefined,blocked:menu});requestAnimationFrame(frame)}
Promise.all([scenery.ready,plan.bath?.ready,...(landscaping?Object.values(landscaping.art).map(image=>new Promise(resolve=>{image.onload=image.onerror=resolve;if(image.complete)resolve();})):[]),LivingEnvironment.ready(['ground-'+window.townTheme.id,...(window.townTheme.id==='red'?['ground-lava']:[]),...townLife.objects.map(o=>o.key),...Array.from({length:5},(_,i)=>treeKey(i+1))]),avatar.sync(),...[fountainArt,...Object.values(buildingArt),...Object.values(detailArt),...Object.values(window.townEnvironment.images)].map(im=>new Promise((res,rej)=>{im.onload=res;im.onerror=rej;if(im.complete&&im.naturalWidth)res()}))]).then(()=>{window.cityWalls.setArt(window.townEnvironment.images);window.townDecor.setArt(window.townEnvironment.images);window.townEnvironment.makeGround(g,sites,SIZE,F,MAP_WIDTH,landscaping);scenery.paint(g,sites);makeMiniBase();groundTiles=CountryRenderBudget.groundTiles(ground,()=>document.createElement('canvas'),512,1);ground.width=ground.height=1;window.WalkLoading.ready();$('loading').remove();if(new URLSearchParams(location.search).get('screen')==='hospital'){const hospital=sites.find(s=>s.id==='hospital');p.x=hospital.x;p.y=hospital.y+65;cam.x=p.x;cam.y=p.y;openMenu('hospital');WalkTutorial.onHospitalArrival(window.townQuests.read())}const returnRoom=new URLSearchParams(location.search).get('returnRoom');
if(['pvp','camp','world'].includes(returnRoom)){
 const clean=new URL(location.href);clean.searchParams.delete('returnRoom');history.replaceState(history.state,'',clean);
 openMenu(returnRoom);
}
WalkTutorial.mount({read:window.townQuests.read,capital:townProfile.capital,town:!VILLAGE,blocked:()=>menu||overview||moving||running||!!window.WalkControls?.editing||window.walkAtlas.isOpen(),stop:reset});requestAnimationFrame(frame)}).catch(()=>window.WalkLoading.fail('โหลดภาพไม่สำเร็จ กรุณาลองใหม่'));
})();
