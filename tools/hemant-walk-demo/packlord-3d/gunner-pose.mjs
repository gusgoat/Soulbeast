// The authored GLBs use three kinds of silhouette: independent hands,
// mirrored poses, and a connected two-hand sculpt. All offsets are in
// character bind space. The clips leave the original idle cycle intact.
const poses={
 'gunner-female':{r:[-.12,-.35,.15]},
 'gunner-male':{r:[-.13,-.32,.12]},
 'marksman-female':{r:[-.19,-.91,.26],l:[.09,-.15,.06],long:true},
 'marksman-male':{group:[-26,-35,.073],long:true},
 'gunsaint-female':{r:[-.03,-.31,.12],l:[.16,-.32,.07]},
 'gunsaint-male':{r:[-.11,-.34,.18]},
 'bounty-female':{r:[-.16,-.31,.15],quick:true},
 'bounty-male':{r:[-.10,-.38,.12],quick:true},
 'artillery-female':{group:[-34,-34,.075],heavy:true},
 'artillery-male':{group:[-38,-20,.07],heavy:true},
 'cannoneer-female':{group:[-36,2,.074],heavy:true},
 'cannoneer-male':{l:[.40,-.37,.46],heavy:true},
 'demolisher-female':{group:[-35,-27,.072],heavy:true},
 'demolisher-male':{l:[.22,-.43,.29],heavy:true}
};
export const gunnerProfile=key=>poses[key];
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
const rad=Math.PI/180;
export function gunnerTiming(style,t){
 const ramp=(a,b)=>ease((t-a)/(b-a));
 const pulse=(a,b,c,d)=>ramp(a,b)-ramp(c,d);
 const {heavy,quick,group,r,l}=style;
 const end=quick ? .29:heavy ? .424:.36;
 const ready=pulse(.014,end,.685,1);
 const accent=pulse(.47,.536,.548,heavy ? .762:.68);
 const settle=pulse(.57,.705,.73,.9);
 const turn=group?-1:l&&!r?1:-1;
 const scale=heavy?1.2:quick ? .8:1;
 return {t,ready,accent,settle,scale,end,
  twist:turn*((group?19:r&&l?5:13)*ready-3*accent),
  yaw:turn*((group?13:8)*pulse(.012,end-.055,.71,.988)-2*accent),
  step:pulse(.03,end-.026,.71,.965),
  lean:(heavy?9:6)*ready-6*scale*accent+1.6*settle
 };
}
export function gunnerPose(style,beat,{nodes,pelvis,saved,rotate,Vector3,Quaternion}){
 const {t,ready,accent,settle,end,scale}=beat;
 if(!pelvis||!nodes.get('handr')||!nodes.get('handl'))return false;
 if(t<=0||t>=1)return true;
 const vec=(...a)=>new Vector3(...a);
 const ramp=(a,b)=>ease((t-a)/(b-a));
 if(style.group){
  const [yaw,pitch,lift]=style.group;
  const hand=nodes.get('handr'),b=hand.node;
  // Move the shared rigid island around its centre, not around the
  // character origin. Preserve the bind position for restore().
  const basis=hand.basis;
  const q=new Quaternion().setFromAxisAngle(vec(1,0,0),(pitch*ready-7*accent+settle)*rad)
   .multiply(new Quaternion().setFromAxisAngle(vec(0,1,0),yaw*ready*rad));
  const pivot=vec(.04,1.19,.27);
  const shift=pivot.clone().sub(pivot.clone().applyQuaternion(q));
  shift.y+=lift*ready+.016*accent;shift.z+=.093*ready-.049*accent;
  const chest=nodes.get('chest');
  const base=hand.origin.clone().applyQuaternion(q).add(shift).sub(hand.origin);
  const offset=base.applyQuaternion(chest.basis.clone().invert()).applyQuaternion(chest.node.getWorldQuaternion(new Quaternion()));
  const parent=b.parent.getWorldQuaternion(new Quaternion()).invert();
  saved.set(b,b.quaternion.clone());
  b.position.add(offset.applyQuaternion(parent));
  b.quaternion.copy(parent).multiply(chest.node.getWorldQuaternion(new Quaternion()))
   .multiply(chest.basis.clone().invert()).multiply(q).multiply(basis);
  return true;
 }
 const inv=pelvis.parent.getWorldQuaternion(new Quaternion()).invert();
 for(const side of ['r','l']){
  const sign=side==='r'?-1:1,upper=side.toUpperCase(),offset=style[side];
  if(!offset){
   rotate('upper_arm.'+upper,(-7*ready+8*accent-4*settle),7*sign*ready,-sign*16*ready);
   rotate('forearm.'+upper,-28*ready-7*accent);
   rotate('hand.'+upper,6*ready);
   continue;
  }
  const chain=['upperarm','forearm','hand'].map(k=>nodes.get(k+side));
  const axes=[chain[1].node.position,chain[2].node.position,vec(...offset).applyQuaternion(chain[2].basis.clone().invert())];
  const delay=!style.long&&style.l&&style.r&&side==='l' ? .065:0;
  const hit=ramp(.464+delay,.536+delay)-ramp(.55+delay,.698+delay);
  const height=style.heavy?-.42:-.105;
  // Bring both wrists in toward the centre of the silhouette together.
  const dir=style.long?(side==='r'?[
   vec(.32,-.41-.27*hit,.86),vec(.46,.30+.35*hit,.85),vec(-.03,.025+.18*hit,1)
  ]:[
   vec(-.27,-.44-.27*hit,.84),vec(-.62,.26+.35*hit,.82),vec(-.22,.13+.19*hit,1)
  ]):[
   vec(sign*.19,height-.32*scale*hit,.96),
   vec(-sign*.18,(style.heavy ? .15:.14)+.39*hit,1),
   vec(-sign*.07,(style.l&&!style.r ? -.19 : .025)+.18*scale*hit-.03*settle,1)
  ];
  rotate('clavicle.'+upper,-3*ready,sign*5*ready,-sign*5*ready);
  for(let i=0;i<3;i++){
   const bone=chain[i].node;
   const parent=bone.parent.getWorldQuaternion(new Quaternion()).premultiply(inv);
   const from=axes[i].clone().normalize().applyQuaternion(bone.quaternion).applyQuaternion(parent);
   const delta=new Quaternion().setFromUnitVectors(from,dir[i].normalize());
   const target=parent.clone().invert().multiply(delta).multiply(parent).multiply(bone.quaternion);
   const k=delay+.021*i;
   saved.set(bone,bone.quaternion.clone());
   bone.quaternion.slerp(target,ramp(.016+k,end+k)-ramp(.67+.017*i,1));
  }
 }
 return true;
}