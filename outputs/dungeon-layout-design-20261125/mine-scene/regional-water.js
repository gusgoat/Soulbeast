'use strict';

// World-space water for the regional walking maps. This pass sits below props,
// decks, pads and actors. It never writes to the navigation or collision maps.
globalThis.RegionalWater=(()=>{
 const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
 const TAU=2*Math.PI,N=64,reach=48;
 const sat=x=>Math.max(0,Math.min(1,x));
 const canvas=()=>document.createElement('canvas');
 const tiles=new Map(),wakes=[],lastWake=new WeakMap();
 let active,art,oasis,buffer,image,left,top,tick=-1,visible=false;
 const waves=new Float32Array(1024);
 for(let i=0;i<waves.length;i++)waves[i]=Math.sin(i*TAU/1024);
 const sin=u=>waves[u&1023];

 // Sample a narrow strip of the original overview above each visible wet
 // tile. A failed read (e.g. cross-origin artwork) leaves the depth pass intact.
 function sample(map,x,y){
  const im=oasis||map.preview;
  if(!im?.width||!im.height||art===false)return;
  try{
   if(!art){
    const layer=canvas();layer.width=N;layer.height=N+2*reach;
    art=layer.getContext('2d',{willReadFrequently:true});
   }
   art.clearRect(0,0,N,N+2*reach);
   if(oasis){
    const p=map.props.find(p=>p.key==='dressedOasis');
    art.drawImage(im,p.x-p.w/2-x,2*reach+p.y-p.h-y,p.w,p.h);
   }else art.drawImage(im,-x,2*reach-y,map.width,map.height);
   return art.getImageData(0,0,N,N+2*reach).data;
  }catch{art=false}
 }

 // Volcanic channels are part of the painting, separate from the blue pool.
 // Confine heat to molten pixels inside the two flows and behind the east arch.
 function lava(x,y){
  return (x>1050&&x<1162&&y>84&&y<218&&x>1088-(y-84)*.17&&x<1159-(y-84)*.15)||
   ((x-1102)/81)**2+((y-239)/24)**2<1||
   ((x-1313)/38)**2+((y-301)/19)**2<1||
   (x>509&&x<646&&y>140&&y<245&&x<566+(y-140)*.86);
 }
 function tile(map,l,t){
  const source=map.plan.source,level=source===2?map.well.level:'road';
  const depth=(x,y)=>x>=0&&y>=0&&x<map.width&&y<map.height?map.depth(x,y,level):0;
  const hot=source===7&&t<322&&l+N>509&&l<1352;
  let wet=false;
  // Sparse reject before any artwork read, especially for the winding mine.
  for(let j=1;j<N&&!wet;j+=4)for(let i=1;i<N;i+=4){
   if(depth(l+i,t+j)>0){wet=true;break}
  }
  if(!wet&&!hot)return null;
  const pixels=(source>=3||oasis)&&sample(map,l,t);
  const field=new Uint8ClampedArray(N*N*4);
  let any=false;
  for(let i=0;i<N;i++){
   const x=l+i+.5;
   let bank=-Infinity;
   if(wet&&pixels&&depth(x,t+.5)){
    for(let k=1;k<=reach;k++)if(!depth(x,t+.5-k)){bank=t-k;break}
   }
   for(let j=0;j<N;j++){
    const y=t+j+.5,p=(j*N+i)*4,q=p+2*reach*N*4;
    const d=wet?depth(x,y):0;
    if(!d){
     bank=t+j;
     if(hot&&pixels&&lava(x,y)){
      const r=pixels[q],g=pixels[q+1],b=pixels[q+2];
      const heat=sat((r-200)/42)*sat((g-b-32)/58)*sat((r-b-92)/53);
      if(heat>.01){field[p]=255;field[p+1]=heat*255;any=true}
     }
     continue;
    }
    // Respect the wet mask and also spare the lily pads, dry stair edges
    // and small painted stones embedded in it. No readback of the game view.
    const wetColor=pixels?sat((Math.min(pixels[q+1],pixels[q+2])-pixels[q]+6)/54)*pixels[q+3]/255:
     source===2?sat((d-.14)*7):1;
    if(!wetColor)continue;
    const distance=t+j-bank;
    let reflection=0;
    if(pixels&&distance<=reach){
     const k=q-2*distance*N*4;
     reflection=(pixels[k]*.27+pixels[k+1]*.54+pixels[k+2]*.19-98)*(1-distance/reach)*pixels[k+3]/255;
    }
    field[p]=Math.max(1,Math.min(254,d*310));
    field[p+1]=wetColor*255;
    field[p+2]=128+reflection;
    field[p+3]=255*sat((1-distance/(oasis?8:23))*.7);
    any=true;
   }
  }
  return any?field:null;
 }

 // Cross two advancing wave fronts. Their ridges focus a shifting mesh of
 // sunlight on the shallows while the deep centre receives less bottom light.
 function shade(map,l,t,field,time){
  const w=image.width,h=image.height,out=image.data;
  const cold=map.plan.source>=4&&map.plan.source!==7;
  const mine=map.mineField;
  const x0=Math.max(0,left-l),x1=Math.min(N,left+w-l);
  const y0=Math.max(0,top-t),y1=Math.min(N,top+h-t);
  const phase=time*168;
  for(let j=y0;j<y1;j++){
   const y=t+j,a=sin(78*y+phase),b=sin(135*y-phase*1.37),c=sin(30*y-phase*.6);
   let p=(j*N+x0)*4,k=((y-top)*w+l+x0-left)*4;
   for(let i=x0;i<x1;i++,p+=4,k+=4){
    const code=field[p];
    if(!code)continue;
    const x=l+i,weight=field[p+1]/255;
    if(code===255){
     const fall=x>1050&&x<1162&&y<220;
     const flow=sin(y*(fall?58:92)-phase*(fall?9:1.4)+sin(43*x)*160);
     const fire=.5+.3*flow+.2*sin(x*51+y*28-phase*2.2);
     out[k]=255;out[k+1]=95+156*fire;out[k+2]=6+90*fire*fire;
     out[k+3]=(55+73*fire)*weight;
     continue;
    }
    const d=code/255;
    const u=sin(x*31+y*17+phase*.48+90*c),r=sin(11*x-y*16-phase*.75+84*sin(13*y+16*x));
    const swell=sin(67*y+67*u-phase+90*r)+.48*sin(51*x+121*y+phase*1.28+190*r);
    const cross=sin(x*29+90*a+45*swell+phase*.4)+sin(y*58+140*u-phase*.87)+.57*sin(47*y+110*r+phase*.75);
    const ridge=Math.max(0,1-Math.abs(cross)*2.55);
    const caustic=ridge*ridge*(1-d*.72)*(.70+.28*r);
    const crest=Math.max(0,(swell-1.13)*2.4)*(.63+.37*u);
    const fringe=sat(1-Math.abs(d-.08-.035*u-.022*b)*19)*(.57+.43*r);
    const dx=Math.round((swell+b)*2);
    const q=i+dx<0||i+dx>=N||!field[p+dx*4]?p:p+dx*4;
    const mirror=(field[q+2]-128)*1.26-field[p+3]*.34;
    const light=caustic*185+crest*123+fringe*190+mirror+23*swell+12*c;
    out[k]=10+light+(cold?7:0);
    out[k+1]=(cold?126:172)-110*d+light;
    out[k+2]=(cold?186:163)-86*d+light;
    out[k+3]=weight*(47+31*d+40*fringe+49*crest+31*caustic+(mine?13:0));
   }
  }
 }

 function liquid(x,y){
  if(x<0||y<0||x>=active.width||y>=active.height)return false;
  const ix=Math.floor(x)%N,iy=Math.floor(y)%N;
  const field=tiles.get((Math.floor(y)-iy)*active.width+Math.floor(x)-ix);
  const p=(iy*N+ix)*4;
  return field&&field[p]>0&&field[p]<255&&field[p+1]>178;
 }

 // Fine details use the native screen resolution, independent of the coarse
 // shading buffer. Drops appear only in the rain of the jungle floor.
 function highlights(c,map,time){
  const rain=map.jungleTerrain,spacing=rain?16:23;
  c.save();c.lineCap='round';c.strokeStyle='#dbfff9';
  for(let y=Math.floor(top/12)*12;y<top+image.height;y+=12){
   for(let x=Math.floor(left/spacing)*spacing;x<left+image.width;x+=spacing){
    const seed=sin(83*x+59*y)*.5+.5;
    const age=(time*(.51+seed*.42)+seed*37)%1;
    if(age>.61)continue;
    const px=x+spacing*seed,py=y+5*sin(37*x+57*y);
    if(!liquid(px,py))continue;
    const pulse=Math.sin(Math.PI*age/.61);
    if(rain&&seed<.72){
     const radius=.36+age*6.3;
     if(!liquid(px-radius,py)||!liquid(px+radius,py))continue;
     c.lineWidth=.21;c.globalAlpha=.58*pulse;
     c.beginPath();c.ellipse(px,py,radius,radius*.35,0,0,TAU);c.stroke();
    }else{
     const length=.32+1.98*seed*pulse;
     if(!liquid(px-length,py)||!liquid(px+length,py))continue;
     c.lineWidth=.12+.21*pulse;c.globalAlpha=.65*pulse*pulse;
     c.beginPath();c.moveTo(px-length,py+.11);
     c.quadraticCurveTo(px,py-.28,px+length,py-.05);
     if(seed>.7){c.moveTo(px-.12,py-.48);c.lineTo(px+length*.49,py-.45)}
     c.stroke();
    }
   }
  }
  c.restore();
 }

 // Keep actual footprints behind swimmers. Each fading arc stays at its
 // original world position, so turning or stopping never drags it sideways.
 function movement(c,map,hero,time){
  function touch(actor){
   const {x,y}=actor;
   if(!actor.moving||x<left-10||y<top-10||x>left+image.width+10||y>top+image.height+10)return;
   if(!map.depth(x,y,actor.atlasLevel||actor.level||'road'))return;
   const prev=lastWake.get(actor);
   if(prev&&time>=prev.time&&time-prev.time<.21)return;
   const wake={x,y,time,size:actor===hero?1:.74};
   wakes.push(wake);lastWake.set(actor,wake);
  }
  touch(hero);
  for(const actor of map.patrols||[])if(actor.water)touch(actor);
  c.save();
  c.lineCap='round';c.strokeStyle='#d5fff6';
  for(let i=wakes.length-1;i>=0;i--){
   const {x,y,time:birth,size}=wakes[i],age=(time-birth)/1.15;
   if(age>=1||age<0){wakes.splice(i,1);continue}
   const radius=size*(2.1+age*(20-7*age));
   c.globalAlpha=(1-age)*.68;c.lineWidth=.17+(1-age)*.32;
   c.beginPath();
   for(let j=0;j<24;j++){
    const angle=j*TAU/24;
    const px=x+Math.cos(angle)*radius,py=y+Math.sin(angle)*radius*.38;
    if(!liquid(px,py)||!liquid(x+Math.cos(angle+.26)*radius,y+Math.sin(angle+.26)*radius*.38))continue;
    c.moveTo(px,py);c.ellipse(x,y,radius,radius*.38,0,angle,angle+.26);
   }
   c.stroke();
  }
  c.restore();
 }

 function draw(c,v,map,time,hero,oasisArt){
  if(!map?.regional||!map.depth)return;
  if(active!==map){
   active=map;art=null;oasis=oasisArt;tiles.clear();wakes.length=0;tick=-1;
  }
  // Recompose only the visible area at map resolution, anchored to whole
  // world pixels for stable motion. The original high-resolution art remains
  // on the main canvas. Bound both the tile cache and the scratch surface.
  const w=Math.min(map.width,Math.ceil(v.w)+12),h=Math.min(map.height,Math.ceil(v.h)+12);
  const frame=reduced?.matches?0:Math.floor(time*22)+1;
  if(!buffer||image.width!==w||image.height!==h){
   const layer=canvas();layer.width=w;layer.height=h;
   buffer=layer.getContext('2d');image=buffer.createImageData(w,h);tick=-1;
  }
  if(frame!==tick||v.x<left||v.y<top||v.x+v.w>left+w||v.y+v.h>top+h){
   tick=frame;visible=false;
   left=Math.floor(v.x)-6;top=Math.floor(v.y)-6;
   for(let t=Math.max(0,Math.floor(top/N)*N);t<top+h;t+=N){
    for(let l=Math.max(0,Math.floor(left/N)*N);l<left+w;l+=N){
     const id=t*map.width+l;
     if(!tiles.has(id)){
      if(tiles.size>=72)tiles.delete(tiles.keys().next().value);
      tiles.set(id,tile(map,l,t));
     }
     const data=tiles.get(id);
     if(!data)continue;
     if(!visible)image.data.fill(0);
     visible=true;shade(map,l,t,data,frame/22);
    }
   }
   if(visible)buffer.putImageData(image,0,0);
  }
  if(!visible)return;
  c.drawImage(buffer.canvas,left,top);
  if(!reduced?.matches){
   highlights(c,map,time);
   movement(c,map,hero,time);
  }
 }
 return {draw};
})();
