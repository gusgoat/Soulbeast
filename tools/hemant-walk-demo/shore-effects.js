// Shore art in flattened world units. Rendering only; navigation uses the original coastline.
(function(scope){
'use strict';
const {sin,cos,PI,abs,min,max}=Math;
const palette={
 green:{sand:'#ead29e',dry:'#f5dda4',wet:'#aa7c51',damp:'#8d704c',shadow:'#88512f',sun:'#ffefbd',shelf:['#acc9a6','#74c7b3','#3cb6b2','#178a99','#145d7b'],glint:'#a5f1cf'},
 blue:{sand:'#e2dbca',dry:'#eee7d6',wet:'#a29782',damp:'#6e807c',shadow:'#776758',sun:'#fffef3',shelf:['#b9d8cb','#83cbcf','#5bbac8','#3789ad','#1b567b'],glint:'#b3e7ff'},
 red:{sand:'#c7a079',dry:'#debf92',wet:'#916543',damp:'#594844',shadow:'#623724',sun:'#ffdfa6',shelf:['#b2b7a1','#71acaa','#468f9a','#21677e','#1a4763'],glint:'#ffd89a'}
};
const mix=(a,b,t)=>a+(b-a)*t,unit=x=>min(1,max(0,x)),fade=t=>t*t*(3-2*t);
const seed=x=>{const t=sin(x*127.1+31.7)*43758.5453;return t-Math.floor(t)};
const cache={};
function tile(name){
 if(cache[name])return cache[name];
 const size=256,el=document.createElement('canvas');el.width=el.height=size;
 const c=el.getContext('2d'),image=c.createImageData(size,size),d=image.data;
 // Seamless periodic noise created once. No screen reads or pixel operations in the render loop.
 const values=Float32Array.from({length:size*size},(_,i)=>seed(i)*2-1);
 const field=(x,y,n)=>{
  const X=Math.floor(x),Y=Math.floor(y),dx=fade(x-X),dy=fade(y-Y),mask=n-1;
  const a=(Y&mask)*size,b=((Y+1)&mask)*size,h=X&mask,j=(X+1)&mask;
  return mix(mix(values[a+h],values[a+j],dx),mix(values[b+h],values[b+j],dx),dy);
 };
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const index=y*size+x,i=4*index,u=x/size,v=y/size;
  const low=field(u*4,v*4,4),mid=field(u*8,v*8,8),fine=field(u*32,v*32,32),grain=values[index];
  let rgb,alpha;
  if(name==='sand'){
   const wind=sin(v*PI*42+low*3+mid+.5*fine);
   const n=grain*.43+low*.44+mid*.2+fine*.2+wind*max(0,mid)*.35;
   rgb=n>0?0xfff5c8:0x582d15;alpha=abs(n)*74;
  }else if(name==='reef'){
   const dy=field(u*16+low,v*16+mid,16);
   const ray=max(0,1-abs(fine*.65+dy+mid*.34)*5);
   const n=low*.52+mid*.34+fine*.13+ray*.32+grain*.06;
   rgb=n>0?0xd4ffe3:0x001c3c;alpha=abs(n)*141;
  }else{
   rgb=0xf7ffff;
   const edge=abs(field(u*32+low,v*32+mid,32)+.35*mid+.18*grain);
   alpha=(unit(1-edge*3.8)*.8+.22)*unit(.72+low+fine*.6)*250;
  }
  d[i]=rgb>>16;d[i+1]=(rgb>>8)&255;d[i+2]=rgb&255;d[i+3]=alpha;
 }
 c.putImageData(image,0,0);cache[name]=el;return el;
}
function pattern(c,name,w,h=w,x=0,y=0){
 const p=c.createPattern(tile(name),'repeat');
 p.setTransform(new DOMMatrix().translate(x,y).scale(w/256,h/256));
 return p;
}
function stroke(c,p,w,color,alpha){
 c.lineWidth=w;c.strokeStyle=color;c.globalAlpha=alpha;c.stroke(p);
}
// Join the political regions' coastline segments into physical shorelines.
// A shared normal at each corner keeps the surf continuous when the camera pans.
function mainland(edges,F){
 const rest=edges.slice(),chains=[];
 const same=(a,b)=>abs(a.x-b.x)<.05&&abs(a.y-b.y)<.05;
 while(rest.length){
  const pieces=[rest.shift()];
  for(let side=0;side<2;side++)while(rest.length){
   const end=side?pieces[0].a:pieces[pieces.length-1].b;
   const i=rest.findIndex(e=>same(e.a,end)||same(e.b,end));
   if(i<0)break;
   const e=rest.splice(i,1)[0],invert=side?same(e.a,end):same(e.b,end);
   const p=invert?{...e,a:e.b,b:e.a}:e;
   if(side)pieces.unshift(p);else pieces.push(p);
  }
  const last=pieces[pieces.length-1],loop=same(pieces[0].a,last.b),points=[];
  for(let k=0;k<pieces.length;k++){
   const e=pieces[k],prev=pieces[k-1]||(loop?last:e),next=pieces[k+1]||(loop?pieces[0]:e);
   const n=Math.ceil(e.length/10);
   for(let j=0;j<n;j++){
    const t=j/n,join=t<.5?prev:next,s=fade(max(0,1-min(t,1-t)*e.length/65))*.5;
    const nx=mix(e.nx,join.nx,s),ny=mix(e.ny,join.ny,s),len=Math.hypot(nx,ny)||1;
    points.push({x:mix(e.a.x,e.b.x,t),y:mix(e.a.y,e.b.y,t)*F,nx:nx/len,ny:ny/len});
   }
  }
  if(!loop)points.push({x:last.b.x,y:last.b.y*F,nx:last.nx,ny:last.ny});
  chains.push({points,loop});
 }
 return chains;
}
function island(samples){
 const points=[];
 for(let i=0;i<samples.length;i++){
  const a=samples[i],b=samples[(i+1)%samples.length];
  const n=Math.ceil(Math.hypot(a.x-b.x,a.y-b.y)/10);
  for(let j=0;j<n;j++){
   const t=j/n;
   points.push({x:mix(a.x,b.x,t),y:mix(a.y,b.y,t),nx:mix(a.nx,b.nx,t),ny:mix(a.ny,b.ny,t)});
  }
 }
 return [{points,loop:true}];
}
function create(country,chains,F,small){
 const pal=palette[country]||palette.green,blocks=[],line=new Path2D();
 const worldSeed=country==='blue'?7:country==='green'?41:73;
 for(const {points,loop} of chains){
  for(let i=0;i<points.length;i++){
   const p=points[i];
   p.phase=p.x*.026+p.y*.019;
   p.wave=sin(p.x*.021-p.y*.043)*5+sin(p.x*.074+p.y*.037)*2.4;
   p.rand=seed(i+worldSeed);p.rand2=seed(i*7.3+worldSeed);p.rand3=seed(i*21.4);

  }

  // Each block contains its neighbour's first point so wave ribbons meet cleanly.
  for(let j=0;j<points.length-1;j+=36){
   const part=points.slice(j,j+37);
   if(loop&&j+36>=points.length)part.push(points[0]);
   const xs=part.map(p=>p.x),ys=part.map(p=>p.y);
   blocks.push({part,l:min(...xs),r:max(...xs),t:min(...ys),b:max(...ys)});
  }
  if(loop&&(points.length-1)%36===0){
   const a=points[points.length-1],b=points[0];
   blocks.push({part:[a,b],l:min(a.x,b.x),r:max(a.x,b.x),t:min(a.y,b.y),b:max(a.y,b.y)});
  }
 }
 // Bake a continuous depth ramp at low resolution. Candidate segments are
 // clipped to the current map or extension tile, including a small sample gutter.
 const segments=[];
 for(const {points,loop} of chains){
  let a=points[0];line.moveTo(a.x,a.y);
  for(let i=1;i<points.length;i++){
   const b=points[i],n=points[i+1];
   if(n&&i%(small?4:16)&&abs((n.x-b.x)*(b.y-a.y)-(n.y-b.y)*(b.x-a.x))<12)continue;
   line.lineTo(b.x,b.y);segments.push([a,b]);a=b;
  }
  if(loop){line.closePath();segments.push([a,points[0]]);}
 }
 function fieldPaint(c,sea){
  const maxDist=sea?(small?470:835):(small?180:223),step=sea?8:5;
  const transform=c.getTransform(),startX=Math.floor(-transform.e/transform.a/step)*step-step,startY=Math.floor(-transform.f/transform.d/step)*step-step;
  const w=Math.ceil(c.canvas.width/transform.a/step)+3,h=Math.ceil(c.canvas.height/transform.d/step)+3;
  const distances=new Float32Array(w*h).fill(maxDist*maxDist);
  for(const [a,b] of segments){
   const l=max(0,Math.ceil((min(a.x,b.x)-maxDist-startX)/step)),r=min(w-1,Math.floor((max(a.x,b.x)+maxDist-startX)/step));
   const top=max(0,Math.ceil((min(a.y,b.y)-maxDist-startY)/step)),bottom=min(h-1,Math.floor((max(a.y,b.y)+maxDist-startY)/step));
   if(l>r||top>bottom)continue;
   const dx=b.x-a.x,dy=b.y-a.y,inv=1/(dx*dx+dy*dy||1);
   for(let y=top;y<=bottom;y++){
    const py=y*step+startY-a.y,base=y*w;
    for(let x=l;x<=r;x++){
     const px=x*step+startX-a.x,t=unit((px*dx+py*dy)*inv),u=px-dx*t,v=py-dy*t;
     distances[base+x]=min(distances[base+x],u*u+v*v);
    }
   }
  }
  const [s0,s1,s2,s3,s4]=pal.shelf;
  const keys=sea?[[0,s0],[.078,s1],[.18,s2],[.39,s3],[.82,s4],[1,s4,0]]:
   [[0,s0],[.053,pal.damp],[.135,pal.wet],[.195,pal.sand],[.375,pal.dry],[.62,pal.sand,.94],[.79,pal.sand,.57],[1,pal.sand,0]];
  const colors=keys.map(([d,rgb,a=1])=>{const n=parseInt(rgb.slice(1),16);return [d,n>>16,(n>>8)&255,n&255,a*255]});
  const ramp=new Uint8ClampedArray(256*4);
  for(let i=0,j=1;i<256;i++){
   while(i/255>colors[j][0])j++;
   const lo=colors[j-1],hi=colors[j],f=(i/255-lo[0])/(hi[0]-lo[0]);
   for(let k=0;k<4;k++)ramp[4*i+k]=mix(lo[k+1],hi[k+1],f);
  }
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  const g=canvas.getContext('2d'),image=g.createImageData(w,h),d=image.data;
  for(let i=0;i<distances.length;i++){
   const p=distances[i];if(p>=maxDist*maxDist)continue;
   const x=startX+i%w*step,y=startY+Math.floor(i/w)*step,t=Math.sqrt(p)/maxDist;
   const drift=sin(x*.021-y*.043)*5+sin(x*.074+y*.037)*2.4;
   const shelf=sin(x*.011+y*.022)*.11+cos(y*.037-x*.019)*.07;
   const value=unit(t+drift/maxDist*min(1,t*9)+shelf*t*(1-t)*2);
   const j=Math.round(value*255)*4;
   d[i*4]=ramp[j];d[i*4+1]=ramp[j+1];d[i*4+2]=ramp[j+2];d[i*4+3]=ramp[j+3];
  }
  g.putImageData(image,0,0);c.drawImage(canvas,startX-step/2,startY-step/2,w*step,h*step);
  canvas.width=canvas.height=1;
 }
 function ocean(c){
  c.save();c.lineJoin=c.lineCap='round';
  const radius=small?470:835;
  fieldPaint(c,true);
  const shoal=pattern(c,'reef',654,462),ripples=pattern(c,'reef',228,159);
  for(const ratio of [1.79,1.51,1.17,.86])stroke(c,line,radius*ratio,shoal,.128);
  for(const width of [470,412,356,318,272,233,190])stroke(c,line,width,ripples,.093);
  c.restore();
 }
 let details;
 function beach(c,width,height){
  c.save();c.lineJoin=c.lineCap='round';
  const r=small?177:213;
  fieldPaint(c,false);
  stroke(c,line,6,pal.shelf[0],.6);
  const sand=pattern(c,'sand',231,143),grains=pattern(c,'sand',107,78);
  for(const ratio of [1.9,1.72,1.56,1.42])stroke(c,line,r*ratio,sand,.215);
  for(const ratio of [1.63,1.5,1.36,1.23])stroke(c,line,r*ratio,grains,.195);
  if(!details){
   const drift=new Path2D(),shells=new Path2D(),grit=new Path2D();
   for(const {part,l,r:right,t,b} of blocks){
    if(l>width+r+768||right<-r-768||b<-r-768||t>height+r+768)continue;
    for(let i=0;i<part.length-1;i++){
     const p=part[i],next=part[i+1];
     const offset=-(64+15*sin(p.phase)+p.wave);
     if(sin(p.phase*.5)>.25){
      const x=p.x+p.nx*offset,y=p.y+p.ny*offset;
      const q=-64-15*sin(next.phase)-next.wave;
      drift.moveTo(x,y);drift.lineTo(next.x+next.nx*q,next.y+next.ny*q);
     }
     for(let j=0;j<6;j++){
      const off=-10-seed(p.rand*57+j)*r*.75,jitter=seed(p.rand2*53+j)*10-5;
      const x=p.x+p.nx*off-p.ny*jitter,y=p.y+p.ny*off+p.nx*jitter;
      const s=.6+seed(p.rand3*16+j)**4*2.8;
      grit.moveTo(x+s,y);grit.ellipse(x,y,s,s*.72,0,0,2*PI);
      shells.moveTo(x+s*.62,y-s*.36);shells.ellipse(x-s*.14,y-s*.36,s*.76,s*.54,0,0,2*PI);
     }
    }
   }
   details={drift,shells,grit};
  }
  const {drift,shells,grit}=details;
  stroke(c,drift,15,pal.shadow,.052);stroke(c,drift,6,pal.shadow,.098);
  c.save();c.translate(-2,-4);stroke(c,drift,8,pal.sun,.27);c.restore();
  c.globalAlpha=.46;c.fillStyle=pal.shadow;c.fill(grit);
  c.globalAlpha=.64;c.fillStyle='#fff8e7';c.fill(shells);
  c.restore();
 }

 function draw(c,sx,sy,z,time,width,height,effects,reduced){
  if(!effects||z<.15)return 0;
  const x0=sx(0),y0=sy(0),left=-x0/z,top=-y0/z,right=(width-x0)/z,bottom=(height-y0)/z;
  const visible=[];
  for(const b of blocks)if(b.r>left-380&&b.l<right+380&&b.t>top-380&&b.b<bottom+380)visible.push(b);
  if(!visible.length)return 0;
  const t=reduced?0:time,full=effects>1,phase=t*1.23;
  c.save();c.translate(x0,y0);c.scale(z,z);c.lineJoin=c.lineCap='round';
  const swash=new Path2D(),foam=new Path2D(),glints=new Path2D(),sparks=new Path2D(),trail=new Path2D();
  let fronts=0;
  // The wash, trailing bubbles and reflected light are anchored to the coastline, not screen pixels.
  for(const {part} of visible){
   let prev=false;
   for(let i=0;i<part.length;i++){
    const p=part[i],flow=sin(p.phase*.31+phase)*.65+sin(p.phase*1.9+t)*.25;
    const retreat=sin(phase+flow*.32);
    const wash=4+retreat*15+p.wave+5*flow;
    const x=p.x+p.nx*wash,y=p.y+p.ny*wash;
    if(i)swash.lineTo(x,y);else swash.moveTo(x,y);
    const wet=sin(p.phase+phase)+2*p.rand>.3;
    if(prev&&wet)foam.lineTo(x,y);else foam.moveTo(x,y);
    prev=wet;
    if(i===part.length-1)continue;
    const level=full?5:2;
    for(let j=0;j<level;j++){
     const drift=(p.rand2+j*.36)%1*13,side=(p.rand3+j*.41)%1*12-6;
     const px=x+drift*p.nx-side*p.ny,py=y+drift*p.ny+side*p.nx;
     const radius=.48+((p.rand+j*.69)%1)*1.55;
     trail.moveTo(px+radius,py);trail.ellipse(px,py,radius,radius*.69,0,0,2*PI);
     const shift=(p.rand+j*.213)%1,dist=34+shift*shift*322;
     const spot=sin(t*2.4+p.rand3*133+j*4.12);
     if(spot<.56)continue;
     const xx=p.x+dist*p.nx+spot*6,yy=p.y+dist*p.ny+3*cos(t*1.5+p.phase+j);
     const half=(1.4+p.rand2*5)*spot;
     glints.moveTo(xx-half,yy);glints.lineTo(xx+half,yy+.5);
     if(spot>.91){
      sparks.moveTo(xx-half*.57,yy);sparks.lineTo(xx+half*.5,yy);
     }
    }
   }
  }
  // A moving veil of shallow water on the wet sand, with a narrow irregular leading edge.
  stroke(c,swash,27,pal.glint,.16);
  stroke(c,swash,18,'#cefaed',.21);
  if(full)stroke(c,swash,26,pattern(c,'lace',143,105,t*2,t),.68);
  stroke(c,swash,6,'#eeffff',.39);
  stroke(c,foam,2.7,'#ffffff',.85);
  c.fillStyle='#f6fff6';c.globalAlpha=.64;c.fill(trail);
  stroke(c,glints,1.6,'#cffff4',.42);stroke(c,sparks,1.9,'#fffff2',.77);
  // Broken offshore crests. Their edges fade in and out in time instead of popping at the reset.
  const layers=full?2:1;
  for(let row=0;row<layers;row++){
   const age=(t*.16+.32+row*.5)%1,alpha=Math.sin(age*PI);
   if(alpha<.025)continue;
   const band=new Path2D(),crest=new Path2D();
   for(const {part} of visible){
    let contiguous=false,foamy=false;
    for(let i=0;i<part.length;i++){
     const p=part[i],breaks=sin(p.phase*.46+row*3)+.5*cos(p.phase*1.37+row+p.rand2+t*.51);
     const d=28+148*(1-age)+p.wave*1.35+12*sin(p.phase*.49+row+t*.79);
     const x=p.x+p.nx*d,y=p.y+p.ny*d;
     if(i&&contiguous)band.lineTo(x,y);else band.moveTo(x,y);
     contiguous=breaks>-.62;
     if(i&&foamy&&breaks>-.25)crest.lineTo(x,y);else crest.moveTo(x,y);
     foamy=breaks>.12;
    }
   }
   stroke(c,band,31,pal.glint,alpha*.07);
   stroke(c,band,16,'#bbfdf6',alpha*.12);
   if(full)stroke(c,band,26,pattern(c,'lace',156,120,t*6,t*4),alpha*.65);
   stroke(c,crest,3.8,'#e3fffa',alpha*.56);
   stroke(c,crest,1.5,'#ffffff',alpha*.64);
   fronts++;
  }
  c.restore();return fronts+1;
 }
 return {ocean,beach,draw};
}
// Extend the baked seabed past the map bounds. Each tile has one pixel of
// overlap, so subpixel camera positions cannot expose cracks in the horizon.
function extension(mapWidth,mapHeight,paint){
 const tiles=new Map(),size=768,gutter=2,step=size/gutter;
 return function(ctx,left,top,zoom,width,height,colors){
  if(left<=0&&top<=0&&left+mapWidth*zoom>=width&&top+mapHeight*zoom>=height)return;
  const l=-left/zoom,t=-top/zoom,r=(width-left)/zoom,b=(height-top)/zoom;
  ctx.save();ctx.translate(left,top);ctx.scale(zoom,zoom);
  for(let y=Math.floor(t/size)*size;y<b;y+=size)
   for(let x=Math.floor(l/size)*size;x<r;x+=size){
    if(max(x,l)>=0&&min(x+size,r)<=mapWidth&&max(y,t)>=0&&min(y+size,b)<=mapHeight)continue;
    const key=x+','+y;
    let tile=tiles.get(key);
    if(tile)tiles.delete(key);
    else{
     tile=document.createElement('canvas');tile.width=tile.height=step+2;
     const c=tile.getContext('2d');
     c.scale(1/gutter,1/gutter);c.translate(gutter-x,gutter-y);
     paint(c,x-gutter,y-gutter,size+2*gutter,colors);
    }
    tiles.set(key,tile);
    if(tiles.size>10)tiles.delete(tiles.keys().next().value);
    ctx.drawImage(tile,x-gutter,y-gutter,size+2*gutter,size+2*gutter);
   }
  ctx.restore();
 };
}
scope.ShoreEffects={create,mainland,island,extension};
})(typeof window==='undefined'?globalThis:window);
