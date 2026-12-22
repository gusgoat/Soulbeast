(function(g){'use strict';
const voiceSource=g.document?.currentScript&&new URL('../../client/game-system-voices.mjs?v=1',g.document.currentScript.src);
if(voiceSource)void import(voiceSource.href).catch(()=>{});
function questVoice(clip){g.SoulbeastGameVoice?.play('game-voice/'+clip);}
function state(p){
 const s=p.worldQuests||(p.worldQuests={version:1});
 s.accepted||={};s.completed||={};if(!Array.isArray(s.events))s.events=[];
 return s;
}
function countryOf(place){return /(?:^|:)(blue|green|red)(?:-|:|$)/.exec(String(place||''))?.[1]||null}
function objectiveCountry(q,o){return o.country||countryOf(o.place)||(o.zone!=null?(Number(o.zone)===7?q.country:({1:'green',2:'blue',3:'red',4:'red',5:'green',6:'blue',8:'green'})[o.zone]):null)}
function prerequisites(p,q){const s=state(p);return (!q.requires||!!s.completed[q.requires])&&(!q.promotion||(p.country===q.country&&(q.promotion!==40||!!s.completed[q.country+'-capital:promotion25'])))}
function available(p,q){const s=state(p);return p.lv>=q.level&&!s.accepted[q.id]&&!s.completed[q.id]&&prerequisites(p,q)}
function blockedReason(p,q){if(p.lv<q.level)return 'ต้องการเลเวล '+q.level;if(q.promotion&&p.country!==q.country)return 'รับบททดสอบเลื่อนอาชีพที่เมืองหลวงประเทศของตน';if(q.promotion===40&&!state(p).completed[q.country+'-capital:promotion25'])return 'ต้องส่งบททดสอบเลื่อนอาชีพระดับ 25 ก่อน';return 'ต้องจบภารกิจก่อนหน้า'}
function selectedRoute(p,q){const a=state(p).accepted[q.id],id=a?.choice||state(p).outcomes?.[q.id]?.choice;return q.choices?.find(c=>c.id===id)}
function steps(p,q){return selectedRoute(p,q)?.steps||q.steps}
function validRoute(p,q){return !q.choices||!!selectedRoute(p,q)}
function accept(p,q,choice){
 if(!available(p,q))return false;const c=q.choices?.find(c=>c.id===choice);
 if(q.choices&&!c)return false;const cost=c?.cost||0;
 if(!Number.isFinite(cost)||cost<0||(p.gold||0)<cost)return false;
 p.gold=(p.gold||0)-cost;state(p).accepted[q.id]={step:0,count:0,choice:c?.id};questVoice('quest-accepted');return true;
}
function isTracking(p,q){
 const s=state(p);
 return s.tracked===q.id&&!!s.accepted[q.id]&&!s.completed[q.id];
}
function toggleTracking(p,q){
 const s=state(p);
 if(!s.accepted[q.id]||s.completed[q.id])return false;
 if(isTracking(p,q))delete s.tracked;
 else s.tracked=q.id;
 return true;
}
function current(p,q){
 const s=state(p),a=s.accepted[q.id];
 if(!a||s.completed[q.id]||!validRoute(p,q)||!prerequisites(p,q)||!Number.isInteger(a.step)||a.step<0)return null;
 const o=steps(p,q)[a.step];return o?{a,o}:null;
}
function trackedDestination(p,q){
 if(!p||!q||!isTracking(p,q)||!validRoute(p,q)||!prerequisites(p,q))return null;
 const route=steps(p,q),step=state(p).accepted[q.id].step;
 if(!Number.isInteger(step)||step<0||step>route.length)return null;
 const o=route[step];
 const ref={questId:q.id,step,type:o?.type||'return',target:o?o.target:q.npc,kind:o?.kind};
 if(!o)return {...ref,country:countryOf(q.place)||q.country,place:q.place};
 if(o.type==='dungeonBoss')return {...ref,country:'red',place:'seven-floor-dungeon'};
 const flexible=['captureVillage','defend','captureRare'].includes(o.type);
 const country=objectiveCountry(q,o)||(flexible&&p.country)||q.country||countryOf(q.place);
 return {...ref,country,place:o.place,zone:o.zone,flexible,onCountryMap:flexible||o.type==='defeat'||o.type==='chest'};
}
// Pixel coordinates after map projection. Keep the full marker inside the visible inset,
// even on zoomed minimaps. Clamp along the ray from the player, never per axis.
function drawRoute(ctx,x,y,px,py,{cx=ctx.canvas.width/2,cy=ctx.canvas.height/2,radius=Math.min(cx,cy),rect,via=false,scale=1,edgeOnly=false}={}){
 if(![x,y,px,py].every(Number.isFinite))return;
 const size=Math.max(.45,scale),pad=13*size+1;
 const dx=x-px,dy=y-py,d=Math.hypot(dx,dy);
 let ox=px,oy=py,t=1;
 if(rect){
  const l=rect.left+pad,r=rect.right-pad,top=rect.top+pad,b=rect.bottom-pad;
  if(l>r||top>b)return;
  ox=Math.max(l,Math.min(r,px));oy=Math.max(top,Math.min(b,py));
  if(x>r||x<l)t=Math.min(t,((x>r?r:l)-ox)/(x-ox));
  if(y>b||y<top)t=Math.min(t,((y>b?b:top)-oy)/(y-oy));
 }else{
  const r=Math.max(1,radius-pad);
  if(Math.hypot(x-cx,y-cy)>r){
   if(Math.hypot(ox-cx,oy-cy)>=r){ox=cx;oy=cy}
   const vx=x-ox,vy=y-oy,a=vx*vx+vy*vy,b=(ox-cx)*vx+(oy-cy)*vy;
   t=(Math.sqrt(Math.max(0,b*b+a*(r*r-(ox-cx)**2-(oy-cy)**2)))-b)/a;
  }
 }
 const off=t<1;
 if(!off&&edgeOnly)return;
 const mx=ox+(x-ox)*t,my=oy+(y-oy)*t;
 ctx.save();
 ctx.lineJoin=ctx.lineCap='round';
 ctx.strokeStyle='#301b09';ctx.fillStyle='#ffdf28';
 if(!off){
  const r=8*size;
  ctx.beginPath();ctx.moveTo(x-r,y-r);ctx.lineTo(x+r,y+r);ctx.moveTo(x+r,y-r);ctx.lineTo(x-r,y+r);
  ctx.lineWidth=7*size;ctx.stroke();ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=3.8*size;ctx.stroke();
 }
 if(off||(via&&d>=43*size)){
  const offset=off?0:Math.min(30*size,d/2);
  ctx.translate(mx-offset*dx/(d||1),my-offset*dy/(d||1));
  ctx.rotate(Math.atan2(dy,dx));ctx.scale(size,size);
  ctx.beginPath();ctx.moveTo(10,0);ctx.lineTo(-7,-8);ctx.lineTo(-4,0);ctx.lineTo(-7,8);ctx.closePath();
  ctx.strokeStyle='#301b09';ctx.lineWidth=4;ctx.stroke();ctx.fill();
 }
 ctx.restore();
}
function trackedBorder(destination,country,gates,player,distance){
 if(!destination?.country||destination.country===country)return null;
 return gates.reduce((best,gate)=>gate.targetCountry===destination.country&&(!best||distance(player,gate)<distance(player,best))?gate:best,null);
}
function needsTownExit(destination,town){
 return !!destination&&(destination.onCountryMap||destination.country!==countryOf(town)||
  (destination.place!=null&&destination.place!==town&&!destination.place.startsWith(town+':'))||destination.zone!=null);
}
function searchDepth(o){return o.depth|| (o.target==='moon-gem'?3:2)}
function matches(q,a,o,event){
 if(o.type!==event.type||event.questId!=null&&event.questId!==q.id)return false;
 if(['place','target','zone','kind'].some(k=>o[k]!=null&&String(o[k])!==String(event[k])))return false;
 const expected=objectiveCountry(q,o),country=event.country||countryOf(event.place);
 if(expected&&country!==expected)return false;
 if(o.type==='forestSearch'&&(event.questId!==q.id||event.objectiveStep!==a.step||!Number.isFinite(event.depth)||event.depth<searchDepth(o)))return false;
 return true;
}
function searchObjectives(p,quests,context){return quests.flatMap(q=>{const c=current(p,q);if(!c||c.o.type!=='forestSearch')return [];const event={...context,type:'forestSearch',target:c.o.target,questId:q.id,objectiveStep:c.a.step};return matches(q,c.a,c.o,event)?[{quest:q,objective:c.o,questId:q.id,objectiveStep:c.a.step}]:[]})}
function emit(p,quests,event){
 const s=state(p);if(!event?.id||s.events.includes(event.id))return false;
 const amount=event.count==null?1:Number(event.count);if(!Number.isFinite(amount)||amount<=0||!Number.isInteger(amount))return false;
 s.events.push(event.id);if(s.events.length>500)s.events.shift();let changed=false;
 for(const q of quests){const c=current(p,q);if(!c||!matches(q,c.a,c.o,event))continue;
 const {a,o}=c;a.count=(Number.isInteger(a.count)&&a.count>=0?a.count:0)+Math.min(10,amount);
 if(a.count>=(o.count||1)){a.step++;a.count=0}changed=true;
 }return changed;
}
// Resolve only the current step; later objectives and unaccepted quests never mark targets.
function isTarget(p,quests,probe){if(!p)return false;const s=state(p),services={guide:'library',guild:'guild',world:'hall',camp:'camp',arena:'tower',hospital:'hospital',shop:'shop',forge:'forge'};return quests.some(q=>{const a=s.accepted[q.id];if(!a||s.completed[q.id]||!validRoute(p,q)||!prerequisites(p,q)||!Number.isInteger(a.step)||a.step<0||a.step>steps(p,q).length)return false;const o=steps(p,q)[a.step];if(!o){return probe.place===q.place&&(probe.type==='place'||probe.type==='npc'&&(probe.target===q.npc||probe.target==='questboard'&&!q.cast))}const country=probe.country||countryOf(probe.place),expected=objectiveCountry(q,o);if(expected&&country!==expected)return false;if(probe.type==='place'){if(o.type==='dungeonBoss')return probe.place==='seven-floor-dungeon'&&probe.country==='red';if(o.place)return probe.place===o.place;if(o.zone!=null)return Number(probe.zone)===Number(o.zone)&&(Number(o.zone)!==7||probe.country===q.country);return false}if(o.place&&probe.place!==o.place)return false;if(probe.type==='npc'){const target=o.type==='talk'?o.target:o.type==='visit'||o.type==='activity'?services[o.target]:({heal:'hospital',craft:'forge',buySeal:'shop'})[o.type];return !!target&&probe.target===target}if(probe.type==='enemy')return o.type==='defeat'&&o.kind===probe.kind;if(probe.type==='chest')return o.type==='chest'&&!probe.opened;return false})}
function rewardList(q){return (q.rewards||[]).map(r=>({...g.WorldQuestData?.rewards?.[r.key],qty:r.qty,key:r.key}))}
function rewardText(q){return rewardList(q).map(r=>r.name+' ×'+r.qty+(r.grade? ' ('+({crafted:'อุปกรณ์คราฟ',rare:'อุปกรณ์หายาก',legendary:'อุปกรณ์ในตำนาน',beast:'อสูรหายาก'}[r.grade]||r.grade)+')':'')).join(' · ')}
function validRewards(q){return rewardList(q).every(r=>r.id&&r.name&&['item','gear','beast'].includes(r.kind)&&Number.isInteger(r.qty)&&r.qty>0&&r.qty<=10&&!/solar|eclipse|coupon|สุริยคราส|คูปอง/i.test(r.id+' '+r.name)&&(r.kind!=='beast'||r.grade==='beast'&&r.template?.sp===r.id))}
function grant(p,q){for(const r of rewardList(q)){if(r.kind==='item'){p.items||={};p.items[r.id]=(p.items[r.id]||0)+r.qty}else if(r.kind==='gear'){p.owned||=[];for(let i=0;i<r.qty;i++)p.owned.push(r.id)}else{p.pets||=[];p.uid=Math.max(Number(p.uid)||1,...p.pets.map(v=>v.uid+1));for(let i=0;i<r.qty;i++){const pet=JSON.parse(JSON.stringify(r.template));pet.uid=p.uid++;p.pets.push(pet)}p.seen||={};p.caught||={};p.seenForms||={};p.seen[r.id]=1;p.caught[r.id]=1;p.seenForms[r.id]||=[0]}}}
function claim(p,q,place,npc){
 const s=state(p),a=s.accepted[q.id],route=steps(p,q),choice=selectedRoute(p,q),gold=choice?.gold??q.gold;
 const correctNpc=npc===q.npc||npc==='questboard'&&!q.cast;
 if(!a||!validRoute(p,q)||!prerequisites(p,q)||!Number.isInteger(a.step)||a.step!==route.length||q.place!==place||!correctNpc||s.completed[q.id]||!validRewards(q)||!Number.isFinite(gold)||gold<0)return false;
 s.outcomes||={};s.outcomes[q.id]={choice:a.choice,ending:choice?.ending||q.ending,gold,rewards:rewardList(q)};
 if(s.tracked===q.id)delete s.tracked;
 grant(p,q);s.completed[q.id]=Date.now();delete s.accepted[q.id];p.gold=(p.gold||0)+gold;questVoice('quest-completed');return true;
}
const api={state,available,blockedReason,steps,accept,emit,claim,isTarget,isTracking,toggleTracking,rewardList,rewardText,countryOf,objectiveCountry,searchObjectives,drawRoute,trackedDestination,trackedBorder,needsTownExit};g.WalkQuestEngine=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
