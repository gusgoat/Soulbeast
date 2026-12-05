'use strict';

function createTerrainEditor(room, hero, showProps=false){
 const floor=room.terrainAuthor?.floor??2;
 const title=room.terrainAuthor?.title??'แก้แผนที่ทะเลทราย';
 const levels=room.terrainAuthor?.levels??{road:'ถนนและลาน',lower:'ร่องหุบชั้นล่าง',oasis:'แอ่งทราย',temple:'ลานบนชั้นหิน'};
 const labels={add:'เพิ่มพื้นที่เดิน',block:'กั้นพื้นที่',link:'เชื่อมต่างระดับ',rock:'ขอบโขดหิน',foot:'ฐานโขดหิน'};
 const colors={add:'#75ffce',block:'#ff6c70',link:'#c6baff',rock:'#ffd166',foot:'#ff8761'};
 const empty=()=>floor===2?{version:1,rocks:[],zones:[]}:{version:1,floor,rocks:[],zones:[]};
 const authored=room.terrainAuthor?.defaults||(room.dressed?desertAuthoredTerrain:null);
 const defaults=()=>authored?structuredClone(authored):floor===2?{...empty(),rocks:desertTerrainRocks()}:empty();
 const storageKey=room.terrainAuthor?.storageKey??(room.dressed?'soulbeast-desert-dressed-editor-v2':'soulbeast-desert-terrain-editor-v1');
 const root=document.createElement('section');
 root.className='terrain-author';
 root.innerHTML=`
  <div class="terrain-tools">
   <div class="terrain-tools-title"><strong>${title} · ชั้น ${floor}</strong><button data-do="test">ลองเดิน</button></div>
   <div class="terrain-tools-row">
    <label>ระดับพื้น <select data-field="level">${Object.entries(levels).map(([id,name])=>`<option value="${id}">${name}</option>`).join('')}</select></label>
    <label data-link hidden>เชื่อมกับ <select data-field="to">${Object.entries(levels).map(([id,name])=>`<option value="${id}">${name}</option>`).join('')}</select></label>
    <label><input data-field="mask" type="checkbox" checked> พื้นที่เดินได้</label>
    <label><input data-field="rocks" type="checkbox" checked> ขอบและฐานหิน</label>
   </div>
   <div class="terrain-tools-row" aria-label="เครื่องมือ">
    <button data-mode="select">เลือก / ลากจุด</button><button data-mode="pan">เลื่อนแผนที่</button>
    ${Object.entries(labels).map(([id,name])=>`<button data-mode="${id}">${name}</button>`).join('')}
    <button data-mode="start">จุดเริ่มทดสอบ</button>
    ${room.propLayout?'<button data-mode="props">จัดพร็อพ</button>':''}
   </div>
   ${room.propLayout?`<div class="terrain-tools-row" data-prop-tools hidden>
    <label>ชนิดพร็อพ <select data-field="prop-kind"><option value="">ทุกชนิด</option>
    ${room.propLayout.kinds.map(({key,name})=>`<option value="${key}">${name}</option>`).join('')}</select></label>
    <button data-do="prop-add">เพิ่มพร็อพ</button>
    <label>ขนาด (%) <input data-field="prop-scale" type="number" min="25" max="300" step="5" value="100" disabled></label>
    ${room.propLayout.rotates?'<label>มุม (°) <input data-field="prop-angle" type="number" min="-180" max="180" step="1" value="0" disabled></label>':''}
    <button data-do="prop-remove">ลบพร็อพ</button><button data-do="prop-reset">${room.propLayout.rotates?'คืนค่าเดิม':'คืนตำแหน่งและขนาดเดิม'}</button>
    <span data-prop-count></span>
   </div>`:''}
   <div class="terrain-tools-row">
    <button data-do="finish" disabled>ปิดรูป</button><button data-do="cancel" disabled>ยกเลิกรูป</button>
    <button data-do="vertex" disabled>แทรกจุดบนขอบ</button><button data-do="remove" disabled>ลบที่เลือก</button>
    <button data-do="undo" disabled>ย้อนการแก้</button>
    <button data-do="out" aria-label="ซูมออก">−</button><button data-do="in" aria-label="ซูมเข้า">+</button><button data-do="fit">ดูทั้งแผนที่</button>
    <button data-do="export">ดาวน์โหลด JSON</button><button data-do="import">เปิด JSON</button>
    <button data-do="switch-draft">เริ่มวาดทางเดินใหม่</button>
    <input data-field="file" type="file" accept="application/json,.json" hidden>
   </div>
   <div class="terrain-tools-status" role="status"></div>
   <div class="terrain-tools-connection" aria-live="polite" hidden></div>
  </div>
  <canvas aria-label="พื้นที่วาดทางเดินและขอบโขดหิน"></canvas>`;
 document.body.append(root);
 const reopen=document.createElement('button');reopen.textContent='กลับไปแก้แผนที่';reopen.className='terrain-edit-return';reopen.hidden=true;
 document.body.append(reopen);
 const canvas=root.querySelector('canvas'),g=canvas.getContext('2d'),status=root.querySelector('[role=status]');
 const connectionGuide=root.querySelector('.terrain-tools-connection');
 const field=name=>root.querySelector(`[data-field="${name}"]`);
 const action=name=>root.querySelector(`[data-do="${name}"]`);
 const duplicates=points=>Math.abs(points.reduce((sum,[x,y],i)=>{const [a,b]=points[(i+1)%points.length];return sum+x*b-y*a},0))<.02;
 function validPoints(points){
  return Array.isArray(points)&&points.length>=3&&points.length<=750&&points.every(p=>
   Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&p[0]>=0&&p[0]<=room.width&&p[1]>=0&&p[1]<=Math.ceil(room.height)
  )&&!duplicates(points);
 }
 function read(data){
  if(data?.version!==1||(data.floor??2)!==floor||(data.base!==undefined&&data.base!=='blank')||
     !Array.isArray(data.rocks)||!Array.isArray(data.zones)||data.rocks.length>200||data.zones.length>400)
   throw Error(`ไฟล์นี้ไม่ใช่แบบแก้แผนที่ชั้น ${floor} รุ่นที่รองรับ`);
  const ids=new Set();
  for(const rock of data.rocks){
   if(!Array.isArray(rock)||typeof rock[0]!=='string'||ids.has(rock[0])||
      !validPoints(rock[1])||(rock[2]!==null&&!validPoints(rock[2])))throw Error('ข้อมูลเส้นขอบหรือฐานหินไม่ครบ');
   ids.add(rock[0]);
  }
  for(const z of data.zones){
   if(!z||!['add','block','link'].includes(z.kind)||!Object.hasOwn(levels,z.level)||
      !validPoints(z.points)||(z.kind==='link'&&(!Object.hasOwn(levels,z.to)||z.to===z.level)))throw Error('ข้อมูลพื้นที่เดินไม่ครบ');
  }
  if(data.props!==undefined){
   if(!data.props||typeof data.props!=='object'||Array.isArray(data.props)||Object.keys(data.props).length>600)
    throw Error('ข้อมูลพร็อพไม่ถูกต้อง');
   for(const [id,edit] of Object.entries(data.props)){
    if(!/^[A-Za-z][A-Za-z0-9-]{1,79}$/.test(id)||!edit||typeof edit!=='object'||
       (edit.hidden!==undefined&&typeof edit.hidden!=='boolean')||
       (edit.angle!==undefined&&(!Number.isFinite(edit.angle)||Math.abs(edit.angle)>180))||
       (edit.level!==undefined&&!Object.hasOwn(levels,edit.level))||
       (!edit.hidden&&(!Number.isFinite(edit.x)||edit.x<0||edit.x>room.width||
        !Number.isFinite(edit.y)||edit.y<0||edit.y>room.height||
        !Number.isFinite(edit.scale)||edit.scale<.25||edit.scale>3))||
       (edit.kind!==undefined&&(!/^[A-Za-z][A-Za-z0-9]{1,49}$/.test(edit.kind)||!Object.hasOwn(levels,edit.level)))){
     throw Error('ตำแหน่งหรือขนาดพร็อพไม่ถูกต้อง');
    }
   }
  }
  return data;
 }
 const draftKey=isBlank=>isBlank?storageKey+'-blank':storageKey;
 const drafts=new Map();
 let notice='';
 for(const isBlank of [false,true]){
  try{
   const saved=localStorage.getItem(draftKey(isBlank));
   if(saved){
    const terrain=read(JSON.parse(saved));
    if(room.terrainAuthor?.defaults&&!terrain.base&&!terrain.zones.length&&!terrain.rocks.length)continue;
    if(!isBlank||terrain.base==='blank')drafts.set(isBlank,terrain);
   }
  }catch{notice='เปิดร่างที่บันทึกไว้ไม่ได้ · ใช้ผังเริ่มต้น'}
 }
 if(!drafts.has(false))drafts.set(false,defaults());
 let draft=drafts.get(false),newDraft=false;
 let active=true,mode=showProps&&room.propLayout?'props':'select',selected=null,drawing=[],grab=null,insert=false;
 let propId=null,placingProp=false;
 let centerX=room.width/2,centerY=room.height/2,zoom=1,lastPaint=0,nextRock=Date.now();
 const masks=new Map();
 let checkedLink=null,linkResult=null;
 const initialStart={x:hero.x,y:hero.y,level:hero.atlasLevel||'road'};
 let start=initialStart;
 const history=[];
 function remember(){
  history.push(JSON.stringify(draft));if(history.length>25)history.shift();
 }
 function sync(){
  if(room.terrainAuthor?.prepareDraft)draft=room.terrainAuthor.prepareDraft(draft);
  room.setTerrainEdits(draft);masks.clear();checkedLink=null;
  if(start===initialStart&&room.dressed)Object.assign(initialStart,{x:room.exit.x,y:room.exit.y+3});
  drafts.set(newDraft,draft);
  try{localStorage.setItem(draftKey(newDraft),JSON.stringify(draft))}catch{}
 }
 function switchDraft(isBlank){
  newDraft=isBlank;
  draft=drafts.get(isBlank)||{...empty(),base:'blank',rocks:structuredClone(draft.rocks)};
  history.length=0;
  selected=null;drawing=[];mode='select';insert=false;
  propId=null;placingProp=false;
  start=isBlank?null:initialStart;
  sync();controls();
 }
 function vertices(){
  if(!selected)return null;
  const {target,index}=selected;
  if(target==='zone')return draft.zones[index]?.points;
  return draft.rocks[index]?.[target==='rock'?1:2];
 }
 function whichLevel(){return field('level').value}
 function selectedProp(){return room.propLayout?.items.find(item=>item.id===propId)}
 function propControls(){
  if(!room.propLayout)return;
  root.querySelector('[data-prop-tools]').hidden=mode!=='props';
  if(mode!=='props')return;
  const kind=field('prop-kind').value,item=selectedProp();
  const count=room.propLayout.items.filter(({p})=>!kind||p.key===kind).length;
  root.querySelector('[data-prop-count]').textContent=count+' ชิ้น';
  action('prop-add').disabled=!kind||room.propLayout.kinds.find(type=>type.key===kind)?.addable===false;
  action('prop-add').setAttribute('aria-pressed',String(placingProp));
  action('prop-remove').disabled=!item||item.required;
  const edit=draft.props?.[item?.id];
  action('prop-reset').disabled=!edit||!!edit.kind||edit.hidden;
  field('prop-scale').disabled=!item;
  field('prop-scale').value=Math.round((item?.p.scale||1)*100);
  if(room.propLayout.rotates){
   field('prop-angle').disabled=!item;
   field('prop-angle').value=Math.round((item?.p.tilt||0)*180/Math.PI);
  }
 }
 function commitProp(id,edit){
  const previous=draft;
  const props={...draft.props};
  if(edit)props[id]=edit;else delete props[id];
  if(Object.keys(props).length>600){controls();say('ร่างนี้มีรายการแก้พร็อพเต็มแล้ว');return false}
  const updated={...draft,props};
  room.setTerrainEdits(updated);
  if(!room.propLayout.fit(id,room.walkable)){
   room.setTerrainEdits(previous);controls();
   say('ขยับจุดนี้ให้ทางเข้าหรือจุดใช้งานอยู่บนพื้นเดินได้');return false;
  }
  remember();draft=updated;sync();controls();
  return true;
 }
 function moveOrScaleProp(item,x,y,scale){
  return commitProp(item.id,{...draft.props?.[item.id],x,y,scale});
 }
 function hitsProp(p,[x,y]){
  const angle=p.tilt||0,cos=Math.cos(angle),sin=Math.sin(angle);
  const dx=x-p.x,dy=y-p.y,u=dx*cos+dy*sin,v=dy*cos-dx*sin,drop=p.anchorDrop||0;
  return Math.abs(u)<=p.w/2&&v>=drop-p.h&&v<=drop;
 }
 function savedConnection(){
  if(mode!=='select'||selected?.target!=='zone')return null;
  const zone=draft.zones[selected.index];
  return zone?.kind==='link'?zone:null;
 }
 function shownConnection(){
  return mode==='link'?{level:whichLevel(),to:field('to').value}:savedConnection();
 }
 function updateConnectionGuide(){
  const shown=shownConnection(),saved=savedConnection();
  connectionGuide.hidden=!shown;
  if(!shown)return;
  const legend='เขียว: '+levels[shown.level]+' · ฟ้า: '+levels[shown.to];
  if(!saved){connectionGuide.textContent=legend+' · พื้นในกรอบเดินได้ วาดให้กรอบแตะทางเดินทั้งสองฝั่ง';return}
  if(checkedLink!==saved){checkedLink=saved;linkResult=room.inspectLink(saved)}
  const {fromFloor,toFloor,overlap,forward,reverse}=linkResult;
  let result='พบจุดเปลี่ยนระดับทั้งสองทิศ';
  if(!fromFloor||!toFloor){
   const missing=[!fromFloor&&levels[saved.level],!toFloor&&levels[saved.to]].filter(Boolean);
   result='ยังไม่พบพื้นเดินได้ในกรอบฝั่ง '+missing.join(' และ ')+' · ลากขอบกรอบให้ถึงพื้นฝั่งนั้น';
  }else if(!(forward&&reverse)){
   const found=forward?levels[saved.level]+' → '+levels[saved.to]:reverse?levels[saved.to]+' → '+levels[saved.level]:null;
   result=(found?'พบทางเชื่อมทิศเดียว '+found:'ยังไม่พบจุดเปลี่ยนระดับ')+
    (overlap?' · ให้กรอบยื่นพ้นพื้นส่วนที่ซ้อนกันทั้งสองด้าน และตรวจฐานหินกับพื้นที่กั้น':
     ' · ตรวจฐานหินและพื้นที่กั้นที่ขวางแนวเดินในกรอบ');
  }
  connectionGuide.textContent=legend+' · '+result;
 }
 function say(message){
  const notes={select:'แตะรูปเพื่อเลือก · ลากจุดเพื่อปรับ · ลบจะลบจุดที่เลือกก่อน',pan:'ลากเพื่อเลื่อนมุมมอง · ใช้ล้อเมาส์หรือปุ่ม + / − เพื่อซูม',
   start:'แตะพื้นที่เดินได้เพื่อกำหนดจุดเริ่มทดสอบ',
   props:'เลือกชนิดเพื่อกรอง · ลากพร็อพเพื่อย้าย · แตะพร็อพเพื่อปรับขนาด'+(room.propLayout?.rotates?'และมุม':'')};
  status.textContent=message||notes[mode]||'แตะตามขอบพื้นที่ทีละจุด แล้วกดปิดรูป';
 }
 function controls(){
  const isBlank=newDraft;
  root.querySelector('.terrain-tools-title strong').textContent=isBlank?
   `${title} · ร่างทางเดินใหม่`:`${title} · ชั้น ${floor}`;
  action('switch-draft').textContent=isBlank?'กลับร่างเดิม':drafts.has(true)?'เปิดร่างทางเดินใหม่':'เริ่มวาดทางเดินใหม่';
  root.querySelector('[data-link]').hidden=mode!=='link';
  for(const button of root.querySelectorAll('[data-mode]'))button.setAttribute('aria-pressed',String(button.dataset.mode===mode));
  action('finish').disabled=drawing.length<3;
  action('cancel').disabled=!drawing.length;
  action('remove').disabled=!selected;
  action('vertex').disabled=!selected||mode!=='select';
  action('vertex').setAttribute('aria-pressed',String(insert));
  action('undo').disabled=!history.length;
  updateConnectionGuide();
  propControls();
 }
 function changeMode(next){
  if(drawing.length){say('ปิดรูปหรือยกเลิกรูปที่วาดอยู่ก่อน');return}
  mode=next;insert=false;
  placingProp=false;
  if(next==='link'&&field('to').value===whichLevel())field('to').value=Object.keys(levels).find(k=>k!==whichLevel());
  say(mode==='foot'&&selected&&selected.target!=='zone'?'แตะวาดฐานใหม่ของหินที่เลือก แล้วกดปิดรูป':null);
  controls();
 }
 function finish(){
  if(!validPoints(drawing)){say('ต้องมีอย่างน้อย 3 จุดที่ล้อมพื้นที่จริง');return}
  if(mode==='foot'&&(!selected||selected.target==='zone')){say('เลือกโขดหินก่อนวาดฐาน');return}
  if(mode==='link'&&whichLevel()===field('to').value){say('เลือกระดับพื้นสองระดับให้ต่างกัน');return}
  remember();
  if(mode==='rock'){
   // A new rock starts with no solid area until its separate base is drawn.
   draft.rocks.push(['rock-'+nextRock++,drawing,null]);
   selected={target:'rock',index:draft.rocks.length-1,vertex:-1};
  }else if(mode==='foot'){
   draft.rocks[selected.index][2]=drawing;
   selected={target:'foot',index:selected.index,vertex:-1};
  }else{
   draft.zones.push({kind:mode,level:whichLevel(),to:mode==='link'?field('to').value:null,points:drawing});
   selected={target:'zone',index:draft.zones.length-1,vertex:-1};
  }
  drawing=[];const wasRock=mode==='rock';mode='select';sync();controls();
  say(wasRock?'วาดขอบหินแล้ว · ใช้เครื่องมือฐานโขดหินเพื่อกั้นการเดิน':'บันทึกลงร่างแล้ว');
 }
 function remove(){
  if(!selected)return;
  const points=vertices();
  if(selected.vertex>=0&&points.length<=3){say('รูปต้องมีอย่างน้อย 3 จุด · แตะด้านนอกจุดเพื่อเลือกทั้งรูปก่อนลบ');return}
  remember();
  if(selected.vertex>=0){points.splice(selected.vertex,1);selected.vertex=-1}
  else{
   if(selected.target==='zone')draft.zones.splice(selected.index,1);
   else if(selected.target==='foot')draft.rocks[selected.index][2]=null;
   else draft.rocks.splice(selected.index,1);
   selected=null;
  }
  sync();controls();say('ลบแล้ว · กดย้อนการแก้เพื่อคืนได้');
 }
 const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
 function metrics(){
  const w=canvas.clientWidth,h=canvas.clientHeight,scale=Math.min(w/room.width,h/room.height)*zoom;
  return {w,h,scale,x:w/2-centerX*scale,y:h/2-centerY*scale};
 }
 function cursor(e){
  const r=canvas.getBoundingClientRect(),{x,y,scale}=metrics();
  return [Math.round(clamp((e.clientX-r.left-x)/scale,0,room.width)*10)/10,
   Math.round(clamp((e.clientY-r.top-y)/scale,0,room.height)*10)/10];
 }
 function zoomAt(delta,sx,sy){
  const before=metrics(),x=(sx-before.x)/before.scale,y=(sy-before.y)/before.scale;
  zoom=clamp(zoom*delta,.8,20);
  const after=metrics();
  centerX=clamp(x-(sx-after.w/2)/after.scale,0,room.width);
  centerY=clamp(y-(sy-after.h/2)/after.scale,0,room.height);
 }
 function polygons(){
  const z=draft.zones.flatMap((item,index)=>item.level===whichLevel()||item.to===whichLevel()?
    [{target:'zone',index,kind:item.kind,points:item.points}]:[]);
  if(!field('rocks').checked)return z;
  for(const [index,[,outline,ground]] of draft.rocks.entries()){
   z.push({target:'rock',kind:'rock',points:outline,index});
   if(ground)z.push({target:'foot',kind:'foot',points:ground,index});
  }
  return z;
 }
 function distance(a,b){return Math.hypot(a[0]-b[0],a[1]-b[1])}
 const pick=document.createElement('canvas').getContext('2d');
 function matching(point){
  return polygons().reverse().find(z=>pick.isPointInPath(desertTerrainPath(z.points),...point));
 }
 canvas.addEventListener('pointerdown',e=>{
  if(e.button!==0&&e.button!==2)return;
  const pt=cursor(e),radius=10/metrics().scale;
  if(mode==='pan'||e.button===2){
   grab={pan:true,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);return;
  }
  if(mode==='props'){
   const kind=field('prop-kind').value;
   if(placingProp&&kind){
    propId='custom-'+Date.now()+'-'+nextRock++;
    placingProp=false;
    if(commitProp(propId,{kind,level:whichLevel(),x:pt[0],y:pt[1],scale:1}))say('เพิ่มพร็อพแล้ว');
    return;
   }
   const candidates=room.propLayout.items.filter(({p})=>!kind||p.key===kind);
   const near=candidates.filter(({p})=>Math.hypot(pt[0]-p.x,pt[1]-p.y)<=radius*.68)
    .sort((a,b)=>Math.hypot(pt[0]-a.p.x,pt[1]-a.p.y)-Math.hypot(pt[0]-b.p.x,pt[1]-b.p.y));
   const item=near[0]||candidates.filter(({p})=>hitsProp(p,pt))
    .sort((a,b)=>b.p.y-a.p.y)[0];
   propId=item?.id??null;
   if(item){
    grab={prop:item,origin:pt,point:{x:item.p.x,y:item.p.y}};
    canvas.setPointerCapture(e.pointerId);
   }
   controls();say();return;
  }
  if(mode==='start'){
   if(!room.walkable(...pt,whichLevel())){say('จุดนี้เดินไม่ได้ · เลือกจุดบนพื้นที่สีเขียวหรือเปลี่ยนระดับพื้น');return}
   start={x:pt[0],y:pt[1],level:whichLevel()};changeMode('select');say('ตั้งจุดเริ่มแล้ว · กดลองเดิน');return;
  }
  if(mode!=='select'){
   if(mode==='foot'&&(!selected||selected.target==='zone')){say('ใช้เลือก / ลากจุด แตะโขดหิน แล้วกลับมาวาดฐาน');return}
   drawing.push(pt);controls();return;
  }
  const points=vertices();
  if(insert&&points){
   let best=0,near=Infinity,insertion=pt;
   for(let i=0;i<points.length;i++){
    const a=points[i],b=points[(i+1)%points.length],dx=b[0]-a[0],dy=b[1]-a[1];
    const f=clamp(((pt[0]-a[0])*dx+(pt[1]-a[1])*dy)/(dx*dx+dy*dy||1),0,1);
    const p=[a[0]+f*dx,a[1]+f*dy],d=distance(p,pt);
    if(d<near){best=i;near=d;insertion=p}
   }
   if(near>radius*1.8){say('แตะให้ใกล้ขอบของรูปที่เลือก');return}
   remember();points.splice(best+1,0,insertion);selected.vertex=best+1;insert=false;sync();controls();return;
  }
  let vertex=-1,closest=radius;
  points?.forEach((p,index)=>{const d=distance(pt,p);if(d<closest){vertex=index;closest=d}});
  if(vertex>=0){
   selected.vertex=vertex;grab={points,vertex,original:points[vertex]};canvas.setPointerCapture(e.pointerId);controls();return;
  }
  const shape=matching(pt);
  selected=shape?{target:shape.target,index:shape.index,vertex:-1}:null;
  controls();say(shape?`เลือก${labels[shape.kind]}แล้ว · ลากจุดหรือกดแทรกจุด`:null);
 });
 canvas.addEventListener('pointermove',e=>{
  if(!grab)return;
  if(grab.pan){
   const {scale}=metrics();
   centerX=clamp(centerX-(e.clientX-grab.x)/scale,0,room.width);
   centerY=clamp(centerY-(e.clientY-grab.y)/scale,0,room.height);
   grab.x=e.clientX;grab.y=e.clientY;return;
  }
  if(grab.prop){
   const [x,y]=cursor(e),p=grab.prop.p;
   grab.point={x:clamp(x-grab.origin[0]+p.x,0,room.width),y:clamp(y-grab.origin[1]+p.y,0,room.height)};
   return;
  }
  if(!grab.moved){remember();grab.moved=true}
  grab.points[grab.vertex]=cursor(e);
 });
 function stopDrag(){
  if(grab?.prop){
   const item=grab.prop,{x,y}=grab.point;grab=null;
   if((x!==item.p.x||y!==item.p.y)&&moveOrScaleProp(item,x,y,item.p.scale))say('ย้ายพร็อพแล้ว');
   return;
  }
  if(grab?.moved){
   if(!validPoints(grab.points)){grab.points[grab.vertex]=grab.original;history.pop();say('คืนจุดเดิมเพราะรูปไม่มีพื้นที่')}
   sync();controls();
  }
  grab=null;
 }
 canvas.addEventListener('pointerup',stopDrag);
 canvas.addEventListener('pointercancel',()=>{if(grab?.prop)grab=null;else stopDrag()});
 canvas.addEventListener('contextmenu',e=>e.preventDefault());
 canvas.addEventListener('wheel',e=>{
  e.preventDefault();const rect=canvas.getBoundingClientRect();
  zoomAt(e.deltaY<0?1.22:1/1.22,e.clientX-rect.left,e.clientY-rect.top);
 },{passive:false});
 function switchToTest(){
  if(drawing.length){say('ปิดรูปที่กำลังวาดก่อนลองเดิน');return}
  if(!start||!room.walkable(start.x,start.y,start.level)){say('เลือกจุดเริ่มทดสอบบนพื้นที่เดินได้ก่อน');return}
  Object.assign(hero,{x:start.x,y:start.y,atlasLevel:start.level,under:false});
  resetInput();active=false;root.hidden=true;reopen.hidden=false;
 }
 reopen.onclick=()=>{resetInput();active=true;root.hidden=false;reopen.hidden=true};
 function exportFile(){
  const url=URL.createObjectURL(new Blob([JSON.stringify(draft,null,2)],{type:'application/json'})),link=document.createElement('a');
  link.href=url;link.download=`soulbeast-floor-${floor}-terrain${draft.base==='blank'?'-redrawn':''}.json`;link.click();
  setTimeout(()=>URL.revokeObjectURL(url),30000);say('ดาวน์โหลดร่างแผนที่แล้ว');
 }
 field('file').onchange=async()=>{
  const file=field('file').files[0];if(!file)return;
  try{
   if(file.size>8*1024*1024)throw Error('ไฟล์ใหญ่เกินขนาดร่างแผนที่');
   const next=read(JSON.parse(await file.text()));
   const blankFile=next.base==='blank';
   const targetDraft=blankFile&&(!authored||newDraft);
   if(targetDraft!==newDraft)switchDraft(targetDraft);
   remember();draft=next;selected=null;drawing=[];mode='select';sync();controls();say('เปิดร่างแผนที่แล้ว');
  }catch(error){say(error.message)}
  finally{field('file').value=''}
 };
 field('level').onchange=()=>{
  selected=null;insert=false;
  if(mode==='link'&&field('to').value===whichLevel())field('to').value=Object.keys(levels).find(k=>k!==whichLevel());
  controls();
 };
 field('to').onchange=updateConnectionGuide;
 if(room.propLayout){
  field('prop-kind').onchange=()=>{propId=null;placingProp=false;controls();say()};
  field('prop-scale').onchange=()=>{
   const item=selectedProp(),value=field('prop-scale').valueAsNumber;
   if(item&&Number.isFinite(value)&&moveOrScaleProp(item,item.p.x,item.p.y,clamp(value,25,300)/100))
    say('ปรับขนาดพร็อพแล้ว');
   controls();
  };
  if(room.propLayout.rotates)field('prop-angle').onchange=()=>{
   const item=selectedProp(),value=field('prop-angle').valueAsNumber;
   if(item&&Number.isFinite(value)){
    const {x,y,scale}=item.p;
    if(commitProp(item.id,{...draft.props?.[item.id],x,y,scale,angle:clamp(value,-180,180)}))say('หมุนพร็อพแล้ว');
   }
   controls();
  };
 }
 for(const name of ['mask','rocks'])field(name).onchange=()=>{selected=null;insert=false;controls()};
 root.addEventListener('click',e=>{
  const button=e.target.closest('button');if(!button)return;
  if(button.dataset.mode){changeMode(button.dataset.mode);return}
  const command=button.dataset.do;
  if(command==='prop-add'){
   placingProp=!placingProp;controls();
   say(placingProp?'แตะบนแผนที่เพื่อวางพร็อพตกแต่งในระดับพื้นที่เลือก':null);
  }
  if(command==='prop-remove'){
   const item=selectedProp();
   if(item&&!item.required&&commitProp(item.id,draft.props?.[item.id]?.kind?null:{hidden:true})){
    propId=null;controls();say('ลบพร็อพแล้ว · กดย้อนการแก้เพื่อคืนได้');
   }
  }
  if(command==='prop-reset'){
   const item=selectedProp();
   if(item&&commitProp(item.id,null))say(room.propLayout.rotates?'คืนตำแหน่ง ขนาด และมุมเดิมแล้ว':'คืนตำแหน่งและขนาดเดิมแล้ว');
  }
  if(command==='switch-draft'){
   if(drawing.length){say('ปิดรูปหรือยกเลิกรูปที่วาดอยู่ก่อน');return}
   const isBlank=!newDraft;
   switchDraft(isBlank);
   say(isBlank?(room.waterExits?'ร่างใหม่คงบ่อและบันไดไว้ · วาดทางให้ถึงชานบันได แล้วเลือกจุดเริ่มทดสอบ':
    'ร่างทางเดินใหม่ · ใช้เพิ่มพื้นที่เดินเพื่อวาด แล้วเลือกจุดเริ่มทดสอบ'):'กลับมาที่ร่างทางเดินเดิมแล้ว');
  }
  if(command==='test')switchToTest();
  if(command==='finish')finish();
  if(command==='cancel'){drawing=[];controls();say()}
  if(command==='remove')remove();
  if(command==='vertex'){insert=!insert;controls();say('แตะบนขอบของรูปที่เลือกเพื่อแทรกจุด')}
  if(command==='undo'&&history.length){
   draft=JSON.parse(history.pop());selected=null;drawing=[];sync();controls();say('ย้อนการแก้แล้ว');
  }
  if(command==='in'||command==='out')zoomAt(command==='in'?1.4:1/1.4,canvas.clientWidth/2,canvas.clientHeight/2);
  if(command==='fit'){zoom=1;centerX=room.width/2;centerY=room.height/2}
  if(command==='export')exportFile();
  if(command==='import')field('file').click();
 });
 function paint(t){
  if(t-lastPaint<30)return;lastPaint=t;
  const {w,h,scale,x,y}=metrics();if(!w||!h)return;
  const dpr=Math.min(devicePixelRatio||1,2);
  if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
   canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
  }
  g.setTransform(dpr,0,0,dpr,0,0);g.fillStyle='#122026';g.fillRect(0,0,w,h);
  g.translate(x,y);g.scale(scale,scale);
  if(scale>=1.25)room.drawGround(g,{x:-x/scale,y:-y/scale,w:w/scale,h:h/scale});
  else if(room.preview.naturalWidth)g.drawImage(room.preview,0,0,room.width,room.height);
  if(mode!=='props'&&room.bridge?.image.naturalWidth){const b=room.bridge;g.drawImage(b.image,b.x,b.y,b.w,b.h)}
  if(field('mask').checked){
   const link=shownConnection(),from=link?.level||whichLevel(),to=link?.to;
   if(!masks.has(from))masks.set(from,room.navigationMask(from));
   g.drawImage(masks.get(from),0,0);
   if(to&&to!==from){
    const key='to:'+to;
    if(!masks.has(key))masks.set(key,room.navigationMask(to,[58,149,255]));
    g.drawImage(masks.get(key),0,0);
   }
  }
  if(mode==='props'){
   const kind=field('prop-kind').value,item=selectedProp();
   for(const placed of [...room.propLayout.items].sort((a,b)=>a.p.y-b.p.y)){
    const p=placed.p,point=grab?.prop===placed?grab.point:p;
    const drop=p.anchorDrop||0;
    const radius=p.tilt?Math.hypot(p.w/2,Math.max(p.h-drop,drop)):p.w/2;
    const upper=p.tilt?radius:p.h-drop;
    const lower=p.tilt?radius:drop;
    if(point.x+radius<-x/scale||point.x-radius>(w-x)/scale||point.y+lower<-y/scale||point.y-upper>(h-y)/scale)continue;
    g.globalAlpha=!kind||kind===p.key?1:.31;
    room.propLayout.paint(g,placed,point);
   }
   g.globalAlpha=1;
   if(item){
    const point=grab?.prop===item?grab.point:item.p;
    g.strokeStyle='#fff0a2';g.lineWidth=2/scale;
    g.beginPath();g.arc(point.x,point.y,6/scale,0,Math.PI*2);g.stroke();
    g.save();g.translate(point.x,point.y);
    if(item.p.tilt)g.rotate(item.p.tilt);
    g.strokeRect(-item.p.w/2,(item.p.anchorDrop||0)-item.p.h,item.p.w,item.p.h);g.restore();
   }
   return;
  }
  g.lineWidth=1.6/scale;
  for(const shape of polygons()){
   const on=selected&&shape.target===selected.target&&shape.index===selected.index;
   const p=desertTerrainPath(shape.points);
   g.strokeStyle=colors[shape.kind];g.globalAlpha=on?1:.65;g.stroke(p);
   if(shape.kind==='foot'||shape.kind==='block'||shape.kind==='link'){
    g.globalAlpha=shape.kind==='foot'?.24:.18;g.fillStyle=colors[shape.kind];g.fill(p);
   }
   if(on){
    g.globalAlpha=1;g.fillStyle=colors[shape.kind];
    for(const [i,[px,py]] of shape.points.entries()){
     g.beginPath();g.arc(px,py,(i===selected.vertex?6:3.5)/scale,0,Math.PI*2);g.fill();
    }
   }
  }
  g.globalAlpha=1;g.strokeStyle=colors[mode]||'#fff';
  if(drawing.length){
   g.beginPath();drawing.forEach((p,i)=>g[i?'lineTo':'moveTo'](...p));g.stroke();
   g.fillStyle=g.strokeStyle;
   for(const p of drawing){g.beginPath();g.arc(...p,3.3/scale,0,Math.PI*2);g.fill()}
  }
  if(savedConnection()&&linkResult){
   g.fillStyle='#fff7ca';g.strokeStyle='#172c36';g.lineWidth=2/scale;
   for(const marker of [linkResult.forward,linkResult.reverse]){
    if(!marker)continue;
    g.beginPath();g.arc(...marker,4/scale,0,Math.PI*2);g.fill();g.stroke();
   }
  }
  if(start){g.strokeStyle='#fff';g.lineWidth=2/scale;g.beginPath();g.arc(start.x,start.y,5/scale,0,Math.PI*2);g.stroke()}
 }
 sync();controls();say(notice);
 return {get active(){return active},get levelName(){return levels[hero.atlasLevel||'road']},paint};
}
