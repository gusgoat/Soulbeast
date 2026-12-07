export function mountExpeditionHud(){
 const get=id=>document.getElementById(id);
 const {portraitUrl,setPartyMembers,setPartyVitals}=dungeonStatusElements();
 const exit=get('exitDungeonDialog'),nav=get('dungeonNav');
 let actions=null;
 setupDungeonNav();
 const settings=setupDungeonJoystick(()=>actions?.stop(),get('joystick'));
 const portrait=get('sealerPortrait'),navPortrait=nav.querySelector('[data-screen="hero"] img');
 function update(player,friends=[]){
  if(!player)return;
  const src=portraitUrl(player.cls,player.gender);
  if(portrait.src!==src)portrait.src=navPortrait.src=src;
  get('sealerName').textContent=player.name||player.n||'ผู้ผนึก';
  const max=WalkVitals.maximum(player);
  for(const [key,id] of [['hp','dungeonHp'],['mp','dungeonMp']]){
   const bar=get(id);bar.max=Math.max(1,player[key==='hp'?'maxHp':'maxMp']??max[key]);bar.value=player[key]??bar.max;
  }
  get('sealerStatus').hidden=false;
  setPartyMembers(friends,player.code);
  for(const member of friends)setPartyVitals(member.code,member);
 }
 nav.addEventListener('click',e=>{
  const button=e.target.closest('button');
  if(!button||!actions?.ready())return;
  actions.stop();
  if(button===get('openMap'))get('mapButton').click();
  else if(button===get('leaveDungeon')){
   if(actions.confirmLeave)actions.confirmLeave();else exit.showModal();
  }else actions.open(button.dataset.screen||'quests');
 });
 get('guide').addEventListener('click',()=>get('closeMap').click(),true);
 get('stayDungeon').onclick=()=>exit.close();
 get('confirmDungeonExit').onclick=()=>{exit.close();actions?.leave()};
 return {bind(next){actions=next},update,get paused(){return settings.open||exit.open}};
}
