// Source percentages [first clear floor, bottom, left, right] measured on the uncropped art.
// Keep the back edge above the tips of the first hexes (102 - 43*cos(45°) = 71.6).
window.paintHexGround = (() => {
  const bounds = {
    'training-1':[46], 'training-2':[46], 'training-3':[49], 'training-4':[47],
    'moon-1':[67,100,6,94], 'moon-2':[60,96,5,95], 'moon-3':[64], 'moon-4':[62],
    'desert-1':[56], 'desert-2':[48], 'desert-3':[61], 'desert-4':[49],
    'dragon-1':[72,98,6,94], 'dragon-2':[59], 'dragon-3':[65], 'dragon-4':[52],
    'immortal-1':[52], 'immortal-2':[57,100,4,90], 'immortal-3':[66], 'immortal-4':[56],
    'heaven-1':[68], 'heaven-2':[61], 'heaven-3':[55], 'heaven-4':[65],
    'darkforest-1':[55], 'darkforest-2':[51], 'darkforest-3':[55], 'darkforest-4':[54],
    'castle-basement':[54], 'castle-prison':[65], 'castle-music':[55], 'castle-dining':[53],
    'castle-lounge':[47], 'castle-armory':[45], 'castle-laboratory':[52], 'castle-ritual':[49],
    'castle-library':[56], 'castle-banquet':[49], 'castle-treasury':[46], 'castle-throne':[75],
    'colosseum-1':[64], 'colosseum-2':[54], 'colosseum-3':[47], 'colosseum-4':[49],
    'dungeon-1':[57,100,5,95], 'dungeon-2':[56], 'dungeon-3':[67], 'dungeon-4':[55],
    'dungeon-5':[54,100,10,96], 'dungeon-6':[55,100,5,95], 'dungeon-7':[45],
    'tower-lower':[52], 'tower-upper':[46], 'pvp-arena':[49],
    'war-capital':[54], 'war-village':[55], 'raid-camp':[50],
    // Country and island encounters can send their own background after setup.
    'arena-v2':[66], 'boss-v2':[65], 'desert-v2':[56,93,22,78],
    'forest-v2':[58,85,12,88], 'fortress-v2':[63], 'mist-v2':[61,93,14,86],
    'ruins-v2':[59,94,9,91], 'throne-v2':[57,89], 'training-v2':[48,89,34,97],
    'volcano-v2':[53,82,16,84], 'world-v2':[57,93],
    'battle-coast-v1':[47,91,8,92], 'battle-forest-v1':[45,77,16,84],
    'battle-mountain-v1':[46,79,12,88], 'battle-snow-v1':[45,88,12,88],
    'battle-volcano-v1':[46,82,13,87]
  };
  const file = src => src.split(/[?#]/)[0].split('/').pop().replace(/\.webp$/i,'');
  const names = new Map(Object.entries(labScenes).map(([id,src]) => [file(src),id]));
  let active, observer;
  function layout() {
    const board = document.getElementById('board');
    const {width:w,height:h} = board.getBoundingClientRect();
    if (!w || !h) return;
    // Match the board's xMidYMax meet transform, including spare space on tall or wide screens.
    const {width,height} = board.viewBox.baseVal;
    const scale = Math.min(w/width,h/height);
    const span = Math.ceil(w/scale), left = (width-span)/2;
    const [top,bottom=100,leftClip=0,rightClip=100] = active;
    const wide = height===456 && (102-43*Math.SQRT1_2+Math.max(0,h/scale-height))/span < .235 && active.length>6;
    const x=wide?active[5]:leftClip,right=wide?active[6]:rightClip;
    const edge = height===456 ? 102-43*Math.SQRT1_2 : 62, topSpace = edge + Math.ceil(h/scale-height);
    const skyHeight = Math.max(topSpace+1, Math.round(span*2/3*top/(right-x)));
    const minSky=height===456?Math.min(top,(active[4]||Math.max(18,top*.38))*Math.min(1,Math.max(.67,9*topSpace/span))):0;
    const visibleSky=Math.min(top,Math.max(minSky,topSpace*top/skyHeight));
    function place(id,y,depth,from,to) {
      const pane = document.getElementById(id);
      pane.setAttribute('x',left);
      pane.setAttribute('width',span);
      pane.setAttribute('y',y);
      pane.setAttribute('height',depth);
      pane.setAttribute('viewBox',[x,from,right-x,to-from].join(' '));
    }
    // Keep the architecture upright. Only the ground fills the play area.
    place('hexHorizon',edge-topSpace,topSpace+1,top-visibleSky,top+visibleSky/topSpace);
    place('hexFloor',edge,height-edge+1,top,bottom);
  }
  return (scene,override) => {
    const src = override || labScenes[scene] || labScenes['training-1'];
    const key = file(src);
    const name = names.get(key) || (Object.hasOwn(bounds,key) ? key : scene);
    active = bounds[name] || [65];
    if(document.getElementById('board').viewBox.baseVal.height===456){
      const adjusted={"training-v2": [40.0, 89, 34, 97, 17.8, 33.0, 100], "forest-v2": [50.5, 85, 12, 88, 22.0, 3.0, 97.0], "battle-snow-v1": [40.6, 88, 12, 88, 20.5, 2.5, 97.5], "desert-v2": [50.9, 93, 22, 78, 21.0, 21.0, 80.0], "volcano-v2": [47.0, 82, 16, 84, 25.0, 0, 100], "ruins-v2": [49.0, 94, 9, 91, 24.0, 1.5, 98.5], "battle-coast-v1": [44.1, 91, 8, 92, 23.1, 1.0, 99.0], "throne-v2": [54.0, 89, 0, 100, 28.000000000000004, 0, 100]};
      if(key in adjusted)active=adjusted[key];
    }
    window.paintHexGround.source={src,name,bounds:active};
    window.paintHexGround.resize=layout;
    document.getElementById('labScenery').setAttribute('href',src);
    if (!observer && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(layout);
      observer.observe(document.getElementById('board'));
    }
    layout();
  };
})();

// Bake a static hill layer once per battlefield. The tile polygons remain the input surface.
window.SoulBattleHills=(()=>{
 const textures={
  rock:'dungeon-mine-v1/rock.webp',frostrock:'dungeon-later-v1/snow-rock-v1.webp',
  lavarock:'dungeon-later-v1/lava-rock-v1.webp',sandrock:'dungeon-desert-v1/rock-v1.webp',
  mossrock:'island-props/green-rock.webp',grass:'town-walk-preview/grass-v1.png.webp',
  snow:'hemant-walk-preview/snow-v1.png.webp'
 };
 const base=new URL('../assets/',document.currentScript.src);
 const W=610,H=456,ht=30,R=43,K=Math.SQRT1_2,T=R*Math.sqrt(3),D=R*K*1.5;
 const fieldEdge=102-R*K;
 const vec=[[1,0],[0,1],[-1,1],[-1,0],[0,-1],[1,-1]];
 const xy=p=>[p.x,p.y-(p.top?ht:0)];
 const pt=(p,i,h=p.top?ht:0)=>[p.x+R*Math.cos((i-.5)*Math.PI/3),p.y+R*K*Math.sin((i-.5)*Math.PI/3)-h];
 const terrain=()=>active;
 let c,active,ramps,img,crop,stamp=0;
 let rims=[];
 const groundCrop=()=>crop;
 const horizons={"training":[0.4,0.178,0.33,1],"forest":[0.505,0.22,0.03,0.97],"battlesnow":[0.406,0.205,0.025,0.975],"desert":[0.509,0.21,0.21,0.8],"volcano":[0.47,0.25,0,1],"ruins":[0.49,0.24,0.015,0.985],"coast":[0.441,0.231,0.01,0.99],"throne":[0.54,0.28,0,1]};
const terrainSet=[["training","ลานฝึกผู้ผนึก","ทุ่งหญ้า",[34,97,48,89],"rock","a69b45 6b702a 45471f fff6c1 603c0f b59c6a d4bd87 bca574 5b4634 2c2015 ffe7ab","training-v2"],["forest","ป่าแสงจันทร์","ป่าลึก",[12,88,58,85],"mossrock","a2cd7f 537336 1e4028 9ee5d8 042529 879976 9aa68e 94a07d 445446 182822 e0f1c2","forest-v2"],["battlesnow","ทุ่งหิมะเหมันตคีรี","ทุ่งหิมะ",[12,88,45,88],"frostrock","f3ffff b0d6eb 6390ae f4fdff 335788 abc5db cbe5ed a0bdd5 5e7890 283d5a f9ffff","battle-snow-v1"],["desert","ทะเลทรายสุสานทอง","ทะเลทราย",[22,78,56,93],"sandrock","ffdd91 d59654 9e603a fff1ad 9c4d0e d59456 ecaf6e e4a461 8b512e 512e20 ffe1a0","desert-v2"],["volcano","ภูเขาไฟ","ภูเขาไฟ",[16,84,53,82],"lavarock","ffc567 fd5919 8c2010 f69250 350f18 65514d 7b6056 655755 381d20 180d12 ffa35a","volcano-v2"],["ruins","ซากปราสาท","ซากปราสาท",[9,91,59,94],"mossrock","9da460 677541 37411c f9ebbc 30352f 988c71 b3a488 a0967d 564c40 2a2622 e9d7aa","ruins-v2"],["coast","ชายฝั่งเกาะ","ชายฝั่ง",[8,92,47,91],"sandrock","fff2c9 dec392 95866c fff7dc 797161 d4c49a e6cf9d cbb38f 8f7959 50463a fff8d8","battle-coast-v1"],["throne","ท้องพระโรง","ท้องพระโรง",[0,100,57,89],"rock","f9d78c cfa965 725034 ffe6b7 39253b 9c938a b4aa9d 938d88 564e50 241c23 f2d392","throne-v2"]].map(([id,title,label,crop,rock,colors,file])=>{
 const [light,mid,shade,sun,shadow,step1,step2,step3,riser,grout,nose]=colors.split(' ').map(n=>'#'+n);
 return {id,title,label,crop:[crop[0]/100,crop[1]/100,horizons[id][0],crop[3]/100],minView:horizons[id][1],rock,light,mid,shade,sun,shadow,steps:[step1,step2,step3],riser,grout,nose,
  file:'/assets/ui/'+(file.startsWith('battle-')?'country-war/':'battle-scenes/')+file+'.webp',
  wild:['training','forest','ruins'].includes(id),built:['throne','ruins','coast'].includes(id)};
});

 const PI=Math.PI;
let seed=0;const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
function shape(points,ink,stroke,w=1){
 c.beginPath();for(const [x,y] of points)c.lineTo(x,y);
 if(ink){c.closePath();c.fillStyle=ink;c.fill()}
 if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke()}
}
function line(points,color,w=1){shape(points,null,color,w)}
function oval(x,y,w,h,color){
 c.beginPath();c.ellipse(x,y,w,h,0,0,PI*2);c.fillStyle=color;c.fill();
}
function fade(x,y,w,h,ink){
 c.save();c.translate(x,y);c.scale(w,h);let f=c.createRadialGradient(0,0,0,0,0,1);f.addColorStop(0,ink);f.addColorStop(1,'#090b0700');oval(0,0,1,1,f);c.restore()
}
const blend=(a,b,k)=>[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k];
const stoneWindows={rock:[110,184,292,298],sandrock:[76,402,870,539],lavarock:[40,355,932,621],frostrock:[40,355,926,629],mossrock:[31,37,308,286]};
function rock(x,y,w,h,i=0){
 const {rock}=terrain();
 c.save();c.translate(x,y);
 if(i%2)c.scale(-1,1);
 if(img[rock])c.drawImage(img[rock],...stoneWindows[rock],-w*.5,-h,w,h);
 else {
   const t=terrain();
   shape([[-.4*w,0],[-w*.5,-h*.46],[-.21*w,-h],[.29*w,-h*.88],[w*.5,-h*.3],[.21*w,0]],t.riser,t.grout);
   shape([[-.4*w,0],[-w*.5,-h*.46],[-.21*w,-h],[.1*w,-h*.7]],t.steps[0]+'99');
 }
 c.restore();
}
function sprig(x,y,s){
 const t=terrain();if(!t.wild)return;
 for(let i=0;i<5;i++){
  const h=(.34+rand()*.66)*s,b=(rand()-.5)*s*1.6;
  shape([[x-1,y],[x+b*.31,y-h*.58],[x+b,y-h],[x+.8,y]],[t.light,t.shade,t.mid,t.mid][i%4]);
 }
}
function masonry(e,t){
 const at=(u,dy)=>{const [x,y]=blend(e.a,e.b,u);return [x,y+dy]};
 const courses=t.id==='throne'?4:3;
 for(let j=0;j<courses;j++){
  const top=j*ht/courses,bottom=top+ht/courses;
  for(let i=0;i<3;i++){
   const a=Math.max(0,(i-(j%2)*.5)/2),b=Math.min(1,(i+1-(j%2)*.5)/2);if(a>=b)continue;
   const tl=at(a,top),tr=at(b,top),br=at(b,bottom),bl=at(a,bottom);
   shape([tl,tr,br,bl],t.steps[Math.floor(rand()*3)],t.grout,1);
   line([at(a,top+1),at(b,top+1)],t.nose+'bf',.8);
   line([at(a,bottom-1),at(b,bottom-1)],t.riser,1.3);
   for(let a1=0;a1<16;a1++)oval(...at(a+rand()*(b-a),top+1+rand()*(bottom-top-2)),.76,.36,rand()<.5?t.shadow+'66':t.nose+'66');
  }
 }
 shape([at(0,0),at(1,0),at(1,ht),at(0,ht)],e.k===1?'#140e1880':'#23170e54');
 for(const d of [0,ht-3])line([at(0,d),at(1,d)],t.riser,2.7);
 if(t.id==='throne')for(const d of [2,ht-3])line([at(0,d),at(1,d)],t.light,1.18);
}
function relief(e,t){
 const front=e.k===1||e.k===2,snow=t.id==='battlesnow',hot=t.id==='volcano',dry=t.id==='desert';
 if(t.id==='throne'){
   line(e.points,t.grout,3);line(e.points,t.light,1.6);return;
 }
 if(front&&snow){
  line(e.points.map(([x,y])=>[x,y+3]),'#80b5d6',5);
  line(e.points,'#f4fdff',2.5);
 }else if(front&&(dry||t.id==='coast')){
  for(const dy of [1,5,12]){
    const rim=e.points.map(([x,y])=>[x,y+dy+rand()*1.2]);
    line(rim,t.shade+'b5',dy===1?4:1.7);
    line(rim.map(([x,y])=>[x,y-1]),t.light+'a2',dy===1?2.5:.8);
  }
 }
 if(front&&hot){
   const [x,y]=blend(e.a,e.b,.3+rand()*.4);
   const vein=[[x,y],[x-3,y+6],[x+2,y+12],[x-3,y+20],[x-7,y+22]];
   line(vein,'#fd3d0973',3.5);line(vein,'#ff8f2f',1.1);
   fade(x-6,y+22,12,7,'#ff460887');
 }
 const ramp=ramps.some(r=>r.p===e.p&&r.q===e.q);
 for(let i=0;i<30;i++){
  const k=rand();if(ramp&&k>.16&&k<.84)continue;
  const [X,Y]=e.points[Math.floor(k*16)],r=rand(),dy=rand()*5;
  if(t.wild){
   if(front){
    oval(X,Y+dy,1+rand()*2,1+rand()*2,dy>3?t.shade:r>.73?t.light:t.mid);
    if(r>.84){
     const n=2+Math.floor(rand()*4);
     line([[X,Y+2],[X-1,Y+dy+4],[X,Y+n*2+dy+5]],t.shade,1);
     for(let a=0;a<n;a++)oval(X-1+(a%2?1:-1),Y+a*2+dy+4,1.34,1.77,a%2?t.light:t.mid);
    }
   }
   if(r>.38)sprig(X,Y+1,1+rand()*(front?4:6));
   if(r<.08)oval(X,Y-1,1.25,1.15,t.sun);
  }else if(snow){
   oval(X,Y+dy*.3,.5+rand()*2,.4+rand()*1.5,r<.72?t.light:t.mid);
   if(front&&r>.85){
    const tip=Y+6+rand()*8;
    shape([[X-1.5,Y+2],[X+1.8,Y+2],[X-.5,tip]],'#b3dfefed');line([[X-1,Y+2],[X-.5,tip-2]],'#faffff',.85);
   }
  }else if(hot){
   if(r>.75)oval(X,Y,1+rand()*2,1+rand()*1.6,t.riser);
   if(r<.14){
    fade(X,Y,7,5,'#fe430595');oval(X,Y,.9,.68,t.light);
   }
  }else{
   oval(X+(rand()-.5)*4,Y+(rand()-.6)*5,rand()*1.7+.2,rand()*.87+.2,r>.4?t.light:t.shade+'bd');
  }
 }
}
function contour(hill){
 const edges=[];
 for(const p of hill.tiles)for(const [k,q] of p.near.entries()){
  if(q?.top===hill)continue;
  const a=pt(p,k),b=pt(p,k+1),points=[];
  for(let i=0;i<=16;i++){
   const u=i/16,[x,y]=blend(a,b,u);
   const v=terrain().built?0:Math.sin(u*PI)*(.3+1.9*rand()+1.2*Math.sin(x*.45+y*.18));
   points.push([x+v*Math.cos(k*PI/3),y+v*Math.sin(k*PI/3)]);
  }
  edges.push({a,b,p,q,k,points});
 }
 const outline=[],remaining=edges.slice();
 let e=remaining[0];
 while(e){
   outline.push(...e.points);
   remaining.splice(remaining.indexOf(e),1);
   e=remaining.find(other=>Math.hypot(e.b[0]-other.a[0],e.b[1]-other.a[1])<.01);
 }
 return {edges,outline};
}
function hillLand(hill){
 seed=190+hill.core.id*79+hill.tiles.length*91;
 const {edges,outline}=contour(hill);
 for(const edge of edges)if(edge.k===4||edge.k===5)rims.push(edge);
 const t=terrain();
 const x=hill.core.x,y=hill.core.y-ht;
 c.save();
 // Cast the top footprint away from the lower-left light, then ground the base.
 // Canvas shadow offsets use backing pixels, unlike the board-space path.
 c.shadowColor='#100c17aa';c.shadowBlur=12;c.shadowOffsetX=ht*.68*2;c.shadowOffsetY=-ht*.43*2;
 shape(outline.map(([x,y])=>[x,y+ht]),'#181420');
 c.shadowColor='#130f17bb';c.shadowBlur=9;c.shadowOffsetX=2;c.shadowOffsetY=-1;
 shape(outline.map(([x,y])=>[x,y+ht+2]),'#21190eef','#14120eb0',6);
 c.restore();
 for(const e of edges)if(e.k===1||e.k===2){
   const wall=e.points.concat(e.points.slice().reverse().map(([x,y])=>[x,y+ht+2+1.1*rand()]));
   const shade=c.createLinearGradient(0,e.a[1],0,e.a[1]+ht);
   shade.addColorStop(0,t.grout);shade.addColorStop(1,t.riser);
   shape(wall,shade,t.grout,2);
 }
 for(const e of edges.filter(e=>e.k===1||e.k===2).sort((a,b)=>(a.a[1]+a.b[1])-(b.a[1]+b.b[1]))){
   if(t.built){masonry(e,t);continue}
   const count=t.id==='training'?4:2;
   for(let i=0;i<=count;i++){
    const [X,Y]=blend(e.a,e.b,i/count);
    fade(X+3,Y+ht-2,21,8,'#100c09b0');
    const rw=(count===4?20:35)+rand()*15,rh=29+rand()*11;
    rock(X,Y+ht+4,rw,rh,i);
    if(i%2)rock(X+4,Y+ht+6,12+rand()*7,6+rand()*5);
    if(rand()<.45)sprig(X+1,Y+ht+5,5+rand()*4);
   }
   const shapeSide=[e.a,e.b,[e.b[0],e.b[1]+ht],[e.a[0],e.a[1]+ht]];
   shape(shapeSide,e.k===2?t.mid+'24':t.grout+'4a');
   if(t.id==='coast')shape(shapeSide,'#eedfc383');
   line(e.points.map(([x,y])=>[x,y+2]),t.grout+'bf',7);
 }
 // Raise the same patch of the battlefield, preserving scale and material.
 c.save();
 shape(outline,t.shade);c.clip();
 const [x1,x2,top,bottom]=groundCrop(),im=img[t.id];
 if(im)c.drawImage(im,im.width*x1,im.height*top,im.width*(x2-x1),im.height*(bottom-top),0,fieldEdge-ht,W,H-fieldEdge);
 else {
    for(const p of hill.tiles)for(let i=0;i<180;i++)
      oval(p.x+(rand()-.5)*84,p.y-ht+(rand()-.5)*64,1+rand()*4,.5+rand()*2,rand()>.55?t.light+'66':t.mid+'77');
 }
 if((t.id==='battlesnow'&&img.snow)||(t.id==='forest'&&img.grass)){
   const snow=t.id==='battlesnow';
   c.globalAlpha=snow?.28:.21;
   c.drawImage(snow?img.snow:img.grass,0,fieldEdge-ht,W,H-fieldEdge);
   c.globalAlpha=1;
 }
 const soft=c.createLinearGradient(x-20,y-76,x+36,y+67);
 soft.addColorStop(0,t.sun+(t.id==='volcano'?'21':'49'));
 soft.addColorStop(.5,t.sun+'0b');
 soft.addColorStop(1,t.shadow+'48');
 shape(outline,soft);
 c.restore();
 line(outline,t.id==='volcano'?'#a66442':t.light,1.45);
 for(const e of edges)relief(e,t);

 for(const r of hill.ways)stair(r);
}
function stair(r){
 const stone=terrain();
 const a=pt(r.p,r.k),b=pt(r.p,r.k+1),base=xy(r.q);
 const lip=blend(a,b,.5),foot=blend(lip,base,.68);foot[1]+=(1-.68)*ht;
 const across=t=>[34+5*t,(b[1]-a[1])*(34+5*t)/(b[0]-a[0])*.55];
 function v(t,d,dy=0){
  const [x,y]=blend(lip,foot,t),[w,h]=across(t);
  return [x+w*d,y+h*d+dy];
 }
 fade(foot[0]+4,foot[1]-2,33,10,'#1a0d05ab');
 shape([v(0,-.55),v(0,.55),v(1,.55),v(1,-.55)],'#332719');
 for(let i=0;i<6;i++){
  const t=i/6;
  const rt=v(t,.5),lt=v(t,-.5),rb=v(t+1/6,.5,-2.5),lb=v(t+1/6,-.5,-2.5);
  shape([lt,rt,rb,lb],stone.steps[i%3],stone.grout,.55);
  shape([lb,rb,[rb[0],rb[1]+2.8],[lb[0],lb[1]+2.8]],stone.riser,stone.grout,.5);
  const grout= i%2?[.32,.8]:[.57];
  for(const k of grout)line([blend(lt,rt,k),blend(lb,rb,k)],stone.grout+'a8',.7);
  for(let j=0;j<17;j++){
   let [X,Y]=blend(lb,rb,rand());oval(X,Y-rand()*3,.2+rand()*.7,.2+rand()*.35,rand()>.5?'#ffffe3a0':'#311b1566');
  }
  line([lb,rb],stone.nose,.9);
  if(stone.id==='throne'){for(const s of [-.51,.51]){line([v(t,s),v(t+1/6,s)],stone.riser,4);line([v(t,s),v(t+1/6,s)],stone.light,1.75)}}else for(const s of [-.58,.58]){
   const [x,y]=v(t,s,5);rock(x,y+2,8+rand()*6,7+rand()*5,i);
   if(i%2===1)sprig(x,y+1,5);
  }
 }
 c.save();
 c.translate(foot[0],foot[1]+5);
 c.rotate(Math.atan2(lip[1]-foot[1],lip[0]-foot[0])+PI/2);
 for(const t of [-7,-1]){
   const pts=[[-7,t+3],[0,t-2],[7,t+3]];
   line(pts,'#241c0c',5.3);line(pts,'#ffa819',3.5);line(pts,'#fff4a8',1.7);
 }
 c.restore();
}

 const byName=name=>{
   if(/snow|frost|ice|heman|dungeon-5/i.test(name))return 'battlesnow';
   if(/volcano|lava|flame|dragon|dungeon-7/i.test(name))return 'volcano';
   if(/desert|sand|dungeon-4/i.test(name))return 'desert';
   if(/coast|island|beach|sea/i.test(name))return 'coast';
   if(/castle|throne|war-capital|arena|tower|colosseum/i.test(name))return 'throne';
   if(/forest|mist|immortal|moon|dungeon-1|camp/i.test(name))return 'forest';
   if(/ruin|dungeon|mountain|prison/i.test(name))return 'ruins';
   return 'training';
 };
 function paint(layer,list,cells,source){
   const run=++stamp;
   rims=[];
   layer.removeAttribute('href');
   if(!list?.length||!source)return;
   const lookup=p=>cells.find(q=>p.q===q.q&&p.r===q.r);
   for(const p of cells)p.near=vec.map(([dq,dr])=>cells.find(q=>Math.abs(q.x-p.x-(dq+dr/2)*T)<.01&&Math.abs(q.y-p.y-dr*D)<.01));
   const hills=list.map(data=>{
     const tiles=data.cells.map(lookup),hill={tiles,core:tiles[0],ways:[]};
     for(const p of tiles)p.top=hill;
     for(const {top,bottom} of data.ramps){
       const p=lookup(top),q=lookup(bottom),k=p.near.indexOf(q);
       if(k===1||k===2)hill.ways.push({p,q,k});
     }
     return hill;
   });
   ramps=hills.flatMap(h=>h.ways);
   active=terrainSet.find(t=>t.id===byName(source.name));
   const [top,bottom=100,x=0,right=100]=source.bounds;
   crop=[x/100,right/100,top/100,bottom/100];
   const images=img={};
   const canvas=document.createElement('canvas');
   canvas.width=W*2;canvas.height=H*2;
   function draw(){
     if(run!==stamp)return;
     c=canvas.getContext('2d');c.setTransform(2,0,0,2,0,0);
     rims=[];
     c.clearRect(0,0,W,H);c.lineCap=c.lineJoin='round';
     for(const hill of hills.slice().sort((a,b)=>a.core.y-b.core.y))hillLand(hill);
     layer.setAttribute('href',canvas.toDataURL('image/png'));
     c=null;
   }
   function load(k,url){
     return new Promise(resolve=>{
       const im=new Image();
       if(/^https?:/.test(url))im.crossOrigin='anonymous';
       im.onload=()=>{images[k]=im;resolve()};im.onerror=()=>resolve();im.src=url;
     });
   }
   draw();
   const files=[active.rock,...(active.id==='battlesnow'?['snow']:active.id==='forest'?['grass']:[])];
   const tasks=files.map(k=>load(k,new URL(textures[k],base).href));
   tasks.push(load(active.id,source.src));
   Promise.all(tasks).then(draw).catch(()=>{});
 }
 return {paint,rims:()=>rims};
})();


// All distances below are in board units. +X, -Y is the same light direction
// in either view. The render layer never participates in hit tests or turns.
window.SoulBattleDepth = function(board,svg,webKit) {
 const plane=svg('g',{id:'battle-shadows','aria-hidden':'true','pointer-events':'none'});
 const terrain=svg('g',{}),units=svg('g',{});
 const spot=svg('radialGradient',{id:'contact-shade'});
 for(const [offset,opacity] of [[0,.56],[.52,.32],[1,0]]){
   spot.append(svg('stop',{offset,'stop-color':'#130e18','stop-opacity':opacity}));
 }
 plane.append(spot,terrain,units);
 board.insertBefore(plane,board.querySelector('#sprites'));
 const tracked=new Map(), moving=new Set();
 const cuts=svg('defs',{});
 plane.prepend(cuts);
 let serial=0;
 // A nested SVG uses its own reference box for CSS basic shapes. Native
 // clip paths keep the atlas crop and the prop in board coordinates.
 function vectorClip(path,parent){
   const id='battle-crest-'+(++serial);
   const clip=svg('clipPath',{id,clipPathUnits:'userSpaceOnUse'});
   clip.append(svg('path',{d:path,'clip-rule':'evenodd','fill-rule':'evenodd'}));
   parent.append(clip);
   return 'url(#'+id+')';
 }
 const contact=(cx,cy,rx,ry)=>svg('ellipse',{cx,cy,rx,ry,fill:'url(#contact-shade)'});
 const cast=(y=0)=>'matrix(1 0 -.68 .43 '+(.68*y)+' '+(.57*y)+')';
 function projection(node,y,opacity=.35){
   const surface=svg('g',{transform:cast(y)});
   surface.append(node);
   const shadow=svg('g',{opacity,style:'filter:brightness(0) blur(1.45px)'});
   shadow.append(surface);
   return shadow;
 }
 // Use the very same irregular rear edges as the painted terrain. Only
 // subtract the part of a nearer ledge in front of the object's feet.
 // Adjacent half-hexes share endpoints, even on a concave two-hill map.
 const num=n=>Math.round(n*100)/100;
 function mask(x,y,reach,toLocal,parts){
   const rims=window.SoulBattleHills.rims();
   let holes='';
   for(const e of rims){
     if(e.b[0]<x-reach||e.a[0]>x+reach)continue;
     let depth=y;
     if(parts?.length){
       const u=(e.a[0]+e.b[0])/2;
       const closest=parts.reduce((a,b)=>Math.abs(a.x-u)<Math.abs(b.x-u)?a:b);
       if(closest.high)continue;
       depth=closest.y;
     }
     if(e.p.y<=depth+1 || e.p.y-depth>82)continue;
     const line=e.points;
     const first=toLocal(...line[0]);
     holes+='M'+first;
     for(let i=1;i<line.length;i++)holes+='L'+toLocal(...line[i]);
     // Follow the projected footprint back along its front, without
     // cutting below the base of the rock or across a gap in the ridge.
     for(let i=line.length-1;i>=0;i--){
       const [u,v]=line[i];
       holes+='L'+toLocal(u,2*e.p.y-v-30);
     }
     holes+='Z';
   }
   return holes?'M-900 -900H1500V1500H-900Z'+holes:'';
 }
 function prop(node,points,x,y,w){
   const shade=svg('g',{'pointer-events':'none'});
   const reach=points.length===1?w*.5:Math.max(w*.5,55);
   shade.append(contact(x,y,reach*.88,Math.min(17,reach*.29)),projection(node.cloneNode(true),y,.44));
   terrain.append(shade);
   const path=mask(x,y,Math.max(80,w), (u,v)=>[num(u),num(v)],points);
   if(!path)return node;
   const shell=svg('g',{'pointer-events':'none'});
   shell.style.clipPath=shade.style.clipPath=vectorClip(path,cuts);
   shell.append(node);
   return shell;
 }
 function create(unit){
   const wrap=svg('g',{});
   const shade=svg('g',{'data-shade-for':unit.dataset.unitId});
   const local=svg('g',{});
   shade.append(local);wrap.append(shade);units.append(wrap);
   const state={unit,shade,local,wrap};
   tracked.set(unit,state);
   return state;
 }
 function silhouette(d,actor,width,art,castle){
   const {local}=d;
   const w=width;
   local.replaceChildren(contact(1,-2,w*.34,w*.094));
   const still=castle||(!actor&&d.unit.firstChild.querySelector('image'));
   const image=still?still.cloneNode(true):svg('image',{x:-w/2,y:-w*.98,width:w,height:w,href:art.poster});
   if(actor&&webKit){
     // Most posters are trimmed to 192 square. A few use the atlas coordinates.
     const poster=actor.sprite.querySelector('.um-body');
     const fit=()=>{
       if(!poster?.naturalWidth||poster.naturalWidth===192||poster.naturalWidth!==art.cell)return;
       const scale=w*(art.renderScale??1)/art.body;
       image.setAttribute('x',-art.anchor[0]*scale);
       image.setAttribute('y',-art.anchor[1]*scale);
       image.setAttribute('width',art.cell*scale);
       image.setAttribute('height',art.cell*scale);
     };
     if(poster?.complete)fit();else poster?.addEventListener('load',fit,{once:true});
   }
   const source=svg('g',{});
   source.append(image);
   const canvas=!webKit&&actor?.sprite.querySelector('.battle-animation-canvas');
   if(canvas?.paintShadowFrame){
     const box=svg('foreignObject',{x:-w,y:-w*1.6,width:2*w,height:2*w});
     const out=document.createElement('canvas');
     out.width=out.height=Math.ceil(2*w);
     out.style.cssText='display:block;width:100%;height:100%';
     box.append(out);source.append(box);
     d.project=()=>{
       const el=actor.sprite;
       if(!el.dataset.animationReady)return;
       const key=el.dataset.spriteClip+'-'+el.dataset.spriteFrame+'-'+Math.round(actor.flightLift||0);
       if(d.frame===key)return;
       d.frame=key;
       const c=out.getContext('2d'),scale=w/100;
       c.clearRect(0,0,out.width,out.height);
       const size=parseFloat(canvas.style.width)*scale;
       canvas.paintShadowFrame(c,w*.5+parseFloat(canvas.style.left)*scale,w*.6+parseFloat(canvas.style.top)*scale-(actor.flightLift||0),size,size);
       if(image.parentNode)image.remove();
     };
   }
   d.source=source;
   local.append(projection(source,0,.42));
 }
 const wide=matchMedia('(min-aspect-ratio:19/10)');
 function applyClip(d,movingNow=false){
   const {unit,actor,x,y,w,sign,dx,dy,high}=d;
   const live=actor?.sprite, subject=live||unit.firstElementChild;
   if(!subject)return;
   let path='';
   const edges=window.SoulBattleHills.rims();
   const narrow=wide.matches&&document.body.classList.contains('sb-folded');
   const key=[x,y,sign,dx,dy,narrow,high].join(',');
   if(!movingNow&&d.clipKey===key&&d.edges===edges&&d.subject===subject)return;
   d.clipKey=movingNow?null:key;d.edges=edges;
   if(!high&&edges.length){
     let u=x,v=y;
     if(movingNow){
       const style=getComputedStyle(unit).transform;
       if(style&&style!=='none'){
         const m=new DOMMatrixReadOnly(style);
         u=m.e;v=m.f;
       }
     }
     const sx=sign*(narrow?1/1.2:1);
     // The native sprite and the WebKit companion layer have the same host
     // origin. Never clip the HP meter, targeting controls or status text.
     path=mask(u,v-(d.lift||0),w*1.45,(a,b)=>[
       num((a-u)/sx-dx+(live?w/2:0)),num(b-v-dy+(live?w:0))
     ]);
   }
   if(d.path!==path||d.subject!==subject){
     if(live)subject.style.clipPath=path?'path(evenodd, "'+path+'")':'';
     else if(path){
       if(!d.cut){
         d.cut=svg('defs',{});
         d.wrap.append(d.cut);
         subject.style.clipPath=vectorClip(path,d.cut);
       }else{
         d.cut.querySelector('path').setAttribute('d',path);
         subject.style.clipPath='url(#'+d.cut.firstChild.id+')';
       }
     }else subject.style.clipPath='';
     d.path=path;d.subject=subject;
   }
 }
 let raf=0;
 function frame(){
   raf=0;
   for(const d of moving)applyClip(d,true);
   if(moving.size)raf=requestAnimationFrame(frame);
 }
 const sprites=board.querySelector('#sprites');
 function transition(e){
   if(e.propertyName!=='transform')return;
   const d=tracked.get(e.target);
   if(!d||!window.SoulBattleHills.rims().length)return;
   if(e.type==='transitionrun'){
     moving.add(d);
     if(!raf)raf=requestAnimationFrame(frame);
   }else{moving.delete(d);applyClip(d)}
 }
 for(const type of ['transitionrun','transitionend','transitioncancel'])sprites.addEventListener(type,transition);
 let folded;
 function correctAspect(){
   const next=wide.matches&&document.body.classList.contains('sb-folded');
   if(folded===next)return;
   folded=next;
   for(const d of tracked.values())if(!d.castle)applyClip(d);
 }
 new MutationObserver(correctAspect).observe(document.body,{attributes:true,attributeFilter:['class']});
 wide.addEventListener?.('change',correctAspect);
 function unit(group,actor,{x,y,w,sign=1,dx=0,dy=0,lift=0,high=false,visible,art,castle}){
   let d=tracked.get(group);
   if(d&&(!visible||actor!==d.actor||w!==d.w)){
     d.wrap.remove();moving.delete(d);tracked.delete(group);d=null;
   }
   if(!visible)return;
   if(!d){d=create(group);silhouette(d,actor,w,art,castle)}
   d.keep=true;
   Object.assign(d,{x,y,w,sign,dx,dy,lift,high,actor,castle});
   if(!castle&&(d.shadowEdges!==window.SoulBattleHills.rims()||d.row!==y||d.raised!==high)){
     d.shadowEdges=window.SoulBattleHills.rims();d.row=y;d.raised=high;
     d.shadowCut?.remove();
     const path=high?'':mask(305,y-lift,400,(a,b)=>[num(a),num(b)]);
     d.wrap.style.clipPath='';
     if(path){
       d.shadowCut=svg('defs',{});
       d.wrap.append(d.shadowCut);
       d.wrap.style.clipPath=vectorClip(path,d.shadowCut);
     }
   }
   d.shade.style.transform=castle?'translate('+x+'px,'+y+'px)':group.style.transform;
   d.shade.style.opacity=group.firstChild.style.opacity||'1';
   if(!castle){
     d.source.setAttribute('transform','scale('+sign+' 1) translate('+dx+' '+dy+')');
     d.project?.();
     applyClip(d,moving.has(d));
   }
 }
 function finish(){
   for(const [g,d] of tracked){
     if(!d.keep){d.wrap.remove();tracked.delete(g);moving.delete(d)}
     else d.keep=false;
   }
 }
 return {
   prop,unit,finish,
   animate(){for(const d of tracked.values())d.project?.()},
   move(g){const d=tracked.get(g);if(d){d.shade.style.transform=g.style.transform;d.shade.style.opacity=g.style.opacity}},
   clearProps(){terrain.replaceChildren();cuts.replaceChildren()},
   reset(){terrain.replaceChildren();cuts.replaceChildren();units.replaceChildren();tracked.clear();moving.clear()}
 };
};
