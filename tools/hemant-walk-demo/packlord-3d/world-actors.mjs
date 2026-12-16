import {hasArmPanels} from './arm-fit.mjs';
import {createArcheryArt} from './archery-art.mjs';
import {gunnerProfile} from './gunner-pose.mjs';
import {axeProfile} from './axe-pose.mjs';
import {hammerProfile} from './hammer-pose.mjs';
import {swordProfile} from './sword-pose.mjs';
import {separateSleeves} from './sleeves.mjs';
const walkingFit=new WeakMap(),tailored=new WeakMap();
import {
 AmbientLight, AnimationMixer, Box3, DirectionalLight, Group, OrthographicCamera,
 Scene, Vector3, WebGLRenderer, GLTFLoader, MeshoptDecoder, cloneSkeleton,
} from './vendor/three-gltf-v2.mjs';
import {createSiegePose,siegeFamily} from './siege-pose.mjs?v=motion-126-r1';

const Quaternion=(new Group()).quaternion.constructor;
const SIDE=256;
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
  let activeSiege=null,capturePadding=1,handUV=null,string=null,attackOrigin=null;
  let motion='idle',angle=null,last=null,painted=-Infinity,generation=-1,disposed=false,rasterCount=0;
  actions.idle.play();
  return {
   draw(ctx,x,y,width,heading,moving,running,attack=null){
    if(disposed||raster.lost)return false;
    const attackPose=!beast&&attack&&Number.isFinite(attack.progress)?attack:null;
    const siegeChanged=!!attackPose!==!!activeSiege||attackPose&&(attackPose.kind!==activeSiege?.kind||attackPose.progress<(activeSiege?.progress||0)-.2);
    if(attackPose)moving=running=false;
    const now=performance.now()/1000,next=locomotionOnly?(alwaysAnimate?motionKind:moving?'walk':'idle'):moving?(running?'run':'walk'):'idle';
    const targetAngle=-heading*Math.PI/4;
    const idleSettled=locomotionOnly&&next==='idle'&&motion==='idle'&&generation===raster.generation&&angle!==null&&Math.abs(Math.atan2(Math.sin(targetAngle-angle),Math.cos(targetAngle-angle)))<.002;
    if(!idleSettled&&(now-painted>=(renderInterval??(attackPose?(primary?.016:.033):primary?.029:.079))||next!==motion||generation!==raster.generation||siegeChanged)){
     const dt=last===null?1/60:Math.min(.12,Math.max(0,now-last));
     last=now;
     const target=-heading*Math.PI/4;
     angle=angle===null?target:angle+Math.atan2(Math.sin(target-angle),Math.cos(target-angle))*(1-Math.exp(-dt*19));
     pivot.rotation.y=angle;
     if(attackPose&&motion!=='idle'){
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
     const padding=attackPose?(sword?2.02:hammer||archery?1.96:1.45):warlock?1.24:1;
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
      capture();handUV=attackPose?siege?.handPoint(camera):null;
     }finally{art?.group.removeFromParent();raster.scene.remove(pivot);}
     painted=now;
     generation=raster.generation;
    }
    const drawWidth=width*capturePadding,drawAnchor=.5+(anchor-.5)/capturePadding;
    ctx.drawImage(bitmap||cached,x-drawWidth*.5,y-drawWidth*drawAnchor,drawWidth,drawWidth);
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
    return true;
   },
   setRenderInterval(seconds){renderInterval=Math.max(.016,Number(seconds)||.1);},
   get rasterCount(){return rasterCount;},
   get available(){return !disposed&&!raster.lost;},
   get motion(){return activeSiege?'attack-'+siegeFamily(actorKey,activeSiege.kind):motion;},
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