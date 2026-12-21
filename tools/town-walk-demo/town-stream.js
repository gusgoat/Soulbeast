'use strict';
window.TownStream=(()=>{
 const {sin,cos,min,max,floor,abs,PI}=Math,TAU=2*PI;
 const sat=n=>max(0,min(1,n)),mix=(a,b,u)=>a+(b-a)*u;
 function create(country,width=3850,F=.64){
  // Extra transparent headroom keeps tall lamps above the upper landing intact.
  const cold=country==='blue',warm=country==='red',height=332;
  const yAt=x=>2070+23*sin(x*.0052-.61)+10*sin(x*.0094+1.3)+4*cos(x*.016);
  const bridges=[[700,62],[1925,101],[3150,62]];
  function blocked(x,y){
   return abs(y-yAt(x))<=104&&!bridges.some(([bx,w])=>abs(x-bx)<=w);
  }
  const origin=2070*F-height/2,Y=x=>yAt(x)*F-origin;
  let seed=9362;
  function rnd(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
  const table=Float32Array.from({length:65536},()=>rnd());
  function N(x,y){
   const i=floor(x),j=floor(y),k=(i+j*263)&65535;
   let u=x-i,v=y-j;u=u*u*(3-2*u);v=v*v*(3-2*v);
   return mix(mix(table[k],table[(k+1)&65535],u),mix(table[(k+263)&65535],table[(k+264)&65535],u),v);
  }
  function ink(g,pts,color,thickness=0){
   g.beginPath();g.moveTo(...pts[0]);for(let i=1;i<pts.length;i++)g.lineTo(...pts[i]);
   if(thickness){g.lineWidth=thickness;g.strokeStyle=color;g.stroke()}
   else{g.closePath();g.fillStyle=color;g.fill()}
  }
  function glow(g,x,y,w,h,rgb){
   g.save();g.translate(x,y);g.scale(w,h);
   const grad=g.createRadialGradient(0,0,.03,0,0,1);
   grad.addColorStop(0,rgb);grad.addColorStop(1,'transparent');g.fillStyle=grad;
   g.fillRect(-1,-1,2,2);g.restore();
  }
  function grad(g,x,y,dx,dy,colors){
   const a=g.createLinearGradient(x,y,x+dx,y+dy);colors.forEach((col,i)=>a.addColorStop(i/(colors.length-1),col));return a;
  }
  const palettes=cold?[[18,57,99],[35,126,165],[108,200,213]]:
   warm?[[18,56,62],[31,119,115],[146,184,131]]:[[10,57,66],[15,129,130],[127,199,159]];
  // A shallow bed with folded caustics, shifting depth and reflected ridges.
  function bed(g){
   const img=g.createImageData(width,height),data=img.data;
   for(let x=0;x<width;x++){
    const mid=Y(x),span=69;
    for(let y=floor(mid-span);y<=mid+span;y++){
     const k=4*(x+y*width),s=y-mid;
     const low=N(x*.011,y*.026),rift=N(x*.047,y*.125);
     const u=x+low*17+rift*5,v=s+rift*3+low*16;
     const surf=N(u*.02,v*.29),fine=N(x*.073,y*.61);
     const shore=sat((abs(s)-19+10*rift)/48),depth=sat(shore*shore+.62*low+.18*rift-.14);
     const fold=abs(N(u*.049,v*.11)-.49);
     const light=52*(surf-.45)+26*(fine-.5)+15*(rnd()-.5)+
      55*sat(1-13*fold)*shore+82*sat(8*(surf+.19*fine-.89));
     const shade=(.45+.55*sat((63-abs(s))/12))*(s<0?.84:1);
     for(let c=0;c<3;c++){
      const [a,b,d]=palettes;
      data[k+c]=(mix(mix(a[c],b[c],sat(depth*1.45)),d[c],sat((depth-.62)*2.6))+light)*shade;
     }
     data[k+3]=255;
    }
   }
   g.putImageData(img,0,0);
  }
  function stone(g,x,y,w,h,frost=false){
   const k=.73+rnd()*.35;
   glow(g,x+2,y+2,w*1.55,h*1.2,'#04131ed1');
   const pts=[];
   for(let i=0;i<8;i++){const a=TAU*i/8,r=.77+rnd()*.25;pts.push([x+cos(a)*w*r,y+sin(a)*h*r])}
   const hue=warm?26:cold?201:53;
   ink(g,pts,grad(g,x,y-h,5,h*1.65,[frost?'#ebfbff':'hsl('+hue+' 16% '+68*k+'%)','hsl('+hue+' 12% '+39*k+'%)','#22272b']));
   ink(g,[pts[4],pts[5],pts[6],pts[7],[x+w*.1,y-h*.17]],frost?'#f8ffffdb':'#fff3c637');
   ink(g,[pts[4],pts[5],pts[6]],'#fffad384',.85);
  }
  const leaves=cold?['#39595a','#5a7878','#8ab2a5','#acd4cd']:warm?
   ['#47452a','#79692d','#97852d','#c1aa54']:['#244528','#38602b','#619136','#9fb544'];
  function tuft(g,x,y,size){
   glow(g,x+2,y,size*1.4,size*.68,'#11200bcc');
   for(let n=0;n<18;n++){
    const dx=(rnd()-.5)*1.6*size,dy=-(.1+rnd()*.85)*size;
    const px=x+dx*.66,py=y+dy*.67,r=size*(.065+.103*rnd());
    g.fillStyle=leaves[n%4];
    g.beginPath();g.ellipse(px,py,r,r*2.5,Math.atan2(dx,-dy),0,TAU);g.fill();
    ink(g,[[px,py],[px+dx*.27,py+dy*.24]],'#ecf4b36a',.75);
   }
   if(cold)glow(g,x,y-size*.65,size*.92,size*.39,'#dffaffcc');
  }
  function bank(g,side){
   const edge=x=>Y(x)+side*(65+2*sin(x*.083)+.8*sin(x*.32));
   for(let x=-18;x<width;){
    const w=16+rnd()*20,h=side<0?14:7,y=edge(x),v=edge(x+w);
    const col=warm?29:cold?211:46,l=41+rnd()*17;
    ink(g,[[x,y+6],[x+w+.6,v+6],[x+w+.6,v-h-4],[x,y-h-4]],'#282a28');
    ink(g,[[x,y+5],[x+w-.6,v+5],[x+w-.6,v-h],[x,y-h]],grad(g,x,y-h,0,h+4,['hsl('+col+' 17% '+l+'%)','#303731','#13282b']));
    ink(g,[[x-1,y-h],[x+w-1,v-h],[x+w-3,v-h-6],[x+1,y-h-6]],cold?'#d9edf0':'hsl('+col+' 18% '+(l+12)+'%)');
    ink(g,[[x,y-h],[x+w-2,v-h]],'#fff0c994',1);
    for(let i=0;i<w*.5;i++){
     const f=rnd();g.fillStyle=rnd()>.35?'#20171530':'#ffffde48';g.fillRect(x+f*w,mix(y,v,f)-h-5+rnd()*(h+8),1+rnd()*2,1);
    }
    x+=w;
   }
   for(let i=0;i<width/2.6;i++){
    const x=rnd()*width,d=rnd(),y=edge(x)+side*(rnd()*14-4);
    if(bridges.some(([b,w])=>abs(b-x)<w+19))continue;
    const r=1.4+8*rnd()**2;
    if(d>.3)stone(g,x,y,r*1.42,r*.87,cold&&rnd()>.31);
    else tuft(g,x,y+2,4+rnd()*13);
    if(d<.1){
     for(let n=0;n<6;n++)tuft(g,x+4*n,y-3+7*sin(n),7+7*rnd());
    }
   }
  }
  function post(g,x,y,lamp){
   glow(g,x+4,y+1,13,7,'#151321cc');
   g.fillStyle=grad(g,x-5,y,10,0,['#4b3020','#ae7442','#4d3327','#291d19']);
   g.fillRect(x-5,y-24,10,26);
   const gold=grad(g,x-7,y,14,0,['#71441f','#fce38d','#b47d30','#463023']);
   g.fillStyle=gold;
   for(const f of [0,-5,-20,-25])g.fillRect(x-6,y+f,12,2.3);
   if(lamp){
    g.fillStyle='#352722';g.fillRect(x-6,y-40,12,15);
    g.fillStyle='#ffe290';g.fillRect(x-4,y-39,8,12);
    g.fillStyle='#fff5b8';g.fillRect(x-2,y-37,4,9);
    ink(g,[[x-10,y-39],[x,y-49],[x+10,y-39]],gold);
    ink(g,[[x-9,y-39],[x+9,y-39]],'#392316',2);
    glow(g,x,y-33,26,23,'#ffb83270');
   }else ink(g,[[x-7,y-23],[x,y-30],[x+7,y-23]],gold);
  }
  function bridge(g,cx,w){
   const cy=Y(cx),len=96,deck=j=>cy+j-9*(1-(j/len)**2);
   const gold='#e1bb73',stoneDeck=w>75;
   g.save();g.translate(cx,0);
   g.fillStyle=grad(g,w+3,0,39,0,['#09141cd4','#0c191d00']);g.fillRect(w+3,cy-64,39,126);
   g.fillStyle='#241812';g.fillRect(-w-13,cy-len,2*w+26,len*2+3);
   const count=stoneDeck?14:19;
   for(let i=0;i<count;i++){
    const y=deck(-len+i*2*len/count),top=deck(-len+(i+1)*2*len/count);
    const h=top-y,l=31+rnd()*14+9*sin(i*PI/count);
    const tiles=stoneDeck?4:1;
    for(let j=0;j<tiles;j++){
     const x=-w-6+(2*w+12)*j/tiles,s=(2*w+12)/tiles-1;
     g.fillStyle=stoneDeck?grad(g,x,y,0,h,[cold?'#cad9df':'#c3ac81','#887c65','#695d52']):
      grad(g,x,y,0,h,['#c38e54','hsl(28 41% '+l+'%)','#704526']);
     g.fillRect(x,y,s,h-.8);
     g.fillStyle='#fff8d754';g.fillRect(x+1,y,s-1,.95);
     for(let n=0;n<s*.5;n++){
      const px=x+rnd()*s,py=y+rnd()*(h-1),dx=min(x+s-px,stoneDeck?4:26*rnd());
      ink(g,[[px,py],[px+dx/2,py-.36],[px+dx,py+.5]],rnd()>.45?'#28191346':'#fff3ba40',.57);
     }
    }
    if(!stoneDeck)for(const side of [-1,1]){
     g.fillStyle='#312219';g.beginPath();g.arc(side*(w-11),y+h*.42,1.7,0,TAU);g.fill();
    }
   }
   if(stoneDeck){
    for(const r of [37,32,24]){
     g.beginPath();g.ellipse(0,cy-9,r,r*.65,0,0,TAU);g.strokeStyle=r===32?gold:'#463828';g.lineWidth=2;g.stroke();
    }
    const points=[];
    for(let i=0;i<16;i++){
     const r=i%2?9:i%4?20:31;
     points.push([r*cos(i*PI/8),cy-9+r*.65*sin(i*PI/8)]);
    }
    ink(g,points,'#29433fac');ink(g,[...points,points[0]],gold,2);
   }
   for(const side of [-1,1]){
    const x=side*(w+8);
    for(const j of [-1,1]){
     const y=cy+j*len-5;
     for(let q=0;q<3;q++)stone(g,x+side*(q*8+6),y+3*sin(q),13,9,cold);
    }
    g.fillStyle='#1f17136c';g.fillRect(x-5,cy-len,19,2*len);
    g.fillStyle=grad(g,x-6,0,12,0,['#362925','#b89557','#543421','#251815']);
    g.fillRect(x-6,cy-len,12,2*len);
    for(let i=0;i<=6;i++)post(g,x,deck(-len+i*(2*len/6)),i%3===0);
   }
   g.restore();
  }
  let cache;
  function paint(g){
   if(!cache){
    cache=document.createElement('canvas');cache.width=width;cache.height=height;
    const pen=cache.getContext('2d');
    bed(pen);bank(pen,-1);bank(pen,1);
    for(const [x,w] of bridges)bridge(pen,x,w);
   }
   g.drawImage(cache,0,origin);
  }
  const flares=Array.from({length:floor(width*.47)},()=>[rnd()*width,(rnd()-.5)*88,4+10*rnd(),rnd()*TAU]);
  function water(c,sx,sy,z,t,W,H){
   if(typeof z==='function')z=z();
   if(z<=0||sy(1890)>H||sy(2250)<0)return;
   const left=max(0,-sx(0)/z),right=min(width,(W-sx(0))/z);
   if(right<=left)return;
   c.save();c.translate(sx(0),sy(2070)-height*z/2);c.scale(z,z);
   c.beginPath();
   let start=0;
   for(const [x,w] of [...bridges,[width+2,0]]){
    const a=max(start,left-5),b=min(x-w-16,right+5);
    if(b>a){
     c.moveTo(a,Y(a)-52);
     for(let u=a;u<b;u+=12)c.lineTo(u,Y(u)-52);
     c.lineTo(b,Y(b)-52);c.lineTo(b,Y(b)+46);
     for(let u=b;u>a;u-=12)c.lineTo(u,Y(u)+46);
     c.lineTo(a,Y(a)+46);c.closePath();
    }
    start=x+w+16;
   }
   c.clip();
   c.lineCap='round';
   for(const [px,py,size,p] of flares){
    const x=(px+t*(10+size*1.16))%width;
    if(x<left-18||x>right+18)continue;
    const y=Y(x)+py+2*sin(p+t*1.6),wave=.5+.5*sin(t*2.3+p+x*.06+y*.17);
    c.globalAlpha=wave*wave*.58;
    c.strokeStyle=p<1.6?'#073638':'#d0fffa';c.lineWidth=size*.092;
    c.beginPath();c.moveTo(x-size/2,y);c.quadraticCurveTo(x,y+sin(x*.18+t*3)*2,x+size/2,y+.55);c.stroke();
    if(p>5.72&&wave>.73){
     c.globalAlpha=(wave-.73)*3;c.fillStyle='#f9ffff';c.fillRect(x-.48,y-1.9,1,4);
    }
   }
   c.globalAlpha=1;
   for(let i=0;i<62;i++){
    const x=(i*1759+t*26)%width;
    if(x<left-20||x>right+20)continue;
    const y=Y(x)+34*sin(i*83)+4*cos(t*1.8+i*6),angle=sin(t+i*24)*.55;
    c.beginPath();c.ellipse(x+2,y+2,6,2,angle,0,TAU);c.fillStyle='#10333783';c.fill();
    c.beginPath();c.ellipse(x,y,4,1.75,angle,0,TAU);c.fillStyle=cold?'#d9ebec':i%3?'#b3b449':'#da963f';c.fill();
    c.beginPath();c.ellipse(x,y,9,3,0,-.8,.85);c.strokeStyle='#d7fffa9c';c.lineWidth=.85;c.stroke();
   }
   for(const [bx,r] of bridges){
    for(const side of [-1,1])for(let j=0;j<4;j++){
     const f=(t*.58+j*.25)%1,x=bx+r+18+f*54,y=Y(x)+side*(27+f*6);
     c.globalAlpha=.45*(1-f);
     c.beginPath();c.ellipse(x,y,8+f*22,4+f*9,side*.12,t*2+j,t*2+j+3.8);c.strokeStyle='#cffff6';c.lineWidth=1.35;c.stroke();
    }
   }
   c.restore();
  }
  return {yAt,blocked,paint,water};
 }
 return {create};
})();
