(function(scope){
'use strict';
const TAU=2*Math.PI;
const reduced=scope.matchMedia?.('(prefers-reduced-motion: reduce)');
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>(x=clamp(x),x*x*(3-2*x));
const mix=(a,b,t)=>a+(b-a)*t;
function seed(x,y){
 let h=Math.imul(x,1597334677)^Math.imul(y,3812015801);
 h=Math.imul(h^(h>>>16),2246822519);
 return ((h^(h>>>13))>>>0)/4294967296;
}
function noise(x,y){
 const i=Math.floor(x),j=Math.floor(y),u=smooth(x-i),v=smooth(y-j);
 return mix(mix(seed(i,j),seed(i+1,j),u),mix(seed(i,j+1),seed(i+1,j+1),u),v);
}
function canvas(w,h){
 const c=document.createElement('canvas');c.width=w;c.height=h;return c;
}

// Round each corner within a fraction of its wall cell, then measure the
// projected curve at even intervals. Shared by the banks and moving water.
function channel(points,project){
 const path=[];
 let length=0;
 for(let i=0;i<points.length;i++){
  const p=points[i],a=points[i-1]||p,b=points[i+1]||p;
  for(let j=0;j<=12;j++){
   const t=j/12,u=.28*(1-t)**2,v=.28*t*t;
   const q=project({x:p.x+(a.x-p.x)*u+(b.x-p.x)*v,y:p.y+(a.y-p.y)*u+(b.y-p.y)*v});
   const prev=path[path.length-1];
   if(prev)length+=Math.hypot(q.x-prev.x,q.y-prev.y);
   path.push({x:q.x,y:q.y,s:length});
  }
 }
 if(length<1)return [];
 const count=Math.ceil(length/9),line=[];
 for(let i=0,j=1;i<=count;i++){
  const s=i/count*length;
  while(j<path.length-1&&path[j].s<s)j++;
  const a=path[j-1],b=path[j],t=(s-a.s)/(b.s-a.s||1);
  const x=mix(a.x,b.x,t),y=mix(a.y,b.y,t);
  const r=33+13*noise(s*.005,27)+5*noise(s*.025,17);
  line.push({x:x+16*(noise(s*.006,33)-.5),y:y+12*(noise(s*.008,53)-.5),r});
 }
 for(let i=0;i<line.length;i++){
  const p=line[i],a=line[Math.max(0,i-3)],b=line[Math.min(count,i+3)];
  const d=Math.hypot(b.x-a.x,b.y-a.y)||1;p.u=(b.x-a.x)/d;p.v=(b.y-a.y)/d;
 }
 return line;
}

// Rock, lip, gravel, shallows and the central channel, in that order.
const palette={
 mine:[[74,66,56],[118,122,91],[121,131,111],[30,142,153],[8,47,71]],
 deep:[[64,58,74],[107,110,114],[112,127,139],[51,139,164],[17,38,79]],
 jungle:[[93,72,43],[116,145,53],[135,146,100],[31,155,136],[5,65,72]],
 lava:[[68,39,38],[120,68,43],[86,26,21],[212,49,6],[255,135,15]]
};

// A narrow distance field is enough. Allocate one scratch tile per paint,
// with five samples above and below for cliff relief and shadow. Working in
// whole ground pixels keeps all noise and shading continuous across tiles.
function paintBed(ctx,line,colors,lava){
 const n=192,stride=n+10,side=n*2,tiles=new Map();
 for(const p of line){
  const d=p.r+48;
  for(let y=Math.floor((p.y-d)/side);y<=Math.floor((p.y+d)/side);y++){
   for(let x=Math.floor((p.x-d)/side);x<=Math.floor((p.x+d)/side);x++){
    const key=x+','+y;
    if(!tiles.has(key))tiles.set(key,{x:x*side,y:y*side,points:[]});
    tiles.get(key).points.push(p);
   }
  }
 }
 const temp=canvas(n,n),g=temp.getContext('2d'),pic=g.createImageData(n,n);
 const field=new Float32Array(n*stride),rgb=pic.data;
 const [rock,lip,gravel,shelf,pool]=colors;
 for(const {x:left,y:top,points} of tiles.values()){
  field.fill(-48);rgb.fill(0);
  for(const p of points){
   const X=p.x-left-1,Y=p.y-top+9,r=p.r+40;
   const x0=Math.max(0,Math.ceil((X-r)*.5)),x1=Math.min(n-1,(X+r)*.5);
   const y0=Math.max(0,Math.ceil((Y-r)*.5)),y1=Math.min(stride-1,(Y+r)*.5);
   for(let j=y0;j<=y1;j++){
    const yy=(j*2-Y)**2;
    for(let i=x0;i<=x1;i++){
     const k=j*n+i;
     field[k]=Math.max(field[k],p.r-Math.sqrt((i*2-X)**2+yy));
    }
   }
  }
  for(let k=0;k<n*n;k++){
   const idx=k+5*n,d=field[idx];if(d<-36)continue;
   const x=left+(k%n)*2,y=top+Math.floor(k/n)*2;
   const patch=noise(x*.011,y*.014),ridge=noise(x*.041,y*.076)-.5;
   const rough=noise(x*.172,y*.24)-.5,grain=seed(x+91,y+7)-.5;
   // The ground cache has one sample per two world units. Blend both
   // materials across the wet margin so a shallow bank never stair-steps.
   const z=d+ridge*9+rough*2.4+grain;
   if(z>-4){
    const far=clamp((d-field[idx-5*n])*.1);
    const clear=smooth(z/(lava?9:15)),deep=smooth((z-9)/(19+16*patch));
    const light=lava ? .84+patch*.26 : (.63+.37*smooth(z/16))*(1-.49*far*smooth((37-z)/30))*(.75+.5*patch);
    const grit=(ridge*50+rough*38+grain*31)*(1-.88*deep);
    for(let c=0;c<3;c++)rgb[k*4+c]=(mix(mix(gravel[c],shelf[c],clear),pool[c],deep)+grit)*light;
    rgb[k*4+3]=255;
   }
   if(z<4){
    const face=clamp((field[idx+5*n]-d)*.1);
    const h=5+face*(8+14*patch)+2*ridge,crest=smooth((-z-h+5+rough*3)/7);
    const strata=face*46*(noise(x*.04,y*.21)-.5);
    const stone=ridge*36+rough*29+grain*27+strata;
    const light=(.41+.59*smooth(-z/11))*(.76+.42*patch);
    const heat=lava?1-smooth(-z/23):0;
    const wet=smooth((z+4)/8);
    for(let c=0;c<3;c++){
     const bank=(mix(rock[c],lip[c],crest)+stone)*light+heat*shelf[c]*.73;
     rgb[k*4+c]=mix(bank,rgb[k*4+c],wet);
    }
    rgb[k*4+3]=255*smooth((h+11+z)/12)*smooth((36+d)/6);
   }
  }
  g.putImageData(pic,0,0);ctx.drawImage(temp,left,top,side,side);
 }
 temp.width=temp.height=1;
}

function ellipse(g,x,y,rx,ry,color){
 g.fillStyle=color;g.beginPath();g.ellipse(x,y,rx,ry,0,0,TAU);g.fill();
}
// Worn cobbles break up the silhouettes of the larger pointed rock props.
// Each tiny thumbnail is lit from the upper left, with moss in the crevices.
function cobble(variant,lava,jungle){
 const tile=canvas(64,64),g=tile.getContext('2d'),pic=g.createImageData(64,64);
 const tone=lava?[79,60,56]:jungle?[132,128,94]:[112,116,108];
 for(let i=0;i<4096;i++){
  const x=i%64,y=i>>6,u=(x-32)/29,v=(y-33)/26;
  const fleck=noise(x*.23,y*.29+variant*41)-.5,grain=seed(i,variant*21)-.5;
  const crease=noise(x*.08,y*.09+variant*21);
  const z=1-u*u-v*v+(crease-.5)*.27+fleck*.12;
  if(z<=0)continue;
  const moss=!lava&&variant!==2?smooth((crease+fleck*.28-.54)*6):0;
  const light=.31+.78*clamp(Math.sqrt(z)*.84-u*.32-v*.58+fleck*.26);
  const grit=grain*29+fleck*25;
  const k=i*4;
  pic.data[k]=(tone[0]-moss*9+grit)*light;
  pic.data[k+1]=(tone[1]+moss*24+grit)*light;
  pic.data[k+2]=(tone[2]-moss*58+grit)*light;
  pic.data[k+3]=255*clamp(z*19);
 }
 g.putImageData(pic,0,0);return tile;
}
function banks(ctx,line,theme){
 const jungle=theme==='jungle',lava=theme==='lava';
 const props=[];
 for(let i=0;i<line.length;i++){
  const p=line[i];
  for(const side of [-1,1]){
   const n=side*i,clump=noise(n*.063,13);
   // The exposed areas between the larger outcrops collect gravel.
   // Draw these at display resolution for a broken, finely shaded edge.
   if(clump<.47&&seed(n,103)<(lava ? .19 : .36)){
    const count=1+Math.floor(seed(n,106)*4);
    for(let j=0;j<count;j++){
     const w=4+seed(n,j+110)**2*9,h=w*(.51+.29*seed(n,j+115));
     const off=side*(p.r+seed(n,j+120)*17-4);
     const along=seed(n,j+125)*18-9;
     props.push({x:p.x-off*p.v+along*p.u,y:p.y+off*p.u+along*p.v,key:(i+j)%3,w,h});
    }
   }
   if(clump<.28)continue;
   for(let j=0;j<3;j++){
    const r=1.5+seed(n,j+61)**3*5.5;
    const offset=side*(p.r+seed(n,j+71)*32-(lava?4:21));
    const x=p.x-offset*p.v+seed(n,j+14)*11,y=p.y+offset*p.u+seed(n,j+24)*8;
    const wet=Math.abs(offset)<p.r-3;
    ctx.globalAlpha=wet ? .3 : .56;
    ellipse(ctx,x+1,y+1,r*1.32,r*.77,'#080e16');
    ellipse(ctx,x,y-1,r,r*.72,lava?'#503234':wet?'#66948e':'#77735e');
    ellipse(ctx,x-.18*r,y-.36*r-1,r*.68,r*.32,lava?'#c75829':wet?'#b9cdb1':'#b4af90');
   }
   if(clump<.35||seed(n,39)>.41)continue;
   const plant=jungle&&seed(n,49)<.54,mushroom=!lava&&!jungle&&seed(n,49)<.1;
   const small=!plant&&!mushroom&&seed(n,53)<.55;
   const key=small?i%3:plant?'bush-'+(1+(i%2)):mushroom?'mushrooms':lava?'lava-rock':'rock';
   const offset=side*(p.r+(small?-4:3)+seed(n,29)*13);
   const w=small?12+seed(n,33)*19:(lava ? .8 : 1)*(48+seed(n,33)**2*57);
   const ratio=small ? .59+.27*seed(n,66) : plant ? .76 : mushroom ? .86 : lava ? .67+.25*seed(n,65) : .36+.34*seed(n,65);
   const h=w*ratio;
   props.push({x:p.x-offset*p.v,y:p.y+offset*p.u,key,w,h,flip:seed(n,77)<.5});
  }
 }
 ctx.globalAlpha=1;
 props.sort((a,b)=>a.y-b.y);
 for(const {x,y,w,h,key} of props){
  const r=typeof key==='number'?w*.47:w*.32;
  ellipse(ctx,x+1,y-2,r,h*.19,'#0412155f');
  ellipse(ctx,x,y-1,r*.86,h*.13,'#08101494');
 }
 return props;
}

// Break the existing water texture into soft overlapping patches. Each one
// follows the local tangent, including on switchbacks. No map-sized layer or
// image readback is needed while walking.
function surface(art,lava){
 const tile=canvas(512,512),g=tile.getContext('2d');
 if(art.water?.width)g.drawImage(art.water,0,0,512,512);
 const mask=canvas(128,128),m=mask.getContext('2d'),data=m.createImageData(128,128);
 for(let y=0;y<128;y++)for(let x=0;x<128;x++){
  data.data[(y*128+x)*4+3]=255*smooth((64-Math.abs(y-64))/34)*Math.sin(x*Math.PI/128)**2;
 }
 m.putImageData(data,0,0);g.globalCompositeOperation='destination-in';
 g.fillStyle=g.createPattern(mask,'repeat');g.fillRect(0,0,512,512);
 mask.width=mask.height=1;
 const crests=canvas(96,144),c=crests.getContext('2d');c.lineCap='round';
 for(let k=0;k<4;k++){
  const center=k*36+18;
  c.save();c.translate(48,center);c.scale(1,.35);
  const glow=c.createRadialGradient(0,0,0,0,0,46);
  glow.addColorStop(0,lava?'#ffda8b99':'#acfffa5e');glow.addColorStop(1,'transparent');
  c.fillStyle=glow;c.fillRect(-46,-46,92,92);c.restore();
  for(let i=0;i<54;i++){
   const s=i+k*71,x=(seed(s,7)-.5)*76,z=(seed(s,17)-.5)*(i%3?10:25);
   const y=center+z+2*Math.sin(x*.12+k),w=1+seed(s,27)**2*7;
   c.strokeStyle=lava?'#ffe48c':i%3?'#f4ffff':'#86f4ed';
   c.globalAlpha=(1-Math.abs(x)/47)*(1-Math.abs(z)/16);
   c.lineWidth=.8+seed(s,37)*1.4;
   c.beginPath();c.moveTo(x+45,y);c.quadraticCurveTo(x+45+w*.4,y-1,x+45+w,y+.5);c.stroke();
  }
 }
 return {tile,crests};
}
function create(data,theme,art,project){
 const line=channel(data.river,project);
 if(!line.length)return {paint(){},draw(){}};
 const lava=theme==='lava',colors=palette[data.floor===6?'deep':theme]||palette.mine;
 const thumbnails=new Map();
 function bankArt(key){
  if(thumbnails.has(key))return thumbnails.get(key);
  if(typeof key==='number'){
   const stone=cobble(key,lava,theme==='jungle');thumbnails.set(key,stone);return stone;
  }
  const source=art[key];if(!source?.width)return;
  const tile=canvas(112,112),g=tile.getContext('2d');
  g.imageSmoothingQuality='high';g.drawImage(source,0,0,112,112);
  thumbnails.set(key,tile);return tile;
 }
 let images,props=[];
 function paint(ctx){
  ctx.save();paintBed(ctx,line,colors,lava);props=banks(ctx,line,theme);ctx.restore();
  images=surface(art,lava);
 }
 function draw(ctx,view,scale,time){
  if(scale<.15)return;
  if(reduced?.matches)time=0;
  const max=line.length-1,n=Math.ceil(max/5),step=max/n;
  const left=view.left-90,right=view.right+90,top=view.top-90,bottom=view.bottom+90;
  for(let layer=0;layer<3;layer++){
   const speed=(lava ? .37 : 1)*[1.8,2.71,3.12][layer];
   const count=layer===2&&scale>.55?n*2:n;
   for(let i=0;i<count;i++){
    const u=((i+.43*layer)*max/count+time*speed)%max,j=Math.floor(u),f=u-j;
    const a=line[j],b=line[j+1];
    const x=mix(a.x,b.x,f),y=mix(a.y,b.y,f);
    if(x<left||x>right||y<top||y>bottom)continue;
    if(!images)images=surface(art,lava);
    const dx=mix(a.u,b.u,f),dy=mix(a.v,b.v,f);
    const pulse=.5+.5*Math.sin(i*8.17+time*(1.67+.16*(i%6)));
    const fade=smooth(Math.min(u,max-u)/3.5);
    ctx.save();
    if(layer<2){
     ctx.transform(dx,dy,-dy,dx,x,y);
     const h=2.05*mix(a.r,b.r,f),w=18*step;
     const tile=(i+layer*5)%16;
     ctx.globalAlpha=fade*(layer ? (lava ? .39 : .13)*(.52+.48*pulse) : (lava ? .88 : .35));
     ctx.drawImage(images.tile,(tile%4)*128,Math.floor(tile/4)*128,128,128,-w/2,-h/2,w,h);
    }else{
     const off=(seed(i,51)-.5)*a.r*1.37+Math.sin(time*1.2+i)*3;
     const z=.32+.36*seed(i,23);
     ctx.translate(x-dy*off,y+dx*off);
     ctx.rotate(Math.atan2(dx*dy,dx*dx+.65)+.13*Math.sin(time+i));
     ctx.globalAlpha=fade*pulse*pulse*(lava ? .5 : 1);
     ctx.drawImage(images.crests,0,i%4*36,96,36,-48*z,-18*z,96*z,36*z);
    }
    ctx.restore();
   }
  }
  // Concentric ripples where droplets or gas bubbles reach the surface.
  if(scale>.55){
   ctx.save();ctx.lineWidth=1.25;ctx.strokeStyle=lava?'#ffd574':'#ccffff';
   for(let i=7;i<line.length;i+=13){
    const p=line[i];if(p.x<left||p.x>right||p.y<top||p.y>bottom)continue;
    const phase=(time*(.35+seed(i,91)*.2)+seed(i,81))%1;
    if(phase>.54)continue;
    const t=phase/.54,r=(2+16*t)*(lava ? .63 : 1),off=(seed(i,4)-.5)*25;
    ctx.globalAlpha=.43*(1-t)**2;
    ctx.beginPath();ctx.ellipse(p.x-p.v*off+p.u*t*5,p.y+p.u*off+p.v*t*5,r,r*.46,0,.12,6.11);ctx.stroke();
   }
   ctx.restore();
  }
  // Keep rocks and foliage sharp above the lower-resolution ground cache.
  // Party art may finish loading after the bed has been painted.
  for(const p of props){
   if(p.x<left||p.x>right||p.y<top||p.y>bottom)continue;
   const img=bankArt(p.key);if(!img)continue;
   if(p.flip&&typeof p.key==='string'){
    ctx.save();ctx.translate(p.x,p.y);ctx.scale(-1,1);
    ctx.drawImage(img,-p.w/2,-p.h*.87,p.w,p.h);ctx.restore();
   }else ctx.drawImage(img,p.x-p.w/2,p.y-p.h*.87,p.w,p.h);
  }
 }
 return {paint,draw};
}

// Align the accelerating ribbons, spray and eddies with the stone waterfall
// sprite. Its transparent top margin occupies about one third of the frame.
function waterfall(ctx,x,y,size,time){
 if(reduced?.matches)time=0;
 ctx.save();ctx.translate(x,y);ctx.scale(size/512,size/512);ctx.lineCap='round';
 for(let i=0;i<24;i++){
  const t=(seed(i,87)+time*(.83+.2*seed(i,7)))%1;
  const X=6+37*(seed(i,9)-.5)+Math.sin(i+t*6)*2+8*(1-t)**4,Y=-220+115*t*t;
  ctx.globalAlpha=.68*Math.sin(t*Math.PI);
  ctx.strokeStyle=i%3?'#d8ffff':'#78fcff';ctx.lineWidth=1.6+seed(i,57)*3;
  ctx.beginPath();ctx.moveTo(X,Y);ctx.lineTo(X-1,Y+3+t*16);ctx.stroke();
  const p=(t*2)%1;
  ellipse(ctx,3+(seed(i,38)-.5)*117*p,-105-(15+21*seed(i,33))*4*p*(1-p),2,2.7,'#efffff');
 }
 for(let i=0;i<4;i++){
  const t=(time*.62+i/4)%1;
  ctx.strokeStyle='#ecffff';ctx.lineWidth=2;ctx.globalAlpha=(1-t)*.68;
  ctx.beginPath();ctx.ellipse(3,-100+14*t,9+60*t,3+16*t,0,.15,3.08);ctx.stroke();
 }
 ctx.restore();
}
scope.CavernStream={create,waterfall};
})(typeof window==='undefined'?globalThis:window);
