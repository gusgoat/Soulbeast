const contextKey = 'soulbeast-online-walk-v1';
const playerKey = 'soulbeast-walk-preview-player-v1';
const resetCopy = {
 name:['ใบรีเซ็ตค่าสถานะ','Stat Reset Scroll','属性重置卷轴'],
 description:['คืนแต้มสถานะที่ลงไปทั้งหมดให้ตัวละครนี้ จัดแต้มใหม่ได้ทันทีหลังซื้อ','Refunds all allocated stat points on this character immediately so you can assign them again.','购买后立即返还此角色已分配的全部属性点，可重新分配。'],
 buy:['รีเซ็ตค่าสถานะ · 50 คูปอง','Reset stats · 50 coupons','重置属性 · 50 张兑换券'],
 confirm:['ใช้ 50 คูปองเพื่อคืนแต้มสถานะทั้งหมดของตัวละครนี้หรือไม่','Spend 50 coupons to refund all allocated stat points for this character?','花费 50 张兑换券返还此角色已分配的全部属性点？'],
 empty:['ยังไม่มีแต้มสถานะที่ลงไว้','No allocated stat points','没有已分配的属性点'],
 retry:['ตรวจผลการรีเซ็ตอีกครั้ง','Check reset result','再次检查重置结果'],
 success:[n=>`คืน ${n} แต้มแล้ว · จัดแต้มใหม่ได้ในเมนูตัวละคร`,n=>`${n} points refunded. Reassign them in the Character menu.`,n=>`已返还 ${n} 点，请在角色菜单重新分配。`],
 insufficient:['คูปองไม่พอ ต้องใช้ 50 คูปอง','You need 50 coupons.','需要 50 张兑换券。'],
 conflict:['เซฟตัวละครเปลี่ยนไป กรุณาตรวจแต้มในเมนูตัวละครแล้วลองอีกครั้ง','Your character save changed. Check your points in the Character menu and try again.','角色存档已更改，请在角色菜单确认属性点后重试。'],
 battle:['กรุณาจบการต่อสู้ก่อนรีเซ็ตค่าสถานะ','Finish your battle before resetting your stats.','请结束战斗后再重置属性。'],
 pending:['ยังตรวจผลการรีเซ็ตไม่สำเร็จ กดตรวจอีกครั้งเพื่อใช้รายการเดิม','The reset result is still unconfirmed. Check again to retry the same purchase.','尚未确认重置结果，请再次检查以重试同一订单。'],
 failed:['รีเซ็ตไม่สำเร็จ กรุณาลองอีกครั้ง','Could not reset stats. Please try again.','属性重置失败，请重试。'],
 recovered:['คืนแต้มแล้ว เกมเก็บร่างเซฟก่อนรีเซ็ตไว้ในเครื่อง','Points refunded. A copy of your pre-reset save was kept on this device.','属性点已返还，重置前的存档已备份到此设备。']
};
const readPlayer = () => JSON.parse(sessionStorage.getItem(playerKey) || 'null');
const statKeys = ['hp','mp','patk','matk','pdef','mdef','acc','eva','spd','crit'];
const hasAllocated = player => statKeys.some(key=>Number(player?.pts?.[key])>0);
function resetText(key,points) {
 const lang=document.documentElement.lang;
 const value=resetCopy[key][lang==='en'?1:lang.startsWith('zh')?2:0];
 return typeof value==='function'?value(points):value;
}

if (sessionStorage.getItem(contextKey)) {
 const summary = document.querySelector('main header p');
 const sections = ['couponItems', 'premiumNameplates'].map(id => document.getElementById(id));
 summary.setAttribute('role', 'status');
 summary.textContent = 'กำลังโหลดยอดคูปองออนไลน์…';
 for (const section of sections) {
  const button = section.querySelector('button');
  button.disabled = true;
  button.setAttribute('aria-disabled', 'true');
  section.querySelectorAll('small').forEach(note => note.remove());
  for (const line of section.querySelectorAll('p')) {
   if (line.textContent.includes('คูปองทดลอง') || line.textContent.startsWith('คูปองคงเหลือ')) line.remove();
  }
 }

 try {
  const {connectOnlineWalk} = await import('../../client/online-walk.mjs?v=stat-reset-1');
  const connection = connectOnlineWalk();
  let wallet;
  try {
   wallet = await connection.social('walk_coupon_status');
  } catch {
   wallet = await connection.social('gacha_status');
  }
  const showBalance = () => {
   if (!Number.isFinite(wallet.coupons)) throw Error('coupon balance missing');
   summary.textContent = 'คูปองคงเหลือ ' + wallet.coupons.toLocaleString('th-TH') + ' คูปอง';
  };
  showBalance();

  if (wallet.entitlements) {
   const products = [
    {key:'beastFusion', label:'ผนึกรวมร่าง', price:50, section:sections[0]},
    {key:'premiumNameplates', label:'ป้ายชื่อพรีเมียม', price:100, section:sections[1]}
   ];
   const status = document.createElement('p');
   status.setAttribute('role', 'status');
   summary.after(status);
   let resetButton,resetStatus;
   if(wallet.statReset?.price===50){
    const card=document.createElement('article');card.className='coupon-item';
    const content=document.createElement('div');
    const title=document.createElement('h3');title.textContent=resetText('name');
    const copy=document.createElement('p');copy.textContent=resetText('description');
    resetButton=document.createElement('button');resetButton.type='button';resetButton.id='statResetBuy';
    resetStatus=document.createElement('p');resetStatus.setAttribute('role','status');
    content.append(title,copy,resetButton,resetStatus);card.append(content);sections[0].append(card);
   }
   let busy = false;
   function refresh() {
    showBalance();
    for (const item of products) {
     const owned = wallet.entitlements[item.key] === true;
     item.button.disabled = busy || owned || wallet.coupons < item.price;
     item.button.textContent = owned ? 'ครอบครองถาวรแล้ว' : 'ซื้อ ' + item.label + ' · ' + item.price + ' คูปอง';
    }
    if(resetButton){
     const pending=connection.statResetPending(),allocated=hasAllocated(readPlayer());
     resetButton.disabled=busy||(!pending&&(!allocated||wallet.coupons<50));
     resetButton.textContent=resetText(pending?'retry':allocated?'buy':'empty');
    }
   }
   for (const item of products) {
    const original = item.section.querySelector('button');
    item.button = original.cloneNode();
    item.button.removeAttribute('aria-disabled');
    original.replaceWith(item.button);
    item.button.onclick = async () => {
     if (busy) return;
     busy = true;
     refresh();
     try {
      wallet = await connection.social('walk_coupon_buy', {item:item.key});
      const player = readPlayer();
      if (player) {
       player.entitlements = {...player.entitlements, ...wallet.entitlements};
       sessionStorage.setItem(playerKey, JSON.stringify(player));
       parent.postMessage({type:'walk-player-saved'},location.origin);
      }
      status.textContent = 'ได้รับ ' + item.label + ' แล้ว';
     } catch {
      status.textContent = 'ซื้อไม่สำเร็จ กรุณาเปิดร้านใหม่เพื่อตรวจยอดและสิทธิ์';
     } finally {
      busy = false;
      refresh();
     }
    };
   }
   if(resetButton)resetButton.onclick=async()=>{
    if(busy||(!connection.statResetPending()&&!window.confirm(resetText('confirm'))))return;
    busy=true;resetStatus.textContent='';refresh();
    try{
     const result=await connection.buyStatReset();
     wallet=result;
     parent.postMessage({type:'walk-player-saved'},location.origin);
     resetStatus.textContent=resetText(result.recoveryConflict?'recovered':'success',result.refundedPoints);
    }catch(error){
     const message={'not enough coupons':'insufficient','no allocated stat points':'empty',save_conflict:'conflict','finish other battle':'battle'}[error.code||error.message];
     resetStatus.textContent=resetText(message||(connection.statResetPending()?'pending':'failed'));
     try{wallet=await connection.social('walk_coupon_status');}catch{}
    }finally{busy=false;refresh();}
   };
   refresh();
  } else {
   const notice = document.createElement('p');
   notice.textContent = 'รายการด้านล่างจะซื้อได้เมื่อระบบซื้อออนไลน์พร้อมใช้งาน';
   summary.after(notice);
  }
 } catch {
  summary.textContent = 'โหลดยอดคูปองออนไลน์ไม่สำเร็จ กรุณาเปิดร้านใหม่';
 }
}
