// Match newFork in the solo walk. Draw a pair once per depth, never two
// independent rolls with neighboring seeds. The side is only an index.
import {stories,artwork} from './forest-stories-data.mjs';
const weights={bush:18,mist:15,ruins:8,bandit:11,revival:4,spring:8,shrine:7,village:6,hospital:5,stranger:9,exit:7,cleanse:8};
const rest=['spring','revival','cleanse','hospital','village'];
const safe=new Set([...rest,'exit']);
const service=k=>k==='village'||k==='hospital';
export const isBattle=p=>['boss','camp','stranger','shadow'].includes(p.kind);
export function stream(key){
 let s=17;
 for(const ch of key)s=(Math.imul(31,s)+ch.charCodeAt(0))>>>0;
 s=Math.imul(s^(s>>>16),0x7feb352d);
 s=Math.imul(s^(s>>>15),0x846ca68b);
 s=(s^(s>>>16))>>>0;
 return ()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);
}
export function weighted(roll,table){
 const entries=Object.entries(table);
 let n=roll()*entries.reduce((sum,[,w])=>sum+w,0);
 for(const [key,w] of entries)if((n-=w)<0)return key;
 throw Error('empty_forest_pool');
}
// The party shares the event, but never the answer, quest progress or reward.
export function selectedStory(room,zone,run){
 const roll=stream(room+'/'+zone+'/story'),pick=a=>a[Math.floor(roll()*a.length)];
 const local=a=>a.filter(d=>d.zone===zone);
 const candidates=[];
 function add(place,id,chance=.1,at=5+Math.floor(roll()*4)){
  if(roll()<chance)candidates.push({place,storyId:id,at});
 }
 const secret=local(stories.locations)[0];
 if(!run?.skipSecret)add('secret',secret.id,secret.chance);
 add('specialEvent',local(stories.repeatableEvents)[0].id);
 for(const group of ['reward','hazard']){
  const r=pick(local(stories.riddles).filter(d=>d.group===group));
  add(group==='reward'?'riddleReward':'riddleHazard',r.id);
 }
 if(!run?.skipEvent)add('taleEvent',local(stories.special)[0].id);
 add('villager','villager',.15,1+Math.floor(roll()*8));
 if(run?.followQuest)add('taleFollow','villager',1,2);
 return pick(candidates);
}
export function fork(room,zone,depth,run=null){
 if(depth<1||depth>10)return [];
 const roll=stream(room+'/'+zone+'/fork/'+depth);
 function pick(skip){
  return weighted(roll,Object.fromEntries(Object.entries(weights).filter(([k])=>
    !(zone===7&&(k==='bandit'||k==='stranger'))&&
    (k!=='exit'||depth>=4&&depth<=9)&&k!==skip&&!(service(k)&&service(skip)))));
 }
 const a=depth===10?rest[Math.floor(roll()*rest.length)]:roll()<.5?'footprints':pick();
 const b=depth===10&&roll()<.5?'footprints':pick(a);
 const hidden=roll()<.18?Math.floor(roll()*2):-1;
 const doors=(roll()<.5?[a,b]:[b,a]).map((place,i)=>({place,hidden:i===hidden&&!safe.has(place)}));
 const card=run?.shortFollow===depth?{place:'taleFollow',storyId:'villager',at:depth}:selectedStory(room,zone,run);
 if(card?.at===depth)doors[hidden===-1?Math.floor(roll()*2):1-hidden]={place:card.place,storyId:card.storyId,hidden:card.place==='riddleHazard'};
 if(!card&&zone!==7&&hidden>=0&&doors[hidden].hidden&&(!run?.portal||run.portal===depth*2+hidden)){
  const fake=zone===6&&!run?.skipStatue&&roll()<.10;
  if(fake||roll()<.10)doors[hidden]={place:fake?'falseBoss':'warp',storyId:'portal',hidden:true};
 }
 return doors;
}
export function encounter(room,zone,scene,run=null){
 const {place,storyId}=fork(room,zone,scene>>1,run)[scene%2];
 if(storyId==='portal')return {place,storyId,kind:'site',trap:-1,storyArt:{id:'portal',landmark:'gate',title:'ประตูบอสต้องห้าม'}};
 if(storyId)return {place,storyId,storyArt:artwork[zone][storyId],kind:'site',trap:-1};
 const roll=stream(room+'/'+zone+'/site/'+scene);
 const trap=!safe.has(place)&&roll()<.14?Math.floor(roll()*6):-1;
 const r=roll(),site={place,trap,kind:'site'};
 if(place==='footprints')site.kind='shadow';
 if(place==='bandit')site.kind='camp';
 if(place==='stranger'){
  if(r<.6)site.kind='stranger';
  else site.event=r<.8?'greeting':'gift';
 }
 if(place==='bush'){
  if(r<.5)Object.assign(site,{kind:'shadow',count:+weighted(roll,{1:60,2:30,3:10})});
  else site.event=r<.88?'chest':'herb';
 }
 if(place==='mist'){
  if(r<.33)Object.assign(site,{kind:'shadow',count:1,rare:true,legend:zone!==7&&zone!==8&&r<.003});
  else if(r<.58)site.event='chest';
  else if(r<.82)Object.assign(site,{kind:'shadow',count:zone===7?2:+weighted(roll,{2:35,3:40,4:20,5:5})});
  else site.event='empty';
 }
 if(place==='ruins'){
  site.event='chest';
  if(r<.35)Object.assign(site,{kind:'shadow',count:1,guard:true});
 }
 return site;
}
