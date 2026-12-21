'use strict';
// A closed, rounded shore shared by collision and paint. Small irregularities
// between the surveyed points break up the bank when seen at walking scale.
function mineShoreline(points){
 const path=new Path2D(),n=points.length;
 for(let i=0;i<n;i++){
  const a=points[(i+n-1)%n],b=points[i],c=points[(i+1)%n];
  const start=[(a[0]+b[0])/2,(a[1]+b[1])/2],end=[(b[0]+c[0])/2,(b[1]+c[1])/2];
  if(!i)path.moveTo(...start);
  const steps=Math.max(5,Math.ceil(Math.hypot(end[0]-start[0],end[1]-start[1])/2));
  for(let j=1;j<=steps;j++){
   const t=j/steps,s=1-t,x=s*s*start[0]+2*s*t*b[0]+t*t*end[0],y=s*s*start[1]+2*s*t*b[1]+t*t*end[1];
   const dx=s*(b[0]-start[0])+t*(end[0]-b[0]),dy=s*(b[1]-start[1])+t*(end[1]-b[1]),len=Math.hypot(dx,dy)||1;
   const shift=.88*Math.sin(x*.13+y*.08)+.40*Math.cos(x*.39-y*.22);
   path.lineTo(x-dy/len*shift,y+dx/len*shift);
  }
 }
 path.closePath();return path;
}
function createMineScene({art,depthTint,well,trailFloor,bankMask,bridges,falls,routes,waters,stream,terrain,sites,hero,zoom,mapWidth,mapHeight,regionalActors,regionalQuestRun}){
 const TAU=2*Math.PI,tiles=new Map(),tileSize=160,tileResolution=3;
 const props=[],shoals=[],pools=new Path2D(),channel=new Path2D();
 // Lamp centres in the trimmed game artwork, measured from its upper left.
 const fittings={
  campfire:[[.49,.55]],lamp:[[.50,.30]],dressedLamp:[[.50,.20]],bossGate:[[.205,.497],[.803,.497]],
  brazier:[[.5,.23]],desertGate:[[.27,.62],[.73,.62]],returnGate:[[.21,.65],[.79,.65]],
  dressedReturnGate:[[.30,.68],[.80,.46]],
  mineDoor:[[.211,.563],[.924,.561]],timber:[[.544,.373]],
  camp:[[.342,.716],[.642,.736],[.515,.452]]
 };
 const lampRange=35;
 function lighting(objects){
  const lamps=[];
  for(const p of objects){
   const h=p.h||p.w*art[p.key].height/art[p.key].width;
   p.lights=(fittings[p.key]||[]).map(([u,v])=>{
    const x=p.x+(p.flip?.5-u:u-.5)*p.w,y=p.y+(v-1)*h;
    return {x,y,base:p.y-(1-v)*h*.12,phase:x*.72+y*.51,firePhase:p.key==='campfire'?p.x*.023:null};
   });
   lamps.push(...p.lights);
  }
  return lamps;
 }
 function nearestLamp(lamps,x,y,owner){
  let distance=lampRange,best=null;
  for(const l of lamps){
   if(owner?.lights?.includes(l))continue;
   const d=Math.hypot(x-l.x,y-l.base);
   if(d<distance){best=l;distance=d}
  }
  return best?{light:best,strength:Math.min(1,(1-distance/lampRange)*2)}:null;
 }
 const roomLights=new WeakMap();
 const atlasPropRevisions=new WeakMap();
 let groundShadow,mainLights=[];
 const roomShadows=new WeakMap();
 function bakeShadows(objects,width,height,lamps){
  const image=document.createElement('canvas'),density=1.5;
  image.width=Math.ceil(width*density);image.height=Math.ceil(height*density);
  const c=image.getContext('2d'),shadows=WalkGroundShadows.create();
  shadows.resize(image.width,image.height,image.width,image.height);
  for(const local of [false,true]){
   shadows.begin(.70,local?1:0,lamps.map(l=>({x:l.x,y:l.base})),x=>x*density,y=>y*density,lampRange*density/180);
   for(const p of objects){
    if(p.castsShadow===false||p.key==='fall'||p.key==='cascade'||p.key==='campfire')continue;
    // Light sources do not cast a second silhouette of their own fixture.
    if(local&&(!lamps.length||p.lights?.length))continue;
    const light=nearestLamp(lamps,p.x,p.y,p);
    if(local&&!light)continue;
    c.globalAlpha=local?light.strength:(1-.50*(light?.strength||0));
    const sprite=art[p.key],h=p.h||p.w*sprite.height/sprite.width;
    const x=p.x*density,y=p.y*density;
    c.setTransform(p.flip?-density:density,0,0,density,x,y);
    shadows.cast(c,x,y,0,sprite,-p.w/2,-h,p.w,h);
   }
   c.globalAlpha=1;shadows.paintMask(c);
  }
  shadows.release();return image;
 }
 const glow=document.createElement('canvas');glow.width=glow.height=128;
 const gc=glow.getContext('2d'),r=gc.createRadialGradient(64,64,0,64,64,64);
 r.addColorStop(0,'#ffb84bbd');r.addColorStop(.27,'#ffa13d90');r.addColorStop(.62,'#ff8d2c42');r.addColorStop(1,'#ff792500');
 gc.fillStyle=r;gc.fillRect(0,0,128,128);
 function flicker(l,t){return .89+.065*Math.sin(t*6+l.phase)+.045*Math.sin(t*10.3+l.phase*2)}
 function fireMotion(time,offset){
  const tick=(time+offset)*12,phase=tick*TAU/16;
  // Share the atlas clock, root and envelope between the visible fire and its light.
  const strength=.5+.32*Math.sin(phase)+.18*Math.sin(phase*2+.55);
  return {frame:Math.floor(tick)%16,strength,sway:Math.sin(phase+.65)*.70+Math.sin(2*phase-.40)*.30};
 }
 function lightFloor(c,lamps,v,t,opacity=1){
  c.save();c.globalCompositeOperation='screen';
  for(const l of lamps){
   const fire=l.firePhase===null?null:fireMotion(t,l.firePhase);
   const w=lampRange*(fire?1.52+.46*fire.strength:1.70),h=w*.66;
   const x=l.x+(fire?1.6*fire.sway:0);
   if(!visible(x,l.base+h/2,w,h,v))continue;
   c.globalAlpha=opacity*(fire ? .48+.45*fire.strength : .72*flicker(l,t));c.drawImage(glow,x-w/2,l.base-h/2,w,h);
  }
  c.restore();
 }
 function lampFlames(c,p,h,time){
  for(const l of p.lights||[]){
   const x=(l.x-p.x)*(p.flip?-1:1),y=l.y-p.y,k=flicker(l,time),size=p.key==='lamp'?p.w*.12:Math.min(1.15,h*.024);
   c.save();c.translate(x,y);c.globalCompositeOperation='screen';
   c.globalAlpha=.82*k;c.drawImage(glow,-size*4.5,-size*4.5,size*9,size*9);
   c.beginPath();c.moveTo(0,size*.78);c.bezierCurveTo(-size*.92,size*.3,-size*.35,-size*.45,size*(1-k)*1.5,-size*(.8+k*.48));
   c.quadraticCurveTo(size*.88,size*.57,0,size*.78);c.fillStyle='#fff0a9';c.fill();c.restore();
  }
 }
 function dressedLampFlame(c,x,y,width,height,time,seed){
  const {frame,strength,sway}=fireMotion(time,seed*.031);
  const sheet=art.campfireFlames,sw=sheet.width/4,sh=sheet.height/4;
  const flameH=height*(1+.24*strength),flameW=width*(1+.18*strength);
  c.save();c.translate(x,y);c.globalCompositeOperation='screen';
  c.globalAlpha=.57+.28*strength;
  c.drawImage(sheet,frame%4*sw,Math.floor(frame/4)*sh,sw,sh,
   sway*width*.13-flameW*.5,-flameH,flameW,flameH);
  for(let i=0;i<3;i++){
   const age=(time*(.92+i*.07)+seed*.073+i*.37)%1;
   c.globalAlpha=.83*Math.sin(Math.PI*age);
   c.fillStyle=i===1?'#ffc66b':'#fff0b2';
   c.fillRect(width*((i-1)*.19+age*sway*.25),-height*(.73+.69*age),width*.10,width*.15);
  }
  c.restore();
 }
 let blocked=()=>false;
 let seed=4187,prepared=false;
 function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 function line(points){const p=new Path2D();p.moveTo(...points[0]);for(const q of points.slice(1))p.lineTo(...q);return p}
 for(const poly of waters)pools.addPath(mineShoreline(poly));
 channel.addPath(line(stream));

 const textureCache=new WeakMap();
 function texture(c,key,size){
  let list=textureCache.get(c);if(!list){list=new Map();textureCache.set(c,list)}
  const id=key+size;if(!list.has(id)){
   const p=c.createPattern(art[key],'repeat');p.setTransform(new DOMMatrix().scale(size/art[key].width));list.set(id,p);
  }
  return list.get(id);
 }
 // Reserve a continuous walking lane before placing decorative rock outcrops.
 // Shrink a protruding prop at its actual position rather than weakening its collision.
 const lane=document.createElement('canvas');lane.width=mapWidth;lane.height=mapHeight;
 const lc=lane.getContext('2d');lc.lineWidth=11;lc.lineCap=lc.lineJoin='round';
 for(const [,points] of routes)lc.stroke(mineTrailCurve(points));
 for(const b of bridges)lc.fillRect(b.x-b.w*.5-6,b.y-16,b.w+12,38);
 for(const f of falls)lc.fillRect(f.x-f.w*.37,f.y-f.h*.2,f.w*.67,f.h*.2+5);
 lc.beginPath();lc.ellipse(well.x,well.y,24,16,0,0,TAU);lc.fill();
 const laneOpacity=lc.getImageData(0,0,mapWidth,mapHeight).data;
 function overlapsLane(p){
  for(let y=Math.max(0,Math.floor(p.y-p.h));y<=Math.min(mapHeight-1,p.y+1);y+=2)
   for(let x=Math.max(0,Math.floor(p.x-p.w*.5-1));x<=Math.min(mapWidth-1,p.x+p.w*.5+1);x+=2)
    if(laneOpacity[4*(y*mapWidth+x)+3]>64&&hitsMineRock(p,x,y))return true;
  return false;
 }
 function item(key,x,y,w,h=null,flip=false){
  const height=h||w*art[key].height/art[key].width;
  // Preserve the view into the healing spring, including tall foreground silhouettes.
  if(Math.abs(x-well.x)<w*.5+21&&y>well.y-12&&y-height<well.y+14)return;
  const prop={key,x,y,w,h,flip};
  if(regionalActors&&key==='camp')prop.baseOutline=mineCampBaseOutline;
  if(regionalActors&&key==='bossGate'){prop.doorway=[.27,.73,.83];prop.h=height;}
  if(mineRockKeys.has(key)){
   prop.h=height;prop.profile=rockProfile(art[key]);
   if(overlapsLane(prop)){
    prop.w*=.68;prop.h*=.68;
    if(overlapsLane(prop))return;
   }
  }
  props.push(prop);
 }
 function clearGround(x,y,r){
  return [[0,0],[-r,0],[r,0],[0,-r*.55],[0,r*.55],[-r*.65,-r*.4],[r*.65,r*.4]].every(([dx,dy])=>!terrain(x+dx,y+dy));
 }
 const bridgeAt=deckAt;
 // null blocks a step; true means the actor is in the water underneath the deck.
 function stepLayer(px,py,under,x,y){
  const to=terrain(x,y);if(!to||blocked(x,y)||springRimBlocks(x,y)||stonePierBlocks(x,y))return null;
  const steps=Math.ceil(Math.hypot(x-px,y-py));
  for(let i=1;i<steps;i++){
   const sx=px+(x-px)*i/steps,sy=py+(y-py)*i/steps;
   if(blocked(sx,sy)||stonePierBlocks(sx,sy))return null;
  }
  const before=bridgeAt(px,py),after=bridgeAt(x,y);
  if(!before&&!after&&x!==px&&terrain(px,py)===1){
   for(const b of bridges){
    const half=b.w*.48;
    if(Math.abs(px-b.x)>half&&Math.abs(x-b.x)<=half&&Math.abs(y-b.y)<=19)return null;
   }
  }
  if(after&&!before){
   if(terrain(px,py)===2)return riverbed(x,y)?true:null;
   return crossesBridgeEnd(after,px,py,x,y)?false:null;
  }else if(before&&!after){
   if(under&&to!==2||!under&&(to===2||!crossesBridgeEnd(before,px,py,x,y)))return null;
   return false;
  }
  if(after&&under&&!riverbed(x,y))return null;
  return after?under:false;
 }
 function move(x,y){
  const direct=stepLayer(hero.x,hero.y,hero.under||false,x,y);
  // Follow the ramp from the dry road and the curvature between the rails.
  // Apply intent per step so a held horizontal joystick also traverses an arch.
  if(x!==hero.x&&y===hero.y&&!hero.under&&terrain(hero.x,hero.y)===1){
   for(const b of bridges){
    const offset=hero.x-b.x,gap=Math.abs(offset)-b.w*.48;
    if(gap>18||Math.abs(y-b.y)>19)continue;
    const onDeck=insideDeck(b,offset,y);
    if(!onDeck&&(gap<0||offset*(x-hero.x)>=0))continue;
    if(onDeck&&Math.abs(x-b.x)>b.w*.48)break;
    const crossingEnd=!onDeck&&Math.abs(x-b.x)<=b.w*.48;
    if(direct!==null&&(!crossingEnd||insideDeck(b,x-b.x,y)))break;
    const [rear,front]=deckLimits(b,x-b.x);
    const goal=Math.max(rear+.25,Math.min(front-.25,y));
    const adjust=Math.max(-Math.abs(x-hero.x),Math.min(Math.abs(x-hero.x),goal-y));
    if(!adjust||stepLayer(hero.x,hero.y,false,hero.x,y+adjust)!==false)return;
    hero.y+=adjust;
    if(crossingEnd&&!insideDeck(b,x-b.x,hero.y))return;
    if(stepLayer(hero.x,hero.y,false,x,hero.y)===false)hero.x=x;
    return;
   }
  }
  if(direct!==null)Object.assign(hero,{x,y,under:direct});
 }
 function prepare(){
  if(prepared)return;prepared=true;
  // Larger, higher outcrops form a silhouette behind the low rocks along the paths.
  for(let y=4;y<mapHeight+35;y+=31){
   for(let x=3;x<mapWidth+45;x+=45){
    const px=x+random()*21,py=y+random()*18;
    if(!clearGround(px,py,18))continue;
    const w=44+random()*50;
    item(random()<.78?'cliff':'stalagmites',px,py,w,w*(.34+random()*.2),random()<.5);
   }
  }
  for(let y=8;y<mapHeight;y+=15){
   for(let x=9;x<mapWidth;x+=17){
    const px=x+random()*12,py=y+random()*10;
    if(!clearGround(px,py,3))continue;
    const edge=[[12,0],[-12,0],[0,12],[0,-12]].some(([a,b])=>terrain(px+a,py+b));
    if(!edge&&random()<.83)continue;
    const choices=['bank1','bank2','bank3','bank4','boulder','shrub1','shrub2','fungi','oreGold','stalagmites'];
    const key=choices[Math.floor(random()*choices.length)],w=5+random()*12;
    item(key,px,py,w,null,random()<.5);
   }
  }
  // Break up the banks with small stones, leaving the sloping paths to the water clear.
  for(const poly of waters)for(let i=0;i<poly.length;i++){
   const a=poly[i],b=poly[(i+1)%poly.length],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/10);
   for(let j=0;j<n;j++){const t=j/n,x=a[0]+(b[0]-a[0])*t,y=a[1]+(b[1]-a[1])*t;
    if(terrain(x,y)===1||bridgeAt(x,y)||random()<.30)continue;
    const rock=random()<.48?'boulder':'bank'+(1+Math.floor(random()*4));
    item(rock,x+random()*2-1,y+random()*2-1,2+random()*6,null,random()<.5);
   }
  }
  // Follow the actual path shoulders. Leave junctions, entrances and fords clear.
  for(const [radius,points] of routes){
   for(let i=1;i<points.length;i++){
    const [ax,ay]=points[i-1],[bx,by]=points[i],len=Math.hypot(bx-ax,by-ay);
    for(const side of [-1,1])for(let d=5+random()*9;d<len;d+=12+random()*14){
     const offset=side*(radius+5+random()*5),x=ax+((bx-ax)*d-(by-ay)*offset)/len,y=ay+((by-ay)*d+(bx-ax)*offset)/len;
     if(!clearGround(x,y,4)||sites.some(s=>Math.hypot(x-s.x,y-s.y)<25))continue;
     const w=15+random()*12;
     item(random()<.75?'cliff':'boulder',x,y,w,w*(.46+random()*.18),side<0);
    }
   }
  }
  for(const s of sites){
   if(s.camp){item('camp',s.x,s.y-8,48);item('gear',s.x+14,s.y+1,9)}
   else if(s.kind==='gate')item('bossGate',s.x,s.y-9,61);
   else if(s.kind==='chest')item('mineChest',s.x,s.y-2,16);
  }
  item('mineDoor',113,744,54);item('timber',475,415,33);item('cart',500,413,14);item('gear',520,398,17);
  for(const [x,y] of [[1444,550],[1468,544],[1492,539],[1430,555]])item('orePurple',x,y,20+random()*15);
  for(const [x,y] of [[735,486],[758,466],[902,456],[945,448],[997,452]])item('cliff',x,y,54,27);
  for(const [x,y] of [[705,491],[696,488],[753,459],[802,450],[881,447],[998,440],[1040,441],[139,717],[180,661]])item('shrub2',x,y,14);
  for(const f of falls)item(f.key,f.x,f.y,f.w,f.h);
  for(const [,points] of routes.slice(0,18)){
   let last=null;
   for(let i=2;i<points.length;i+=2){
    const [x,y]=points[i],[ax,ay]=points[i-1],d=Math.hypot(x-ax,y-ay);
    if(!d||bridgeAt(x,y)||(last&&Math.hypot(x-last[0],y-last[1])<62))continue;
    const px=x-(y-ay)*13/d,py=y+(x-ax)*13/d;
    if(terrain(px,py)!==2){item('lamp',px,py,6.8);last=[x,y]}
   }
  }
  for(const b of bridges){item('lamp',b.x-b.w*.52,b.y-12,6);item('lamp',b.x+b.w*.52,b.y-12,6)}
  mainLights=lighting(props);groundShadow=bakeShadows(props,mapWidth,mapHeight,mainLights);
  blocked=mineCollisionIndex(props,art);
  props.sort((a,b)=>a.y-b.y);
  // Each closed circuit is inside its own habitat. Reject a misplaced circuit at load time.
  for(const [key,x,y,rx,ry,phase] of [
   ['amabie',745,511,15,6,.8],['moon_tortoise',816,529,30,13,2],['amabie',940,537,41,16,1.3],
   ['amabie',1066,522,33,16,4],['moon_tortoise',1149,518,12,7,3],
   ['abyss_turtle',1048,772,29,12,2.6],['moon_tortoise',704,791,21,8,1],['amabie',1221,799,19,8,.1],
   ['amabie',964,592,16,6,1.8],['amabie',982,221,6,12,2]
  ]){
   const fish={key,x,y,rx,ry,phase,rate:.25+random()*.16};
   if(Array.from({length:128},(_,i)=>at(fish,i*TAU/128)).every(p=>terrain(p.x,p.y)===2))shoals.push(fish);
  }
 }
 function at(f,t){return {x:f.x+f.rx*Math.cos(t),y:f.y+f.ry*Math.sin(t)}}
 const roomGround=new WeakMap();
 // Blend both materials in world coordinates, with a finer band of loose stone
 // extending under the cliff sprites. Each tile is composited only on a cache miss.
 function trailSurface(c,field,x,y,width,height){
  const coat=document.createElement('canvas');coat.width=c.canvas.width;coat.height=c.canvas.height;
  const g=coat.getContext('2d'),matrix=c.getTransform();
  for(const material of ['gravel','face']){
   g.resetTransform();g.clearRect(0,0,coat.width,coat.height);g.setTransform(matrix);
   g.fillStyle=texture(g,material==='gravel'?'ground':'trail',material==='gravel'?17:22);
   g.fillRect(x,y,width,height);
   g.fillStyle=material==='gravel'?'#96795659':'#866b5040';g.fillRect(x,y,width,height);
   g.globalCompositeOperation='destination-in';
   g.drawImage(field[material],0,0);g.globalCompositeOperation='source-over';
   c.save();c.resetTransform();c.globalAlpha=material==='gravel'?.89:.82;c.drawImage(coat,0,0);c.restore();
  }
  // Fixed world-space spacing prevents pebbles popping at the tile seam.
  for(let j=Math.floor((y-1)/2);j<=(y+height+1)/2;j++)for(let i=Math.floor((x-1)/2);i<=(x+width+1)/2;i++){
   let h=Math.imul(i,374761393)+Math.imul(j,668265263);h=Math.imul(h^(h>>>13),1274126177)>>>0;
   const px=i*2+(h&255)/128,py=j*2+((h>>>8)&255)/128;
   if(px<0||py<0||px>=field.width||py>=field.height)continue;
   const v=field.values[Math.floor(py)*field.width+Math.floor(px)];
   if(v<12||v>207||((h>>>16)&3)!==0)continue;
   const r=.14+((h>>>20)&15)*.034;
   c.fillStyle='#392e2778';c.beginPath();c.ellipse(px+.13,py+.16,r,r*.57,.2,0,TAU);c.fill();
   c.fillStyle=(h&1)?'#a7977bba':'#807968be';c.beginPath();c.ellipse(px,py,r,r*.55,.2,0,TAU);c.fill();
  }
 }
 // Distance to the combined lake and river silhouette. A continuous material band
 // runs across trail endings and around the spring without changing navigation.
 function buildBank(){
  const w=bankMask.width,h=bankMask.height,source=bankMask.getContext('2d').getImageData(0,0,w,h).data;
  const distance=new Float32Array(w*h),diagonal=Math.SQRT2;
  for(let i=0;i<distance.length;i++)distance[i]=source[i*4+3]>=128?0:40;
  for(let y=1;y<h;y++)for(let x=1;x<w-1;x++){
   const i=y*w+x;distance[i]=Math.min(distance[i],distance[i-1]+1,distance[i-w]+1,distance[i-w-1]+diagonal,distance[i-w+1]+diagonal);
  }
  for(let y=h-2;y>=0;y--)for(let x=w-2;x>0;x--){
   const i=y*w+x;distance[i]=Math.min(distance[i],distance[i+1]+1,distance[i+w]+1,distance[i+w+1]+diagonal,distance[i+w-1]+diagonal);
  }
  const mask=document.createElement('canvas');mask.width=w;mask.height=h;
  const c=mask.getContext('2d'),color=c.createImageData(w,h);
  for(let i=0;i<distance.length;i++){
   const dist=distance[i];if(dist>=35)continue;
   const x=i%w,y=Math.floor(i/w),spring=Math.abs(x-well.x)<50&&Math.abs(y-well.y)<42;
   const angle=spring?Math.atan2((y-well.y)/10,(x-well.x)/17):0;
   const approach=spring&&angle>=springFront.start&&angle<=springFront.end;
   const extent=spring?(approach?11:5):24+4*Math.sin(x*.073+y*.092)+3*Math.cos(y*.12-x*.046);
   const fade=Math.max(0,Math.min(1,(extent-dist)/(spring?3:8)));
   color.data[i*4+3]=Math.round(255*fade*fade*(3-2*fade));
  }
  c.putImageData(color,0,0);return {mask,distance};
 }
 const bank=buildBank();
 function bankSurface(c,x,y,w,h){
  const overlay=document.createElement('canvas');overlay.width=c.canvas.width;overlay.height=c.canvas.height;
  const g=overlay.getContext('2d');g.setTransform(c.getTransform());
  g.fillStyle=texture(g,'sand',28);g.fillRect(x,y,w,h);
  for(let j=Math.max(0,Math.floor(y/2)-1);j<(y+h)/2+1;j++)for(let k=Math.max(0,Math.floor(x/2)-1);k<(x+w)/2+1;k++){
   let hash=Math.imul(k,73856093)^Math.imul(j,19349663);hash=Math.imul(hash^(hash>>>16),1274126177)>>>0;
   const px=k*2+(hash&255)/128,py=j*2+((hash>>>8)&255)/128;
   if(px>=mapWidth||py>=mapHeight)continue;
   const dist=bank.distance[Math.floor(py)*mapWidth+Math.floor(px)];
   if(dist<.5||dist>34)continue;
   const patch=Math.sin(k*.20+j*.13)+Math.cos(k*.117-j*.17);
   if((hash>>>17&7)>(patch>.4?4:1))continue;
   const size=.45+((hash>>>25)&15)*.10*(patch>.4?1.5:.7);
   const rock=art['bank'+(1+(hash>>>21&3))];
   g.drawImage(rock,px-size*.5,py-size*.5,size,size*.67);
  }
  g.globalCompositeOperation='destination-in';g.drawImage(bank.mask,0,0);
  c.save();c.resetTransform();c.drawImage(overlay,0,0);c.restore();
 }
 function groundTile(col,row){
  const id=col+','+row;if(tiles.has(id)){const tile=tiles.get(id);tiles.delete(id);tiles.set(id,tile);return tile}
  const tile=document.createElement('canvas'),n=tileSize*tileResolution;
  tile.width=tile.height=n+2;const c=tile.getContext('2d'),x=col*tileSize,y=row*tileSize;
  c.setTransform(tileResolution,0,0,tileResolution,1-x*tileResolution,1-y*tileResolution);
  c.fillStyle=texture(c,'ground',69);c.fillRect(x-1,y-1,tileSize+2,tileSize+2);
  c.fillStyle='rgba(23,34,32,.32)';c.fillRect(x-1,y-1,tileSize+2,tileSize+2);
  trailSurface(c,trailFloor,x-1,y-1,tileSize+2,tileSize+2);
  if((x+tileSize>430&&x<1570&&y+tileSize>112)||(Math.abs(x+tileSize/2-well.x)<tileSize/2+48&&Math.abs(y+tileSize/2-well.y)<tileSize/2+45))bankSurface(c,x-1,y-1,tileSize+2,tileSize+2);
  if(x<540&&x+tileSize>90&&y<775&&y+tileSize>388)c.drawImage(art.rail,90,388,450,387);
  tiles.set(id,tile);if(tiles.size>22)tiles.delete(tiles.keys().next().value);return tile;
 }
 function visible(x,y,w,h,v){return x+w/2>=v.x&&x-w/2<=v.x+v.w&&y>=v.y&&y-h<=v.y+v.h}
 function visibleJungleProp(p,v){
  if(!p.tilt)return visible(p.x,p.y,p.w,p.h,v);
  const radius=Math.hypot(p.w/2,p.h);
  return visible(p.x,p.y+radius,radius*2,radius*2,v);
 }
 function drawProp(c,p,time,front=false){
  const im=art[p.key],h=p.h||p.w*im.height/im.width;
  c.save();c.translate(p.x,p.y);if(p.flip)c.scale(-1,1);
  if(['cliff','boulder','camp','bossGate','oreCyan','oreGold','orePurple','stalagmites','timber','cart','rockTorch'].includes(p.key)){
   const shadow=c.createRadialGradient(0,0,.05,0,0,1);shadow.addColorStop(0,'#17120ca6');shadow.addColorStop(1,'#17120c00');
   c.save();c.translate((p.flip?-1:1)*p.w*.14,-h*.045);c.scale(p.w*.57,Math.min(p.w*.22,h*.24));c.fillStyle=shadow;c.fillRect(-1,-1,2,2);c.restore();
  }
  if(p.tilt)c.rotate(p.tilt);
  const waterfall=p.key==='fall'||p.key==='cascade';
  if(waterfall){
   c.drawImage(art[p.key+(front?'Front':'Back')],-p.w/2,-h,p.w,h);
  }else if(p.key==='campfire'){
   c.drawImage(im,-p.w/2,-h,p.w,h);
   const atlas=art.campfireFlames,sw=atlas.width/4,sh=atlas.height/4;
   const {frame,strength,sway}=fireMotion(time,p.lights[0].firePhase);
   c.save();c.globalCompositeOperation='screen';
   const halo=p.w*(.62+.15*strength);
   c.globalAlpha=.25+.39*strength;
   c.drawImage(glow,p.w*.025*sway-halo/2,-h*.43-halo*.32,halo,halo*.64);
   for(let i=0;i<5;i++){
    const age=(time*(.63+i*.029)+i*.387+p.x*.013)%1;
    const x=p.w*((i-2)*.041+age*.03*Math.sin(time*2+i)),y=-h*(.47+age*.79);
    c.globalAlpha=.85*Math.sin(Math.PI*age);c.fillStyle=i%2?'#ffaf4c':'#ffdb8b';
    c.beginPath();c.ellipse(x,y,.12,.23,-.18,0,TAU);c.fill();
   }
   c.restore();
   // Render the flame last within the prop. Its root stays anchored to the coals.
   const flameH=h*(.58+.09*strength);
   c.save();c.translate(0,-h*.42);c.transform(1,0,-.035*sway,1,0,0);
   c.drawImage(atlas,frame%4*sw,Math.floor(frame/4)*sh,sw,sh,-p.w*.17,-flameH,p.w*.34,flameH);
   c.restore();
  }else{
   c.drawImage(im,-p.w/2,-h,p.w,h);lampFlames(c,p,h,time);
  }
  if(waterfall&&front){
   if(p.key==='fall')LiquidEffects.waterfall(c,0,0,h,time);
   else for(const [cx,start] of [[-.20,.69],[.055,.58]]){
    c.save();c.beginPath();c.moveTo(cx*p.w,-start*h);
    c.bezierCurveTo((cx+.11)*p.w,-start*h,(cx+.06)*p.w,-h*.27,(cx+.04)*p.w,-h*.09);
    c.lineTo((cx-.09)*p.w,-h*.09);c.quadraticCurveTo((cx-.03)*p.w,-h*.39,cx*p.w,-start*h);
    c.clip();const flow=texture(c,'water',9);
    flow.setTransform(new DOMMatrix().translate(0,time*13).scale(.020,.074));
    c.globalCompositeOperation='screen';c.globalAlpha=.33;c.fillStyle=flow;c.fillRect(-p.w/2,-h,p.w,h);c.restore();
    for(let i=0;i<18;i++){const a=(time*.77+i*.193)%1,xx=(cx+Math.sin(i*2.71)*.055)*p.w,yy=(-start+a*(start-.1))*h;
     c.strokeStyle='rgba(221,251,255,'+(.13+.22*Math.sin(a*Math.PI))+')';c.lineWidth=.23+i%3*.12;
     c.beginPath();c.moveTo(xx,yy);c.quadraticCurveTo(xx-.4,yy+1,xx-.55,yy+2.4);c.stroke()}
   }
   c.lineWidth=.35;
   for(let i=0;i<12;i++){const a=((time*.75+i*.173)%1);c.strokeStyle='rgba(222,251,250,'+(.62*(1-a))+')';c.beginPath();c.ellipse(Math.sin(i*6.77)*p.w*.16,-h*.13-a*1.4,1+a*3,.45+a,0,0,TAU);c.stroke()}
  }
  c.restore();
 }
 function queueProp(layers,c,p,time,viewer=hero){
  layers.push({y:doorDrawDepth(p,viewer)??propDepth(p,viewer),paint:()=>drawProp(c,p,time)});
  if(p.key==='fall'||p.key==='cascade'){
   layers.push({y:p.y+.02,paint:()=>drawProp(c,p,time,true)});
  }
 }
 function doorDrawDepth(p,viewer){
  if(!p.doorway||(p.level||'road')!==(viewer.atlasLevel||'road'))return null;
  const h=p.h||p.w*art[p.key].height/art[p.key].width;
  const opening=mineDoorOpening(p,h);
  return mineInDoorOpening(opening,viewer.x,viewer.y)?opening.top-.01:null;
 }
 function questSign(c,x,y,time,done){
  c.save();c.translate(x,y+(done?0:Math.sin(time*4)*.6));
  c.beginPath();c.moveTo(0,-1.5);c.lineTo(1.25,0);c.lineTo(0,1.5);c.lineTo(-1.25,0);c.closePath();
  c.fillStyle=done?'#ffd579':'#b5fb77';c.strokeStyle='#233622';c.lineWidth=.24;c.fill();c.stroke();c.restore();
 }
 function queueRegionalQuest(layers,c,v,room,time){
  for(const {point:p,done} of regionalQuestProps(room,regionalQuestRun)){
   const h=p.h||p.w*art[p.key].height/art[p.key].width;
   if(!visible(p.x,p.y,p.w,h+4,v))continue;
   queueProp(layers,c,p,time);
   layers.push({y:p.y+.01,paint:()=>questSign(c,p.x,p.y-h-2.5,time,done)});
  }
 }
 function water(c,v,time){
  if(visible(well.x,well.y+20,50,44,v)){
   c.save();c.translate(well.x,well.y);
   c.drawImage(art.springBack,-24.6,-25.8,49.2,48);
   c.beginPath();c.ellipse(0,0,16.2,8.1,0,0,TAU);c.clip();
   const shimmer=LiquidEffects.pattern(c,art.water);
   shimmer.setTransform(new DOMMatrix().translate(time*.65,time*.38).scale(.073));
   c.globalAlpha=.16;c.fillStyle=shimmer;c.fillRect(-17,-9,34,18);c.restore();
  }
  if(v.x+v.w<435||v.x>1550)return;
  const p=LiquidEffects.pattern(c,art.water),scale=38/Math.min(256,art.water.width);
  p.setTransform(new DOMMatrix().translate(time*1.4,time*.8).scale(scale));
  c.save();c.lineJoin=c.lineCap='round';
  // Graduated shore extends across the gravel and fades into the shallows.
  for(const [border,ink,alpha] of [[6,'#998b68',.13],[4,'#93876b',.21],[2,'#7d9486',.27]]){
   c.globalAlpha=alpha;c.strokeStyle=ink;c.lineWidth=44+border;c.stroke(channel);c.lineWidth=border;c.stroke(pools)}
  c.globalAlpha=1;c.lineWidth=44;c.strokeStyle=p;c.stroke(channel);c.fillStyle=p;c.fill(pools);
  c.globalAlpha=.34;c.fillStyle='#2a877b';c.fill(pools);
  c.globalAlpha=1;c.drawImage(depthTint,0,0,depthTint.width*3,depthTint.height*3);
  c.clip(pools);for(const [width,alpha] of [[12,.07],[8,.1],[5,.14],[2,.19]]){
   c.strokeStyle='#b2cfbb';c.lineWidth=width;c.globalAlpha=alpha;c.stroke(pools)}
  c.restore();
 }
 function drawBeast(c,fish,p,t){
  const m=window.mineBeasts[fish.key],im=art[fish.key],cell=im.width/m.columns;
  const row=(Math.round(-Math.atan2(-fish.rx*Math.sin(t.angle),fish.ry*Math.cos(t.angle))/(Math.PI/4))+8)%8;
  const frame=Math.floor((t.time/m.cycle+fish.phase)*m.frames)%m.frames;
  const w=fish.key==='abyss_turtle'?26:22;
  c.save();c.translate(p.x,p.y);
  c.fillStyle='#154b5070';c.beginPath();c.ellipse(0,1,w*.37,w*.12,0,0,TAU);c.fill();
  const [ax,ay]=m.anchors[row],top=-w*ay/m.cell+w*.09+.35*Math.sin(t.angle*4);
  c.beginPath();c.rect(-w,-w*2,2*w,w*2+.7);c.clip();
  c.drawImage(im,frame*cell,row*cell,cell,cell,-w*ax/m.cell,top,w,w);c.restore();
  c.strokeStyle='rgba(167,238,230,.58)';c.lineWidth=.34;c.beginPath();c.ellipse(p.x,p.y+.5,w*.29,w*.08,0,.1,Math.PI*.94);c.stroke();
 }
 function drawRegionalBody(c,owner,x,y,size,heading,moving,water=false){
  c.save();
  if(water){c.beginPath();c.rect(x-size,y-size,size*2,size+.6);c.clip();}
  const drawn=regionalActors.draw({drawImage(...args){
   c.fillStyle=water?'#154b504d':'#191c2663';c.beginPath();c.ellipse(x,y,size*.21,size*.052,0,0,TAU);c.fill();
   c.drawImage(...args);
  }},owner,x,y+(water?size*.09:0),size,heading,moving);
  c.restore();
  if(water&&drawn){c.strokeStyle='rgba(167,238,230,.52)';c.lineWidth=.34;
   c.beginPath();c.ellipse(x,y+.6,size*.24,size*.07,0,.12,Math.PI*.94);c.stroke();}
 }
 function queueRegionalPatrols(layers,c,v,map,time){
  for(const p of map?.patrols||[]){
   const {x,y,heading,moving}=p;
   if(!visible(x,y,p.size,p.size,v))continue;
   layers.push({y,paint:()=>drawRegionalBody(c,p,x,y,p.size,heading,moving,p.water)});
  }
 }
 function bridge(c,b,front){
  const left=b.x-b.w/2;
  c.save();if(riverbed(hero.x,hero.y)&&(hero.under||!deckAt(hero.x,hero.y))&&Math.abs(hero.x-b.x)<b.w*.48&&Math.abs(hero.y-b.y)<23)c.globalAlpha=.34;
  if(b.wood){c.drawImage(front?art.woodRail:art.woodDeck,left,b.y-21,b.w,38)}
  else{
   const im=front?art.stoneBridgeFront:art.stoneBridgeBack,split=Math.round(im.height*.36);
   // Both registered masks use the same perspective projection. The foreground
   // includes the curved near edge and post caps above the straight deck seam.
   c.drawImage(im,0,0,im.width,split,left,b.y-18,b.w,31);
   c.drawImage(im,0,split,im.width,im.height-split,left,b.y+13,b.w,14);
  }
  c.restore();
 }
 function draw(c,v,ms,drawHero,regionalMap){
  const time=ms/1000;c.save();c.translate(v.offsetX-v.x*zoom,v.offsetY-v.y*zoom);c.scale(zoom,zoom);
  for(let row=Math.floor(v.y/tileSize);row<=Math.floor((v.y+v.h)/tileSize);row++){
   for(let col=Math.floor(v.x/tileSize);col<=Math.floor((v.x+v.w)/tileSize);col++){
    const tile=groundTile(col,row);c.drawImage(tile,1,1,tile.width-2,tile.height-2,col*tileSize,row*tileSize,tileSize+.03,tileSize+.03);
   }
  }
  water(c,v,time);
  if(regionalMap){
   globalThis.RegionalWater?.draw(c,v,regionalMap,time,hero);
   globalThis.RegionalAtmosphere?.approach(c,v,regionalMap,time,hero,art);
  }
  regionalMap?.travel.drawPads(c,v,(x,y)=>!deckAt(x,y));
  lightFloor(c,mainLights,v,time);
  c.drawImage(groundShadow,0,0,mapWidth,mapHeight);
  const deck=deckAt(hero.x,hero.y),onDeck=deck&&!hero.under;
  if(!onDeck)drawHero(true);
  const list=[];
  queueRegionalQuest(list,c,v,regionalMap,time);
  if(visible(well.x,well.y+23,50,49,v)){
   const u=Math.min(1,Math.abs(hero.x-well.x)/17);
   const rimY=well.y+10*Math.sqrt(1-u*u);
   list.push({y:rimY,paint:()=>c.drawImage(art.springFront,well.x-24.6,well.y-25.8,49.2,48)});
  }
  for(const p of props){const im=art[p.key],h=p.h||p.w*im.height/im.width;
   if(visible(p.x,p.y,p.w,h,v))queueProp(list,c,p,time);
  }
  queueRegionalPatrols(list,c,v,regionalMap,time);
  for(const f of regionalMap?[]:shoals){
   const angle=f.phase+f.rate*time,p=at(f,angle);
   if(visible(p.x,p.y+3,28,28,v))list.push({y:p.y,paint:()=>drawBeast(c,f,p,{time,angle})});
  }
  for(const b of bridges){if(!visible(b.x,b.y+30,b.w+4,62,v))continue;
   list.push({y:b.y-18,paint:()=>bridge(c,b,false)},{y:b.y+16,paint:()=>bridge(c,b,true)});
   if(regionalMap)list.push({y:b.y-17.99,paint:()=>regionalMap.travel.drawPads(c,v,(x,y)=>deckAt(x,y)===b)});
  }
  if(onDeck)list.push({y:hero.y-.001,paint:()=>drawHero(true)});
  list.push({y:hero.under&&deck?deck.y-19:hero.y,paint:drawHero});
  list.sort((a,b)=>a.y-b.y);for(const s of list)s.paint();c.restore();
 }
 // Static ground is tiled at walking resolution. Props and their shadows
 // stay independent so an actor can pass behind an outcrop or in front of it.
 function desertTile(room,col,row){
  const side=128,resolution=5,key=row*8+col;
  if(!room.groundTiles)room.groundTiles=new Map();
  if(room.groundTiles.has(key))return room.groundTiles.get(key);
  const tile=document.createElement('canvas');tile.width=tile.height=side*resolution+2;
  const c=tile.getContext('2d'),x=col*side,y=row*side;
  c.translate(1,1);c.scale(resolution,resolution);c.translate(-x,-y);
  const v={x:x-1,y:y-1,w:side+2,h:side+2};
  c.fillStyle=texture(c,'dune',54);c.fillRect(x-1,y-1,side+2,side+2);
  c.globalAlpha=.13;c.fillStyle=texture(c,'sand',18);c.fillRect(x-1,y-1,side+2,side+2);c.globalAlpha=1;
  if(!room.roadSurface){
   room.roadSurface=new Path2D();
   for(const [i,path] of room.trails.entries())if(![11,18,19].includes(i))room.roadSurface.addPath(path);
   const near=[[174,467],[218,445],[270,412],[324,384],[360,357],[387,333],[432,312],[474,301],[524,280],[578,259],[605,241],[568,204],[559,179],[589,151],[624,138]];
   const far=[[635,147],[599,158],[577,181],[586,204],[623,239],[612,260],[581,273],[534,292],[485,316],[441,327],[401,346],[369,370],[334,396],[277,424],[225,457],[205,471]];
   room.wash=mineShoreline(near.concat(far));
  }
  c.lineJoin=c.lineCap='round';
  c.save();c.clip(room.wash);c.fillStyle=texture(c,'sand',21);c.fill(room.wash);
  c.fillStyle='#c49a664f';c.fill(room.wash);
  for(let py=Math.floor(y/2)*2-2;py<y+side+2;py+=2)for(let px=Math.floor(x/3)*3-3;px<x+side+3;px+=3){
   const n=(Math.imul(px,68783)^Math.imul(py,13441))>>>0;if((n%6)>2)continue;
   const r=.24+(n%13)*.066,ox=px+(n%7)/4,oy=py+(n%11)/7;
   c.fillStyle=n%2?'#826449ab':'#e1c296c4';c.beginPath();c.ellipse(ox,oy,r,r*.54,-.3,0,TAU);c.fill();
  }
  for(const [w,ink] of [[6,texture(c,'escarpment',22)],[1.5,'#875331a6']]){
   c.strokeStyle=ink;c.lineWidth=w;c.stroke(room.wash);
  }
  c.restore();
  // Low embankments cast a warm shadow below the visible paving stones.
  c.save();const b=room.bridge;
  if(visible(b.x,b.y+22,b.w+22,46,v)){
   const banks=new Path2D();banks.rect(-1,-1,room.width+2,room.height+2);
   banks.moveTo(358,357);banks.lineTo(378,337);banks.lineTo(407,315);banks.lineTo(423,315);
   banks.lineTo(399,338);banks.lineTo(373,357);banks.closePath();c.clip(banks,'evenodd');
  }
  c.save();c.translate(.8,1.35);c.lineWidth=15.4;c.strokeStyle='#7653346b';c.stroke(room.roadSurface);c.restore();
  for(const [width,ink] of [[15.1,'#997449'],[14.5,'#d9b278'],[12.8,'#b08759'],[12.1,texture(c,'roadPaving',28)]]){
   c.lineWidth=width;c.strokeStyle=ink;c.stroke(room.roadSurface);
  }
  c.restore();
  for(const s of room.shelves){
   if(!visible(s.cx,s.cy+s.ry*1.18+s.rise+8,s.rx*2+10,s.ry*2.36+s.rise+18,v))continue;
   c.save();c.translate(1.4,s.rise+1.7);c.fillStyle='#70452261';c.fill(s.top);c.restore();
   c.fillStyle=texture(c,'dune',34);c.fill(s.top);
   c.save();c.clip(s.top);
   c.globalAlpha=.18;c.fillStyle=texture(c,'sand',15);c.fill(s.top);c.globalAlpha=1;
   // The inner courts have a worn masonry landing at the top of each flight.
   if(!s.ramp){
    const apron=mineTrailCurve([[s.stairX,s.lip+2],[s.stairX-s.run*.18,s.lip-3],[s.stairX-s.run*.32,s.lip-8]]);
    c.lineWidth=s.stairWidth*.9;c.strokeStyle='#b98b58';c.stroke(apron);
    c.lineWidth=s.stairWidth*.82;c.strokeStyle=texture(c,'roadPaving',20);c.stroke(apron);
   }
   c.restore();
   const sun=c.createLinearGradient(s.cx-s.rx,s.cy-s.ry,s.cx+s.rx,s.cy+s.ry);
   sun.addColorStop(0,'#ffe4ae63');sun.addColorStop(1,'#aa6c3620');c.fillStyle=sun;c.fill(s.top);
   // Each vertical slice follows the same front lip as the solid cliff.
   const im=art.escarpment,pitch=.4;
   for(let i=0;i<s.rx*2;i+=pitch){
    const sx=s.cx-s.rx+i;if(sx<v.x-1||sx>v.x+v.w+1)continue;
    const py=s.front(sx+pitch*.5),u=(i%29)/29*im.width;
    c.drawImage(im,u,0,Math.min(im.width-u,pitch/29*im.width),im.height,sx,py-.25,pitch+.045,s.rise+.5);
    const normal=Math.atan((s.front(sx+.4)-s.front(sx-.4))/.8);
    c.fillStyle='rgba(71,47,39,'+(.19+.14*Math.sin(normal))+')';c.fillRect(sx,py,pitch+.04,s.rise);
    c.fillStyle='#efc786ab';c.fillRect(sx,py-.3,pitch+.03,.45);
   }
   if(s.ramp){
    const path=new Path2D();path.moveTo(s.rampX(s.lip),s.lip);
    for(let py=s.lip+1;py<s.toe;py++)path.lineTo(s.rampX(py),py);
    path.lineTo(s.rampX(s.toe),s.toe);
    c.lineWidth=s.stairWidth;c.strokeStyle='#bf945d';c.stroke(path);
    c.lineWidth=s.stairWidth-1.6;c.strokeStyle=texture(c,'roadPaving',28);c.stroke(path);
   }
  }
  for(const [x,y] of [[101,226],[176,103],[205,209],[375,103],[657,115],[686,256],[589,365],[494,374],[268,357]]){
   if(visible(x,y+4,16,8,v))c.drawImage(art.roadJunction,x-7.4,y-3.7,14.8,7.4);
  }
  for(const s of room.shelves){
   if(s.ramp||!visible(s.stairX,s.toe,s.stairWidth+2*Math.abs(s.run),s.toe-s.lip+2,v))continue;
   const dy=s.toe-s.lip;
   // Top-left and bottom-left edges of the cut stone follow the two
   // surveyed landings. The vertical axis of the sprite is the climb axis.
   c.save();c.translate(s.stairX,s.lip);c.transform(1,s.cross/s.stairWidth,s.run/dy,1,0,0);
   const steps=art.roadSteps,repeats=dy>32?3:2;
   c.globalAlpha=.94;
   for(let i=0;i<repeats;i++){
    c.drawImage(steps,steps.width*.075,steps.height*.065,steps.width*.85,steps.height*.885,
     -s.stairWidth*.5,i*dy/repeats,s.stairWidth,dy/repeats+.06);
   }
   c.restore();
  }
  room.groundTiles.set(key,tile);
  if(room.groundTiles.size>12)room.groundTiles.delete(room.groundTiles.keys().next().value);
  return tile;
 }
 function drawDesert(c,v,room,ms,drawHero){
  const time=ms/1000,side=128;
  for(let row=Math.max(0,Math.floor(v.y/side));row<Math.ceil((v.y+v.h)/side);row++){
   for(let col=Math.max(0,Math.floor(v.x/side));col<Math.ceil((v.x+v.w)/side);col++){
    const tile=desertTile(room,col,row);
    c.drawImage(tile,1,1,tile.width-2,tile.height-2,col*side,row*side,side+.02,side+.02);
   }
  }
  const w=room.well,o=room.oasis;
  if(!roomShadows.has(room)){
   const lamps=lighting(room.props);roomLights.set(room,lamps);
   roomShadows.set(room,bakeShadows(room.props,room.width,room.height,lamps));
  }
  c.save();c.lineJoin='round';c.lineWidth=3.3;c.strokeStyle='#ac9263';c.stroke(room.shore);
  c.clip(room.shore);c.fillStyle='#267e79';c.fill(room.shore);
  c.lineWidth=3;c.strokeStyle='#79b3a0';c.stroke(room.shore);
  const water=LiquidEffects.pattern(c,art.water);
  water.setTransform(new DOMMatrix().translate(time*.65,time*.35).scale(.05));
  c.fillStyle=water;c.globalAlpha=.42;c.fill(room.shore);c.restore();
  c.drawImage(art.springBack,w.x-w.rx*1.52,w.y-w.ry*2.58,w.rx*3.04,w.ry*4.8);
  lightFloor(c,roomLights.get(room),v,time);
  c.drawImage(roomShadows.get(room),0,0,room.width,room.height);
  const list=[],b=room.bridge;
  queueRegionalQuest(list,c,v,room,time);
  for(const p of room.props){
   const h=p.h||p.w*art[p.key].height/art[p.key].width;
   if(visible(p.x,p.y,p.w,h,v))queueProp(list,c,p,time);
  }
  if(visible(b.x,b.top+b.h,b.w,b.h,v)){
   list.push({y:b.y-6,paint:()=>c.drawImage(art.causewayBack,b.x-b.w/2,b.top,b.w,b.h)},
    {y:b.y+6,paint:()=>c.drawImage(art.causewayFront,b.x-b.w/2,b.top,b.w,b.h)});
  }
  const edge=Math.sqrt(Math.max(0,1-((hero.x-w.x)/w.rx)**2));
  list.push({y:w.y+w.ry*edge,paint:()=>c.drawImage(art.springFront,w.x-w.rx*1.52,w.y-w.ry*2.58,w.rx*3.04,w.ry*4.8)});
  for(const r of room.rails){
   if(!visible((r.x+r.ex)/2,Math.max(r.y,r.ey)+1,Math.abs(r.ex-r.x)+2,Math.abs(r.ey-r.y)+5,v))continue;
   const t=Math.max(0,Math.min(1,(hero.x-r.x)/(r.ex-r.x||1)));
   list.push({y:r.y+(r.ey-r.y)*t,paint:()=>{
    c.save();c.translate(r.x,r.y);
    c.transform(r.ex-r.x,r.ey-r.y,0,1,0,0);
    const im=art.roadRail;
    c.drawImage(im,0,im.height*.14,im.width,im.height*.68,-.04,-4.2,1.08,4.2);c.restore();
   }});
  }
  if(room.regional)queueRegionalPatrols(list,c,v,room,time);
  else{
   const fish={key:'moon_tortoise',rx:7,ry:3,phase:.3},angle=time*.3;
   const pos={x:o.x+fish.rx*Math.cos(angle),y:o.y+fish.ry*Math.sin(angle)};
   list.push({y:pos.y,paint:()=>drawBeast(c,fish,pos,{time,angle})});
   for(const s of room.sentries)if(s.hp>0)queueProp(list,c,{...s,w:21},time);
  }
  function paintHero(shadow){
   c.save();
   for(const s of room.shelves){
    if(Math.abs(hero.x-s.cx)>s.rx)continue;
    const back=s.back(hero.x);if(hero.y>=back||hero.y<back-s.lift)continue;
    if(!s.actorMask){
     s.actorMask=new Path2D();s.actorMask.rect(-100,-100,room.width+200,room.height+200);s.actorMask.addPath(s.top);
    }
    c.clip(s.actorMask,'evenodd');
   }
   if(room.onBridge(hero.x,hero.y))c.translate(0,-room.bridgeLift(hero.x));
   drawHero(shadow);c.restore();
  }
  list.push({y:hero.y-.001,paint:()=>paintHero(true)},{y:hero.y,paint:()=>paintHero(false)});
  list.sort((a,b)=>a.y-b.y);for(const entry of list)entry.paint();
 }
 function drawTerrainRockForeground(c,room,afterGround){
  for(const rock of room.relief?.pieces||[]){
   const [x,y,w,h]=rock.box;
   if(hero.x+20<x||hero.x-20>x+w||hero.y+2<y||hero.y-27>y+h||!room.relief.hides(rock,hero.x,hero.y))continue;
   c.save();c.clip(rock.path);
   const rockView={x,y,w,h};
   room.drawGround(c,rockView);afterGround?.(rockView);
   c.restore();
  }
 }
 function drawAtlasSpring(c,w,v,time){
  if(!w)return null;
  const width=w.rx*3.04,height=w.ry*4.8,reach=Math.hypot(width/2,w.ry*2.58);
  if(!visible(w.x,w.y+reach,reach*2,reach*2,v))return null;
  const paint=layer=>{
   c.save();c.translate(w.x,w.y);c.rotate(w.tilt);
   c.drawImage(art[layer],-width/2,-w.ry*2.58,width,height);c.restore();
  };
  paint('springBack');
  c.save();c.translate(w.x,w.y);c.rotate(w.tilt);
  c.beginPath();c.ellipse(0,0,w.rx*.96,w.ry*.88,0,0,TAU);c.clip();
  c.lineWidth=.28;
  for(let i=0;i<3;i++){
   const age=(time*.37+i/3)%1;
   c.strokeStyle='rgba(204,249,243,'+(.52*Math.sin(age*Math.PI))+')';
   c.beginPath();c.ellipse(-1,0,w.rx*age,w.ry*age*.78,0,0,TAU);c.stroke();
  }
  c.restore();
  return {y:w.y+Math.hypot(w.rx*Math.sin(w.tilt),w.ry*Math.cos(w.tilt)),paint:()=>paint('springFront')};
 }
 function drawRoom(c,v,room,ms,drawHero){
  const roomZoom=zoom*(room.scale||1);
  c.save();c.translate(v.offsetX-v.x*roomZoom,v.offsetY-v.y*roomZoom);c.scale(roomZoom,roomZoom);
  if(room.atlas){
   room.drawGround(c,v);
   if(room.snowSample||room.castleSample||room.deepMineSample||room.volcanoSample){
    const time=ms/1000;
    room.drawWater?.(c,v,time);
    if(room.regional){
     globalThis.RegionalWater?.draw(c,v,room,time,hero);
     globalThis.RegionalAtmosphere?.approach(c,v,room,time,hero,art);
    }
    room.travel?.drawPads(c,v);
    for(const p of room.passages||[]){
     if(Math.hypot(hero.x-p.x,hero.y-p.y)>22)continue;
     c.strokeStyle='rgba(140,234,200,'+(.53+.18*Math.sin(time*3))+')';c.lineWidth=.55;
     c.beginPath();c.ellipse(p.x,p.y,5,2.5,0,0,TAU);c.stroke();
    }
    const springRim=drawAtlasSpring(c,room.well,v,time);
    drawHero(true);
    const layers=[];
    queueRegionalQuest(layers,c,v,room,time);
    for(const p of room.props){
     if(visible(p.x,p.y,p.w,p.w*art[p.key].height/art[p.key].width,v))queueProp(layers,c,p,time);
    }
    queueRegionalPatrols(layers,c,v,room,time);
    if(springRim)layers.push(springRim);
    layers.push({y:hero.y,paint:()=>drawHero(false)});
    layers.sort((a,b)=>a.y-b.y);
    for(const layer of layers)layer.paint();
    drawTerrainRockForeground(c,room);c.restore();return;
   }
   if(room.propLayout&&atlasPropRevisions.get(room)!==room.propLayout.revision){
    roomShadows.delete(room);roomLights.delete(room);
    atlasPropRevisions.set(room,room.propLayout.revision);
   }
   if(room.jungleTerrain){
    const time=ms/1000;
    room.drawWater(c,v,time);
    if(room.regional){
     globalThis.RegionalWater?.draw(c,v,room,time,hero);
     globalThis.RegionalAtmosphere?.approach(c,v,room,time,hero,art);
    }
    room.travel?.drawPads(c,v);
    if(!roomLights.has(room))roomLights.set(room,lighting(room.props));
    const springRim=drawAtlasSpring(c,room.well,v,time);
    lightFloor(c,roomLights.get(room),v,time);
    if(Math.hypot(hero.x-room.secret.x,hero.y-room.secret.y)<31){
     c.save();c.strokeStyle='rgba(209,237,186,'+(.47+.18*Math.sin(time*3))+')';c.lineWidth=.55;
     c.beginPath();c.ellipse(room.secret.x,room.secret.y,5,2,0,0,TAU);c.stroke();c.restore();
    }
    drawHero(true);
    const layers=[],rockTorches=[];
    queueRegionalQuest(layers,c,v,room,time);
    for(const p of room.props){
     if(!visibleJungleProp(p,v))continue;
     queueProp(layers,c,p,time);
     if(p.key==='rockTorch')rockTorches.push(p);
    }
    queueRegionalPatrols(layers,c,v,room,time);
    if(springRim)layers.push(springRim);
    layers.push({y:hero.y,paint:()=>drawHero(false)});
    layers.sort((a,b)=>a.y-b.y);
    for(const layer of layers)layer.paint();
    drawTerrainRockForeground(c,room,rockView=>{
     for(const p of rockTorches)if(visibleJungleProp(p,rockView))drawProp(c,p,time);
    });
    room.drawWaterGuide(c,hero);c.restore();return;
   }
   if(room.regional)globalThis.RegionalAtmosphere?.approach(c,v,room,ms/1000,hero,art);
   room.drawBridge(c,hero);
   if(room.dressed&&!roomLights.has(room))roomLights.set(room,lighting(room.props));
   const lamps=roomLights.get(room);
   if(!roomShadows.has(room)){
    const shadows=bakeShadows(room.props,room.width,room.height,[]);
    const g=shadows.getContext('2d'),s=shadows.width/room.width;
    g.setTransform(s,0,0,s,0,0);g.fillStyle='rgba(32,30,50,.20)';
    for(const {path,base,casts} of room.relief.pieces)if(casts){
     // Same sun vector as WalkGroundShadows.cast on the player and camps.
     g.save();g.translate(0,base);g.transform(1,0,-.56,.52*.70,0,0);g.translate(0,-base);g.fill(path);g.restore();
    }
    g.globalCompositeOperation='destination-out';
    for(const p of room.relief.pieces)if(p.casts)g.fill(p.path);
    roomShadows.set(room,shadows);
   }
   c.drawImage(roomShadows.get(room),0,0,room.width,room.height);
   room.landscape?.drawShadows(c,v);
   room.landscape?.draw(c,v,hero,false);
   const entries=[];
   queueRegionalQuest(entries,c,v,room,ms/1000);
   queueRegionalPatrols(entries,c,v,room,ms/1000);
   if(room.jungle&&!room.regional)for(const fish of room.fish){
    const time=ms/1000,angle=time*.37+fish.phase*TAU;
    const pos={x:fish.x+fish.rx*Math.cos(angle),y:fish.y+fish.ry*Math.sin(angle)};
    if(visible(pos.x,pos.y,35,28,v))entries.push({y:pos.y,paint:()=>drawBeast(c,fish,pos,{time,angle})});
   }
   if(lamps)lightFloor(c,lamps,v,ms/1000,.46);
   for(const p of room.props){
    const h=p.h||p.w*art[p.key].height/art[p.key].width;
    if(!visible(p.x,p.y,p.w,h,v))continue;
    if(p.surface){
     c.drawImage(art[p.key],p.x-p.w/2,p.y-h,p.w,h);
     if(room.regional&&p.key==='dressedOasis')globalThis.RegionalWater?.draw(c,v,room,ms/1000,hero,art.dressedOasis);
     continue;
    }
    if(p.castsShadow!==false){
     c.save();c.translate(p.x,p.y-p.w*.065);c.scale(p.w*.49,p.w*.13);
     const shade=c.createRadialGradient(0,0,0,0,0,1);
     shade.addColorStop(0,'rgba(55,32,25,.40)');shade.addColorStop(.6,'rgba(55,32,25,.24)');shade.addColorStop(1,'rgba(55,32,25,0)');
     c.fillStyle=shade;c.fillRect(-1,-1,2,2);c.restore();
    }
    entries.push({y:doorDrawDepth(p,hero)??(p.baseOutline||p.frontSlope?propDepth(p,hero):p.y),paint:()=>{
     c.save();if(p.opened)c.globalAlpha=.55;
     c.translate(p.x,p.y+(p.key==='camp'?p.w*.09:0));
     if(p.flip)c.scale(-1,1);
     c.drawImage(art[p.key],-p.w/2,-h,p.w,h);
     if(p.key==='dressedLamp')dressedLampFlame(c,0,-h*.77,p.w*.25,h*.247,ms/1000,p.x+p.y);
     if(p.key==='dressedReturnGate'){
      dressedLampFlame(c,p.w*(.303-.5),-h*.302,p.w*.032,h*.068,ms/1000,p.x+p.y);
      dressedLampFlame(c,p.w*(.793-.5),-h*.518,p.w*.031,h*.065,ms/1000,p.x+p.y+17);
     }
     c.restore();
    }});
   }
   room.travel?.drawPads(c,v);
   drawHero(true);entries.push({y:hero.y,paint:()=>drawHero(false)});
   entries.sort((a,b)=>a.y-b.y);for(const entry of entries)entry.paint();
   room.drawBridge(c,hero,true);
   room.drawForeground?.(c,hero);
   room.landscape?.draw(c,v,hero,true);
   for(const p of room.relief.pieces){
    const [x,y,w,h]=p.box;
    // Only the part intersecting the actor or their projected shadow needs a
    // second pass. Both passes sample the same tiles at the same pixel edges.
    if(hero.x+17<x||hero.x-17>x+w||hero.y+2<y||hero.y-22>y+h)continue;
    const low=hero.atlasLevel==='lower';
    const side=p.plane;
    if(side==='terrainRock'){
     if(!room.relief.hides(p,hero.x,hero.y))continue;
    }else if(side==='overpass'||side==='lowerWall'){
     if(!low||hero.y>p.base)continue;
    }else if(side==='frontRail'){
     if(low||hero.y>512)continue;
    }else if(side==='rearRail'){
     const backY=p.base+1-4*(1-Math.min(1,((hero.x-586)/34)**2));
     if(low||hero.y>=backY)continue;
    }else if(hero.y>p.base)continue;
    c.save();c.clip(p.path);room.drawGround(c,{x,y,w,h});c.restore();
   }
   c.restore();return;
  }
  if(room.desertMap){drawDesert(c,v,room,ms,drawHero);c.restore();return}
  const atmosphere=room.regionalInterior&&globalThis.RegionalAtmosphere;
  const pad=atmosphere?46:0;
  if(!roomGround.has(room)){
   const density=atmosphere?5:3,image=document.createElement('canvas');
   image.width=(room.width+pad*2)*density;image.height=(room.height+pad*2)*density;
   const g=image.getContext('2d');g.scale(density,density);
   if(atmosphere){
    g.translate(pad,pad);
    atmosphere.floor(g,room,art,texture,pad);
   }else{
    g.fillStyle=texture(g,'ground',55);g.fillRect(0,0,room.width,room.height);
    g.fillStyle='#121610b0';g.fillRect(0,0,room.width,room.height);
    if(room.secretTemple){g.fillStyle=texture(g,'roadPaving',52);g.fill(room.floor)}
    else if(room.jungle){
     g.fillStyle=texture(g,'trail',46);g.fill(room.floor);
     if(room.secretGrove){g.fillStyle='#2b3b2552';g.fill(room.floor)}
    }
    else if(room.desert&&room.boss){g.fillStyle=texture(g,'dune',48);g.fill(room.floor)}
    else trailSurface(g,room.field,0,0,room.width,room.height);
    const light=g.createRadialGradient(room.width*.43,room.height*.57,4,room.width*.48,room.height*.5,room.width*.6);
    light.addColorStop(0,room.secretGrove?'#85d5ac35':'#dfbc7321');
    light.addColorStop(.6,'#332f3510');light.addColorStop(1,room.secretGrove?'#091d1dbb':'#191926aa');
    g.fillStyle=light;g.fillRect(0,0,room.width,room.height);
    if(room.secretGrove)g.drawImage(art.groveRoots,0,0,room.width,81);
   }
   roomGround.set(room,image);
  }
  if(atmosphere){
   c.fillStyle='#050e15';
   c.fillRect(-v.offsetX/roomZoom,-v.offsetY/roomZoom,room.width+2*v.offsetX/roomZoom,room.height+2*v.offsetY/roomZoom);
  }
  c.drawImage(roomGround.get(room),-pad,-pad,room.width+2*pad,room.height+2*pad);
  if(room.regionalInterior)globalThis.RegionalAtmosphere?.light(c,room,ms/1000,art);
  const e=room.exit;c.strokeStyle='#eac889';c.lineWidth=.55;c.beginPath();c.ellipse(e.x,e.y,5,2.1,0,0,TAU);c.stroke();
  if(!roomShadows.has(room)){
   const lamps=lighting(room.props);roomLights.set(room,lamps);
   const props=atmosphere?room.props.filter(p=>!atmosphere.rim(p)):room.props;
   roomShadows.set(room,bakeShadows(props,room.width,room.height,lamps));
  }
  lightFloor(c,roomLights.get(room),v,ms/1000);c.drawImage(roomShadows.get(room),0,0,room.width,room.height);
  if(room.trap&&room.trap.remaining!==null&&!room.progress.trapSpent){
   const {x,y,radius}=room.trap;
   c.fillStyle='rgba(235,62,43,.23)';c.strokeStyle='#ff9d6f';c.lineWidth=.7;
   c.beginPath();c.ellipse(x,y,radius,radius,0,0,TAU);c.fill();c.stroke();
  }
  drawHero(true);
  const entries=[];for(const p of room.props){
   if(atmosphere&&atmosphere.rim(p))continue;
   if(!visible(p.x,p.y,p.w,p.h||p.w*art[p.key].height/art[p.key].width,v))continue;
   if(p.modelId){
     const heading=p.heading??-Math.atan2(hero.x-p.x,hero.y-p.y)/(Math.PI/4);
    entries.push({y:p.y,paint:()=>drawRegionalBody(c,p,p.x,p.y,p.w,heading,!!p.moving)});
   }else{
    queueProp(entries,c,p,ms/1000);
    if(p.kind==='regionalQuest'){
     const done=regionalQuestRun.step(p.source)===regionalQuests[p.source].steps.length+2;
     const h=p.w*art[p.key].height/art[p.key].width;
     entries.push({y:p.y+.01,paint:()=>questSign(c,p.x,p.y-h-2.5,ms/1000,done)});
    }
   }
  }
  entries.push({y:hero.y,paint:()=>drawHero(false)});entries.sort((a,b)=>a.y-b.y);for(const e of entries)e.paint();
  if(room.regionalInterior)globalThis.RegionalAtmosphere?.air(c,room,ms/1000,art);
  c.restore();
 }
 return {lampAt:(room,x,y)=>nearestLamp(room?(roomLights.get(room)||[]):mainLights,x,y),prepare,draw,drawRoom,move,stepLayer,shoals,props,bridges,at};
}
