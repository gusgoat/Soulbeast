'use strict';

// Scenery only. All positions here are world coordinates. Widths and heights
// below the draw boundary use the same flat canvas projection as town.js.
window.TownRamparts=(()=>{
 const F=.64, sat=x=>Math.min(1,Math.max(0,x));
 function seed(n){const x=Math.sin(n*12.9898+11.7)*43758.5453;return x-Math.floor(x)}
 function path(c,pts){
  c.beginPath();c.moveTo(...pts[0]);
  for(let i=1;i<pts.length;i++)c.lineTo(...pts[i]);
 }
 function polygon(c,points,ink){path(c,points);c.closePath();c.fillStyle=ink;c.fill()}
 function line(c,points,ink,size){path(c,points);c.strokeStyle=ink;c.lineWidth=size;c.stroke()}
 function blob(c,x,y,w,h,color){
  c.save();c.translate(x,y);c.scale(w,h);
  const glow=c.createRadialGradient(0,0,0,0,0,1);
  glow.addColorStop(0,color);glow.addColorStop(1,'transparent');
  c.fillStyle=glow;c.fillRect(-1,-1,2,2);c.restore();
 }
 function gradient(c,x,y,w,h,stops){
  const g=c.createLinearGradient(x,y,x+w,y+h);
  stops.forEach((color,i)=>g.addColorStop(i/(stops.length-1),color));return g;
 }
 function bake(w,h,paint){
  const tile=document.createElement('canvas');
  tile.width=Math.ceil(w*2);tile.height=Math.ceil(h*2);
  const c=tile.getContext('2d');c.scale(2,2);paint(c);return tile;
 }

 function create({profile,width,height,sites,theme,detailArt,nation}){
  const items=[],images=window.townEnvironment.images;
  const snow=theme.winter,red=theme.id==='red',village=!!profile.village,capital=!!profile.capital;
  const left=village?100:130,right=width-left,north=village?280:230,south=height-(village?60:80);
  const exit=sites.find(s=>s.id==='exit')||{x:800,y:south},side=sites.find(s=>s.id==='west')?.y;
  const wallH=capital?136:112,gateW=capital?472:435;
  // The inside face of the southern wall, not the outside sill, is the
  // occlusion plane. The last approach and the guard always stay visible.
  const apron=south-(village?35:84);
  const trees=Array.from({length:5},(_,i)=>window.LivingEnvironment?.load('country-tree:'+theme.id+'-tree-'+(i+1)));
  const saved=new Map();
  const cache=(id,paint)=>{if(!saved.has(id))saved.set(id,paint());return saved.get(id)};
  function add(type,x,y,depth=y,extra={}){
   items.push({drawType:'wall',type,x,y,depth,depthY:depth,...extra});
  }
  function run(axis,fixed,a,b,horizontal=axis==='h'){
   const count=Math.max(1,Math.round((b-a)/(village?185:horizontal?wallH*4.25:478)));
   const span=(b-a)/count;
   for(let i=0;i<count;i++){
    const center=a+(i+.5)*span,x=horizontal?center:fixed,y=horizontal?fixed:center;
    add('span',x,y,horizontal?(fixed===south?apron:y):-500,{axis,span,index:i});
    if(i&&(!village||i%3===0))add('tower',horizontal?a+i*span:x,horizontal?y:a+i*span,
     (horizontal?(y===south?apron:y):a+i*span)+14,{size:village?1:capital?92:79});
   }
  }
  add('exterior',0,0,-10000);
  // The southern grove is rooted beyond every rampart, guard and actor.
  const groveStart=height*F+32;
  add('southForest',0,0,groveStart/F);
  add('ramp',exit.x,south,-9000);
  const gap=village?88:gateW*.385;
  run('h',north,left,right);
  run('h',south,left,exit.x-gap);
  run('h',south,exit.x+gap,right);
  for(const x of [left,right]){
   if(village)run('v',x,north,south);
   else{
    run('v',x,north,side-90);run('v',x,side+258,south);
    add('ramp',x,side,-9000,{west:x===left,lateral:true});
    add('tower',x,side-84,side-70,{size:capital?124:112,entry:true});
    add('tower',x,side+296,side+300,{size:capital?85:78,entry:true});
   }
   for(const y of [north,south])add('tower',x,y,y+20,{size:village?1.25:capital?131:108});
  }
  add('gateway',exit.x,south,apron+12);

  // A wooded continuation outside the playable rectangle. A second row of
  // trees straddles the ground texture's border, leaving each road clear.
  function edgeForest(c,dx,dy,w,h,coarse){
   if(coarse||dx>190&&dy>190&&dx+w<width-190&&dy+h<height*F-190)return;
   const H=height*F;
   const grass=snow?images.snow:images.grass;
   if(grass?.naturalWidth){
    c.save();c.beginPath();c.rect(dx,dy,w,h);c.rect(1,1,width-2,H-2);c.clip('evenodd');
    const terrain=cache('ground',()=>{
     const p=c.createPattern(grass,'repeat');
     p.setTransform(new DOMMatrix().scale(.45));return p;
    });
    c.fillStyle=terrain;c.fillRect(dx,dy,w,h);
    c.restore();

    // Feather the unlit continuation over the edge of the baked ground.
    // This narrow band lies beneath the actual road and the wall footing.
    c.save();c.fillStyle=terrain;
    const x0=Math.max(0,dx),y0=Math.max(0,dy);
    const x1=Math.min(width,dx+w),y1=Math.min(H,dy+h);
    for(let i=0;i<12;i++){
     const d=i*4;c.globalAlpha=1-i/12;
     if(x0<48)c.fillRect(d,y0,4,y1-y0);
     if(x1>width-48)c.fillRect(width-d-4,y0,4,y1-y0);
     if(y0<48)c.fillRect(x0,d,x1-x0,4);
     if(y1>H-48)c.fillRect(x0,H-d-4,x1-x0,4);
    }
    c.restore();
   }
   function edge(x,y,rotation,roadWidth){
    c.save();c.translate(x,y);c.rotate(rotation);
    const surface=cache('trail',()=>{
     const p=c.createPattern(images.paving,'repeat');p.setTransform(new DOMMatrix().scale(.19,.135));return p;
    });
    for(const [extra,color] of [[25,'#34251024'],[16,'#5e452c67'],[8,'#57422975'],[1,surface],[1,snow?'#bed8e591':red?'#a35f2c86':'#84602d48']]){
     c.beginPath();c.moveTo(0,0);c.bezierCurveTo(0,145,-60,200,-55,950);c.lineWidth=roadWidth+extra;
     c.strokeStyle=color;c.stroke();
    }
    c.restore();
   }
   edge(exit.x,H,0,village?116:134);
   if(!village){edge(0,side*F,Math.PI/2,86);edge(width,side*F,-Math.PI/2,86)}
   if(!village){
    for(const x of [0,width])for(const s of [-1,1]){
     if(x<dx-100||x>dx+w+100)continue;
     hedge(c,x-21,side*F+s*84,81);
     hedge(c,x+17,side*F+s*73,67);
    }
   }
   drawGrove(c,dx,dy,w,h,false);
  }
  function drawGrove(c,dx,dy,w,h,front){
   const H=height*F;
   const cols=trees.every(im=>im?.naturalWidth)?trees:[detailArt.tree,images.tree1,images.tree2,images.tree3];
   const reach=cols.reduce((r,im)=>im?.naturalWidth?Math.max(r,212*im.naturalHeight/im.naturalWidth):r,0);
   const first=front?Math.max(dy-30,groveStart):dy-30;
   const last=front?dy+h+reach:Math.min(dy+h+reach,groveStart);
   for(let j=Math.floor(first/62);j<=last/62;j++){
    for(let i=Math.floor((dx-140)/90);i<=(dx+w+140)/90;i++){
     const s=71*j+23*i,x=i*90+seed(s)*48,y=j*62+seed(s+19)*34;
     if((y>=groveStart)!==front)continue;
     if(!front&&x>38&&x<width-38&&y>57)continue;
     if(y>H-5&&Math.abs(x-exit.x+sat((y-H)/330)*50)<133)continue;
     if(!village&&(x<75||x>width-75)&&Math.abs(y-side*F)<(y>side*F?185:66))continue;
     const im=cols[Math.floor(seed(s+3)*cols.length)];
     if(!im?.naturalWidth)continue;
     const aspect=im.naturalHeight/im.naturalWidth;
     let size=113+seed(s+8)*99;
     if(front){
       // Trim the bounding crown instead of clipping it at the road or steps.
       size=Math.min(size,2*(Math.abs(x-exit.x+sat((y-H)/330)*50)-74));
       size=Math.min(size,(y-south*F+(village?42:80))/(.89*aspect));
       if(!village&&Math.abs(x-exit.x-250)<85+size*.42)
         size=Math.min(size,(y-south*F-18)/(.89*aspect));
     }
     const tall=size*aspect;
     if(y-tall*.89>dy+h)continue;
     blob(c,x,y-6,size*.58,size*.14,'#141912a0');c.drawImage(im,x-size/2,y-tall*.89,size,tall);
    }
   }
  }

  function threshold(c,o){
   const across=o.lateral,r=across?43:village?58:67;
   if(across)c.rotate(o.west?Math.PI/2:-Math.PI/2);
   const far=across?132:(height-south)*F+4,near=across?-135:-92;
   const half=y=>r+Math.max(0,-y-17)*.094;
   // Uneven cut stones, recessed joints and thin bevels across the ramp.
   polygon(c,[[-half(near),near],[half(near),near],[r,far],[-r,far]],'#463625');
   if(images.paving.naturalWidth){
    const p=c.createPattern(images.paving,'repeat');
    p.setTransform(new DOMMatrix().scale(.19,across ? .2 : .135));
    polygon(c,[[-half(near),near],[half(near),near],[r,far],[-r,far]],p);
   }
   const shade=gradient(c,0,near,0,far-near,snow?['#c8ebf4a6','#23426593','#afcbdaa0']:
    red?['#d566282d','#321c19a6','#a7622666']:['#e3cda337','#1b2822a2','#c6a46346']);
   polygon(c,[[-half(near),near],[half(near),near],[r,far],[-r,far]],shade);
   for(const side of [-1,1]){
    for(let y=near,n=0;y<far;y+=19,n++){
     const to=Math.min(y+18.5,far),x=side*half(y),a=side*half(to),s=side*10;
     polygon(c,[[x,y],[x+s,y],[a+s,to+3],[a,to+3]],'#41372a');
     polygon(c,[[x,y-2],[x+s,y-2],[a+s,to],[a,to]],snow?['#c8d6db','#e1eaf0'][n%2]:['#bda98b','#ad9070','#a89b7b'][n%3]);
     line(c,[[x,y-2],[a,to]],'#fffae1b0',1.5);
     line(c,[[x+s,y-2],[a+s,to]],'#261b184d',2);
    }
   }
   for(let y=-50;y<0;y+=13){
    line(c,[[-half(y),y],[half(y),y]],'#2a21167a',2);
    line(c,[[-half(y),y+1],[half(y),y+1]],'#fff0c65a',1);
   }
  }

  // Hewn, banded local timber with knots, cast iron nails and a capped foot.
  function post(c,x,y,h,w){
   c.save();c.translate(x,y);c.translate(-w*.5,0);
   const wood=gradient(c,0,0,w,0,['#352118','#9e6236','#c08b54','#71452c','#352019']);
   c.fillStyle=wood;c.fillRect(0,-h,w,h);
   for(let i=0;i<10;i++){
    const px=seed(i+1)*w,py=-seed(i+55)*h;
    line(c,[[px,py],[px+1,py*.8],[px,py*.72]],i%2?'#ffdf923d':'#32180669',.8);
   }
   for(const yy of [-h+5,-h*.38,-5]){
    c.fillStyle=gradient(c,0,0,w,0,['#251e1b','#a29c83','#665344','#292626']);c.fillRect(-1,yy,w+2,4);
    c.fillStyle='#eccb86';c.fillRect(2,yy+.65,1.5,1.4);
    if(w>15)c.fillRect(w-4,yy+.65,1.5,1.4);
   }
   polygon(c,[[-1,-h],[w*.4,-h-4],[w+1,-h],[w*.53,-h+2]],snow?'#eefbff':'#d2a575');
   c.restore();
  }
  function rail(c,span,vertical){
   const n=Math.max(1,Math.round(span/(vertical?36:56))),step=span/n;
   for(let i=0;i<=n;i++){
    const x=vertical?0:i*step-span/2,y=vertical?i*step-span/2:0;
    if(i<n)for(const high of [17,36]){
     const ex=x+(vertical?0:step),ey=y+(vertical?step:0);
     line(c,[[x,y-high+2],[ex,ey-high+2]],'#311e19',9);
     line(c,[[x,y-high],[ex,ey-high]],'#986239',7);
     line(c,[[x,y-high-2],[ex,ey-high-2]],snow?'#e5f3fa':'#d4a166',snow?4:2);
     if(!vertical)line(c,[[x+8,y-high+1],[ex-13,ey-high+.4]],'#51341c',.9);
    }
    post(c,x,y+1,50+seed(i)*5,13);
   }
  }
  function roof(c,x,y,w){
   // Reuse the painted shingles and snowy eaves of the local city.
   c.save();c.translate(x,y);c.scale(w/56,w/56);c.translate(-114,-147);
   path(c,[[57,147],[56,138],[70,134],[77,112],[101,97],[107,65],
    [121,64],[125,94],[133,107],[145,124],[168,135],[167,146],[155,154],[64,154]]);
   c.closePath();c.clip();c.drawImage(images.southgate,0,0,440,440);c.restore();
  }
  function knotwork(c,x,y){
   c.save();c.translate(x,y);
   polygon(c,[[-10,-8],[0,-15],[10,-8],[10,10],[0,18],[-10,10]],'#503314');
   polygon(c,[[-9,-8],[0,-13],[9,-8],[9,9],[0,16],[-9,9]],'#e1ba65');
   polygon(c,[[-7,-7],[0,-11],[7,-7],[7,8],[0,14],[-7,8]],snow?'#203559':red?'#792525':'#16483b');
   line(c,[[0,-8],[4,0],[0,10],[-4,0],[0,-8]],'#dfb65f',1.5);
   c.fillStyle='#f6d377';c.fillRect(-1.5,-2,3,4);c.restore();
  }
  function timberGate(c){
   for(const s of [-1,1]){
    const x=s*96;
    post(c,x,0,144,25);
    for(let i=0;i<4;i++){
     const w=41-i*3;
     c.fillStyle=gradient(c,x-w/2,0,w,0,['#43362c','#a18b6a','#786f59','#43362c']);
     c.fillRect(x-w/2,-i*8-6,w,8);
     line(c,[[x-w/2,-i*8-6],[x+w/2,-i*8-6]],snow?'#f4feff':'#e0c69e',1.4);
    }
    line(c,[[x,-81],[s*53,-130]],'#442517',12);
    line(c,[[x,-85],[s*53,-134]],'#ab7746',5);
    line(c,[[x,-88],[s*53,-137]],'#d39d58',1);
    line(c,[[x,-63],[s*87,-87],[s*73,-100],[s*45,-121]],'#4e2b1b',5);
    line(c,[[x,-63],[s*87,-87],[s*73,-100],[s*45,-121]],'#bc8142',2.3);
    roof(c,x,-144,32);
   }
   c.fillStyle=gradient(c,0,-143,0,20,['#3e2417','#a56b3c','#794018','#342116']);c.fillRect(-129,-143,258,20);
   c.fillStyle=snow?'#edf8ff':'#d09855';c.fillRect(-131,-145,262,3);
   for(let i=0;i<92;i++){
    const x=-128+seed(i)*228,y=-142+seed(i+123)*16;
    line(c,[[x,y],[x+18,y+.65],[x+30,y]],i%2?'#27150c66':'#e699363a',.7);
   }
   for(const x of [-96,-72,72,96]){
    c.fillStyle='#473a2e';c.fillRect(x-4,-144,8,22);
    c.fillStyle='#e3bc65';c.fillRect(x-1,-139,2.5,2.5);c.fillRect(x-1,-130,2.5,2.5);
   }
   roof(c,0,-144,39);knotwork(c,0,-131);knotwork(c,-96,-132);knotwork(c,96,-132);
  }

  // Isolate just the turret and its pennant from the existing gate art.
  // Each region's roof overlaps the back wall at a slightly different angle.
  function turret(){
   return cache('turret',()=>bake(270,540,g=>{
    g.translate(-148,-97);
    const eaves=snow?[[201,212],[211,194],[220,216],[240,208],[255,184],[261,146],[265,102]]:
     red?[[198,204],[208,183],[216,207],[233,195],[248,174],[255,150],[256,96]]:
     [[189,236],[198,212],[207,238],[224,229],[242,209],[252,175],[253,109]];
    path(g,[[148,639],[148,276],...eaves,[425,95],[425,639]]);
    g.closePath();g.clip();g.drawImage(detailArt.gatefront,0,0,426,639);
   }));
  }

  function flag(c,sprite,x,y,o,t){
   const im=nation();
   if(!im?.naturalWidth)return;
   line(c,[[x,y+6],[x,y-57]],'#513c24',4);
   line(c,[[x-.7,y+5],[x-.7,y-57]],'#d7ac5b',1.7);
   polygon(c,[[x-3,y-56],[x,y-63],[x+3,y-56],[x,y-49]],'#ffcf72');
   window.WalkIdleArt.drawFlag(sprite,im,x+2,y-54,village?41:51,village?27:34,t,(o.x+o.y)*.013);
  }

  function lantern(c,x,y,t){
   c.save();c.translate(x,y);
   line(c,[[0,-24],[0,-6]],'#684920',1.8);
   polygon(c,[[0,-12],[8,-6],[5,7],[0,12],[-5,7],[-8,-6]],'#4e301c');
   polygon(c,[[-6,-5],[6,-5],[4,6],[-4,6]],'#ffa527');
   c.fillStyle='#fff7a4';c.fillRect(-3,-4,5.4,9);
   line(c,[[-8,-6],[0,-11],[8,-6]],'#efbf63',1.3);
   blob(c,0,1,24+2*Math.sin(t*5+x),26,'#ffaf2c99');
   c.restore();
  }
  function hedge(c,x,y,w){
   if(snow){
    const tile=cache('drift',()=>bake(96,29,g=>{
     blob(g,48,22,48,7,'#18294097');
     for(let i=0;i<8;i++){
      const px=15+seed(i)*65,py=13+seed(i+40)*6;
      g.fillStyle=gradient(g,0,py-6,0,10,['#fff','#d6e5f4','#93afcf']);
      g.beginPath();g.ellipse(px,py,9+seed(i+13)*8,4+seed(i+17)*6,-.15,0,Math.PI*2);g.fill();
     }
    }));
    c.drawImage(tile,x-w*.5,y-w*.205,w,w*.302);
    return;
   }
   const art=images.bush,h=w*art.naturalHeight/art.naturalWidth;
   blob(c,x,y,w*.66,w*.17,'#202315b0');
   c.drawImage(art,x-w*.5,y-h*.92,w,h);
  }

  // Keep the guard's existing footing and service radius intact. The
  // parapet here supports a shallow sentry platform facing the approach.
  function guardSteps(c){
   const light=snow?'#f6fdff':'#f1dea9',mortar=snow?'#3c5069':'#362f2c';
   let ink=c.createPattern(images.paving,'repeat');
   ink.setTransform(new DOMMatrix().scale(.134,.098));
   blob(c,0,0,85,16,'#211911c9');
   for(let i=0;i<6;i++){
    const a=38+3*i,b=a+3,y=-40+i*9;
    polygon(c,[[-a,y],[a,y],[b,y+6],[b,y+10],[-b,y+10],[-b,y+6]],mortar);
    polygon(c,[[-a,y],[a,y],[b,y+6],[-b,y+6]],ink);
    polygon(c,[[-a,y],[a,y],[b,y+6],[-b,y+6]],snow?'#b4d7f8bb':'#5e453047');
    line(c,[[-b,y+5],[b,y+5]],light,1.4);
    line(c,[[-b,y+8],[b,y+8]],'#e3c69955',.9);
    for(const sign of [-1,1]){
     const x=sign*(b+3);
     c.fillStyle=gradient(c,x-6,0,12,0,[mortar,snow?'#a3b3c5':'#8f7960',mortar]);c.fillRect(x-6,y-8,12,18);
     c.fillStyle=snow?'#e2faff':'#bdad87';c.fillRect(x-6,y-8,12,4);
     c.fillStyle=light;c.fillRect(x-6,y-8,12,1);
    }
   }
  }

  // The opening of the stone arch is widened independently of its towers
  // so that the clear path on the artwork matches the actual road.
  function drawGateway(c,sprite,o,t){
   if(village){
    for(const side of [-1,1])blob(c,side*96,0,44,12,'#231914cf');
    const art=cache('timber',()=>bake(280,228,g=>{g.translate(140,217);timberGate(g)}));
    sprite.drawImage(art,-140,-217,280,228);
    flag(c,sprite,0,-194,o,t);
    for(const side of [-1,1]){
     lantern(c,side*65,-99,t);
     hedge(c,side*124,8,83);
    }
   }else{
    const im=images.southgate,w=im.naturalWidth,h=im.naturalHeight;
    const H=capital?407:369,L=gateW*.5,A=87;
    for(const sign of [-1,1])blob(c,sign*(L+A)/2,4,L-A,27,'#18160fdc');
    sprite.drawImage(im,0,0,w*.39,h,-L,-H*.836,L-A+.6,H);
    sprite.drawImage(im,w*.61,0,w*.39,h,A-.6,-H*.836,L-A+.6,H);
    sprite.drawImage(im,w*.39,0,w*.22,h,-A-.5,-H*.836,2*A+1,H);
    for(const sign of [-1,1]){
     blob(c,sign*81,-H*.183,27,31,'#ff961c66');
     hedge(c,sign*(L-14),17,99);
    }
    const steps=cache('steps',()=>bake(174,80,g=>{g.translate(87,55);guardSteps(g)}));
    c.drawImage(steps,250-87,-55,174,80);
   }
  }
  function drawTower(c,sprite,o,t){
   const w=o.size;
   if(village){
    c.scale(w,w);
    blob(c,0,2,32,9,'#251c11be');
    const art=cache('watch',()=>bake(62,159,g=>{post(g,31,153,100,23);roof(g,31,55,29)}));
    sprite.drawImage(art,-31,-153,62,159);
    flag(c,sprite,0,-138,o,t);
    lantern(c,0,-68,t);
    hedge(c,-12,8,56);
    return;
   }
   blob(c,0,5,w*.77,w*.21,'#1e1814bd');
   if(o.x===right)c.scale(-1,1);
   const W=w*1.13;
   sprite.drawImage(turret(),-W*.5,8-W*2,W,W*2);
   blob(c,W*.035,8-W*(snow?1.22:red?1.285:1.19),.19*w,.26*w,'#ffb72760');
   hedge(c,-W*.36,9,w*.55);
  }

  function drawSection(c,sprite,o,x,y,z,shadows,t){
   const vertical=o.axis==='v',len=vertical?o.span*F:o.span,r=len*.5;
   const h=village?52:wallH;
   if(vertical){
    shadows?.castGeometry(x,y,[[[0,-r,0],[0,r,0],[0,r,h],[0,-r,h]]],z);
    blob(c,0,-2,village?18:54,len*.88,'#1e1811b0');
   }else blob(c,0,1,len*.77,village?12:23,'#17120dbe');
   if(village){
    const W=vertical?32:len+24,H=vertical?len+78:76,Y=H-(vertical?r:0)-7;
    const art=cache('rail-'+o.axis+len,()=>bake(W,H,g=>{g.translate(W/2,Y);rail(g,len,vertical)}));
    (vertical?c:sprite).drawImage(art,-W/2,-Y,W,H);
   }else if(vertical){
    const breadth=capital?61:50;
    c.save();if(o.x===right)c.scale(-1,1);
    c.drawImage(images.wallv,-breadth*.5,-r-h*.55,breadth,len+h*.56+1);
    c.restore();
   }else{
    const im=images.wallh;
    sprite.drawImage(im,0,0,im.naturalWidth,im.naturalHeight*(snow?1:.829),-r-1,6-h,len+2,h);
    if(o.index%2===0)flag(c,sprite,0,4-h,o,t);
    for(const a of [-.397,-.21,.002,.21,.397])blob(c,a*len,-h*.34,19,25,'#ff93273a');
   }
   const s=o.x+o.y;
   if(vertical)hedge(c,(o.x===left?1:-1)*(village?10:27),len*(.23-seed(s)*.46),village?52:71);
   else{
    const x=len*(.33-seed(s)*.66);
    hedge(c,x,8,39+seed(s+4)*40);
    if(seed(s+41)<.53)hedge(c,x+35,8,43);
   }
  }

  function facade(c,sprite,o,x,y,z,shadows,time){
   if(o.type==='gateway')drawGateway(c,sprite,o,time);
   else if(o.type==='tower')drawTower(c,sprite,o,time);
   else drawSection(c,sprite,o,x,y,z,shadows,time);
  }

  // A crossing reveals just the player, without dimming an entire span
  // or erasing the landscape underneath. Reuse one temporary surface.
  function reveal(c,sprite,o,hx,hy,time){
   const scratch=cache('cutaway',()=>{
    const tile=document.createElement('canvas');
    tile.width=1060;tile.height=560;return tile.getContext('2d');
   });
   const g=scratch;
   g.clearRect(0,0,1060,560);
   g.save();g.scale(1.25,1.25);g.translate(424,360);
   g.save();facade(g,g,o,0,0,1,null,time);g.restore();
   g.globalCompositeOperation='destination-out';
   g.translate(hx,-hy-54);g.scale(93,121);
   const hole=g.createRadialGradient(0,0,.36,0,0,1);
   hole.addColorStop(0,'#000e');hole.addColorStop(.36,'#000b');hole.addColorStop(1,'#0000');
   g.fillStyle=hole;g.fillRect(-1,-1,2,2);g.restore();
   sprite.drawImage(g.canvas,-424,-360,848,448);
  }
  // Cache a padded world rectangle, not a frame. Camera, hero cut-outs, lamps,
  // waving flags and the ordering of the foreground trees still update every draw.
  const groves=[{},{}];
  function release(){
   for(const layer of groves){
    if(layer.tile)layer.tile.width=layer.tile.height=1;
    layer.tile=null;
   }
  }
  function border(c,front,dx,dy,w,h,density){
   const floor=height*F;
   if(front){
    // The same north limit used to trim crowns in drawGrove.
    const line=south*F-(village?42:80)-2;
    if(dy+h<=line)return;
    const cut=Math.max(0,line-dy);dy+=cut;h-=cut;
   }else if(dx>190&&dy>190&&dx+w<width-190&&dy+h<floor-190)return;
   const layer=groves[+front],ready=trees.every(im=>im?.naturalWidth);
   const fresh=layer.tile&&layer.ready===ready&&dx>=layer.x&&dy>=layer.y&&
    dx+w<=layer.right&&dy+h<=layer.bottom&&density<=layer.maxDensity;
   if(!fresh){
    // Reuse the same two surfaces. Cap allocation on tablets and while zooming out.
    const pad=160,x=Math.floor(dx-pad),y=Math.floor(dy-pad);
    const ww=Math.ceil(w+pad*2+2),hh=Math.ceil(h+pad*2+2);
    const scale=Math.min(Math.ceil(density*4)/4,2304/ww,2048/hh,Math.sqrt(2200000/(ww*hh)));
    const tile=layer.tile??document.createElement('canvas');
    const pw=Math.ceil(ww*scale),ph=Math.ceil(hh*scale);
    if(tile.width!==pw)tile.width=pw;
    if(tile.height!==ph)tile.height=ph;
    const g=tile.getContext('2d');
    if(!g){
     if(front)drawGrove(c,dx,dy,w,h,true);else edgeForest(c,dx,dy,w,h,false);
     return;
    }
    g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,pw,ph);
    g.setTransform(scale,0,0,scale,-x*scale,-y*scale);
    if(front)drawGrove(g,x,y,ww,hh,true);else edgeForest(g,x,y,ww,hh,false);
    Object.assign(layer,{tile,x,y,right:x+ww,bottom:y+hh,scale,ready,maxDensity:Math.ceil(density*4)/4});
   }
   c.drawImage(layer.tile,layer.x,layer.y,layer.tile.width/layer.scale,layer.tile.height/layer.scale);
  }
  function draw(c,o,x,y,z,shadows,t,hero,overview){
   const tr=c.getTransform(),W=c.canvas.width/tr.a,H=c.canvas.height/tr.d;
   if(o.type!=='exterior'&&o.type!=='southForest'&&(x+420*z<0||x-420*z>W||y+250*z<0||y-420*z>H))return;
   c.save();c.translate(x,y);c.scale(z,z);
   const sprite=shadows?.sprite(c,x,y)??c;
   const time=overview?null:t;
   if(o.type==='exterior'||o.type==='southForest'){
    if(!overview)border(c,o.type==='southForest',-x/z,-y/z,W/z,H/z,z*tr.a);
   }
   else if(o.type==='ramp'){
    const tile=cache('ramp-'+(o.lateral?o.west:'south'),()=>bake(310,204,g=>{
     g.translate(155,102);threshold(g,o);
    }));
    c.drawImage(tile,-155,-102,310,204);
   }
   else{
    const hx=hero?hero.x-o.x:Infinity,hy=hero?(o.y-hero.y)*F:Infinity;
    const r=o.type==='gateway'?(village?122:gateW*.5):o.type==='tower'?(village?27:o.size*.5):o.span*.5;
    const h=o.type==='gateway'?(village?191:292):o.type==='tower'?(village?137:o.size*2):village?55:wallH;
    if(!overview&&hero&&hero.y<o.depth&&o.axis!=='v'&&Math.abs(hx)<r+46&&hy<h+20)
     reveal(c,sprite,o,hx,hy,time);
    else facade(c,sprite,o,x,y,z,shadows,time);
   }
   c.restore();
  }
  return {items,draw,release};
 }
 return {create};
})();
