/* The royal court has a tiled ground layer and a separate front railing.
   Share the walk mask's crest and stair widths. Both surfaces are baked once. */
window.TownCourt=(()=>{
 'use strict';
 function create(plan,env){
  const {width,F,cx,tier,middle,country}=plan;
  const ice=country==='blue',fire=country==='red';
  const accent=ice?'#35518c':fire?'#832c20':'#12564a';
  const dark=ice?'#27394e':fire?'#4c291d':'#3e362d';
  const stone=ice?['#ffffff','#d7e6f7','#93a5c2','#53647b']:
              fire?['#ffeac0','#d6ac7e','#a16b4a','#6e3e2c']:
                   ['#fffae5','#dfcdab','#af9977','#726048'];
  const crest=x=>(middle(x)-tier.h*.5)*F;
  const railTop=Math.floor(crest(cx)-122),rails=document.createElement('canvas');
  const ranges=[];
  let left=132;
  for(const [x,span] of tier.paths){
    ranges.push([left,x-span/2+5]);
    left=x+span/2-5;
  }
  ranges.push([left,width-132]);
  function path(g,pts,col){
    g.beginPath();for(const [x,y] of pts)g.lineTo(x,y);
    g.closePath();g.fillStyle=col;g.fill();
  }
  function rect(g,x,y,w,h,col){g.fillStyle=col;g.fillRect(x,y,w,h)}
  function ramp(g,x,y,w,h,colors){
    const fill=g.createLinearGradient(x,y,x+w,y+h);
    colors.forEach((col,i)=>fill.addColorStop(i/(colors.length-1),col));
    return fill;
  }
  function diamond(g,x,y,r,s,col){path(g,[[x-r,y],[x,y-s],[x+r,y],[x,y+s]],col)}
  function trim(g,x,y,w,h){
    rect(g,x-1,y-1,w+2,h+2,'#372416aa');
    rect(g,x,y,w,h,'#dbb869');
    rect(g,x+.5,y+.5,w-1,h-1,'#ffecb793');
  }
  function bed(g,x,y,w,h){
    g.save();g.translate(x,y*F);g.scale(w,h*F);
    for(const [r,col] of [[1.10,'#30201044'],[1,'#564b3a'],[.96,stone[1]],[.88,stone[3]],[.83,ice?'#8da2b1':fire?'#714623':'#484e25']]){
      g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.fillStyle=col;g.fill();
    }
    g.restore();
  }
  function floor(g){
    const top=222*F,low=crest(cx)+74;
    g.save();
    // Keep the stone inside the city walls. The lip covers the curved cut.
    g.beginPath();g.moveTo(127,top);
    for(let x=127;x<=width-127;x+=4)g.lineTo(x,crest(x)+5);
    g.lineTo(width-127,top);g.closePath();g.clip();
    const tiles=g.createPattern(env.paving,'repeat');
    tiles.setTransform(new DOMMatrix().translate(cx,820*F).scale(.34,.34*F));
    rect(g,0,top,width,low,tiles);
    rect(g,0,top,width,low,ice?'#bbd7f2a0':fire?'#af572d70':'#eddaaa48');
    rect(g,0,top,width,low,ramp(g,0,top,0,low-top,[dark+'bb',dark+'21','#ffffff08','#fff6d515']));
    // Darker courses and narrow inlaid borders on the processional walk.
    const avenue=800*F;
    rect(g,127,avenue-39,width-254,78,dark+'36');
    for(const d of [-1,1]){
      const y=avenue+d*39;
      rect(g,127,y-5,width-254,10,dark+'8f');
      trim(g,127,y-4,width-254,1.7);trim(g,127,y+2,width-254,1.7);
      for(let x=cx%76;x<width-125;x+=76)diamond(g,x,y,7,4,'#ebcf87');
    }
    for(const [x,span] of tier.paths){
      const r=span/2-25;
      rect(g,x-r-5,avenue-46,2*r+10,low-avenue+46,tiles);
      rect(g,x-r-5,avenue-46,2*r+10,low-avenue+46,ice?'#c9e6ff95':fire?'#bf663070':'#eed9a647');
      for(const d of [-1,1]){
        rect(g,x+d*r-5,avenue-46,10,low-avenue+46,dark+'96');
        trim(g,x+d*r-1,avenue-46,2,low-avenue+46);
        for(const v of [-39,39]){
          diamond(g,x+d*r,avenue+v,14,9,'#f8d679');
          diamond(g,x+d*r,avenue+v,11,7,accent);
          diamond(g,x+d*r,avenue+v,5,3,'#ffe899');
        }
      }
    }
    for(const o of plan.trees)if(o.y<middle(o.x)-tier.h/2)bed(g,o.x,o.y,43,37);
    for(const d of [-1,1])bed(g,cx+d*408,860,176,34);
    g.restore();
  }
  function moulding(g,a,b,offset,thickness,colors){
    const points=[];
    for(let x=a;x<b;x+=7)points.push([x,crest(x)+offset]);
    points.push([b,crest(b)+offset]);
    for(let j=1;j<points.length;j++){
      const [x,y]=points[j-1],[u,v]=points[j];
      path(g,[[x-.6,y],[u+.6,v],[u+.6,v+thickness],[x-.6,y+thickness]],
        ramp(g,0,(v+y)*.5,0,thickness,colors));
    }
  }
  function spindle(g,x){
    const y=crest(x);
    const half=[[4,-46],[4,-40],[2.8,-38],[5,-32],[6,-28],[6,-24],[3,-20],[3,-17],[5,-15],[5,-10]];
    const points=half.map(([dx,dy])=>[x-dx,y+dy]);
    for(let i=half.length-1;i>=0;i--)points.push([x+half[i][0],y+half[i][1]]);
    path(g,points,ramp(g,x-6,0,12,0,[stone[2],stone[0],stone[1],stone[2],stone[3]]));
    for(const h of [42,16])rect(g,x-5,y-h,10,2,stone[3]);
    rect(g,x-6,y-14,12,4,stone[1]);rect(g,x-6,y-14,12,1,stone[0]);
  }
  function pier(g,x,y){
    const gold=['#6a411f','#ffef96','#bb852f','#5b3821'];
    rect(g,x-10,y-51,20,48,ramp(g,x-10,y,20,0,[stone[0],stone[1],stone[2],stone[3]]));
    for(const [dy,w,h] of [[-12,27,11],[-18,23,7],[-55,23,8],[-61,30,8]]){
      rect(g,x-w/2,y+dy,w,h,ramp(g,0,y+dy,0,h,stone));
    }
    path(g,[[x-15,y-61],[x-8,y-67],[x+8,y-67],[x+15,y-61]],stone[0]);
    rect(g,x-8,y-44,14,24,stone[3]);
    rect(g,x-7,y-43,12,22,accent);
    diamond(g,x-1,y-32,6,9,'#ffda79');diamond(g,x-1,y-32,3,5,'#ab6523');
    rect(g,x-12,y-51,24,2,ramp(g,x-12,y,24,0,gold));
    const fin=g.createRadialGradient(x-2,y-74,0,x,y-72,7);
    for(const [i,col] of ['#fffbd6','#ffde7e','#b97521','#4c2e19'].entries())fin.addColorStop(i/3,col);
    g.beginPath();g.arc(x,y-71,6.4,0,2*Math.PI);g.fillStyle=fin;g.fill();
    if(ice){
      g.beginPath();g.ellipse(x,y-64,13,3.5,0,0,2*Math.PI);g.fillStyle='#f5fcff';g.fill();
    }
  }
  function bake(g){
    rails.width=width;rails.height=194;
    const r=rails.getContext('2d');
    r.translate(0,-railTop);
    for(const [a,b] of ranges){
      const count=Math.max(1,Math.round((b-a)/155)),size=(b-a)/count;
      const spindles=Math.round(size/19);
      moulding(g,a,b,-20,44,['#16253300','#1b1a1e75','#1f160c00']);
      for(let i=0;i<count;i++){
        for(let j=1;j<spindles;j++)spindle(r,a+(i+j/spindles)*size);
      }
      moulding(r,a,b,-12,14,stone);
      moulding(r,a,b,-54,12,stone);
      moulding(r,a,b,-49,3,['#ffe6a2','#9c6729']);
      for(let i=0;i<=count;i++)pier(r,a+i*size,crest(a+i*size));
    }
  }
  function draw(c,x,y,z){
    const top=y+(railTop-tier.y*F)*z;
    if(top+rails.height*z<0||top>c.canvas.height/c.getTransform().d)return;
    c.drawImage(rails,x,top,width*z,rails.height*z);
  }
  return {floor,bake,draw,section:{drawType:'courtRail',x:0,y:tier.y,depthY:tier.y}};
 }
 return {create};
})();
