import {hasArmPanels} from './arm-fit.mjs';
import {createArcheryArt} from './archery-art.mjs';
import {gunnerProfile} from './gunner-pose.mjs';
import {axeProfile} from './axe-pose.mjs';
import {hammerProfile,REPAIR_HIT} from './hammer-pose.mjs?v=repair-pose-1';
import {swordProfile} from './sword-pose.mjs';
import {separateSleeves} from './sleeves.mjs';
const walkingFit=new WeakMap(),tailored=new WeakMap();
import {
 AmbientLight, AnimationMixer, Box3, DirectionalLight, Group, OrthographicCamera,
 Scene, Vector3, WebGLRenderer, GLTFLoader, MeshoptDecoder, cloneSkeleton,
} from './vendor/three-gltf-v2.mjs';
import {createSiegePose,siegeFamily} from './siege-pose.mjs?v=repair-pose-1';

const Quaternion=(new Group()).quaternion.constructor;
const SIDE=256;
// Tiny metal flecks at the projected contact point. Never create a field
// attack event or touch the weapon trail / hit origin for this gesture.
function nailTap(c,x,y,width,t){
 c.save();c.translate(x,y);c.scale(width/145,width/145);
 c.globalAlpha*=1-t;
 c.fillStyle='#fff9bc';c.beginPath();c.arc(0,0,3*(1-t),0,Math.PI*2);c.fill();
 c.lineWidth=1.6;c.lineCap='round';c.strokeStyle='#ffcc5b';c.beginPath();
 for(let i=0;i<5;i++){
  const angle=-2.93+i*.68,r=(12+i%2*6)*t;
  const dx=Math.cos(angle),dy=Math.sin(angle);
  c.moveTo(dx*r,dy*r+5*t*t);c.lineTo(dx*(r+5),dy*(r+5)+5*t*t);
 }
 c.stroke();c.restore();
}
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const cache=new Map();
const waiting=[];
let active=0,shared=null;
function pump(){
 while(active<3&&waiting.length){
  const {url,resolve,reject}=waiting.shift();
  active++;
  loader.loadAsync(url).then(resolve,reject).finally(()=>{active--;pump();});
 }
}
function retain(url,primary){
 let entry=cache.get(url);
 if(!entry){
  const ready=new Promise((resolve,reject)=>{
   const job={url,resolve,reject};
   if(primary)waiting.unshift(job);else waiting.push(job);
  });
  entry={count:0,ready};
  cache.set(url,entry);
  ready.catch(()=>{if(cache.get(url)===entry)cache.delete(url);});
  pump();
 }
 entry.count++;
 clearTimeout(entry.timer);
 return entry;
}
function discardAsset(gltf){
 const textures=new Set(),materials=new Set(),geometries=new Set();
 gltf.scene.traverse(node=>{
  if(!node.isMesh)return;
  geometries.add(node.geometry);
  for(const versions of [tailored,walkingFit]){const copy=versions.get(node.geometry);if(copy)geometries.add(copy);}
  for(const material of [node.material].flat()){
   materials.add(material);
   for(const value of Object.values(material))if(value?.isTexture)textures.add(value);
  }
 });
 for(const resource of [...textures,...materials,...geometries])resource.dispose();
 for(const image of new Set([...textures].map(texture=>texture.source?.data)))image?.close?.();
}
function release(url,entry,delay=12000){
 if(--entry.count>0)return;
 entry.timer=setTimeout(()=>{
  if(entry.count||cache.get(url)!==entry)return;
  cache.delete(url);
  entry.ready.then(discardAsset,()=>{});
 },delay);
}
function renderer(){
 if(shared)return shared;
 const attributes={alpha:true,antialias:true,powerPreference:'low-power'};
 let offscreen,context;
 if(typeof OffscreenCanvas==='function'){
  try{
   offscreen=new OffscreenCanvas(SIDE,SIDE);
   if(typeof offscreen.transferToImageBitmap==='function')context=offscreen.getContext('webgl2',attributes);
  }catch{}
 }
 const webgl=new WebGLRenderer(context?{...attributes,canvas:offscreen,context}:attributes);
 webgl.setSize(SIDE,SIDE,false);
 webgl.setClearColor(0,0);
 const scene=new Scene();
 const key=new DirectionalLight(0xffeddc,2.15);
 key.position.set(-3,5,4);
 const fill=new DirectionalLight(0xd7e7ff,.85);
 fill.position.set(3,3,-4);
 scene.add(key,fill,new AmbientLight(0xffffff,1.65));
 shared={webgl,scene,offscreen:context?offscreen:null,lost:false,generation:0};
 webgl.domElement.addEventListener('webglcontextlost',event=>{event.preventDefault();shared.lost=true;});
 webgl.domElement.addEventListener('webglcontextrestored',()=>{shared.lost=false;shared.generation++;});
 return shared;
}

export async function createActor(url,{beast=false,primary=false,locomotionOnly=false,alwaysAnimate=false,motionKind='walk',phaseOffset=0,renderInterval=null,actorKey=''}={}){
 const raster=renderer(),ref=retain(url,primary);
 try{
  const model=await ref.ready;
  const asset=cloneSkeleton(model.scene);
  const warlock=actorKey==='warlock-male';
  const archery=siegeFamily(actorKey)==='bow';
  // The same actor switches between locomotion and siege without a second GLB load.
  const fitted=!beast&&hasArmPanels(actorKey);
  const skins=[];
  if(!beast&&actorKey)asset.traverse(node=>{
   if(!node.isSkinnedMesh)return;
   const raw=node.geometry;
   if(fitted&&!walkingFit.has(raw))walkingFit.set(raw,separateSleeves(node,actorKey,Vector3,false,true)||raw);
   const walk=fitted?walkingFit.get(raw):raw;
   node.geometry=walk;
   skins.push({node,raw,walk});
  });
  function dressForAttack(attacking){
   for(const {node,raw,walk} of skins){
    if(attacking&&!tailored.has(raw)){
     node.geometry=raw;
     tailored.set(raw,separateSleeves(node,actorKey,Vector3)||raw);
    }
    node.geometry=attacking?tailored.get(raw):walk;
   }
  }
  let resolution=SIDE;
  const bounds=new Box3().setFromObject(asset,true);
  const size=bounds.getSize(new Vector3()),center=bounds.getCenter(new Vector3());
  if(!(size.y>0))throw new Error('Invalid actor bounds');
  asset.position.set(-center.x,-bounds.min.y,-center.z);
  const pivot=new Group();
  pivot.add(asset);
  const span=beast?Math.max(size.y*1.2,Math.hypot(size.x,size.z)*1.14):size.y*1.14;
  const half=span/2;
  const camera=new OrthographicCamera(-half,half,half,-half,.1,30+span);
  camera.position.set(0,size.y*.51+3.5,5.5);
  camera.lookAt(0,size.y*.51,0);
  camera.updateMatrixWorld();
  const anchor=(1-new Vector3().project(camera).y)/2;
  let bitmap=null,cached=null,pixels=null;
  function capture(){
   if(raster.offscreen){
    try{
     const next=raster.offscreen.transferToImageBitmap();
     bitmap?.close();
     bitmap=next;
     return;
    }catch{raster.offscreen=null;}
   }
   if(!cached||cached.width!==resolution){
    cached=document.createElement('canvas');
    cached.width=cached.height=resolution;
    pixels=cached.getContext('2d');
   }
   bitmap?.close();bitmap=null;
   pixels.clearRect(0,0,resolution,resolution);
   pixels.drawImage(raster.webgl.domElement,0,0);
  }
  const mixer=new AnimationMixer(asset);
  const actions=Object.fromEntries(model.animations.map(clip=>[clip.name.toLowerCase(),mixer.clipAction(clip)]));
  const locomotionClip=locomotionOnly?model.animations[0]:null;
  if(locomotionOnly){if(!locomotionClip)throw new Error('Missing locomotion animation');const action=mixer.clipAction(locomotionClip);actions.idle=actions.walk=actions.run=action;}
  if(beast){
   actions.run??=actions.walk;
   actions.walk??=actions.run;
  }
  if(!actions.idle||!actions.walk||!actions.run)throw new Error('Incomplete actor animation');
  const sword=!beast&&swordProfile(actorKey),hammer=!beast&&(hammerProfile(actorKey)||axeProfile(actorKey)||gunnerProfile(actorKey));
  const siege=beast?null:createSiegePose(asset,{Quaternion,Vector3,actorKey});
  let art=null;
  // Sample projected grip and point after rig evaluation. The trail is in actor
// space, so a camera pan cannot stretch the arc across the battlefield.
const edgeSamples=[];
let tipUV=null;
function edgeTrail(c,progress,grip,tip,x,y,width){
 const ms=progress*1500,cut=Math.min(2,Math.floor(ms/500)),phase=ms-cut*500;
 const power=Math.min(1,(phase-102)/87,(429-phase)/88);
 if(power<=0){edgeSamples.length=0;return;}
 const last=edgeSamples.at(-1);
 if(last&&(ms<last.ms||ms-last.ms>115||last.cut!==cut))edgeSamples.length=0;
 if(last?.ms!==ms)edgeSamples.push({ms,cut,x:tip.x-x,y:tip.y-y,hx:grip.x-x,hy:grip.y-y});
 while(edgeSamples.length>12||edgeSamples[0].ms<ms-107)edgeSamples.shift();
 c.save();c.translate(x,y);c.globalCompositeOperation='lighter';
 const tint=cut===2?'#855eff':'#267fff',light=cut===2?'#e0baff':'#80edff';
 c.lineCap='round';c.lineJoin='round';
 const scale=width/145;
 for(let i=1;i<edgeSamples.length;i++){
  const a=edgeSamples[i-1],b=edgeSamples[i],w=power*(1-(ms-a.ms)/110)**1.5;
  c.globalAlpha=w*.35;c.fillStyle=tint;
  c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);
  c.lineTo(b.x*.52+b.hx*.48,b.y*.52+b.hy*.48);
  c.lineTo(a.x*.52+a.hx*.48,a.y*.52+a.hy*.48);c.closePath();c.fill();
  c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);
  c.globalAlpha=w*.42;c.lineWidth=8*scale;c.strokeStyle=tint;c.stroke();
  c.globalAlpha=w*.95;c.lineWidth=2*scale;c.strokeStyle=light;c.stroke();
 }
 const dx=tip.x-grip.x,dy=tip.y-grip.y;
 c.translate(grip.x-x,grip.y-y);c.rotate(Math.atan2(dy,dx));
 const length=Math.hypot(dx,dy);
 if(length>scale*4){
  c.beginPath();c.moveTo(.08*length,0);c.lineTo(length,0);
  for(const [sw,color,alpha] of [[11,tint,.33],[4,light,.7],[1.6,'#ffffff',1]]){
   c.strokeStyle=color;c.globalAlpha=power*alpha;c.lineWidth=sw*scale;c.stroke();
  }
  c.beginPath();c.moveTo(.11*length,0);
  for(let j=2;j<=10;j++)c.lineTo(length*j/10,j===10?0:Math.sin(j*27+Math.floor(ms/37)*4)*4*scale);
  c.lineWidth=scale;c.globalAlpha=power;c.strokeStyle=light;c.stroke();
 }
 c.restore();
}

  let activeSiege=null,capturePadding=1,handUV=null,string=null,attackOrigin=null,tapUV=null;
  let motion='idle',angle=null,last=null,painted=-Infinity,generation=-1,disposed=false,rasterCount=0;
  actions.idle.play();
  return {
   draw(ctx,x,y,width,heading,moving,running,attack=null){
    if(disposed||raster.lost)return false;
    const attackPose=!beast&&attack&&Number.isFinite(attack.progress)?attack:null;
    const siegeChanged=!!attackPose!==!!activeSiege||attackPose&&(attackPose.kind!==activeSiege?.kind||attackPose.progress<(activeSiege?.progress||0)-.2);
    if(attackPose&&attackPose.kind!=='aegis')moving=running=false;
    const now=performance.now()/1000,next=locomotionOnly?(alwaysAnimate?motionKind:moving?'walk':'idle'):moving?(running?'run':'walk'):'idle';
    const targetAngle=-heading*Math.PI/4;
    const idleSettled=locomotionOnly&&next==='idle'&&motion==='idle'&&generation===raster.generation&&angle!==null&&Math.abs(Math.atan2(Math.sin(targetAngle-angle),Math.cos(targetAngle-angle)))<.002;
    if(!idleSettled&&(now-painted>=(renderInterval??(attackPose?(primary?.016:.033):primary?.029:.079))||next!==motion||generation!==raster.generation||siegeChanged)){
     const dt=last===null?1/60:Math.min(.12,Math.max(0,now-last));
     last=now;
     const target=-heading*Math.PI/4;
     angle=angle===null?target:angle+Math.atan2(Math.sin(target-angle),Math.cos(target-angle))*(1-Math.exp(-dt*19));
     pivot.rotation.y=angle;
     if(attackPose&&attackPose.kind!=='aegis'&&motion!=='idle'){
      mixer.stopAllAction();
      actions.idle.reset().setEffectiveWeight(1).play();
      motion='idle';
     }else if(next!==motion&&!locomotionOnly){
      const to=actions[next],from=actions[motion],speed=next==='run'&&to===actions.walk?1.35:1;
      if(to===from)to.setEffectiveTimeScale(speed);
      else to.reset().setEffectiveWeight(1).setEffectiveTimeScale(speed).play().crossFadeFrom(from,.16,false);
      motion=next;
     }
     siege?.restore();
     if(!!attackPose!==!!activeSiege)dressForAttack(!!attackPose);
     resolution=attackPose||fitted||warlock||archery?512:SIDE;
     if(locomotionOnly){motion=next;mixer.setTime((next==='idle'?0:((now+phaseOffset)%3+3)%3)*locomotionClip.duration/3);}else mixer.update(dt);
     siege?.apply(attackPose);activeSiege=attackPose?{...attackPose}:null;
     const padding=attackPose?.kind==='aegis'?2.05:attackPose?(sword?2.02:hammer||archery?1.96:1.45):warlock?1.24:1;
     if(padding!==capturePadding){camera.left=-half*padding;camera.right=half*padding;camera.top=half*padding;camera.bottom=-half*padding;camera.updateProjectionMatrix();capturePadding=padding;}
     if(raster.webgl.domElement.width!==resolution)raster.webgl.setSize(resolution,resolution,false);
     raster.scene.add(pivot);
     try{
      string=siege?.bowLine(camera,attackPose);
      if(string?.world){
       art??=createArcheryArt(asset,actorKey);
       art.update(string);
       raster.scene.add(art.group);
      }
      raster.webgl.render(raster.scene,camera);rasterCount++;
      capture();
      const repairing=attackPose?.kind==='repair';
      handUV=attackPose&&!repairing?siege?.handPoint(camera,attackPose.kind==='aegis'):null;
      if(!repairing||attackPose.reduced||attackPose.blend<1||attackPose.progress<REPAIR_HIT||attackPose.progress>=REPAIR_HIT+.18)tapUV=null;
      else tapUV??=siege?.handPoint(camera,'hammer');
      tipUV=attackPose?.kind==='thunder'&&!attackPose.reduced?siege?.handPoint(camera,'sword'):null;
     }finally{art?.group.removeFromParent();raster.scene.remove(pivot);}
     painted=now;
     generation=raster.generation;
    }
    const drawWidth=width*capturePadding,drawAnchor=.5+(anchor-.5)/capturePadding;
    ctx.drawImage(bitmap||cached,x-drawWidth*.5,y-drawWidth*drawAnchor,drawWidth,drawWidth);
    if(tapUV)nailTap(ctx,x+(tapUV.x-.5)*drawWidth,y+(tapUV.y-drawAnchor)*drawWidth,width,(activeSiege.progress-REPAIR_HIT)/.18);
    if(string&&!string.world&&attackPose&&!attackPose.original){
     const [bottom,nock,top,tail,tip]=string.points.map(v=>[x+v.x*drawWidth*.5,y+(.5-drawAnchor-v.y*.5)*drawWidth]);
     ctx.save();
     ctx.globalAlpha*=string.opacity;
     ctx.strokeStyle='rgba(255,229,165,.64)';ctx.lineWidth=Math.max(.65,width*.004);
     ctx.beginPath();ctx.moveTo(...bottom);ctx.lineTo(...nock);ctx.lineTo(...top);ctx.stroke();
     if(string.fly<1&&string.arrowOpacity>0){
      ctx.globalAlpha*=.88*(1-string.fly)*string.arrowOpacity;
      ctx.strokeStyle='#ffe3a2';ctx.lineWidth=Math.max(1,width*.0065);
      ctx.beginPath();ctx.moveTo(...tail);ctx.lineTo(...tip);ctx.stroke();
      ctx.translate(...tip);ctx.rotate(Math.atan2(tip[1]-tail[1],tip[0]-tail[0]));
      const size=width*.032;
      ctx.fillStyle='#fff2c9';ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(-size,-size*.36);ctx.lineTo(-size,size*.36);ctx.fill();
     }
     ctx.restore();
    }
    attackOrigin=activeSiege&&handUV?{x:x+(handUV.x-.5)*drawWidth,y:y+(handUV.y-drawAnchor)*drawWidth}:null;
    if(tipUV&&attackOrigin&&activeSiege?.kind==='thunder'){
     const tip={x:x+(tipUV.x-.5)*drawWidth,y:y+(tipUV.y-drawAnchor)*drawWidth};
     edgeTrail(ctx,activeSiege.progress,attackOrigin,tip,x,y,width);
    }else edgeSamples.length=0;
    if(attackOrigin&&activeSiege.kind==='aegis'){
     const pulse=Math.max(0,1-Math.abs(activeSiege.progress-.43)/.24);
     if(pulse){
      ctx.save();ctx.translate(attackOrigin.x,attackOrigin.y);ctx.scale(width/145,width/145);
      ctx.globalAlpha*=pulse*.78;
      const light=ctx.createRadialGradient(0,0,0,0,0,17);
      light.addColorStop(0,'#fffde1');light.addColorStop(.23,'#ffe463ca');light.addColorStop(1,'#ffa90000');
      ctx.fillStyle=light;ctx.fillRect(-17,-17,34,34);
      ctx.fillStyle='#fffadb';ctx.beginPath();
      for(let j=0;j<8;j++){
       const r=j%2?1.25:j%4?13:8;
       ctx.lineTo(r*Math.cos(j*Math.PI/4),r*Math.sin(j*Math.PI/4));
      }
      ctx.fill();ctx.restore();
     }
     attackOrigin=null;
    }
    return true;
   },
   setRenderInterval(seconds){renderInterval=Math.max(.016,Number(seconds)||.1);},
   get rasterCount(){return rasterCount;},
   get available(){return !disposed&&!raster.lost;},
   get motion(){return activeSiege?.kind==='repair'?'repair':activeSiege?'attack-'+siegeFamily(actorKey,activeSiege.kind):motion;},
   get siegeProgress(){return activeSiege?.progress??null;},
   get attackOrigin(){return attackOrigin;},
   get animationTime(){return mixer.time;},
   get clipDuration(){return locomotionClip?.duration??null;},
   get angle(){return angle;},
   dispose(){
    if(disposed)return;
    disposed=true;
    art?.dispose();
    mixer.stopAllAction();
    mixer.uncacheRoot(asset);
    asset.traverse(node=>{if(node.isSkinnedMesh)node.skeleton.dispose();});
    bitmap?.close();
    if(cached)cached.width=cached.height=1;
    release(url,ref,locomotionOnly?0:12000);
   },
  };
 }catch(error){release(url,ref,locomotionOnly?0:12000);throw error;}
}
