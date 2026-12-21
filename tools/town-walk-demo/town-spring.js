'use strict';
// Capital hot springs. Physics stays in unprojected town units. Only the
// cached ground painting and the animation below use flattened Y coordinates.
window.TownSpring=(()=>{
 const {abs,sin,cos,PI,sqrt,hypot,floor,min,max}=Math,TAU=2*PI;
 const sat=n=>min(1,max(n,0)),mix=(a,b,t)=>a+(b-a)*t;
 function smooth(u){u=sat(u);return u*u*(3-2*u)}
 function polygon(g,pts,color,line=0){
  g.beginPath();g.moveTo(pts[0][0],pts[0][1]);
  for(let i=1;i<pts.length;i++)g.lineTo(pts[i][0],pts[i][1]);
  if(line){g.strokeStyle=color;g.lineWidth=line;g.stroke()}
  else{g.closePath();g.fillStyle=color;g.fill()}
 }
 function oval(g,x,y,a,b,color,rot=0){
  g.beginPath();g.ellipse(x,y,a,b,rot,0,TAU);g.fillStyle=color;g.fill();
 }
 function ramp(g,x,y,w,h,...stops){
  const grad=g.createLinearGradient(x,y,x+w,y+h);
  stops.forEach((s,i)=>grad.addColorStop(i/(stops.length-1),s));return grad;
 }
 function halo(g,x,y,w,h,color){
  g.save();g.translate(x,y);g.scale(w,h);
  const glass=g.createRadialGradient(0,0,.05,0,0,1);
  glass.addColorStop(0,color);glass.addColorStop(1,'transparent');
  g.fillStyle=glass;g.fillRect(-1,-1,2,2);g.restore();
 }
 function create(country,F=.64){
  const x=1125,y=1400,rx=347,ry=228,iy=85,ix=110,outer=ry*F,inner=iy*F;
  const frost=country==='blue',rust=country==='red';
  const still=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  // A gently sloping bottom, with an exposed landing and a dry timber deck.
  // The same shoreline ellipse defines the rock skirt and the first wet step.
  function depth(X,Y){
   const dx=abs(X-x),dy=Y-y;
   if(dx>=rx||abs(dy)>=ry)return 0;
   const shore=1-hypot(dx/rx,dy/ry);
   if(shore<=0)return 0;
   const island=hypot(dx/ix,dy/iy)-1;
   if(island<=0||dy>=60&&dx<=54)return 0;
   const bridge=hypot(max(0,dx-54),max(0,60-dy));
   return smooth(shore/.30)*smooth(island/.54)*smooth(bridge/26);
  }
  function contains(X,Y){
   return ((X-x)/(rx+51))**2+((Y-y)/(ry+53))**2<=1;
  }
  // Low bank stones are step-through scenery. No invisible rim around the bath.
  const blocked=()=>false;
  let seed=927361;
  function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const noise=Float32Array.from({length:16384},rnd);
  function n(a,b){
   const i=floor(a),j=floor(b),k=i+j*251,u=smooth(a-i),v=smooth(b-j);
   return mix(mix(noise[k&16383],noise[(k+1)&16383],u),
    mix(noise[(k+251)&16383],noise[(k+252)&16383],u),v);
  }
  const deep=frost?[18,67,109]:rust?[13,72,77]:[6,75,82];
  const waterColor=frost?[42,157,196]:rust?[37,154,147]:[18,161,158];
  const sand=frost?[177,231,233]:rust?[223,205,148]:[173,222,180];
  const reeds=frost?['#325560','#457579','#88aca6','#e8ffff']:rust?
   ['#4e4021','#816322','#b18b32','#d7b266']:['#164733','#386321','#76a738','#bbce66'];
  const stoneColors=frost?['#eef9ff','#b9cbd7','#748a9b','#2a3d51']:
   rust?['#f2ce94','#bc966c','#89675c','#443133']:['#eadbbe','#afa891','#74766c','#3d423d'];
  // Baked bathymetry, marble-veined mineral shelves and refracted caustics.
  function bottom(g,ox,oy){
   const w=2*rx,h=2*Math.ceil(outer),pixels=g.createImageData(w,h),data=pixels.data;
   for(let j=0;j<h;j++){
    for(let i=0;i<w;i++){
     const u=i-rx,v=j-h/2,r=sqrt((u/rx)**2+(v/outer)**2);
     if(r>1.003)continue;
     const k=4*(j*w+i);
     const low=n(u*.013,v*.021),mid=n(u*.032,v*.1),grain=n(u*.118,v*.48);
     const shelf=smooth((r-.67+.105*(low-.5))/.37);
     const a=u+low*22+mid*13,b=v+mid*4+grain*1.4+low*11;
     const folds=n(.044*a,.09*b),chop=n(b*.22,a*.018);
     const thread=sat(1-abs(folds-.47)*17);
     const sparkle=thread*thread*(.22+chop)*(.35+shelf)*53;
     const sun=sat(.22+low*.58+mid*.17+sin(u*.017)*.115);
     const shade=1-.26*smooth((r-.93)*15)-.3*sat((-v-50)*.016);
     const luma=(rnd()-.5)*(6+13*shelf)+(chop-.45)*30+(grain-.5)*22+
       sparkle+sat((chop+grain*.16-.92)*9)*68;
     for(let m=0;m<3;m++){
      const col=mix(mix(deep[m],waterColor[m],sun),sand[m],shelf*.93);
      data[k+m]=(col+luma)*shade;
     }
     data[k+3]=255*sat((1.003-r)*164);
    }
   }
   g.putImageData(pixels,ox-rx,oy-h/2);
  }
  function stone(g,X,Y,r,tone){
   const h=r*(.48+rnd()*.30),sx=X+r*.15,sy=Y+h*.10;
   halo(g,sx+2,sy+1,r*1.75,h*1.5,'#0d1926de');
   const p=[];
   for(let j=0;j<10;j++){
    const a=j*TAU/10,d=.78+rnd()*.24;
    p.push([X+r*d*cos(a),Y+h*d*sin(a)]);
   }
   const hue=frost?213:rust?26:49;
   polygon(g,p,ramp(g,X,Y-h,r*.33,h*1.9,stoneColors[0],
    'hsl('+hue+' 13% '+(tone+12)+'%)','hsl('+hue+' 12% '+(tone-12)+'%)','#222c30'));
   polygon(g,[p[5],p[6],p[7],p[8],p[9],[X+r*.18,Y-h*.13]],frost?'#eefaffeb':'#ffefb648');
   polygon(g,[p[6],p[7],p[8]],'#fffcdf9e',.8);
   polygon(g,[p[0],p[2],[X+r*.37,Y-h*.12],p[9]],'#2233304b');
   for(let j=0;j<r*1.7;j++){
    g.fillStyle=rnd()<.6?'#13242832':'#fff8c943';
    g.fillRect(X+(rnd()-.5)*r*1.34,Y+(rnd()-.5)*h*1.1,rnd()*2+.5,.9);
   }
  }
  function iris(g,X,Y,r){
   halo(g,X,Y,r,r*.56,'#081c10ad');
   for(let j=0;j<21;j++){
    const dx=(rnd()-.5)*r*1.65,dy=-r*(.24+rnd()*.73),w=(.05+rnd()*.1)*r;
    const u=X+dx,v=Y+dy;
    g.beginPath();g.moveTo(X,Y);
    g.quadraticCurveTo(X+dx*.16-w,Y+dy*.84,u,v);
    g.quadraticCurveTo(X+dx*.55+w,Y+dy*.66,X,Y);
    g.fillStyle=reeds[j%4];g.fill();
    polygon(g,[[X+dx*.19,Y+dy*.38],[u,v]],'#ffffbd47',.63);
   }
   if(r>11&&rnd()>.42){
    for(let j=0;j<4;j++){
     const a=X+r*(rnd()-.5),b=Y-r*(.45+rnd()*.63);
     oval(g,a,b,2,3.2,rust?'#f27542':frost?'#b990e2':'#f2caca',-.24);
     oval(g,a-.5,b-1,1,1.9,'#fffabe');
    }
   }
  }
  function bank(g){
   const beds=[];
   for(let i=0;i<1360;i++){
    const a=rnd()*TAU,dx=cos(a),dy=sin(a);
    if(abs(dy)<.24||dy>0&&abs(dx)<.193)continue;
    const bump=2+5*cos(8*a)+3*sin(19*a),j=rnd()*20-10+bump;
    const X=dx*(rx+j*1.25),Y=dy*(outer+j*.64);
    const r=1+rnd()**4*11;
    halo(g,X,Y,32,13,frost?'#a0bee159':'#2d372759');
    beds.push([X,Y,r,35+24*rnd()]);
   }
   for(let i=0;i<85;i++){
    const a=i/85*TAU,dx=cos(a),dy=sin(a);
    if(abs(dy)<.26||dy>0&&abs(dx)<.23)continue;
    const r=9+rnd()*17;
    beds.push([(rx+6*sin(a*15))*dx,(outer+4)*dy,r,38+20*rnd()]);
   }
   beds.sort((a,b)=>a[1]-b[1]);
   for(const item of beds){
    const [X,Y,r]=item;
    if(rnd()<.21)iris(g,X,Y,r*1.9);
    else stone(g,...item);
   }
  }
  // The side stairs curve with the bank. Successive steps disappear into the pool.
  function stair(g,side){
   g.save();g.scale(side,1);
   for(let k=6;k>=-1;k--){
    const a=rx-13*k,b=outer-6*k;
    for(let j=-3;j<3;j++){
     const pts=[];
     for(const [i,off] of [[0,0],[1,0],[1,13],[0,13]]){
      const t=(j+i)*.088;
      pts.push([(a-off)*cos(t),b*sin(t)]);
     }
     g.globalAlpha=k>0?sat(1-k*.141):1;
     polygon(g,pts,ramp(g,a-13,0,13,0,stoneColors[2],stoneColors[1],stoneColors[0]));
     polygon(g,[...pts,pts[0]],'#273943a8',.9);
     polygon(g,[pts[0],pts[1]],'#fff3ccbb',1);
    }
   }
   g.globalAlpha=1;
   for(const f of [-1,1]){
    for(let k=0;k<6;k++)stone(g,rx-k*7,39*f+rnd()*5,5+rnd()*8,49);
    iris(g,rx-14,43*f,17);
   }
   g.restore();
  }
  function gold(g,a,w){
   return ramp(g,a,0,w,0,'#735126','#e2ae4c','#fff4b2','#c68831','#633416');
  }
  function landing(g){
   halo(g,15,10,158,87,'#051f27');
   for(let k=0;k<36;k++){
    const a=k/36*TAU;
    if(sin(a)>.79)continue;
    const X=cos(a)*111,Y=sin(a)*inner;
    stone(g,X,Y,9+rnd()*8,39+rnd()*8);
    if(k%4===0)iris(g,X,Y,12);
   }
   oval(g,0,1,ix,inner,'#28363b');
   for(let k=0;k<24;k++){
    const pts=[];
    for(const [n,r] of [[0,1],[.5,1],[1,1],[1,.84],[0,.84]]){
     const angle=(n+k)*TAU/24;
     pts.push([ix*r*cos(angle),inner*r*sin(angle)-5]);
    }
    polygon(g,pts,ramp(g,0,-inner,0,inner*2,stoneColors[2],stoneColors[0],stoneColors[1]));
    polygon(g,[...pts,pts[0]],'#725947aa',1);
   }
   oval(g,0,-5,94,inner*.85,'#e8bb68');
   oval(g,0,-5,91,inner*.81,ramp(g,0,-inner,0,inner*2,stoneColors[3],stoneColors[2],stoneColors[1]));
   for(let i=0;i<12;i++){
    const a=i*TAU/12;
    polygon(g,[[0,-5],[90*cos(a),inner*.8*sin(a)-5]],'#59442352',1);
   }
   oval(g,0,-5,41,inner*.34,'#b1945f');oval(g,0,-5,39,inner*.31,'#4c6962');
  }
  function bridge(g){
   const y0=60*F,y1=250*F,len=y1-y0;
   const yAt=u=>y0+len*u-sin(PI*u)*9;
   g.fillStyle=ramp(g,53,0,32,0,'#021e21d7','#0d282400');
   g.fillRect(53,y0,32,len-15);
   g.fillStyle='#241916';g.fillRect(-59,y0,118,len+2);
   for(let i=0;i<15;i++){
    const y=yAt(i/15),h=yAt((i+1)/15)-y;
    const light=39+10*sin(i*.24)+6*rnd();
    g.fillStyle=ramp(g,0,y,0,h,'#ecc188','hsl('+(rust?20:29)+' 45% '+light+'%)','#673b21');
    g.fillRect(-55,y,110,h-.97);
    for(let j=0;j<48;j++){
     const x=rnd()*97-53,v=y+rnd()*h;
     polygon(g,[[x,v],[x+4,v-.33],[x+9,v+.04]],rnd()<.48?'#fffad835':'#42200b70',.55);
    }
    for(const d of [-1,1]){
     oval(g,d*43,y+h*.45,1.5,1.2,'#382316');
     oval(g,d*43-.5,y+h*.45-.38,.66,.5,'#c09f5b');
    }
   }
   for(const d of [-1,1]){
    const x=d*55;
    g.fillStyle=ramp(g,x-6,0,11,0,'#593018','#aa6437','#6d391f','#382219');
    g.fillRect(x-6,y0-9,12,len+10);
    g.fillStyle='#eebd67';g.fillRect(x-4,y0-8,1.4,len+8);
    for(let i=0;i<=4;i++){
     const lamp=i===4||i===0,x0=x-5,y=yAt(i/4);
     halo(g,x+4,y,12,7,'#140f12c9');
     g.fillStyle=gold(g,x0,10);g.fillRect(x0,y-21,10,23);
     for(const v of [-20,-16,-4,0]){
      g.fillStyle='#392021';g.fillRect(x-7,y+v,14,3);
      g.fillStyle=gold(g,x-7,14);g.fillRect(x-7,y+v-1,14,2);
     }
     if(lamp){
      g.fillStyle='#4e2711';g.fillRect(x-6,y-35,12,15);
      g.fillStyle='#ffce6a';g.fillRect(x-4,y-34,8,12);
      g.fillStyle='#fff8b8';g.fillRect(x-2,y-33,4,9);
      polygon(g,[[x-10,y-34],[x,y-45],[x+10,y-34]],gold(g,x-10,20));
      polygon(g,[[x-10,y-34],[x+10,y-34]],'#3d2715',2);
      halo(g,x,y-29,28,26,'#ffbb2e7c');
     }else oval(g,x,y-22,4,5,gold(g,x-4,8));
    }
   }
  }
  const pads=[];
  for(const angle of [.36,.87,2.04,2.54,3.66,4.15,5.32,5.81]){
   for(let i=0;i<7;i++){
    const a=angle+(rnd()-.5)*.28,r=.74+.18*rnd();
    pads.push([cos(a)*rx*r,sin(a)*outer*r,4+rnd()*10,rnd()*TAU,i===0]);
   }
  }
  function lotus(g,X,Y,size,angle,bloom){
   g.save();g.translate(X,Y);g.scale(size,size*.55);g.rotate(angle);
   oval(g,.13,.23,1,1,'#05242990');
   g.beginPath();g.moveTo(0,0);g.arc(0,0,1,.19,TAU-.14);g.closePath();
   g.fillStyle=ramp(g,-1,-1,1.7,2,'#d9e78f','#6c9e41','#215844');g.fill();
   for(let k=.4;k<TAU-.14;k+=.68)polygon(g,[[0,0],[.93*cos(k),.93*sin(k)]],'#cded8b85',.037);
   g.restore();
   if(!bloom)return;
   halo(g,X,Y-4,14,9,'#ffd3b0c4');
   for(let i=0;i<9;i++){
    const a=i*TAU/9;
    oval(g,X+4*cos(a),Y-3+sin(a)*2,5.4,2.3,i%2?'#ec87ad':'#ffc5d2',a);
   }
   for(let j=0;j<5;j++)oval(g,X+(j-2)*1.6,Y-6,1.9,4.8,'#ffefdc',(j-2)*.35);
   oval(g,X,Y-4,2.8,1.5,'#ffb623');
  }
  let cache;
  function paint(g){
   const ox=416,oy=228;
   if(!cache){
    cache=document.createElement('canvas');cache.width=ox*2;cache.height=oy*2;
    const pen=cache.getContext('2d');
    bottom(pen,ox,oy);
    pen.translate(ox,oy);
    bank(pen);
    stair(pen,-1);stair(pen,1);
    landing(pen);bridge(pen);
    for(const pad of pads)lotus(pen,...pad);
   }
   g.drawImage(cache,x-ox,y*F-oy);
  }
  // Gently beating paired fins and a flexible tail follow the tangent of each orbit.
  function koi(c,t,i){
   const side=i<3?-1:1;
   const q=t*(.34+.04*i)+i*2.27;
   const X=side*(209+53*cos(q)+11*cos(q*2+i)),Y=58*sin(q)+12*sin(q*1.73+i);
   const heading=Math.atan2(58*cos(q)+20.76*cos(q*1.73+i),side*(-53*sin(q)-22*sin(q*2+i)));
   const a=t*6.5+i,sweep=sin(a)*2.9;
   c.save();c.translate(X,Y);c.scale(.95,.72);c.rotate(heading);
   oval(c,-3,3,17,5.2,'#073b4377');
   const pale=i%3===1,body=pale?'#fff5d5':'#ff9c39';
   polygon(c,[[-5,0],[-20,sweep-4],[-18,sweep],[-20,sweep+5]],'#fff3ceb8');
   for(const d of [-1,1])oval(c,2,d*5,4.5,1.75,'#ffe0b7bc',d*(-.64+sin(a)*.3));
   oval(c,-7,sweep*.31,8,2.8,body,-sweep*.043);
   oval(c,2,0,9.5,4.4,body);
   oval(c,5,-.8,3.8,3.4,'#e05c26');oval(c,-2,1,3.3,2.25,pale?'#fd8b2a':'#fff4ce');
   oval(c,2,-2,5,.8,'#fffbe4d5');oval(c,9,-1.4,.8,.8,'#332415');
   c.restore();
  }
  const ripples=[];
  for(let i=0;i<600;i++){
   const X=(rnd()-.5)*rx*2,Y=(rnd()-.5)*outer*2;
   if(depth(x+X,y+Y/F)<.16)continue;
   ripples.push([X,Y,rnd()*TAU,4+rnd()*11]);
  }
  let mist;
  function water(c,sx,sy,z,t,W,H){
   if(typeof z==='function')z=z();
   const X=sx(x),Y=sy(y);
   if(z<=0||X+400*z<0||X-400*z>W||Y-186*z>H||Y+outer*z<0)return;
   if(still)t=0;
   c.save();c.translate(X,Y);c.scale(z,z);
   const base=c.globalAlpha;
   c.save();
   c.beginPath();c.ellipse(0,0,rx-12,outer-9,0,0,TAU);
   c.ellipse(0,0,ix+12,inner+7,0,0,TAU);c.clip('evenodd');
   c.beginPath();c.rect(-rx,-outer,2*rx,outer*2);c.rect(-63,40,126,outer);c.clip('evenodd');
   c.globalAlpha=.76*base;
   for(let i=0;i<6;i++)koi(c,t,i);
   c.lineCap='round';
   for(const [u,v,k,w] of ripples){
    const q=t*.84+k;
    const a=u+6*sin(q),b=v+2.3*sin(q*1.52+u*.05);
    const wave=.5+.5*sin(t*2.51+v*.17+u*.052+k);
    c.globalAlpha=base*.50*wave*wave;
    c.strokeStyle=k<1.7?'#073d46':'#e0fffd';c.lineWidth=w*.088;
    c.beginPath();c.moveTo(a-w*.5,b);
    c.quadraticCurveTo(a,b+2.4*sin(q*1.65),a+w*.5,b+.54);c.stroke();
    if(k>5.65&&wave>.82){
     c.globalAlpha=(wave-.82)*4*base;
     c.fillStyle='#fffee8';c.fillRect(a-.7,b-2.7,1.4,5.4);
    }
   }
   for(let i=0;i<12;i++){
    const f=(i*.618+t*.57)%1;
    const a=(i<6?-1:1)*(167+(i*227)%110),b=68*cos(i*2.59);
    c.globalAlpha=.52*base*(1-f);
    c.beginPath();c.ellipse(a,b,4+f*26,2+f*10,0,0,TAU);
    c.lineWidth=.87;c.strokeStyle='#d3ffef';c.stroke();
    if(f<.32)oval(c,a,b-f*10,1.4,1.7,'#ffffff');
   }
   c.restore();
   if(!mist){
    mist=document.createElement('canvas');mist.width=120;mist.height=74;
    const pen=mist.getContext('2d');
    halo(pen,54,40,54,28,'#e0fff4');
    halo(pen,84,34,33,20,'#eaffffcc');
    halo(pen,49,20,34,16,'#fffceb90');
   }
   // Vapor lifts off the two bathing bays and disperses before reaching the pavilion.
   for(let j=0;j<18;j++){
    const f=(j*.618+t*(.19+.012*(j%5)))%1;
    const a=(j%2?1:-1)*(140+(j*157)%136)+14*sin(5*f+j);
    const b=sin(j*8)*64-61*f;
    const w=64+71*f,h=24+53*f;
    c.globalAlpha=base*(frost?.29:.215)*sin(PI*f)**2;
    c.drawImage(mist,a-w*.5,b-h*.6,w,h);
   }
   c.restore();
  }
  return {x,y,rx,ry,paint,water,depth,blocked,contains};
 }
 return {create};
})();
