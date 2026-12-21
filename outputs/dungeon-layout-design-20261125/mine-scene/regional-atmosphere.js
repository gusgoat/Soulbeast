'use strict';
// Decorative layers only. The original region, object footprints and encounter state
// stay authoritative. The expensive relief is painted once into the scene's WeakMap.
globalThis.RegionalAtmosphere=(()=>{
 const tau=2*Math.PI, reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
 const palettes={
  1:['#294b41','#73f9bb','#e9bc6e','#031615'],
  2:['#986944','#77fff0','#ffce76','#27132b'],
  3:['#325940','#95ffcf','#f6ce76','#041e1d'],
  4:['#537eab','#73eaff','#cfebff','#031326'],
  5:['#4d6685','#a2e5ff','#ffe4aa','#0b172c'],
  6:['#514459','#b6a0ff','#ffc975','#100f23'],
  7:['#663a3d','#ffb15a','#ffe099','#1c0c1b']
 };
 const rim=p=>p.key==='cliff'||p.key==='bank1'||p.key==='sandstone1';
 function noise(seed){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 }
 function pool(c,x,y,w,h,color){
  c.save();c.translate(x,y);c.scale(w,h);
  const g=c.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
  c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
 }
 function stamp(c,art,k,x,y,w,h,flip=false){
  const im=art[k];if(!im?.width)return;
  c.save();c.translate(x,y);if(flip)c.scale(-1,1);
  h=h||w*im.height/im.width;c.drawImage(im,-w*.5,-h,w,h);c.restore();
 }
 function ellipse(c,x,y,w,h,fill){
  c.fillStyle=fill;c.beginPath();c.ellipse(x,y,w,h,0,0,tau);c.fill();
 }
 function edge(c,path,color,width){
  c.lineWidth=width;c.strokeStyle=color;c.stroke(path);
 }
 function inlay(c,path,metal,width){
  c.save();c.translate(0,.35);edge(c,path,'#ffe3a238',width+.55);
  c.translate(0,-.35);edge(c,path,'#060f14bb',width+.48);edge(c,path,metal,width);c.restore();
 }
 function circle(r){
  const path=new Path2D();path.arc(0,0,r,0,tau);return path;
 }
 // A shallow, bevelled stone dais. All steps and grout are projected onto the
 // walkable plane so they never imply an impassable obstacle in the encounter.
 function sanctuary(c,room,texture,rand,colors){
  const boss=room.boss,source=room.site.plan.source,ice=source===4||source===5;
  const metal=boss?colors[2]:colors[1],r=boss?38:29;
  c.save();c.translate(92,59);c.scale(1,.61);
  pool(c,0,3,r+15,r+15,'#060712b0');
  ellipse(c,0,1.25,r+1,r+1,'#0e1a20');
  c.fillStyle=texture(c,'ground',59);c.fill(circle(r+1));
  c.fillStyle=colors[0]+'7a';c.fill(circle(r+1));
  c.lineJoin='round';
  for(const [outer,inner,n] of [[r+1,r-3,32],[r-3.2,r-8,24],[r-8,r*.48,16],[r*.48,0,8]]){
   const step=tau/n;
   for(let j=0;j<n;j++){
    const a=j*step+(n===16?.17:0),p=new Path2D();
    p.arc(0,0,outer,a,a+step);p.arc(0,0,inner,a+step,a,true);p.closePath();
    c.fillStyle=rand()<.48?'#dff8ea13':'#030e1733';c.fill(p);
    c.save();c.translate(0,.24);edge(c,p,'#ffffff4a',.26);c.restore();edge(c,p,'#03111d83',.28);
   }
  }
  for(const [radius,line] of [[r+.8,.22],[r-2.9,.45],[r-4,.17],[r-7.5,.29],[r*.47,.2],[r*.41,.4],[r*.14,.25]])
   inlay(c,circle(radius),metal+'a0',line);
  const n=!boss?5:ice?6:source===2?8:10;
  for(let i=0;i<n;i++){
   c.rotate(tau/n);
   const leaf=new Path2D();leaf.moveTo(0,-r*.72);
   leaf.bezierCurveTo(2,-r*.48,r*.39,-r*.47,0,-r*.12);
   leaf.bezierCurveTo(-r*.39,-r*.47,-2,-r*.48,0,-r*.72);
   leaf.closePath();
   c.fillStyle=colors[1]+'15';c.fill(leaf);
   inlay(c,leaf,metal+'ab',.26);
   const stem=new Path2D();stem.moveTo(0,-r*.14);stem.lineTo(0,-r*.61);
   if(ice)for(const y of [-r*.49,-r*.39]){stem.moveTo(-3,y-3);stem.lineTo(0,y);stem.lineTo(3,y-3)}
   inlay(c,stem,metal+'92',.25);
  }
  for(let i=0;i<48;i++){
   c.rotate(tau/48);const y=-r+5.8,w=i%6===0?1.65:.63;
   const q=new Path2D();q.moveTo(0,y-w);q.lineTo(w,y);q.lineTo(0,y+w);q.lineTo(-w,y);q.closePath();
   c.fillStyle=i%6===0?colors[1]+'a0':metal+'95';c.fill(q);edge(c,q,'#071317cc',.23);
   if(i%6===0)pool(c,0,y,4,4,colors[1]+'75');
  }
  c.restore();
 }
 function debris(c,rand,x,y,size){
  const s=size*(.18+.58*rand());
  ellipse(c,x+.18*s,y+.23*s,s*1.2,s*.64,'#01081288');
  ellipse(c,x,y,s,s*.62,rand()>.45?'#838077':'#555359');
  ellipse(c,x-s*.14,y-s*.21,s*.72,s*.29,'#fff1c23a');
 }
 // Small stone fragments and ash catch the light round the fire.
 function fireBed(c,room,rand){
  const fire=room.props.find(p=>p.key==='campfire');if(!fire)return;
  const {x,y}=fire;
  pool(c,x,y-2,34,20,'#211211ca');
  pool(c,x,y-3,21,12,'#08090bdf');
  for(let i=0;i<140;i++){
   const a=rand()*tau,d=9+rand()**2*16;
   debris(c,rand,x+Math.cos(a)*d,y-4+Math.sin(a)*d*.56,rand()*.82+.13);
  }
  for(let i=0;i<45;i++){
   const ax=x+(rand()-.5)*29,ay=y-10+rand()*16;
   ellipse(c,ax,ay,.16,.11,'#ff94578a');
  }
 }
 function flagstones(c,art,rand,w,h,p){
  const stones=art.roadPaving;
  // Staggered masonry in a gentle axonometric projection.
  c.save();c.translate(w*.5,h*.5);c.transform(1,.31,-.79,.51,0,0);
  for(let y=-140;y<148;y+=9){
   for(let x=-170+(Math.round(y/9)%2)*8;x<177;){
    const width=14+rand()*8;
    const px=(Math.floor(rand()*3)+.02)*stones.width/3,py=Math.floor(rand()*8)*stones.height/8;
    c.drawImage(stones,px,py,stones.width*.326,stones.height/8,x,y,width-.09,8.97);
    if(rand()<.48){c.fillStyle='#1518202c';c.fillRect(x,y,width,9)}
    x+=width;
   }
  }
  c.restore();
  c.globalCompositeOperation='color';c.fillStyle=p[0];c.fillRect(0,0,w,h);
  c.globalCompositeOperation='source-over';c.fillStyle=p[3]+'5c';c.fillRect(0,0,w,h);
 }
 function field(c,room,art,rand,texture,p){
  const {width:w,height:h}=room,camp=room.site.group==='camp';
  c.save();c.clip(room.floor);
  if(!camp)flagstones(c,art,rand,w,h,p);
  c.globalAlpha=camp?1:.44;c.fillStyle=texture(c,'ground',48);c.fillRect(0,0,w,h);
  c.globalAlpha=1;
  if(camp){
   pool(c,w*.48,h*.55,70,40,'#ce935681');
   c.globalCompositeOperation='overlay';c.fillStyle=texture(c,'ground',17);c.fill(room.floor);
   c.globalCompositeOperation='source-over';
   fireBed(c,room,rand);
  }else{
   if(!room.boss){
    c.fillStyle='#10152e4d';c.fill(room.floor);
    pool(c,92,57,54,36,'#208e883d');
    // A second, partly eroded vault inscription surrounds the smaller seal.
    c.save();c.translate(92,59);c.scale(1,.61);
    for(const r of [35,36,41])inlay(c,circle(r),p[1]+'65',.3);
    for(let j=0;j<32;j++){
     c.rotate(tau/32);
     if(rand()<.18)continue;
     const rune=new Path2D();
     rune.moveTo(-1,-40);rune.lineTo(0,-37);rune.lineTo(1,-40);
     if(j%3)rune.lineTo(-1.6,-39);
     if(j%2)rune.lineTo(0,-37.4);
     inlay(c,rune,p[1]+'99',.23);
    }
    c.restore();
   }
   sanctuary(c,room,texture,rand,p);
  }
  // Dark crevices leading into the raised rim.
  for(const [size,alpha] of [[31,'29'],[19,'3e'],[12,'68'],[6,'97']])edge(c,room.floor,p[3]+alpha,size);
  for(let i=0;i<270;i++){
   const x=rand()*w,y=rand()*h;
   if(Math.hypot((x-w*.5)/w,(y-h*.54)/h)>.28)debris(c,rand,x,y,rand()*.83+.15);
  }
  c.restore();
 }
 function walls(c,room,art,rand,p){
  const {width:w,height:h,site}=room,source=site.plan.source,trees=site.plan.theme==='roots';
  const palace=source===5||source===2,ice=source===4||source===5;
  const perimeter=room.props.filter(rim),camp=site.group==='camp';
  // The colliders use the original authoring props. Their feet are the anchors for
  // the new ledges; taller details grow outwards and leave the south door clear.
  const edgePoint=(a,d)=>{
   const x=a.x-w*.5,y=a.y-h*.5,n=Math.hypot(x,y);
   return [a.x+d*x/n,a.y+d*y/n];
  };
  c.save();
  for(let layer=2;layer>=0;layer--){
   for(let i=0;i<perimeter.length;i++){
    const a=perimeter[i],back=a.y<h*.39,front=a.y>h*.7;
    const [x,y]=edgePoint(a,layer*17);
    if(front&&Math.abs(x-room.exit.x)<16)continue;
    const size=27+rand()*14,sy=layer?18+rand()*24:front?9+rand()*4:back?22+rand()*13:16+rand()*9;
    const k=source===2?'sandstone'+(1+Math.floor(rand()*6)):rand()>.64?'boulder':'cliff';
    pool(c,x+1.8,y-.5,size*.78,9,'#00050ee6');
    stamp(c,art,k,x,y+2,size,sy,x>w*.5);
    if(layer||!front){
     if(trees){
      if(layer===1&&i%3!==0)stamp(c,art,'mineTree',x,y,39+rand()*17,null,i%2);
      stamp(c,art,'shrub'+(1+i%3),x-5,y-3,12+rand()*16,null,i%2);
     }else if(source!==2&&rand()>.48)stamp(c,art,'stalagmites',x+2,y-3,15+rand()*13,sy*1.13,i%2);
    }
    if(layer===0){
     if(trees&&i%2===1)stamp(c,art,'shrub'+(1+i%3),x+3,y+1,11+rand()*7,null,i%2);
     if(!front&&i%3===0){
      const gem=trees?'fungi':source===2?'dryGrass':ice?'oreCyan':source===7?'oreGold':'orePurple';
      stamp(c,art,gem,x-3,y+1,9+rand()*6,null,i%2);
      pool(c,x-3,y-4,15,11,p[1]+'3c');
     }
     for(let j=0;j<17;j++)debris(c,rand,x-9+rand()*18,y+rand()*4-1,rand()*1.45+.16);
    }
   }
   if(layer>0){
    c.fillStyle=p[3]+(layer===2?'9a':'52');
    const outside=new Path2D(room.floor);outside.rect(-48,-48,w+96,h+96);
    c.fill(outside,'evenodd');
   }
  }
  // Tint the crags before placing tents and columns. Fade into the floor
  // instead of clipping along the collision mask or across props.
  c.save();c.translate(w/2,h*.49);c.scale(w*.50,h*.51);
  const cast=c.createRadialGradient(0,0,.48,0,0,1.08);
  cast.addColorStop(0,p[0]+'00');cast.addColorStop(.71,p[0]+(ice?'9a':'50'));cast.addColorStop(1,p[0]+(ice?'e9':'86'));
  c.globalCompositeOperation='color';c.fillStyle=cast;c.fillRect(-3,-3,6,6);c.restore();
  if(ice||source===7)pool(c,w*.53,-5,w*.73,39,ice?'#99e5ff6a':'#ff733648');
  if(trees&&art.groveRoots)stamp(c,art,'groveRoots',w*.5,site.group==='secret'?48:30,w,66);
  if(camp){
   const x=site.camp===2?60:49,y=site.camp===1?27:25;
   pool(c,x,y,28,9,'#050910cd');
   pool(c,x,y-7,19,19,'#ffac4533');
   stamp(c,art,'campShelter',x,y+1,35,null,true);
   stamp(c,art,'caravanGoods',x-14,y+2,13);
   stamp(c,art,'gear',x+9,y+1,9);
   pool(c,x-1,y-4,15,11,'#ff8e3536');
   stamp(c,art,'lamp',x+15,y+2,5);
   pool(c,x+15,y-2,7,7,'#ffc0586a');
  }else if(palace||source===7){
   for(const s of [-1,1]){
    stamp(c,art,'desertColumn',92+s*48,34,24,37);
    stamp(c,art,'brazier',92+s*41,34,7);
   }
  }else if(ice||source===6){
   for(const s of [-1,1]){
    stamp(c,art,'stalagmites',92+s*36,24,27,36,s===1);
    stamp(c,art,ice?'oreCyan':'oreGold',92+s*36,24,17);
   }
  }
  c.restore();
 }
 function threshold(c,e,texture,colors,rand){
  c.save();c.translate(e.x,e.y);pool(c,0,4,22,13,'#000916aa');
  c.fillStyle='#0b0e18';c.fillRect(-8,-4,16,19);
  c.fillStyle=texture(c,'ground',22);c.fillRect(-8,-4,16,5);
  for(let i=6;i>=0;i--){
   const y=-1.2+i*2.4,w=16+i*.82;
   for(const d of [-1,1]){
    c.fillStyle='#0c1018';c.fillRect(d*w*.51-1.6,y,3.2,5);
    c.fillStyle=texture(c,'ground',27);c.fillRect(d*w*.51-1.6,y,3.2,3.4);
    c.fillStyle=colors[2]+'64';c.fillRect(d*w*.51-1.6,y,3.2,.38);
   }
   c.fillStyle='#0c1018';c.fillRect(-w*.5,y,w,4.3);
   c.fillStyle=texture(c,'ground',32);c.fillRect(-w*.5,y,w,3.2);
   c.fillStyle=colors[2]+'42';c.fillRect(-w*.5,y,w,3);
   c.fillStyle='#ffeab676';c.fillRect(-w*.5,y+2.97,w,.25);
   for(const d of [-1,1])debris(c,rand,w*.51*d,y,1.6);
  }
  c.restore();
 }
 function floor(c,room,art,texture,pad){
  const {width:w,height:h,site}=room,p=palettes[site.plan.source];
  const rand=noise(site.plan.source*709+(site.camp||0)*223+(room.boss?19:53));
  c.save();c.fillStyle=texture(c,'ground',48);c.fillRect(-pad,-pad,w+2*pad,h+2*pad);
  c.fillStyle=p[3]+'bb';c.fillRect(-pad,-pad,w+2*pad,h+2*pad);
  field(c,room,art,rand,texture,p);
  walls(c,room,art,rand,p);
  threshold(c,room.exit,texture,p,rand);
  // Fade the surrounding ravine into darkness beyond the playable footprint.
  c.save();c.translate(w*.5,h*.49);c.scale(w*.5,h*.54);
  const falloff=c.createRadialGradient(0,0,0,0,0,1.45);
  falloff.addColorStop(0,'#030c1500');falloff.addColorStop(.46,'#05111c04');
  falloff.addColorStop(.64,p[3]+'38');falloff.addColorStop(.85,p[3]+'94');falloff.addColorStop(1,'#050e15');
  c.fillStyle=falloff;c.fillRect(-3,-3,6,6);c.restore();
  for(const obj of room.props){
   if(rim(obj)||obj.modelId||obj.kind)continue;
   const hue={oreGold:'#ff982d',fungi:'#3bf1ee',oreCyan:'#29dcff',orePurple:'#c16dff'}[obj.key];
   if(hue)pool(c,obj.x,obj.y-4,20,14,hue+'46');
   pool(c,obj.x,obj.y-.3,obj.w*.73,obj.w*.21,'#0805098c');
  }
  c.restore();
 }
 function shimmer(c,x,y,w,h,t,hue,seed,amount){
  c.save();c.globalCompositeOperation='screen';
  for(let i=0;i<amount;i++){
   const k=i+seed,life=(i*.618+t*(.105+(i%5)*.023))%1;
   const px=x+w*(.43*Math.sin(k*63.24)+.06*Math.sin(k*3+t*1.6));
   const py=y-h*life;
   c.globalAlpha=Math.sin(life*Math.PI)*(.59+.29*Math.sin(t*1.9+k*6.7));
   pool(c,px,py,1.3,1.3,hue+'65');
   ellipse(c,px,py,.11+i%3*.045,.19+i%3*.045,hue);
  }
  c.restore();
 }
 function light(c,room,t){
  if(reduced?.matches)t=0;
  const hue=palettes[room.site.plan.source][1];
  c.save();c.globalCompositeOperation='screen';
  if(room.site.group==='camp'){
   const f=room.props.find(p=>p.key==='campfire');
   if(f){
    const x=f.x+.47*Math.sin(t*6),y=f.y-3;
    c.globalAlpha=.83+.08*Math.cos(11*t)+.09*Math.sin(5*t);
    pool(c,x,y,39,22,'#ff822633');pool(c,x,y,19,13,'#ff76185d');
    pool(c,x,y+7,8,12,'#ffb34b25');
   }
  }else{
   const r=room.boss?38:29;
   for(let i=0;i<8;i++){
    const a=i*tau/8+tau/48,x=92+Math.cos(a)*(r-5.8),y=59+Math.sin(a)*(r-5.8)*.61;
    c.globalAlpha=.56+.28*Math.sin(t*1.8+a*2);
    pool(c,x,y,6,4,hue+'93');ellipse(c,x,y,.41,.24,'#f3ffe6');
   }
  }
  c.restore();
 }
 function air(c,room,t){
  if(reduced?.matches)t=0;
  const {site,width:w,height:h}=room,p=palettes[site.plan.source];
  const secret=site.group==='secret',camp=site.group==='camp';
  c.save();c.globalCompositeOperation='screen';
  // Feathered sloping shafts sharing one light direction, in world space.
  c.transform(1,0,-.47,1,27,0);
  for(const [x,width] of [[w*.39,8],[w*.57,16],[w*.72,4]]){
   const g=c.createLinearGradient(x-width,0,x+width,0);
   g.addColorStop(0,p[1]+'00');g.addColorStop(.5,p[1]+(secret?'20':'10'));g.addColorStop(1,p[1]+'00');
   c.fillStyle=g;c.fillRect(x-width,-45,width*2,67);
   for(let i=0;i<12;i++){
    c.globalAlpha=1-(i+.5)/12;c.fillRect(x-width,22+i*4,width*2,4);
   }
   c.globalAlpha=1;
  }
  c.restore();
  if(secret){
   c.save();c.globalCompositeOperation='screen';
   for(let i=0;i<5;i++){
    const a=tau*i/5-Math.PI*.5, x=92+Math.cos(a)*38, y=59+Math.sin(a)*23;
    const lift=4.5+1.4*Math.sin(t*1.45+i);
    pool(c,x,y,7,3,'#6affce69');pool(c,x,y-lift,4.9,5.7,'#37feebae');
    ellipse(c,x,y-lift,.39,.63,'#bafffa');
   }
   c.restore();
  }
  if(reduced?.matches)return;
  shimmer(c,w*.51,h*.81,w*.88,h*.73,t,secret?'#c6fffe':p[2],site.plan.source*3,secret?27:16);
  if(camp){
   const f=room.props.find(p=>p.key==='campfire');
   if(f)shimmer(c,f.x,f.y-6,11,20,t*2.2,'#ffb953',8,10);
  }
 }
 // Match the frontage to the actual interaction anchors, including the offset
 // entrances on elevated bridges. Never mark an undiscovered secret from afar.
 function approach(c,v,map,t,hero,art){
  const still=reduced?.matches;
  if(still)t=0;
  const visible=(x,y)=>x>v.x-45&&x<v.x+v.w+45&&y>v.y-18&&y<v.y+v.h+48;
  const p=palettes[map.plan.source];
  c.save();
  for(const site of map.camps){
   const x=site.x,y=site.y;
   if(!visible(x,y))continue;
   pool(c,x,y,36,9,'#160e0a9c');
   for(const side of [-1,1])pool(c,x+side*14,y+1,12,4,'#110806a3');
   c.save();c.globalCompositeOperation='screen';
   c.globalAlpha=.91+.06*Math.sin(t*4)+.03*Math.sin(t*11);
   pool(c,x,y+3,14,11,'#ff972652');pool(c,x,y+7,8,16,'#ffa13930');
   for(const side of [-1,1])pool(c,x+side*16,y+2,7,6,'#ffa43259');
   c.restore();
   if(!still)shimmer(c,x,y+8,37,14,t*1.5,'#ffc360',x,12);
  }
  const b=map.bossSite;
  if(b&&visible(b.x,b.y)){
   const {x,y}=b,glow=map.plan.source===3?'#ffd876':p[1];
   pool(c,x,y-4,37,6,'#0c061a82');
   c.save();c.globalCompositeOperation='screen';
   c.globalAlpha=.85+.13*Math.sin(t*1.7);
   pool(c,x,y-2,32,7,glow+'65');pool(c,x,y,9,20,glow+'4c');
   for(let i=0;i<9;i++){
    const fx=x+Math.sin(i*53.6)*19,fy=y-2+Math.cos(i*5.5)*2;
    pool(c,fx,fy,2.6,10+i%4,glow+'18');
   }
   c.restore();
   if(!still)shimmer(c,x,y+6,46,39,t,glow,x,20);
  }
  const s=map.secretSite;
  if(s&&s.outcome&&visible(s.x,s.y)&&Math.hypot(hero.x-s.x,hero.y-s.y)<34){
   c.globalCompositeOperation='screen';pool(c,s.x,s.y,13,6,'#69e9cd61');
   if(!still)shimmer(c,s.x,s.y+1,16,18,t,'#a3ffe2',5,9);
  }
  c.restore();
 }
 return {approach,rim,floor,light,air};
})();
