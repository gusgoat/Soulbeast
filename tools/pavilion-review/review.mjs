import {connectAccounts} from '../../client/account-client.mjs?v=guild-war-test-20261124';
import {verifyMerchantCard} from '../town-walk-demo/pavilion-transfer.mjs?v=128-3';

const names={family:'Family',ultimate:'Ultimate',evolution:'Evolution Pack',phoenix:'Phoenix Starter Pack',weapon:'Legendary Weapon Pack',beast:'Legendary Beast Pack',queen:'แอสเทรีย ราชินีซัคคิวบัส'};
export function mountReview(adminRequest){
const root=adminRequest?document.getElementById('packAdmin'):document;
const $=id=>document.getElementById((adminRequest?'pr-':'')+id);
const money=o=>(o.amountSatang/100).toFixed(2)+' บาท';
const date=ms=>new Date(ms).toLocaleString('th-TH',{timeZone:'Asia/Bangkok',hour12:false});
const env=()=>$('world').value;
let mode;
const world=()=>(env()==='live'?'โลกหลัก':'โลกทดสอบ')+' · '+(mode==='production'?'เงินจริง':mode==='test'?'จำลองการชำระเงิน':'ตรวจสอบโหมดรับเงิน');
const removeDetails=()=>{
 $('details').hidden=true;
 if($('slip').src.startsWith('blob:'))URL.revokeObjectURL($('slip').src);
 $('slip').removeAttribute('src');
 if($('merchantCard').src)URL.revokeObjectURL($('merchantCard').src);
 $('merchantCard').removeAttribute('src');
 $('qrDestination').hidden=true;
 $('accept').reset();$('deny').reset();
 $('target').textContent=$('pack').textContent='';
 selected=null;
};
let selected=null,busy=false,epoch=0,polling=false,lastList=null,pageAfter=0;
function reset(){
 ++epoch;lastList=null;pageAfter=0;
 $('own').hidden=true;$('ownList').replaceChildren();$('ownCount').textContent='สลิปของฉัน';
 $('decisions').hidden=true;
 removeDetails();$('queue').hidden=true;$('queue').replaceChildren();$('notice').textContent='';
}
const client=adminRequest?null:connectAccounts(reset);
const errors={
 order_not_found:'รายการนี้ไม่อยู่ในคิวแล้ว กรุณาโหลดรายการใหม่',
 reviewer_required:'กรุณาเข้าสู่ระบบด้วยบัญชีผู้ตรวจที่ได้รับสิทธิ์',
 login_required:'เข้าสู่ระบบก่อนเปิดรายการตรวจยอด',
 review_changed:'รายการเปลี่ยนไปแล้ว กรุณาโหลดรายการอีกครั้ง',
 bank_reference_used:'เลขอ้างอิงนี้ใช้แล้ว ห้ามเพิ่มสิทธิ์ซ้ำ',
 invalid_slip_approval:'ข้อมูลไม่ตรง กรุณาตรวจบัญชีและยอดอีกครั้ง',
 invalid_paid_period:'เวลาที่เงินเข้าไม่ตรงกับช่วงของรายการ',
 timed_payment_outside_window:'รับเงินนอกช่วงเวลาแพ็ก ต้องตรวจสอบกับผู้ดูแลอีกครั้ง',
 invalid_reason:'ระบุเหตุผลที่ผู้เล่นจะเห็น',
 bad_slip:'ไม่สามารถแสดงสลิปได้',
 merchant_card_invalid:'รูป QR ไม่ตรงกับรายการ จึงไม่สามารถอนุมัติได้',
 merchant_card_unavailable:'โหลด QR ร้านค้าไม่ได้ โปรดเปิดรายการใหม่'
};
async function request(action,body={}){
 if(top!==window)throw Error('reviewer_required');
 const stamp=epoch,world=env();
 const jwt=client?await client.verifySession():null;
 if(epoch!==stamp)throw Error('review_changed');
 const data=adminRequest?await adminRequest({env:world,action,...body}):await client.request('/functions/v1/soulbeast-pack-payments',{env:world,action,...body},jwt);
 if(epoch!==stamp||data?.ok!==true)throw Error('review_changed');
 if(action==='queue'||action==='review')mode=data.webMode;
 return data;
}
async function run(task){
 if(busy)return;
 ++epoch;busy=true;
 const toggle=value=>root.querySelectorAll('input,button,select').forEach(el=>el.disabled=value);
 toggle(true);$('notice').textContent='กำลังตรวจสอบ…';
 try{await task()}
 catch(e){
  const key=e.code||e.message;
  if(['reviewer_required','review_changed','login_required','session_replaced','order_not_found'].includes(key))reset();
  $('notice').textContent=errors[key]||'ยังยืนยันผลไม่ได้ กรุณาโหลดรายการใหม่ก่อนดำเนินการต่อ';
 }finally{toggle(false);busy=false}
}
function btn(label,onclick){
 const b=document.createElement('button');b.textContent=label;b.onclick=()=>run(onclick);return b;
}
function showQueue({orders,ownOrders=[]},after){
 const signature=JSON.stringify([world(),orders,ownOrders,after]);
 if(lastList===signature)return;
 lastList=signature;pageAfter=after;
 const list=$('queue'),mine=$('ownList');
 list.replaceChildren();mine.replaceChildren();
 for(const o of orders){
  list.append(btn([names[o.pack]||o.pack,money(o),o.code,date(o.submittedAt),'เปิดสลิปและตรวจยอด ›'].join(' · '),()=>inspect(o)));
 }
 if(orders.length===50)list.append(btn('ถัดไป',()=>queue(orders.at(-1).revision)));
 if(after)list.append(btn('กลับหน้าแรก',()=>queue()));
 list.hidden=!list.childElementCount;
 for(const o of ownOrders){
  const button=btn('',()=>inspect(o,true));
  const title=document.createElement('strong'),meta=document.createElement('small'),state=document.createElement('span');
  title.textContent=(names[o.pack]||o.pack)+' · '+money(o);
  meta.textContent=o.code+' · '+date(o.submittedAt);
  state.textContent='รอตรวจ · ดูสลิปของฉัน ›';
  button.append(title,meta,state);mine.append(button);
 }
 $('ownCount').textContent='สลิปของฉัน · รอตรวจ '+ownOrders.length+' รายการ';
 $('own').hidden=!ownOrders.length;
 $('notice').textContent=world()+' · '+(orders.length?'ตรวจได้ '+orders.length+' รายการในหน้านี้':'ไม่มีสลิปผู้อื่นให้ตรวจในหน้านี้')+(ownOrders.length?' · สลิปของฉัน '+ownOrders.length:'');
}
async function queue(after=0){
 reset();
 showQueue(await request('queue',after?{after}:{}),after);
}
// Refresh only the list. Never take away a receipt or a half-entered bank reference.
async function refresh(){
 if(busy||polling||selected||document.hidden)return;
 polling=true;
 const stamp=epoch,after=pageAfter;
 try{
  const data=await request('queue',after?{after}:{});
  if(stamp===epoch&&!busy&&!selected)showQueue(data,after);
 }catch(e){
  if(stamp!==epoch)return;
  const key=e.code||e.message;
  if(['reviewer_required','login_required','session_replaced','review_changed'].includes(key)||[401,403].includes(e.status))reset();
  lastList=null;
  $('notice').textContent=errors[key]||'อัปเดตคิวไม่สำเร็จ กรุณาโหลดรายการอีกครั้ง';
 }finally{polling=false}
}
async function inspect(previous,own=false){
 const stamp=epoch;
 const {order:o,recipient:r,slip}=await request('review',{order_id:previous.id});
 if(own!==(o.readOnly===true)||o.id!==previous.id||o.revision!==previous.revision||o.status!=='pending')throw Error('review_changed');
 if(!/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+=*$/.test(slip))throw Error('bad_slip');
 const merchant=r?.kind==='merchant_qr';
 const card=merchant&&!own?await verifyMerchantCard(window,r):null;
 if(stamp!==epoch||!merchant&&(r?.kind||!r?.accountNumber))throw Error('review_changed');
 $('bankDestination').hidden=merchant;$('account').required=!merchant;
 $('qrDestination').hidden=!merchant;$('merchantChecked').required=merchant;
 if(card)$('merchantCard').src=URL.createObjectURL(card);
 if(adminRequest){
  const [header,b64]=slip.split(',');
  const bytes=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
  $('slip').src=URL.createObjectURL(new Blob([bytes],{type:header.slice(5,-7)}));
 }else $('slip').src=slip;
 try{
  await $('slip').decode();
  if(card)await $('merchantCard').decode();
 }catch{removeDetails();throw Error('bad_slip')}
 if(stamp!==epoch)throw Error('review_changed');
 selected={order:o,recipient:r,own};
 $('own').hidden=true;$('decisions').hidden=own;
 $('queue').hidden=true;$('details').hidden=false;
 $('pack').textContent=world()+' · '+o.code+' · '+(names[o.pack]||o.pack)+' · '+money(o);
 if(own){
  $('target').textContent='ส่งสลิป '+date(o.submittedAt)+' · รอแอดมินอีกบัญชีตรวจยอด';
  $('notice').textContent='สลิปของฉัน · ดูได้เท่านั้น';
  return;
 }
 const lines=[o.id,merchant?'Thai QR Payment · Soulbeast':r.bank+' · '+r.accountNumber+' · '+r.accountName,'เปิดรายการ '+date(o.openedAt),
  'ส่งสลิป '+date(o.submittedAt),o.expiresAt?'กำหนดชำระก่อน '+date(o.expiresAt):''];
 $('target').replaceChildren(...lines.filter(Boolean).map(value=>{const p=document.createElement('p');p.textContent=value;return p}));
 $('notice').textContent='ตรวจสลิปและรายการเดินบัญชีตามเวลาไทย';
}
async function decide(approve){
 if(!selected||selected.own)return;
 const {order:o,recipient:r}=selected;
 const data={order_id:o.id,revision:o.revision};
 if(approve){
  const paidAt=Date.parse($('paid').value+'+07:00');
  const amountSatang=Math.round($('amount').valueAsNumber*100);
  const bankReference=$('ref').value.trim();
  const merchant=r.kind==='merchant_qr';
  const matched=merchant?$('merchantChecked').checked:$('account').value.trim()===r.accountNumber;
  if(amountSatang!==o.amountSatang||!matched||!bankReference||!$('checked').checked)
   throw Error('invalid_slip_approval');
  if(!Number.isFinite(paidAt)||paidAt<o.openedAt||paidAt>o.submittedAt||(o.expiresAt&&paidAt>=o.expiresAt))
   throw Error('invalid_paid_period');
  Object.assign(data,{amountSatang,bankReference,paidAt,bankVerified:true,currency:'THB'},
   merchant?{recipientAssetSha256:r.assetSha256}:{recipientAccountNumber:r.accountNumber});
 }else{
  data.reason=$('reason').value.trim();
  if(!data.reason)throw Error('invalid_reason');
 }
 const verb=approve?'อนุมัติ':'ปฏิเสธ';
 if(!window.confirm([world(),verb,(names[o.pack]||o.pack),o.code,money(o)].join(' · '))){
  $('notice').textContent='ยังไม่ได้ดำเนินการ';return;
 }
 const result=await request(approve?'approve':'reject',data);
 if(result.status!==(approve?'verified':'rejected'))throw Error('review_changed');
 reset();$('notice').textContent=verb+'แล้ว · '+o.id;
}
$('world').onchange=()=>run(()=>queue());
$('reload').onclick=$('back').onclick=()=>run(()=>queue());
$('accept').onsubmit=e=>{e.preventDefault();run(()=>decide(true))};
$('deny').onsubmit=e=>{e.preventDefault();run(()=>decide(false))};
window.addEventListener('pagehide',reset);
return {reset,refresh,load:()=>run(()=>queue())};
}
if(!document.getElementById('packAdmin')){
 const review=mountReview();
 review.load();
 setInterval(review.refresh,30000);
 document.addEventListener('visibilitychange',review.refresh);
 window.addEventListener('pageshow',e=>{if(e.persisted)review.refresh()});
}
