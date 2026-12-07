import {expeditionPadSites} from './expedition-pad-sites.mjs';
const labels=['ทางฝั่งตะวันตกเฉียงเหนือ','ทางฝั่งเหนือ','ทางฝั่งตะวันออกเฉียงเหนือ','ทางฝั่งตะวันตกเฉียงใต้','ทางฝั่งใต้','ทางฝั่งตะวันออกเฉียงใต้'];
const images=['dormant','active'].map(s=>{const img=new Image();img.src=new URL('../../outputs/dungeon-layout-design-20261125/mine-scene/warp-pad-'+s+'.webp',import.meta.url);return img});
export function expeditionTravel(map,nav,{known=[],activate,warp}){
 const pads=expeditionPadSites(map,nav),seen=new Set(known),menu=document.getElementById('warpStops');
 let pending=false,retryAt=0;
 function buttons(){
  menu.replaceChildren();
  for(const p of pads)if(seen.has(p.id)){
   const button=document.createElement('button');button.textContent=labels[p.id];
   button.onclick=()=>warp(p);menu.append(button);
  }
 }
 buttons();
 return {restore(ids){if(ids?.some(id=>!seen.has(id))){ids.forEach(id=>seen.add(id));buttons()}},
  step(pos){
   if(pending||performance.now()<retryAt)return;
   const pad=pads.find(p=>!seen.has(p.id)&&nav.distance(pos,p)<=58);if(!pad)return;
   pending=true;
   Promise.resolve().then(()=>activate(pad)).then(ok=>{if(ok){seen.add(pad.id);buttons()}}).catch(()=>{}).finally(()=>{pending=false;retryAt=performance.now()+800});
  },
  draw(c,project,scale){
   for(const p of pads){const image=images[Number(seen.has(p.id))];if(!image.naturalWidth)continue;
    const q=project(p);c.drawImage(image,q.x-56*scale,q.y-29*scale,112*scale,58*scale);}
  }};
}
