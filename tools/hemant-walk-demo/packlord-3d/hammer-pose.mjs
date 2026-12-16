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
export function hammerPose(style,beat,{nodes,pelvis,saved,rotate,Vector3,Quaternion}){
 const {t,raise,drive,follow,returnLift}=beat,{weight:w,left}=style;
 const side=left?'l':'r',free=left?'R':'L',sign=left?1:-1;
 const arm=['upperarm','forearm','hand'].map(k=>nodes.get(k+side));
 if(!pelvis||arm.some(e=>!e))return false;
 if(t<=0||t>=1)return true;
 const ramp=(a,b)=>ease((t-a)/(b-a));
 const hold=ramp(0,.27)-ramp(.71,1);
 const out=ramp(.05,.28)-ramp(.34,.57);
 const inv=pelvis.parent.getWorldQuaternion(new Quaternion()).invert();
 const rot=b=>b.getWorldQuaternion(new Quaternion()).premultiply(inv);
 rotate('clavicle.'+side,-6*raise,-sign*4*drive,-sign*(6*hold+4*raise));
 const rad=Math.PI/180;
 const axes=[arm[1].node.position,arm[2].node.position,new Vector3(...style.tip).applyQuaternion(arm[2].basis.clone().invert())];
 // Elbow moves first, grip follows, then the head drops through the arc.
 // Keep a small elbow bend at contact and allow a short, damped rebound.
 const angles=[
  [37-5*w,-46+8*w,4, .286,.498],
  [79+4*w,-34+5*w,12, .326,.528],
  [left?74:96+22*w,left?14:-33+14*w,15, .357,.549]
 ];
 for(let i=0;i<3;i++){
  const bone=arm[i].node;
  const [high,low,bounce,start,end]=angles[i];
  const fall=ramp(start,end);
  const pitch=(high+(low-high)*fall+bounce*returnLift-3*follow)*rad;
  const yaw=sign*([43,14,1][i]*out+[4,-10,-12][i]*drive+(left?15:0))*rad;
  const target=new Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
  const parent=rot(bone.parent);
  const from=axes[i].clone().normalize().applyQuaternion(bone.quaternion).applyQuaternion(parent);
  const towards=new Quaternion().setFromUnitVectors(from,target);
  const goal=parent.clone().invert().multiply(towards).multiply(parent).multiply(bone.quaternion);
  const mix=ramp(.028*i,.309+.027*i)-ramp(.706+.028*i,1);
  saved.set(bone,bone.quaternion.clone());
  bone.quaternion.slerp(goal,mix);
 }
 // The free hand moves forward for balance, then trails the torso.
 rotate('upper_arm.'+free,-33*raise+26*drive+7*follow,sign*8*raise,sign*(12*hold+7*drive));
 rotate('forearm.'+free,-29*raise-14*drive-7*returnLift);
 rotate('hand.'+free,9*raise-5*drive);
 return true;
}