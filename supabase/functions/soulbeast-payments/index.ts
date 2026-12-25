import {withSupabase} from 'jsr:@supabase/server@^1';
import {createRemoteJWKSet,jwtVerify} from 'npm:jose@6.1.0';
// Server-only Google service account. Never include this module or credential in the app.
function googlePlayProvider({credentials,packageName,fetcher=fetch,subtle=crypto.subtle,now=()=>Date.now()}){
 let cached=null;
 const b64=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
 const json64=value=>b64(new TextEncoder().encode(JSON.stringify(value)));
 async function accessToken(){
  if(cached&&cached.until>now()+60000)return cached.token;
  if(credentials?.type!=='service_account'||!credentials.client_email||!credentials.private_key)throw Error('play_credentials_missing');
  const issued=Math.floor(now()/1000),header=json64({alg:'RS256',typ:'JWT'}),claims=json64({iss:credentials.client_email,scope:'https://www.googleapis.com/auth/androidpublisher',aud:'https://oauth2.googleapis.com/token',iat:issued,exp:issued+3600});
  const raw=Uint8Array.from(atob(credentials.private_key.replace(/-----[^-]+-----|\s/g,'')),c=>c.charCodeAt(0));
  const key=await subtle.importKey('pkcs8',raw,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['sign']);
  const assertion=header+'.'+claims+'.'+b64(await subtle.sign('RSASSA-PKCS1-v1_5',key,new TextEncoder().encode(header+'.'+claims)));
  const r=await fetcher('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion}),signal:AbortSignal.timeout(20000)});
  if(!r.ok)throw Error('play_authorization_failed');const v=await r.json();if(!v.access_token||!Number.isFinite(v.expires_in))throw Error('play_authorization_failed');cached={token:v.access_token,until:now()+Math.min(v.expires_in,3600)*1000};return cached.token;
 }
 const endpoint=(product,token)=>'https://androidpublisher.googleapis.com/androidpublisher/v3/applications/'+[packageName,'purchases','products',product,'tokens',token].map(encodeURIComponent).join('/');
 return {
  async authorized(url){if(!url.startsWith('https://androidpublisher.googleapis.com/androidpublisher/v3/applications/'+encodeURIComponent(packageName)+'/'))throw Error('invalid_google_api');const r=await fetcher(url,{headers:{Authorization:'Bearer '+await accessToken()},signal:AbortSignal.timeout(20000)});if(!r.ok){const e=Error('google_play_verification_failed');e.status=r.status;throw e;}return r.json();},
  async retrieve(product,token){const r=await fetcher(endpoint(product,token),{headers:{Authorization:'Bearer '+await accessToken()},signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error('google_play_verification_failed');return r.json();},
  async consume(product,token){const r=await fetcher(endpoint(product,token)+':consume',{method:'POST',headers:{Authorization:'Bearer '+await accessToken()},signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error('google_play_consume_failed');}
 };
}

// Extend the existing server-only OAuth provider with refund reconciliation.
function productionGoogle({base,credentials,packageName,fetcher=fetch}){
 return {...base,ready:!!credentials,
  async voided(pageToken){
   const query=new URLSearchParams({type:'1',includeQuantityBasedPartialRefund:'true',startTime:String(Date.now()-29*86400000),...(pageToken?{token:pageToken}:{})});
   return base.authorized('https://androidpublisher.googleapis.com/androidpublisher/v3/applications/'+encodeURIComponent(packageName)+'/purchases/voidedpurchases?'+query);
  }
 };
}

// Provider evidence is fetched on the server. Neither browser callbacks nor RTDN payloads grant coupons.
const payDemand=(ok,code)=>{if(!ok)throw Error(code);};
const payPublicOrder=o=>o?Object.fromEntries(['id','pack_id','provider','code','status','coupons','amount_satang','checkout_url','created_at','entitlement','settled','consumed'].map(k=>[k,o[k]])):null;
function productionPayments({catalog,command,snapshot,google,hash,now=()=>Date.now(),readiness={google_play:false}}){
 const call=(action,o,data={})=>command(action,o.account_id,{order_id:o.id,...data});
 const lookup=data=>command('locate',null,data);
 const get=(id,account)=>command('get',account,{order_id:id});
 async function apply(original,proof){
  for(let i=0;i<6;i++){
   const o=await get(original.id,original.account_id),state=await command('status',o.account_id,{});
   payDemand(o.financial_revision===original.financial_revision,'billing_busy_retry');
   const delta=proof.entitlement-o.entitlement,debt=state.debt;
   let body={...proof,financial_revision:o.financial_revision,debt_before:debt};
   if(delta){
    const s=await snapshot(o.game_env,o.code);payDemand(s.mode===o.game_env,'game_environment_mismatch');
    const rows=structuredClone(s.tables?.Coupons),row=rows?.slice(1).find(r=>r[0]===o.code);
    payDemand(row,'coupon_account_unavailable');const before=Number(row[2]);payDemand(Number.isSafeInteger(before)&&before>=0&&before<=1e9,'invalid_coupon_balance');
    row[2]=delta>=0?before+Math.max(0,delta-debt):Math.max(0,before+delta);payDemand(row[2]<=1e9,'invalid_coupon_balance');row[6]=now();
    Object.assign(body,{expected:s.revision,before,after:row[2],changes:{Coupons:rows}});
   }
   const r=await call('settle',o,body);if(!r.conflict)return r;
  }throw Error('billing_busy_retry');
 }
 async function playSync(o,token=o.purchase_token,{voided=false}={}){
  payDemand(o.provider==='google_play','wrong_payment_provider');payDemand(typeof token==='string'&&token.length>0&&token.length<=4096,'bad_purchase_token');
  const p=await google.retrieve(o.product_id,token);
  payDemand(p.obfuscatedExternalAccountId===o.account_hash&&p.obfuscatedExternalProfileId===o.id,'invalid_purchase_binding');
  payDemand(Number(p.quantity??1)===1&&p.purchaseType===undefined,'invalid_google_play_purchase');
  const tokenHash=await hash(token);payDemand(!o.token_hash||o.token_hash===tokenHash,'purchase_token_changed');
  o=await call('bind_play',o,{token_hash:tokenHash,purchase_token:token});
  if(p.purchaseState===2)return call('pending',o);
  if(voided||p.purchaseState===1)o=await call('voided',o);
  if(p.purchaseState===1||o.voided){
   if(!o.settled)return call('expire',o);
   return apply(o,{entitlement:0,status:'refunded',provider_order:p.orderId||o.provider_order,payment_intent:null});
  }
  payDemand(p.purchaseState===0&&/^GPA\./.test(p.orderId||''),'invalid_google_play_purchase');
  // A consumed token is valid only for the exact durable grant already recorded here.
  payDemand(p.consumptionState===0||(o.settled&&o.token_hash===tokenHash&&o.provider_order===p.orderId),'purchase_already_consumed');
  o=await apply(o,{entitlement:o.coupons,status:'credited',provider_order:p.orderId,payment_intent:null});
  try{if(p.consumptionState===0)await google.consume(o.product_id,token);o=await call('consumed',o);}catch{/* Durable token and worker retry survive process death. */}
  return o;
 }
 // Web top-ups use sb_manual_topup. Orders from the retired card provider are history only.
 async function refresh(o){return o.provider!=='google_play'?o:o.purchase_token?playSync(o):call('checked',o);}
 async function handle(user,b){
  const cfg=await command('settings',null,{});
  if(b.action==='catalog')return {ok:true,mode:'production',packageName:catalog.packageName,gameEnvironment:cfg.game_env,
   enabled:{google_play:cfg.play_enabled&&readiness.google_play},packs:catalog.packs};
  payDemand(user?.id&&user.email_confirmed_at,'verified_account_required');
  if(b.action==='request_delete')return {ok:true,...await command('request_delete',user.id,{confirmed:b.confirmed===true})};
  if(b.action==='status'){
   const state=await command('status',user.id,{});
   // Older renames already exist in the game but can predate registry syncing.
   // Resolve only this account's recipients; codes and ownership never change.
   const characters=await Promise.all((state.characters||[]).map(async c=>{
    try{
     const s=await snapshot(c.game_env||cfg.game_env,c.code);
     if(s.mode!==(c.game_env||cfg.game_env))return c;
     const row=s.tables?.Camps?.slice(1).find(r=>r[0]===c.code);
     const profile=row&&JSON.parse(String(row[1]));
     return typeof profile?.name==='string'&&profile.name.trim()?{...c,name:profile.name}:c;
    }catch{return c;}
   }));
   return {ok:true,...state,characters};
  }
  if(b.action==='create'){
   payDemand(readiness.google_play,'provider_not_configured');
   payDemand(catalog.packs.some(p=>p.id===b.pack_id)&&/^[A-Z0-9]{12,16}$/.test(b.code||'')&&/^[a-f0-9-]{36}$/i.test(b.request_id||''),'bad_order');
   const o=await command('reserve',user.id,{provider:'google_play',code:b.code,pack_id:b.pack_id,request_id:b.request_id,account_hash:await hash('soulbeast:production:'+catalog.packageName+':'+user.id)});
   return {ok:true,order:{...payPublicOrder(o),productId:o.product_id,accountHash:o.account_hash}};
  }
  const o=await get(b.order_id,user.id);
  if(b.action==='verify'){const result=await playSync(o,b.purchaseToken);return {ok:true,credited:result.settled&&result.status==='credited',pending:result.status==='pending',order:payPublicOrder(result)};}
  if(b.action==='refresh')return {ok:true,order:payPublicOrder(await refresh(o))};
  throw Error('bad_billing_action');
 }
 async function playNotification(n){
  payDemand(n.packageName===catalog.packageName,'play_package_mismatch');if(n.testNotification)return {ok:true,test:true};
  const v=n.oneTimeProductNotification||n.voidedPurchaseNotification;payDemand(v?.purchaseToken,'bad_notification');
  // Notifications are hints. Retrieve the actual purchase from Google before resolving its opaque order ID.
  let o=await lookup({token_hash:await hash(v.purchaseToken)});
  if(!o){payDemand(v.sku,'notification_needs_reconciliation');const p=await google.retrieve(v.sku,v.purchaseToken);o=await lookup({order_id:p.obfuscatedExternalProfileId});}
  payDemand(o,'notification_order_not_found');payDemand(!v.sku||v.sku===o.product_id,'invalid_purchase_binding');
  await playSync(o,v.purchaseToken,{voided:!!n.voidedPurchaseNotification});return {ok:true};
 }
 async function reconcile(){
  let failed=0,checked=0;for(const o of await command('queue',null,{})){try{await refresh(o);checked++;}catch{failed++;await call('checked',o);}}
  // Read all pages from a rolling window: old refunds and consumed purchases need no open app.
  if(google.ready??readiness.google_play){let page;do{const v=await google.voided(page);for(const p of v.voidedPurchases||[]){const o=await lookup({token_hash:await hash(p.purchaseToken)});if(o)try{await playSync(o,p.purchaseToken,{voided:true});}catch{failed++;}}page=v.tokenPagination?.nextPageToken;}while(page);}
  return {ok:failed===0,checked,failed};
 }
 return {handle,playNotification,reconcile};
}

// Server administrators only. No checkout, payment, ledger or settings writes.
async function paymentCheckAuthorized(headers,env,hash){
 const supplied=headers.get('apikey');if(!supplied)return false;
 let configured;try{configured=JSON.parse(env('SUPABASE_SECRET_KEYS')||'{}');}catch{return false;}
 const keys=[env('SUPABASE_SERVICE_ROLE_KEY'),...Object.values(configured)].filter(k=>typeof k==='string'&&k.length>=20);
 const digest=await hash(supplied);for(const key of keys)if(digest===await hash(key))return true;
 return false;
}
const PROD_CATALOG={"version":1,"currency":"thb","packageName":"com.soulbeastgame.app","gameEnvironment":"test","packs":[{"id":"first-10","coupons":10,"amountSatang":3500,"promotion":true,"productId":"soulbeast_first_10","names":["โปรโมชั่น 10 คูปอง","First purchase: 10 coupons","首购10张兑换券"]},{"id":"first-50","coupons":50,"amountSatang":15000,"promotion":true,"productId":"soulbeast_first_50","names":["โปรโมชั่น 50 คูปอง","First purchase: 50 coupons","首购50张兑换券"]},{"id":"first-100","coupons":100,"amountSatang":27500,"promotion":true,"productId":"soulbeast_first_100","names":["โปรโมชั่น 100 คูปอง","First purchase: 100 coupons","首购100张兑换券"]},{"id":"normal-5","coupons":5,"amountSatang":3500,"promotion":false,"productId":"soulbeast_normal_5","names":["5 คูปอง","5 coupons","5张兑换券"]},{"id":"normal-10","coupons":10,"amountSatang":7000,"promotion":false,"productId":"soulbeast_normal_10","names":["10 คูปอง","10 coupons","10张兑换券"]},{"id":"normal-50","coupons":50,"amountSatang":30000,"promotion":false,"productId":"soulbeast_normal_50","names":["50 คูปอง","50 coupons","50张兑换券"]},{"id":"normal-100","coupons":100,"amountSatang":55000,"promotion":false,"productId":"soulbeast_normal_100","names":["100 คูปอง","100 coupons","100张兑换券"]},{"id":"normal-200","coupons":200,"amountSatang":100000,"promotion":false,"productId":"soulbeast_normal_200","names":["200 คูปอง","200 coupons","200张兑换券"]}]};
const PUBSUB_KEYS=createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));
const ORIGINS=['https://soulbeast.online','https://www.soulbeast.online','https://gusgoat.github.io','https://localhost'];
const utf8=new TextEncoder();
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',utf8.encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
const secureEqual=async(a,b)=>!!a&&!!b&&(await sha(a))===(await sha(b));
const response=(v,status=200)=>Response.json(v,{status});
const handler=withSupabase({auth:'none'},async(req,ctx)=>{
 try{
  const url=new URL(req.url),route=url.pathname.split('/').at(-1),db=ctx.supabaseAdmin;
  const rpc=async(name,args)=>{const r=await db.rpc(name,args);if(r.error){const k=['promotion_unavailable','character_not_owned','request_changed','order_not_found','order_rate_limit','billing_review_required','purchases_disabled','purchase_token_changed','invalid_purchase_binding','grant_required'].find(c=>String(r.error.message).includes(c));throw Error(k||'billing_database_unavailable');}return r.data;};
  const command=(action,account,data)=>rpc('sb_pay_command',{p_action:action,p_account:account,p_data:data});
  const settings=await command('settings',null,{});payDemand(settings?.game_env===PROD_CATALOG.gameEnvironment,'game_environment_mismatch');
  const sa=Deno.env.get('GOOGLE_PLAY_PRODUCTION_SERVICE_ACCOUNT_JSON'),credentials=sa?JSON.parse(sa):null;
  const google=productionGoogle({base:googlePlayProvider({credentials,packageName:PROD_CATALOG.packageName}),credentials,packageName:PROD_CATALOG.packageName});
  const readiness={google_play:!!credentials&&Deno.env.get('SB_PAY_PLAY_ENABLED')==='true'};
  const service=productionPayments({catalog:PROD_CATALOG,command,snapshot:(env,code)=>rpc('sb_engine_snapshot',{p_env:env,p_code:code,p_request:crypto.randomUUID()}),google,hash:sha,readiness});
  if(req.method!=='POST')return response({ok:false,error:'method_not_allowed'},405);
  const raw=await req.text();payDemand(raw.length<=250000,'body_too_large');
  const bearer=req.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1];
  if(route==='play-notifications'){
   const audience=Deno.env.get('SB_PAY_RTDN_AUDIENCE'),email=Deno.env.get('SB_PAY_RTDN_SERVICE_ACCOUNT_EMAIL');payDemand(audience&&email&&bearer,'notification_auth_required');
   const {payload}=await jwtVerify(bearer,PUBSUB_KEYS,{issuer:['https://accounts.google.com','accounts.google.com'],audience});
   payDemand(payload.email===email&&payload.email_verified===true,'notification_auth_required');
   const body=JSON.parse(raw);payDemand(body.subscription===Deno.env.get('SB_PAY_RTDN_SUBSCRIPTION')&&typeof body.message?.data==='string','bad_notification');
   return response(await service.playNotification(JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(body.message.data),c=>c.charCodeAt(0))))));
  }
  if(route==='reconcile'){
   const workerSecret=Deno.env.get('SB_PAY_RECONCILE_SECRET');payDemand(workerSecret?.length>=32&&await secureEqual(bearer,workerSecret),'worker_auth_required');
   const result=await service.reconcile();return response(result,result.ok?200:503);
  }
  payDemand(raw.length<=16384,'body_too_large');const body=JSON.parse(raw);
  if(body.action==='play_connection_check'){
   payDemand(await paymentCheckAuthorized(req.headers,name=>Deno.env.get(name),sha),'diagnostic_auth_required');
    let apiAccessible=false,error,httpStatus;
    try{payDemand(google.ready,'play_credentials_missing');await google.voided();apiAccessible=true;}
    catch(e){error=['play_credentials_missing','play_authorization_failed'].includes(e.message)?e.message:'google_play_api_unavailable';httpStatus=e.status;}
    const result={ok:apiAccessible,readOnly:true,credentialsConfigured:google.ready,credentialIdentityMatches:credentials?.client_email==='soulbeast-payments@soulbeast-billing.iam.gserviceaccount.com',apiAccessible,...(error?{error}:{}),...(httpStatus?{httpStatus}:{}),
     rtdnConfigured:!!Deno.env.get('SB_PAY_RTDN_AUDIENCE')&&!!Deno.env.get('SB_PAY_RTDN_SERVICE_ACCOUNT_EMAIL')&&!!Deno.env.get('SB_PAY_RTDN_SUBSCRIPTION'),
     salesSwitches:{google_play:settings.play_enabled===true},purchaseTested:false,ledgerWrites:0};
    return response(result,result.ok?200:503);
  }
  if(body.action==='catalog')return response(await service.handle(null,body));
  payDemand(bearer,'login_required');const {data,error}=await db.auth.getUser(bearer);payDemand(!error&&data?.user?.email_confirmed_at,'verified_account_required');
  return response(await service.handle(data.user,body));
 }catch(e){
  const known=['login_required','verified_account_required','purchases_disabled','provider_not_configured','promotion_unavailable','character_not_owned','bad_order','order_not_found','request_changed','billing_busy_retry','billing_review_required','invalid_purchase_binding','bad_purchase_token','purchase_token_changed','purchase_order_changed','invalid_google_play_purchase','purchase_already_consumed','coupon_account_unavailable','notification_auth_required','worker_auth_required','bad_notification','notification_order_not_found','notification_needs_reconciliation','game_environment_mismatch','billing_database_unavailable'];
  const code=e.message==='diagnostic_auth_required'?e.message:known.includes(e.message)?e.message:'payment_service_unavailable';return response({ok:false,error:code},['diagnostic_auth_required','login_required','verified_account_required','notification_auth_required','worker_auth_required'].includes(code)?401:['purchases_disabled','provider_not_configured','billing_database_unavailable','payment_service_unavailable'].includes(code)?503:409);
 }
});
export default {async fetch(req){
 const origin=req.headers.get('origin');if(origin&&!ORIGINS.includes(origin))return response({ok:false,error:'origin_not_allowed'},403);
 const r=req.method==='OPTIONS'?new Response(null,{status:204}):await handler(req),h=new Headers(r.headers);
 if(origin)h.set('Access-Control-Allow-Origin',origin);h.set('Vary','Origin');h.set('Cache-Control','no-store');h.set('Access-Control-Allow-Headers','authorization,apikey,content-type');h.set('Access-Control-Allow-Methods','POST,OPTIONS');return new Response(r.body,{status:r.status,headers:h});
}};
