// Authenticated purchase intents only. No inventory or wallet writes.
import {openTransfer,verifyMerchantCard} from './pavilion-transfer.mjs?v=128-3';

const endpoint='/functions/v1/soulbeast-pack-payments';
const standard=['family','ultimate','evolution'];
const special=['phoenix','weapon','beast','queen'];
const subscription=id=>id==='family'||id==='ultimate';
const isBank=r=>!r?.kind&&['bank','accountName','accountNumber'].every(k=>typeof r?.[k]==='string'&&r[k].trim());
const validId=id=>typeof id==='string'&&/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id);
const scope='pavilion';
const check=(ok,error='payment_unavailable')=>{if(!ok)throw Error(error)};

export async function createPavilionPayments({win=window,channel,client,character,env,timed=false,transfer=openTransfer}){
 const play=channel==='play';
 if(!['web','play'].includes(channel)||!['live','test'].includes(env))return null;
 let host=win;
 // The coupon shop is nested. Native billing is exposed only to the same-origin app.
 if(win.top&&win.top!==win){
  try{if(win.top.location.origin!==win.location.origin)return null;host=win.top}catch{return null}
 }
 const native=host.SB_NATIVE?.billing??win.SB_NATIVE?.billing;
 if(!play&&(native||host.SoulbeastPlay||win.SoulbeastPlay||
    [host,win].some(w=>w.SOULBEAST_PLATFORM==='android'||w.location?.hostname==='appassets.androidplatform.net')))return null;
 if(play){
  const caps=await native?.getCapabilities?.();
  if(caps?.provider!=='google_play'||caps.packageName!=='com.soulbeastgame.app'||
    caps.enabled!==true||caps.pavilion!==true)return null;
 }
 const code=character().code;
 const actor=()=>{const p=character();check(p.code===code,'character_not_owned');return p};
 async function api(action,payload={}){
  actor();
  const token=await (action==='catalog'||action==='status'?client.sessions.token():client.verifySession());
  actor();
  const result=await client.request(endpoint,{action,env,code,...payload},token);
  actor();
  check(result?.ok===true,result?.error);
  return result;
 }
 const catalog=await api('catalog');
 if(catalog.enabled?.[channel]!==true||!Array.isArray(catalog.packs))return null;
 const offers=timed&&catalog.enabled.timed===true;
 if(!play){
  if(catalog.recipient?.kind==='merchant_qr')await verifyMerchantCard(win,catalog.recipient);
  else if(!isBank(catalog.recipient))return null;
 }
 const ids=offers?[...standard,...special]:standard;
 const products=new Map(),prices={},orders=new Map(),requests=new Map();
 const sku=id=>'soulbeast_pack_'+id;
 const entries=play?(await native.getProducts({scope,productIds:ids.map(sku)}))?.products:null;
 for(const id of ids){
  const config=catalog.packs.find(p=>p.pack===id);
  const type=subscription(id)?'subs':'inapp';
  if(!config||config.productId!==sku(id)||config.productType!==type||
     (subscription(id)&&config.basePlanId!=='monthly'))return null;
  if(play){
   const item=entries?.find(p=>p.id===config.productId);
   if(!item||item.productType!==type||(subscription(id)&&item.basePlanId!==config.basePlanId)||
      !item.formattedPrice?.trim()||!/^[A-Z]{3}$/.test(item.currency))return null;
   products.set(id,item);
   prices[id]=item.formattedPrice;
  }else{
   const rules=win.SBPavilionRules.packs[id]||win.SBTimedRules.packs[id];
   if(config.amountSatang!==rules.usd*3500)return null;
   products.set(id,config);
   prices[id]='฿'+(config.amountSatang/100).toLocaleString('en-US');
  }
 }
 // Keep only opaque order references and status in memory. Rebuild from the
 // server and Play after reload, including after an interrupted checkout.
 function inspect(result,pack,expected){
  const o=result?.order;
  check(o&&validId(o.id)&&(!expected||o.id===expected)&&o.pack===pack&&o.source===channel&&
   (!o.code||o.code===code)&&o.productId===sku(pack)&&(!result.status||result.status===o.status)&&
   ['open','pending','rejected','verified','voided'].includes(o.status),'invalid_purchase_binding');
  if(play){
   check(o.productType===products.get(pack).productType&&(!subscription(pack)||o.basePlanId==='monthly')&&
    /^[0-9a-f]{64}$/.test(o.accountHash),'invalid_purchase_binding');
  }else{
   check(o.productType==='manual'&&o.amountSatang===products.get(pack).amountSatang&&
    Number.isFinite(result.now),'invalid_purchase_binding');
  }
  if(['verified','voided'].includes(o.status)||(play&&o.status==='open'&&orders.has(pack))){
   orders.delete(pack);
   requests.delete(pack);
  }else if(!play||o.status==='pending')orders.set(pack,{id:o.id,status:o.status});
  return o;
 }
 async function verify(receipt,pack,orderId){
  check(validId(orderId)&&receipt.orderId===orderId&&
   (!receipt.obfuscatedProfileId||receipt.obfuscatedProfileId===orderId)&&
   receipt.productIds?.length===1&&receipt.productIds[0]===sku(pack),'invalid_purchase_binding');
  if(receipt.state==='pending'&&!receipt.purchaseToken){
   orders.set(pack,{id:orderId,status:'pending'});
   return {pending:true};
  }
  check(['purchased','pending'].includes(receipt.state)&&typeof receipt.purchaseToken==='string'&&receipt.purchaseToken,'invalid_purchase_binding');
  orders.set(pack,{id:orderId,status:'pending'});
  const result=await api('verify',{order_id:orderId,purchaseToken:receipt.purchaseToken});
  const order=inspect(result,pack,orderId);
  return {verified:order.status==='verified',pending:order.status==='pending',canceled:['open','voided'].includes(order.status)};
 }
 async function recover(filter){
  const {purchases,unavailableTypes=[]}=await native.getPurchases({scope});
  check(Array.isArray(purchases));
  for(const receipt of purchases){
   const pack=ids.find(p=>sku(p)===receipt.productIds?.[0]);
   if(!pack||!validId(receipt.orderId)||receipt.productIds.length!==1||
     (filter&&filter!==pack))continue;
   try{
    // Google can return receipts bound to another character. Resolve the
    // profile under this character before forwarding any token.
    const result=await api('status',{order_id:receipt.orderId});
    const order=inspect(result,pack,receipt.orderId);
    if(order.status==='voided')continue;
    const outcome=await verify(receipt,pack,order.id);
    if(filter)return outcome;
   }catch(e){if(filter&&!/order_not_found/.test(e.code||e.message))throw e}
  }
  if(filter)check(!unavailableTypes.includes(products.get(filter)?.productType));
 }
 if(play)await recover();
 else for(const order of catalog.orders||[]){
  if(products.has(order.pack)&&['open','pending','rejected'].includes(order.status)){
   inspect({order,now:catalog.now},order.pack,order.id);
  }
 }
 function bank(result,pack){
  const order=inspect(result,pack);
  const current=order.id;
  const update=async(action,fields={})=>{
   const latest=await api(action,{order_id:current,...fields});
   inspect(latest,pack,current);
   return latest;
  };
  if(order.status==='verified')return {verified:true};
  check(order.status!=='voided');
  if(order.status==='open'){
   check(result.recipient&&['kind','assetSha256','accountName','accountNumber','bank'].every(k=>result.recipient[k]===catalog.recipient[k]));
   check(result.webMode===catalog.webMode&&(!special.includes(pack)||Number.isFinite(order.expiresAt)));
  }
  return transfer({win,env,character:actor(),price:prices[pack],result,
   status:()=>update('status'),submit:slip=>update('submit',{slip})});
 }
 async function resumeOrder(pack){
  const prior=orders.get(pack);
  check(prior);
  if(play){
   const result=await recover(pack);
   if(result)return result;
   const o=inspect(await api('status',{order_id:prior.id}),pack,prior.id);
   return {verified:o.status==='verified',pending:o.status==='pending',canceled:['open','voided'].includes(o.status)};
  }
  const result=await api('status',{order_id:prior.id});
  const order=inspect(result,pack,prior.id);
  const outcome=await bank(result,pack);
  if(order.expiresAt&&order.expiresAt<=result.now&&outcome.canceled)orders.delete(pack);
  return outcome;
 }
 async function start(pack,ticket){
  check(products.has(pack)&&special.includes(pack)===!!ticket);
  if(orders.has(pack))return resumeOrder(pack);
  if(play){
   const prior=await recover(pack);
   if(prior)return prior;
  }
  const key=ticket?.orderId??pack;
  if(!requests.has(key))requests.set(key,win.crypto.randomUUID());
  const result=await api('prepare',{pack_id:pack,request_id:requests.get(key),source:channel,
   ...(ticket?{timed_order_id:ticket.orderId}:{})});
  const order=inspect(result,pack,ticket?.orderId);
  if(ticket)check(order.expiresAt===ticket.expiresAt&&result.now<order.expiresAt,'offer_closed');
  if(!play)return bank(result,pack);
  if(order.status==='verified')return {verified:true};
  check(order.status==='open');
  const item=products.get(pack);
  actor();
  let receipt;
  try{
   receipt=await native.purchase({scope,productId:order.productId,productType:order.productType,
    basePlanId:order.basePlanId??null,expectedPrice:item.formattedPrice,currency:item.currency,
    obfuscatedAccountId:order.accountHash,obfuscatedProfileId:order.id});
  }catch(e){
   if(/purchase_cancelled|user_cancelled/i.test(e?.code||e?.message||String(e)))return {canceled:true};
   if(/item_already_owned/.test(e?.code||e?.message||String(e))){
    const prior=await recover(pack);
    if(prior)return prior;
   }
   throw e;
  }
  return verify(receipt,pack,order.id);
 }
 let busy=false;
 async function exclusive(action){
  check(!busy,'pending');
  busy=true;
  try{actor();return await action()}finally{busy=false}
 }
 if(play&&win.document?.addEventListener){
  const restore=()=>{
   if(!busy&&!win.document.hidden)void exclusive(()=>recover()).catch(()=>{});
  };
  win.document.addEventListener('visibilitychange',restore);
  win.addEventListener('pageshow',e=>{if(e.persisted)restore()});
 }
 return Object.freeze({channel,timed:offers,prices:Object.freeze(prices),
  orderState:pack=>orders.get(pack)?.status,
  buy:pack=>exclusive(()=>start(pack)),
  charge:ticket=>exclusive(()=>start(ticket.pack_id,ticket)),
  resume:pack=>exclusive(()=>resumeOrder(pack))});
}
