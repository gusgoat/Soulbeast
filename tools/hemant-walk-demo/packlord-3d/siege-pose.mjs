import {createThunderPose} from './thunder-pose.mjs?v=thunder-combo-1';
import {gunnerProfile,gunnerTiming,gunnerPose} from './gunner-pose.mjs';
import {axeProfile,axeTiming,axePose} from './axe-pose.mjs';
import {hammerProfile,hammerTiming,hammerPose,repairPose} from './hammer-pose.mjs?v=repair-pose-1';
import {swordProfile,swordTiming,swordPose} from './sword-pose.mjs';
// The five pose sequences are the authored native-rig poses from render-siege-roster.py.
// Apply them to the live skeleton; walking models, meshes and textures stay in place.
const patterns={
 blade:[[14,-18,3,-7,4,-5],[26,-49,16,-22,-6,-16],[-62,17,-12,23,11,16],[-16,8,-3,8,4,6]],
 heavy:[[12,-18,4,-7,3,-9],[-45,-48,9,-12,-5,-21],[-61,23,-12,12,11,15],[-13,9,-3,4,4,6]],
 gun:[[-26,-23,0,-4,-2,-9],[-48,-38,6,-8,-2,-11],[-57,-42,-12,-11,-8,-12],[-30,-22,-2,-5,2,-7]],
 bow:[[-16,-15,0,-5,0,-22],[-39,-53,4,-19,-2,-42],[-35,-27,-9,-12,-4,-39],[-14,-13,0,-3,2,-18]],
 magic:[[9,10,-4,-8,-2,-14],[18,18,-9,-14,-6,-25],[-31,-16,12,13,6,-39],[-8,-5,4,4,3,-17]],
};
const families={"swordsman-female":"blade","swordsman-male":"blade","samurai-female":"blade","samurai-male":"blade","kensei-female":"blade","kensei-male":"blade","shogun-female":"blade","shogun-male":"blade","spellblade-female":"blade","spellblade-male":"blade","sbsummon-female":"blade","sbsummon-male":"blade","sbwar-female":"blade","sbwar-male":"blade","gladiator-female":"heavy","gladiator-male":"heavy","paladin-female":"heavy","paladin-male":"heavy","templar-female":"heavy","templar-male":"heavy","eternal-female":"heavy","eternal-male":"heavy","berserker-female":"heavy","berserker-male":"heavy","warlord-female":"heavy","warlord-male":"heavy","bloodwar-female":"heavy","bloodwar-male":"heavy","archer-female":"bow","archer-male":"bow","ranger-female":"bow","ranger-male":"bow","sniper-female":"bow","sniper-male":"bow","wildlord-female":"bow","wildlord-male":"bow","bard-female":"magic","bard-male":"magic","maestro-female":"magic","maestro-male":"magic","dirge-female":"magic","dirge-male":"magic","mage-female":"magic","mage-male":"magic","sage-female":"magic","sage-male":"magic","archmage-female":"magic","archmage-male":"magic","elementalist-female":"magic","elementalist-male":"magic","warlock-female":"magic","warlock-male":"magic","necro-female":"magic","necro-male":"magic","enchanter-female":"magic","enchanter-male":"magic","merchant-female":"heavy","merchant-male":"heavy","blacksmith-female":"heavy","blacksmith-male":"heavy","mastersmith-female":"heavy","mastersmith-male":"heavy","mechanic-female":"heavy","mechanic-male":"heavy","alchemist-female":"heavy","alchemist-male":"heavy","biochem-female":"heavy","biochem-male":"heavy","goldalch-female":"heavy","goldalch-male":"heavy","gunner-female":"gun","gunner-male":"gun","marksman-female":"gun","marksman-male":"gun","gunsaint-female":"gun","gunsaint-male":"gun","bounty-female":"gun","bounty-male":"gun","artillery-female":"gun","artillery-male":"gun","cannoneer-female":"gun","cannoneer-male":"gun","demolisher-female":"gun","demolisher-male":"gun","druid-female":"magic","druid-male":"magic","feral-female":"magic","feral-male":"magic","wildgod-female":"magic","wildgod-male":"magic","packlord-female":"magic","packlord-male":"magic","grove-female":"magic","grove-male":"magic","archdruid-female":"magic","archdruid-male":"magic","stormcaller-female":"magic","stormcaller-male":"magic","thief-female":"blade","thief-male":"blade","rogue-female":"blade","rogue-male":"blade","masterthief-female":"blade","masterthief-male":"blade","trickster-female":"blade","trickster-male":"blade","assassin-female":"blade","assassin-male":"blade","ninja-female":"blade","ninja-male":"blade","ronin-female":"blade","ronin-male":"blade","summoner-female":"magic","summoner-male":"magic","tamer-female":"magic","tamer-male":"magic","beastking-female":"magic","beastking-male":"magic","sealmaster-female":"magic","sealmaster-male":"magic","soullink-female":"magic","soullink-male":"magic","soulsage-female":"magic","soulsage-male":"magic","spiritlord-female":"magic","spiritlord-male":"magic"};
const normalize=name=>name.toLowerCase().replace(/[^a-z0-9]/g,'');
const smooth=t=>t*t*(3-2*t),radians=Math.PI/180;
const musicalBranch=/^(bard|maestro|dirge)-(female|male)$/;
export function siegeFamily(actorKey,kind){return musicalBranch.test(actorKey)?'bow':families[actorKey]||({hammer:'heavy',gunner:'gun',archer:'bow',magic:'magic'})[kind]||'blade';}
export function siegePoseValues(family,progress){
 const p=Math.max(0,Math.min(1,progress)),phase=Math.min(3,p*4),index=Math.min(2,Math.floor(phase)),blend=smooth(Math.min(1,phase-index)),rows=patterns[family]||patterns.blade;
 const weight=smooth(Math.min(1,p/.1))*smooth(Math.min(1,(1-p)/.16));
 return rows[index].map((value,i)=>(value+(rows[index+1][i]-value)*blend)*weight);
}
// Retiming shared by the whole rig. Ease from a slower wind-up into
// contact at the original beat, then settle back onto the recovery curve.
export function strikePhase(p,hammer){
 const hit=hammer ? .55 : .50, start=hit-.17, end=hit+.17;
 const rate=hammer ? .74 : .76, extra=.65;
 if(p<=0||p>=end)return p;
 if(p<start)return p*rate;
 if(p<hit){
  // Cubic Hermite offset with matching slopes on both sides.
  const d=hit-start,u=(p-start)/d;
  return p+(rate-1)*(start*(1+2*u)+d*u)*(1-u)**2+extra*d*u*u*(u-1);
 }
 return p+extra*(p-hit)*((end-p)/(end-hit))**2;
}

export function createSiegePose(root,{Quaternion,Vector3,actorKey=''}){
 const nodes=new Map(),saved=new Map();root.updateMatrixWorld(true);
 root.traverse(node=>{if(node.isBone)nodes.set(normalize(node.name),{node,basis:node.getWorldQuaternion(new Quaternion())});});
 const x=new Vector3(1,0,0),up=new Vector3(0,1,0),rollAxis=new Vector3(0,0,-1);
 const turn=new Quaternion(),q=new Quaternion(),inverse=new Quaternion(),point=new Vector3();
 const gunner=gunnerProfile(actorKey),axe=axeProfile(actorKey),style=swordProfile(actorKey),hammer=hammerProfile(actorKey);
 const pelvis=nodes.get('pelvis')?.node;
 const legs=['R','L'].map(side=>({
  thigh:nodes.get(normalize('thigh.'+side))?.node,
  shin:nodes.get(normalize('shin.'+side))?.node,
  foot:nodes.get(normalize('foot.'+side))?.node
 }));
 const canStep=pelvis&&legs.every(({thigh,shin,foot})=>
  thigh?.parent===pelvis&&shin?.parent===thigh&&foot?.parent===shin);
 const leftHanded=['goldalch-female','grove-female'].includes(actorKey);
 // The re-rigged wrist sits in front of the robe. Keep the palm clear
 // during anticipation without changing the original release or idle.
 const warlockArm=actorKey==='warlock-male'&&nodes.get('handr')?.node.getWorldPosition(new Vector3()).z>.30;
 const carrier=gunner?.group&&nodes.get('handr');
 if(carrier)carrier.origin=pelvis.parent.worldToLocal(carrier.node.getWorldPosition(new Vector3()));
 let handPosition=null;
 let savedPosition=null;
 function restore(){
  if(handPosition){carrier.node.position.copy(handPosition);handPosition=null;}
  if(savedPosition){pelvis.position.copy(savedPosition);savedPosition=null;}
  for(const [node,rotation] of saved)node.quaternion.copy(rotation);
  saved.clear();
 }
 // Solve in the pelvis parent's space so turning the whole actor never changes the step.
 function placeLeg({thigh,shin,foot},step,delta,side,amount){
  const hipRotation=saved.get(pelvis);
  const upperRotation=hipRotation.clone().multiply(thigh.quaternion);
  const lowerRotation=upperRotation.clone().multiply(shin.quaternion);
  const ankleRotation=lowerRotation.clone().multiply(foot.quaternion);
  const upper=shin.position.clone().applyQuaternion(upperRotation);
  const lower=foot.position.clone().applyQuaternion(lowerRotation);
  const target=thigh.position.clone().applyQuaternion(hipRotation).add(upper).add(lower)
   .add(step).sub(delta).sub(thigh.position.clone().applyQuaternion(pelvis.quaternion));
  const a=upper.length(),b=lower.length();
  const d=Math.min(target.length(),a+b-1e-6);
  const axis=target.normalize();
  const along=(a*a-b*b+d*d)/(2*d);
  const neutralAxis=upper.clone().add(lower).normalize();
  const bend=upper.clone().addScaledVector(neutralAxis,-upper.dot(neutralAxis));
  // Some rigs start with nearly straight or slightly reversed knees. Rotate the
  // rest pole through a signed arc instead of interpolating across a zero vector.
  const forward=new Vector3(side*.25,0,1);
  forward.addScaledVector(neutralAxis,-forward.dot(neutralAxis)).normalize();
  if(bend.lengthSq()<1e-9)bend.copy(forward);
  bend.normalize();
  const arc=Math.atan2(neutralAxis.dot(bend.clone().cross(forward)),bend.dot(forward));
  bend.applyAxisAngle(neutralAxis,arc*amount);
  bend.addScaledVector(axis,-bend.dot(axis)).normalize();
  const knee=axis.clone().multiplyScalar(along).addScaledVector(bend,Math.sqrt(Math.max(0,a*a-along*along)));
  const ankle=axis.clone().multiplyScalar(d).sub(knee);
  const aim=(from,to,orientation)=>new Quaternion().setFromUnitVectors(from.normalize(),to.normalize()).multiply(orientation);
  const top=aim(upper,knee,upperRotation);
  const bottom=aim(lower,ankle,lowerRotation);
  for(const bone of [thigh,shin,foot])saved.set(bone,bone.quaternion.clone());
  thigh.quaternion.copy(pelvis.quaternion).invert().multiply(top);
  shin.quaternion.copy(top).invert().multiply(bottom);
  foot.quaternion.copy(bottom).invert().multiply(ankleRotation);
 }
 function fullBody(p,family,lean,twist,beat){
  if(!canStep||p<=0||p>=1)return;
  const ramp=(start,end)=>smooth(Math.max(0,Math.min(1,(p-start)/(end-start))));
  const pulse=(start,peak,hold,end)=>ramp(start,peak)-ramp(hold,end);
  const load=pulse(0,.23,.23,.46);
  const drive=pulse(.23,.51,.55,.95);
  const trail=pulse(.32,.59,.6,.88);
  const settle=pulse(.68,.83,.83,1);
  const brace=pulse(0,.22,.66,.98);
  const kick=pulse(.47,.55,.55,.75);
  const leadingLeft=family==='bow'||family==='gun'||leftHanded;
  const side=leadingLeft?1:-1;
  let stride,reach,width,height,shift,drop,advance,yaw,roll,cloth;
  switch(family){
   case 'axe':
    stride=beat.step; reach=.319; width=.106; height=.065;
    shift=.056*beat.drive-.047*beat.load-.018*beat.follow;
    drop=.067*beat.load+.128*beat.drive+.026*beat.follow+.018*stride;
    advance=.156*beat.drive-.063*beat.load;
    yaw=beat.yaw;roll=4*beat.drive-3*beat.load;cloth=.96;
    break;
   case 'hammer': {
    const w=hammer.weight;
    stride=beat.step;reach=.255+.077*w;width=.09+.035*w;height=.057;
    shift=.051*beat.drive-.045*beat.raise;
    drop=.055*beat.set+.074*beat.raise+.024*stride+(.118+.042*w)*beat.drive+.031*beat.follow;
    advance=(.153+.028*w)*beat.drive-.071*beat.raise;
    yaw=beat.yaw;roll=4*beat.drive-3*beat.raise;cloth=.72+.18*w;
    break;
   }
   case 'heavy': {
    const impact=pulse(.28,.53,.6,.98);
    stride=pulse(.16,.42,.69,.98);
    reach=.24; width=.125; height=.062;
    shift=.052*impact-.045*load;
    drop=.086*load+.137*impact+.025*stride;
    advance=.14*impact-.052*load;
    yaw=12*impact-9*load; roll=4*impact-3*load; cloth=.85;
    break;
   }
   case 'bow': {
    const draw=pulse(.09,.34,.47,.69);
    stride=pulse(.02,.24,.71,.97);
    reach=.127; width=.116; height=.04;
    shift=.03*brace-.054*draw+.023*kick;
    drop=.06*brace-.014*draw+.018*kick;
    advance=.052*brace-.048*draw+.032*kick;
    yaw=-11*draw+5*kick; roll=2*brace-3*draw; cloth=.47;
    break;
   }
   case 'gun':
    if(beat){
     stride=beat.step; reach=.18*beat.scale; width=.095; height=.05;
     shift=.046*stride-.035*beat.accent;
     drop=.071*beat.scale*stride+.041*beat.accent+.012*beat.settle;
     advance=.068*stride-.084*beat.scale*beat.accent;
     yaw=beat.yaw;roll=2*stride-3*beat.accent;cloth=.54;
     break;
    }
    stride=pulse(.025,.26,.73,.98);
    reach=.155; width=.077; height=.041;
    shift=.04*brace-.06*kick;
    drop=.073*brace+.032*kick;
    advance=.07*brace-.086*kick;
    yaw=-6*brace+6*kick; roll=2*brace-4*kick; cloth=.38;
    break;
   case 'magic': {
    const release=pulse(.27,.5,.53,.91);
    stride=pulse(.13,.44,.67,.98);
    reach=.19; width=.086; height=.06;
    shift=.043*release-.035*load;
    drop=.084*load+.035*stride+.034*trail;
    advance=.101*release-.05*load;
    yaw=10*release-9*load; roll=3*release-2*load; cloth=.81;
    break;
   }
   case 'sword':
    stride=beat.step;
    reach=style.stride; width=.087; height=.062;
    shift=.059*beat.drive-.04*beat.load-.025*beat.follow;
    drop=.063*beat.load+.104*beat.drive+.014*beat.follow;
    advance=.16*beat.drive-.047*beat.load;
    yaw=beat.yaw;roll=3*beat.drive-2*beat.load;cloth=.91;
    break;
   default:
    stride=pulse(.22,.45,.67,.96);
    reach=.34; width=.095; height=.076;
    shift=.055*drive-.043*load;
    drop=.058*load+.104*drive+.029*stride;
    advance=.171*drive-.046*load;
    yaw=14*drive-10*load; roll=3*drive-2*load; cloth=1;
  }
  const lift=Math.sin(Math.PI*stride);
  const amount=pulse(0,.24,.72,1);
  const delta=new Vector3(side*shift,-drop,advance);
  const step=new Vector3(side*width*stride,height*lift,reach*stride);
  const planted=new Vector3();
  savedPosition=pelvis.position.clone();
  pelvis.position.add(delta);
  rotate('pelvis',0,leftHanded?-yaw:yaw,side*roll);
  placeLeg(legs[0],leadingLeft?planted:step,delta,-1,amount);
  placeLeg(legs[1],leadingLeft?step:planted,delta,1,amount);
  // The front panel clears the knee. Cancel most chest motion at the back seam.
  const swing=cloth*(4*load-6*trail);
  rotate('tabard',-cloth*(3*load+10*stride+4*lift),swing,-side*cloth*(5*stride-3*settle));
  rotate('cape.01',-lean*.88-cloth*(3*load+2*drive),-twist*.86+swing,-side*cloth*4*drive);
  rotate('cape.02',cloth*(-4*load+5*trail-3*settle),cloth*(-4*trail+3*settle),cloth*(4*trail-3*settle));
  rotate('cape.03',cloth*(6*trail-3*settle),cloth*(-6*trail+6*settle),cloth*(4*trail-4*settle));
  rotate('ponytail',cloth*(5*trail-4*settle),-yaw*.35,side*cloth*(4*trail-3*settle));
  // Keep the gaze on the target while the hips turn.
  return leftHanded?-yaw:yaw;
 }
 function rotate(name,pitch=0,yaw=0,roll=0){
  const entry=nodes.get(normalize(name));if(!entry)return;
  const {node,basis}=entry;saved.set(node,node.quaternion.clone());
  turn.setFromAxisAngle(up,yaw*radians).multiply(q.setFromAxisAngle(rollAxis,roll*radians)).multiply(q.setFromAxisAngle(x,pitch*radians));
  inverse.copy(basis).invert();turn.premultiply(inverse).multiply(basis);node.quaternion.multiply(turn);
 }
 // The bow is sculpted at a different rest angle on each model. Its long axis
 // was measured on the rigid part of the grip in model space.
 const musical=musicalBranch.test(actorKey);
 const bowAxis={
  'bard-female':[.13,.98,.10],'bard-male':[.34,.86,.40],
  'maestro-female':[.22,.96,.11],'maestro-male':[.49,.87,.05],
  'dirge-female':[.53,.85,.01],'dirge-male':[.70,.70,-.12],
  'archer-female':[.26,.94,.20],'archer-male':[.07,.98,.17],
  'sniper-female':[.57,.16,-.81],'sniper-male':[.07,.99,.08],
  'ranger-female':[.46,.84,.29],'ranger-male':[.38,.81,.45],
  'wildlord-female':[.41,.87,.28],'wildlord-male':[.55,.79,.23]
 }[actorKey];
 const bowArms=['l','r'].map(side=>['upperarm','forearm','hand'].map(b=>nodes.get(b+side)?.node));
 // Offset the secondary motion and recovery by class while keeping the
 // action event aligned with the Colosseum timeline.
 const cadence={
  archer:[.255,.43,.64,43,.045],ranger:[.228,.406,.622,39,.075],
  sniper:[.284,.448,.698,45,.02],wildlord:[.244,.42,.643,41,.087],
  bard:[.245,.411,.602,39,.082],maestro:[.282,.449,.688,44,.032],
  dirge:[.265,.432,.651,42,-.06]
 }[actorKey.split('-')[0]];
 function aimBow(p,revised){
  if(!pelvis||!bowAxis||bowArms.some(([a,b,c])=>!a||b?.parent!==a||c?.parent!==b))return false;
  const ramp=(a,b)=>smooth(Math.min(1,Math.max(0,(p-a)/(b-a))));
  const [liftEnd,hold,lowerStart,,tilt]=revised?cadence:[.26,.44,.64,43,.065];
  const raise=ramp(0,liftEnd)-ramp(lowerStart,1);
  const draw=ramp(liftEnd-.08,hold),release=ramp(.47,.56),relax=ramp(.58,.94);
  if(!raise)return true;
  const frame=pelvis.parent;
  const inv=frame.getWorldQuaternion(new Quaternion()).invert();
  const local=b=>frame.worldToLocal(b.getWorldPosition(new Vector3()));
  const rot=b=>b.getWorldQuaternion(new Quaternion()).premultiply(inv);
  const centre=local(nodes.get('neck').node);
  for(const [i,[a,b,c]] of bowArms.entries()){
   const origin=local(a),parent=rot(a.parent);
   const u=local(b).sub(origin),v=local(c).sub(local(b));
   const l1=u.length(),l2=v.length();
   const goal=i===0
    ?centre.clone().add(new Vector3(.065,-.055-.036*release,.98))
    :centre.clone().add(new Vector3(-.04-.126*draw-.068*release,-.09+.122*draw+.013*release-.095*relax,.47-.32*draw-.079*release+.16*relax));
   const axis=goal.sub(origin);
   const dist=Math.max(Math.abs(l1-l2)+.01,Math.min(axis.length(),(l1+l2)*(i===0?.982:.96)));
   axis.normalize();
   const along=(l1*l1-l2*l2+dist*dist)/(2*dist);
   const pole=i===0?new Vector3(.86,-.62,0):new Vector3(-1,-.45+.59*draw-.36*relax,-.27);
   pole.addScaledVector(axis,-pole.dot(axis)).normalize();
   const elbow=axis.clone().multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,l1*l1-along*along)));
   const fore=axis.multiplyScalar(dist).sub(elbow);
   const aim=(from,to,bone)=>new Quaternion().setFromUnitVectors(from.normalize(),to.normalize()).multiply(rot(bone));
   const upper=aim(u,elbow,a);
   // Carry the elbow bend with the shoulder. Independent world-space rotations
   // can otherwise flip the forearm roll as the drawing hand comes down.
   const follow=upper.clone().multiply(rot(a).invert());
   const lower=new Quaternion().setFromUnitVectors(v.applyQuaternion(follow).normalize(),fore.normalize())
    .multiply(follow).multiply(rot(b));
   const targets=[parent.invert().multiply(upper),upper.clone().invert().multiply(lower)];
   if(!i){
    const upright=new Quaternion().setFromUnitVectors(new Vector3(...bowAxis).normalize(),new Vector3(tilt,1,.06*release).normalize());
    const bank={'dirge-male':-50,'dirge-female':-33,'maestro-male':-65,'maestro-female':-20,'sniper-male':-45,'bard-male':-12}[actorKey];
    if(revised&&bank)upright.premultiply(new Quaternion().setFromAxisAngle(up,bank*radians));
    targets.push(lower.clone().invert().multiply(upright).multiply(nodes.get('handl').basis));
   }
   for(const [j,bone] of [a,b,c].entries()){
    if(!targets[j])continue;
    saved.set(bone,bone.quaternion.clone());
    bone.quaternion.slerp(targets[j],raise);
   }
  }
  return true;
 }
  // Lift the axe into a vertical invocation. Keep the locomotion track on
 // the legs when moving, and plant both feet if the caster is standing.
 function invokeShield(action){
  const t=action.progress;
  if(t<=0||t>=1)return;
  const ramp=(a,b)=>smooth(Math.min(1,Math.max(0,(t-a)/(b-a))));
  const pulse=(a,b,c,d)=>ramp(a,b)-ramp(c,d);
  const set=pulse(0,.13,.15,.40),lift=pulse(.08,.395,.595,.965);
  const brace=pulse(0,.24,.69,1),release=pulse(.56,.78,.79,1);
  const lean=6*set-8*lift+3*release,twist=-14*lift+4*release;
  if(!action.moving&&canStep){
   savedPosition=pelvis.position.clone();
   const delta=new Vector3(-.03*set+.02*lift,-.075*set-.022*brace-.045*release,-.035*lift);
   pelvis.position.add(delta);
   rotate('pelvis',0,-6*lift,2*set-2*lift);
   placeLeg(legs[0],new Vector3(),delta,-1,brace);
   placeLeg(legs[1],new Vector3(),delta,1,brace);
  }
  rotate('spine',lean*.45,twist*.35);
  rotate('chest',lean*.55,twist*.65,4*lift);
  rotate('head',-lean*.3-13*lift,5*lift);
  rotate('tabard',-5*set-6*release,4*lift);
  rotate('cape.01',-lean*.9-5*lift,-twist*.8);
  rotate('cape.02',-8*pulse(.26,.50,.67,.98),-6*release,4*lift);
  rotate('ponytail',6*release-7*lift,9*lift);
  rotate('clavicle.L',0,-4*brace,-6*brace);
  rotate('upper_arm.L',(axe.shield?-19:-31)*brace,7*lift,-10*brace);
  rotate('forearm.L',(axe.shield?-16:-26)*brace);
  rotate('hand.L',6*brace,-5*lift);
  rotate('clavicle.R',-9*lift,-7*lift,10*brace);
  const chain=['upperarmr','forearmr','handr'].map(k=>nodes.get(k));
  const frame=pelvis.parent.getWorldQuaternion(new Quaternion()).invert();
  const axes=[chain[1].node.position,chain[2].node.position,
   new Vector3(...axe.tip).applyQuaternion(chain[2].basis.clone().invert())];
  const poses=[[-.55-axe.width*.3,.66+axe.load*.4,.39],[.16,1,.16],[-.09,.99,.12]];
  for(let i=0;i<chain.length;i++){
   const {node,basis}=chain[i];
   const weight=pulse(.04+i*.035,.355+i*.037,.615+i*.038,.935+i*.032);
   const dir=new Vector3(...poses[i]).normalize();
   const start=axes[i].clone().normalize().applyQuaternion(basis);
   const target=new Quaternion().setFromUnitVectors(start,dir).multiply(basis);
   if(i===2&&axe.shield)target.premultiply(new Quaternion().setFromAxisAngle(dir,-1.05));
   const parent=node.parent.getWorldQuaternion(new Quaternion()).premultiply(frame);
   saved.set(node,node.quaternion.clone());
   node.quaternion.slerp(parent.invert().multiply(target),weight);
  }
 }

 let thunder;
 function apply(action){
  if(!action)return;
  if(action.kind==='repair'){
   if(hammer&&canStep){
    savedPosition=pelvis.position.clone();
    repairPose(hammer,action,{nodes,pelvis,legs,placeLeg,saved,rotate,Vector3,Quaternion});
   }
   return;
  }
  if(action.kind==='aegis'){
   if(axe&&pelvis&&nodes.has('upperarmr')&&nodes.has('forearmr')&&nodes.has('handr'))invokeShield(action);
   return;
  }
  if(action.kind==='thunder'&&style&&canStep){
   thunder??=createThunderPose(style,{nodes,pelvis,legs,rotate,placeLeg,saved,Vector3,Quaternion});
   if(thunder){
    savedPosition=pelvis.position.clone();
    thunder(action.progress);
    return;
   }
  }
  const revisedBow=!action.original&&!action.previousArcher&&!!bowAxis;
  const family=musical&&!revisedBow?'magic':siegeFamily(actorKey,action.kind);let[upper,elbow,wrist,twist,lean,other]=siegePoseValues(family,action.progress);
  const activeHammer=hammer&&!action.original&&!action.previousHammer;
  const activeSword=style&&!action.original&&!action.previousSword;
  const activeAxe=axe&&!action.original&&!action.previousAxe;
  const phase=(activeHammer||activeSword||activeAxe)&&!action.previousTempo
   ? strikePhase(action.progress,!!(activeHammer||activeAxe)) : action.progress;
  const swing=activeHammer?hammerTiming(hammer,phase):null;
  const activeGunner=gunner&&!action.original&&!action.previousGunner;
  const beat=activeGunner?gunnerTiming(gunner,phase):activeAxe?axeTiming(phase):activeSword?swordTiming(style,phase):swing;
  if(beat){twist=beat.twist;lean=beat.lean;}
  if(revisedBow){
   const ramp=(a,b)=>smooth(Math.min(1,Math.max(0,(phase-a)/(b-a))));
   const pose=ramp(0,cadence[0]) - ramp(cadence[2],1);
   twist=-cadence[3]*pose+5*(ramp(.47,.555)-ramp(.555,.77));
   lean=2.6*pose-3*(ramp(.23,.432)-ramp(.47,.62))+2*(ramp(.48,.57)-ramp(.6,.82));
  }
  const hipTurn=action.original?0:fullBody(phase,activeGunner?'gun':activeAxe?'axe':swing?'hammer':beat?'sword':family,lean,twist,beat)||0;
  if(!activeGunner&&!action.original&&family==='gun'){
   const recoil=smooth(Math.max(0,1-Math.abs(action.progress-.55)/.09));
   lean+=4*upper/(-57)-9*recoil;
   upper-=7*recoil;
  }
  const archery=family==='bow'&&!action.original&&bowAxis;
  const lift=smooth(Math.min(1,action.progress/.22))*smooth(Math.min(1,(1-action.progress)/.27));
  if(archery&&!revisedBow)twist=-43*lift;
  const side=leftHanded?'L':'R',free=side==='L'?'R':'L';
  if(actorKey==='bloodwar-female'){upper*=.72;elbow*=.70;wrist*=.70;}
  rotate('spine',lean*.45);rotate('chest',lean*.55,twist);rotate('head',-lean*.35,-twist*.65-hipTurn*.65);
  if(activeGunner){
   if(carrier)handPosition=carrier.node.position.clone();
   if(gunnerPose(gunner,beat,{nodes,pelvis,saved,rotate,Vector3,Quaternion}))return;
  }
  if(activeAxe&&axePose(axe,beat,{nodes,pelvis,saved,rotate,Vector3,Quaternion}))return;
  if(swing&&hammerPose(hammer,swing,{nodes,pelvis,saved,rotate,Vector3,Quaternion}))return;
  if(style&&beat&&swordPose(style,beat,{nodes,pelvis,saved,rotate,Vector3,Quaternion}))return;
  if(archery&&aimBow(action.progress,revisedBow))return;
  if(warlockArm&&!action.original){
   const prep=smooth(Math.min(1,phase/.24))*smooth(Math.min(1,Math.max(0,(.5-phase)/.26)));
   upper-=9*prep;
   elbow-=12*prep;
  }
  const clearance=action.original?0:(side==='R'?1:-1)*lift;
  // Abduct before the forward swing so the cuff clears the side of the robe.
  if(clearance)rotate('clavicle.'+side,0,0,4*clearance);
  const roll=['blade','bow'].includes(family)?-twist*.55:-3*smooth(Math.min(1,action.progress/.1))*smooth(Math.min(1,(1-action.progress)/.16));
  rotate('upper_arm.'+side,upper,0,roll+clearance*(family==='gun'?6:11));
  rotate('forearm.'+side,elbow,family==='bow'?twist*.5:0);rotate('hand.'+side,wrist);
  if(side==='L')other*=.24;
  rotate('upper_arm.'+free,other);rotate('forearm.'+free,other*(family==='bow'?.23:.58));rotate('hand.'+free,-other*.25);
 }
 // Tip offsets from the grip in the GLB bind pose. Project all three
 // attachment points with the same camera used for the character raster.
 const tips={
  'bard-female':[[-.057,-.375,.072],[.07,.59,.175]],
  'bard-male':[[-.282,-.572,-.138],[.195,.636,.424]],
  'maestro-female':[[-.066,-.543,.018],[.25,.749,.073]],
  'maestro-male':[[-.297,-.643,-.002],[.284,.553,.046]],
  'dirge-female':[[-.297,-.373,.02],[.221,.728,.04]],
  'dirge-male':[[-.43,-.34,.08],[.397,.54,-.025]],
  'archer-female':[[-.2,-.72,-.11],[.14,.77,.16]],
  'archer-male':[[-.06,-.9,-.19],[.01,.77,.05]],
  'sniper-female':[[-.4,.07,.51],[.39,.28,-.61]],
  'sniper-male':[[.09,-.91,-.21],[.19,.68,-.07]],
  'ranger-female':[[-.25,-.62,-.15],[.29,.45,.2]],
  'ranger-male':[[-.343,-.502,-.398],[.202,.389,.351]],
  'wildlord-female':[[-.14,-.62,-.06],[.264,.522,.23]],
  'wildlord-male':[[-.474,-.61,-.078],[.28,.5,.23]]
 }[actorKey];
 function bowLine(camera,action){
  const p=action?.progress;
  if(action?.previousArcher&&musical)return null;
  const base=actorKey.startsWith('archer-');
  const oldArt=action?.previousArcher||action?.legacyArt;
  if(!tips||!action||action.original||(oldArt&&!base&&!(p>.19&&p<.66)))return null;
  const grip=nodes.get('handl'),pull=nodes.get('handr');
  if(!grip||!pull)return null;
  const ends=actorKey==='sniper-male'&&!action.previousArcher?
    [[.198,-.698,-.065],[.198,.698,-.065]]:tips;
  const [bottom,top]=ends.map(t=>grip.node.localToWorld(new Vector3(...t).applyQuaternion(grip.basis.clone().invert())));
  const held=grip.node.getWorldPosition(new Vector3());
  if(actorKey==='ranger-male'||actorKey==='sniper-male')held.lerp(bottom.clone().lerp(top,.5),.68);
  const nock=pull.node.getWorldPosition(new Vector3());
  const fly=Math.min(1,Math.max(0,(p-.47)/.075));
  const release=bottom.clone().lerp(top,.5);
  const aim=held.clone().sub(nock).normalize();
  if(!oldArt){
   const ramp=(a,b)=>smooth(Math.min(1,Math.max(0,(p-a)/(b-a))));
   const appear=ramp(.16,.25);
   const glint=ramp(.25,.45)-ramp(.475,.56);
   // Phase-based so that scrubbing, pausing and a dropped frame give the
   // same artwork. Let the silk settle back with a short, damped ripple.
   const dt=Math.max(0,p-.47);
   const mid=release.clone().lerp(nock,appear*(1-ramp(.47,.528)));
   mid.addScaledVector(aim,.038*Math.sin(155*dt)*Math.exp(-dt*26)*ramp(.50,.531));
   const alpha=appear*(1-ramp(.501,.553));
   const drift=dt*10.7;
   const tail=nock.clone().addScaledVector(aim,drift);
   const tip=tail.clone().addScaledVector(aim,actorKey.startsWith('bard-')?1.14:1.01);
   const world=[bottom,mid,top,tail,tip];
   return {world,points:world.map(v=>v.clone().project(camera)),opacity:1,fly,arrowOpacity:alpha,glint};
  }
  const arrow=nock.clone().addScaledVector(aim,fly*.71);
  const tip=arrow.clone().addScaledVector(aim,.79);
  const opacity=Math.max(0,Math.min(1,(p-.19)/.055,(.66-p)/.09));
  nock.lerp(release,Math.max(smooth(fly),1-smooth(opacity)));
  const points=[bottom,nock,top,arrow,tip].map(v=>v.project(camera));
  return {points,opacity:base?1:opacity,fly,arrowOpacity:opacity};
 }
 function handPoint(camera,weapon=false){const side=leftHanded||bowAxis?'L':'R',entry=nodes.get(normalize('hand.'+side));if(!entry)return null;const extent=weapon==='sword'?style:weapon==='hammer'?hammer:weapon?axe:null;
  if(extent)entry.node.localToWorld(point.set(...extent.tip).applyQuaternion(entry.basis.clone().invert()));
  else entry.node.getWorldPosition(point);point.project(camera);return {x:(point.x+1)/2,y:(1-point.y)/2};}
 return {apply,restore,handPoint,bowLine,get boneCount(){return nodes.size;}};
}
