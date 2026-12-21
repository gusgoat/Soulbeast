// Fixed camera. Each seed has its own continuous path through the same logical door graph.
// Projection is shared by the floor, models, party positions, map and spell markers.
(function(g){
'use strict';
const {sin,cos,min,max,sqrt,floor,abs}=Math;
const sat=v=>min(1,max(0,v));
const smooth=x=>{x=sat(x);return x*x*(3-2*x)};
const palettes={
 mine:{cap:[58,78,85],face:[48,52,55],lip:[97,125,130],path:[183,160,126],pen:'#91b9b5',shadow:'#102430'},
 deep:{cap:[56,51,79],face:[44,37,55],lip:[110,100,150],path:[138,155,187],pen:'#ae9bc4',shadow:'#1c1830'},
 desert:{cap:[165,94,53],face:[114,58,36],lip:[205,142,80],path:[252,205,130],pen:'#e6bb75',shadow:'#492d20'},
 jungle:{cap:[67,96,40],face:[60,51,36],lip:[117,144,54],path:[208,163,90],pen:'#bbcc77',shadow:'#162f28'},
 snow:{cap:[151,183,202],face:[55,85,108],lip:[210,235,245],path:[230,246,246],pen:'#caf0fd',shadow:'#234058'},
 castle:{cap:[86,70,88],face:[51,39,54],lip:[146,114,100],path:[197,154,138],pen:'#e8b997',shadow:'#301e32'},
 lava:{cap:[70,57,63],face:[49,31,33],lip:[126,71,53],path:[181,97,58],pen:'#da9b76',shadow:'#301616'}
};
function create(data,theme){
 const {cell:C,flatten:F,grid,width,height,cols,rows}=data;
 const salt=data.floor*3.84,H=height*F,castle=theme==='castle';
 const palette=palettes[data.floor===6?'deep':theme];
 const bend=castle?.64:1;
 // Two shears preserve passage connectivity. The slope of the final height shift stays below 1.
 const drift=v=>bend*(73*sin(v/331+salt)+25*sin(v/151-salt)+6*cos(v/89+salt*.47));
 const rise=u=>bend*(44*cos(u/320-salt)+21*sin(u/154+salt*.28)+6*sin(u/84-salt));
 function alt(u,v){
  const long=.54*sin(u/254+v/294+salt)+.32*sin(v/127-u/164+salt*.84)+.14*sin(u/88+v/97-salt);
  return (.52*long+.48*smooth((long+.32)*1.6)-.24)*(castle?47:72);
 }
 function project(p){
  const v=p.y*F,x=p.x+drift(v),z=v+rise(x);
  return {x,y:z-alt(x,z)-(p.shelf||0)};
 }
 // Positive on the trail. Use rounded transitions between connected cells, but keep
 // diagonal wall contacts sealed. Measurements here are in unflattened map units.
 const across=(cols+2),cells=new Uint8Array((rows+2)*across);
 for(let y=0;y<rows;y++)for(let x=0;x<cols;x++)cells[(y+1)*across+x+1]=grid[y][x]!==0?1:0;
 function distance(x,y){
  if(x<0||y<0||x>=width||y>=height)return -C;
  const ix=floor(x/C),iy=floor(y/C),i=(iy+1)*across+ix+1;
  const fx=x-(ix+.5)*C,fy=y-(iy+.5)*C,dx=.5*C-abs(fx),dy=.5*C-abs(fy);
  const a=fx<0?-1:1,b=fy<0?-across:across;
  const land=cells[i],side=cells[i+a]!==land,back=cells[i+b]!==land,diagonal=cells[i+a+b]!==land;
  const sign=land?1:-1,r=castle?42:69;
  if(side&&back){
   if(!diagonal)return sign*min(dx,dy);
   const X=max(0,r-dx),Y=max(0,r-dy);return sign*(r-sqrt(X*X+Y*Y));
  }
  if(side||back){
   const along=side?dy:dx,outside=side?dx:dy;
   if(diagonal||along>=r)return sign*outside;
   return sign*(sqrt((r+outside)**2+(r-along)**2)-r);
  }
  if(diagonal)return sign*(sqrt((r+dx)*(r+dx)+(r+dy)*(r+dy))-r);
  return sign*C;
 }
 // A periodic noise tile gives stone grain, fractured rims and strata independent of device DPR.
 function grain(){
  const len=512,size=len*len,tile=new Float32Array(size),detail=new Float32Array(size);
  let seed=57911+data.floor;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)-.5;
  for(let span=64;span;span>>=1){
   const n=len/span,lut=Float32Array.from({length:n*n},rand);
   for(let y=0;y<len;y++){
    const v=y/span,a=floor(v),b=(a+1)%n,t=smooth(v-a);
    for(let x=0;x<len;x++){
     const u=x/span,l=floor(u),r=(l+1)%n,f=smooth(u-l);
     const z=(lut[a*n+l]*(1-f)+lut[a*n+r]*f)*(1-t)+(lut[b*n+l]*(1-f)+lut[b*n+r]*f)*t;
     tile[y*len+x]+=z*sqrt(span)*.17;
     if(span<=16)detail[y*len+x]+=z*.74;
    }
   }
  }
  return {tile,detail};
 }
 let stream=null,doors=[],fringe=null;
 const riverCells=new Set(data.river.map(p=>floor(p.x/C)+','+floor(p.y/C)));
 function onStream(p){return riverCells.has(floor(p.x/C)+','+floor(p.y/C))}
 function bake(art){
  const canvas=document.createElement('canvas'),scale=.5;
  canvas.width=Math.ceil(width*scale);canvas.height=Math.ceil(H*scale);
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  const {tile,detail}=grain();
  const fieldStep=8,sw=Math.ceil(width/fieldStep)+2,sh=Math.ceil(H/fieldStep)+2;
  const bright=new Float32Array(sw*sh),d=new Float32Array(sw*sh);
  // Generate one coarse inverse projection per floor. Cache the inverse just for the three
  // door patches, so revealing a gate does not require re-baking the whole map.
  function field(x0,y0,x1,y1,lighting){
   for(let j=y0;j<y1;j++)for(let i=x0;i<x1;i++){
    const u=i*fieldStep,y=j*fieldStep,k=j*sw+i;
    let z=y;
    for(let a=0;a<4;a++)z=y+alt(u,z);
    const v=z-rise(u),x=u-drift(v);
    const dist=distance(x,v/F);
    const border=sat(min(u,y,width-u,H-y)/45);
    d[k]=-88+(max(-88,min(88,dist))+88)*border;
    if(lighting){
     const ax=(alt(u+12,z)-alt(u-12,z))/24,ay=(alt(u,z+12)-alt(u,z-12))/24;
     bright[k]=max(.63,min(1.28,(1+.68*ax+.94*ay)/sqrt(1+ax*ax+ay*ay)));
    }
   }
  }
  field(0,0,sw,sh,true);
  const material=document.createElement('canvas');material.width=material.height=512;
  const m=material.getContext('2d',{willReadFrequently:true});
  m.drawImage(art.floor,0,0,512,512);
  const texture=m.getImageData(0,0,512,512).data;
  material.width=material.height=1;
  const {cap,face,lip,path}=palette;
  const half=fieldStep*scale,sky=theme==='snow',hot=theme==='lava';
  // Render in strips: two small buffers plus the existing ground tile cache even at maximum quality.
  function paint(out,left,top,w,h,margin=false){
   for(let start=0;start<h;start+=112){
    const count=min(h-start,112),image=out.createImageData(w,count),buf=image.data;
    for(let jj=0;jj<count;jj++){
     const y=jj+start+top,j=floor(y/half),v=y/half-j;
     const front=min(sh-2,j+6),k1=front*sw,k0=j*sw;
     let value=0,step=0,shade=0,delta=0,lower=0,change=0;
     for(let xx=0,idx=jj*w*4;xx<w;xx++,idx+=4){
      const x=xx+left;
      if(margin){value=lower=-88;shade=1}else if(x%half===0){
       const i=x/half,a=k0+i,b=k1+i;
       value=d[a]+(d[a+sw]-d[a])*v;step=(d[a+1]+(d[a+sw+1]-d[a+1])*v-value)/half;
       lower=d[b]+(d[b+sw]-d[b])*v;change=(d[b+1]+(d[b+sw+1]-d[b+1])*v-lower)/half;
       shade=bright[a]+(bright[a+sw]-bright[a])*v;delta=(bright[a+1]+(bright[a+sw+1]-bright[a+1])*v-shade)/half;
      }
      const s=(y&511)*512+(x&511),noise=tile[s],f=detail[s];
      const k=s*4;
      const t=(((y*2+91)&511)*512+((x*2+21)&511))*4;
      const gap=value+noise*9+f*4,edge=lower+noise*12+f*4;
      // Light catches the upper left of each fracture. Smooth glacial shelves,
      // carved castle masonry and rough basalt share lighting but differ in grain.
      const slope=(tile[(s+513)&262143]-tile[(s-513)&262143])*.47+
       (tile[(s+1027)&262143]-tile[(s-1027)&262143])*.23;
      const grainLight=1+min(.45,max(-.48,slope))*(sky?.59:castle?.48:1);
      const relief=sat((-gap+42)/84);
      const rock=(texture[t]*.34+texture[t+1]*.47+texture[t+2]*.19)*.0022;
      const grit=(1+noise*.19+f*.14)*grainLight;
      const corridor=sat((gap+3)/6);
      const dim=.35+.44*smooth(gap*.044)+.21*smooth(gap*.017);
      const exposed=sat((edge+4)*.125);
      const course=castle?floor(y/9):0;
      const vein=abs(((castle?x+course*12+noise*.65:x+noise*6+f*1.3+y*.08)%(castle?24:17))-(castle?12:8));
      const seam=abs(((castle?y+noise*.47:y+noise*2.7+f*.8+x*.04)%(castle?9:7))-(castle?4.5:3.5));
      const stone=(.74+rock)*grit;
      const wall=stone*(1.27-.63*sat((gap+75)/78)-.34*sat(1.3-vein)-.34*sat(1-seam)
       +.16*sat(1-abs(seam-1.1))-.18*sat((edge-17)/25));
      const rim=sat(1-abs(edge-1)/(sky?9:6))*(.76+.24*grainLight);
      const ridge=stone*(.88-.15*sat(-gap/54)+.12*sat(1-abs(edge+10)/7))*(castle?1-.18*sat(1-seam)-.17*sat(1-vein):1);
      const b=exposed*wall*(1-rim),a=(1-exposed)*ridge*(1-rim),l=rim*stone;
      const light=dim*shade*(1+noise*.072+f*.039+(grainLight-1)*(.17+relief*.29));
      const soil=sky?.07:.11;
      const scatter=hot?max(0,(f+.6*noise-.73)*1.6)*(1-corridor):0;
      buf[idx]=corridor*(texture[k]*(1-soil)+path[0]*soil)*light+(1-corridor)*(cap[0]*a+face[0]*b+lip[0]*l)+scatter*158;
      buf[idx+1]=corridor*(texture[k+1]*(1-soil)+path[1]*soil)*light+(1-corridor)*(cap[1]*a+face[1]*b+lip[1]*l)+scatter*48;
      buf[idx+2]=corridor*(texture[k+2]*(1-soil)+path[2]*soil)*light+(1-corridor)*(cap[2]*a+face[2]*b+lip[2]*l)+scatter*9;
      buf[idx+3]=255;
      value+=step;lower+=change;shade+=delta;
     }
    }
    out.putImageData(image,0,start);
   }
  }
  paint(ctx,0,0,canvas.width,canvas.height);
  fringe=document.createElement('canvas');fringe.width=fringe.height=512;
  paint(fringe.getContext('2d'),0,0,512,512,true);
  // Three closed seals use exactly the same terrain function and material phase as the open floor.
  doors=[];
  for(const room of data.rooms){
   const [x,y]=room.door;
   if(grid[y][x]!==2)continue;
   const p=project(room.gate),i=(y+1)*across+x+1;
   const l=max(0,floor((p.x-362)/fieldStep)),t=max(0,floor((p.y-355)/fieldStep));
   const r=min(sw-1,l+91),b=min(sh-1,t+90);
   cells[i]=0;field(l,t,r+1,min(sh,b+8),false);
   const patch=document.createElement('canvas');patch.width=(r-l)*half;patch.height=(b-t)*half;
   paint(patch.getContext('2d'),l*half,t*half,patch.width,patch.height);
   cells[i]=1;field(l,t,r+1,min(sh,b+8),false);
   doors.push({room,patch,left:l*fieldStep,top:t*fieldStep});
  }
  ctx.scale(scale,scale);
  stream=CavernStream.create(data,theme,art,project);
  stream.paint(ctx);
  return canvas;
 }
 function live(c,view,scale,time,open){
  for(const {room,patch,left,top} of doors){
   if(open(room)||left>view.right||top>view.bottom||left+patch.width*2<view.left||top+patch.height*2<view.top)continue;
   c.drawImage(patch,left,top,patch.width*2,patch.height*2);
  }
  stream?.draw(c,view,scale,time);
 }
 // Continue the same rock face outside the playable footprint on wide devices.
 function margins(c,view){
  if(!fringe||view.left>=0&&view.top>=0&&view.right<=width&&view.bottom<=H)return;
  for(let y=floor(view.top/1024)*1024;y<view.bottom;y+=1024){
   for(let x=floor(view.left/1024)*1024;x<view.right;x+=1024){
    if(x<0||y<0||x+1024>width||y+1024>H)c.drawImage(fringe,x,y,1024.5,1024.5);
   }
  }
 }
 const scenery=new WeakMap();
 function dress(props){
  if(scenery.has(props))return scenery.get(props);
  const result=[];
  let seed=3821+data.floor;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const stone=theme==='snow'?'snow-rock':theme==='lava'?'lava-rock':theme==='jungle'?'bush-1':'rock';
  const edgeName=castle?'castle-armor-statue':stone;
  function place(name,x,y,size){
   result.push({name,x,y,size,shelf:18+rnd()*10,reflect:rnd()<.5});
  }
  for(const p of props){
   if(p.name==='waterfall'){result.push(p);continue}
   if(onStream(p))continue;
   const {x,y,name,size}=p;
   if(grid[floor(y/C)]?.[floor(x/C)]!==0||castle||name==='vines'||name==='lava-pool'){result.push(p);continue}
   const dx=(rnd()-.5)*37,dy=(rnd()-.5)*28;
   const tall=/tree|hut|support/.test(name);
   place(name,x+dx,y+dy,size*(.82+.27*rnd()));
   if(!tall&&rnd()>.27){
    const sign=dx<0?1:-1;
    place(stone,x+sign*(38+rnd()*21),y+dy+19+rnd()*28,45+rnd()*47);
    if(rnd()<.4)place(stone,x-sign*58,y+dy+24,29+rnd()*30);
   }
  }
  // Broken spurs around the outer rim break up the silhouette on wide screens.
  for(let n=0;n<3;n++){
   for(let y=-2*C;y<height+2*C;y+=C)for(const x of [-n*C,width+n*C]){
    if(rnd()<.62)place(edgeName,x+rnd()*78-39,y+rnd()*72,castle?155:150+rnd()*155);
   }
   for(let x=0;x<width;x+=C)for(const y of [-n*C,height+n*C]){
    if(rnd()<.57)place(edgeName,x+rnd()*101,y+rnd()*65,castle?155:160+rnd()*165);
   }
  }
  // The boss threshold owns its bordering rocks. Do not let a random ruin or a
  // tree canopy cover the stairs or a companion walking through the doorway.
  const gate=project(data.rooms.find(r=>r.bossEntrance).gate);
  const dressed=result.filter(p=>{
   const q=project(p),dx=Math.abs(q.x-gate.x),dy=q.y-gate.y;
   if(dy>=-75&&dy<=60&&dx<348)return false;
   const r=p.size||0;
   return !(dy>60&&dy-.86*r<154&&dx<120+.44*r);
  });
  scenery.set(props,dressed);
  return dressed;
 }
 return {project,bake,live,margins,dress,palette};
}
g.CavernSurface={create};
})(window);
