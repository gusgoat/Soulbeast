export const places={footprints:'รอยเท้าอสูร',bandit:'ค่ายโจรป่า',stranger:'นักเดินทางปริศนา',
 bush:'พุ่มไม้รก',mist:'ม่านหมอก',ruins:'ซากวิหารร้าง',spring:'ลำธารใส',revival:'บ่อชุบชีวิต',
 cleanse:'บ่อชำระล้าง',shrine:'ศาลเจ้าเก่า',hospital:'ศาลาหมอยา',village:'หมู่บ้านกลางป่า',
 secret:'สถานที่ลับ',specialEvent:'เหตุการณ์พิเศษ',riddleReward:'ปริศนาขุมทรัพย์',riddleHazard:'ปริศนาอันตราย',
 villager:'ชาวบ้านกลางป่า',taleFollow:'ตามรอยชาวบ้าน',taleEvent:'เรื่องเล่ากลางป่า',
 warp:'ประตูบอสต้องห้าม',falseBoss:'ห้องเทวรูป',exit:'ทางออกสู่เมือง',unknown:'ทางลึกลับ'};
const format=n=>n.toLocaleString('th-TH');
function el(tag,text,cls){
 const node=document.createElement(tag);if(text)node.textContent=text;if(cls)node.className=cls;return node;
}
function button(label,action,cls){
 const b=el('button',label,cls);b.type='button';b.onclick=action;return b;
}
// Resolve from the walk module for domain-root, /Soulbeast/ and packaged Android.
// Only the image sits inside the clip. Labels, costs and actions stay readable
// if the sheet is missing or the player is still downloading it.
function picture(panel){
 if(!panel||!/^(?:events|riddles|tales|secrets|stage7|boss-gates)\/[a-z0-9_-]+(?:\.png)?\.webp$/.test(panel.file))return null;
 const [width,height,x,y,w,h]=panel.rect||[1,1,0,0,1,1];
 if(!(w>0&&h>0&&x>=0&&y>=0&&x+w<=width+.001&&y+h<=height+.001))return null;
 const frame=el('span',null,'fsPicture'),img=el('img');
 frame.style.setProperty('--ratio',panel.rect?String(w/h):'1.5');
 img.alt='';img.draggable=false;img.decoding='async';
 if(panel.rect){
  Object.assign(img.style,{width:width/w*100+'%',height:height/h*100+'%',left:-x/w*100+'%',top:-y/h*100+'%'});
 }else img.onload=()=>frame.style.setProperty('--ratio',String(img.naturalWidth/img.naturalHeight));
 img.onerror=()=>frame.remove();
 img.src=new URL('../../assets/ui/'+panel.file,import.meta.url).href;
 frame.append(img);return frame;
}
const errors={insufficient_gold:'เหรียญไม่พอ',stale_purchase:'รายการมีการเปลี่ยนแปลง โปรดตรวจของก่อนซื้ออีกครั้ง',
 camp_full:'ค่ายเต็มแล้ว กรุณาเว้นที่ว่างก่อนรับอสูร',missing_cost:'พลังหรือสิ่งของไม่พอ ลองเลือกทางอื่น',
 stale_story:'ตัวเลือกนี้เปลี่ยนแล้ว กรุณาตรวจสอบอีกครั้ง',
 forest_visit_expired:'ปาร์ตี้เดินไปทางถัดไปแล้ว',battle_active:'กำลังเริ่มการต่อสู้',invalid_forest_visit:'เดินเข้าใกล้จุดนี้แล้วลองอีกครั้ง'};
export function forestServices({send,pause,resume,refresh,leave,stop,battle,fallen}){
 const dialog=el('dialog');dialog.id='forestService';dialog.setAttribute('aria-labelledby','serviceTitle');
 const head=el('div',null,'fsTop'),title=el('strong'),balance=el('span'),body=el('div',null,'fsBody');
 title.id='serviceTitle';
 const back=button('เดินต่อ',close,'frame');
 const message=el('div',null,'fsNotice');message.role='status';
 head.append(title,balance,back);dialog.append(head,message,body);document.body.append(dialog);
 let current=null,pending=false,tab=0,latest;
 dialog.oncancel=e=>{e.preventDefault();close()};
 function close(){
  if(!current||pending)return;
  current=null;dialog.close();resume();
 }
 function storyLead(image,text){
  const row=el('div',null,'fsLead'),art=picture(image);
  if(art)row.append(art);
  row.append(el('div',text,'fsStory'));body.append(row);
 }
 function show(data,scroll=0){
  latest=data;body.replaceChildren();message.textContent=data.message||'';
  body.scrollTop=0;message.scrollTop=0;
  dialog.classList.toggle('fsIllustrated',!!(data.story||data.image));
  balance.textContent=data.gold!==undefined?format(data.gold)+' เหรียญ':'';
  if(data.image&&data.message){
   message.textContent='';
   storyLead(data.image,data.message);
   body.lastElementChild.role='status';
  }
  if(data.defeated){body.append(button('กลับโรงพยาบาล',()=>{close();void fallen()},'frame fsBuy'));return}
  if(data.trial){body.append(button('เข้าสู้คนเดียว',()=>{close();battle()},'frame fsBuy'));return}
  if(data.story){
   const {title:heading,text,choices,warning,image}=data.story;
   title.textContent=heading;
   storyLead(image,text);
   if(warning)body.append(el('strong',warning,'fsWarning'));
   const list=el('div',null,'fsOptions');
   list.style.setProperty('--options',String(Math.min(3,choices.length)));
   for(const c of choices){
    const choose=gear=>request('choose',{choice:c.id,revision:data.revision,gear});
    const b=button('',()=>{
     if(!warning&&!c.gear&&!c.detail)return choose();
     const offset=body.scrollTop;
     body.replaceChildren();
     storyLead(c.image,[c.label,c.detail].filter(Boolean).join('\n'));
     if(warning)body.append(el('strong',warning,'fsWarning'));
     if(c.gear){
      if(!c.gear.length)body.append(el('div','ไม่มีอุปกรณ์ที่ใช้แลกได้'));
      for(const g of c.gear)body.append(button('ยืนยันแลก '+g.name,()=>choose(g.id),'fsCard fsChoice'));
     }else body.append(button('ยืนยันคำตอบ',()=>choose(),'frame fsBuy'));
     body.append(button('กลับไปเลือก',()=>{show(data,offset);body.querySelectorAll('.fsOption')[c.id]?.focus({preventScroll:true})},'frame fsBuy'));
     body.scrollTop=0;
    },'fsCard fsChoice fsOption');
    b.disabled=c.locked;
    const art=picture(c.image),copy=el('span',null,'fsCaption');
    if(art)b.append(art);
    copy.append(el('strong',c.label));
    if(c.detail||c.locked)copy.append(el('small',c.locked?'ยังไม่ผ่านเงื่อนไข':c.detail));
    b.append(copy);list.append(b);
   }
   body.append(list);
   body.scrollTop=scroll;
   return;
  }
  if(data.items){market();return}
  if(data.cost){
   if(data.claimed||data.full){message.textContent||='ทุกคนพลังเต็มแล้ว';return}
   body.append(el('div','รักษาผู้ผนึกและอสูรที่พกมาทั้งหมด ฟื้น HP และ MP เต็ม ชุบชีวิตและล้างสถานะผิดปกติ'),
    button('รักษาทั้งทีม · '+format(data.cost)+' เหรียญ',()=>request('heal'),'frame fsBuy'));
  }
 }
 function market(){
  body.replaceChildren();
  const tabs=el('div',null,'fsTabs'),grid=el('div',null,'fsGrid');
  ['ยา','ผนึก','ของใช้','อาวุธ'].forEach((name,i)=>{
   const b=button(name,()=>{tab=i;market()});b.setAttribute('aria-pressed',String(i===tab));tabs.append(b);
  });
  for(const item of latest.items.filter(it=>it.tab===tab)){
   const row=button('',()=>detail(item),'fsCard');
   row.append(el('b',item.name),el('small',item.sold?'ขายแล้ว':'Lv.'+item.lv+' · '+format(item.cost)+' เหรียญ'));
   row.disabled=!!item.sold;grid.append(row);
  }
  body.append(tabs,grid);body.scrollTop=0;
 }
 function detail(item){
  const gear=item.tab===3,locked=!gear&&latest.level<item.lv;
  const limit=Math.min(gear?1:Infinity,Math.floor(latest.gold/item.cost));
  const qty=el('input');qty.type='number';qty.inputMode='numeric';qty.min='1';qty.max=String(Math.max(1,limit));qty.value='1';qty.setAttribute('aria-label','จำนวน');
  const buy=button('',()=>request('buy',{id:item.id,quantity:Number(qty.value),unit:item.cost,revision:latest.revision}),'frame fsBuy');
  function update(){
   const n=Number(qty.value),ok=Number.isSafeInteger(n)&&n>=1&&n<=limit;
   buy.disabled=!ok||locked;
   buy.textContent=locked?'ต้องมี Lv.'+item.lv:limit<1?'เหรียญไม่พอ':ok?'ซื้อ · '+format(n*item.cost)+' เหรียญ':'เลือกจำนวน 1–'+limit;
  }
  qty.oninput=update;update();
  const line=el('div',null,'fsOrder');
  line.append(button('‹ รายการ',market));
  if(!gear)line.append(el('span','จำนวน'),qty);
  line.append(buy);
  body.replaceChildren(el('b',item.name+' · Lv.'+item.lv+' · '+format(item.cost)+' เหรียญ'),line,
   el('div',gear?'อาวุธคราฟต์ · ซื้อได้ 1 ชิ้น':(item.detail||'')+' · มี '+format(item.held)));
  body.scrollTop=0;
 }
 async function request(op,extra={}){
  if(!current||pending)return;
  const here=current;pending=true;body.inert=true;back.disabled=true;message.textContent='กำลังตรวจสอบ…';
  try{
   const result=await send('forestVisit',{...here.location,op,...extra});
   if(current!==here)return;
   if(result.claimed)here.plan.claimed=true;
   if(op==='trap')here.plan.trapped=true;
   show(result);
   try{await refresh()}catch{message.textContent+=' · กำลังรออัปเดตข้อมูลตัวละคร'}
  }catch(e){
   if(current!==here)return;
   message.textContent=errors[e.message]||'ยังยืนยันผลไม่ได้ กรุณาตรวจสอบอีกครั้ง';
   body.replaceChildren(button('ตรวจสอบอีกครั้ง',()=>request(op==='trap'?'trap':'visit'),'frame'));
  }finally{pending=false;body.inert=false;back.disabled=false}
 }
 function open(plan,position,op='visit'){
  if(current||pending||stop())return false;
  const [x,y]=position;current={plan,location:{scene:plan.scene,x,y}};tab=0;
  title.textContent=op==='trap'?'พบกับดัก':plan.storyArt?.title||places[plan.place];
  pause();body.replaceChildren();balance.textContent='';message.textContent='';dialog.classList.remove('fsIllustrated');dialog.showModal();
  if(plan.place==='exit'){
   message.textContent='กลับแผนที่ประเทศโดยไม่เสียเหรียญหรือ EXP เฉพาะคุณจะออกจากปาร์ตี้';
   body.append(button('ออกจากป่าอย่างปลอดภัย',async()=>{
    if(pending||!current)return;
    pending=true;body.inert=true;back.disabled=true;
    try{if(!await leave(current.location))message.textContent='ยังออกจากป่าไม่ได้ โปรดลองใหม่'}
    finally{pending=false;body.inert=false;back.disabled=false}
   },'frame fsBuy'));
  }else void request(op);
  return true;
 }
 return {open,get active(){return !!current},get busy(){return pending},dismiss(){current=null;dialog.close()}};
}
