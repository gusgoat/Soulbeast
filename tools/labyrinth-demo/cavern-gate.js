// Gate scenery for the seven cavern maps. All measurements except the leaf outlines
// are in projected world units. The center of the passable cell is the sill.
(function(scope){
'use strict';
const cache=new WeakMap(),motion=scope.matchMedia?.('(prefers-reduced-motion: reduce)');
const clamp=x=>Math.min(1,Math.max(0,x));
function smooth(x){x=clamp(x);return x*x*(3-2*x)}
// Outlines are traced in the original 1024-unit door art. Leave the arches, lights,
// keystones and hinges in place while the two leaves swing into the recess.
const gates=[
 null,
 {sill:835,width:300,hinge:290,lip:256,lamp:533,light:'#ffa741',stone:'#635953',edge:'#bdab8f',shade:'#211a1d',
  shape:'M291 845V516L382 424H642L733 516V845Z'},
 {sill:904,width:286,hinge:298,lip:215,lamp:643,light:'#ff9d27',stone:'#b37841',edge:'#ffd89b',shade:'#4b2619',
  shape:'M298 915V518Q355 398 480 394L512 415L544 394Q669 398 726 518V915Z'},
 {sill:884,width:311,hinge:324,lip:278,lamp:563,light:'#4cf9b7',stone:'#666746',edge:'#c2b980',shade:'#19251c',
  shape:'M324 895V488Q363 392 482 385L512 416L542 385Q661 392 700 488V895Z'},
 {sill:872,width:302,hinge:330,lip:218,lamp:646,light:'#59e8ff',stone:'#7893ab',edge:'#ebfaff',shade:'#223955',
  shape:'M330 886V558Q364 450 489 404L512 435L535 404Q660 450 694 558V886Z'},
 {sill:915,width:296,hinge:312,lip:218,lamp:560,light:'#ff422d',stone:'#655561',edge:'#d6bb98',shade:'#211823',
  shape:'M312 925V578C317 464 399 389 485 350L512 385L539 350C625 389 707 464 712 578V925Z'},
 {sill:855,width:289,hinge:307,lip:200,lamp:605,light:'#ffb340',stone:'#5b5263',edge:'#bba5bf',shade:'#1b1727',
  shape:'M307 864V498Q356 401 492 385L512 402L532 385Q668 401 717 498V864Z'},
 {sill:893,width:308,hinge:336,lip:233,lamp:614,light:'#ff4c0e',stone:'#564141',edge:'#be8b70',shade:'#241219',
  shape:'M336 901V553Q354 447 493 407L512 425L531 407Q670 447 688 553V901Z'}
];
function halo(c,x,y,w,h,col,strength){
 c.save();c.translate(x,y);c.scale(w,h);
 const g=c.createRadialGradient(0,0,0,0,0,1);
 g.addColorStop(0,col);g.addColorStop(.5,col+'98');g.addColorStop(1,col+'00');
 c.fillStyle=g;c.globalAlpha*=strength;c.fillRect(-1,-1,2,2);c.restore();
}
const left=-480,top=-328,bw=960,bh=520;
function build(map,surface,art,gate,def){
 const n=map.floor,castle=n===5,jungle=n===3,snow=n===4,lava=n===7;
 const anchor=surface.project(gate);
 function ground(dx,dy){
  const a=surface.project({x:gate.x+dx,y:gate.y+dy});
  return {x:a.x-anchor.x,y:a.y-anchor.y};
 }
 // Each step follows the projected walk line, even on an uphill bend.
 const foot=ground(0,148),end=foot.y,steps=castle?7:6;
 const scale=def.width/1024,half=(512-def.hinge)*scale;
 const cut=new Path2D(def.shape),frame=new Path2D(def.shape);frame.rect(0,0,1024,1024);
 let seed=n*5557+43;
 const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
 function layer(x,y,w,h){
  const canvas=document.createElement('canvas');canvas.width=w*1.5;canvas.height=h*1.5;
  const c=canvas.getContext('2d');c.setTransform(1.5,0,0,1.5,-x*1.5,-y*1.5);
  return c;
 }
 let c=layer(left,top,bw,bh);
 const base=c.canvas;
 const {stone,edge,shade,light}=def;
 function artAt(key,x,y,w,h=w,mirror=false,dark=0){
  const im=art[key];if(!im?.width)return;
  c.save();c.translate(x,y);if(mirror)c.scale(-1,1);
  if(dark)c.filter='brightness('+(1-dark)+')';
  c.drawImage(im,-w*.5,-h*.93,w,h);c.restore();
 }
 function poly(color,points,stroke){
  c.beginPath();c.moveTo(...points[0]);
  for(let k=1;k<points.length;k++)c.lineTo(...points[k]);
  c.closePath();c.fillStyle=color;c.fill();
  if(stroke){c.lineWidth=.75;c.strokeStyle=stroke;c.stroke()}
 }
 function line(col,x,y,u,v,w=1){
  c.lineWidth=w;c.strokeStyle=col;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();
 }
 function slab(x,y,w,h,front,wear=1){
  const j=()=>rand()*wear;
  const l=x-w/2,r=x+w/2,b=y+h;
  const lt=l+j()*2,rt=r-j()*2;
  const g=c.createLinearGradient(0,b,0,b+front);
  g.addColorStop(0,stone);g.addColorStop(.25,shade);g.addColorStop(1,'#100d15');
  poly(g,[[l,b-1],[r,b-1],[r-j(),b+front],[l+j(),b+front]],shade);
  const tone=c.createLinearGradient(l,y,r,b);
  tone.addColorStop(0,stone);tone.addColorStop(.46,edge);tone.addColorStop(1,stone);
  poly(tone,[[lt,y],[rt,y],[r,b-1],[r-j(),b],[l+j(),b],[l,b-2]],shade);
  c.save();c.clip();
  c.fillStyle=stone;c.globalAlpha=.43+rand()*.18;c.fillRect(l,y-1,w,h+2);
  c.globalAlpha=.4;c.globalCompositeOperation='multiply';
  c.drawImage(art.floor,rand()*art.floor.width*.54,rand()*art.floor.height*.52,art.floor.width*.31,art.floor.height*.26,l,y-1,w,h+2);
  c.restore();
  line(edge+'ca',lt,b-.7,rt-1,b-.7,.8);
  line('#00000070',l,b+front,r,b+front,1.45);
  if(w>22&&rand()<.57){
   const a=l+rand()*(w-9)+4;line(shade+'99',a,b,a+2,b-h*.4,.85);line(shade+'75',a+2,b-h*.4,a-1,b-h*.78,.5);
  }
 }
 function masonry(x,y,w,h){
  const l=x-w/2;
  c.fillStyle='#352b37';c.fillRect(l,y,w,h);
  c.save();c.globalAlpha=.87;
  const im=art.floor;
  c.drawImage(im,rand()*im.width*.55,rand()*im.height*.65,im.width*.28,im.height*.26,l,y,w,h);
  c.restore();
  c.fillStyle=rand()>.45?'#170b1f37':'#30223826';c.fillRect(l,y,w,h);
  line('#c3af9b75',l,y+1,l+w,y+1,.7);
  line('#17121bea',l,y+h,l+w,y+h,1);
  line('#211727',l,y,l,y+h,1);
  line('#c6b9a540',l+1,y+1,l+1,y+h);
 }
 function tower(x,y,outer){
  const h=outer?110:148,w=outer?41:48;
  halo(c,x,y+3,64,17,shade,.95);
  for(let j=0;j<8;j++)masonry(x,y-h+j*h/8,w,h/8);
  const rim=c.createLinearGradient(x-w*.5,0,x+w*.5,0);
  rim.addColorStop(0,'#17101cec');rim.addColorStop(.2,'#15111a77');
  rim.addColorStop(.29,'#ffd5b326');rim.addColorStop(.78,'#07051044');rim.addColorStop(1,'#03020ae0');
  c.fillStyle=rim;c.fillRect(x-w*.5,y-h,w,h);
  for(const dx of [-w*.27,w*.27])line('#ddbe9185',x+dx,y-h,x+dx,y,1.2);
  slab(x,y-4,w+8,5,9,.42);
  slab(x,y-h-6,w+7,7,6,.3);
  if(!outer)artAt('castle-armor-statue',x,y-h,98,98);
  else artAt('castle-lamp',x,y-h+6,85,84);
  halo(c,x,y-h*.6,39,43,'#ff4321',.22);
  artAt('castle-candles',x,y-h*.52,36,38);
 }
 halo(c,0,-42,378,149,'#08090d',.82);
 // Buttresses are seated along the crest at different elevations, with loose talus
 // at their feet. The outer ends dissolve back into the map's native wall props.
 const rock=['','rock','rock','rock','snow-rock','rock','rock','lava-rock'][n];
 for(const side of [-1,1]){
  if(castle){
   // Continuous ashlar courses, with buttresses covering the changes in height.
   for(let bay=0;bay<2;bay++){
    const center=bay?303:168,p=ground(side*center,26),high=bay?90:119;
    const r=16,top=p.y-high,width=150,count=bay?6:8;
    c.save();c.beginPath();c.rect(p.x-width/2,top,width,count*r);c.clip();
    for(let j=0;j<count;j++){
     for(let dx=-96;dx<122;dx+=40)masonry(p.x+dx+(j%2)*20,top+j*r,40,r);
    }
    const lightfall=c.createLinearGradient(0,top,0,top+count*r);
    lightfall.addColorStop(0,'#0a0111cb');lightfall.addColorStop(.21,'#4117362b');lightfall.addColorStop(.67,'#08071555');lightfall.addColorStop(1,'#150b1dda');
    c.fillStyle=lightfall;c.fillRect(p.x-width/2,top,width,count*r);c.restore();
    slab(p.x,top-9,width+1,10,6,.4);
    for(let j=-2;j<3;j++){
     const x=p.x+j*30;
     masonry(x,top-22,19,14);slab(x,top-25,22,4,3,.25);
    }
   }
   for(const dx of [372,238,111]){
    const p=ground(side*dx,42);tower(p.x,p.y+6,dx===372);
   }
  }else for(const [i,dist] of [337,267,193,118].entries()){
   const p=ground(side*dist,16),x=p.x,y=p.y+12;
   halo(c,x,y,118,30,shade,.85);
   {
    const w=151+i*21+rand()*30,h=144+i*41+rand()*20;
    if(jungle)artAt('tree-'+(side>0?1:3),x,y-6,w*1.26,h*1.12,side>0,.16);
    if(n===2){
     artAt(rock,x,y-20,w*1.15,h*1.3,side>0,.38);
     if(i===2)artAt('support',x,y-29,163,234,side<0,.18);
    }else{
     if(snow&&i===1)artAt('snow-tree',x-25*side,y-14,205,266,side<0,.1);
     artAt(rock,x,y,w,h,side>0,.19+rand()*.16);
    }
    if(n===1||n===6)artAt('stalagmites',x+side*20,y,118,142+rand()*72,side<0,.17);
    if(jungle)artAt(i%2?'bush-1':'bush-2',x,y+4,w*.92,129,side>0,.03);
   }
  }
  const p=ground(side*198,49);
  if(n===1||n===6)artAt(n===1?'ore-cyan':'ore-violet',p.x,p.y,146,141,side<0);
  if(lava)halo(c,p.x,p.y-38,125,68,light,.29);
 }
 // Keep the actual passable corridor visible if the tall part fades for a
 // crossing actor. This cutout stays under the leaves and the reveal lining.
 c.save();c.globalCompositeOperation='destination-out';
 c.scale(scale,scale);c.translate(-512,-def.sill);
 c.fill(cut);
 c.restore();
 // Carved landing and staircase, with worn surfaces and contact shadows.
 halo(c,foot.x*.45,end*.5,166,end*.82,'#070709',.93);
 const landing=def.width*.41;
 slab(0,-10,landing*2,25,8,1.3);
 const stairY=i=>18+(end-18)*i/steps;
 const stairX=i=>ground(0,148*i/steps).x;
 for(let i=0;i<steps;i++){
  const y=stairY(i),gap=stairY(i+1)-y;
  const x=stairX(i+1),w=half+6+16*i/steps;
  const h=gap*.62;
  for(const side of [-1,1]){
   const bx=x+side*(w+9);
   slab(bx,y-2,19,h+1,gap*.42+2,.65);
  }
  const count=3+i%2;
  for(let j=0;j<count;j++)slab(x-w+(j+.5)*2*w/count,y,2*w/count,h,gap-h+1,castle?.35:1.15);
  if(castle){
   const width=29+i;
   c.fillStyle='#75152b';c.fillRect(x-width,y,width*2,gap);
   c.fillStyle='#35091e';c.fillRect(x-width,y+h,width*2,gap-h);
   for(const side of [-1,1])line('#c59b53',x+side*(width-3),y,x+side*(width-3),y+gap,1.2);
  }
  if(snow){
   for(const side of [-1,1])halo(c,x+side*w,y+3,22,7,'#edfaff',.87);
  }
 }
 for(const side of [-1,1]){
  const p=ground(side*173,60);
  const bx=foot.x+side*(half+31);
  if(castle){
   halo(c,p.x,p.y,62,16,'#120a14',.9);
   slab(p.x,p.y-6,61,9,6);
   artAt('castle-vampire-statue',p.x,p.y-2,152,165,side>0);
  }
  if(n===2||castle){
   slab(bx,end-10,29,9,5);
   slab(bx,end-34,21,7,20);
   slab(bx,end-39,26,9,6);
  }
  halo(c,bx,end-4,48,10,'#130e16',.62);
  for(let i=0;i<19;i++){
   const f=rand(),x=bx+side*(rand()*43-7),y=end-9+rand()*14;
   const size=1+f*f*4;
   halo(c,x,y+1,size*2,size*.9,'#110c12',.68);
   poly(stone,[[x-size,y],[x-size*.4,y-size*.6],[x+size*.5,y-size*.8],[x+size,y],[x,y+size*.35]]);
   line(edge+'99',x-size*.45,y-size*.55,x+size*.47,y-size*.71,.65);
  }
 }
 c=layer(-226,-170,452,328);
 const front=c.canvas;
 for(const side of [-1,1]){
  const x=side*(landing-12);
  halo(c,x,9,44,13,'#0e0b15',.83);
  if(!castle){
   for(let i=0;i<4;i++){
    const t=i/3;
    const w=100-46*t+rand()*17;
    const ax=side*(156-48*t)+foot.x*t,ay=18+(end-25)*t;
    halo(c,ax,ay-5,w*.48,w*.13,'#130916',.85);
    artAt(rock,ax,ay,w,w*(.67+.31*rand()),side<0,.02+.16*rand());
    if(jungle)artAt(i%2?'bush-1':'bush-2',ax-side*4,ay+4,w*.93,w*.73,side<0);
   }
   if(n===1||n===6)artAt(n===1?'ore-violet':'ore-gold',side*111,39,65,79,side>0);
  }
  if(jungle)artAt('bush-2',side*136,12,116,133,side>0);
  if(lava)halo(c,x,4,55,32,'#ff4411',.25);
 }
 // The inner vault uses the local rock texture and increasingly small arches,
 // with a few warm/cold light sources leading the eye into the passage.
 c=layer(-half-1,-183,(Math.ceil(half)+1)*2,188);
 const vault=c.canvas;
 c.save();c.scale(scale,scale);c.translate(-512,-def.sill);
 const sill=def.sill;
 c.fillStyle='#0a0a11';c.fillRect(0,0,1024,1024);
 function archway(x,y,r,h){
  c.beginPath();c.moveTo(x-r,y);c.lineTo(x-r,y-h);
  c.bezierCurveTo(x-r,y-h-r*1.27,x+r,y-h-r*1.27,x+r,y-h);
  c.lineTo(x+r,y);c.closePath();
 }
 for(const t of [1,.72,.51,.35,.24]){
  const r=245*t,baseY=sill-201*(1-t);
  archway(512,baseY,r,308*t);
  c.fillStyle=stone;c.fill();
  c.save();c.clip();
  c.drawImage(art.floor,512-r,baseY-560*t,r*2,560*t);
  c.fillStyle='#080815bc';c.fillRect(512-r,baseY-560*t,r*2,560*t);
  for(const side of [-1,1]){
   const x=512+side*r*.82;
   line(shade,x,baseY,x,baseY-306*t,28*t);
   line(edge+'68',x+side*9*t,baseY,x+side*9*t,baseY-299*t,3*t);
   for(let i=1;i<=6;i++)line('#070710ef',x-27*t,baseY-i*50*t,x+27*t,baseY-i*50*t,2.5*t);
  }
  halo(c,512,baseY-195*t,r,310*t,light,.07+.11*(1-t));
  c.restore();c.strokeStyle='#070715';c.lineWidth=t*21;c.stroke();
  archway(512,baseY,r*.955,308*t);c.strokeStyle=edge+'55';c.lineWidth=4*t;c.stroke();
 }
 halo(c,512,sill-184,88,128,light,.32);
 c.save();c.beginPath();c.moveTo(462,sill-166);c.lineTo(562,sill-166);c.lineTo(775,sill);c.lineTo(249,sill);c.closePath();c.clip();
 for(let j=0;j<9;j++){
  const t=j/9,y=sill-166+166*t*t,gap=166*(2*j+1)/81;
  slab(512,y,542,gap*.61,gap*.39+.7,4);
  for(const side of [-1,1])line(shade+'b0',512+side*(30+t*t*102),y,512+side*(30+(t+.111)**2*102),y+gap,1.3);
 }
 const dim=c.createLinearGradient(0,sill-166,0,sill);
 dim.addColorStop(0,'#020415ec');dim.addColorStop(.6,'#09071779');dim.addColorStop(1,shade+'40');
 c.fillStyle=dim;c.fillRect(0,sill-166,1024,175);
 c.restore();
 for(const side of [-1,1])for(const t of [.45,.8]){
  const x=512+side*189*t,y=sill-204;
  halo(c,x,y,90*t,130*t,light,.48);
  halo(c,x,y,16*t,42*t,light,.99);
  halo(c,x,y+4,7*t,18*t,'#fff3c4',1);
 }
 c.restore();
 return {base,front,vault,half,scale,cut,frame,def,gate,openedAt:null};
}
// Local image coordinates keep the shape of each opening independent of zoom.
function arch(c,door,b,amount,time){
 const {def,scale,cut,frame}=b;
 const {sill,light}=def;
 c.save();c.scale(scale,scale);c.translate(-512,-sill);
 if(amount>0){
  c.save();c.clip(cut);
  c.drawImage(b.vault,512-(b.half+1)/scale,sill-183/scale,b.vault.width/1.5/scale,188/scale);
  for(const side of [-1,1]){
   // Perspective-projected strips swing about fixed hinges into the room.
   const width=512-def.hinge,angle=amount*1.535;
   const hinge=512+side*width;
   const span=width*(1-Math.cos(angle))*.18;
   const steps=amount===1?5:17;
   for(let i=0;i<steps;i++){
    const a=i/steps,t=(i+1)/steps;
    const z=1/(1+.35*Math.sin(angle)*a);
    const x=hinge-side*(width*Math.cos(angle)+span)*a*z;
    const x2=hinge-side*(width*Math.cos(angle)+span)*t/(1+.35*Math.sin(angle)*t);
    const dx=Math.min(x,x2),dy=(sill-228)*(1-z),dw=Math.abs(x-x2)+1;
    c.drawImage(door,hinge-side*width*(side<0?a:t),0,width/steps,1024,dx,dy,dw,1024*z);
    c.fillStyle='rgba(4,3,12,'+(.56*amount*(a+.43))+')';c.fillRect(dx,dy,dw,1024*z);
   }
  }
  c.restore();
  c.clip(frame,'evenodd');
 }
 c.drawImage(door,0,0,1024,1024);
 c.restore();
 c.save();c.globalCompositeOperation='lighter';
 const flicker=motion?.matches ? 1 : .92+.05*Math.sin(6*time)+.035*Math.cos(11*time);
 for(const sign of [-1,1]){
  const x=sign*(512-def.lip)*scale,y=(def.lamp-sill)*scale;
  halo(c,x,y,41,48,light,.24*flicker);
  halo(c,x,y,12,16,light,.35*flicker);
  halo(c,x*.93,10,52,19,light,.17*flicker);
 }
 c.restore();
}
function draw(c,q,s,map,surface,art,isOpen,time,position){
 const door=art.bossDoor||art.door,def=gates[map.floor];
 if(!door?.width||!art.floor?.width||!def)return;
 let b=cache.get(map);
 const total=Object.keys(art).length;
 if(!b||b.door!==door||b.total!==total){
  const gate=map.rooms.find(r=>r.bossEntrance).gate;
  const previous=b;
  b=build(map,surface,art,gate,def);b.door=door;b.total=total;b.openedAt=previous?.openedAt??(isOpen?-Infinity:null);
  cache.set(map,b);
 }
 if(!isOpen)b.openedAt=null;
 else if(b.openedAt===null)b.openedAt=time;
 const amount=!isOpen?0:motion?.matches?1:smooth((time-b.openedAt)/.52);
 const relativeY=(position.y-b.gate.y)*map.flatten;
 // Fade the high foreground pieces when the camera walks through the arch.
 const behind=isOpen?smooth((49-relativeY)/100):0;
 const alpha=1-.87*behind;
 c.save();c.translate(q.x,q.y);c.scale(s,s);
 c.drawImage(b.base,left,top,bw,bh);
 c.save();c.globalAlpha*=alpha;
 arch(c,door,b,amount,time);
 c.restore();
 c.drawImage(b.front,-226,-170,452,328);
 c.restore();
}
// On short landscape screens, make room for the crest before reaching the door.
function anchor(map,focus,h,base,s){
 if(h>=640)return base;
 const g=map.rooms.find(r=>r.bossEntrance).gate;
 const y=(focus.y-g.y)*map.flatten;
 const near=smooth((445-Math.abs(focus.x-g.x))/290)*smooth((372-y)/215)*smooth((y+145)/161);
 return base+Math.max(0,Math.min(h*.745,386*s)-base)*near*smooth((640-h)/110);
}
scope.CavernGate={draw,anchor};
})(window);
