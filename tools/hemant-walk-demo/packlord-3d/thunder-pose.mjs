// One timeline for the whole technique. Times are milliseconds, measured
// from skill start. Blade contacts are at 250, 750 and 1250 ms.
//       ms   upper arm    forearm    blade     wrist roll (degrees)
//             yaw pitch   yaw pitch  yaw pitch
const cuts=[
 [   0,      -55,-45,      -5,-20,   -36,-38,    0],
 [ 152,      -78,-13,     -12, 43,  -108, 52,  -24],
 [ 250,      -12,-16,      12,  4,     9,  6,    9],
 [ 365,       46,-29,      63,-14,    78,-33,   46],
 [ 490,       38,-31,      76,-11,    98,-35,   55],
 [ 628,       31,-38,      56,-19,    83,-45,   41],
 [ 750,       -6,-24,      11,  5,     9,  3,    2],
 [ 861,      -70, -9,     -22, 27,   -81, 42,  -38],
 [ 960,      -64, -9,     -23, 40,   -99, 53,  -44],
 [1060,      -54,-27,      10, 32,  -100, 26,  -66],
 [1160,      -72,-15,     -15, 13,   -89, 10,  -57],
 [1250,       -6,-18,       8,  6,     8,  0,  -11],
 [1350,       47,-16,      61,  0,    88,-20,   30],
 [1420,       30,-33,      52,-13,    62,-42,   35],
 [1500,       -8,-47,       8,-33,   -12,-51,    0]
];
const rad=Math.PI/180;
function axis(yaw,pitch,Vector3){
 const a=yaw*rad,b=pitch*rad;
 return new Vector3(Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b));
}
// Shape-preserving cubic. No pause as the blade passes through the target.
function sample(ms){
 const i=Math.max(1,cuts.findIndex(row=>row[0]>=ms)),a=cuts[i-1],b=cuts[i];
 const dt=b[0]-a[0],u=(ms-a[0])/dt;
 const slope=(k,j)=>{
  const left=cuts[k-1],mid=cuts[k],right=cuts[k+1];
  if(!left||!right)return 0;
  const v=(mid[j]-left[j])/(mid[0]-left[0]),w=(right[j]-mid[j])/(right[0]-mid[0]);
  return v*w<=0?0:2*v*w/(v+w);
 };
 return a.map((x,j)=>x+(b[j]-x)*u*u*(3-2*u)+dt*u*(1-u)*((1-u)*slope(i-1,j)-u*slope(i,j)));
}
export function createThunderPose(style,{nodes,pelvis,legs,rotate,placeLeg,saved,Vector3,Quaternion}){
 const arm=['upperarmr','forearmr','handr'].map(k=>nodes.get(k));
 if(!pelvis||arm.some(a=>!a))return null;
 const up=new Vector3(0,1,0),forward=new Vector3(0,0,1);
 // Aim from one stable reference direction instead of re-solving roll from
 // the last frame. Each sword family has its own authored grip-to-tip axis.
 const rest=[arm[1].node.position,arm[2].node.position,
  new Vector3(...style.tip).applyQuaternion(arm[2].basis.clone().invert())];
 const neutral=rest.map((v,i)=>{
  const d=v.clone().normalize().applyQuaternion(arm[i].basis);
  return new Quaternion().setFromUnitVectors(d,forward).multiply(arm[i].basis);
 });
 return progress=>{
  const t=Math.min(1,Math.max(0,progress))*1500;
  if(t<=0||t>=1500)return;
  const ramp=(a,b)=>{
   const x=Math.min(1,Math.max(0,(t-a)/(b-a)));
   return x*x*(3-2*x);
  };
  const pulse=(a,b,c,d)=>ramp(a,b)-ramp(c,d);
  const guard=pulse(0,146,1360,1500);
  const load=pulse(0,132,147,253);
  const cross=pulse(130,300,497,748);
  const low=pulse(312,560,614,779);
  const rise=pulse(600,830,869,1060);
  const turn=pulse(864,1020,1110,1242);
  const finish=pulse(1100,1285,1334,1500);
  const follow=pulse(1210,1362,1378,1500);
  const yaw=-17*load+21*cross-22*rise-10*turn+22*finish;
  const twist=-23*load+29*cross+6*low-31*rise-19*turn+24*follow;
  const lean=2*guard-5*load+10*cross+5*low-6*rise+4*turn+12*finish;
  const spin=2*Math.PI*ramp(857,1254);
  const pivot=new Quaternion().setFromAxisAngle(up,spin);
  const delta=new Vector3(.05*load-.061*cross+.038*low+.065*turn-.068*finish,
   -.046*guard-.067*cross-.041*low-.03*turn-.084*finish,
   -.05*load+.156*cross+.066*rise+.17*finish);
  const stride=style.stride;
  const right=new Vector3(-.085*guard,.068*pulse(81,152,165,247)+.14*turn+.041*pulse(1350,1410,1420,1490),
    stride*(pulse(74,240,527,852)+pulse(1050,1254,1340,1490))-.10*turn);
  const left=new Vector3(.048*guard,.062*pulse(510,625,651,764)+.054*pulse(1115,1210,1220,1310),
    .22*pulse(516,748,817,1000)-.079*finish);
  pelvis.position.add(delta);
  rotate('pelvis',0,yaw,3*cross-4*rise+5*finish);
  placeLeg(legs[0],right,delta,-1,guard);
  placeLeg(legs[1],left,delta,1,guard);
  rotate('spine',lean*.42,twist*.27);
  rotate('chest',lean*.58,twist*.73,5*load-6*cross+5*rise-4*finish);
  rotate('head',-lean*.56,-.71*(twist+yaw)+23*pulse(962,1095,1110,1245));
  rotate('clavicle.R',0,-6*load+7*cross-5*rise+8*finish,4*guard);
  const key=sample(t);
  const frameInv=pelvis.parent.getWorldQuaternion(new Quaternion()).invert();
  for(let i=0;i<3;i++){
   const bone=arm[i].node;
   const dir=axis(key[1+i*2],key[2+i*2],Vector3);
   const desired=new Quaternion().setFromUnitVectors(forward,dir).multiply(neutral[i]);
   if(i===2)desired.premultiply(new Quaternion().setFromAxisAngle(dir,key[7]*rad));
   const parent=bone.parent.getWorldQuaternion(new Quaternion()).premultiply(frameInv);
   saved.set(bone,bone.quaternion.clone());
   bone.quaternion.slerp(parent.invert().multiply(desired),guard);
  }
  const dual=style.family==='kensei';
  rotate('upper_arm.L',-26*load+(dual?-10:22)*cross-24*rise-17*turn+18*finish,8*rise,-14*guard-12*turn);
  rotate('forearm.L',-21*guard-9*load-20*turn,-9*rise);
  rotate('hand.L',9*load+10*turn-6*finish);
  const drag=pulse(870,1085,1174,1385);
  rotate('tabard',-9*guard-12*turn,6*load-12*cross+13*rise-24*drag,6*finish);
  rotate('cape.01',-.82*lean-9*drag,-.79*twist-25*drag,10*drag-5*cross);
  rotate('cape.02',-6*cross-14*drag,9*rise-22*drag,12*drag-6*follow);
  rotate('cape.03',6*low-9*drag,-17*drag+8*follow,8*drag);
  rotate('ponytail',-8*rise-11*drag,-.45*yaw-30*drag,9*follow);
  // Turn around the supporting foot rather than spinning the model around
  // the scene origin. Never move the player's collision point or aim.
  if(spin>0&&spin<2*Math.PI){
   const anchor=new Vector3(.12,0,0);
   pelvis.position.add(anchor).sub(anchor.applyQuaternion(pivot));
   pelvis.quaternion.premultiply(pivot);
  }
 };
}
