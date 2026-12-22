// Rewards and merchandising arithmetic only. No wallet changes or payment authority.
(function(root){
'use strict';
const packs=Object.freeze({
  family:Object.freeze({name:'Family',usd:1,bonus:5,daily:2}),
  ultimate:Object.freeze({name:'Ultimate',usd:5,bonus:50,daily:5}),
  evolution:Object.freeze({name:'Evolution',usd:10,dragon:100,each:30,count:12,step:5})
});
function value(id,days=30){
 const p=packs[id];
 if(!Number.isInteger(days)||days<1||days>31)throw RangeError('days');
 const coupons=p.daily?p.bonus+days*p.daily:p.each*p.count;
 return {coupons,total:coupons+(p.dragon||0)};
}
// Compare the same currency, in minor units. Do not display estimates on incomplete price data.
function percentage(id,price,base,days=30){
 if(!price||!base||!price.currency||price.currency!==base.currency||
   ![price.amount,base.amount,base.coupons].every(x=>Number.isSafeInteger(x)&&x>0))return null;
 return Math.round(value(id,days).total*base.amount*100/(price.amount*base.coupons));
}
function tiers(level){
 const p=packs.evolution;
 return Array.from({length:p.count},(_,i)=>(i+1)*p.step).filter(x=>x<=level);
}
function advertised(id){
 const currency="USD";
 return percentage(id,{currency,amount:packs[id].usd*100},{currency,amount:100,coupons:5});
}
const rules=Object.freeze({packs,value,percentage,tiers,advertised});
if(typeof module==='object'&&module.exports)module.exports=rules;
else root.SBPavilionRules=rules;
})(globalThis);


// Adapts the private reward service DTO, with no authority to grant anything.
// Provide transport after a character has been authenticated on the server.
(function(root){
 'use strict';
 const {packs,tiers}=root.SBPavilionRules;
 function unpack(result){
  const items=result.keys.map(key=>{
   const [tag,name,last]=key.split('/');
   if(tag==='coins')return {key,id:'free',kind:'coins',qty:result.coins};
   if(tag==='bonus')return {key,id:name,kind:'coupons',qty:packs[name].bonus};
   if(tag==='family'||tag==='ultimate')return {key,id:tag,kind:'coupons',qty:packs[tag].daily};
   if(key==='evolution/astral_dragon')return {key,id:tag,kind:'dragon',qty:1};
   if(tag==='evolution'&&name==='lv'&&tiers(60).includes(Number(last)))return {key,id:tag,kind:'coupons',qty:packs.evolution.each};
   throw Error('Unexpected reward key');
  });
  for(const kind of ['coins','coupons','dragon']){
   const qty=items.reduce((a,b)=>a+(b.kind===kind?b.qty:0),0);
   if(qty!==(kind==='dragon'?Number(result.companion==='astral_dragon'):result[kind]))throw Error('Inconsistent reward result');
  }
  return items;
 }
 function create({who,channel,readRewards,claimRewards,purchase,orderState}){
  let request;
  const bridge={orderState,
   async snapshot(){
    const r=await readRewards();
    const items=unpack(r);
    const active=Object.fromEntries(Object.keys(r.active).map(k=>[k,true]));
    const claimed=active.evolution?tiers(r.level).filter(lv=>!r.keys.includes('evolution/lv/'+lv)):[];
    if(r.campFull)items.push({id:'evolution',kind:'dragon',key:'evolution/astral_dragon',qty:1});
    return {level:r.level,day:r.day,who,channel,active,periods:r.active,items,claimed,full:r.campFull};
   }
  };
  if(purchase)bridge.buy=async id=>{
   if(!Object.hasOwn(packs,id))throw Error('Unknown pack');
   const receipt=await purchase(id);
   if(receipt?.canceled)return {canceled:true};
   return {pending:receipt?.verified!==true};
  };
  if(claimRewards)bridge.claim=async()=>{
   request??=crypto.randomUUID();
   const result=await claimRewards(request);
   const items=unpack(result);
   request=null;
   return items;
  };
  return Object.freeze(bridge);
 }
 root.createPavilionBridge=create;
})(globalThis);


// One panel for the coupon shop, pavilion and Lv.6 introduction.
// The game bundle never contains preview grants, a wallet, or the demo clock.
(()=>{
 'use strict';
 const {packs,value,advertised,tiers}=window.SBPavilionRules;
 const art={"family": "../../assets/shop/coupons-5.png.webp", "ultimate": "../../assets/shop/coupons-50.png.webp", "evolution": "../../assets/pavilion/nebiros.webp", "evoArt": "../../assets/pavilion/special/evolution.webp", "elder": "../../tools/town-walk-demo/spring-elder.webp", "merchant": "../../assets/ui/dialogue-20261103/npc-coupon.png.webp", "coin": "../../assets/skills/painted-v2/me_coinbomb.webp"};
 const css=":host{display:block;color:#fff3d5;font:500 14px/1.35 Anuphan,Tahoma,sans-serif;--amber:#ffda8d;color-scheme:dark;text-align:left;letter-spacing:normal}\n*{box-sizing:border-box}\nbutton{font:inherit;line-height:inherit;color:inherit;cursor:pointer;appearance:none;text-align:center;background:none;border:none;padding:0;margin:0;touch-action:manipulation;transition:filter .16s}\n@media(hover:hover){button:hover{filter:brightness(1.18)}}\nbutton:active{filter:brightness(1.38)}\nbutton:focus-visible{outline:2px solid #a3f7f3;outline-offset:-3px}\nbutton:disabled{cursor:default}\n.shell{width:min(calc(100vw - 16px),440px);height:min(calc(100dvh - 20px),760px);border-radius:12px;border:1px solid #e5bf73;background:linear-gradient(#061925a1,#081420f7 58%,#06141cee),url(\"../../assets/ui/menu-theme/panel-market.webp\") center/cover,#071c26;box-shadow:0 9px 45px #000b,inset 0 0 22px #03101f;padding:15px;position:relative;display:grid;grid-template-rows:auto minmax(0,1fr) auto;gap:10px;isolation:isolate}\n.shell:after{content:\"\";position:absolute;inset:0;pointer-events:none;z-index:3;border:18px solid transparent;border-image:url(\"../../assets/ui/dialogue-20261103/dialog-frame.png.webp\") 90 stretch}\nheader{position:relative;display:flex;align-items:center;min-height:110px;isolation:isolate;padding:4px 83px 9px 4px;border-bottom:1px solid #bd965a77;background:radial-gradient(ellipse at 75% 94%,#136b684a,transparent 70%)}\nheader img{position:absolute;right:5px;bottom:0;z-index:-1;width:28%;height:101%;object-fit:contain;object-position:bottom}\nheader:after{content:\"◆\";position:absolute;background:#112631;bottom:-8px;color:#d59a50;left:50%;font-size:10px;padding:0 6px;transform:translateX(-50%)}\nh1{font-family:Chonburi,Anuphan,serif;color:#ffe5aa;text-shadow:0 2px 3px #000;font-size:clamp(18px,5.7vw,24px);line-height:1.42;margin:3px 0 4px;font-weight:400}\n.eyebrow{font-size:12px;font-weight:700;letter-spacing:.55px;color:#73dccd}\n.lead{font-size:13px;color:#f7ebd0;max-width:30em;text-shadow:1px 1px 3px #000}\n.cross{display:grid;place-items:center;position:absolute;right:-3px;top:-4px;height:34px;width:34px;background:linear-gradient(#214954,#0a202b);border-radius:50%;border:1px solid #dfb467;box-shadow:0 3px 6px #0008,inset 0 0 0 3px #091621cc;font:24px/1 Arial;color:#ffdfa0}\nmain{min-height:0;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#b59355 #13222a}\n.deck,.rows{display:grid;gap:9px;min-height:100%;grid-template-rows:repeat(3,minmax(132px,1fr))}\n.family{--rim:#59c8bc;--flame:#118b81;--tint:#9ff9db;--shade:#0a383d}\n.ultimate{--rim:#d9a147;--flame:#bc6810;--tint:#ffe39a;--shade:#49311c}\n.evolution{--rim:#ab9bff;--flame:#603bcb;--tint:#e4ceff;--shade:#2d2352}\n.offer{position:relative;display:grid;grid-template-columns:32% 1fr;align-items:center;text-align:left;isolation:isolate;border-radius:10px;overflow:hidden;gap:5px;background:linear-gradient(107deg,var(--shade),#081424 83%);border:1px solid var(--rim);box-shadow:inset 0 0 0 3px #030d18a6,inset 0 0 0 4px #ffe29833;padding:10px 12px 10px 6px}\n.offer:after{content:\"\";inset:0;position:absolute;pointer-events:none;z-index:-1;background:radial-gradient(ellipse at 10% 50%,var(--flame),transparent 56%);opacity:.53}\n.offer.evolution:before{content:\"\";inset:0;position:absolute;background:linear-gradient(to right,#1704280a 5%,#120b24 90%),url(\"../../assets/ui/element-card-scenes/element-dragon.webp\") center/cover;opacity:.55;z-index:-1}\n.offer .art{display:grid;place-items:center;position:relative;width:100%;height:100%;min-height:60px}\n.art:before{content:\"\";position:absolute;width:82%;aspect-ratio:1;border:1px solid var(--rim);border-radius:50%;box-shadow:0 0 0 5px #ffc86614,0 0 36px var(--flame),inset 0 0 19px var(--flame);opacity:.45}\n.art img{position:absolute;width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 5px 4px #0008)}\n.evolution .art img{transform:scale(1.06);transform-origin:60% 50%}\n.copy{display:flex;flex-direction:column;align-items:flex-start;gap:1px;min-width:0;text-shadow:0 1px 3px #020a12;padding-bottom:29px}\n.line{display:flex;align-items:center;justify-content:space-between;width:100%;gap:4px}\n.line b{font:700 clamp(16px,4.8vw,21px)/1.25 Georgia,serif;color:var(--tint)}\n.ratio{border:1px solid var(--rim);background:linear-gradient(140deg,var(--shade),#0b1728);border-radius:5px;font:bold 16px/1.35 Georgia,serif;white-space:nowrap;letter-spacing:.2px;color:var(--tint);padding:1px 7px;box-shadow:0 1px 4px #0006}\nstrong{font-weight:700;color:#ffedc7;font-size:15px}\n.copy strong{margin-top:3px}\nsmall{display:block;color:#d7e6ef;font-size:13px;line-height:1.4}\n.condition{color:var(--tint);font-size:12px}\n.price{display:flex;align-items:center;position:absolute;bottom:10px;left:34%;right:12px;background:linear-gradient(#ffe6a7,#c79246);box-shadow:inset 0 0 0 1px #ffe08c,inset 0 0 0 3px #9d672784,0 1px 4px #0009;border-radius:6px;font-weight:700;justify-content:center;color:#2c1c12;min-height:28px;font-size:14px}\n.price i{font:20px Georgia;position:absolute;right:10px}\nfooter{display:flex;flex-direction:column;gap:8px}\n.meta{text-align:center;font-size:12px;color:#c2d4d7;line-height:1.55}\n.meta div:first-child:not(:only-child){color:#f3d693}\n.meta strong{display:block;font-size:14px;color:#acffe2}\n.actions{display:flex;gap:8px;justify-content:center}\n.actions button{flex:1;min-height:42px;font-weight:700;white-space:nowrap;border:1px solid #dbb164;border-radius:8px;box-shadow:inset 0 0 0 2px #0710218c,0 2px 3px #0008;padding:4px 14px;background:linear-gradient(#295361,#091e29)}\n.actions .primary{color:#261808;background:linear-gradient(#ffeab2,#cf9a47);font-size:16px;text-shadow:0 1px #ffffff40;flex:2}\n.actions .off{opacity:.8}\n.rows{grid-template-rows:repeat(4,minmax(85px,1fr))}\n.row{text-align:left;display:grid;grid-template-columns:18% 1fr;gap:0 10px;align-content:center;align-items:center;padding:10px 12px;border-radius:8px;border:1px solid var(--rim,#dabc74);background:linear-gradient(120deg,var(--shade,#473518),#081726 86%)}\n.row img{border-radius:8px;grid-row:span 2;object-fit:contain;width:100%}\n.row b{font-size:17px;color:var(--tint,#ffe3a9)}\n.qty{font-size:14px;font-weight:bold;color:#ffe7a4}\n.spot{display:flex;gap:16px;align-items:center;background:radial-gradient(ellipse at left,var(--shade),transparent 87%);border-bottom:1px solid #b18b4c55;padding:6px 10px}\n.spot img{width:36%;height:130px;object-fit:contain;filter:drop-shadow(0 2px 11px var(--flame))}\n.spot>div{flex:1}\n.spot .line{margin-bottom:6px;flex-wrap:wrap}\n.spot strong{display:block}\n.spot small{margin-bottom:6px}\n.notes{padding:0 4px;color:#e4eef3}\np{margin:.7em 0;line-height:1.48}\n.gold{color:#ffdd94}\n.track{display:grid;grid-template-columns:repeat(6,1fr);gap:4px}\n.track span{color:#cccde3;background:#171934;border:1px solid #544e72;text-align:center;font-size:12px;padding:5px 0;border-radius:5px}\n.track b{display:block;color:#ffdfa7}\n.track .picked{background:#144c48;color:#b2fbe7}\n.track .available{background:#493877;border-color:#d6b3ff}\n.waiting{padding:32px;text-align:center}\n@media(max-width:358px){\n .shell{padding:11px}.lead,.meta,small{font-size:11px}.copy strong{font-size:13px}.line b{font-size:16px}.ratio{font-size:14px}.actions button{font-size:13px;padding:4px 9px}\n}\n@media(max-height:755px) and (orientation:portrait){\n .shell{padding:12px;gap:7px}header{min-height:83px}\n .deck{gap:6px;grid-template-rows:repeat(3,minmax(124px,1fr))}\n .offer{padding-top:7px;padding-bottom:7px}.price{bottom:7px;min-height:25px}\n .copy{gap:0;padding-bottom:26px}.line b{font-size:17px}.ratio{font-size:15px}.copy strong{margin-top:1px;font-size:14px}\n .meta{font-size:11px}footer{gap:5px}.actions button{min-height:37px}\n}\n@media(min-width:536px) and (orientation:landscape){\n .shell{width:min(calc(100vw - 20px),930px);height:min(calc(100dvh - 14px),490px);padding:12px 16px;gap:7px}\n header{min-height:62px;padding:0 78px 6px 7px}\n header>div{display:grid;grid-template-columns:auto 1fr;column-gap:18px;align-items:center}\n .eyebrow{grid-column:1/3;font-size:11px}\n h1{font-size:21px;margin:0}.lead{font-size:12px;max-width:35em}\n header img{height:102%;right:28px;width:74px}\n .cross{right:-5px;top:1px}\n .deck,.rows{grid-template-columns:repeat(3,1fr);grid-template-rows:minmax(185px,1fr);gap:9px;height:100%}\n .offer{display:flex;flex-direction:column;padding:9px 11px 40px;gap:0}\n .offer .art{flex:1;min-height:36px;height:auto}\n .art:before{height:81%;width:auto}\n .art img{height:98%}.evolution .art img{transform:scale(1.04);transform-origin:50% 60%}\n .copy{width:100%;padding:0;align-items:center;text-align:center;gap:0}\n .line b{font-size:18px}.ratio{font-size:15px}\n .copy strong{font-size:14px}.copy small{font-size:12px}\n .price{left:10px;bottom:8px;right:10px}\n footer{flex-direction:row;justify-content:space-between;align-items:center;gap:8px;min-height:40px}\n .meta{text-align:left;font-size:12px}\n .actions button{min-width:92px;min-height:38px}.actions button.primary{min-width:155px}\n .rows{grid-template-columns:repeat(4,minmax(0,1fr));grid-template-rows:minmax(160px,1fr)}\n .row{display:flex;flex-direction:column;padding:8px;gap:5px;text-align:center;justify-content:center}\n .row img{height:42%;object-fit:contain}\n .row b{font-size:17px}.qty{font-size:14px}\n .detail{display:grid;grid-template-columns:33% 1fr;height:100%;gap:14px;align-items:safe center}\n .spot{flex-direction:column;text-align:center;gap:2px;padding:5px;margin:0}\n .spot img{width:100%;height:clamp(65px,24dvh,160px)}\n .spot>div{width:100%}.notes{font-size:13px}.notes p{margin:4px 0}\n .track span{padding:2px}\n}\n@media(max-height:395px) and (min-width:536px){\n .shell{gap:5px;padding:10px 13px}header{min-height:52px}.offer{padding-top:5px}.copy strong{margin-top:2px}\n .meta{font-size:11px}.lead{font-size:11px}.meta strong{font-size:12px}\n .notes{font-size:12px}.track span{font-size:11px}.row small{font-size:11px}\n}\n\n@media(min-width:536px) and (orientation:landscape){.meta{padding-left:7px}.actions{padding-right:3px}.offer{padding-top:10px}header{padding-left:12px}}\n@media(max-height:355px) and (orientation:landscape) and (min-width:536px){\n .shell{gap:4px}.deck{grid-template-rows:minmax(163px,1fr)}.offer{padding:5px 6px 35px}.price{bottom:6px;min-height:26px}\n .copy strong{font-size:13px;margin-top:1px}.copy small{font-size:11px}\n}\n@media(max-height:650px) and (orientation:portrait){\n .shell{gap:5px;padding:10px 12px}h1{font-size:17px}.lead{font-size:11px}header{min-height:64px}\n .deck{grid-template-rows:repeat(3,minmax(112px,1fr))}\n .copy strong,.copy small{line-height:1.28}.meta{line-height:1.35}\n .copy{padding-bottom:22px}.price{min-height:22px}.actions button{min-height:34px}.eyebrow{font-size:11px}\n}\n\n@media(min-width:536px) and (max-width:639px) and (orientation:landscape){\n .shell{padding:10px 12px;gap:4px}.line b{font-size:16px}.ratio{font-size:13px;padding:1px 4px}\n .deck,.rows{gap:5px}.offer{padding-inline:7px}.price{font-size:13px}\n .meta{font-size:10px}.actions button.primary{min-width:116px}.actions button{min-width:64px;padding-inline:8px;font-size:13px}\n header{padding:2px 70px 4px 9px;min-height:49px}header>div{column-gap:9px}.lead{font-size:11px}h1{font-size:17px}\n .row{padding-inline:4px}.spot .line{justify-content:center}.detail{gap:5px}\n}\n\n\n.detail.evolution .spot{flex-direction:column;gap:5px;padding:2px 4px 7px}\n.detail.evolution .spot img{width:100%;height:clamp(110px,24dvh,205px);object-fit:contain;filter:none}\n.detail.evolution .spot>div{width:100%}\n.actions:has([data-act=timed]) button{min-width:0;white-space:normal;padding-inline:7px;font-size:13px}\n@media(min-width:536px) and (orientation:landscape){\n .detail.evolution{grid-template-columns:43% 1fr}\n .detail.evolution .spot img{height:clamp(66px,28dvh,180px)}\n .detail.evolution .spot{gap:3px;padding:0}\n .detail.evolution .spot small{margin:0}\n}\n\n.detail.evolution .notes p{margin:5px 0}\n.detail.evolution .notes p:empty{display:none}\n@media (orientation:portrait){\n .shell.details:has(.detail.evolution) header{min-height:80px}\n .detail.evolution .spot img{height:clamp(85px,23dvh,188px)}\n .detail.evolution .notes{font-size:13px}\n .detail.evolution .spot .line,.detail.evolution .spot small{margin-bottom:1px}\n}\n@media(orientation:portrait) and (max-height:739px){\n .detail.evolution .spot img{height:clamp(72px,20dvh,150px)}\n .detail.evolution .notes{font-size:12px}\n .detail.evolution .track span{padding:3px 0;font-size:11px}\n .shell.details:has(.detail.evolution) header{min-height:62px}\n}\nbutton{-webkit-tap-highlight-color:transparent}\n@media (orientation:portrait) and (max-height:615px){\n .detail.evolution .spot{display:grid;grid-template-columns:46% minmax(0,1fr);padding-bottom:3px}\n .detail.evolution .spot img{height:auto}\n .detail.evolution .spot .line{gap:1px}\n .detail.evolution .spot .line b{font-size:14px}\n .detail.evolution .spot strong,.detail.evolution .spot b.gold{font-size:12px}\n .detail.evolution .notes p{margin:3px 0}\n}\n@media (orientation:landscape) and (max-height:345px){\n .detail.evolution .spot{line-height:1.22}\n .detail.evolution .spot img{height:25dvh}\n .detail.evolution .notes p{margin:2px 0;line-height:1.28}\n .detail.evolution .track span{padding:2px 0}\n}\n";
 const n=x=>Number(x).toLocaleString('en-US');
 const text=v=>String(v??'').replace(/[&<>"']/g,x=>'&#'+x.charCodeAt(0)+';');
 const i18n=(th,en,zh)=>{const lang=document.documentElement.lang;return /^zh/i.test(lang)?zh:/^en/i.test(lang)?en:th};
 const t=i18n;
 const ids=Object.keys(packs);
 const img=(id,label='')=>'<img alt="'+text(label)+'" src="'+art[id]+'" draggable="false">';
 const neb=t('เนบิวรอส','Nebiros','星空龙');
 const coupon=t('คูปอง','coupons','兑换券');
 const rate=t('มูลค่าเทียบกับการซื้อปกติ 1 USD = 5 คูปอง','Reference · 1 USD = 5 standard coupons','普通购买基准 1 USD = 5 张兑换券');
 const elderName=t('ท่านปู่เคราขาว','Whitebeard','白须老人');
 const place=t('ศาลากลางบ่อน้ำในเมืองหลวง','Pond pavilion in the capital','首都池心亭');
 const month=t('เดือน','month','月');
 const once=t('ครั้งเดียว','once','一次性');
 const cancel=t('กลับ','Back','返回');
 const close=t('ปิด','Close','关闭');
 const ok=t('เข้าใจแล้ว','Got it','知道了');
 const locationTip=t('ซื้อได้ที่ร้านคูปองหรือที่ศาลา รับของทั้งหมดกับท่านปู่เคราขาว','Buy at the coupon shop or pavilion. Collect everything from Whitebeard.','可在兑换券商店或凉亭购买，所有奖励需向白须老人领取。');
 const freeTip=t('รับเหรียญฟรีทุกวัน 150 × เลเวล','Free every day · 150 coins × level','每日免费领取等级 × 150 金币');
 const button=(id,title,style='')=>'<button type="button" data-act="'+id+'" class="'+style+'">'+title+'</button>';
 const price=id=>text(window.SBPavilionPrices?.[id]??('$'+packs[id].usd))+' / '+(packs[id].daily?month:once);
 const boon=id=>id==='evolution'?t('เนบิวรอส + 360 คูปอง','Nebiros + 360 coupons','星空龙 + 360 张兑换券'):value(id).coupons+' '+coupon;
 const condition=id=>id==='evolution'?t('รวมเมื่อถึง Lv.60','by Lv.60','达到 Lv.60'):t('รวมเมื่อรับครบ 30 วัน','over 30 claims','领取满 30 天');
 function short(id){
  const p=packs[id];
  return id==='evolution'?t('ทุก 5 เลเวล รับ 30 คูปอง','30 coupons every 5 levels','每 5 级领取 30 张'):t('โบนัส '+p.bonus+' + วันละ '+p.daily,p.bonus+' bonus + '+p.daily+' daily','奖励 '+p.bonus+' + 每日 '+p.daily);
 }
 function badge(id){return '<span class="ratio">'+n(advertised(id))+'%</span>'}
 function sum(items,key){return items.filter(x=>x.kind===key).reduce((a,b)=>a+b.qty,0)}
 function amounts(items){
  return [sum(items,'coins')?n(sum(items,'coins'))+' '+t('เหรียญ','coins','金币'):'',
   sum(items,'coupons')?n(sum(items,'coupons'))+' '+coupon:'',sum(items,'dragon')?neb:''].filter(Boolean).join(' + ');
 }
 let panel;
 function open({view='shop',onClose,source,preview=false,initialPack=''}={}){
  if(panel||!document.body||!['lesson','elder','shop'].includes(view))return false;
  if(view==='lesson'&&document.querySelector('dialog[open]'))return false;
  const lesson=view==='lesson',elder=view==='elder';
  const bridge=lesson?null:(source||window.SBPavilionBridge);
  const dialog=document.createElement('dialog');
  dialog.className='sb-pavilion-host';dialog.setAttribute('translate','no');
  dialog.style.cssText='all:revert!important;display:block!important;position:fixed!important;inset:0!important;margin:auto!important;background:transparent!important;width:fit-content!important;height:fit-content!important;max-width:100%!important;max-height:100%!important;overflow:visible!important;border:0!important;padding:0!important;color:white!important';
  const host=document.createElement('div'),style=document.createElement('style');
  style.textContent='dialog.sb-pavilion-host::backdrop{background:#020a14cd!important}';
  dialog.append(style,host);document.body.append(dialog);
  const shadow=host.attachShadow({mode:'open'});
  let mode=elder?'claim':'offers',picked=ids.includes(initialPack)?initialPack:'',busy=false,status='',state=null,closed=false,focus='';
  const drop=()=>{if(closed)return;closed=true;dialog.remove();panel=null;onClose?.()};
  dialog.addEventListener('close',drop,{once:true});
  dialog.addEventListener('cancel',e=>{if(busy||picked){e.preventDefault();if(!busy)back()}});
  const goClose=()=>{if(!busy){dialog.close();drop()}};
  const back=()=>{focus=picked;picked='';status='';render()};
  const active=id=>state?.active?.[id]===true;
  function promo(id){
   const promoLabel=id==='evolution'?neb:packs[id].name;
   return button(id,'<span class="art">'+img(id,promoLabel)+'</span><span class="copy"><span class="line"><b>'+packs[id].name+'</b>'+badge(id)+'</span><strong>'+boon(id)+'</strong><small>'+short(id)+'</small><small class="condition">'+condition(id)+'</small></span><span class="price">'+(active(id)?t('มีสิทธิ์แล้ว','Owned','已拥有'):price(id))+'<i>›</i></span>','offer '+id);
  }
  function detail(id){
   const p=packs[id],evo=id==='evolution',pc=(state?.periods?.[id]?.source||state?.channel)==='play';
   const end=state?.periods?.[id]?.expiresAt;
   const validity=end?t('ใช้ได้ถึง ','Valid through ','有效期至 ')+text(new Date(end).toLocaleString()):'';
   const description=evo?t('ปลดล็อกเนบิวรอสทันที ทุก 5 เลเวลรับ 30 คูปอง ย้อนรับได้ทุกขั้นที่ถึงแล้ว','Nebiros unlocks immediately. Claim all milestones already reached.','立即解锁星空龙，可领取所有已达等级的奖励。'):
    t('ปลดล็อกโบนัส '+p.bonus+' คูปองเมื่อชำระสำเร็จ รับเพิ่มวันละ '+p.daily+' คูปอง เริ่มวันนี้ ไม่ทบวันถัดไป',
     'Unlock '+p.bonus+' bonus coupons on payment and claim '+p.daily+' daily starting today. Missed days do not roll over.',
     '支付后解锁 '+p.bonus+' 张奖励，今天起每天另领 '+p.daily+' 张，逾期不补。');
   const math=evo?t('เนบิวรอสคิดเป็น 100 คูปอง รวมมูลค่า 460 คูปอง','Nebiros counts as 100 coupons. Total value 460.','星空龙估值 100 张，总价值 460 张。'):
    p.bonus+' + ('+p.daily+' × 30) = '+value(id).coupons+' '+coupon;
   const terms=evo?t('ซื้อครั้งเดียวต่อตัวละคร','One purchase per character','每个角色限购一次'):
    t('Family และ Ultimate ใช้คู่กันได้ รวมวันละ 7 คูปอง','Both plans can be combined for 7 coupons each day.','两种月卡可叠加，每天共 7 张。');
   const billing=lesson||evo?'':state?(pc?t('Google Play ต่ออายุทุกเดือนจนกว่าจะยกเลิก','Google Play renews monthly until canceled.','Google Play 每月自动续订，直至取消。'):t('บนเว็บต้องซื้อใหม่เมื่อครบเดือน','Web · renew manually each month','网页端每月需手动续购。')):'';
   return '<article class="detail '+id+'"><div class="spot">'+img(evo?'evoArt':id,evo?neb:p.name)+'<div><div class="line"><b>'+p.name+'</b>'+badge(id)+'</div><strong>'+boon(id)+'</strong><small>'+condition(id)+'</small><b class="gold">'+price(id)+'</b></div></div><div class="notes"><p>'+description+'</p>'+
    (evo?track():'')+'<p class="gold">'+math+'</p><p>'+terms+'</p><p>'+locationTip+'</p><p>'+billing+'</p><p>'+validity+'</p></div></article>';
  }
  function track(){
   return '<div class="track">'+tiers(60).map(l=>'<span class="'+(state?.claimed?.includes(l)?'picked':state?.level>=l?'available':'')+'">Lv.'+l+'<b>'+(state?.claimed?.includes(l)?'✓':'+30')+'</b></span>').join('')+'</div>';
  }
  function reward(){
   if(!state)return '<div class="waiting">'+(busy?t('กำลังตรวจสอบสิทธิ์…','Checking…','正在查询…'):t('รายการรางวัลยังไม่เปิดให้บริการ','Rewards unavailable','暂未开放'))+'</div>';
   const rows=['free',...ids.filter(id=>window.SBPavilionSales||active(id)||state.items.some(x=>x.id===id))].map(id=>{
    const free=id==='free',evo=id==='evolution',list=state.items.filter(x=>x.id===id),received=!list.length;
    const info=free?freeTip:evo?t('รับทุก 5 เลเวล · '+state.claimed.length+'/12 ขั้น','Every 5 levels · '+state.claimed.length+'/12','每 5 级 · '+state.claimed.length+'/12'):short(id);
    const title=free?t('เหรียญประจำวัน','Daily coins','每日金币'):packs[id].name;
    const right=received?(free||active(id)?(evo&&state.claimed.length<12?'Lv.'+(state.claimed.length+1)*5:t('รับแล้ว','Claimed','已领取')):t('ดูแพ็ก','Details','查看')):amounts(list);
    const content=img(free?'coin':id)+'<span class="desc"><b>'+title+'</b><small>'+info+'</small></span><span class="qty">'+right+'</span>';
    return free?'<div class="row">'+content+'</div>':button(id,content,'row '+id);
   }).join('');
   return '<div class="rows">'+rows+'</div>';
  }
  function controls(){
   const timed=!lesson&&window.SBTimedBridge&&window.SBTimed?button('timed',t('แพ็กจำกัดเวลา','Limited-time packs','限时礼包'),'dark'):'';
   if(picked){
    let c=button('back',cancel,'dark');
    if(!lesson){
     c+=active(picked)?button('owned',t('มีสิทธิ์แล้ว','Owned','已拥有'),'off'):
       state&&bridge?.buy?button('buy',bridge.orderState?.(picked)?t('ตรวจรายการ','View order','查看订单'):(preview?t('ทดลองซื้อ','Simulate','模拟购买'):t('ซื้อ','Buy','购买'))+' · '+price(picked),'primary'):
        button('unavailable',t('ยังไม่เปิดจำหน่าย','Coming soon','暂未开放'),'off');
    }
    return c;
   }
   if(mode==='claim'){
    const items=state?.items.filter(x=>x.kind!=='dragon'||!state.full)||[];
    return timed+(window.SBPavilionSales?button('offers',t('ดูแพ็ก','Packs','查看礼包'),'dark'):'')+(items.length&&bridge?.claim?button('collect',t('รับทั้งหมด','Claim all','全部领取'),'primary'):button('exit',close,'primary'));
   }
   if(lesson)return button('exit',ok,'primary');
   if(elder)return timed+button('claim',t('กลับไปรับรางวัล','View rewards','返回领奖'),'primary');
   return timed+button('exit',t('กลับร้านคูปอง','Return to shop','返回商店'),'dark');
  }
  function render(){
   if(closed)return;
   const rewards=mode==='claim'&&!picked;
   const who=state?text(state.who)+' · Lv.'+n(state.level):'';
   const title=rewards?t('รางวัลของวันนี้','Daily rewards','每日奖励'):lesson?t('ของขวัญจากท่านปู่','Gifts from Whitebeard','白须老人的礼物'):t('แพ็กพิเศษ','Special packs','精选礼包');
   const eyebrow=lesson?t('บทสอน','TUTORIAL','教程')+'   ·   Lv.6':(elder?elderName:t('ร้านคูปอง','Coupon Shop','兑换券商店'))+(who?'   ·   '+who:'');
   const lead=rewards?place:lesson?freeTip:locationTip;
   const full=rewards&&state?.full&&state.items.some(x=>x.kind==='dragon');
   const extra=full?t('ค่ายเต็ม เนบิวรอสจะรอจนกว่าจะมีที่ว่าง','Camp full. Nebiros will wait for space.','营地已满，腾出空位后可再领星空龙。'):'';
   const help=rewards?(state?t('เริ่มวันใหม่เที่ยงคืนตามเวลาไทย','Resets at midnight in Thailand','泰国时间午夜重置'):''):rate;
   const detailLine=lesson&&!picked?t('ซื้อที่ร้านคูปองหรือศาลา · รับของที่ศาลากลางบ่อในเมืองหลวง','Buy at shop or pavilion · Collect at capital pavilion','商店或凉亭购买 · 首都池心亭领取'):'';
   const message=busy?t('กำลังตรวจสอบ…','Checking…','正在查询…'):status;
   shadow.innerHTML='<style>'+css+'</style><section class="shell '+(picked?'details':'')+(rewards?' rewards':'')+'"><header><div><div class="eyebrow">✦ '+eyebrow+'</div><h1>'+title+'</h1><div class="lead">'+lead+'</div></div>'+img(!lesson&&!elder?'merchant':'elder')+
    '<button type="button" class="cross" aria-label="'+close+'" data-act="exit">×</button></header>'+
    '<main>'+(picked?detail(picked):rewards?reward():'<div class="deck">'+ids.map(promo).join('')+'</div>')+'</main>'+
    '<footer><div class="meta" role="status">'+(message?'<strong>'+text(message)+'</strong>':'')+(extra?'<strong>'+extra+'</strong>':'')+
      (detailLine?'<div>'+detailLine+'</div>':'')+'<div>'+help+'</div></div><div class="actions">'+controls()+'</div></footer></section>';
   dialog.setAttribute('aria-label',title);
   if(busy)shadow.querySelectorAll('button').forEach(b=>b.disabled=true);
   shadow.querySelectorAll('.off').forEach(b=>b.disabled=true);
   if(dialog.open&&!busy){
    const next=(focus&&shadow.querySelector('[data-act="'+focus+'"]'))||shadow.querySelector('.cross');
    next?.focus({preventScroll:true});focus='';
   }
  }
  async function act(id){
   if(id==='timed'&&!busy){window.SBTimed?.open({place:elder?'elder':'shop'});return}
   if(busy||closed)return;
   if(id==='exit'){goClose();return}
   if(id==='back'){back();return}
   status='';
   if(ids.includes(id)){picked=id;render();return}
   if(id==='offers'||(id==='claim'&&elder)){mode=id;render();return}
   if(lesson||!bridge)return;
   busy=true;render();
   try{
    if(id==='buy'&&picked&&state&&!active(picked)){
     const result=await bridge.buy(picked);
     picked='';
     if(result?.pending)status=t('รอยืนยันการชำระเงิน','Awaiting payment confirmation','等待付款确认');
     else if(!result?.canceled)status=t('ปลดล็อกแล้ว รับของที่ท่านปู่เคราขาว','Unlocked. Claim at Whitebeard.','已解锁，请向白须老人领取。');
    }else if(id==='collect'&&elder&&mode==='claim'&&!picked&&state){
     const funded=await bridge.claim();
     status=funded.length?t('ได้รับ ','Received ','获得 ')+amounts(funded):t('รับครบแล้ว','All claimed','已领取');
    }
    state=await bridge.snapshot();
   }catch(err){state=null;status=id==='buy'?t('ยังยืนยันไม่ได้ เปิดร้านอีกครั้งเพื่อตรวจรายการก่อนจ่ายซ้ำ','Unconfirmed. Reopen the shop to check before paying again.','尚未确认。请重新打开商店查看订单，避免重复付款。'):t('ตรวจสอบสิทธิ์ไม่สำเร็จ กรุณาเปิดใหม่','Reopen to verify rewards.','请重新打开查看权益。')}
   finally{busy=false;render()}
  }
  shadow.addEventListener('click',ev=>{const b=ev.target.closest('button[data-act]');if(b&&!b.disabled)act(b.dataset.act)});
  try{render();dialog.showModal()}catch(e){dialog.remove();return false}
  panel={close:goClose};
  if(bridge)act('init');
  return true;
 }
 window.SBPavilion={open,close:()=>panel?.close()};
})();


;
(function(root){
 'use strict';
 const hour=3600000, duration=72*hour;
 const packs={
  phoenix:{usd:2,levels:[1,11],name:'Phoenix Starter Pack',lines:[['phoenix',1],['gear',1],['jade',10],['hp',10],['mp',10],['teleport',5]]},
  weapon:{usd:5,levels:[22,44],name:'Legendary Weapon Pack',lines:[['weapon',1],['eternal',1]]},
  beast:{usd:7,levels:[33,55],name:'Legendary Beast Pack',lines:[['beast',1],['gear',1],['eternal',1]]},
  queen:{usd:10,levels:[41,60],name:'Astier • Succubus Queen',lines:[['queen',1],['gear',1],['eternal',1]]}
 };
 const ids=Object.keys(packs);
 const perItem={phoenix:20,weapon:50,beast:100,queen:400,gear:20,eternal:50,jade:1,hp:1,mp:1,teleport:1};
 function quote(id){
  const p=packs[id],regular=p.usd*5;
  const total=p.lines.reduce((v,[type,qty])=>v+perItem[type]*qty,0);
  const percent=Math.round(total*10000/regular)/100;
  return {total,regular,percent};
 }
 const timeLeft=(ms)=>{
  const n=Math.max(0,Math.ceil(ms/1000));
  return [Math.floor(n/3600),Math.floor(n/60)%60,n%60].map(v=>String(v).padStart(2,'0')).join(':');
 };
 const api={packs,ids,hour,duration,perItem,quote,timeLeft};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 else root.SBTimedRules=api;
})(globalThis);


;
// A pure SKU resolver, not a payment handler. In production the server resolves
// once, persists immutable item IDs with its verified purchase, then grants that
// same snapshot at Whitebeard. Never accept a client-supplied roll or class.
(function(root){
 'use strict';
 const data={"weapons":{"swordsman":"wl_sword","samurai":"wl_sword","kensei":"wl_sword","shogun":"wl_sword","spellblade":"wl_sword","sbsummon":"wl_sword","sbwar":"wl_sword","gladiator":"wl_axe","paladin":"wl_axe","templar":"wl_axe","eternal":"wl_axe","berserker":"wl_axe","warlord":"wl_axe","bloodwar":"wl_axe","archer":"wl_bow","ranger":"wl_bow","sniper":"wl_bow","wildlord":"wl_bow","bard":"wl_bow","maestro":"wl_bow","dirge":"wl_bow","mage":"wl_staff","sage":"wl_staff","archmage":"wl_staff","elementalist":"wl_staff","warlock":"wl_staff","necro":"wl_staff","enchanter":"wl_staff","merchant":"wl_mace","blacksmith":"wl_mace","mastersmith":"wl_mace","mechanic":"wl_mace","alchemist":"wl_mace","biochem":"wl_mace","goldalch":"wl_mace","gunner":"wl_gun","marksman":"wl_gun","gunsaint":"wl_gun","bounty":"wl_gun","artillery":"wl_gun","cannoneer":"wl_gun","demolisher":"wl_gun","druid":"wl_staff","feral":"wl_staff","wildgod":"wl_staff","packlord":"wl_staff","grove":"wl_staff","archdruid":"wl_staff","stormcaller":"wl_staff","thief":"wl_dagger","rogue":"wl_dagger","masterthief":"wl_dagger","trickster":"wl_dagger","assassin":"wl_dagger","ninja":"wl_dagger","ronin":"wl_dagger","summoner":"wl_whip","tamer":"wl_whip","beastking":"wl_whip","sealmaster":"wl_whip","soullink":"wl_whip","soulsage":"wl_whip","spiritlord":"wl_whip"},"classes":{"swordsman":"นักดาบ","samurai":"ซามูไร","kensei":"เคนเซย์","shogun":"โชกุน","spellblade":"ดาบเวทย์","sbsummon":"ดาบเวทย์อัญเชิญ","sbwar":"ดาบเวทย์สงคราม","gladiator":"กลาดิเอเตอร์","paladin":"พาลาดิน","templar":"เทมพลาร์","eternal":"ผู้พิทักษ์นิรันดร์","berserker":"เบอร์เซิร์กเกอร์","warlord":"ราชันย์สนามรบ","bloodwar":"นักรบโลหิต","archer":"นักธนู","ranger":"พรานป่า","sniper":"เทพธนู","wildlord":"นายพรานพงไพร","bard":"นักกวี","maestro":"คีตกวีสวรรค์","dirge":"นักดนตรีมรณะ","mage":"นักเวทย์","sage":"ปราชญ์","archmage":"อาร์คเมจ","elementalist":"จอมเวทธาตุ","warlock":"พ่อมดมืด","necro":"เนโครแมนเซอร์","enchanter":"จอมมนตร์สะกด","merchant":"พ่อค้า","blacksmith":"ช่างตีเหล็ก","mastersmith":"ช่างเทพตีอาวุธ","mechanic":"วิศวกรจักรกล","alchemist":"นักเล่นแร่แปรธาตุ","biochem":"นักชีวเคมี","goldalch":"นักแปรธาตุทองคำ","gunner":"มือปืน","marksman":"มือปืนแม่นยำ","gunsaint":"เทพปืน","bounty":"นักล่าค่าหัว","artillery":"พลปืนใหญ่","cannoneer":"นายพลปืนใหญ่","demolisher":"ช่างระเบิด","druid":"ดรูอิด","feral":"ราชันย์สัตว์ป่า","wildgod":"เทพอสูรพงไพร","packlord":"จ้าวแห่งฝูง","grove":"ผู้พิทักษ์พงไพร","archdruid":"อาร์คดรูอิด","stormcaller":"ผู้เรียกพายุ","thief":"โจร","rogue":"อันธพาล","masterthief":"จอมโจร","trickster":"นักต้มตุ๋น","assassin":"นักฆ่า","ninja":"นินจา","ronin":"โรนิน","summoner":"นักอัญเชิญ","tamer":"ผู้ฝึกอสูร","beastking":"ราชันย์อสูร","sealmaster":"ปรมาจารย์ผนึก","soullink":"ผู้เชื่อมวิญญาณ","soulsage":"ปราชญ์วิญญาณ","spiritlord":"เจ้าแห่งภูติ"},"gear":["lg1_armor","lg1_gloves","lg1_boots","lg1_belt","lg1_bracelet","lg1_ring","lg1_necklace","lg1_crown","lg1_weapon_sword","lg1_weapon_axe","lg1_weapon_bow","lg1_weapon_staff","lg1_weapon_mace","lg1_weapon_gun","lg1_weapon_dagger","lg1_weapon_whip","lg2_armor","lg2_gloves","lg2_boots","lg2_belt","lg2_bracelet","lg2_ring","lg2_necklace","lg2_crown","lg2_weapon_sword","lg2_weapon_axe","lg2_weapon_bow","lg2_weapon_staff","lg2_weapon_mace","lg2_weapon_gun","lg2_weapon_dagger","lg2_weapon_whip","lg3_armor","lg3_gloves","lg3_boots","lg3_belt","lg3_bracelet","lg3_ring","lg3_necklace","lg3_crown","lg3_weapon_sword","lg3_weapon_axe","lg3_weapon_bow","lg3_weapon_staff","lg3_weapon_mace","lg3_weapon_gun","lg3_weapon_dagger","lg3_weapon_whip","lg4_armor","lg4_gloves","lg4_boots","lg4_belt","lg4_bracelet","lg4_ring","lg4_necklace","lg4_crown","lg4_weapon_sword","lg4_weapon_axe","lg4_weapon_bow","lg4_weapon_staff","lg4_weapon_mace","lg4_weapon_gun","lg4_weapon_dagger","lg4_weapon_whip","lg5_armor","lg5_gloves","lg5_boots","lg5_belt","lg5_bracelet","lg5_ring","lg5_necklace","lg5_crown","lg5_weapon_sword","lg5_weapon_axe","lg5_weapon_bow","lg5_weapon_staff","lg5_weapon_mace","lg5_weapon_gun","lg5_weapon_dagger","lg5_weapon_whip","lg6_armor","lg6_gloves","lg6_boots","lg6_belt","lg6_bracelet","lg6_ring","lg6_necklace","lg6_crown","lg6_weapon_sword","lg6_weapon_axe","lg6_weapon_bow","lg6_weapon_staff","lg6_weapon_mace","lg6_weapon_gun","lg6_weapon_dagger","lg6_weapon_whip"],"beasts":["primordial_ouroboros","dawn_valkyrie","astral_dragon","cosmic_tortoise","solar_sovereign","infinite_sea_serpent","void_phoenix","eclipse_wolf","legend2_aegis_dragon","legend2_tricephalos","legend2_aurorion","legend2_abyssarch","legend2_selestia","legend2_aerelion","legend2_myriapod","legend2_yggwarden","tide-dragon-lancer","emerald-gorgon"],"names":{"wl_sword":"ดาบสุริยคราส","wl_axe":"ขวานพิพากษาดารา","wl_bow":"ธนูฉีกฟ้าราตรี","wl_staff":"คทาปฐมจักรวาล","wl_mace":"ค้อนปราการนิรันดร์","wl_gun":"ปืนดาวดับสูญ","wl_dagger":"มีดเขี้ยวอนันต์","wl_whip":"แส้พันธสัญญาเทพ","lg1_armor":"เสื้อเปลือกไม้โคดามะ","lg1_gloves":"ถุงมือหางทานุกิ","lg1_boots":"รองเท้าขนแจ็กคาโลป","lg1_belt":"เข็มขัดกระดองคัปปะ","lg1_bracelet":"กำไลเปลวไฟวิสป์","lg1_ring":"แหวนรากแมนเดรก","lg1_necklace":"สร้อยปีกพิกซี่","lg1_crown":"มงกุฎขนไรจู","lg1_weapon_sword":"ดาบจันทร์เสี้ยวราตรี","lg1_weapon_axe":"ขวานจันทร์เสี้ยวราตรี","lg1_weapon_bow":"ธนูจันทร์เสี้ยวราตรี","lg1_weapon_staff":"คทาจันทร์เสี้ยวราตรี","lg1_weapon_mace":"ค้อนจันทร์เสี้ยวราตรี","lg1_weapon_gun":"ปืนจันทร์เสี้ยวราตรี","lg1_weapon_dagger":"มีดสั้นจันทร์เสี้ยวราตรี","lg1_weapon_whip":"แส้จันทร์เสี้ยวราตรี","lg2_armor":"เสื้อขนนกเทงงุ","lg2_gloves":"ถุงมือกรงเล็บกริฟฟิน","lg2_boots":"รองเท้ากีบนิลมังกร","lg2_belt":"เข็มขัดใยทองโจโร","lg2_bracelet":"กำไลกินฝันบาคุ","lg2_ring":"แหวนบังเหียนเคลปี้","lg2_necklace":"สร้อยระฆังศาลเจ้า","lg2_crown":"มงกุฎเมฆนุเอะ","lg2_weapon_sword":"ดาบจิ้งจอกเพลิง","lg2_weapon_axe":"ขวานจิ้งจอกเพลิง","lg2_weapon_bow":"ธนูจิ้งจอกเพลิง","lg2_weapon_staff":"คทาจิ้งจอกเพลิง","lg2_weapon_mace":"ค้อนจิ้งจอกเพลิง","lg2_weapon_gun":"ปืนจิ้งจอกเพลิง","lg2_weapon_dagger":"มีดสั้นจิ้งจอกเพลิง","lg2_weapon_whip":"แส้จิ้งจอกเพลิง","lg3_armor":"ผ้าพันศพนิรันดร์","lg3_gloves":"ถุงมือขนเยติ","lg3_boots":"รองเท้าเดินผืนทราย","lg3_belt":"เข็มขัดแกนโกเลม","lg3_bracelet":"กำไลสคารับสุริยะ","lg3_ring":"แหวนเนตรบาซิลิสก์","lg3_necklace":"สร้อยปริศนาสฟิงซ์","lg3_crown":"มงกุฎเขามิโนทอร์","lg3_weapon_sword":"ดาบฟาโรห์","lg3_weapon_axe":"ขวานฟาโรห์","lg3_weapon_bow":"ธนูฟาโรห์","lg3_weapon_staff":"คทาฟาโรห์","lg3_weapon_mace":"ค้อนฟาโรห์","lg3_weapon_gun":"ปืนฟาโรห์","lg3_weapon_dagger":"มีดสั้นฟาโรห์","lg3_weapon_whip":"แส้ฟาโรห์","lg4_armor":"เกราะเกล็ดพญานาค","lg4_gloves":"ถุงมือหัวไฮดรา","lg4_boots":"รองเท้าธันเดอร์เบิร์ด","lg4_belt":"เข็มขัดศิลาการ์กอยล์","lg4_bracelet":"กำไลยันต์เจียงซือ","lg4_ring":"แหวนน้ำตาแบนชี","lg4_necklace":"สร้อยลูกแก้วนาคา","lg4_crown":"มงกุฎเขามังกร","lg4_weapon_sword":"ดาบมังกรโบราณ","lg4_weapon_axe":"ขวานมังกรโบราณ","lg4_weapon_bow":"ธนูมังกรโบราณ","lg4_weapon_staff":"คทามังกรโบราณ","lg4_weapon_mace":"ค้อนมังกรโบราณ","lg4_weapon_gun":"ปืนมังกรโบราณ","lg4_weapon_dagger":"มีดสั้นมังกรโบราณ","lg4_weapon_whip":"แส้มังกรโบราณ","lg5_armor":"เกราะหนังเบฮีมอธ","lg5_gloves":"ถุงมือเพลิงอิฟริต","lg5_boots":"รองเท้าปีกนกรุค","lg5_belt":"เข็มขัดเกล็ดโยรมุนกันด์","lg5_bracelet":"กำไลโซ่ไกลพนีร์","lg5_ring":"แหวนหัวใจคิเมร่า","lg5_necklace":"สร้อยตาชั่งอัมมิต","lg5_crown":"มงกุฎเทพผู้ล่วงลับ","lg5_weapon_sword":"ดาบแห่งวันสิ้นโลก","lg5_weapon_axe":"ขวานแห่งวันสิ้นโลก","lg5_weapon_bow":"ธนูแห่งวันสิ้นโลก","lg5_weapon_staff":"คทาแห่งวันสิ้นโลก","lg5_weapon_mace":"ค้อนแห่งวันสิ้นโลก","lg5_weapon_gun":"ปืนแห่งวันสิ้นโลก","lg5_weapon_dagger":"มีดสั้นแห่งวันสิ้นโลก","lg5_weapon_whip":"แส้แห่งวันสิ้นโลก","lg6_armor":"เกราะแม่ทัพปีศาจ","lg6_gloves":"ถุงมือกรงเล็บปีศาจ","lg6_boots":"รองเท้าเงามรณะ","lg6_belt":"เข็มขัดโซ่นรก","lg6_bracelet":"กำไลวิญญาณทาส","lg6_ring":"แหวนสัญญาปีศาจ","lg6_necklace":"สร้อยหัวใจจอมมาร","lg6_crown":"มงกุฎจอมมาร","lg6_weapon_sword":"ดาบจอมมาร","lg6_weapon_axe":"ขวานจอมมาร","lg6_weapon_bow":"ธนูจอมมาร","lg6_weapon_staff":"คทาจอมมาร","lg6_weapon_mace":"ค้อนจอมมาร","lg6_weapon_gun":"ปืนจอมมาร","lg6_weapon_dagger":"มีดสั้นจอมมาร","lg6_weapon_whip":"แส้จอมมาร","primordial_ouroboros":"อีออนซาร์ อุโรโบรอสปฐมกาล","dawn_valkyrie":"ซิกร์วาลา วาลคิรีรุ่งอรุณ","astral_dragon":"เนบิวรอส มังกรดารานภา","cosmic_tortoise":"ออร์บิธาร์ เต่าจักรวาล","solar_sovereign":"ออเรลเมน พญาราชสีห์สุริยะ","infinite_sea_serpent":"มาเรเธียน อสรพิษอนันตวารี","void_phoenix":"นัลฟีน วิหคสุญญตา","eclipse_wolf":"น็อกเทิร์น หมาป่าคราสนิรันดร์","legend2_aegis_dragon":"อาเอจิส มังกรปราการดารา","legend2_tricephalos":"ไตรเซฟาลอส มังกรสามเศียร","legend2_aurorion":"ออโรริออน มังกรแสงเหนือ","legend2_abyssarch":"แอสโมราธ จอมปีศาจสุญญตา","legend2_selestia":"เซเลสเทีย เทพีมหาสุริยคราส","legend2_aerelion":"แอเรลิออน จอมเวทเอลฟ์ปีกดารา","legend2_myriapod":"มหาตะขาบโยมินกันต์","legend2_yggwarden":"อิกดราซิล ผู้พิทักษ์รากจักรวาล","tide-dragon-lancer":"สินธุรินทร์ นากามหาสมุทร","emerald-gorgon":"ยูริอา เมดูซ่าแห่งสวนศิลา","phoenix":"อิกนิส ฟีนิกซ์","crimson-wing-demon":"แอสเทียร์ ราชินีซัคคิวบัส","seal2":"ผนึกหยก","pot":"ยาฟื้นพลัง","eth":"น้ำมนต์เวท","teleportScroll":"ใบเทเลพอร์ต","eternalSeal":"ผนึกนิรันดร์"},"icons":{"wl_sword":{"src":"assets/equipment/eclipse-original/wl_sword.webp"},"wl_axe":{"src":"assets/equipment/eclipse-original/wl_axe.webp"},"wl_bow":{"src":"assets/equipment/eclipse-original/wl_bow.webp"},"wl_staff":{"src":"assets/equipment/eclipse-original/wl_staff.webp"},"wl_mace":{"src":"assets/equipment/eclipse-original/wl_mace.webp"},"wl_gun":{"src":"assets/equipment/eclipse-original/wl_gun.webp"},"wl_dagger":{"src":"assets/equipment/eclipse-original/wl_dagger.webp"},"wl_whip":{"src":"assets/equipment/eclipse-original/wl_whip.webp"},"lg1_armor":{"src":"assets/media/acd6f34b8d73a01789e87c5a.webp"},"lg1_gloves":{"src":"assets/media/fce62c39ef78958db59f57f6.webp"},"lg1_boots":{"src":"assets/media/9866229d833f95918f8a5195.webp"},"lg1_belt":{"src":"assets/media/08e2a9cf05083a6c43d627d6.webp"},"lg1_bracelet":{"src":"assets/media/24014e6e58de20bcb23593ec.webp"},"lg1_ring":{"src":"assets/media/3c399208357a644db019879c.webp"},"lg1_necklace":{"src":"assets/media/2516222f9de92639623108ba.webp"},"lg1_crown":{"src":"assets/media/33ba9556f8b80c2feede1d24.webp"},"lg1_weapon_sword":{"src":"assets/weapons/legend.webp","index":0},"lg1_weapon_axe":{"src":"assets/weapons/legend.webp","index":1},"lg1_weapon_bow":{"src":"assets/weapons/legend.webp","index":2},"lg1_weapon_staff":{"src":"assets/weapons/legend.webp","index":3},"lg1_weapon_mace":{"src":"assets/weapons/legend.webp","index":4},"lg1_weapon_gun":{"src":"assets/weapons/legend.webp","index":5},"lg1_weapon_dagger":{"src":"assets/weapons/legend.webp","index":6},"lg1_weapon_whip":{"src":"assets/weapons/legend.webp","index":7},"lg2_armor":{"src":"assets/media/acd6f34b8d73a01789e87c5a.webp"},"lg2_gloves":{"src":"assets/media/fce62c39ef78958db59f57f6.webp"},"lg2_boots":{"src":"assets/media/9866229d833f95918f8a5195.webp"},"lg2_belt":{"src":"assets/media/08e2a9cf05083a6c43d627d6.webp"},"lg2_bracelet":{"src":"assets/media/24014e6e58de20bcb23593ec.webp"},"lg2_ring":{"src":"assets/media/3c399208357a644db019879c.webp"},"lg2_necklace":{"src":"assets/media/2516222f9de92639623108ba.webp"},"lg2_crown":{"src":"assets/media/33ba9556f8b80c2feede1d24.webp"},"lg2_weapon_sword":{"src":"assets/weapons/legend.webp","index":8},"lg2_weapon_axe":{"src":"assets/weapons/legend.webp","index":9},"lg2_weapon_bow":{"src":"assets/weapons/legend.webp","index":10},"lg2_weapon_staff":{"src":"assets/weapons/legend.webp","index":11},"lg2_weapon_mace":{"src":"assets/weapons/legend.webp","index":12},"lg2_weapon_gun":{"src":"assets/weapons/legend.webp","index":13},"lg2_weapon_dagger":{"src":"assets/weapons/legend.webp","index":14},"lg2_weapon_whip":{"src":"assets/weapons/legend.webp","index":15},"lg3_armor":{"src":"assets/media/acd6f34b8d73a01789e87c5a.webp"},"lg3_gloves":{"src":"assets/media/fce62c39ef78958db59f57f6.webp"},"lg3_boots":{"src":"assets/media/9866229d833f95918f8a5195.webp"},"lg3_belt":{"src":"assets/media/08e2a9cf05083a6c43d627d6.webp"},"lg3_bracelet":{"src":"assets/media/24014e6e58de20bcb23593ec.webp"},"lg3_ring":{"src":"assets/media/3c399208357a644db019879c.webp"},"lg3_necklace":{"src":"assets/media/2516222f9de92639623108ba.webp"},"lg3_crown":{"src":"assets/media/33ba9556f8b80c2feede1d24.webp"},"lg3_weapon_sword":{"src":"assets/weapons/legend.webp","index":16},"lg3_weapon_axe":{"src":"assets/weapons/legend.webp","index":17},"lg3_weapon_bow":{"src":"assets/weapons/legend.webp","index":18},"lg3_weapon_staff":{"src":"assets/weapons/legend.webp","index":19},"lg3_weapon_mace":{"src":"assets/weapons/legend.webp","index":20},"lg3_weapon_gun":{"src":"assets/weapons/legend.webp","index":21},"lg3_weapon_dagger":{"src":"assets/weapons/legend.webp","index":22},"lg3_weapon_whip":{"src":"assets/weapons/legend.webp","index":23},"lg4_armor":{"src":"assets/media/acd6f34b8d73a01789e87c5a.webp"},"lg4_gloves":{"src":"assets/media/fce62c39ef78958db59f57f6.webp"},"lg4_boots":{"src":"assets/media/9866229d833f95918f8a5195.webp"},"lg4_belt":{"src":"assets/media/08e2a9cf05083a6c43d627d6.webp"},"lg4_bracelet":{"src":"assets/media/24014e6e58de20bcb23593ec.webp"},"lg4_ring":{"src":"assets/media/3c399208357a644db019879c.webp"},"lg4_necklace":{"src":"assets/media/2516222f9de92639623108ba.webp"},"lg4_crown":{"src":"assets/media/33ba9556f8b80c2feede1d24.webp"},"lg4_weapon_sword":{"src":"assets/weapons/legend.webp","index":24},"lg4_weapon_axe":{"src":"assets/weapons/legend.webp","index":25},"lg4_weapon_bow":{"src":"assets/weapons/legend.webp","index":26},"lg4_weapon_staff":{"src":"assets/weapons/legend.webp","index":27},"lg4_weapon_mace":{"src":"assets/weapons/legend.webp","index":28},"lg4_weapon_gun":{"src":"assets/weapons/legend.webp","index":29},"lg4_weapon_dagger":{"src":"assets/weapons/legend.webp","index":30},"lg4_weapon_whip":{"src":"assets/weapons/legend.webp","index":31},"lg5_armor":{"src":"assets/media/acd6f34b8d73a01789e87c5a.webp"},"lg5_gloves":{"src":"assets/media/fce62c39ef78958db59f57f6.webp"},"lg5_boots":{"src":"assets/media/9866229d833f95918f8a5195.webp"},"lg5_belt":{"src":"assets/media/08e2a9cf05083a6c43d627d6.webp"},"lg5_bracelet":{"src":"assets/media/24014e6e58de20bcb23593ec.webp"},"lg5_ring":{"src":"assets/media/3c399208357a644db019879c.webp"},"lg5_necklace":{"src":"assets/media/2516222f9de92639623108ba.webp"},"lg5_crown":{"src":"assets/media/33ba9556f8b80c2feede1d24.webp"},"lg5_weapon_sword":{"src":"assets/weapons/legend.webp","index":32},"lg5_weapon_axe":{"src":"assets/weapons/legend.webp","index":33},"lg5_weapon_bow":{"src":"assets/weapons/legend.webp","index":34},"lg5_weapon_staff":{"src":"assets/weapons/legend.webp","index":35},"lg5_weapon_mace":{"src":"assets/weapons/legend.webp","index":36},"lg5_weapon_gun":{"src":"assets/weapons/legend.webp","index":37},"lg5_weapon_dagger":{"src":"assets/weapons/legend.webp","index":38},"lg5_weapon_whip":{"src":"assets/weapons/legend.webp","index":39},"lg6_armor":{"src":"assets/media/acd6f34b8d73a01789e87c5a.webp"},"lg6_gloves":{"src":"assets/media/fce62c39ef78958db59f57f6.webp"},"lg6_boots":{"src":"assets/media/9866229d833f95918f8a5195.webp"},"lg6_belt":{"src":"assets/media/08e2a9cf05083a6c43d627d6.webp"},"lg6_bracelet":{"src":"assets/media/24014e6e58de20bcb23593ec.webp"},"lg6_ring":{"src":"assets/media/3c399208357a644db019879c.webp"},"lg6_necklace":{"src":"assets/media/2516222f9de92639623108ba.webp"},"lg6_crown":{"src":"assets/media/33ba9556f8b80c2feede1d24.webp"},"lg6_weapon_sword":{"src":"assets/weapons/legend.webp","index":40},"lg6_weapon_axe":{"src":"assets/weapons/legend.webp","index":41},"lg6_weapon_bow":{"src":"assets/weapons/legend.webp","index":42},"lg6_weapon_staff":{"src":"assets/weapons/legend.webp","index":43},"lg6_weapon_mace":{"src":"assets/weapons/legend.webp","index":44},"lg6_weapon_gun":{"src":"assets/weapons/legend.webp","index":45},"lg6_weapon_dagger":{"src":"assets/weapons/legend.webp","index":46},"lg6_weapon_whip":{"src":"assets/weapons/legend.webp","index":47},"primordial_ouroboros":{"src":"g/battle-ui-v1/f6ad6a47b45af1888458ab54859cf86113ccb0ea269bb277a4748d28510c6a99/assets/roster/primordial-ouroboros-idle.webp"},"dawn_valkyrie":{"src":"g/battle-ui-v1/83deae6b1f1c185f01508c1a4b495c06d226741dc52aaf7a5eb078ccbc42e5d9/assets/roster/dawn-valkyrie-idle.webp"},"astral_dragon":{"src":"g/battle-ui-v1/853c61a9ab0bcff88832b975952b178634e51ad9c3591c577ddf2435f231c246/assets/roster/astral-dragon-idle.webp"},"cosmic_tortoise":{"src":"g/battle-ui-v1/fc97fe559344179b4521a8bdf5fc26854c513f1b61b47dd60674b88f47b1057e/assets/roster/cosmic-tortoise-idle.webp"},"solar_sovereign":{"src":"g/battle-ui-v1/645bba69c1282e125b19d7ee6f3e04e99e5385e36d63794db92ab98468733117/assets/roster/solar-sovereign-idle.webp"},"infinite_sea_serpent":{"src":"g/battle-ui-v1/5787c393b231409410f92e0ee93aa7936e399e7242ae95300991c399cc9494a6/assets/roster/infinite-sea-serpent-idle.webp"},"void_phoenix":{"src":"g/battle-ui-v1/1eac33b2b050d4d8e8b9fe14ddc512feb49f9c3d897a6c0a77d0c4aac369110e/assets/roster/void-phoenix-idle.webp"},"eclipse_wolf":{"src":"g/battle-ui-v1/5ccc641e9f382b39320ccae378aa2e21a9d66f03a997c5aedd5319889e4f3e36/assets/roster/eclipse-wolf-idle.webp"},"legend2_aegis_dragon":{"src":"g/battle-ui-v1/sprites-v1/f1e152ea85109a130c008bc81576c60d28b1c1b77c9e96bb67a95e70a85107ce.webp"},"legend2_tricephalos":{"src":"g/battle-ui-v1/sprites-v1/46af92068b62ef7504b44fe95b048b47b294232b0550303c02500ac903e40ae0.webp"},"legend2_aurorion":{"src":"g/battle-ui-v1/sprites-v1/75976f7cf140fd51dbc7f6ed3edf4485f97dcd050c8f78a424b815130670f306.webp"},"legend2_abyssarch":{"src":"g/battle-ui-v1/sprites-v1/fe80b028e3a017dffb86327d3f66d4df6833852c4d1def46cf08d935e0642d07.webp"},"legend2_selestia":{"src":"g/battle-ui-v1/sprites-v1/f2eba77967e8bdc81899191e7002fbaf62d333e331b30bd8913a57b7ddc26239.webp"},"legend2_aerelion":{"src":"g/battle-ui-v1/sprites-v1/2476a26cb556a1dbe8ce62136bf0264cdd5e689b3cde81b091f7e0d098d605a3.webp"},"legend2_myriapod":{"src":"g/battle-ui-v1/sprites-v1/9ef6c9ad3e843d9ded8658c00a513cdd3c64d4373b4f0d498fe54c2e39f6f7f9.webp"},"legend2_yggwarden":{"src":"g/battle-ui-v1/sprites-v1/fd87c8d0c3e062530a23b5748356204e369011f94dee29d12f121f9ed1620a81.webp"},"tide-dragon-lancer":{"src":"g/hex-trial/00353dd37cf557daae627917e34fc0b1c93734ddd06ef661a6b8635a667abcda.webp"},"emerald-gorgon":{"src":"g/hex-trial/52991aa4a7860ec7efd2e94403dbb0372335aa024ac080181e61a0ab55ba8f3d.webp"},"phoenix":{"src":"g/battle-ui-v1/ccfdad95e18eddd360370cfb856f83488b96bf3babaa8f88fb196761c1f63ebe/assets/roster/phoenix-idle.webp"},"crimson-wing-demon":{"src":"g/hex-trial/b1b4c8b692b4512644abb0928b85a62ca1ed714cbe4e306293447726fd8825c3.webp"},"seal2":{"src":"assets/media/b55b5fa4ec97564da9cd3a5e.webp"},"pot":{"src":"assets/media/63c335a73a6a590349a6e6d2.webp"},"eth":{"src":"assets/media/9286c860a849d4d31422a415.webp"},"teleportScroll":{"src":"assets/world-quests/teleport-scroll-v1.png.webp"},"eternalSeal":{"src":"assets/media/c2647667a4b22f3777ca4303.webp","badge":"∞"}}};
 const {weapons,classes,gear,beasts,names,icons}=data;
 for(const obj of Object.values(icons))Object.freeze(obj);
 for(const list of Object.values(data))Object.freeze(list);

 // Draw uniformly with rejection of incomplete tail ranges.
 function pickUniform(limit){
  if(!globalThis.crypto?.getRandomValues)throw Error('Random source unavailable');
  const buffer=new Uint32Array(1),cutoff=Math.floor(2**32/limit)*limit;
  do{globalThis.crypto.getRandomValues(buffer)}while(buffer[0]>=cutoff);
  return buffer[0]%limit;
 }
 function resolvePack(pack,classId,pickIndex=pickUniform){
  const grant=(kind,id,qty=1)=>Object.freeze({kind,id,qty});
  const choose=pool=>{
   const index=pickIndex(pool.length);
   if(!Number.isInteger(index)||index<0||index>=pool.length)throw RangeError('Invalid pack selection');
   return pool[index];
  };
  const item=(id,qty)=>grant('item',id,qty);
  const drawGear=()=>grant('gear',choose(gear));
  switch(pack){
   case 'phoenix':
    return Object.freeze([grant('beast','phoenix'),drawGear(),item('seal2',10),item('pot',10),item('eth',10),item('teleportScroll',5)]);
   case 'weapon':
    if(typeof classId!=='string'||!Object.hasOwn(weapons,classId))throw RangeError('Unknown Sealer class');
    return Object.freeze([grant('gear',weapons[classId]),item('eternalSeal',1)]);
   case 'beast':
    return Object.freeze([grant('beast',choose(beasts)),drawGear(),item('eternalSeal',1)]);
   case 'queen':
    return Object.freeze([grant('beast','crimson-wing-demon'),drawGear(),item('eternalSeal',1)]);
   default:throw RangeError('Unknown special pack');
  }
 }
 const nameOf=id=>typeof id==='string'&&Object.hasOwn(names,id)?names[id]:'';
 const api=Object.freeze({resolvePack,nameOf,gear,beasts,weapons,classes,names,icons});
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.SBTimedCatalog=api;
})(globalThis);


;
// Server is authoritative for the clock, the actor and every reward.
// Provide an authenticated, character-bound transport when the live shop is ready.
(function(root){
 'use strict';
 root.createTimedBridge=function({command,charge,provider,character,resume,orderState}){
  const claims=new Map(), purchases=new Set();
  const commandFor=(action,data={})=>command({action,...data});
  const preview=()=>commandFor('preview');
  const bridge={character,preview,orderState,
   async claim(pack_id){
    if(!claims.has(pack_id))claims.set(pack_id,crypto.randomUUID());
    const state=await commandFor('claim',{pack_id,request_id:claims.get(pack_id)});
    claims.delete(pack_id);
    return state;
   }};
  if(charge)bridge.notify=(pack_id,attempt)=>commandFor('notify',{pack_id,attempt});
  if(charge)bridge.buy=async(pack_id,attempt)=>{
   if(purchases.has(pack_id))throw Error('pending');
   purchases.add(pack_id);
   try{
    if(resume&&orderState?.(pack_id)){
     const result=await resume(pack_id);
     const state=await preview();
     if(!result?.canceled&&result?.pending)state.pending=true;
     return state;
    }
    const ordered=await commandFor('checkout',{pack_id,attempt,source:provider});
    const offer=ordered.offers[pack_id];
    if(!ordered.orderId||offer.status!=='active'||offer.attempt!==attempt||
     offer.usdCents!==root.SBTimedRules.packs[pack_id].usd*100||ordered.now>=offer.endsAt)throw Error('offer_closed');
    const result=await charge({orderId:ordered.orderId,pack_id,attempt,provider,expiresAt:offer.endsAt});
    // A client success flag cannot turn into an entitlement.
    const state=await preview();
    if(!result?.canceled&&state.offers[pack_id].status==='active')state.pending=true;
    return state;
   }finally{purchases.delete(pack_id)}
  };
  return Object.freeze(bridge);
 };
})(globalThis);

;
(function(w){
 'use strict';
 const {packs,ids,quote,timeLeft,perItem}=w.SBTimedRules;
 const catalog=w.SBTimedCatalog,art={"phoenix": "../../assets/pavilion/special/icons/phoenix.webp", "weapon": "../../assets/pavilion/special/icons/weapon.webp", "beast": "../../assets/pavilion/special/icons/beast.webp", "queen": "../../assets/pavilion/special/icons/queen.webp", "gear": "../../assets/pavilion/special/icons/gear.webp", "jade": "../../assets/pavilion/special/icons/jade.webp", "hp": "../../assets/pavilion/special/icons/hp.webp", "mp": "../../assets/pavilion/special/icons/mp.webp", "teleport": "../../assets/pavilion/special/icons/teleport.webp", "eternal": "../../assets/pavilion/special/icons/eternal.webp", "bannerphoenix": "../../assets/pavilion/special/phoenix.webp", "bannerweapon": "../../assets/pavilion/special/weapon.webp", "bannerbeast": "../../assets/pavilion/special/beast.webp", "bannerqueen": "../../assets/pavilion/special/queen.webp", "assets/equipment/eclipse-original/wl_axe.webp": "../../assets/pavilion/special/loot/dca4e1257685c63c.webp", "assets/equipment/eclipse-original/wl_bow.webp": "../../assets/pavilion/special/loot/47f7b9f05ce085de.webp", "assets/equipment/eclipse-original/wl_dagger.webp": "../../assets/pavilion/special/loot/22f200ab9fa98ad5.webp", "assets/equipment/eclipse-original/wl_gun.webp": "../../assets/pavilion/special/loot/6728474330ca9839.webp", "assets/equipment/eclipse-original/wl_mace.webp": "../../assets/pavilion/special/loot/503558aad648028a.webp", "assets/equipment/eclipse-original/wl_staff.webp": "../../assets/pavilion/special/loot/b7cca976bddb23b7.webp", "assets/equipment/eclipse-original/wl_sword.webp": "../../assets/pavilion/special/loot/64cb1a713ed6eb85.webp", "assets/equipment/eclipse-original/wl_whip.webp": "../../assets/pavilion/special/loot/3cee7093caf42c9b.webp", "assets/media/08e2a9cf05083a6c43d627d6.webp": "../../assets/pavilion/special/loot/454edad2d9e9c8a1.webp", "assets/media/24014e6e58de20bcb23593ec.webp": "../../assets/pavilion/special/loot/25f41c1c650fc7f8.webp", "assets/media/2516222f9de92639623108ba.webp": "../../assets/pavilion/special/loot/f3da0f937c274ec7.webp", "assets/media/33ba9556f8b80c2feede1d24.webp": "../../assets/pavilion/special/loot/63da873868b95b4b.webp", "assets/media/3c399208357a644db019879c.webp": "../../assets/pavilion/special/loot/f8c732d353318ead.webp", "assets/media/63c335a73a6a590349a6e6d2.webp": "../../assets/pavilion/special/loot/917e1983f4450eba.webp", "assets/media/9286c860a849d4d31422a415.webp": "../../assets/pavilion/special/loot/bc1f581dc3e2637c.webp", "assets/media/9866229d833f95918f8a5195.webp": "../../assets/pavilion/special/loot/0174edeec306c6e9.webp", "assets/media/acd6f34b8d73a01789e87c5a.webp": "../../assets/pavilion/special/loot/921b82245a6729b6.webp", "assets/media/b55b5fa4ec97564da9cd3a5e.webp": "../../assets/pavilion/special/loot/5f6d7eb4d9e01399.webp", "assets/media/c2647667a4b22f3777ca4303.webp": "../../assets/pavilion/special/loot/fee29fbcec9419c9.webp", "assets/media/fce62c39ef78958db59f57f6.webp": "../../assets/pavilion/special/loot/959752afab52cf18.webp", "assets/weapons/legend.webp": "../../assets/pavilion/special/loot/4afca1477bb8b06d.webp", "assets/world-quests/teleport-scroll-v1.png.webp": "../../assets/pavilion/special/loot/c3f6bc6fb4ce4190.webp", "g/battle-ui-v1/1eac33b2b050d4d8e8b9fe14ddc512feb49f9c3d897a6c0a77d0c4aac369110e/assets/roster/void-phoenix-idle.webp": "../../assets/pavilion/special/loot/1eac33b2b050d4d8.webp", "g/battle-ui-v1/5787c393b231409410f92e0ee93aa7936e399e7242ae95300991c399cc9494a6/assets/roster/infinite-sea-serpent-idle.webp": "../../assets/pavilion/special/loot/5787c393b2314094.webp", "g/battle-ui-v1/5ccc641e9f382b39320ccae378aa2e21a9d66f03a997c5aedd5319889e4f3e36/assets/roster/eclipse-wolf-idle.webp": "../../assets/pavilion/special/loot/5ccc641e9f382b39.webp", "g/battle-ui-v1/645bba69c1282e125b19d7ee6f3e04e99e5385e36d63794db92ab98468733117/assets/roster/solar-sovereign-idle.webp": "../../assets/pavilion/special/loot/645bba69c1282e12.webp", "g/battle-ui-v1/83deae6b1f1c185f01508c1a4b495c06d226741dc52aaf7a5eb078ccbc42e5d9/assets/roster/dawn-valkyrie-idle.webp": "../../assets/pavilion/special/loot/83deae6b1f1c185f.webp", "g/battle-ui-v1/853c61a9ab0bcff88832b975952b178634e51ad9c3591c577ddf2435f231c246/assets/roster/astral-dragon-idle.webp": "../../assets/pavilion/special/loot/853c61a9ab0bcff8.webp", "g/battle-ui-v1/ccfdad95e18eddd360370cfb856f83488b96bf3babaa8f88fb196761c1f63ebe/assets/roster/phoenix-idle.webp": "../../assets/pavilion/special/loot/ccfdad95e18eddd3.webp", "g/battle-ui-v1/f6ad6a47b45af1888458ab54859cf86113ccb0ea269bb277a4748d28510c6a99/assets/roster/primordial-ouroboros-idle.webp": "../../assets/pavilion/special/loot/f6ad6a47b45af188.webp", "g/battle-ui-v1/fc97fe559344179b4521a8bdf5fc26854c513f1b61b47dd60674b88f47b1057e/assets/roster/cosmic-tortoise-idle.webp": "../../assets/pavilion/special/loot/fc97fe559344179b.webp", "g/battle-ui-v1/sprites-v1/2476a26cb556a1dbe8ce62136bf0264cdd5e689b3cde81b091f7e0d098d605a3.webp": "../../assets/pavilion/special/loot/2476a26cb556a1db.webp", "g/battle-ui-v1/sprites-v1/46af92068b62ef7504b44fe95b048b47b294232b0550303c02500ac903e40ae0.webp": "../../assets/pavilion/special/loot/46af92068b62ef75.webp", "g/battle-ui-v1/sprites-v1/75976f7cf140fd51dbc7f6ed3edf4485f97dcd050c8f78a424b815130670f306.webp": "../../assets/pavilion/special/loot/75976f7cf140fd51.webp", "g/battle-ui-v1/sprites-v1/9ef6c9ad3e843d9ded8658c00a513cdd3c64d4373b4f0d498fe54c2e39f6f7f9.webp": "../../assets/pavilion/special/loot/9ef6c9ad3e843d9d.webp", "g/battle-ui-v1/sprites-v1/f1e152ea85109a130c008bc81576c60d28b1c1b77c9e96bb67a95e70a85107ce.webp": "../../assets/pavilion/special/loot/f1e152ea85109a13.webp", "g/battle-ui-v1/sprites-v1/f2eba77967e8bdc81899191e7002fbaf62d333e331b30bd8913a57b7ddc26239.webp": "../../assets/pavilion/special/loot/f2eba77967e8bdc8.webp", "g/battle-ui-v1/sprites-v1/fd87c8d0c3e062530a23b5748356204e369011f94dee29d12f121f9ed1620a81.webp": "../../assets/pavilion/special/loot/fd87c8d0c3e06253.webp", "g/battle-ui-v1/sprites-v1/fe80b028e3a017dffb86327d3f66d4df6833852c4d1def46cf08d935e0642d07.webp": "../../assets/pavilion/special/loot/fe80b028e3a017df.webp", "g/hex-trial/00353dd37cf557daae627917e34fc0b1c93734ddd06ef661a6b8635a667abcda.webp": "../../assets/pavilion/special/loot/00353dd37cf557da.webp", "g/hex-trial/52991aa4a7860ec7efd2e94403dbb0372335aa024ac080181e61a0ab55ba8f3d.webp": "../../assets/pavilion/special/loot/52991aa4a7860ec7.webp", "g/hex-trial/b1b4c8b692b4512644abb0928b85a62ca1ed714cbe4e306293447726fd8825c3.webp": "../../assets/pavilion/special/loot/b1b4c8b692b45126.webp"},css=":host{display:block;color:#fdeed2;font:500 14px/1.4 Anuphan,Tahoma,sans-serif;letter-spacing:0;text-align:center;color-scheme:dark;--gold:#ffdb8c}\n*{box-sizing:border-box}\nbutton{cursor:pointer;text-align:center;color:inherit;font:inherit;background:none;border:0;padding:0;touch-action:manipulation}\nbutton:focus-visible{outline:2px solid #9ffde1;outline-offset:-3px}button:disabled{cursor:wait;filter:saturate(.4)}\n@media(hover:hover){button:hover{filter:brightness(1.17)}}\nbutton:active{filter:brightness(1.35)}\n.sheet{--accent:#ffdc8d;--tone:#1f4852;isolation:isolate;position:relative;display:grid;width:min(440px,calc(100vw - 16px));height:min(804px,calc(100dvh - 16px));background:radial-gradient(ellipse at top,var(--tone),transparent 45%),linear-gradient(180deg,#071624,#061624 70%,#040f18);padding:16px 16px 17px;gap:8px;grid-template-rows:auto minmax(0,1fr) auto auto;border-radius:12px;border:1px solid #dcb779;box-shadow:0 0 55px #020811d9,inset 0 0 25px #020d1d}\n.sheet:after{content:\"\";position:absolute;inset:0;border:20px solid transparent;border-image:url(\"../../assets/pavilion/special/frame.webp\") 90 stretch;pointer-events:none;z-index:5}\n.phoenix{--accent:#ffce78;--tone:#632c1f}.queen{--accent:#ffb6cf;--tone:#621931}.beast{--accent:#9ee7ff;--tone:#173958}.weapon{--accent:#d4bcff;--tone:#46245c}\nheader{position:relative;min-height:61px;padding:3px 25px 4px;display:flex;flex-direction:column;justify-content:center}\nh1{font:700 clamp(19px,5.8vw,25px)/1.22 Georgia,Chonburi,serif;color:#ffe7b7;text-shadow:0 2px 4px #000;margin:3px 0 0;text-wrap:balance}\n.queen h1{font-weight:400;font-size:clamp(18px,5vw,23px)}\n.caption{font-weight:600;color:var(--accent);font-size:12px;letter-spacing:.4px}\n.gem{display:inline-block;margin-inline:4px;font-size:.7em;color:#e8bc78;vertical-align:middle}\n.x{position:absolute;right:-2px;top:1px;color:#ffe4a9;font:22px/1 Arial;border-radius:50%;width:33px;height:33px;display:grid;place-items:center;background:linear-gradient(#21505a,#08121d);border:1px solid #f4cf8d;box-shadow:0 0 0 2px #0004,inset 0 0 0 2px #091420}\n.feature{display:flex;flex-direction:column;min-height:0;overflow:auto;overscroll-behavior:contain;gap:9px;scrollbar-width:thin;scrollbar-color:#9a744e #0e1822}\nfigure{margin:0;flex:1 1 55%;min-height:110px;max-height:63%;position:relative;display:flex;justify-content:center;align-items:center;isolation:isolate}\nfigure img{display:block;width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 4px 6px #0007)}\n.side{display:flex;flex-direction:column;gap:9px;flex:1 0 auto;justify-content:center;padding:0 2px}\n.meter{display:grid;grid-template-columns:1.12fr 1fr;background:linear-gradient(to right,var(--tone),#0b1b28 63%,#0f2330);border:1px solid #b99a6e99;border-radius:8px;box-shadow:inset 0 0 0 3px #06101791;padding:8px 3px;align-items:center;color:var(--accent)}\n.equiv,.clock{display:flex;flex-direction:column;align-items:center}\n.equiv b{font:bold clamp(27px,8.3vw,36px)/1 Georgia;color:var(--gold);text-shadow:0 1px 4px #000}\n.equiv span{font-size:13px;color:#fff3e3}\n.clock{border-left:1px solid #ffe7b755;padding-left:4px}\n.clock small{font-size:12px;color:#e2d9c5}\n.stamp{font-weight:700;font-size:18px;font-variant-numeric:tabular-nums;line-height:1.34;letter-spacing:.25px}\n.items{display:grid;gap:5px}\n.items.six{grid-template-columns:1fr 1fr}\n.line{display:flex;align-items:center;gap:3px;justify-content:space-between;color:#f2f1e7;font-size:14px;padding:7px 10px;background:linear-gradient(90deg,#142c3c,#0a1b2a);border:1px solid #41565f85;border-radius:5px;text-align:left}\n.line b{color:var(--gold);white-space:nowrap}\n.line small{display:block;font-size:12px;color:var(--accent)}\n.six .line{font-size:13px;padding:7px}\n.line:is(.queen,.beast,.phoenix,.weapon,.eternal){color:var(--accent);font-weight:650}\n.line:is(.queen,.beast,.phoenix,.weapon),.g-weapon .line.eternal{border-color:var(--accent)}\n.sub,.hint,.note{font-size:12px;line-height:1.35;color:#c6d7de;margin:0}\n.hint{color:#d2beb3}\n.note{color:#ffdfa5;font-size:13px;min-height:18px}\nfooter{display:flex;gap:9px;align-items:center;justify-content:center;padding:0 2px}\nfooter button{flex:1;white-space:nowrap;font-weight:bold;min-height:43px;font-size:15px;border-radius:7px}\n.gold{background:linear-gradient(#fff1c2,#f3cb7a 34%,#c48939);color:#321a06;font-weight:750;box-shadow:inset 0 0 0 1px #edbf6d,inset 0 0 0 3px #a46b34,0 2px 4px #000a;flex:1.7;text-shadow:0 1px #fff5}\n.flat{background:linear-gradient(#23505c,#0c2231);color:#fff0cc;border:1px solid #c39c61;box-shadow:inset 0 0 0 2px #071221}\n.load{align-self:center;grid-row:1/4}\n.hub .x{right:0}\n.offers{min-height:0;display:grid;gap:8px;grid-template-rows:repeat(4,minmax(92px,1fr));overflow:auto;overscroll-behavior:contain}\n.row{position:relative;display:grid;grid-template-columns:46% minmax(0,1fr);grid-template-rows:minmax(0,1fr);align-items:center;text-align:left;gap:10px;background:linear-gradient(108deg,var(--tone),#0b1927 88%);border:1px solid var(--accent);border-radius:9px;padding:7px 10px 7px 7px}\n.thumb{display:grid;place-items:center;min-width:0;min-height:0;height:100%;position:relative}\n.thumb img{position:absolute;display:block;width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 2px 3px #02091288)}\n.brief{display:grid;align-content:center;gap:4px;min-width:0;line-height:1.25}\n.packtitle{color:var(--accent);font:700 16px/1.14 Georgia,Anuphan,Tahoma,sans-serif;text-wrap:balance}\n.row.queen .packtitle{line-height:1.28}\n.packtitle span{white-space:nowrap}\n.sum,.right{display:flex;align-items:center;justify-content:space-between;gap:2px 4px;flex-wrap:wrap}\n.sum{color:#ffdf9e;font-size:13px}\n.sum b{font-size:15px;color:#fff1c8}\n.sum strong{font-size:13px;color:var(--accent);font-variant-numeric:tabular-nums}\n.sum span{font-size:12px;color:#e5d7bf;white-space:nowrap}\n.right{border-top:1px solid #ffffff33;padding-top:4px;color:#d8efe9}\n.right .stamp{font-size:14px;letter-spacing:0;line-height:1.24}\n.right small{font-size:12px;color:#c3d4dc;white-space:nowrap}\n.goods{display:flex;flex-direction:column;min-height:0;gap:10px}\n.large,.small{display:flex;justify-content:space-evenly;gap:5px}\n.item{flex:1;display:flex;flex-direction:column;align-items:center;font-size:13px;color:#ffedca;line-height:1.25}\n.image{position:relative;width:clamp(44px,14vw,76px);height:auto;aspect-ratio:1;display:grid;place-items:center;background:radial-gradient(ellipse,var(--tone),#081322);border:1px solid #c19853;border-radius:9px;box-shadow:0 1px 5px #000c;margin-bottom:6px}\n.image img,.atlas{display:block;position:absolute;width:100%;height:100%;object-fit:contain;border-radius:8px;background-size:800% 700%}\n.item.queen img{transform:translateY(-5%) scale(1.16)}\n.mainitem{font-size:15px;font-weight:700;color:var(--accent)}.mainitem .image{width:min(38vw,154px)}\n.qty,.image em{position:absolute;bottom:-3px;right:-3px;background:#041020ed;border:1px solid #9a804e;border-radius:5px;min-width:26px;padding:0 3px;font:bold 14px/1.35 Arial;color:#ffe4a4}\n.image em{font-size:22px;left:-3px;top:-3px;bottom:auto;right:auto}\n.mainitem .label small{display:block}\n.error{color:#ffc89d}\n@media (orientation:portrait) and (max-height:740px){\n .sheet{padding:13px 12px;gap:5px}header{min-height:49px}h1{font-size:19px}.caption{font-size:11px}\n .side{gap:5px}.meter{padding:5px}.equiv b{font-size:26px}.line,.six .line{font-size:12px;padding:5px 6px}\n .note,.hint,.sub{font-size:11px}.note{min-height:14px}.feature{gap:5px}footer button{min-height:39px;font-size:14px}\n .row{padding:5px 7px 5px 5px;gap:7px}.brief{gap:3px}.packtitle{font-size:14px}.sum b,.sum strong{font-size:13px}.sum span{font-size:11px}.right{padding-top:3px}.right .stamp{font-size:13px}.right small{font-size:11px}\n}\n@media (orientation:landscape) and (min-width:535px){\n .sheet{width:min(940px,calc(100vw - 16px));height:min(495px,calc(100dvh - 12px));padding:11px 16px 13px;grid-template-columns:minmax(0,1fr) auto;grid-template-rows:auto minmax(0,1fr) auto;gap:6px 12px}\n header{grid-column:span 2;min-height:39px;padding:4px 35px;flex-direction:row;align-items:center;gap:16px}\n .caption{order:2;font-size:12px}h1,.queen h1{margin:0;font-size:21px}\n .x{right:0;top:2px}\n .feature{grid-column:span 2;display:grid;grid-template-columns:1.24fr 1fr;gap:14px}\n .feature.granted{display:flex}.granted .side{display:grid;grid-template-columns:.66fr 1.34fr;align-content:center;grid-template-rows:auto auto;gap:12px;height:100%}.granted .goods{grid-column:2;grid-row:1/3;align-self:center}\n figure{max-height:none;min-height:0;height:100%}\n .side{align-self:safe center;gap:6px}.meter{padding:5px 2px}.equiv b{font-size:26px}.clock small,.equiv span{font-size:12px}\n .items{gap:4px}.line,.six .line{padding:6px;font-size:13px}.sub,.hint{font-size:11px}\n .note,.list>.hint{align-self:center;padding-left:5px;text-align:left;font-size:12px}\n footer{width:37vw;max-width:355px;gap:6px}footer button{min-height:38px;font-size:14px}\n .offers{grid-column:span 2;grid-template-columns:1fr 1fr;grid-template-rows:repeat(2,minmax(90px,1fr))}\n .row{grid-template-columns:46% minmax(0,1fr)}\n .load{grid-column:1/3;grid-row:1/3}\n .image{width:min(14vh,66px)}.mainitem .image{width:min(28vh,134px)}.item{font-size:12px}.mainitem{font-size:13px}\n}\n@media(orientation:landscape) and (min-width:535px) and (max-width:745px){\n .feature{grid-template-columns:1.04fr 1fr;gap:6px}.sheet{padding:10px 12px 11px;gap:4px 8px}\n .line,.six .line{font-size:11px;padding:4px}.sub,.hint,.note,.list>.hint{font-size:10px}.side{gap:4px}\n h1,.queen h1{font-size:18px}.caption{font-size:10px}.stamp{font-size:16px}\n .row{padding:4px 6px 4px 4px;gap:6px}.brief{gap:2px}.row .packtitle{font-size:13px}.sum b,.sum strong{font-size:13px}.sum span{font-size:11px}.right{padding-top:3px}.right .stamp{font:700 12px/1.2 Tahoma,Arial,sans-serif}.right small{font-size:11px}\n footer{width:40vw}footer button{font-size:12px;min-height:35px}\n .item{font-size:11px}.mainitem{font-size:12px}.image{width:min(13vh,58px)}\n}\n\n\n.feature,figure,.side,figure img{min-width:0}\n@media(orientation:landscape) and (min-width:535px){.feature{grid-template-rows:minmax(0,1fr)}}\n\n@media(orientation:portrait){\n .sheet.detail{height:min(calc(100dvh - 16px),calc(min(66.67vw,304px) + 432px))}\n .sheet.weapon{height:min(calc(100dvh - 16px),calc(min(66.67vw,304px) + 404px))}\n .sheet.detail:has(.granted){height:min(calc(100dvh - 16px),calc(min(55vw,270px) + 408px))}\n .sheet.list{height:min(calc(100dvh - 16px),calc(min(118vw,530px) + 228px))}\n .feature:not(.granted) figure img{border-radius:5px}\n}\n@media (orientation:portrait) and (max-height:740px){\n .sheet.detail{height:min(calc(100dvh - 16px),calc(min(66.67vw,304px) + 373px))}\n}\nbutton{-webkit-tap-highlight-color:transparent}\n\n@media(orientation:landscape) and (max-height:340px), (orientation:portrait) and (max-height:600px){\n .brief{gap:1px}.sum,.right{row-gap:1px}.sum b,.sum strong{font-size:12px;line-height:1.1}\n .sum span,.right small{line-height:1.1}.right{padding-top:2px}\n}\n";
 const t=(th,en,zh)=>{const lang=w.SoulbeastLocale?.get?.()||document.documentElement.lang;return /^zh/i.test(lang)?zh:/^en/i.test(lang)?en:th};
 const msg={
  phoenix:t('อิกนิส ฟีนิกซ์','Ignis, Phoenix','凤凰'),
  weapon:t('อาวุธตำนานสุริยคราสตรงอาชีพ','Eclipse weapon for your class','本职业日蚀传说武器'),
  beast:t('สุ่มอสูรตำนาน','Random legendary beast','随机传说异兽'),
  queen:t('แอสเทียร์ ราชินีซัคคิวบัส','Astier, Succubus Queen','魅魔女王'),
  gear:t('สุ่มอุปกรณ์ตำนาน','Random legendary gear','随机传说装备'),
  hp:t('ยาฟื้น HP','HP potion','生命药水'),mp:t('ยาฟื้น MP','MP potion','魔力药水'),
  jade:t('ผนึกหยก','Jade seal','玉封印'),eternal:t('ผนึกนิรันดร์','Eternal seal','永恒封印'),
  teleport:t('ใบเทเลพอร์ต','Teleport scroll','传送卷轴')
 };
 const words={
  chance:t('โอกาสที่','Chance','机会'),claim:t('รับของที่ศาลา','Claim at the pavilion','凉亭领取'),
  now:t('รับแพ็กนี้','Claim pack','领取礼包'),done:t('รับแล้ว','Claimed','已领取'),expired:t('หมดเวลา','Expired','已过期'),
  later:t('ไว้ก่อน','Later','稍后'),close:t('ปิด','Close','关闭'),back:t('ย้อนกลับ','Back','返回'),all:t('ดูทุกแพ็ก','All packs','所有礼包'),
  ready:t('เปิดแล้ว','Unlocked','已解锁'),expiredOne:t('รอบใหม่','Next chance','下次机会'),
  single:t('ซื้อได้ครั้งเดียวต่อตัวละคร','One purchase per character','每个角色限购一次'),
  times:t('เหลือเวลา','Time left','剩余时间'),
  offer:t('ข้อเสนอพิเศษจำกัดเวลา','Limited-time offers','限时特惠'),
  value:t('คูปอง','coupons','兑换券'),
  loading:t('กำลังตรวจสอบสิทธิ์…','Checking…','正在查询…'),
  wait:t('รอยืนยันการชำระเงิน','Pending payment verification','等待付款确认'),
  full:t('ค่ายเต็ม เพิ่มที่ว่างแล้วกลับมารับได้','Camp full. Free a slot and return.','营地已满，腾出空位后可再领。'),
  retry:t('ลองใหม่','Retry','重试'),
  problem:t('ยังยืนยันสิทธิ์ไม่ได้ กรุณาลองใหม่','Could not verify. Please retry.','暂时无法确认，请重试。')
 };
 const esc=x=>String(x??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
 const name=id=>id==='queen'?t('แอสเทียร์ ราชินีซัคคิวบัส','Astier • Succubus Queen','魅魔女王礼包'):packs[id].name;
 const btn=(action,label,style='')=>'<button type="button" data-special="'+action+'" class="'+style+'">'+label+'</button>';
 const title=id=>'<b class="packtitle">'+name(id).split(' ').map(word=>'<span>'+esc(word)+'</span>').join(' ')+'</b>';
 const pic=(src,alt='')=>'<img draggable="false" src="'+src+'" alt="'+esc(alt)+'">';
 const diamond='<span class="gem" aria-hidden="true">◆</span>';
 const money=id=>esc(w.SBPavilionPrices?.[id]??('$'+packs[id].usd));
 function revealQueen(){
  try{
   const movies=w.SoulbeastCinematics;
   if(!movies||movies.isOpen())return;
   let prefs={};
   try{prefs=JSON.parse(localStorage.getItem('sealbeast_audio_v1')||'{}')||{}}catch{}
   movies.gacha([{type:'pet',key:'crimson-wing-demon'}],{nameFor:()=>msg.queen,
    muted:prefs.enabled===false,volume:prefs.volume??1});
  }catch(err){console.warn('Astier intro unavailable',err)}
 }
 function icon(key,itemId){
  const info=catalog?.icons[itemId];
  const source=(key!=='queen'&&info&&art[info.src])||art[key];
  const index=info?.index;
  const image=Number.isInteger(index)?
    '<i class="atlas" style="background-image:url('+source+');background-position:'+(index%8*100/7)+'% '+(Math.floor(index/8)*100/6)+'%"></i>':pic(source,msg[key]);
  return image+(key==='eternal'?'<em>∞</em>':'');
 }
 const pct=id=>quote(id).percent+'%';
 const activeStatus=(offer,now)=>offer.status==='active'&&now>=offer.endsAt?'expired':offer.status;
 function subtitle(o,now){
  switch(activeStatus(o,now)){
   case 'ready':return words.ready;
   case 'locked':return (o.attempt===2?words.expiredOne+' ':'')+'Lv.'+o.level;
   case 'owned':return words.claim;
   case 'claimed':return words.done;
   case 'active':return timeLeft(o.endsAt-now);
   default:return words.expired;
  }
 }
 const label=(id,o)=>o.attempt===1&&id==='phoenix'?t('เข้าเล่นครั้งแรก','First visit','首次进入'):'Lv.'+o.level;
 function goods(id,o,job){
  const p=packs[id],highest=Math.max(...p.lines.map(([k,q])=>perItem[k]*q));
  const pool=[...(o.rewards||[])];
  function make([k,qty]){
   const item=pool.find(a=>k==='gear'||k==='weapon'?a.kind==='gear':
    ['queen','phoenix','beast'].includes(k)?a.kind==='beast':a.id===({hp:'pot',mp:'eth',jade:'seal2',eternal:'eternalSeal',teleport:'teleportScroll'})[k]);
   const key=item?.id||(k==='weapon'?catalog?.weapons[job]:null);
   const specific=key&&catalog?.names[key];
   const isBig=perItem[k]*qty===highest;
   const label=(item&&specific&&['gear','beast','weapon'].includes(k))?t(specific,msg[k],msg[k]):msg[k];
   const sub=k==='weapon'?(specific&&!item?t(specific,'Class matched','对应职业')+' · ':'')+t('สวมได้ Lv.50','Equip at Lv.50','Lv.50 可装备'):'';
   if(!item)return '<div class="line '+k+'"><span>'+esc(label)+(sub?'<small>'+esc(sub)+'</small>':'')+'</span><b>×'+qty+'</b></div>';
   return '<div class="item '+k+(isBig?' mainitem':'')+'">'+
    '<div class="image">'+icon(k,key)+'<span class="qty">×'+(item?.qty||qty)+'</span></div>'+
    '<div class="label">'+esc(label)+(sub?'<small>'+esc(sub)+'</small>':'')+'</div></div>';
  }
  const large=p.lines.filter(([k,q])=>perItem[k]*q===highest);
  const small=p.lines.filter(([k,q])=>perItem[k]*q!==highest);
  if(!o.rewards?.length)return '<div class="items '+(id==='phoenix'?'six':'')+'">'+p.lines.map(make).join('')+'</div>';
  return '<div class="goods g-'+id+'"><div class="large">'+large.map(make).join('')+'</div>'+
    (small.length?'<div class="small">'+small.map(make).join('')+'</div>':'')+'</div>';
 }
 let showing=null;
 function open({bridge=w.SBTimedBridge,place='shop',initial=null,selected=null,demo=false,onClose}={}){
  if(showing||!bridge||!document.body||w.SoulbeastCinematics?.isOpen())return false;
  if(place==='alert'&&(document.querySelector('dialog[open]')||document.visibilityState==='hidden'))return false;
  const dialog=document.createElement('dialog');
  dialog.className='sb-special';dialog.translate=false;
  dialog.style.cssText='all:revert!important;display:block!important;position:fixed!important;inset:0!important;padding:0!important;margin:auto!important;max-width:100%!important;max-height:100%!important;width:fit-content!important;height:fit-content!important;border:0!important;overflow:visible!important;background:transparent!important';
  const host=document.createElement('div'),style=document.createElement('style');
  style.textContent='dialog.sb-special::backdrop{background:#030611d9!important}';
  dialog.append(style,host);document.body.append(dialog);
  const root=host.attachShadow({mode:'open'});
  const sheet=document.createElement('style'),body=document.createElement('section');
  sheet.textContent=css;root.append(sheet,body);
  let data=null,at=0,notice='',closed=false,confirm=false,busy=false,failed=false,timer,anim;
  const now=()=>data.now+Math.max(0,performance.now()-at);
  function apply(snapshot){
   if(!snapshot||!Number.isFinite(snapshot.now)||!ids.every(k=>snapshot.offers?.[k]))throw Error('Bad timed response');
   data=snapshot;at=performance.now();
  }
  function close(){
   if(closed)return;
   closed=true;clearInterval(timer);cancelAnimationFrame(anim);document.removeEventListener('visibilitychange',visibility);
   if(dialog.open)dialog.close();dialog.remove();showing=null;onClose?.();
  }
  function status(id){
   const o=data.offers[id];
   return '<span class="stamp" data-clock="'+id+'">'+subtitle(o,now())+'</span>';
  }
  function row(id){
   const o=data.offers[id],q=quote(id);
   return btn(id,'<span class="thumb">'+pic(art['banner'+id])+'</span><span class="brief">'+title(id)+
    '<span class="sum"><b>'+money(id)+'</b><span>'+q.total+' '+words.value+'</span><strong>'+pct(id)+'</strong></span>'+
    '<span class="right">'+status(id)+'<small>'+words.chance+' '+o.attempt+'/2</small></span></span>','row '+id);
  }
  function render(){
   if(closed)return;
   const id=selected,shop=place!=='elder';
   const closeButton='<button class="x" type="button" data-special="close" aria-label="'+words.close+'">×</button>';
   let content='',footer='',heading='';
   body.className='sheet '+(id?'detail '+id:'list');
   if(!data){
    content='<div class="load">'+(failed?words.problem:words.loading)+'</div>';
    footer=failed?btn('retry',words.retry,'gold'):'';
   }else if(!id){
    heading=words.offer;
    content='<header class="hub"><div class="caption">'+diamond+' SOULBEAST '+diamond+'</div><h1>'+heading+'</h1>'+closeButton+'</header>'+
      '<main class="offers">'+ids.filter(k=>bridge.buy||['owned','claimed'].includes(data.offers[k].status)).map(row).join('')+'</main><div class="hint">'+words.single+' · '+t('รับที่ท่านปู่เคราขาว','Collect from Whitebeard','向白须老人领取')+'</div>';
    footer=btn('close',words.close,'flat');
   }else{
    const o=data.offers[id],q=quote(id),s=activeStatus(o,now()),available=s==='active';
    const win=s==='active'||s==='ready';
    heading=name(id);
    const statusLine=s==='claimed'?words.done:s==='owned'?words.claim:words.chance+' '+o.attempt+'/2 · '+label(id,o);
    const h='<header><div class="caption">'+diamond+' '+words.offer+' · '+statusLine+'</div><h1>'+heading+'</h1>'+closeButton+'</header>';
    const meter='<div class="meter"><div class="equiv"><b>'+pct(id)+'</b><span>'+
     t('มูลค่า '+q.total+' คูปอง','Worth '+q.total+' coupons','价值 '+q.total+' 张')+'</span></div><div class="clock">'+
     '<small>'+(win?words.times:words.offer)+'</small>'+status(id)+'</div></div>';
    const info='<div class="hint">'+t('เทียบการซื้อปกติ 1 USD = 5 คูปอง','Standard rate · 5 coupons per USD','普通购买 1 USD = 5 张')+
     ' · '+money(id)+'</div>';
    const tip=s==='owned'?t('ซื้อสำเร็จแล้ว รับที่ท่านปู่เคราขาวในเมืองหลวง','Purchased. Visit Whitebeard in the capital.','已购买，去首都白须老人处领取。'):
     s==='claimed'?t('รับของเข้าตัวละครเรียบร้อยแล้ว','Rewards delivered','奖励已到账'):
     confirm?t('ยืนยันซื้อให้ '+esc(bridge.character?.()?.name||'ตัวละครนี้')+' · รับที่ท่านปู่เคราขาว','Confirm purchase · Collect from Whitebeard','确认购买 · 向白须老人领取'):
      (available&&o.attempt===2?t('โอกาสสุดท้าย','Final chance','最后机会'):words.single)+' · '+t('รับที่ท่านปู่เคราขาว','Collect at the pavilion','凉亭领取');
    const done=!!o.rewards?.length;
    const sigil=done?'':'<figure>'+pic(art['banner'+id],heading)+'</figure>';
    const disclaimer=id==='weapon'?t('ภาพตัวอย่าง · ได้อาวุธตามอาชีพ','Sample • Weapon matches your class','图片为示例 · 匹配职业'):
     id==='beast'?t('ภาพตัวอย่าง · สุ่มอสูร 1 จาก 18 และอุปกรณ์ 1 จาก 96','Sample · 1 of 18 beasts and 1 of 96 gear items','示例图 · 随机异兽 1/18 · 装备 1/96'):
      t('ภาพอุปกรณ์เป็นตัวอย่าง · สุ่ม 1 จาก 96','Sample gear · 1 of 96','装备为示例 · 随机 1/96');
    content=h+'<main class="feature '+(done?'granted':'')+'">'+sigil+'<div class="side">'+meter+goods(id,o,bridge.character?.()?.job)+
      (done?'':'<div class="sub">'+disclaimer+'</div>')+info+'</div></main><p class="note">'+(notice||tip)+'</p>';
    footer=btn(confirm?'back':'list',confirm?words.back:words.all,'flat');
    if(bridge.orderState?.(id)&&bridge.buy&&!['owned','claimed','revoked'].includes(s))footer+=btn('resume',t('ตรวจรายการ','View order','查看订单'),'gold');
    else if(available&&bridge.buy)footer+=btn(confirm?'buy':'confirm',
       (confirm?(demo?t('ทดลองซื้อ','Simulate','模拟购买'):t('ยืนยันซื้อ','Confirm','确认购买')):t('ซื้อแพ็ก','Buy pack','购买'))+' · '+money(id),'gold');
    else if(s==='owned'&&!shop&&bridge.claim)footer+=btn('claim',words.now,'gold');
    else footer+=btn('close',place==='alert'?words.later:words.close,'gold');
   }
   if(failed&&data){footer=btn('refresh',words.retry,'gold');content+='<div class="error">'+words.problem+'</div>'}
   body.innerHTML=content+'<footer>'+footer+'</footer>';
   dialog.setAttribute('aria-label',heading||words.offer);
   if(busy)body.querySelectorAll('button:not(.x)').forEach(b=>b.disabled=true);
   if(dialog.open)body.querySelector('.x')?.focus({preventScroll:true});
  }

  function tick(){
   if(!data||busy||closed||failed)return;
   let expired=false;
   for(const c of body.querySelectorAll('[data-clock]')){
    const o=data.offers[c.dataset.clock];
    if(o.status!=='active')continue;
    const time=now();
    c.textContent=subtitle(o,time);
    if(time>=o.endsAt)expired=true;
   }
   if(expired)act('refresh');
  }
  async function announce(){
   if(!bridge.notify)return;
   const ready=ids.filter(k=>data.offers[k].status==='ready');
   if(!ready.length)return;
   if(ready.length>1||!selected||!ready.includes(selected))selected=null;
   render();
   // Only start clocks once the actual offer(s) have reached a visible modal.
   await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
   for(const k of ready){
    if(closed||!dialog.open||document.visibilityState!=='visible')return;
    if(data.offers[k].status!=='ready')continue;
    if(k!==selected&&!body.querySelector('[data-special="'+k+'"]'))continue;
    apply(await bridge.notify(k,data.offers[k].attempt));
   }
  }
  async function act(action){
   if(closed)return;
   if(action==='close'){if(!busy||!data)close();return}
   if(busy)return;
   notice='';
   if(ids.includes(action)){selected=action;confirm=false;render();return}
   if(action==='list'){selected=null;confirm=false;render();return}
   if(action==='back'){confirm=false;render();return}
   if(action==='confirm'){confirm=true;render();return}
   const id=selected;
   let play=false;
   busy=true;failed=false;
   body.querySelectorAll('button:not(.x)').forEach(b=>b.disabled=true);
   try{
    if(id&&((action==='buy'&&confirm&&activeStatus(data.offers[id],now())==='active')||(action==='resume'&&bridge.orderState?.(id)))){
     apply(await bridge.buy(id,data.offers[id].attempt));
     if(data.pending)notice=words.wait;
    }else if(action==='claim'&&place==='elder'&&id&&data.offers[id].status==='owned'){
     apply(await bridge.claim(id));
     play=id==='queen'&&data.offers[id].status==='claimed'&&data.offers[id].rewards?.some(item=>item.kind==='beast'&&item.id==='crimson-wing-demon');
    }else{
     apply(action==='init'&&initial?initial:await bridge.preview());
     const ready=ids.filter(k=>data.offers[k].status==='ready');
     if(action==='init'&&place==='alert'&&ready.length===1)selected=ready[0];
     if(action==='init'&&place==='elder'&&!selected&&ready.length===0){
      const owned=ids.filter(k=>data.offers[k].status==='owned');
      if(owned.length===1)selected=owned[0];
     }
     if(action==='init'&&place==='alert'&&!ready.length){close();return}
     await announce();
    }
   }catch(e){
    if(/camp_full/.test(e?.message||''))notice=words.full;
    else if(/offer_closed|timed_checkout_unavailable|stale_timed_window|timed_already_claimed/.test(e?.message||'')){
     try{apply(await bridge.preview());await announce()}catch{failed=true}
    }else failed=true;
   }finally{
    busy=false;confirm=false;render();
   }
   if(play&&!closed)revealQueen();
  }
  function visibility(){if(document.visibilityState==='visible'&&!closed&&!busy&&!w.SoulbeastCinematics?.isOpen())act('refresh')}
  root.addEventListener('click',e=>{const button=e.target.closest('[data-special]');if(button&&!button.disabled)act(button.dataset.special)});
  dialog.addEventListener('cancel',e=>{e.preventDefault();if(confirm)act('back');else if(!busy)close()});
  dialog.addEventListener('close',close,{once:true});
  try{render();dialog.showModal()}catch{dialog.remove();return false}
  showing=dialog;document.addEventListener('visibilitychange',visibility);
  timer=setInterval(tick,300);
  act('init');
  return true;
 }
 // Called from the walking scene. No network polling while idle at a fixed level.
 let tested='',pending=false,nextCheck=0;
 function check({player,read,blocked,stop,onClose}){
  const bridge=w.SBTimedBridge;
   if(!bridge?.notify||showing||pending||Date.now()<nextCheck||blocked())return;
  const code=p=>p?.code||p?.characterId||p?.walkId;
  if(!code(player))return;
  const fingerprint=p=>JSON.stringify([code(p),...ids.map(k=>packs[k].levels.filter(x=>x<=p.lv).length)]);
  const key=fingerprint(player);
  if(key===tested)return;
  pending=true;
  Promise.resolve().then(()=>bridge.preview()).then(state=>{
   if(bridge!==w.SBTimedBridge||fingerprint(read()||{})!==key||blocked()||showing)return;
   if(!ids.some(k=>state.offers[k]?.status==='ready')){tested=key;return}
   if(open({place:'alert',bridge,initial:state,onClose:()=>{nextCheck=Date.now()+3500;onClose?.()}}))stop();
  }).catch(()=>{nextCheck=Date.now()+30000}).finally(()=>{pending=false;nextCheck=Math.max(nextCheck,Date.now()+1800)});
 }
 w.SBTimed={open,check,poster:id=>art['banner'+id],isOpen:()=>!!showing};
})(window);
