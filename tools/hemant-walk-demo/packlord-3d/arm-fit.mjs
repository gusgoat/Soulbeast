import {panels} from './arm-panels.mjs';
export const hasArmPanels=key=>Object.hasOwn(panels,key);
const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t);

// All offsets and skinning are applied to the private geometry clone.
// The same selections are used for every clip and do not depend on time.
export function panelPainter(key,geo,names,ids,bones,region){
 const panel=panels[key];
 if(!panel||panel[0]!==region.length)return;
 const [,sign,offset,data]=panel,runs=atob(data),side=sign===1?0:1;
 const mask=new Uint8Array(Math.ceil(region.length/2));
 let start=offset;
 for(let j=0;j<runs.length;j+=2){
  const end=start+runs.charCodeAt(j);
  mask.fill(runs.charCodeAt(j+1),start,end);
  start=end;
 }
 const [upper,fore,hand]=ids[side];
 const chest=names.indexOf('chest'),hip=names.indexOf('pelvis');
 const shoulder=names.indexOf(side?'clavicleR':'clavicleL');
 const {position,skinIndex,skinWeight}=geo.attributes;
 const elbow=bones[fore],palm=bones[hand];
 const raised=palm.y>elbow.y-.08;
 return (i,p)=>{
  const tag=mask[i>>1]>>(i&1?0:4)&15;
  if(!tag)return false;
  const {x,y,z}=p;
  function blend(a,b,c,u,v){
   skinIndex.setXYZW(i,a,b,c,0);
   skinWeight.setXYZW(i,(1-u)*(1-v),u*(1-v),v,0);
  }
  if(tag===2){
   blend(chest,hip,hip,smooth((1.34-y)/.37),0);
   return true;
  }
  region[i]=side+1;
  if(tag===6){
   if(key==='mechanic-male')position.setXYZ(i,x+.054,y+.048,z-.054);
   if(key==='goldalch-female')position.setXYZ(i,x+.043,y+.163,z-.055);
  }
  if(tag===3||tag===6){
   blend(hand,hand,hand,0,0);
   return true;
  }
  if(key==='ronin-male'&&y>1.10&&tag!==2){
   const inward=smooth((z-.012)/.18);
   const lift=smooth((1.48-y)/.25);
   const reach=smooth((1.318-y)/.249);
   blend(shoulder,upper,fore,lift*(.25+.75*inward),inward*reach);
   return true;
  }
  if(tag===7){
   // Keep the fur and cloak on the shoulder as the elbow comes forward.
   const share=smooth((sign*x-.14)/.25)*smooth((y-.94)/.41);
   blend(chest,shoulder,upper,.56,share*.31);
   region[i]=0;
   return true;
  }
  const cuff=tag===4,tail=tag===5;
  const bend=raised?smooth((z-elbow.z+.07)/.17):smooth((elbow.y+.106-y)/.196);
  const wrist=raised?smooth((z-palm.z+.092)/.102):smooth((palm.y+.076-y)/.114);
  if(tail){
   // Trailing ribbons start on the cuff, not at the hips.
   const end=key==='ninja-male'?.42:key==='dirge-male'?.18:.88;
   blend(upper,fore,hand,1,end);
  }else if(y>1.35&&!raised){
   blend(upper,fore,shoulder,bend,smooth((y-1.35)/.17)*.78);
  }else{
   blend(upper,fore,hand,cuff?.18+.77*bend:bend,cuff?wrist*.09:wrist);
  }
  return true;
 };
}