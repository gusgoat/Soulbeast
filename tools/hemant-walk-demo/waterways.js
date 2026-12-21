(function(scope){'use strict';
const F=.64,project=([x,y])=>({x:Math.round((x-.14)*17000+350),y:Math.round((y-.075)*17000/F+350)});
// Manually traced normalized locations from the snowy country in the canonical war-map artwork.
const source={art:'assets/ui/country-war-map-v1.png.webp',rivers:[{id:'winter-river',name:'ธารเหมันต์',width:104,points:[[.371,.193],[.382,.205],[.377,.221],[.390,.233],[.416,.246],[.430,.259],[.424,.275],[.411,.283],[.403,.294],[.377,.309],[.352,.306],[.326,.304],[.300,.290],[.280,.283],[.257,.271],[.242,.251]]}],lakes:[{id:'capital-lake',name:'ทะเลสาบเหมันต์',points:[[.246,.222],[.264,.228],[.280,.236],[.302,.238],[.307,.250],[.295,.262],[.275,.264],[.260,.255],[.246,.246],[.237,.236]]},{id:'east-lake',name:'บึงธารแก้ว',points:[[.370,.305],[.388,.303],[.404,.310],[.402,.323],[.386,.330],[.367,.324],[.361,.314]]}]};
const dist=(a,b)=>Math.hypot(a.x-b.x,(a.y-b.y)*F);
function nearest(p,a,b){const dx=b.x-a.x,dy=(b.y-a.y)*F,t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*F*dy)/(dx*dx+dy*dy||1)));return {x:a.x+dx*t,y:a.y+(b.y-a.y)*t,t}}
function inside(p,points){let hit=false;for(let i=0,j=points.length-1;i<points.length;j=i++){const a=points[i],b=points[j];if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)hit=!hit}return hit}
function smooth(points,closed=false){for(let pass=0;pass<2;pass++){const next=closed?[]:[points[0]];for(let i=0;i<points.length-(closed?0:1);i++){const a=points[i],b=points[(i+1)%points.length];next.push({x:a.x*.75+b.x*.25,y:a.y*.75+b.y*.25},{x:a.x*.25+b.x*.75,y:a.y*.25+b.y*.75})}if(!closed)next.push(points.at(-1));points=next}return points}
function create(data,nav){
 const coast=typeof module!=='undefined'?require('./region-coast.js'):scope.RegionCoast,seaSampleAt=(x,y)=>coast.seaSample(data,x,y);
 const settings=data.waterways||source,projectPoint=data.projection?([x,y])=>({x:Math.round((x-data.projection.x)*data.projection.scale+data.projection.pad),y:Math.round((y-data.projection.y)*data.projection.scale/F+data.projection.pad)}):project;
 const rivers=settings.rivers.map(r=>({...r,points:smooth(r.points.map(projectPoint))})),lakes=settings.lakes.map(l=>({...l,points:smooth(l.points.map(projectPoint),true)})),bridges=[];
 function raw(x,y,margin=0){const p={x,y};return lakes.some(l=>inside(p,l.points)||margin>0&&l.points.some((a,i)=>dist(p,nearest(p,a,l.points[(i+1)%l.points.length]))<margin))||rivers.some(r=>r.points.slice(1).some((b,i)=>dist(p,nearest(p,r.points[i],b))<r.width/2+margin))}
 // Shared crossings are perpendicular to the local river, away from lake mouths.
 for(const r of rivers){
 const distances=[0];for(let i=1;i<r.points.length;i++)distances.push(distances[i-1]+dist(r.points[i-1],r.points[i]));
 const length=distances.at(-1),indices=Array.from({length:Math.max(0,r.points.length-4)},(_,i)=>i+2);
 if(data.regionLayout)indices.sort((a,b)=>Math.abs(distances[a]-length/2)-Math.abs(distances[b]-length/2));
 for(const i of indices){
  if(data.regionLayout&&(distances[i]<length*.3||distances[i]>length*.7||bridges.some(b=>b.riverId===r.id)))continue;
  const p=r.points[i],prev=r.points[i-1],next=r.points[i+1],len=dist(prev,next),nx=-(next.y-prev.y)*F/len,ny=(next.x-prev.x)/len;
  if(bridges.some(b=>dist(b,p)<650)||lakes.some(l=>inside(p,l.points)||l.points.some((a,j)=>dist(p,nearest(p,a,l.points[(j+1)%l.points.length]))<220)))continue;
  const a={x:p.x+nx*160,y:p.y+ny*160/F},b={x:p.x-nx*160,y:p.y-ny*160/F};
  if(raw(a.x,a.y,45)||raw(b.x,b.y,45))continue;
  bridges.push({id:'bridge-'+bridges.length,a,b,x:p.x,y:p.y,width:146,length:320,crossingAngle:90,riverId:r.id,riverFraction:distances[i]/length,regionArt:data.regionLayout?'region-'+data.regionId:null});
 }
 }
 function onBridge(x,y){const p={x,y};return bridges.some(b=>dist(p,nearest(p,b.a,b.b))<=b.width/2-16)}
 const bridgeRails=bridges.flatMap(b=>{const length=dist(b.a,b.b),nx=-(b.b.y-b.a.y)*F/length,ny=(b.b.x-b.a.x)/length;return [-1,1].map(side=>{const offset=(b.width/2-16)*side;return {bridgeId:b.id,a:{x:b.a.x+nx*offset,y:b.a.y+ny*offset/F},b:{x:b.b.x+nx*offset,y:b.b.y+ny*offset/F}};});});
 function bridgeRailHit(x,y){const p={x,y};return bridgeRails.some(rail=>dist(p,nearest(p,rail.a,rail.b))<12);}
 for(const lake of lakes)lake.center=lake.points.reduce((a,p)=>({x:a.x+p.x/lake.points.length,y:a.y+p.y/lake.points.length}),{x:0,y:0});
 function lakeDepth(lake,p){
  const c=lake.center,dx=p.x-c.x,dy=(p.y-c.y)*F,length=Math.hypot(dx,dy);if(length<.01)return 1;
  const ux=dx/length,uy=dy/length;let radius=Infinity;
  for(let i=0;i<lake.points.length;i++){const a=lake.points[i],b=lake.points[(i+1)%lake.points.length],ax=a.x-c.x,ay=(a.y-c.y)*F,ex=b.x-a.x,ey=(b.y-a.y)*F,den=ux*ey-uy*ex;if(Math.abs(den)<1e-9)continue;const t=(ax*ey-ay*ex)/den,u=(ax*uy-ay*ux)/den;if(t>0&&u>=0&&u<=1)radius=Math.min(radius,t);}
  return Number.isFinite(radius)?Math.max(0,Math.min(1,1-length/radius)):0;
 }
 function sampleAt(x,y,ignoreBridge=false){
  if(!ignoreBridge&&onBridge(x,y))return null;const p={x,y};let result=null,riverDepth=0;
  for(const river of rivers){let closest=Infinity;for(let i=1;i<river.points.length;i++)closest=Math.min(closest,dist(p,nearest(p,river.points[i-1],river.points[i])));if(closest<river.width/2){const depth=1-closest/(river.width/2);riverDepth=Math.max(riverDepth,depth);if(!result||depth>result.depth)result={id:river.id,type:'river',body:river,depth};}}
  for(const lake of lakes)if(inside(p,lake.points)){result={id:lake.id,type:'lake',body:lake,depth:Math.max(lakeDepth(lake,p),riverDepth)};break;}
  if(!result)result=seaSampleAt(x,y);
  if(result){const d=result.depth;result.depth=d*d*(3-2*d);}return result;
 }
 // Dry approaches lead onto the deck. A player already wading stays below it.
 function bridgeCoordinates(b,p){const dx=(b.b.x-b.a.x)/b.length,dy=(b.b.y-b.a.y)*F/b.length,x=p.x-b.x,y=(p.y-b.y)*F;return {along:x*dx+y*dy,across:-x*dy+y*dx};}
 function underBridge(p){if(p.bridgeDeck||!sampleAt(p.x,p.y,true))return null;return bridges.find(b=>{const q=bridgeCoordinates(b,p);return Math.abs(q.along)<=b.length/2+12&&Math.abs(q.across)<=b.width/2+30;})||null;}
 function playerStep(from,to){
  const deck=bridges.find(b=>b.id===from.bridgeDeck);
  if(deck){
   const q=bridgeCoordinates(deck,to);
   if(Math.abs(q.across)>deck.width/2-28)return {allowed:false,bridgeDeck:deck.id};
   if(Math.abs(q.along)<=deck.length/2)return {allowed:true,bridgeDeck:deck.id};
   return {allowed:!sampleAt(to.x,to.y,true),bridgeDeck:null};
  }
  for(const b of bridges){
   const q=bridgeCoordinates(b,to),half=b.length/2,lane=b.width/2-28;
   if(Math.abs(q.along)>half||Math.abs(q.across)>lane)continue;
   const a=bridgeCoordinates(b,from);
   const insideApproach=Math.abs(a.across)<=lane&&Math.abs(a.along)-Math.abs(q.along)>.001;
   if(Math.abs(q.along)<half-24&&!insideApproach)continue;
   // The dry part of the ramp is an area; a diagonal approach or a resumed
   // walk can already be inside the end line before reaching the river.
   if(!sampleAt(from.x,from.y,true))return {allowed:true,bridgeDeck:b.id};
  }
  return {allowed:true,bridgeDeck:null};
 }

 function pointAt(river,fraction){const distances=[0];for(let i=1;i<river.points.length;i++)distances.push(distances.at(-1)+dist(river.points[i-1],river.points[i]));const target=Math.max(0,Math.min(1,fraction))*distances.at(-1);let i=distances.findIndex(d=>d>=target);if(i<=0)return {...river.points[0]};const a=river.points[i-1],b=river.points[i],f=(target-distances[i-1])/(distances[i]-distances[i-1]||1);return {x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f};}
 const depthAt=(x,y)=>sampleAt(x,y)?.depth||0;
 const accessPoints=[];
 function addAccess(bank,wet,bodyId){if(data.regionPolygon&&!inside(bank,data.regionPolygon))return;accessPoints.push({...bank,waterX:wet.x,waterY:wet.y,bodyId});}
 if(data.waterTraversal==='wade'){
  for(const r of rivers)for(const f of [.18,.82]){const p=pointAt(r,f),a=pointAt(r,f-.015),b=pointAt(r,f+.015),len=dist(a,b)||1,nx=-(b.y-a.y)*F/len,ny=(b.x-a.x)/len;for(const side of [-1,1])addAccess({x:p.x+nx*(r.width/2+70)*side,y:p.y+ny*(r.width/2+70)*side/F},{x:p.x+nx*(r.width/2-35)*side,y:p.y+ny*(r.width/2-35)*side/F},r.id);}
  for(const l of lakes)for(let i=0;i<4;i++){const p=l.points[Math.floor(i*l.points.length/4)],len=dist(l.center,p)||1,nx=(p.x-l.center.x)/len,ny=(p.y-l.center.y)*F/len;addAccess({x:p.x+nx*70,y:p.y+ny*70/F},{x:p.x-nx*35,y:p.y-ny*35/F},l.id);}
 }
 function hit(x,y){return raw(x,y,14)&&!onBridge(x,y)}
 function path(ctx,points,close=false){ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y*F):ctx.moveTo(p.x,p.y*F));if(close)ctx.closePath()}
 // Render the bed once into the existing ground cache. A union mask keeps the
 // river mouth open where a channel meets a lake. Nothing here changes navigation.
 const palette=({
  blue: {earth:[141,158,172],lip:[230,241,248],gravel:[123,151,162],shelf:[69,161,181],pool:[25,68,102]},
  green:{earth:[112,82,54],lip:[164,152,86],gravel:[123,137,101],shelf:[30,156,137],pool:[7,75,79]},
  red:  {earth:[128,67,44],lip:[168,102,68],gravel:[150,118,86],shelf:[58,133,139],pool:[15,61,79]}
 })[data.countryId]||{earth:[114,88,57],lip:[169,150,95],gravel:[123,137,101],shelf:[43,143,149],pool:[11,59,85]};
 const clamp=x=>x<0?0:x>1?1:x;
 function ramp(x){x=clamp(x);return x*x*(3-2*x)}
 function randomAt(x,y){
  let h=Math.imul(x,1597334677)^Math.imul(y,3812015801);
  h=Math.imul(h^(h>>>16),2246822519);
  return ((h^(h>>>13))>>>0)/4294967296;
 }
 function noise(x,y){
  const X=Math.floor(x),Y=Math.floor(y),u=ramp(x-X),v=ramp(y-Y);
  return ((1-u)*randomAt(X,Y)+u*randomAt(X+1,Y))*(1-v)+((1-u)*randomAt(X,Y+1)+u*randomAt(X+1,Y+1))*v;
 }
 function waterMask(g){
  g.fillStyle=g.strokeStyle='#fff';g.lineJoin=g.lineCap='round';
  for(const l of lakes){path(g,l.points,true);g.fill()}
  for(const r of rivers){path(g,r.points);g.lineWidth=r.width;g.stroke()}
 }
 // Two chamfer sweeps give the distance to the nearest wet/dry boundary.
 // One cell is two projected units. Padding includes the whole transition.
 function shoreField(bytes,w,h){
  const d=new Uint8Array(w*h);d.fill(240);
  for(let y=1;y<h-1;y++)for(let i=y*w+1;i<(y+1)*w-1;i++){
   const k=4*i+3,wet=bytes[k]>=128;
   if((bytes[k-4]>=128)!==wet||(bytes[k+4]>=128)!==wet||
      (bytes[k-w*4]>=128)!==wet||(bytes[k+w*4]>=128)!==wet)d[i]=0;
   else d[i]=Math.min(d[i],d[i-1]+3,d[i-w]+3,d[i-w-1]+4,d[i-w+1]+4);
  }
  for(let y=h-2;y>0;y--)for(let i=(y+1)*w-2;i>y*w;i--){
   d[i]=Math.min(d[i],d[i+1]+3,d[i+w]+3,d[i+w+1]+4,d[i+w-1]+4);
  }
  return d;
 }
 function paintBed(tile,left,top,w,h,pad,reach){
  const tw=w+pad*2,th=h+pad*2;
  tile.setTransform(1,0,0,1,0,0);tile.clearRect(0,0,tw,th);
  tile.setTransform(.5,0,0,.5,pad-left/2,pad-top/2);
  waterMask(tile);
  const pixels=tile.getImageData(0,0,tw,th),b=pixels.data,d=shoreField(b,tw,th);
  const {earth,lip,gravel,shelf,pool}=palette,stones=[];
  for(let j=pad;j<h+pad;j++)for(let i=pad;i<w+pad;i++){
   const n=j*tw+i,k=n*4,wet=b[k+3]>=128,dist=d[n]*(2/3)+1;
   if(!wet&&dist>=35){b[k+3]=0;continue}
   const x=left+(i-pad)*2,y=top+(j-pad)*2;
   const patch=noise(x*.009,y*.013),grit=randomAt(x+71,y+43)-.5;
   const crag=noise(x*.046,y*.082)-.5,detail=noise(x*.143,y*.21)-.5;
   const local=crag*8+detail*4+grit*2;
   if(wet){
    if(dist>=6&&dist<43&&(i-pad)%4===2&&(j-pad)%4===2&&randomAt(x,y)<.48*noise(x*.02,y*.022))stones.push({x,y,dist});
    // Deep shadow on the far bank; warmer gravel shows through the thin edge.
    const far=dist<62?clamp((d[n]-d[n-6*tw])/18):0;
    const reachHere=reach*(.82+.38*patch);
    const depth=dist+local;
    const hue=ramp((depth-2)/(reachHere*.44)),deep=ramp((depth-12)/(reachHere*.83));
    const shade=(.60+.40*ramp(dist/19))*(1-.5*far*ramp((61-dist)/51))*(.78+.41*patch);
    const grain=(grit*25+detail*29+crag*40)*(1-deep*.85);
    for(let c=0;c<3;c++)b[k+c]=((gravel[c]*(1-hue)+shelf[c]*hue)*(1-deep)+pool[c]*deep+grain)*shade;
    b[k+3]=255;
   }else{
    // North-facing cuts expose vertical soil. Break up the lip into strata,
    // leave the old paving visible at crossing approaches.
    const face=clamp((d[n]-d[n+5*tw])/15);
    const height=7+face*(9+patch*16),v=dist+local*.58;
    const crest=ramp((v-height+5)/7),base=ramp(dist/10);
    const grain=(crag*27+detail*28+grit*22)+face*32*(noise(x*.026,y*.24)-.5);
    const light=(.44+.56*base)*(.83+.34*patch)*(.94+detail*.29);
    for(let c=0;c<3;c++)b[k+c]=(earth[c]*(1-crest)+lip[c]*crest+grain)*light;
    b[k+3]=255*ramp((height+9-v)/10)*ramp((35-dist)/5);
   }
  }
  tile.putImageData(pixels,0,0);
  // Sparse, flattened pebbles under the water, grouped in patches rather
  // than tracing a uniform row round the lake.
  for(const {x,y,dist} of stones){
   const s=randomAt(x+11,y),r=Math.min(2+6*s*s,dist*.53);
   const X=x+randomAt(x,y+7)*4-1,Y=y+randomAt(x+9,y)*4-1;
   tile.globalAlpha=(.31+.43*s)*ramp((47-dist)/34);
   tile.beginPath();tile.ellipse(X+1,Y+1,r*1.1,r*.76,0,0,6.29);tile.fillStyle='#082c32';tile.fill();
   tile.beginPath();tile.ellipse(X,Y-1,r,r*.70,s-.5,0,6.29);tile.fillStyle=s>.55?'#8e9983':'#688885';tile.fill();
   tile.beginPath();tile.ellipse(X-r*.24,Y-r*.36-1,r*.61,r*.29,s-.5,0,6.29);tile.fillStyle='#b3ba9f';tile.fill();
  }
  tile.globalAlpha=1;
 }
 function drawGround(g,texture){
  if(!rivers.length&&!lakes.length)return;
  // Bound the temporary allocation even on a full legacy map. Only work
  // over tiles touched by a river segment or a lake.
  const fields=[];
  function cover(points,edge){
   const x=points.map(p=>p.x),y=points.map(p=>p.y*F);
   fields.push({l:Math.min(...x)-edge,t:Math.min(...y)-edge,r:Math.max(...x)+edge,b:Math.max(...y)+edge});
  }
  for(const lake of lakes)cover(lake.points,36);
  for(const r of rivers)for(let i=1;i<r.points.length;i++)cover([r.points[i-1],r.points[i]],r.width/2+36);
  const left=Math.floor(Math.min(...fields.map(f=>f.l))/2)*2,top=Math.floor(Math.min(...fields.map(f=>f.t))/2)*2;
  const right=Math.max(...fields.map(f=>f.r)),bottom=Math.max(...fields.map(f=>f.b));
  const side=600,pad=60,canvas=document.createElement('canvas');
  canvas.width=canvas.height=side+pad*2;
  const tile=canvas.getContext('2d',{willReadFrequently:true});
  const reach=Math.min(94,...rivers.map(r=>r.width*.47));
  g.save();
  for(let y=top;y<bottom;y+=side*2)for(let x=left;x<right;x+=side*2){
   const w=Math.min(side,Math.ceil((right-x)/2)),h=Math.min(side,Math.ceil((bottom-y)/2));
   if(!fields.some(f=>x<f.r&&y<f.b&&x+2*w>f.l&&y+2*h>f.t))continue;
   paintBed(tile,x,y,w,h,pad,reach);
   g.drawImage(canvas,pad,pad,w,h,x,y,w*2,h*2);
  }
  canvas.width=canvas.height=1;
  if(texture){
   const pattern=g.createPattern(texture,'repeat');
   pattern.setTransform(new DOMMatrix().scale(.39,.27));
   g.fillStyle=g.strokeStyle=pattern;g.lineJoin=g.lineCap='round';g.globalAlpha=.20;
   for(const l of lakes){path(g,l.points,true);g.fill()}
   for(const r of rivers){path(g,r.points);g.lineWidth=r.width;g.stroke()}
  }
  g.restore();
 }
 function drawDeck(g,images={},hasModel=()=>false,include=()=>true){g.save();for(const [i,b] of bridges.entries()){if(hasModel(b)||!include(b))continue;const angle=Math.atan2((b.b.y-b.a.y)*F,b.b.x-b.a.x);g.save();g.translate(b.a.x,b.a.y*F);g.rotate(angle);g.fillStyle='#263c4b55';g.fillRect(-9,-b.width/2+10,b.length+18,b.width);const art=images['bridge'+i]?.naturalWidth?images['bridge'+i]:images['bridge'+i%3];if(art?.naturalWidth){if(Math.cos(angle)<0){g.translate(b.length,0);g.rotate(Math.PI);}g.drawImage(art,-12,-b.width/2,b.length+24,b.width);g.restore();continue;}g.fillStyle='#706557';g.fillRect(-12,-b.width/2,b.length+24,b.width);g.fillStyle='#a9916c';g.fillRect(0,-b.width/2+8,b.length,b.width-16);for(let x=0;x<b.length;x+=19){g.fillStyle=(Math.floor(x/19)%2)?'#bca582':'#aa9271';g.fillRect(x,-b.width/2+10,17,b.width-20);g.fillStyle=data.countryId&&data.countryId!=='blue'?'#c1a176':'#e8f3f5';g.fillRect(x,-b.width/2+9,17,7)}g.fillStyle=data.countryId&&data.countryId!=='blue'?'#bca27b':'#ecf8ff';g.fillRect(-13,-b.width/2,22,b.width);g.fillRect(b.length-9,-b.width/2,22,b.width);g.restore()}g.restore()}
 // Precompute distances and the projected silhouettes for the animated layer.
 // Keep all bank data private to the renderer. Players and monsters still
 // use sampleAt and the original world-space coordinates.
 const currents=rivers.map(r=>{
  let length=0;
  const segments=r.points.slice(1).map((b,i)=>{
   const a=r.points[i],len=dist(a,b),start=length;
   length+=len;
   return {a,b,len,start,dx:(b.x-a.x)/(len||1),dy:(b.y-a.y)*F/(len||1)};
  }).filter(s=>s.len>0);
  const radius=r.width*.5-4;
  const banks=[-1,1].map(side=>r.points.map((p,i)=>{
   const a=r.points[Math.max(0,i-1)],b=r.points[Math.min(r.points.length-1,i+1)],len=dist(a,b)||1;
   return {x:p.x-(b.y-a.y)*F/len*radius*side,y:p.y+(b.x-a.x)/len*radius*side/F};
  }));
  const cap=(p,a)=>Array.from({length:11},(_,i)=>{
   const angle=a+Math.PI*(i+1)/12;
   return {x:p.x+Math.cos(angle)*radius,y:p.y+Math.sin(angle)*radius/F};
  });
  const start=segments[0],last=segments.at(-1);
  if(!start)return null;
  const heading=Math.atan2((last.b.y-start.a.y)*F,last.b.x-start.a.x);
  const outline=[...banks[0],...cap(last.b,Math.atan2(last.dy,last.dx)-Math.PI/2),
                 ...banks[1].reverse(),...cap(start.a,Math.atan2(start.dy,start.dx)+Math.PI/2)];
  return {...r,segments,length,outline,heading};
 }).filter(Boolean);
 const pools=lakes.map(l=>{
  const points=l.points;
  const rx=Math.max(...points.map(p=>Math.abs(p.x-l.center.x)));
  const ry=Math.max(...points.map(p=>Math.abs(p.y-l.center.y)));
  const sparks=[];
  for(let i=0;i<178;i++){
   const x=l.center.x+rx*(randomAt(i,76)*2-1),y=l.center.y+ry*(randomAt(i,87)*2-1);
   if(inside({x,y},points))sparks.push({x,y});
  }
  return {...l,sparks};
 });
 let flowTexture=null,flowPattern=null,brightPattern=null,trees=null,nearBank=[];
 // Extract just the bright crests from the existing water map, once. The
 // moving wavelets then tint the underlying gravel without hiding it.
 function buildPatterns(c,texture){
  flowTexture=texture;
  flowPattern=c.createPattern(texture,'repeat');
  brightPattern=null;
  try{
   const canvas=document.createElement('canvas');
   canvas.width=canvas.height=384;
   const tex=canvas.getContext('2d',{willReadFrequently:true});
   tex.drawImage(texture,0,0,384,384);
   const pixels=tex.getImageData(0,0,384,384),b=pixels.data;
   for(let i=0;i<b.length;i+=4){
    const light=clamp((b[i+1]-118)/60);
    b[i]=219;b[i+1]=253;b[i+2]=255;b[i+3]=255*light**3;
   }
   tex.putImageData(pixels,0,0);
   brightPattern=c.createPattern(canvas,'repeat');
  }catch{/* A non-readable image still supports the regular flow pattern. */}
 }
 // Short, broken crests in little shoals of reflected light. Bake the
 // individual flecks and their glow once and advect the shoals with the flow.
 let wavelets;
 function buildWavelets(){
  wavelets=document.createElement('canvas');wavelets.width=128;wavelets.height=144;
  const g=wavelets.getContext('2d');g.lineCap='round';
  for(let row=0;row<4;row++){
   g.save();g.translate(64,row*36+18);
   g.save();g.scale(1,.26);
   const bloom=g.createRadialGradient(0,0,0,0,0,60);
   bloom.addColorStop(0,'#abffff54');bloom.addColorStop(1,'#abffff00');
   g.fillStyle=bloom;g.fillRect(-60,-60,120,120);g.restore();
   for(let i=0;i<77;i++){
    const s=i+row*100,x=(randomAt(s,81)-.5)*102;
    const depth=(randomAt(s,61)-.5)*(i%3?10:26);
    const y=depth+Math.sin(x*.09+row)*2,light=(1-Math.abs(depth)/17)*(1-Math.abs(x)/62);
    const w=1+randomAt(s,28)**2*10;
    g.globalAlpha=Math.min(1,.12+light*1.55);g.lineWidth=.9+randomAt(s,2)*1.46;
    g.strokeStyle=i%3?'#f6ffff':'#97edff';
    g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+w*.45,y-1.4,x+w,y+randomAt(s,3)*2-1);g.stroke();
   }
   g.restore();
  }
 }
 function crest(c,i,x,y,scale,angle,alpha){
  if(alpha<.042)return;
  if(!wavelets)buildWavelets();
  c.save();c.translate(x,y);c.rotate(angle);c.globalAlpha=alpha;
  c.drawImage(wavelets,0,i%4*36,128,36,-64*scale,-18*scale,128*scale,36*scale);
  c.restore();
 }
 function reflections(c,viewport,sx,sy,z,t,vw,vh){
  if(!viewport?.bankTrees||!viewport.treeArt)return;
  if(trees!==viewport.bankTrees){
   trees=viewport.bankTrees;
   nearBank=trees.filter(tree=>{
    if(tree.shrub||tree.beachPalm||!tree.w)return false;
    const {x,y,w}=tree;
    const near=(p)=>Math.abs(p.x-x)<w*1.4&&Math.abs(p.y-y)*F<w*2;
    if(!currents.some(r=>r.outline.some(near))&&!pools.some(l=>l.points.some(near)))return false;
    return raw(x,y+w*.65/F,w*.36);
   });
  }
  c.save();
  for(const tree of nearBank){
   const x=sx(tree.x),y=sy(tree.y),w=tree.w*z;
   if(x+w/2<0||x-w/2>vw||y>vh||y+w*1.6<0)continue;
   const img=viewport.treeArt(tree);
   if(!img?.naturalWidth)continue;
   const iw=img.naturalWidth,ih=img.naturalHeight,h=w*ih/iw*.98,phase=tree.x*.07+t*2;
   c.save();c.translate(x-w/2,y+h*.89);c.scale(1,-1);
   for(let i=0;i<10;i++){
    const dx=z*(2.3*Math.sin(phase+i*2.1)+2*Math.sin(1.32*phase+i*.8));
    c.globalAlpha=.15+.10*i/10;
    c.drawImage(img,0,ih*i/10,iw,ih/10,dx,h*i/10,w,h/10+.25);
   }
   c.restore();
  }
  c.restore();
 }
 function drawFlow(c,sx,sy,z,time,texture,viewport,compact=false,hasModel=()=>false){
  if(z<.15)return;
  if(viewport?.reducedMotion)time=0;
  const night=viewport?.nightEffects===true;
  const pixelRatio=c.getTransform?.()?.a||1,vw=viewport?.width||c.canvas.width/pixelRatio,vh=viewport?.height||c.canvas.height/pixelRatio;
  function intersects(points){
   let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
   for(const p of points){left=Math.min(left,p.x);right=Math.max(right,p.x);top=Math.min(top,p.y);bottom=Math.max(bottom,p.y)}
   return sx(right)>-40&&sx(left)<vw+40&&sy(bottom)>-40&&sy(top)<vh+40;
  }
  const visibleCurrents=currents.filter(r=>intersects(r.outline)),visibleLakes=pools.filter(l=>intersects(l.points));
  if(!visibleCurrents.length&&!visibleLakes.length)return;
  c.save();c.lineCap='round';
  const outline=new Path2D();
  for(const points of [...visibleCurrents.map(r=>r.outline),...visibleLakes.map(l=>l.points)]){
   let area=0;for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length];area+=a.x*b.y-b.x*a.y}
   const ordered=area<0?[...points].reverse():points;
   ordered.forEach((p,i)=>i?outline.lineTo(sx(p.x),sy(p.y)):outline.moveTo(sx(p.x),sy(p.y)));outline.closePath();
  }
  c.clip(outline);
  // Keep the existing crossing and underpass layers intact.
  const openings=new Path2D();openings.rect(0,0,c.canvas.width,c.canvas.height);
  for(const b of bridges){if(hasModel(b))continue;const dx=(b.b.x-b.a.x)/b.length,dy=(b.b.y-b.a.y)*F/b.length,w=b.width/2+10;
   const points=[[-20,-w],[b.length+20,-w],[b.length+20,w],[-20,w]].map(([u,v])=>({x:b.a.x+dx*u-dy*v,y:b.a.y+(dy*u+dx*v)/F}));
   points.forEach((p,i)=>i?openings.lineTo(sx(p.x),sy(p.y)):openings.moveTo(sx(p.x),sy(p.y)));openings.closePath();
  }c.clip(openings,'evenodd');
  if(!compact&&!night)reflections(c,viewport,sx,sy,z,time,vw,vh);
  if(texture){
   if(texture!==flowTexture)buildPatterns(c,texture);
   c.save();c.translate(sx(0),sy(0));c.scale(z,z);
   // Anchor both layers in the world so camera motion does not slide the
   // highlights across shore. Keep the heading stable when panning to a lake.
   const heading=currents[0]?.heading??0;
   const layer=(pattern,speed,angle,x,y,alpha)=>{
    const dx=Math.cos(heading+angle)*speed*time,dy=Math.sin(heading+angle)*speed*time;
    pattern.setTransform(new DOMMatrix().translate(dx,dy).rotate(7*Math.sin(heading)+angle*180/Math.PI).scale(x,y));
    c.globalAlpha=alpha;c.fillStyle=pattern;c.fillRect(-sx(0)/z,-sy(0)/z,vw/z,vh/z);
   };
   layer(flowPattern,15,.08,.37,.21,night?.22:.24);
   if(brightPattern)layer(brightPattern,24,-.21,1.06,.67,night?.16:.55);
   c.restore();
  }
  c.strokeStyle='#defbff';
  for(const r of visibleCurrents){
   const count=Math.ceil(r.length/(night?(compact?52:34):(compact?24:16)));
   for(let i=0;i<count;i++){
    const travel=(randomAt(i,34)*r.length+time*(21+i%5*2.2))%r.length;
    const seg=r.segments.find(s=>travel<=s.start+s.len)||r.segments.at(-1);
    const {dx,dy}=seg,progress=(travel-seg.start)/seg.len;
    const offset=(randomAt(i,19)-.5)*r.width*.83+3*Math.sin(i+time*1.4);
    const x=seg.a.x+(seg.b.x-seg.a.x)*progress-dy*offset,y=seg.a.y+(seg.b.y-seg.a.y)*progress+dx*offset/F;
    const X=sx(x),Y=sy(y);if(X<-30||Y<-30||X>vw+30||Y>vh+30)continue;
    const pulse=.5+.5*Math.sin(time*(1.7+i%6*.18)+i*2.4);
    const angle=Math.atan2(dy*(Math.cos(r.heading)<0?-1:1)*.45,Math.abs(dx)+.62)+.07*Math.sin(time+i);
    crest(c,i,X,Y,z*(.31+.57*randomAt(i,52)),angle,(night?.23:.94)*pulse**2*ramp(Math.min(travel,r.length-travel)/36));
   }
  }
  for(const lake of visibleLakes){
   for(let i=0;i<lake.sparks.length;i+=compact?4:1){
    const p=lake.sparks[i],x=sx(p.x)+z*4*Math.sin(i+time*.65),y=sy(p.y);
    if(x<-20||x>vw+20||y<-20||y>vh+20)continue;
    const pulse=.5+.5*Math.sin(i*6.74+time*(.94+(i%6)*.25));
    if(i%3===0)crest(c,i,x,y,z*(.36+.4*randomAt(i,22)),.13*Math.sin(i+time*.35),(night?.22:.82)*pulse**4);
    c.globalAlpha=(night?.18:.60)*pulse**5;c.lineWidth=1.4*z;
    const len=(1+5*randomAt(i,71))*z;
    c.beginPath();c.moveTo(x-len,y);c.quadraticCurveTo(x,y-2*z,x+len,y);c.stroke();
   }
   for(let i=0;i<(compact?3:7);i++){
    const p=lake.sparks[i*3];if(!p)continue;
    const phase=(time*.27+i*.23)%1;
    c.beginPath();c.ellipse(sx(p.x),sy(p.y),(7+phase*31)*z,(3+phase*11)*z,.03,.24,5.78);
    c.globalAlpha=Math.sin(phase*Math.PI)*(night?.08:.16);c.lineWidth=z;c.stroke();
   }
  }
  c.restore();
 }
 const rails=[];for(const b of bridges){const dx=(b.b.x-b.a.x)/b.length,dy=(b.b.y-b.a.y)*F/b.length,nx=-dy*b.width/2,ny=dx*b.width/2,count=Math.ceil(b.length/80);for(const side of [-1,1])for(let i=0;i<count;i++){const a={x:b.a.x+(b.b.x-b.a.x)*i/count+nx*side,y:b.a.y+(b.b.y-b.a.y)*i/count+ny*side/F},end={x:b.a.x+(b.b.x-b.a.x)*(i+1)/count+nx*side,y:b.a.y+(b.b.y-b.a.y)*(i+1)/count+ny*side/F};rails.push({kind:'bridgeRail',crossing:b,x:(a.x+end.x)/2,y:(a.y+end.y)/2,a,b:end})}}
 function drawRail(c,o,sx,sy,z){const x=sx(o.a.x),y=sy(o.a.y),X=sx(o.b.x),Y=sy(o.b.y);c.save();c.lineCap='round';c.strokeStyle=data.countryId==='red'?'#522b24':data.countryId==='green'?'#53412e':'#647d92';c.lineWidth=5*z;c.beginPath();c.moveTo(x,y-22*z);c.lineTo(X,Y-22*z);c.stroke();c.strokeStyle=data.countryId==='red'?'#b47142':data.countryId==='green'?'#ae9366':'#f1fbff';c.lineWidth=3*z;c.beginPath();c.moveTo(x,y-25*z);c.lineTo(X,Y-25*z);c.stroke();for(const [a,b]of [[x,y],[X,Y]]){c.fillStyle='#635e56';c.fillRect(a-3*z,b-34*z,6*z,36*z);c.fillStyle=data.countryId==='red'?'#ce9453':data.countryId==='green'?'#b19a66':'#f0faff';c.fillRect(a-5*z,b-37*z,10*z,5*z)}c.restore()}
 return {playerStep,underBridge,bridgeCoordinates,source:settings,rivers,lakes,bridges,bridgeRails,bridgeRailHit,rails,accessPoints,raw,onBridge,hit,sampleAt,seaSampleAt,depthAt,pointAt,drawGround,drawDeck,drawFlow,drawRail};
}
const api={source,project,create};scope.hemantWaterways=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
