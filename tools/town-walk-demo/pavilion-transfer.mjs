// The receipt stays in the dialog until the player explicitly submits it.
// Verification and delivery happen separately on the server.
const maxBytes=700*1024;
// Same original merchant card as the coupon shop. Never form an asset URL
// from a payment response or interpret a bill reference as an account number.
const cardSha256='a0591ce233561b2c8516be423d9fe3d686a2ec7083a6f1480590a03aab0cab9f';
const cardURL=new URL('./pavilion-merchant-128.jpg',import.meta.url);
let verifiedCard;
export async function verifyMerchantCard(win,recipient){
 if(recipient?.kind!=='merchant_qr'||recipient.assetSha256!==cardSha256)throw Error('merchant_card_invalid');
 if(verifiedCard)return verifiedCard;
 const response=await win.fetch(cardURL,{credentials:'omit',redirect:'error',signal:win.AbortSignal.timeout(12000)});
 if(!response.ok)throw Error('merchant_card_unavailable');
 const data=await response.arrayBuffer();
 const hash=await win.crypto.subtle.digest('SHA-256',data);
 if(Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')!==cardSha256)
  throw Error('merchant_card_invalid');
 verifiedCard=new win.Blob([data],{type:'image/jpeg'});
 return verifiedCard;
}
async function slipData(win,file){
 if(!['image/jpeg','image/png'].includes(file?.type)||!file.size||file.size>10*1024*1024)throw Error('invalid_slip');
 if(file.size<=maxBytes){
  const data=await new Promise((resolve,reject)=>{
   const reader=new win.FileReader();
   reader.onload=()=>resolve(reader.result);
   reader.onerror=reader.onabort=()=>reject(Error('invalid_slip'));
   reader.readAsDataURL(file);
  });
  const image=new win.Image();
  image.src=data;
  await image.decode();
  return data;
 }
 // Large mobile screenshots are resized locally. PNG alpha is flattened on white.
 const bitmap=await win.createImageBitmap(file);
 try{
  const canvas=win.document.createElement('canvas');
  const ctx=canvas.getContext('2d');
  for(const limit of [1920,1440,1080]){
   const scale=Math.min(1,limit/Math.max(bitmap.width,bitmap.height));
   canvas.width=Math.round(bitmap.width*scale);canvas.height=Math.round(bitmap.height*scale);
   ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
   ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
   const data=canvas.toDataURL('image/jpeg',.88);
   if(data.startsWith('data:image/jpeg;base64,')&&data.length*3/4<=maxBytes)return data;
  }
 }finally{bitmap.close()}
 throw Error('invalid_slip');
}
const css=`
:host{display:block;color:#f3edda;font:500 15px/1.45 Anuphan,Tahoma,sans-serif;letter-spacing:normal;text-align:left;color-scheme:dark}
*{box-sizing:border-box}
article{width:min(440px,calc(100vw - 20px));width:min(440px,calc(100dvw - 20px));max-height:calc(100dvh - 22px);overflow:auto;overscroll-behavior:contain;touch-action:pan-y;border:1px solid #b99760;border-radius:14px;background:linear-gradient(157deg,#193b44,#081826 55%);box-shadow:inset 0 0 0 4px #041321,0 15px 50px #0009;scrollbar-width:thin}
header,footer{display:flex;gap:10px;align-items:center;justify-content:space-between;background:#0c2431;padding:13px 16px;position:sticky;z-index:1}
header{top:0;border-bottom:1px solid #bd965a77}
h2,p{margin:0}h2{font-size:19px;color:#ffdf9f;line-height:1.3}
strong{font:700 24px Georgia,serif;color:#ffe7a5;white-space:nowrap}
main{display:grid;gap:12px;padding:16px}
small{display:block;color:#b5cccf;font-size:12px;overflow-wrap:anywhere}
.test,.alert{font-weight:700;color:#ffbca3}
.recipient{border:1px solid #bc9c5f80;background:#061824;border-radius:8px;padding:12px}
.number{font:700 21px/1.5 ui-monospace,monospace;user-select:all;color:#a0ffda}
label{display:grid;gap:6px;font-size:14px}
input{min-width:0;max-width:100%}input::file-selector-button{background:#204959;color:#fff;border:1px solid #d5bf8a;border-radius:6px;min-height:40px;padding:5px 12px}
img{max-width:100%;max-height:128px;border-radius:6px}
.merchant{text-align:center}
.merchant img{display:block;margin:0 auto 8px;width:min(100%,300px);height:auto;max-height:none}
.merchant a{display:inline-block;color:#a0ffda;touch-action:manipulation;padding:7px 12px}
[role=status]{color:#a6f9dc;font-size:14px}[role=status]:empty{display:none}
button{font:inherit;color:#ffdf9f;cursor:pointer;min-height:42px;padding:6px 14px;border:1px solid #d2aa65;background:#123443;border-radius:7px;touch-action:manipulation}
button.primary{flex:1;background:linear-gradient(#ffeab2,#cf9a47);color:#261808;font-weight:700}
button:disabled{opacity:.55;cursor:default}
footer{bottom:0;justify-content:flex-end;border-top:1px solid #b8986177}
@media(max-height:460px){header,footer{position:static;padding:8px 12px}main{padding:12px;gap:8px}}
`;

export async function openTransfer({win,env,character,price,result,status,submit}){
 const merchant=result.recipient?.kind==='merchant_qr';
 const card=merchant&&result.order.status==='open'?await verifyMerchantCard(win,result.recipient):null;
 const doc=win.document,lang=doc.documentElement.lang||'th';
 const t=(th,en,zh)=>/^zh/i.test(lang)?zh:/^en/i.test(lang)?en:th;
 const dialog=doc.createElement('dialog');
 dialog.className='sb-pavilion-transfer';dialog.translate=false;
 dialog.setAttribute('aria-label',t('โอนเงินและส่งสลิป','Bank transfer and receipt','转账与付款凭证'));
 dialog.style.cssText='all:revert!important;position:fixed!important;inset:0!important;margin:auto!important;padding:0!important;border:0!important;max-width:100%!important;max-height:100%!important;background:none!important;overflow:visible!important';
 const node=(tag,content,cls)=>{
  const el=doc.createElement(tag);
  if(content!=null)el.textContent=content;
  if(cls)el.className=cls;
  return el;
 };
 const host=node('div');
 dialog.append(node('style','dialog.sb-pavilion-transfer::backdrop{background:#020711db!important}'),host);
 const shadow=host.attachShadow({mode:'open'}),panel=node('article');
 shadow.append(node('style',css),panel);
 const pack=result.order.pack;
 const title=(win.SBPavilionRules.packs[pack]||win.SBTimedRules.packs[pack]).name;
 const test=t('ทดสอบเท่านั้น ห้ามโอนเงินจริง','Test order. Do not transfer real money.','测试订单，请勿实际转账。');
 const wait=t('ส่งสลิปแล้ว รอผู้ดูแลตรวจสอบยอด กรุณาอย่าโอนซ้ำ','Receipt submitted. Please wait for bank review. Do not pay again.','凭证已提交，等待人工核对，请勿重复付款。');
 const retry=t('ตรวจสอบสถานะ','Check status','查看状态');
 const expired=t('หมดเวลาโอนแล้ว หากโอนทันเวลา ให้ส่งสลิปเดิมเพื่อตรวจสอบ','The payment window closed. If you paid in time, submit the original receipt.','付款已截止。如已按时付款，请上传原凭证。');
 const success=t('ยืนยันยอดแล้ว รับของกับท่านปู่เคราขาวที่ศาลากลางบ่อน้ำในเมืองหลวง','Verified. Collect from Whitebeard at the capital pond pavilion.','已核实。请前往首都池心亭向白须老人领取。');
 return new Promise((resolve,reject)=>{
  let busy=false,slip='',clock,closed=false,cardSrc;
  function releaseCard(){
   if(cardSrc)win.URL.revokeObjectURL(cardSrc);
   cardSrc=null;
  }
  function finish(){
   if(closed)return;
   closed=true;win.clearInterval(clock);releaseCard();
   const state=result.order.status;
   slip='';panel.replaceChildren();dialog.remove();
   resolve({verified:state==='verified',pending:state==='pending',canceled:!['verified','pending'].includes(state)});
  }
  dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault()});
  dialog.addEventListener('close',finish,{once:true});
  function render(){
   win.clearInterval(clock);releaseCard();
   const {order,recipient,now}=result;
   const header=node('header'),main=node('main'),footer=node('footer');
   const meta=node('div');
   meta.append(node('h2',title),node('small',(character.name||'')+' · '+character.code));
   header.append(meta,node('strong',price));
   const close=node('button',t('ปิด','Close','关闭'));
   close.onclick=()=>dialog.close();footer.append(close);
   const notice=node('p');notice.setAttribute('role','status');
   const check=node('button',retry,'primary');
   const send=node('button',t('ส่งสลิปให้ตรวจ','Submit receipt','提交凭证'),'primary');
   send.disabled=true;
   const lock=value=>{
    busy=value;
    for(const el of panel.querySelectorAll('input,button'))el.disabled=value||(el===send&&!slip);
   };
   async function run(work){
    if(busy)return;
    lock(true);
    notice.textContent=t('กำลังตรวจสอบ…','Checking…','查询中…');
    try{result=await work();slip='';render()}
    catch{
     notice.textContent=t('ยังไม่ทราบผล ตรวจสถานะก่อนส่งใหม่ กรุณาอย่าโอนซ้ำ','Result unavailable. Check status before resubmitting. Do not pay again.','未能确认结果，请先查看状态，切勿重复付款。');
     if(!check.isConnected)footer.append(check);
    }finally{lock(false)}
   }
   check.onclick=()=>run(status);
   if(result.webMode!=='production'&&(env==='test'||result.webMode==='test'))main.append(node('p',test,'test'));
   if(order.status==='verified')main.append(node('p',success));
   else if(order.status==='pending'){main.append(node('p',wait));footer.append(check)}
   else if(order.status==='voided')main.append(node('p',t('ยกเลิกรายการแล้ว','Order canceled.','订单已取消。')));
   else{
    if(order.status==='rejected'){
     main.append(node('p',t('ไม่อนุมัติสลิป','Receipt rejected','凭证未通过'),'alert'),node('p',order.reason),
      node('p',t('ตรวจข้อมูลแล้วส่งสลิปใหม่ในรายการนี้ ไม่ต้องโอนซ้ำ','Correct the receipt for this order. Do not transfer again.','请为本订单重新上传正确的凭证，勿重复转账。')));
    }else if(recipient){
     const destination=node('div',null,'recipient');
     const terms=node('p',t('ตรวจชื่อผู้รับ โอนตามยอด แล้วแนบสลิป หากโอนแล้วอย่าโอนซ้ำ','Check the recipient, transfer the exact amount once and attach your receipt.','核实收款人后按金额转账并上传凭证，勿重复付款。'));
     if(merchant){
      if(!card||recipient.kind!=='merchant_qr'||recipient.assetSha256!==cardSha256)throw Error('merchant_card_invalid');
      destination.classList.add('merchant');
      const image=node('img');
      cardSrc=win.URL.createObjectURL(card);image.src=cardSrc;
      image.width=1075;image.height=1522;image.alt=t('คิวอาร์ร้านค้า Soulbeast','Soulbeast merchant QR','Soulbeast 商家收款码');
      const save=node('a',t('บันทึกรูป QR','Save QR image','保存收款码'));
      save.href=cardSrc;save.download='soulbeast-merchant-qr.jpg';
      destination.append(image,save);
      terms.textContent=t('สแกน QR ตรวจชื่อร้านและชำระ '+price+' เพียงครั้งเดียว แล้วแนบสลิปของรายการนี้',
       'Scan the QR, check the merchant and pay '+price+' once. Attach the receipt for this order.',
       '扫码核对商家后支付 '+price+'，请勿重复付款。请上传本订单的凭证。');
     }else{
      destination.append(node('p',recipient.bank),node('div',recipient.accountNumber,'number'),node('p',recipient.accountName));
     }
     const deadline=node('p',null,'alert');
     main.append(terms,deadline,destination);
     if(order.expiresAt){
      const started=Date.now(),begin=win.performance.now();
      const tick=()=>{
       const left=order.expiresAt-now-Math.max(0,Date.now()-started,win.performance.now()-begin);
       if(left<=0){
        destination.remove();releaseCard();terms.remove();deadline.textContent=expired;
        win.clearInterval(clock);
       }else deadline.textContent=t('โอนภายใน ','Pay within ','剩余时间 ')+win.SBTimedRules.timeLeft(left);
      };
      clock=win.setInterval(tick,500);tick();
     }
    }
    const file=node('input');file.type='file';file.accept='image/jpeg,image/png';
    const label=node('label',t('แนบสลิป JPG หรือ PNG ไม่เกิน 10 MB','Receipt · JPG or PNG up to 10 MB','上传 JPG 或 PNG 凭证，最大 10 MB'));
    label.append(file);
    const preview=node('img');preview.hidden=true;preview.alt=t('ตัวอย่างสลิป','Receipt preview','凭证预览');
    file.onchange=async()=>{
     slip='';preview.hidden=true;notice.textContent='';lock(true);
     try{
      if(file.files[0]){
       slip=await slipData(win,file.files[0]);preview.src=slip;preview.hidden=false;
      }
     }catch{notice.textContent=t('อ่านสลิปไม่ได้ กรุณาเลือกภาพใหม่','Could not read this receipt. Choose another image.','无法读取该凭证，请重新选择图片。')}
     finally{lock(false)}
    };
    send.onclick=()=>{if(slip)run(()=>submit(slip))};
    main.append(label,preview);footer.append(send);
   }
   main.append(notice,node('small',t('เลขที่รายการ ','Order ','订单 ')+order.id));
   panel.replaceChildren(header,main,footer);panel.scrollTop=0;
  }
  try{render();doc.body.append(dialog);dialog.showModal()}
  catch(e){win.clearInterval(clock);releaseCard();dialog.remove();reject(e)}
 });
}
