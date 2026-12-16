import {panelPainter} from './arm-fit.mjs';
import {archerySeams} from './archery-seams.mjs';
import {gunnerIslands} from './gunner-islands.mjs';
import {islands} from './axe-islands.mjs';
import {hammerProfile} from './hammer-pose.mjs';
import {cuff} from './sniper-cuff.mjs';
// Work on a copy of each surface. A UV seam may have multiple vertices at
// the same point, so classify from bind coordinates and weights, not UVs.
const smooth=x=>x<0?0:x>=1?1:x*x*(3-2*x);
export function separateSleeves(mesh,key,Vector3,previousPose=false,keepOldStrings=false,baselinePanels=false){
 const src=mesh.geometry, {position,skinWeight:w,skinIndex:j}=src.attributes;
 if(!src.index||!position||!w||!j||!mesh.skeleton||src.groups.length>1)return;
 const names=mesh.skeleton.bones.map(b=>b.name.replaceAll('.',''));
 const ids=['L','R'].map(side=>['upper_arm','forearm','hand'].map(k=>names.indexOf(k+side)));
 if(ids.flat().includes(-1)||!names.includes('pelvis'))return;
 const bones=mesh.skeleton.boneInverses.map(m=>new Vector3().setFromMatrixPosition(m.clone().invert()));
 const geo=src.clone(),weights=geo.attributes.skinWeight,indices=geo.attributes.skinIndex;
 // Preserve the re-rigged right sleeve on the Blender export, while keeping
 // the normal attack seam on the left. The legacy wrist was at z=.13.
 const tailoredRight=key==='warlock-male'&&bones[ids[1][2]].z>.30;
 const p=new Vector3(),n=position.count,region=new Int8Array(n),height=new Float32Array(n);
 const axe=!previousPose&&key.startsWith('gladiator-')?armIsland(src,key,false):null;
 const shield=axe?armIsland(src,key,true):null;
 const masks=!previousPose&&islands[key]?.[0]===n?islands[key].slice(1).map(v=>atob(v)):null;
 const outfit=!previousPose&&gunnerIslands[key]?.[0]===n?atob(gunnerIslands[key][1]):null;
 const rigidShield=key.startsWith('paladin-')||key==='templar-female';
 const stiffArm=/^(kensei|sbwar|shogun|sbsummon)-male$/.test(key);
 const hammer=previousPose?null:hammerProfile(key);
 const gripSide=hammer?.left?0:1;
 const upperSeam=hammer?bones[ids[gripSide][0]].y-.108:1.32;
 const rigidHammer=/^(mastersmith|mechanic|biochem)-male$/.test(key);
 const stiffGrip=stiffArm||key==='shogun-female'||key==='sbsummon-female';
 const minstrels=!previousPose&&/^(bard|maestro|dirge)-/.test(key);
 const bardMale=!previousPose&&key==='bard-male'&&n===30881;
 const rangerHand=!previousPose&&key==='ranger-female'&&n===533;
 const sniperMale=!previousPose&&key==='sniper-male';
 const isBow=/^(archer|ranger|sniper|wildlord)-/.test(key);
 const branch=!previousPose&&n>3000&&(isBow||minstrels);
 const echoes=branch?duplicateSurface(src,key):null;
 // Both base archers have a straight, baked string. Replace its thin strips
 // with the moving string during the attack, leaving the grip and tips intact.
 const string=key==='archer-female'&&n===31461||key==='archer-male'&&n===29874?new Uint8Array(n):null;
 const limb=new Int8Array(names.length);
 ids.forEach((list,i)=>list.forEach(k=>limb[k]=i+1));
 const paint=!baselinePanels&&!previousPose&&panelPainter(key,geo,names,ids,bones,region);
 let edits=0;
 for(let i=0;i<n;i++){
  p.fromBufferAttribute(position,i).applyMatrix4(mesh.bindMatrix);
  height[i]=p.y;
  if(paint&&paint(i,p)){edits++;continue;}
  if(tailoredRight&&p.x<0)continue;
  if(rangerHand){
   // The secondary glove mesh is a whole arm, originally assigned
   // to just one joint. Bring the loose cuff onto the wrist path.
   const bend=smooth((1.37-p.y)/.184),grip=smooth((1.11-p.y)/.137);
   const slide=smooth((1.31-p.y)/.39);
   geo.attributes.position.setXYZ(i,p.x-.042*slide,p.y+.025*slide,p.z-.183*slide);
   indices.setXYZW(i,...ids[1],0);
   weights.setXYZW(i,1-bend,bend*(1-grip),bend*grip,0);
   region[i]=2;edits++;continue;
  }
  if(outfit){
   const part=(outfit.charCodeAt(i>>2)>>(2*(i&3)))&3;
   if(part===3){
    // The sculpted two-hand group originally used only the chest.
    // A common pivot keeps the hands locked while the sleeves follow
    // progressively less of the motion approaching each shoulder.
    const high=smooth((1.54-p.y)/.29);
    const front=smooth((p.z-.045)/.17);
    const torso=smooth((Math.abs(p.x)-.13)/.15);
    const move=Math.max(front,high*(.22+.52*torso)*smooth((p.z+.17)/.20));
    region[i]=2;
    indices.setXYZW(i,names.indexOf('chest'),ids[1][2],0,0);
    weights.setXYZW(i,1-move,move,0,0);edits++;continue;
   }
   if(part===1||part===2){
    const [upper,lower,hand]=ids[part-1];
    const bend=smooth((bones[lower].y+.103-p.y)/.183);
    const grip=smooth((bones[hand].y+.084-p.y)/.108);
    indices.setXYZW(i,upper,lower,hand,0);
    weights.setXYZW(i,(1-grip)*(1-bend),(1-grip)*bend,grip,0);
    region[i]=part;edits++;continue;
   }
  }
  if((outfit||masks)&&p.y<1.395){
   const side=outfit?-1:masks.findIndex(bits=>bits.charCodeAt(i>>3)&(1<<(i&7)));
   if(side>=0){
    const [upper,lower,hand]=ids[side];
    // The axe, including its socket, follows the wrist as a rigid piece.
    // The elbow bends through a short blend band, independent of the skirt.
    const bend=smooth((bones[lower].y+.093-p.y)/.18);
    const grip=side===0&&key==='eternal-female'&&p.x>.49?0:side===0&&rigidShield?1:smooth((bones[hand].y+.089-p.y)/.115);
    indices.setXYZW(i,upper,lower,hand,0);
    weights.setXYZW(i,(1-grip)*(1-bend),(1-grip)*bend,grip,0);
    region[i]=side+1;edits++;continue;
   }
   if(p.y<1.35){
    let keep=0;
    for(let k=0;k<4;k++)if(!limb[j.getComponent(i,k)])keep+=w.getComponent(i,k);
    if(keep<.99999){
     if(keep>.05){
      for(let k=0;k<4;k++)weights.setComponent(i,k,limb[j.getComponent(i,k)]?0:w.getComponent(i,k)/keep);
     }else{
      const back=p.z<-.11||p.y<.93&&Math.abs(p.x)>.37;
      const a=back?'cape01':p.y>1.08?'chest':'pelvis';
      const b=back?'cape02':p.y>1.08?'pelvis':p.x<0?'thighR':'thighL';
      const blend=smooth(((back?1.32:p.y>1.08?1.35:1.08)-p.y)/(back ? .68 : .27));
      indices.setXYZW(i,names.indexOf(a),names.indexOf(b),0,0);
      weights.setXYZW(i,1-blend,blend,0,0);
     }
     edits++;continue;
    }
   }
  }
  // The inner cog is a separate island that was attached to the thigh.
  if(hammer&&key==='mechanic-female'&&p.x<-.33&&p.x>-.42&&p.z>.34&&p.y>.52&&p.y<.70){
   region[i]=2;indices.setXYZW(i,ids[1][2],0,0,0);weights.setXYZW(i,1,0,0,0);edits++;continue;
  }
  // The two upright ornaments are separate connected surfaces above
  // the grip. Their back edges had been weighted to the collar.
  if(hammer&&p.y>1.34&&p.y<1.734&&(
   (key==='goldalch-female'&&p.x>=.332&&p.x<.586&&p.z>.105&&p.z<.342)||
   (key==='biochem-female'&&p.x>-.476&&p.x<-.231&&p.z>.202&&p.z<.434))){
   region[i]=gripSide+1;indices.setXYZW(i,ids[gripSide][2],0,0,0);weights.setXYZW(i,1,0,0,0);edits++;continue;
  }
  if(shield&&p.x>0&&p.y<1.51){
   const [upper,lower,hand]=ids[0];
   if(shield[i]){
    const plate=p.z+.65*p.x>(key==='gladiator-male'?.33:.38);
    const grip=plate?1:smooth((1.355-p.y)/.16);
    const bend=smooth((1.45-p.y)/.16);
    region[i]=1;
    indices.setXYZW(i,upper,lower,hand,0);
    weights.setXYZW(i,(1-bend)*(1-grip),bend*(1-grip),grip,0);
    edits++;continue;
   }
   if(p.y<1.40){
    let amount=0;
    for(let k=0;k<4;k++)if(limb[j.getComponent(i,k)]===1)amount+=w.getComponent(i,k);
    if(amount>0){
     if(amount<.99){
      for(let k=0;k<4;k++)weights.setComponent(i,k,limb[j.getComponent(i,k)]===1?0:w.getComponent(i,k)/(1-amount));
     }else{
      const cloth=p.y>1.28?'chest':p.y>1.065?'pelvis':'thighL';
      indices.setXYZW(i,names.indexOf(cloth),0,0,0);weights.setXYZW(i,1,0,0,0);
     }
     edits++;continue;
    }
   }
  }
  if(axe&&key==='gladiator-male'&&p.x<-.205&&p.y>1.32&&p.y<1.535&&p.z>-.215){
   // The back of the pauldron was skinned to the cape on this mesh.
   const shoulder=smooth((p.y-1.41)/.135),inside=smooth((p.x+.29)/.12);
   const blend=shoulder+(1-shoulder)*inside;
   indices.setXYZW(i,ids[1][0],names.indexOf('clavicleR'),0,0);
   weights.setXYZW(i,1-blend,blend,0,0);region[i]=2;edits++;continue;
  }
  if(axe&&p.x<0&&p.y<1.41){
   const [upper,lower,hand]=ids[1];
   if(axe[i]){
    region[i]=2;
    const male=key==='gladiator-male';
    // Include the shaft behind the fist, even where it touches the cape.
    const shaft=male ? p.y<1.143&&p.x>-.456&&p.z<-.061&&p.y<1.515+p.x
                     : p.y<1.26&&p.x>-.244&&p.z<.076;
    const wrist=smooth(((male?1.046:1.153)-p.y)/.087);
    const grip=shaft?1:male?wrist:Math.max(wrist,smooth((p.x+.313)/.069)*smooth((.15-p.z)/.065)*smooth((1.30-p.y)/.06));
    const bend=smooth((1.36-p.y)/.16);
    indices.setXYZW(i,upper,lower,hand,0);
    weights.setXYZW(i,(1-bend)*(1-grip),bend*(1-grip),grip,0);
    edits++;continue;
   }
   if(p.y<1.32){
    let keep=0;
    for(let k=0;k<4;k++)if(limb[j.getComponent(i,k)]!==2)keep+=w.getComponent(i,k);
    if(keep<.99999){
     if(keep>.01){
      for(let k=0;k<4;k++)weights.setComponent(i,k,limb[j.getComponent(i,k)]===2?0:w.getComponent(i,k)/keep);
     }else{
      const cloth=p.z<-.18?'cape01':p.y>1.06?'pelvis':'thighR';
      indices.setXYZW(i,names.indexOf(cloth),0,0,0);weights.setXYZW(i,1,0,0,0);
     }
     edits++;continue;
    }
   }
  }
  if(sniperMale&&p.x>.358&&p.z>.058&&p.y>1.025){
   indices.setXYZW(i,ids[0][2],0,0,0);weights.setXYZW(i,1,0,0,0);
   region[i]=1;edits++;continue;
  }
  const mass=[0,0,0];
  for(let k=0;k<4;k++)mass[limb[j.getComponent(i,k)]]+=w.getComponent(i,k);
  const side=mass[1]>mass[2]?0:1,amount=mass[side+1];
  if(amount<.001)continue;
  const [a,b,c]=ids[side],elbow=bones[b],hand=bones[c];
  if(string&&!side&&amount>.97){
   const {x,y,z}=p;
   const near=(cx,cz)=>Math.hypot(x-cx,z-cz)<.033;
   string[i]=key==='archer-female'
    ?(y>.47&&y<1.02&&near(.238*y+.022,.142*y-.064))||(y>1.1&&y<1.6&&near(.238*y+.013,.205*y-.098))
    :(y>.34&&y<.95&&near(.084*y+.26,.186*y+.037))||(y>1.075&&y<1.68&&Math.hypot(x-(.077*y+.261),z-(.166*y+.047))<.041);
  }
  const arm=amount>=.50;
  if(arm)region[i]=side+1;
  const put=(k,l,t)=>{
   indices.setXYZW(i,k,l,0,0);weights.setXYZW(i,1-t,t,0,0);edits++;
  };
  if(minstrels||sniperMale){
   const {x,y,z}=p;
   const strip=sniperMale&&!side&&y<.8||
    key==='maestro-female'&&!side&&(y<.50||y<.76&&x>.63)||
    key==='bard-female'&&!side&&z<.105&&y<.795;
   if(strip){
    // Long strips of robe beneath the left cuff were skinned to the wrist.
    region[i]=0;put(names.indexOf('pelvis'),names.indexOf('cape02'),smooth((.88-y)/.51));
    continue;
   }
   if(arm){
    const bend=smooth((elbow.y+.095-y)/.18);
    let wrist=smooth((hand.y+.074-y)/.112);
    if(!side){
     // The sculpted decorations share the hand transform even where they
     // extend above the elbow or cross the midline of the costume.
     const rigid=sniperMale?x>.40||z>.144&&y>1.2||y<1.09:
      key==='bard-female'?x>.436||z>.227||y<1.025:
      key==='bard-male'?x>.448||z>.252||y<.995:
      key==='maestro-female'?x>.46||z>.296||y<.958&&z>.178:
      key==='maestro-male'?x>.522||z>.277||y<.87&&z>.162:
      key==='dirge-female'?x>.406||z>.31||y<.966&&z>.21:
      x>.465||z>.281||y<1.06&&z>.154;
     if(rigid){region[i]=1;put(c,c,0);continue;}
    }
    if(y<elbow.y+.10){
     region[i]=side+1;
     indices.setXYZW(i,a,b,c,0);
     weights.setXYZW(i,(1-bend)*(1-wrist),bend*(1-wrist),wrist,0);
     edits++;continue;
    }
   }
  }
  const working=hammer&&side===gripSide;
  const band=working?smooth((upperSeam+.085-p.y)/.10):smooth((elbow.y+.11-p.y)/.15);

  // Rigid prop boundaries are separate from the fabric. On the two
  // bent-arm rigs, proximity weighting reached across to the collar.
  if(working&&key==='blacksmith-female'&&p.x<-.50&&p.y<1.09&&p.z>.04){
   region[i]=2;put(c,c,0);continue;
  }
  if(working&&p.y>1.38&&hand.y>1.2){
   const tool=key==='goldalch-female'?p.x>.316&&p.z>.094:p.z>.175&&p.x<-.19;
   if(tool&&j.getX(i)===c){region[i]=side+1;put(c,c,0);continue;}
   if(!tool){
    let keep=0;
    for(let k=0;k<4;k++)if(j.getComponent(i,k)!==c)keep+=w.getComponent(i,k);
    if(keep<.9999){
     if(keep<.01)put(a,a,0);
     else for(let k=0;k<4;k++)weights.setComponent(i,k,j.getComponent(i,k)===c?0:w.getComponent(i,k)/keep);
     edits++;continue;
    }
   }
  }
  if(working&&p.y<upperSeam&&arm&&w.getX(i)<.9999){
   // Cloth behind the elbow and on the inside of the waist stays with
   // the body. Keep actual gloves, rigid tools and the outer sleeve.
   const behind=p.z<elbow.z-.16&&p.y<elbow.y+.075;
   const inside=Math.abs(p.x)<Math.abs(elbow.x)*.58&&p.z<elbow.z+.06;
   if((behind||inside)&&p.y<1.32&&amount<.86){
    region[i]=0;
    put(names.indexOf('spine'),names.indexOf('pelvis'),smooth((1.28-p.y)/.26));
    continue;
   }
  }
  if(working&&rigidHammer&&arm){
   const bend=smooth((elbow.y+.092-p.y)/.18);
   if(p.y<hand.y+.065)put(b,c,smooth((hand.y+.065-p.y)/.095));
   else if(bend>0)put(a,b,bend);
   if(bend>0)continue;
  }
  if(!previousPose&&stiffGrip&&side===1&&arm){
   // Some sword meshes are rigid from shoulder to tip. Give the elbow
   // and wrist independent bends while keeping the blade on the grip.
   if(p.y<hand.y+.075){
    put(b,c,smooth((hand.y+.075-p.y)/.105));continue;
   }
   if(stiffArm&&p.y<elbow.y+.095){
    put(a,b,smooth((elbow.y+.095-p.y)/.175));continue;
   }
  }
  // These meshes were baked to a single arm segment, including the grip.
  if(key==='sniper-female'&&!side&&n===28173&&!cuff.has(i)&&w.getX(i)>.999&&j.getX(i)===b){
   put(c,c,0);continue;
  }
  if(key==='wildlord-male'&&arm){
   if(!side&&(p.z>.305||p.y<.92||p.x>.48||(p.x<.20&&p.y<1.10))){put(c,c,0);continue;}
   const bend=smooth((elbow.y+.09-p.y)/.18);
   if(bend<1)put(a,b,bend);
   else put(b,c,smooth((hand.y+.07-p.y)/.14));
   continue;
  }
  if(!band||amount>=.9999)continue;
  // Below the elbow keep only the weights of this side of the seam.
  // Above it, preserve the original shoulder and armpit blending.
  const keep=arm?amount:1-amount;
  const t=band*(isBow||working?1:.97);
  for(let k=0;k<4;k++){
   const member=limb[j.getComponent(i,k)]===side+1;
   weights.setComponent(i,k,w.getComponent(i,k)*(1-t+(member===arm?t/keep:0)));
  }
  edits++;
 }
 // Duplicate boundary vertices instead of stretching a shared vertex between
 // the robe and the moving cuff. Keep the surface, UVs and all original faces.
 const f=src.index.array,duplicates=[],remap=new Map();
 const out=Array.from(f);
 for(let i=0;i<f.length;i+=3){
  const a=f[i],b=f[i+1],c=f[i+2];
  if(echoes?.[a]){out[i+1]=out[i+2]=a;continue;}
  // The male cape and the end of the grip share a few bridging faces.
  // Open that contact seam without dragging either surface along with it.
  if(axe&&key==='gladiator-male'&&Math.max(height[a],height[b],height[c])<1.22
   &&(axe[a]+axe[b]+axe[c])%3!==0){
   out[i+1]=out[i+2]=a;continue;
  }
  if(string&&string[a]+string[b]+string[c]>=2){
   out[i+1]=out[i+2]=a;
   continue;
  }
  if(region[a]===region[b]&&region[b]===region[c])continue;
  const moving=hammer&&(region[a]===gripSide+1||region[b]===gripSide+1||region[c]===gripSide+1);
  if(Math.max(height[a],height[b],height[c])>=(key==='ronin-male'&&paint?1.225:(outfit||masks||branch)?1.37:moving?upperSeam:1.32))continue;
  const side=region[a]===region[b]?region[a]:region[c];
  for(let k=i;k<i+3;k++){
   const v=f[k];
   if(region[v]===side)continue;
   const id=v*3+side;
   if(!remap.has(id)){
    const neighbor=[a,b,c].find(j=>region[j]===side);
    remap.set(id,n+duplicates.length);
    duplicates.push([v,neighbor]);
   }
   out[k]=remap.get(id);
  }
 }
 // Two sculpts lack the lower part of their decorative arc.
 // Reflect the matching upper decoration in bind space, reusing its UVs.
 const reflected=new Map();
 const mirrorAxis=bardMale?new Vector3(.34,.86,.4).normalize():new Vector3(0,1,0);
 const centre=bardMale?new Vector3(.488,1.015,.308):new Vector3(0,1.0375,0);
 if(sniperMale&&n===28365||bardMale){
  const inside=v=>bardMale?position.getX(v)>.438&&position.getZ(v)>.297&&height[v]>.986:
   position.getX(v)>.358&&position.getZ(v)>.058&&height[v]>1.024;
  const copy=v=>{
   if(!reflected.has(v)){
    reflected.set(v,n+duplicates.length);
    duplicates.push([v,v]);
   }
   return reflected.get(v);
  };
  for(let i=0;i<f.length;i+=3){
   const a=f[i],b=f[i+1],c=f[i+2];
   if(inside(a)&&inside(b)&&inside(c))out.push(copy(a),copy(c),copy(b));
  }
 }
 if(duplicates.length){
  for(const [name,attr] of Object.entries(geo.attributes)){
   const stride=attr.itemSize;
   const data=new attr.array.constructor((n+duplicates.length)*stride);
   data.set(attr.array);
   const skin=name==='skinWeight'||name==='skinIndex';
   duplicates.forEach(([v,neighbor],i)=>{
    const start=(skin?neighbor:v)*stride;
    data.set(attr.array.subarray(start,start+stride),(n+i)*stride);
   });
   geo.setAttribute(name,new attr.constructor(data,stride,attr.normalized));
  }
 }
 if(reflected.size){
  const {position:p,normal}=geo.attributes;
  for(const [v,j] of reflected){
   const projected=new Vector3().fromBufferAttribute(p,v).sub(centre).reflect(mirrorAxis).add(centre);
   const direction=new Vector3().fromBufferAttribute(normal,v).reflect(mirrorAxis);
   p.setXYZ(j,projected.x,projected.y,projected.z);
   normal.setXYZ(j,direction.x,direction.y,direction.z);
   geo.attributes.skinIndex.setXYZW(v,ids[0][2],0,0,0);geo.attributes.skinWeight.setXYZW(v,1,0,0,0);
   geo.attributes.skinIndex.setXYZW(j,ids[0][2],0,0,0);geo.attributes.skinWeight.setXYZW(j,1,0,0,0);
  }
  geo.computeBoundingBox();geo.computeBoundingSphere();
 }
 if(duplicates.length||string||axe||echoes)geo.setIndex(out);
 const strip=!previousPose&&!keepOldStrings&&archerySeams[key]?.[n];
 if(!edits&&!duplicates.length&&!strip)return;
 if(axe||masks||outfit||branch||paint){
  softenShoulder(geo,ids[1],(branch||masks||outfit)?1.387:1.425,1);
  softenShoulder(geo,ids[0],(branch||masks||outfit)?1.395:1.436,0);
 }
 if(paint){
  if(key==='ronin-male'||key==='ranger-male'){
   softenShoulder(geo,ids[1],1.18,1);
   softenShoulder(geo,ids[1],1.294,1);
  }
  if(key==='biochem-male'||key==='dirge-male'){
   softenShoulder(geo,ids[0],1.15,0);
   softenShoulder(geo,ids[0],1.25,0);
  }
  if(key==='ranger-male')softenShoulder(geo,ids[0],1.325,0);
  if(key==='mechanic-male'||key==='goldalch-female'){
   geo.computeBoundingBox();geo.computeBoundingSphere();
  }
 }
 if(hammer)softenShoulder(geo,ids[gripSide],upperSeam,gripSide);
 // Mask only the old baked strips on the cloned surface. Preserve draw
 // groups, UVs and face order, including the mirrored garment patches.
 if(strip){
  const idx=geo.index.array;
  for(const face of strip)idx[face*3+1]=idx[face*3+2]=idx[face*3];
 }
 return geo;
}

// Blend across actual neighbouring shoulder faces after opening the seam.
// Never smooth across air, the newly split cuff or the rigid grip.
function softenShoulder(geo,[upper,lower,hand],seam,side){
 const {position:p,skinWeight:w,skinIndex:j}=geo.attributes;
 const index=geo.index.array,links=new Map();
 const active=new Uint8Array(p.count);
 for(let v=0;v<p.count;v++){
  if(p.getY(v)<seam-.05||p.getY(v)>seam+.18||p.getX(v)*(side?-1:1)<.09)continue;
  if(j.getX(v)===hand)continue;
  for(let k=0;k<4;k++){
   const id=j.getComponent(v,k);
   if((id===upper||id===lower)&&w.getComponent(v,k)>.001)active[v]=1;
  }
 }
 for(let i=0;i<index.length;i+=3){
  const a=index[i],b=index[i+1],c=index[i+2];
  if(!(active[a]||active[b]||active[c]))continue;
  for(const v of [a,b,c]){
   if(!active[v])continue;
   if(!links.has(v))links.set(v,new Set());
   const neighbors=links.get(v);
   for(const u of [a,b,c])if(u!==v&&j.getX(u)!==hand)neighbors.add(u);
  }
 }
 for(let pass=0;pass<4;pass++){
  const changed=[];
  for(const [v,neighbors] of links){
   if(!neighbors.size)continue;
   const group=new Map();
   const add=(u,factor)=>{
    for(let k=0;k<4;k++){
     const id=j.getComponent(u,k);
     group.set(id,(group.get(id)||0)+factor*w.getComponent(u,k));
    }
   };
   add(v,.55);
   for(const u of neighbors)add(u,.45/neighbors.size);
   const top=[...group].sort((a,b)=>b[1]-a[1]).slice(0,4);
   const sum=top.reduce((a,b)=>a+b[1],0);
   changed.push([v,top,sum]);
  }
  for(const [v,top,sum] of changed){
   for(let k=0;k<4;k++){
    j.setComponent(v,k,top[k]?.[0]||0);
    w.setComponent(v,k,(top[k]?.[1]||0)/sum);
   }
  }
 }
}

// Flood from the outer edge of the axe, welding UV seams only for the
// connectivity test. Exclude the shoulder and the male cape/haft junction.
function armIsland(src,key,shield){
 const p=src.attributes.position, f=src.index.array, male=key==='gladiator-male';
 const parent=new Int32Array(p.count).fill(-1),points=new Map();
 const root=i=>{while(parent[i]!==i)i=parent[i]=parent[parent[i]];return i;};
 let seed=-1;
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
  if(shield){
   if(x<=.07||y>=1.51||(y>=1.32&&x<=.29&&z<=.255))continue;
  }else{
   if(x>=0||y>=1.41)continue;
   if(male&&(z<=-.206||x>=(y>1.25?-.248:-.295)||(x>=-.39&&y<=.99)))continue;
  }
  const key=x+','+y+','+z;
  parent[i]=points.get(key)??i;
  points.set(key,i);
  if(seed<0||(shield?x+z>p.getX(seed)+p.getZ(seed):x<p.getX(seed)))seed=i;
 }
 if(seed<0)return null;
 for(let i=0;i<f.length;i+=3)for(let k=0;k<3;k++){
  const a=f[i+k],b=f[i+(k+1)%3];
  if(parent[a]>=0&&parent[b]>=0)parent[root(a)]=root(b);
 }
 const id=root(seed);
 return Uint8Array.from(parent,v=>v>=0&&root(v)===id);
}


// Some GLBs retain parts of the original scenery on the body mesh in
// addition to the moving copy. Drop only those disconnected duplicates.
function duplicateSurface(src,key){
 const p=src.attributes.position, f=src.index.array;
 const seeds=key==='sniper-female'&&p.count===28173?[7431]:
  key==='ranger-female'&&p.count===22620?[6806,5229,5243,6475]:null;
 if(!seeds)return null;
 const parent=new Int32Array(p.count),points=new Map();
 const root=i=>{while(parent[i]!==i)i=parent[i]=parent[parent[i]];return i;};
 for(let i=0;i<p.count;i++){
  const v=[p.getX(i),p.getY(i),p.getZ(i)].map(n=>Math.round(n*1e5)).join(',');
  parent[i]=points.get(v)??i;points.set(v,i);
 }
 for(let i=0;i<f.length;i+=3){
  parent[root(f[i+1])]=root(f[i]);parent[root(f[i+2])]=root(f[i]);
 }
 const remove=new Set(seeds.map(root));
 const mask=Uint8Array.from(parent,i=>remove.has(root(i))?1:0);
 return mask.reduce((a,b)=>a+b,0)<400?mask:null;
}