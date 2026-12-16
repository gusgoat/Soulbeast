// Wrist to head centre measured separately on each bind mesh. Width
// controls the diagonal follow-through, and load controls the high guard.
const profiles={
 gladiator:[[-.19,-.39,.32],[-.19,-.31,.17],true,0,0],
 paladin:[[-.34,-.31,.18],[-.33,-.38,.23],true,-.05,.04],
 templar:[[-.47,-.37,.21],[-.24,-.39,.06],false,.02,.02],
 eternal:[[-.31,-.41,.37],[-.19,-.31,.19],true,-.08,.09],
 berserker:[[-.19,-.40,.19],[-.15,-.44,.39],false,.16,-.08],
 warlord:[[-.28,-.47,.34],[-.24,-.37,.22],false,.09,.14],
 bloodwar:[[-.34,-.41,.24],[-.27,-.35,.24],false,.21,-.11]
};
export function axeProfile(key){
 const [job,sex]=key.split('-');
 if(!Object.hasOwn(profiles,job))return;
 const [female,male,shield,width,load]=profiles[job];
 return {job,tip:sex==='female'?female:male,shield:shield||key==='templar-female',width,load};
}
const ease=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
export function axeTiming(t){
 const ramp=(a,b)=>ease((t-a)/(b-a));
 const pulse=(a,b,c,d)=>ramp(a,b)-ramp(c,d);
 const load=pulse(.015,.27,.29,.51),drive=pulse(.273,.51,.59,.945);
 const follow=pulse(.44,.609,.62,.84);
 return {t,load,drive,follow,
  step:pulse(.127,.424,.69,.972),
  yaw:-13*pulse(.01,.235,.254,.45)+17*pulse(.25,.474,.599,.92),
  twist:-22*load+21*drive+3*follow,
  lean:4*pulse(0,.093,.10,.226)-7*load+16*drive+4*follow
 };
}
export function axePose(style,beat,{nodes,pelvis,saved,rotate,Vector3,Quaternion}){
 const {t,load,drive,follow}=beat;
 const arm=['upperarmr','forearmr','handr'].map(k=>nodes.get(k));
 if(!pelvis||arm.some(e=>!e))return false;
 if(t<=0||t>=1)return true;
 const ramp=(a,b)=>ease((t-a)/(b-a));
 const guard=ramp(0,.235)-ramp(.72,1);
 const inv=pelvis.parent.getWorldQuaternion(new Quaternion()).invert();
 const axes=[arm[1].node.position,arm[2].node.position,new Vector3(...style.tip).applyQuaternion(arm[2].basis.clone().invert())];
 rotate('clavicle.R',-6*load,-5*load+7*drive,8*guard);
 // Stagger shoulder, elbow and wrist. Sweep from outside the shoulder,
 // through forward extension, then down across the body clear of the shield.
 const {width:w,load:h}=style;
 const tracks=[
  [[-.86,.13+h,.42],[-.26,.03,1],[.19+w*.45,-.71,.70],[-.22,-.9,.35]],
  [[-.12,.94+h,.38],[-.09,.16,1],[.38+w,-.51,.77],[.04,-.58,.84]],
  [[-.42-w,.86+h,-.43],[-.14,.28,1],[.49+w,-.88+w,.39],[-.08,-.58,.74]]
 ];
 for(let i=0;i<3;i++){
  const b=arm[i].node;
  const parent=b.parent.getWorldQuaternion(new Quaternion()).premultiply(inv);
  const current=axes[i].clone().normalize().applyQuaternion(b.quaternion).applyQuaternion(parent);
  const [start,reach,end,reset]=tracks[i].map(v=>new Vector3(...v));
  const u=ramp(.278+i*.037,.521+i*.034);
  const dir=start.multiplyScalar((1-u)**2).addScaledVector(reach,2.65*u*(1-u))
   .addScaledVector(end,u*u).lerp(reset,ramp(.601+.014*i,.854+.014*i)).normalize();
  const delta=new Quaternion().setFromUnitVectors(current,dir);
  const target=parent.clone().invert().multiply(delta).multiply(parent).multiply(b.quaternion);
  saved.set(b,b.quaternion.clone());
  b.quaternion.slerp(target,ramp(.024*i,.274+.024*i)-ramp(.717+.021*i,1));
 }
 if(!style.shield){
  // Counterbalance the one-handed cut with the free arm.
  rotate('clavicle.L',0,6*load-6*drive,-6*guard);
  rotate('upper_arm.L',-33*load+24*drive+6*follow,8*load-5*drive,-12*guard-13*drive);
  rotate('forearm.L',-30*load-14*drive-4*follow);
  rotate('hand.L',10*load-7*drive);
  return true;
 }
 // Brace the shield on the lift and give the crossing hand room to pass.
 rotate('clavicle.L',0,-7*drive,-5*guard);
 rotate('upper_arm.L',-22*load-5*drive+4*follow,7*load,-7*guard-10*drive);
 rotate('forearm.L',-13*load-9*drive);
 rotate('hand.L',5*load-6*drive,-8*drive);
 return true;
}