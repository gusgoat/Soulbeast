/* Cache the expensive work on the ground sheet once. Keep occluders in depth order. */
window.TownScenery=(()=>{
'use strict';
function create(plan,env){
 const {capital,village,country,width,height,F,cx,cy,tier,middle,stream}=plan;
 const winter=country==='blue',volcanic=country==='red';
 const colour=winter?'#7294aa':volcanic?'#a1572b':'#81865e';
 const court=capital?TownCourt.create(plan,env):null;
 const tile=country==='green'?0:country==='red'?1:2;
 const crown=winter?'hemant-walk-preview/city-0-v1.png.webp':'country-walk/'+country+'/capital.png.webp';
 function load(path){
  const img=new Image();
  const done=new Promise(resolve=>{img.onload=img.onerror=resolve;img.src=new URL(path,document.baseURI).href});
  return {img,done};
 }
 const quarter=load('quarter-art.webp?v=1'),palace=capital?load('../../assets/'+crown):null;
 const ready=Promise.all([quarter.done,palace?.done,stream?.ready]);
 let state=LivingEnvironment.hash('relief'+country+width);
 const random=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
 function spot(g,x,y,rx,ry,tone){
   g.save();g.translate(x,y);g.scale(rx,ry);
   const grad=g.createRadialGradient(0,0,.06,0,0,1);
   grad.addColorStop(0,tone);grad.addColorStop(1,'rgba(10,25,22,0)');
   g.fillStyle=grad;g.fillRect(-1,-1,2,2);g.restore();
 }
 function rect(g,x,y,w,h,col){g.fillStyle=col;g.fillRect(x,y,w,h)}
 function polygon(g,points,col){
   g.fillStyle=col;g.beginPath();for(const [x,y] of points)g.lineTo(x,y);g.closePath();g.fill();
 }
 function wash(g,y,h,colors){
   const gr=g.createLinearGradient(0,y,0,y+h);
   colors.forEach((col,i)=>gr.addColorStop(i/(colors.length-1),col));return gr;
 }
 function stone(g,x,y,w,h,lit=false){
   rect(g,x,y,w,h,winter?'#324857':volcanic?'#492d25':'#393b31');
   const stops=lit?(winter?['#edf6f9','#bfcad3','#839aae']:volcanic?['#facc92','#b98860','#895338']:['#f7e8b5','#c1b78f','#8e836c']):
       (winter?['#8c9ba8','#667688','#435261']:volcanic?['#a77252','#80553c','#54372b']:['#999678','#787554','#454938']);
   rect(g,x+1,y+.8,w-1.8,h-1.7,wash(g,y,h,stops));
   rect(g,x+1,y+1.3,w-2,1.1,'#fffbe05c');
   rect(g,x+1,y+1.6,1,h-2,'#fffbe045');
   rect(g,x+1,y+1,w-2,h-2,'rgba(39,24,9,'+(random()*.19)+')');
   for(let n=0;n<w*h/22;n++){
     rect(g,x+random()*(w-2),y+random()*(h-1),.7+random()*1.6,.8,random()>.5?'#14101a44':'#fffaea55');
   }
 }
 function post(g,x,y,r){
   spot(g,x+5,y+3,27,8,'#1121228f');
   stone(g,x-r*.55,y-r*.95,r*1.1,r);
   stone(g,x-r*.36,y-r*2.55,r*.72,r*1.68,true);
   rect(g,x-r*.4,y-r*1.32,r*.8,3,'#806434');
   stone(g,x-r*.64,y-r*2.8,r*1.28,r*.54,true);
   polygon(g,[[x-r*.65,y-r*2.8],[x-r*.32,y-r*3.06],[x+r*.31,y-r*3.06],[x+r*.65,y-r*2.8]],winter?'#e8faff':'#ddd0a0');
   const top=y-r*3.34,glow=g.createRadialGradient(x-r*.15,top-r*.15,.5,x,top,r*.47);
   glow.addColorStop(0,'#fff7bf');glow.addColorStop(.55,'#da9b43');glow.addColorStop(1,'#553b22');
   g.beginPath();g.arc(x,top,r*.36,0,Math.PI*2);g.fillStyle=glow;g.fill();
 }
 function stairs(g,mid,w){
   const y=middle(mid)*F,hh=tier.h*F,start=y-hh*.58,end=y+hh*.64;
   const n=capital?14:village?7:10,step=(end-start)/n;
   spot(g,mid+6,end+1,w*.84,18,'#1725298c');
   for(let i=0;i<n;i++){
     const k=i/n,Y=start+step*i,span=w-18+36*k;
     const count=Math.ceil(span/61);
     for(let j=0;j<count;j++)stone(g,mid-span*.5+j*span/count,Y,span/count+.7,step+.45,true);
     rect(g,mid-span/2,Y+step*.70,span,step*.28,'#38261880');
     if(i%4===3)rect(g,mid-span/2,Y+1.2,span,1.5,'#fff6dd97');
   }
   for(const d of [-1,1]){
     const a=mid+d*(w*.5-6),b=a+18*d;
     polygon(g,[[a-11,start],[a+11,start],[b+12,end],[b-12,end]],'#38352b');
     for(let i=0;i<n;i++){
       const X=a+18*d*i/n,Y=start+step*i;
       stone(g,X-10,Y-12,20,step+3,true);rect(g,X-9,Y-11,18,step+2,'#ffd29542');
     }
     if(!capital)post(g,a,start-2,village?10:14);
     post(g,b,end+5,village?11:15);
   }
 }
 function relief(g){
   // The elevated bank curves on either side of each staircase. Paint its
   // face in a temporary strip, then project that strip along the crest.
   const hh=Math.round(tier.h*F),strip=document.createElement('canvas');
   strip.width=width;strip.height=hh+112;
   const s=strip.getContext('2d'),top=60;
   rect(s,0,0,width,top,wash(s,0,top,['#fff2bf00','#fff7c354']));
   rect(s,0,top+hh-9,width,52,wash(s,top+hh-9,52,['#1c2926ae','#1c271951','#1e201300']));
   rect(s,0,top,width,hh,'#383d2e');
   const n=capital?7:village?4:5;
   for(let row=0;row<n;row++){
     for(let x=-41*random();x<width;){
       const w=23+Math.floor(random()*29);stone(s,x,top+row*hh/n,w,hh/n+.55);x+=w;
     }
   }
   rect(s,0,top,width,hh,wash(s,top,hh,['#111615c8','#17252624','#2b3514ac']));
   for(let x=-8;x<width;x+=49)stone(s,x,top-9,49,14,true);
   for(let x=12;x<width;x+=183){
    stone(s,x,top+1,25,hh-4);stone(s,x-4,top-12,33,16,true);
    stone(s,x-4,top+hh-14,33,17);
   }
   // Bushes tuck the masonry into the bank, with trailing strands over the joints.
   for(let x=18;x<width-30;x+=20+random()*54){
    if(tier.paths.some(([m,w])=>Math.abs(x-m)<w/2+26))continue;
    const vines=3+random()*6;
    for(let i=0;i<vines;i++){
      const u=x+random()*36,h=random()*hh*.7;
      for(let y=top-3;y<top+h;y+=3.4){
       const leaf=u+1.3*Math.sin(y/7)+random()*6;
       s.fillStyle="#151a16a8";s.beginPath();s.ellipse(leaf+1,y+2,2.6,3.5,.6,0,6.29);s.fill();
       s.fillStyle=winter?['#c3d1d6','#e7f5ff','#667c72'][i%3]:volcanic?['#774532','#8f6928','#cc8b37'][i%3]:['#364723','#6a8c33','#8a9d44'][Math.floor(random()*3)];
       s.beginPath();s.ellipse(leaf,y,1.4+random(),2+random()*2,(random()*2)-1,0,6.29);s.fill();
      }
    }
   }
   for(let x=0;x<width;x++)g.drawImage(strip,x,0,1,strip.height,x,Math.round(middle(x)*F-hh/2-top),1,strip.height);
   for(let x=116;x<width-100;x+=38+random()*63){
     if(tier.paths.some(([m,w])=>Math.abs(x-m)<w/2+53))continue;
     const h=21+random()*38,y=middle(x)*F+(!capital&&random()<.28?-1:1)*hh*.5;
     spot(g,x,y,h,.34*h,'#1f2c1d99');
     if(env.bush?.naturalWidth)g.drawImage(env.bush,x-h*.7,y-h*.76,1.4*h,h);
   }
   for(const [mid,w] of tier.paths)stairs(g,mid,w);
 }
 function pavement(g,x,y,r){
   // Inlaid sunburst of the royal processional road.
   g.save();g.translate(x,y*F);g.scale(1,F);
   for(const [rad,sw,col] of [[r,12,'#44342150'],[r-1,8,'#f6dc92aa'],[r-5,3,'#55463599'],[r-17,1.8,'#44311999'],[r-18,2,'#eae3be99']]){
    g.beginPath();g.arc(0,0,rad,0,6.29);g.strokeStyle=col;g.lineWidth=sw;g.stroke();
   }
   for(let k=0;k<48;k++){
    g.rotate(Math.PI/24);
    polygon(g,[[0,r-1],[-4,r-10],[0,r-(k%3?17:26)],[4,r-10]],k%3?'#4a462888':'#eab04e');
   }
   g.restore();
 }
 function paint(g,sites){
   g.save();
   court?.floor(g);
   const upper=tier.y*F;
   rect(g,0,0,width,upper,wash(g,0,upper,[winter?'#50789e44':'#36221e59','#fff3cd04','#fff3bd37']));
   rect(g,0,upper,width,height*F-upper,wash(g,upper,height*F-upper,['#23332645','#25231000',colour+'14','#1a20283b']));
   // Faint pools of light and weathered areas break up tiled lawns.
   for(let i=0;i<(capital?140:village?28:53);i++){
     const radius=40+random()*202;
     spot(g,random()*width,random()*height*F,radius,radius*.53,i%3?'#191f1829':'#ffffa939');
   }
   for(const site of sites.concat(plan.landmarks)){
     if(!site.w||site.kind==='gate')continue;
     const w=site.w;
     spot(g,site.x+w*.07,site.y*F,w*.79,w*.22,'#142124ae');
     spot(g,site.x,site.y*F+3,w*.6,w*.117,'#161718a5');
   }
   if(!village)pavement(g,cx,cy,capital?208:177);
   if(capital){pavement(g,cx,2615,137);pavement(g,cx,784,139)}
   relief(g);court?.bake(g);stream?.paint(g);plan.spring?.paint(g);g.restore();
 }
 function draw(c,o,x,y,z,hero,overview,sprite,t){
  const w=o.w*z,big=o.kind==='palace',im=big?palace.img:quarter.img;
  const h=big?w*im.naturalHeight/(im.naturalWidth||1):w;
  if(!im.naturalWidth||x<-w||x>c.canvas.width+w||y+h*.2<0||y-h>c.canvas.height)return;
  // Preserve a silhouette behind a high roof without hiding the walking avatar.
  const fade=!overview&&hero.y<o.y&&Math.abs(hero.x-o.x)<o.w*.46&&(o.y-hero.y)*F<o.w*.95;
  c.save();if(fade)c.globalAlpha=.38;
  if(big){
    sprite(x,y).drawImage(im,x-.5*w,y-.926*h,w,h);
    if(!overview)LivingEnvironment.bird(c,x+w*.29,y-h*.67,z,t,126);
  }else{
    const cell=im.naturalWidth/3,col=o.kind==='home'?0:o.kind==='pavilion'?1:2;
    c.translate(x,y);if(o.mirror)c.scale(-1,1);
    sprite(x,y).drawImage(im,cell*col,cell*tile,cell,cell,-w/2,-h*.929,w,h);
  }
  c.restore();
 }
 function map(c,sx,sy,q,sites,focus,hero){
   c.save();c.textAlign='center';c.textBaseline='middle';
   const w=width*q;
   c.lineWidth=1.25;c.strokeStyle='#c19b54';
   c.strokeRect(sx(0),sy(0),w,height*F*q);
   if(capital){
    c.font='bold '+Math.max(10,Math.min(14,q*58))+'px Tahoma,sans-serif';
    for(const [x,y] of [[cx,820],[2810,1430],[2400,2085],[cx,2615]]){
     const label=plan.district(x,y),span=c.measureText(label).width+12,X=sx(x),Y=sy(y);
     c.fillStyle='rgba(7,25,29,.85)';c.strokeStyle='#dbbd7f';c.lineWidth=.8;
     c.beginPath();c.roundRect(X-span*.5,Y-9,span,18,6);c.fill();c.stroke();
     c.fillStyle='#ffe7b3';c.fillText(label,X,Y+1);
    }
   }
   const r=Math.max(7.5,Math.min(11,w/48));
   c.font='bold '+(r+1)+'px Tahoma,sans-serif';
   for(let i=0;i<sites.length;i++){
    const s=sites[i],X=sx(s.x),Y=sy(s.y),active=s.id===focus;
    c.beginPath();c.arc(X,Y,r,0,Math.PI*2);c.fillStyle=active?'#ffee98':'#142423ed';c.fill();
    c.strokeStyle=active?'#ffb638':'#edc57a';c.lineWidth=active?3:1;c.stroke();
    c.fillStyle=active?'#26190c':'#fff7db';c.fillText(String(i+1),X,Y+.5);
    if(active){
     c.beginPath();c.arc(X,Y,r+4,0,Math.PI*2);c.strokeStyle='#fffbc5';c.lineWidth=2;c.stroke();
    }
   }
   WalkMapSymbols.draw(c,'person',sx(hero.x),sy(hero.y),15,'#91f6ff');c.restore();
 }
 return {ready,paint,draw,court,map,atlas:quarter.img};
}
return {create};
})();
