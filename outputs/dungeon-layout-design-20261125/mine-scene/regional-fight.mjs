import {partyField} from '../../../tools/labyrinth-demo/online-party-field.mjs?v=party-auto-return-1';
import {connectOnlineWalk} from '../../../client/online-walk.mjs?v=party-auto-return-1';

export function regionalFight({connection,room,notify,eligible,onOpen,onReturn,onError,encounterLabel,onUnavailable}){
 const walk=connectOnlineWalk(),dialog=document.getElementById('regionalBattle');
 let current=null,pending=false,scanning=false,queue=Promise.resolve(),closed=false;
 async function send(action,data={}){
  const response=await fetch(connection.config.url+'/functions/v1/regional-dungeon-hex',{
   method:'POST',headers:{Authorization:'Bearer '+await connection.token(),apikey:connection.config.key,'Content-Type':'application/json'},
   body:JSON.stringify({room,code:connection.code,environment:connection.environment,action,data}),signal:AbortSignal.timeout(20000)
  });
  const result=await response.json();if(!response.ok)throw Error(result.error||'party_request_failed');return result;
 }
 function close(s){s.field?.stop();clearInterval(s.timer);dialog.close();dialog.replaceChildren();current=null;}
 function mustEvacuate(next){
  if(!next?.finished)return false;
  const {run}=next;
  return run.result==='lose'||run.result==='win'&&run.battle.allies.some(unit=>
   unit.kind==='player'&&unit.ownerCode===connection.code&&unit.hp<=0);
 }
 function returnFromFight(s){
  if(current!==s||s.returning||performance.now()<(s.retryReturnAt||0))return;
  s.returning=true;
  void (async()=>{
   if(!s.reloaded){
    await walk.reloadWalk({settledBattle:true});
    s.reloaded=true;
   }
   await send('return',{id:s.id});
   if(current!==s)return;
   close(s);notify('settled');window.focus();
   await onReturn(s,s.next.run.result,mustEvacuate(s.next));
  })().catch(error=>{
   if(current!==s){console.warn('Dungeon return',error);return;}
   s.returning=false;s.retryReturnAt=performance.now()+2500;
   s.returnStatus='การเชื่อมต่อสะดุด · กำลังลองกลับไปเดินอีกครั้ง';
   render(s,s.next);
  });
 }
 function render(s,next){
  if(current!==s||!next.run)return;
  s.next=next;if(next.finished)s.finishedAt??=performance.now();
  if(!s.field){
   s.frame=document.createElement('iframe');s.frame.title='สนามหกเหลี่ยมปาร์ตี้';s.frame.allow='autoplay';dialog.replaceChildren(s.frame);
   s.field=partyField({frame:s.frame,floor:s.source,regional:true,receive:m=>receive(s,m),fallback:()=>onError('กำลังเชื่อมสนามต่อสู้อีกครั้ง')});
   s.field.start();
  }
  if(s.rendererReady)s.field.show({run:next.run,code:connection.code,auto:next.auto,autoPet:next.autoPet,regional:true,partNames:next.partNames,returnStatus:s.returnStatus,clockOffset:next.serverTime-Date.now()});
 }
 function task(s,action,data={}){
  const job=queue.then(async()=>{
   if(current!==s)return;
   if(!s.flushed){await walk.flush(true);s.flushed=true}
   const res=await send(action,{id:s.id,...data});
   if(res.absent){close(s);await onReturn(s,null);return}
   render(s,res);return res;
  });
  queue=job.catch(()=>{});return job;
 }
 function receive(s,m){
  if(m.type==='party-battle-ready'){s.rendererReady=true;if(s.next)render(s,s.next);return}
  if(m.type==='party-battle-done'&&s.next?.finished){returnFromFight(s);return;}
  const action={'party-battle-visible':'visible','party-battle-presented':'presented','party-battle-auto':'auto','party-battle-command':'command'}[m.type];
  if(!action)return;
  const data=action==='command'?{command:m}:m;
  void task(s,action,data).then(()=>{if(action==='command')s.field.replied(m.request,true)})
   .catch(()=>{if(action==='command')s.field.replied(m.request,false);onError('ยังส่งคำสั่งไม่สำเร็จ · ลองอีกครั้ง')});
 }
 async function attach(desc,local){
  if(!desc.id||current||closed)return;
  if(!desc.run&&!desc.ready&&desc.contact.owner!==connection.code&&!eligible(desc)){
   await send('decline',{id:desc.id});return;
  }
  const title=encounterLabel(desc);
  const s={...desc,local,flushed:!!desc.run||desc.ready,source:onOpen(desc,title),next:null};
  current=s;
  if(!desc.run&&!desc.ready){
   await new Promise(resolve=>setTimeout(resolve,750));
   if(closed||current!==s)return;
  }
  const label=document.createElement('p');label.textContent=title+' · กำลังรวมทีมเข้าสนามหกเหลี่ยม…';dialog.replaceChildren(label);if(!dialog.open)dialog.showModal();
  async function tick(){
   if(current!==s||s.busy||s.returning)return;
   if(s.next?.finished){
    if(mustEvacuate(s.next)||performance.now()-s.finishedAt>=1200)returnFromFight(s);
    return;
   }
   s.busy=true;try{await task(s,s.next?.run?'poll':'join')}
   catch(e){onError('ยังเชื่อมสนามปาร์ตี้ไม่ได้ · กำลังลองอีกครั้ง')}
   finally{s.busy=false}
  }
  if(desc.run)render(s,desc);
  s.timer=setInterval(tick,950);void tick();
 }
 async function find(){
  if(closed||current||pending||scanning||document.hidden)return;
  scanning=true;
  try{
   const response=await fetch(connection.config.url+'/rest/v1/rpc/sb_regional_hex_find',{method:'POST',headers:{Authorization:'Bearer '+await connection.token(),apikey:connection.config.key,'Content-Type':'application/json'},body:JSON.stringify({p_env:connection.environment,p_room:room,p_code:connection.code}),signal:AbortSignal.timeout(8000)});
   if(response.ok){const id=await response.json();if(id&&!current&&!pending)await attach(await send('poll',{id}),null)}
  }catch{}finally{scanning=false}
 }
 const message=e=>{if(current?.frame&&e.origin===location.origin&&e.source===current.frame.contentWindow)current.field?.message(e.data)};
 addEventListener('message',message);
 const timer=setInterval(find,5000);
 return {get busy(){return pending||!!current},find,trap:send,
  async start(data,local){
   if(pending||current)return;pending=true;
   try{const desc=await send('start',data);notify('start');await attach(desc,desc.contact?.owner===connection.code?local:null)}
   catch(e){if(e.message==='patrol_unavailable'){onError('อสูรตัวนี้มีสมาชิกเข้าปะทะแล้ว');void onUnavailable();return;}onError(e.message==='guard_unavailable'?'ค่ายหรือบอสนี้มีทีมเข้าต่อสู้แล้ว':'ยังเปิดสนามปาร์ตี้ไม่สำเร็จ · ลองอีกครั้ง')}
   finally{pending=false}
  },
  stop(){closed=true;clearInterval(timer);removeEventListener('message',message);if(current)close(current)}
 };
}
