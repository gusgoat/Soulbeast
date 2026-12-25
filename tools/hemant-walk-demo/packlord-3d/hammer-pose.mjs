// Head centre relative to the grip in bind space (female, male). The gold
// alchemist carries the long-handled model in the opposite hand.
const heads={
 merchant:[[-.14,-.29,.11],[-.10,-.21,.25]],
 blacksmith:[[.16,-.15,.24],[-.01,-.22,.18]],
 mastersmith:[[-.40,-.65,.39],[-.23,-.62,.47]],
 mechanic:[[-.29,-.42,.32],[-.33,-.49,.23]],
 alchemist:[[-.26,-.21,.30],[-.16,-.36,.12]],
 biochem:[[-.01,.26,.01],[-.14,-.23,.31]],
 goldalch:[[.05,.30,-.03],[-.11,.25,.20]]
};
export function hammerProfile(key){
 const [job,sex]=key.split('-');
 if(!Object.hasOwn(heads,job))return null;
 const weight={merchant:.20,blacksmith:.52,mastersmith:1,mechanic:.84,alchemist:.30,biochem:.38,goldalch:.45}[job];
 return {job,weight,tip:heads[job][sex==='male'?1:0],left:key==='goldalch-female'};
}
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
export function hammerTiming(style,t){
 const {weight:w,left}=style;
 const ramp=(a,b)=>ease((t-a)/(b-a));
 const pulse=(a,b,c,d)=>ramp(a,b)-ramp(c,d);
 const set=pulse(0,.105,.11,.295);
 const raise=pulse(.04,.307,.325,.515);
 const drive=pulse(.31,.54,.58,.91);
 const follow=pulse(.465,.59,.60,.79);
 const returnLift=pulse(.57,.658,.68,.85);
 return {t,set,raise,drive,follow,returnLift,
  step:pulse(.145,.412,.69,.975),
  yaw:-(10+5*w)*pulse(.01,.245,.266,.46)+(12+6*w)*pulse(.28,.487,.60,.918),
  twist:(left?-1:1)*(-(14+5*w)*raise+(12+6*w)*drive),
  lean:4*set-(7+3*w)*raise+(19+8*w)*drive+4*follow-3*returnLift
 };
}
// Aim each segment in rig space, independent of the actor's world heading.
// The last axis runs to the actual hammer head, not the wrist.
function aimHammer(style,arm,{pelvis,saved,Vector3,Quaternion}){
 const inv=pelvis.parent.getWorldQuaternion(new Quaternion()).invert();
 const axes=[arm[1].node.position,arm[2].node.position,new Vector3(...style.tip).applyQuaternion(arm[2].basis.clone().invert())];
 return (i,pitch,yaw,mix)=>{
  const bone=arm[i].node;
  const target=new Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
  const parent=bone.parent.getWorldQuaternion(new Quaternion()).premultiply(inv);
  const from=axes[i].clone().normalize().applyQuaternion(bone.quaternion).applyQuaternion(parent);
  const towards=new Quaternion().setFromUnitVectors(from,target);
  const goal=parent.clone().invert().multiply(towards).multiply(parent).multiply(bone.quaternion);
  saved.set(bone,bone.quaternion.clone());
  bone.quaternion.slerp(goal,mix);
 };
}

// A compact work stroke. Keep the feet planted, raise through the elbow,
// snap the wrist last, then let the head bounce back a little off the nail.
export const REPAIR_HIT=.64;
export function repairPose(style,action,rig){
 const {nodes,pelvis,legs,placeLeg,rotate,Vector3}=rig;
 const {weight:w,left}=style,sign=left?1:-1,side=left?'l':'r',free=left?'R':'L';
 const arm=['upperarm','forearm','hand'].map(k=>nodes.get(k+side));
 if(arm.some(e=>!e))return;
 const t=action.progress,m=ease(action.blend??1);
 const ramp=(a,b)=>ease((t-a)/(b-a));
 const lift=(lag)=>ramp(.012+lag,.386+lag)-ramp(.394+lag,.56+lag);
 const wind=lift(0),grip=lift(.042),head=lift(.08);
 const tap=ramp(.47,REPAIR_HIT)-ramp(.68,.96);
 const recoil=ramp(REPAIR_HIT,.727)-ramp(.73,.92);
 const lean=(16-8*wind+(6+3*w)*tap)*m;
 const twist=sign*(7*wind-8*tap-4)*m;
 const delta=new Vector3(-sign*.027,-.095+.035*wind-.034*tap,.045-.03*wind+.034*tap).multiplyScalar(m);
 pelvis.position.add(delta);
 rotate('pelvis',0,twist*.33,-sign*2*m);
 const still=new Vector3();
 placeLeg(legs[0],still,delta,-1,m);
 placeLeg(legs[1],still,delta,1,m);
 rotate('spine',lean*.45);
 rotate('chest',lean*.55,twist,sign*2*m);
 rotate('head',10*m-lean*.42,-twist);
 rotate('tabard',(-10+3*wind)*m,0,-sign*2*m);
 rotate('cape.01',-.84*lean,-twist*.78);
 rotate('cape.02',m*(3*wind-4*recoil));
 rotate('ponytail',m*(4*tap-3*recoil));
 rotate('clavicle.'+side,-4*m*wind,-sign*4*m,-sign*5*m);
 const aim=aimHammer(style,arm,rig),rad=Math.PI/180;
 aim(0,(-53+32*wind-3*tap)*rad,sign*(17+17*wind)*rad,m);
 aim(1,(-14+60*grip-8*tap+6*recoil)*rad,sign*(-13+9*grip)*rad,m);
 aim(2,(-10+9*w+(73-21*w)*head-9*tap+12*recoil)*rad,-sign*(14-6*head)*rad,m);
 // Brace with the other arm, clear of the striking hand.
 rotate('upper_arm.'+free,(-19+7*wind)*m,sign*6*m,sign*12*m);
 rotate('forearm.'+free,(-24-5*tap)*m);
 rotate('hand.'+free,7*m);
}

export function hammerPose(style,beat,rig){
 const {nodes,pelvis,rotate}=rig;
 const {t,raise,drive,follow,returnLift}=beat,{weight:w,left}=style;
 const side=left?'l':'r',free=left?'R':'L',sign=left?1:-1;
 const arm=['upperarm','forearm','hand'].map(k=>nodes.get(k+side));
 if(!pelvis||arm.some(e=>!e))return false;
 if(t<=0||t>=1)return true;
 const ramp=(a,b)=>ease((t-a)/(b-a));
 const hold=ramp(0,.27)-ramp(.71,1);
 const out=ramp(.05,.28)-ramp(.34,.57);
 rotate('clavicle.'+side,-6*raise,-sign*4*drive,-sign*(6*hold+4*raise));
 const rad=Math.PI/180;
 const aim=aimHammer(style,arm,rig);
 // Elbow moves first, grip follows, then the head drops through the arc.
 // Keep a small elbow bend at contact and allow a short, damped rebound.
 const angles=[
  [37-5*w,-46+8*w,4, .286,.498],
  [79+4*w,-34+5*w,12, .326,.528],
  [left?74:96+22*w,left?14:-33+14*w,15, .357,.549]
 ];
 for(let i=0;i<3;i++){
  const [high,low,bounce,start,end]=angles[i];
  const fall=ramp(start,end);
  const pitch=(high+(low-high)*fall+bounce*returnLift-3*follow)*rad;
  const yaw=sign*([43,14,1][i]*out+[4,-10,-12][i]*drive+(left?15:0))*rad;
  const mix=ramp(.028*i,.309+.027*i)-ramp(.706+.028*i,1);
  aim(i,pitch,yaw,mix);
 }
 // The free hand moves forward for balance, then trails the torso.
 rotate('upper_arm.'+free,-33*raise+26*drive+7*follow,sign*8*raise,sign*(12*hold+7*drive));
 rotate('forearm.'+free,-29*raise-14*drive-7*returnLift);
 rotate('hand.'+free,9*raise-5*drive);
 return true;
}
