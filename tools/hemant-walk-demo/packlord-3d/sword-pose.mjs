// Right-hand grip to tip measured in each GLB's rest axes. Some meshes
// carry the blade across the body, others hang it outside the right knee.
const tips={
 swordsman:[[-.37,-.96,.48],[-.55,-.93,.54]],
 samurai:[[-.58,-.84,.76],[-.50,-.71,.85]],
 kensei:[[-.60,-.55,.81],[.59,-.86,.68]],
 shogun:[[-.52,-.73,.74],[-.76,-.71,.70]],
 spellblade:[[-.48,-.86,.88],[-.45,-.87,.71]],
 sbsummon:[[-.57,-.87,.29],[-.42,-.64,.45]],
 sbwar:[[-.56,-.92,.37],[.55,-.95,.68]]
};
// high guard, width of the finish, timing offset, stride
const styles={
 swordsman:[.63,.76,0,.31],samurai:[.86,.62,-.012,.34],
 kensei:[.48,.89,-.027,.37],shogun:[.87,.71,.014,.34],
 spellblade:[.58,.84,.006,.30],sbsummon:[.68,.78,.016,.28],sbwar:[.81,.69,.008,.36]
};
export function swordProfile(key){
 const [family,gender]=key.split('-');
 if(!Object.hasOwn(tips,family))return null;
 const [high,width,lag,stride]=styles[family];
 return {family,high,width,lag,stride,tip:tips[family][gender==='male'?1:0]};
}
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
export function swordTiming(style,p){
 // Start the turn at the hips. Let the chest, elbow and tip arrive in sequence.
 const t=p-style.lag*Math.sin(Math.PI*p);
 const ramp=(a,b)=>ease((t-a)/(b-a));
 const pulse=(a,b,c,d)=>ramp(a,b)-ramp(c,d);
 const load=pulse(0,.25,.29,.50),drive=pulse(.28,.52,.60,.94);
 const turn=pulse(.30,.55,.61,.94);
 const follow=pulse(.46,.63,.63,.86);
 return {
  t,load,drive,follow,
  lean:-5*load+10*turn+4*follow,
  twist:-21*load+23*turn+5*follow,
  yaw:-13*pulse(0,.21,.23,.43)+18*pulse(.24,.48,.56,.91),
  step:pulse(.16,.42,.70,.985),
  guard:pulse(0,.29,.67,1)
 };
}
export function swordPose(style,beat,{nodes,pelvis,saved,rotate,Vector3,Quaternion}){
 const {t,guard,load,drive,follow}=beat;
 const chain=['upperarmr','forearmr','handr'].map(k=>nodes.get(k));
 if(!pelvis||chain.some(e=>!e))return false;
 if(!guard)return true;
 const [,lower,hand]=chain.map(e=>e.node);
 const frame=pelvis.parent;
 const inverse=frame.getWorldQuaternion(new Quaternion()).invert();
 const orientation=bone=>bone.getWorldQuaternion(new Quaternion()).premultiply(inverse);
 const vec=(...a)=>new Vector3(...a);
 // A moving elbow leads the arc. Directions are in character space, so
 // limb lengths and the direction the player is facing remain unchanged.
 rotate('clavicle.R',0,-5*load+6*drive,5*guard);
 const high=style.high,wide=style.width;
 const targets=[
  [vec(-.79,-.57+high*.30,.36),vec(-.16,-.32,.94),vec(.37,-.71,.60),vec(-.13,-.93,.35)],
  [vec(.15,high*.95,.74),vec(.14,.04,.99),vec(wide,-.38,.56),vec(.15,-.64,.76)],
  [vec(-.31-(wide-.76)*1.4,high,-.24),vec(-.06,.11,.99),vec(wide,-1.15+wide,.28),vec(.11,-.64,.69)]
 ];
 const tipLocal=vec(...style.tip).applyQuaternion(chain[2].basis.clone().invert());
 const axes=[lower.position,hand.position,tipLocal];
 for(let i=0;i<3;i++){
  const bone=chain[i].node;
  const [ready,reach,finish,recover]=targets[i];
  const delay=i*.032;
  const sweep=ease((t-.316-delay)/.235);
  const drop=ease((t-.565-delay*.6)/.26);
  // Quadratic arc through extension, avoiding a stop on the impact frame.
  const dir=ready.multiplyScalar((1-sweep)**2).addScaledVector(reach,2.30*sweep*(1-sweep))
   .addScaledVector(finish,sweep*sweep).lerp(recover,drop).normalize();
  const parent=orientation(bone.parent);
  const current=axes[i].clone().normalize().applyQuaternion(bone.quaternion).applyQuaternion(parent);
  const offset=new Quaternion().setFromUnitVectors(current,dir);
  const local=parent.clone().invert().multiply(offset).multiply(parent).multiply(bone.quaternion);
  saved.set(bone,bone.quaternion.clone());
  bone.quaternion.slerp(local,ease((t-.035*i)/(.30+.009*i))*(1-ease((t-.715-.024*i)/(.285-.024*i))));
 }
 // The other arm balances the lunge and comes back ahead of the sword.
 const dual=style.family==='kensei';
 rotate('upper_arm.L',-29*load+(dual?-9:23)*drive+9*follow,5*load,-13*guard);
 rotate('forearm.L',-36*load-17*drive-12*follow,-8*load);
 rotate('hand.L',10*load-6*drive);
 return true;
}