// Static ground is versioned with the maze. Never project actors, touch input,
// sight or fog onto a different coordinate system.
const SIZE=960, PAD=3, LIMIT=10;
const FOLDER=new URL('./art/ravine-1/',import.meta.url);
const ready=image=>image?.complete&&image.naturalWidth>0;
function load(key,priority){
 const image=new Image();
 image.decoding='async';
 image.fetchPriority=priority;
 image.src=new URL(key+'.webp',FOLDER).href;
 return image;
}
// The stance ring is a gameplay indicator. Add a soft cast shadow below
// it, without changing its position, color, size or visibility in a bush.
export function footShadow(c,x,y,large){
 c.save();
 c.translate(x,y);
 const scale=large?1.75:1;
 c.scale(scale,scale);
 c.transform(1,0,.25,.36,8,1);
 const shade=c.createRadialGradient(0,0,1,0,0,56);
 shade.addColorStop(0,'#080918be');
 shade.addColorStop(.51,'#0f0d1a64');
 shade.addColorStop(1,'#17122100');
 c.fillStyle=shade;c.fillRect(-56,-56,112,112);
 c.restore();
}
export class Ravine {
 constructor(arena,survival){
  this.arena=arena;
  this.prefix=survival?'wild':'siege';
  this.w=arena.width;
  this.h=Math.ceil(arena.height*.64);
  this.tiles=new Map();
  this.far=load(this.prefix+'-far','high');
 }
 draw(c,l,t,r,b){
  const x0=Math.max(0,Math.floor(l/SIZE)),y0=Math.max(0,Math.floor(t/SIZE));
  const x1=Math.min(Math.ceil(this.w/SIZE),Math.ceil(r/SIZE)),y1=Math.min(Math.ceil(this.h/SIZE),Math.ceil(b/SIZE));
  const count=(x1-x0)*(y1-y0),now=performance.now();
  let requests=0,complete=true;
  for(const tile of this.tiles.values())if(!tile.img.complete)requests++;
  // The overview also covers very large spectator/flight views and missing chunks.
  const far=ready(this.far);
  // In the common, fully resident case, draw each pixel only once.
  let covered=count<=LIMIT;
  for(let y=y0;covered&&y<y1;y++)for(let x=x0;x<x1;x++){
   if(!ready(this.tiles.get(y*32+x)?.img)){covered=false;break;}
  }
  if(far&&!covered)c.drawImage(this.far,0,0,this.w,this.h);
  if(count>LIMIT)return far;
  let next=null,nearest=Infinity;
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
   const dx=x*SIZE,dy=y*SIZE,k=y*32+x;
   const tile=this.tiles.get(k);
   if(tile)tile.used=now;
   if(!ready(tile?.img)){
    complete=false;
    if(!tile){
     const d=(dx+SIZE/2-(l+r)/2)**2+(dy+SIZE/2-(b+t)/2)**2;
     if(d<nearest){nearest=d;next={k,x,y};}
    }
    continue;
   }
   // Painted texel gutters overlap under fractional camera zoom. Never
   // snap individual tiles, or the paving would move under the actors.
   c.drawImage(tile.img,Math.max(0,dx-PAD),Math.max(0,dy-PAD));
  }
  if(next&&requests<3){
   if(this.tiles.size>=LIMIT){
    let oldest=Infinity,discard;
    for(const [k,tile] of this.tiles)if(tile.used<oldest){oldest=tile.used;discard=k;}
    this.tiles.delete(discard);
   }
   this.tiles.set(next.k,{img:load(this.prefix+'-'+next.x+'-'+next.y,'auto'),used:now});
  }
  return far||complete;
 }
}
// Slowly drifting particles sit in world space. Local caps keep them below
// the actors and out of ability indicators. Do not randomize on each frame.
export function drift(c,l,t,r,b,solo,now){
 const time=now*.001;
 c.save();
 for(let j=Math.floor(t/114)-1;j<=Math.floor(b/114)+1;j++){
  for(let i=Math.floor(l/142)-1;i<=Math.floor(r/142)+1;i++){
   const key=(Math.imul(i+77,73856093)^Math.imul(j+71,19349663))>>>0;
   const x=i*142+key%137+17*Math.sin(time*.86+(key&255));
   const frost=!solo&&x<2140,fire=!solo&&x>3440;
   const phase=(time*(.1+(key%47)*.001)+(key%521)/521)%1;
   const y=j*114+((key>>>9)%114)+(frost?1:-1)*(phase-.5)*(fire||frost?103:46);
   if(x<l||x>r||y<t||y>b)continue;
   const power=Math.sin(phase*Math.PI);
   c.globalAlpha=power*.14;
   c.fillStyle=frost?'#c8f5ff':fire?'#ff8839':'#faff93';
   c.beginPath();c.arc(x,y,3.8,0,Math.PI*2);c.fill();
   c.globalAlpha=power*.7;
   c.beginPath();c.ellipse(x,y,1.25,fire?2:1.35,.24,0,Math.PI*2);c.fill();
  }
 }
 c.restore();
}
// A stone gallery beyond the maze perimeter fills the wide camera
// near the edge. All of it is outside the playable grid.
export function gallery(c,layout,art,l,t,r,b){
 const {floor,outline,seats}=layout;
 c.save();
 const mask=new Path2D(floor);mask.rect(l-3,t-3,r-l+6,b-t+6);
 // Intersect the exterior with the current canvas.
 c.clip(mask,'evenodd');
 c.fillStyle='#212128';c.fillRect(l,t,r-l,b-t);
 if(ready(art)){
  if(!layout.texture){
   layout.texture=c.createPattern(art,'repeat');
   layout.texture?.setTransform(new DOMMatrix().scale(.41,.36));
  }
  c.fillStyle=layout.texture||'#433336';c.fillRect(l,t,r-l,b-t);
 }
 const rings=layout.gallery??=Array.from({length:9},(_,i)=>outline(-46-i*84));
 for(const [i,path] of rings.entries()){
  c.lineWidth=86;c.strokeStyle='rgba(10,17,28,'+Math.min(.92,.22+i*.095)+')';c.stroke(path);
  c.lineWidth=13;c.strokeStyle='#191720';c.stroke(path);
  c.lineWidth=5;c.strokeStyle=i<3?'#866547':'#493b37';c.stroke(path);
  c.lineWidth=2;c.strokeStyle=i<3?'#e4c476':'#7d6341';c.stroke(path);
 }
 // Recessed stone buttresses and lamps break up the rows.
 for(let i=1;i<seats.length;i+=3){
  const s=seats[i];
  if(s.x<l-800||s.x>r+800||s.y<t-800||s.y>b+800)continue;
  const ang=s.angle+((Math.abs(s.angle)<.78?s.y>layout.centerY:s.x<layout.centerX)?Math.PI:0);
  c.save();c.translate(s.x,s.y);c.rotate(ang);
  c.fillStyle='#110e16ab';c.fillRect(-20,-820,42,880);
  c.fillStyle='#4d423b';c.fillRect(-15,-820,30,880);
  c.fillStyle='#948061';c.fillRect(-14,-820,2,880);
  c.fillStyle='#271e20';c.fillRect(9,-820,4,880);
  for(let j=-1;j<9;j++){
   c.fillStyle='#17131a';c.fillRect(-15,-72-j*84,30,4);
  }
  c.fillStyle='#ad9467';c.fillRect(-21,17,42,22);
  c.fillStyle='#583824';c.fillRect(-18,21,36,13);
  c.translate(0,117);
  const halo=c.createRadialGradient(0,-97,1,0,-97,57);
  halo.addColorStop(0,'#fffaba');halo.addColorStop(.14,'#ffac40dd');halo.addColorStop(1,'#ff762000');
  c.fillStyle=halo;c.fillRect(-57,-154,114,114);
  c.beginPath();c.arc(0,-97,4,0,2*Math.PI);c.fillStyle='#ffeec1';c.fill();
  c.restore();
 }
 c.restore();
}
