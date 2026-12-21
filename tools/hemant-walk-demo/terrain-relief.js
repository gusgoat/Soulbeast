// Fixed-view relief. All simulation coordinates, collision and travel distances stay on the original plane.
(function(g){
 'use strict';
 const step=16;
 const clamp=t=>Math.max(0,Math.min(1,t));
 function smooth(t){t=clamp(t);return t*t*(3-2*t);}
 const styles={
  green:{rise:42,length:1,sun:[.88,.79,.48],shade:[.96,.84,.58],seed:1},
  red:{rise:48,length:.86,sun:[.96,.77,.51],shade:[.94,1,.85],seed:9},
  blue:{rise:39,length:1.16,sun:[.44,.39,.33],shade:[1.03,.78,.49],seed:12}
 };

 // Distance from flat surfaces, in ground-plane screen units. Never move a bridge, lava flow or waterline.
 function clearance(cols,rows,data,F,island,water,lava){
  const mask=document.createElement('canvas');
  mask.width=cols;mask.height=rows;
  const c=mask.getContext('2d',{willReadFrequently:true});
  c.setTransform(1/step,0,0,1/step,.5,.5);
  c.lineCap=c.lineJoin='round';
  function path(points,thickness,solid=false){
   if(!points?.length)return;
   c.beginPath();
   for(const p of points)c.lineTo(p.x,p.y*F);
   if(solid){c.closePath();c.fill();}
   if(thickness){c.lineWidth=thickness;c.stroke();}
  }
  let rim;
  if(island){
   rim=Array.from({length:360},(_,i)=>data.coast(i*Math.PI/180));
   path(rim,0,true);
  }else if(data.regionLayout)path(data.regionPolygon,0,true);
  else c.fillRect(0,0,data.width,data.height*F);
  c.globalCompositeOperation='destination-out';
  if(rim)path([...rim,rim[0]],230);
  else if(data.regionLayout){
   for(const {a,b} of RegionCoast.contextSegments(data))path([a,b],272);
  }
  for(const lake of water?.lakes||[])path(lake.points,68,true);
  for(const river of water?.rivers||[])path(river.points,river.width+70);
  for(const b of water?.bridges||[])path([b.a,b.b],b.width+52);
  for(const a of lava?.pools||[]){
   c.beginPath();c.arc(a.x,a.y*F,a.radius*1.12+12,0,Math.PI*2);c.fill();
  }
  for(const a of lava?.cracks||[]){
   c.beginPath();c.arc(a.x,a.y*F,a.length*.54+12,0,Math.PI*2);c.fill();
  }
  const alpha=c.getImageData(0,0,cols,rows).data,dist=new Float32Array(cols*rows);
  for(let y=1;y<rows-1;y++)for(let x=1,i=y*cols+1;x<cols-1;x++,i++){
   if(alpha[4*i+3]===255)dist[i]=Math.min(14,dist[i-1]+1,dist[i-cols]+1,dist[i-cols-1]+1.414,dist[i-cols+1]+1.414);
  }
  for(let y=rows-2;y>0;y--)for(let x=cols-2,i=y*cols+x;x>0;x--,i--){
   dist[i]=Math.min(dist[i],dist[i+1]+1,dist[i+cols]+1,dist[i+cols-1]+1.414,dist[i+cols+1]+1.414);
  }
  return dist;
 }

 function create({data,F,country,island=false,water,lava}){
  const cols=Math.ceil(data.width/step)+1,rows=Math.ceil(data.height*F/step)+1;
  const style=styles[country]||styles.green;
  let grid=null;
  function height(x,y){
   if(!grid||x<=0||y<=0||x>=data.width||y>=data.height)return 0;
   const u=x/step,v=y*F/step,i=(u|0)+(v|0)*cols,tx=u%1,ty=v%1;
   return (grid[i]*(1-tx)+grid[i+1]*tx)*(1-ty)+(grid[i+cols]*(1-tx)+grid[i+cols+1]*tx)*ty;
  }
  function hills(){
   const d=clearance(cols,rows,data,F,island,water,lava),h=new Float32Array(d.length);
   const phase=style.seed+(island?4:0),length=style.length*(island?.84:1),gain=style.rise*(island?.76:1);
   for(let y=1;y<rows-1;y++)for(let x=1,i=y*cols+1;x<cols-1;x++,i++){
    if(!d[i])continue;
    // Broad folds broken up by wandering, softer secondary shelves.
    const u=x*step/length+phase*110,v=y*step/length+phase*73;
    const a=u+36*Math.sin(v/90)+15*Math.sin((u-v)/59);
    const b=v+44*Math.sin(u/123)+14*Math.cos((v+u)/45);
    const field=.46*Math.sin(a/136+b/133)+.31*Math.cos(b/95-a/180)+.23*Math.sin(a/67+b/92);
    const ridge=smooth((field+.19)/.35);
    const shape=.32+.33*field+.28*ridge+.07*Math.sin((a-b)/51)+.04*Math.cos((a+b)/32);
    h[i]=smooth((d[i]-.4)/9.5)*gain*Math.max(0,shape);
   }
   // Limit local gradients to keep the projection one-to-one even on a short steep bank.
   for(let i=cols+1;i<h.length-cols-1;i++)h[i]=Math.min(h[i],h[i-cols]+step*.44,h[i-1]+step*.55);
   for(let i=h.length-cols-2;i>=cols+1;i--)h[i]=Math.min(h[i],h[i+cols]+step*.44,h[i+1]+step*.55);
   return h;
  }
  function bake(canvas,scale){
   const w=canvas.width,h=canvas.height,c=canvas.getContext('2d');
   const elevation=hills(),light=new Float32Array(elevation.length);
   const {sun,shade}=style;
   // Terrain normals and soft occlusion from the ridge to the northwest.
   for(let y=1;y<rows-1;y++)for(let x=1,i=y*cols+1;x<cols-1;x++,i++){
    if(!elevation[i])continue;
    const dx=(elevation[i+1]-elevation[i-1])/(2*step);
    const dy=(elevation[i+cols]-elevation[i-cols])/(2*step);
    const bend=(elevation[i]*4-elevation[i-1]-elevation[i+1]-elevation[i-cols]-elevation[i+cols])/step;
    const shadow=x>3&&y>3?Math.max(0,(elevation[i-3*cols-3]-elevation[i])/68-.11):0;
    light[i]=Math.max(-.43,Math.min(.32,(dx*.58+dy*.88+1)/Math.sqrt(1+dx*dx+dy*dy)-1+bend*.16-shadow*.34));
   }
   // Invert the projection once. Reads are always on or below the destination row,
   // so a strip can be resampled in place without a second full-sized background.
   const src=new Float32Array(cols),lit=new Float32Array(cols),cell=scale*step;
   const strip=160,extra=Math.ceil(style.rise*scale)+3;
   for(let y0=0;y0<h;y0+=strip){
    const count=Math.min(h-y0,strip);
    let pixels;
    try{pixels=c.getImageData(0,y0,w,Math.min(h-y0,count+extra));}
    catch(e){if(e.name==='SecurityError'&&y0===0)return false;throw e;}
    const buf=pixels.data;
    for(let y=0;y<count;y++){
     const screen=y0+y+.5,row=Math.floor(screen/cell);
     for(let col=0;col<cols;col++){
      let j=row*cols+col,nextY=(row+1)*cell-elevation[j+cols]*scale;
      while(nextY<screen&&j+2*cols<elevation.length){j+=cols;nextY+=cell+(elevation[j]-elevation[j+cols])*scale;}
      const s=(nextY-screen)/(cell+(elevation[j]-elevation[j+cols])*scale);
      src[col]=(elevation[j]*s+elevation[j+cols]*(1-s))*scale;
      lit[col]=light[j]*s+light[j+cols]*(1-s);
     }
     for(let x=0,k=0;x<w;k++){
      const end=Math.min(w,Math.ceil((k+1)*cell-.5));
      if(src[k]===0&&src[k+1]===0){x=end;continue;}
      const dz=(src[k+1]-src[k])/cell,dl=(lit[k+1]-lit[k])/cell;
      let z=src[k]+(x+.5-k*cell)*dz,l=lit[k]+(x+.5-k*cell)*dl;
      for(;x<end;x++,z+=dz,l+=dl){
       const offset=Math.max(0,Math.min(h-y0-y-1,z)),dy=offset|0,t=offset-dy;
       const dest=(y*w+x)*4,a=dest+dy*w*4,b=t?a+w*4:a,ink=l>0?sun:shade;
       buf[dest]=(buf[a]+t*(buf[b]-buf[a]))*(1+l*ink[0]);
       buf[dest+1]=(buf[a+1]+t*(buf[b+1]-buf[a+1]))*(1+l*ink[1]);
       buf[dest+2]=(buf[a+2]+t*(buf[b+2]-buf[a+2]))*(1+l*ink[2]);
       buf[dest+3]=buf[a+3]+t*(buf[b+3]-buf[a+3]);
      }
     }
    }
    c.putImageData(pixels,0,y0,0,0,w,count);
   }
   grid=elevation;
   return true;
  }
  function lamps(poles){return poles.map(o=>({x:o.x,y:o.y-height(o.x,o.y)/F}));}
  return {height,bake,lamps};
 }
 g.WalkRelief={create};
})(window);
