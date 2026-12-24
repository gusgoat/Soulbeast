/* The controls stay in the original document and form. Only the active sheet is visible. */
(() => {
'use strict';
const $=(node,q)=>node?.querySelector(q), children=node=>Array.from(node?.children||[]),
 all=(node,q)=>Array.from(node.querySelectorAll(q)), action=(node,id)=>$(node,'[data-a="'+id+'"]');
const text=node=>node?.textContent?.trim().replace(/\s+/g,' ')||'';
const t=(th,en,zh)=>({en,zh,cn:zh}[window.SoulbeastLocale?.get?.()||document.documentElement.lang]||th);
function el(className,tag='div',caption=''){
 const n=document.createElement(tag);n.className=className;
 if(caption)n.textContent=caption;
 return n;
}
function wrap(cls,...nodes){
 const n=el(cls);n.append(...nodes.flat().filter(Boolean));return n;
}
function button(caption,run,aria=caption){
 const n=el('mp-button','button',caption);n.type='button';n.setAttribute('aria-label',aria);n.onclick=run;
 return n;
}
const card=(...nodes)=>wrap('mp-panel',...nodes);
const group=(...nodes)=>wrap('mp-group',...nodes);
const title=s=>el('mp-title','b',s);
const pages=new Map(),books=new WeakMap();
const back=()=>t('ย้อนกลับ','Back','返回');
const labels={
 hero:['ตัวละคร','Character','角色'],team:['จัดทีม','Team','队伍'],pet:['ข้อมูลอสูร','Beast','灵兽'],
 bag:['กระเป๋า','Bag','背包'],settings:['ตั้งค่า','Settings','设置'],world:['บอสโลก','World boss','世界首领'],
 pvp:['ประลอง PvP','PvP','对战'],camp:['ค่ายจู่โจม','Raids','营地'],
 guildwar:['ชิงปราสาท','Guild siege','公会战'],countrywar:['สงครามอาณาจักร','Kingdom war','王国战'],
 colo:['โคลอสเซียม','Colosseum','竞技场'],quests:['ป้ายงาน','Quests','任务'],entry:['ภารกิจ','Quest','任务']
};
const displayName=k=>t(...labels[k]);
function createBook(host,kind,key=kind) {
 const dock=el('mp-dock'),stage=el('mp-stage'),nav=el('mp-nav','nav'),book=wrap('mp-book',dock,stage,nav);
 book.dataset.kind=kind;
 const items=[],sheets=[],panes=[];
 let subject=null;
 let index=0,raf=0,observer,active=false,measuring=false;
 const repeats=new Set();
 function repeat(...cells){cells.filter(Boolean).forEach(n=>repeats.add(n))}
 const current=el('mp-current'),counter=el('mp-counter','span'),caption=el('mp-caption','span'),picker=el('mp-picker','select');
 const pageLabel=t('หน้า','Page','第');
 picker.setAttribute('aria-label',t('เลือกหน้า','Choose page','选择页面'));
 counter.setAttribute('aria-live','polite');
 current.append(counter,caption,picker);
 const first=button('«',()=>show(0),t('หน้าแรก','First page','首页'));
 const prev=button('‹',()=>show(index-1),t('หน้าก่อน','Previous page','上一页'));
 const next=button('›',()=>show(index+1),t('หน้าถัดไป','Next page','下一页'));
 const last=button('»',()=>show(sheets.length-1),t('หน้าสุดท้าย','Last page','末页'));
 picker.onchange=()=>show(Number(picker.value));
 nav.setAttribute('aria-label',t('เปลี่ยนหน้า','Navigation','翻页'));
 nav.append(first,prev,current,next,last);
 function add(label,nodes,opts={}){
  const nodesList=[nodes].flat().filter(n=>n&&n.nodeType===1);
  if(!nodesList.length)return;
  const cell=wrap('mp-cell '+(opts.style||''),nodesList);
  cell.dataset.section=label;
  stage.append(cell);
  // A bare title never stays behind at the foot of a page or column.
  const only=nodesList.length===1?nodesList[0]:null;
  const lead=!!only&&(only.matches('h2,h3,.mp-title')||only.childElementCount===1&&!!only.firstElementChild.matches('h2,h3,.mp-title'));
  items.push({label,cell,topic:subject||{name:label},lead,...opts});return cell;
 }
 // Everything added after this call is one subject. A subject is never cut in two
 // when it fits on a single page. count: caption the pages of a list as "1–8 / 26".
 function topic(name,opts={}){subject=name?{name,subject:true,...opts}:null}
 function top(...nodes){dock.append(...nodes.flat().filter(Boolean))}
 function split(...parts){
  panes.push(...parts);
  nav.remove();
  stage.append(...parts.map(p=>p.host));
 }
 function show(i,keep=false){
  if(!sheets.length)return;
  index=Math.min(sheets.length-1,Math.max(0,i));
  const page=sheets[index];
  for(const it of items){
   const copy=it.repeat&&index===sheets.length-1;
   it.cell.hidden=it.page!==index&&!copy;
   if(it.repeat){
    const pos=copy?it.repeat:it.pos;
    it.cell.style.left=pos.x+'px';it.cell.style.top=pos.y+'px';
   }
  }
  // The bag shortcuts mark the start of each section, including its following pages.
  const shortcuts=all(dock,'.mp-button').filter(btn=>btn.targetCell);
  const section=shortcuts.filter(btn=>{
   const start=items.find(it=>it.cell===btn.targetCell)?.page;
   return start>=0&&start<=index;
  }).pop();
  for(const btn of shortcuts)btn.setAttribute('aria-current',String(btn===section));
  first.disabled=prev.disabled=!index;
  last.disabled=next.disabled=index===sheets.length-1;
  counter.textContent=pageLabel+' '+(index+1)+' / '+sheets.length;
  caption.textContent=page.label;
  picker.value=String(index);
  book.dataset.page=String(index+1);
  book.dataset.pages=String(sheets.length);
  host.scrollTop=stage.scrollTop=0;
  const saved=pages.get(key)?.anchor;
  const anchor=keep&&items[saved]?.page===index?saved:page.start;
  if(pages.size>120)pages.delete(pages.keys().next().value);
  pages.set(key,{anchor,index,end:index>0&&index===sheets.length-1,supplies:items[anchor]?.supplies});
 }
 function refreshPicker(page){
  picker.replaceChildren(...sheets.map((s,i)=>new Option((i+1)+' · '+s.label,String(i))));
  show(page>=0?page:pages.get(key)?.index||0,true);
  measuring=false;
 }
 // Set a card at a given zoom and return its height at the localized text size.
 function measure(it,zoom,{w,h,col,wide}){
  const node=it.cell;
  if(it.art){
   // A scene takes the room that its text and buttons leave. See roomForArt.
   it.row=false;it.scale=it.zoom=1;
   node.style.width=col+'px';
   it.natural=Math.min(col/it.art,h*(wide?.86:.52));
   it.height=Math.round(it.fitted||it.natural);
   node.style.height=it.height+'px';
   return;
  }
  const size=(z,row)=>{
   node.classList.toggle('mp-row',row);
   node.style.zoom=z===1?'':String(z);
   node.style.width=Math.floor((row?w:col)/z)+'px';
   return Math.ceil(node.getBoundingClientRect().height);
  };
  it.row=!!(it.full||it.wide);
  it.scale=zoom;
  let height=size(zoom,it.row);
  // Prefer a whole row to shrinking long instructions into half a phone screen.
  if(wide&&!it.row&&height>h*1.16){it.row=true;height=size(zoom,true)}
  if(height>h){
   // Leave each indivisible card intact (e.g. castle map or a single large portrait).
   zoom*=Math.min(1,(h-3)/height);
   height=size(zoom,it.row);
   if(height>h){zoom*=(h-3)/height;height=size(zoom,it.row)}
  }
  it.zoom=zoom;it.height=height;
 }
 // Place a list of cards on one sheet, in reading order. Wide screens balance both columns.
 function arrange(list,{col,gap,wide}){
  const spots=[];
  let top=0;
  const stack=(cells,x,y)=>{
   for(const it of cells){spots.push([it,x,y]);y+=it.height+gap}
   return y;
  };
  const tall=cells=>cells.reduce((sum,it)=>sum+it.height+gap,0);
  for(let i=0;i<list.length;){
   if(!wide||list[i].row){top=stack([list[i++]],0,top);continue}
   const band=[];
   while(i<list.length&&!list[i].row)band.push(list[i++]);
   let best=band.length,low=Infinity;
   for(let k=1;k<=band.length;k++){
    if(band[k-1].lead&&k<band.length)continue;
    const need=Math.max(tall(band.slice(0,k)),tall(band.slice(k)));
    if(need<=low){low=need;best=k}
   }
   top=Math.max(stack(band.slice(0,best),0,top),stack(band.slice(best),col+gap,top));
  }
  return {height:top-gap,spots};
 }
 function roomForArt(cells,{h,gap,wide}){
  const pic=cells.find(it=>it.art);
  if(!pic)return;
  const rest=wide?0:cells.reduce((sum,it)=>it===pic?sum:sum+it.height+gap,0);
  const least=book.classList.contains('mp-tight')?74:104;
  pic.height=pic.fitted=Math.round(Math.max(Math.min(pic.natural,least),Math.min(pic.natural,h-rest)));
  pic.cell.style.height=pic.height+'px';
 }
 // Page by subject: a subject that fits on one page always stays on one page, several
 // short ones share a page, and only a longer one continues on pages of its own.
 function pack(list,box){
  const {h}=box,shrink=[1,.95,.9,.86],topics=[];
  const last=list=>list[list.length-1];
  book.classList.remove('mp-tight');
  const fits=cells=>arrange(cells,box).height<=h;
  for(const it of list){
   it.repeat=null;it.page=-1;it.cell.style.zoom='';
   it.height=it.fitted=0;
   measure(it,1,box);
   if(!it.height)continue;
   if(it.filler)continue;
   if(last(topics)?.topic===it.topic)last(topics).cells.push(it);
   else topics.push({topic:it.topic,cells:[it]});
  }
  for(const {cells} of topics)roomForArt(cells,box);
  // Fill page after page. A heading moves along with the card that it introduces.
  const divide=cells=>{
   const parts=[[]];
   for(const it of cells){
    const now=last(parts);
    if(now.length&&!fits([...now,it])){
     const next=[];
     while(now.length>1&&last(now).lead)next.unshift(now.pop());
     parts.push(next);
    }
    last(parts).push(it);
   }
   return parts;
  };
  const added=[];
  const open=(cells,topic,full)=>{const page={list:cells,topics:[topic],full};added.push(page);return page};
  let sheet;
  for(const {topic,cells:all} of topics){
   // The page caption already names a subject that starts its own page.
   let cells=all;
   if(cells.some(it=>it.full)){
    for(const it of cells)sheet=open([it],topic,true);
    continue;
   }
   if(sheet&&!sheet.full&&!cells[0].start&&fits([...sheet.list,...cells])){
    // Side by side on a wide screen, columns speak for themselves.
    if(box.wide)cells=all.filter(it=>!it.heading);
    sheet.list.push(...cells);sheet.topics.push(topic);
    continue;
   }
   if(topic.join&&sheet&&!sheet.full){
    // A close companion of the previous subject: share its page, slightly smaller if needed.
    const both=[...sheet.list,...all.filter(it=>!box.wide||!it.heading)];
    const before=both.map(it=>it.scale);
    const small=shrink.slice(1,3).some(z=>{for(const it of both)measure(it,z,box);return fits(both)});
    if(small){sheet.list=both;sheet.topics.push(topic);continue}
    both.forEach((it,i)=>measure(it,before[i],box));
   }
   cells=all.filter(it=>!it.heading);
   if(!cells.length)continue;
   let zoom=1,parts=divide(cells);
   if(parts.length>1&&cells.some(it=>it.art)){
    // A question and its answers belong together: use the compact form before a second page.
    book.classList.add('mp-tight');
    for(const it of cells)measure(it,1,box);
    roomForArt(cells,box);
    parts=divide(cells);
   }
   if(parts.length>1){
    // Slightly smaller cards are better than a leftover page with one line on it.
    for(const z of shrink.slice(1)){
     for(const it of cells)measure(it,z,box);
     roomForArt(cells,box);
     const tighter=divide(cells);
     if(tighter.length<parts.length&&(z>=.9||tighter.length===1)){parts=tighter;zoom=z}
    }
    for(const it of cells)measure(it,zoom,box);
    roomForArt(cells,box);
    // When a subject needs more pages, the choices needed to begin come on the first one.
    if(parts.length>1&&cells.some(it=>it.urgent))parts=divide([...cells].sort((x,y)=>!!y.urgent-!!x.urgent));
   }
   for(const part of parts)sheet=open(part,topic);
  }
  const base=sheets.length;
  // Main controls return on the last page, and artwork fills empty space. Neither adds a page.
  const end=last(added);
  const mirror=end&&added.length>1&&!end.full?list.filter(it=>it.height&&repeats.has(it.cell)):[];
  if(mirror.length&&!mirror.some(it=>end.list.includes(it))&&fits([...end.list,...mirror]))end.mirror=mirror;
  for(const it of list)if(it.filler&&it.height){
   const page=[...added].reverse().find(p=>!p.full&&!p.mirror&&fits([...p.list,it]));
   if(page)page.list.push(it);
  }
  added.forEach((page,n)=>{
   const all=[...page.list,...page.mirror||[]];
   for(const [it,x,y] of arrange(all,box).spots){
    const pos={x:x/it.zoom,y:y/it.zoom};
    if(page.mirror?.includes(it)){it.repeat=pos;continue}
    it.page=base+n;it.pos=pos;
    it.cell.style.left=pos.x+'px';it.cell.style.top=pos.y+'px';
   }
   sheets.push({start:items.indexOf(page.list[0]),label:heading(page,added,list),full:page.full});
  });
 }
 function heading(page,added,list){
  if(!page.topics.some(topic=>topic.subject))return page.topics[0].name;
  const names=page.topics.map(topic=>{
   const whole=list.filter(it=>it.topic===topic&&it.page!==undefined&&it.height&&!it.heading&&!it.filler);
   const pages=added.filter(p=>p.topics.includes(topic));
   if(topic.count&&whole.length>1){
    const shown=page.list.filter(it=>whole.includes(it)).map(it=>whole.indexOf(it)+1);
    const from=shown[0],to=shown[shown.length-1];
    return topic.name+' '+(from===to?from:from+'–'+to)+' / '+whole.length;
   }
   return topic.name+(pages.length>1&&!page.full?' '+(pages.indexOf(page)+1)+'/'+pages.length:'');
  });
  return [...new Set(names)].slice(0,3).join(' · ');
 }
 function layout(anchor){
  if(!active||!book.isConnected||!book.offsetWidth||!book.offsetHeight)return;
  if(panes.length)return;
  measuring=true;
  const memory=pages.get(key);
  const gap=6;
  const wide=book.clientWidth>=550&&book.clientWidth>book.clientHeight*1.08;
  book.classList.toggle('mp-wide',wide);
  const w=stage.clientWidth,h=stage.clientHeight-2;
  if(h<45||w<100){measuring=false;return}
  if(stage.classList.contains('mp-gear-grid')){
   // Keep the same item buttons when rotating, even while a detail dialog is open.
   const portrait=matchMedia('(orientation: portrait)').matches;
   // All nine worn pieces share one page wherever each still has room for its name.
   let columns=portrait?1:2,rows=portrait?6:2;
   if(kind==='worn'){
    if(portrait&&(h+5)/9>=48)rows=9;
    if(!portrait&&w>=390){columns=3;rows=3}
    else if(!portrait&&(h+5)/5>=52)rows=5;
   }
   const capacity=columns*rows;
   stage.style.setProperty('--gear-columns',columns);
   stage.style.setProperty('--gear-rows',rows);
   sheets.length=0;
   items.forEach((it,i)=>{
    if(i%capacity===0){
     const end=Math.min(i+capacity,items.length);
     sheets.push({start:i,label:(i+1)+'–'+end+' / '+items.length});
    }
    it.page=sheets.length-1;
   });
   return refreshPicker(items[anchor??memory?.anchor]?.page);
  }
  const skillGrid=book.classList.contains('mp-skill-list')&&innerWidth>innerHeight;
  book.classList.toggle('mp-skill-grid',skillGrid);
  const petCount=kind==='team'&&matchMedia('(orientation:landscape) and (max-height:600px)').matches
   ?items.filter(it=>it.pet).length:0;
  let roster;
  if(petCount){
   // One row of square cards on phones. A taller viewport can fit a second row.
   const columns=Math.max(1,Math.floor((w+gap)/(157+gap)));
   const width=(w+gap)/columns-gap;
   const rows=Math.max(1,Math.floor((h+gap)/(Math.max(160,width*.91)+gap)));
   const height=Math.min((h+gap)/rows-gap,Math.round(width*1.04));
   roster={columns,width,height,capacity:columns*rows};
   book.style.setProperty('--pet-height',height+'px');
  }
  const col=skillGrid?(w-2*gap)/3:wide?Math.floor((w-gap)/2):w;
  book.dataset.layout=w+'x'+stage.clientHeight;
  book.style.setProperty('--mp-height',h+'px');
  for(const it of items){
   it.cell.hidden=false;it.cell.style.width=(roster&&it.pet?roster.width:it.full?w:col)+'px';
   it.cell.style.zoom='';it.cell.style.inset='0 auto auto 0';
  }
  sheets.length=0;
  if(skillGrid||petCount)for(let i=0;i<items.length;i++){
   const it=items[i],node=it.cell;
   it.repeat=null;
   if(roster&&it.pet){
    const {columns,width,height,capacity}=roster,slot=i%capacity;
    if(!slot){
     const last=Math.min(i+capacity,petCount);
     const range=last===i+1?String(last):(i+1)+'–'+last;
     sheets.push({start:i,list:[],label:t('ตัวที่ '+range+' จาก '+petCount,range+' of '+petCount,range+' / '+petCount),full:true});
    }
    it.page=sheets.length-1;
    node.style.left=slot%columns*(width+gap)+'px';
    node.style.top=Math.floor(slot/columns)*(height+gap)+'px';
   }else if(skillGrid){
    // Give each skill a stable slot. Rotation keeps the first visible skill in view.
    const slot=i%6;
    if(!slot){
     const end=Math.min(i+6,items.length);
     const range=end===i+1?String(end):`${i+1}–${end}`;
     sheets.push({start:i,list:[],label:t('สกิล '+range+' จาก '+items.length,'Skills '+range+' of '+items.length,'技能 '+range+' / '+items.length)});
    }
    it.page=sheets.length-1;
    node.style.left=(slot%3)*(col+gap)+'px';
    node.style.top=Math.floor(slot/3)*(h+gap)/2+'px';
   }
  }
  if(!skillGrid)pack(items.filter(it=>!(roster&&it.pet)),{w,h,col,gap,wide});
  // Consuming the last stack on a sheet should leave us in the items section.
  let selected=items[anchor??memory?.anchor];
  if(anchor==null&&memory?.supplies&&!selected?.supplies)selected=items.filter(it=>it.supplies).pop();
  const page=memory?.end?sheets.length-1:selected?.page;
  refreshPicker(page);
 }
 function request(){
  if(!active||measuring||raf)return;
  raf=requestAnimationFrame(()=>{raf=0;layout()});
 }
 function mount(){
  if(!items.length&&!panes.length)return;
  const prior=books.get(host);
  if(prior)prior.destroy();
  host.replaceChildren(book);host.classList.add('mp-host');
  active=true;
  books.set(host,api);
  if(panes.length){
   for(const pane of panes)pane.mount();
   return;
  }
  layout();
  observer=new ResizeObserver(request);
  observer.observe(book);
  observer.observe(stage);
  observer.observe(dock);
  document.fonts.ready.then(request);
 }
 function destroy(){
  active=false;cancelAnimationFrame(raf);raf=0;observer?.disconnect();
  for(const pane of panes)pane.destroy();
  host.classList.remove('mp-host');books.delete(host);
 }
 book.addEventListener('load',request,true);
 book.addEventListener('toggle',request,true);
 book.addEventListener('input',e=>{if(e.target!==picker)request()});
 const api={add,topic,top,split,repeat,mount,show,layout,request,destroy,host,book,dock,stage,items,kind};
 return api;
}
// Retain the source actions, IDs, form values, and all delegated event handlers.
function addRows(b,label,rows,style=''){
 for(const item of rows){
  const title=style==='mp-skill'?text($(item,'.grow b')):'';
  const panel=style==='mp-skill'&&b.kind==='pet'?autoSkillPanel(b,item,petBy(S.ui.petView)):card(item);
  b.add(title||label,panel,{style});
 }
}
// All values and their buttons share one card, next to the points left and the auto button.
function addStats(b,section){
 const grid=$(section,'.statgrid');
 const label=text($(section,'h3'))||t('ค่าสถานะ','Stats','属性');
 const auto=$(section,'.auto-stat-panel');
 const notes=children(section).filter(x=>x.tagName==='P');
 const intro=children(section).filter(x=>x!==grid&&x!==auto&&x.tagName!=='P');
 const fields=children(grid),values=[];
 const stride=3;
 for(let i=0;i<fields.length;i+=stride)values.push(wrap('mp-stat',fields.slice(i,i+stride)));
 b.topic(label);
 b.add(label,wrap('mp-board',wrap('mp-stat-head',card(...intro,auto)),wrap('mp-stats',values),wrap('mp-stat-note',notes)),{wide:true});
 b.topic();
 section.remove();
}
function addList(b,section,label){
 const list=$(section,':scope > .lst');
 const rows=children(list||section);
 if(list)b.add(label,card(...children(section).filter(x=>x!==list)));
 addRows(b,label,rows,'mp-list-item');
 section.remove();
}
function foldButton(b,details){
 const summary=$(details,':scope > summary');
 const name=text(summary);
 if(!children(details).some(n=>n!==summary&&(text(n)||$(n,'button,input,img,svg'))))return;
 if(!summary)return details;
 const head=button(name+'  ›',()=>openInfo(b,details,name));
 head.classList.add('mp-info');
 return head;
}
function addDetails(b,details){
 const name=text($(details,':scope > summary'))||displayName(b.kind);
 b.add(name,foldButton(b,details));
}
function openInfo(b,source,name){
 const host=b.book.parentNode;
 const view=createBook(host,b.kind,'info:'+name);
 const restore=[];
 function unfold(node){
  const c=children(node);
  if(node.tagName==='SUMMARY')return;
  if(node.tagName==='DETAILS'||(c.length&&node.matches('.stack,.lst,.career-guide,.legend-grid,.row.wrap')&&!node.querySelector(':scope > input'))){
   if(node.tagName==='DETAILS')view.add(name,title(text($(node,'summary'))));
   for(const child of c)unfold(child);return;
  }
  const fields=$(node,':scope > div.sub');
  if(b.kind==='hero'&&fields&&children(fields).filter(x=>x.tagName==='BR').length>=4){
   fields.classList.add('mp-equipment-parts');
  }
  const mark=document.createComment('info');
  node.before(mark);restore.push([node,mark]);view.add(name,card(node));
 }
 for(const node of children(source))unfold(node);
 view.top(group(button('‹ '+back(),()=>{
  for(const [n,m] of restore)m.replaceWith(n);
  b.mount();
 }),title(name)));
 view.mount();
}


function jump(b,label,cell){
 const btn=button(label,()=>{
  const dest=b.items.find(it=>it.cell===cell);
  if(dest?.page>=0)b.show(dest.page);
 });
 btn.disabled=!cell;btn.targetCell=cell;return btn;
}
function moreMenu(b,tab,key,returnLabel){
 const more=createBook(b.host,'hero','hero:'+key+'-more');
 const moreLabel=t('เพิ่มเติม','More','更多');
 more.top(group(button('‹ '+returnLabel,()=>b.mount()),title(moreLabel)));
 tab.append(button(moreLabel+' ›',()=>more.mount()));
 b.extras=more;
 return more;
}
// The same skill can appear twice (class and equipment). Refresh both in place,
// keeping the current page, detail dialog and focus intact.
function autoSkillPanel(b,row,pet){
 const panel=card(row),id=row.dataset.autoSkill;
 if(!id||pet===undefined||typeof autoSkillMode!=='function'||typeof toggleAutoSkill!=='function')return panel;
 const name=text($(row,'.grow b'));
 const controls=el('mp-auto-skills');
 controls.setAttribute('role','group');
 controls.setAttribute('aria-label',t('ออโต้ · ','Auto · ','自动 · ')+name);
 controls.dataset.skill=id;
 function refresh(){
  const current=autoSkillMode(pet,id);
  for(const btn of children(controls))btn.setAttribute('aria-pressed',String(current===btn.dataset.mode));
 }
 function add(mode,caption,hint){
  const full=t('ออโต้ · ','Auto · ','自动 · ')+name+' · '+hint;
  const btn=button(caption,e=>{
   e.stopPropagation();
   toggleAutoSkill(pet,id,mode);
   for(const bar of all(b.book,'.mp-auto-skills')){
    if(bar.dataset.skill===id)bar.refreshMode();
   }
  },full);
  btn.className='mp-skill-choice';
  btn.title=full;
  btn.dataset.mode=mode;
  btn.translate=false;
  controls.append(btn);
 }
 add('off',t('ปิดสกิล','Disable','禁用'),t('ปิดสกิลเฉพาะตอนออโต้','Disable for auto play','自动时禁用'));
 add('prefer',t('ส่งเสริม','Prefer','优先'),t('ส่งเสริมสกิลเมื่อใช้ได้','Prioritize when available','可用时优先施放'));
 controls.refreshMode=refresh;
 refresh();
 panel.classList.add('mp-with-auto');
 panel.append(controls);
 return panel;
}
function skillList(b,tab,sections){
 b.book.classList.add('mp-skill-list');
 const returnLabel=t('กลับไปหน้าสกิล','Back to skills','返回技能');
 const more=moreMenu(b,tab,'skill',returnLabel);
 const detail=el('mp-skill-detail','dialog');
 const heading=el('mp-title','b'),content=el('mp-skill-content');
 const close=button('‹ '+returnLabel,()=>detail.close());
 detail.append(heading,content,close);
 detail.addEventListener('click',e=>{if(e.target===detail)detail.close()});
 detail.addEventListener('close',()=>{if(!detail.open)content.replaceChildren()});
 b.book.append(detail);
 for(const section of sections){
  const category=text($(section,'h3'));
  b.topic(category.replace(/\s*[（(].*$/,''),{count:true});
  for(const row of all(section,':scope > .row')){
   const name=text($(row,'.grow b'));
   const tap=button('',()=>{
    // Only static text and artwork are copied. The original list stays on its page.
    const copy=row.cloneNode(true);
    copy.style.opacity='';
    const tags=all(copy,'.grow > .chip');
    if(tags.length)copy.append(wrap('mp-skill-tags',tags));
    heading.textContent=category;
    detail.setAttribute('aria-label',name);
    content.replaceChildren(copy);
    detail.showModal();
   },t('ดูรายละเอียด ','View details for ','查看详情 ')+name);
   tap.className='mp-skill-tap';
   tap.setAttribute('aria-haspopup','dialog');
   b.add(name,[autoSkillPanel(b,row,null),tap],{style:'mp-skill mp-skill-entry'});
  }
  if(section.childElementCount===1)section.remove();
 }
 b.topic();
 // Keep equipment guidance, class notes and promotion controls reachable without
 // spending a page of the skill grid on them.
 return more;
}
// Display only the signs of the existing, class-adjusted equipment comparison.
function gearTrend(row){
 const better=all(row,'[data-gear-delta="1"]').length;
 const worse=all(row,'[data-gear-delta="-1"]').length;
 if(!better&&!worse)return null;
 const icons=el('mp-gear-trend','span');
 icons.setAttribute('aria-hidden','true');
 const signs=better&&worse?['up','down']:Array(Math.min(2,better+worse)).fill(better?'up':'down');
 for(const sign of signs)icons.append(el('mp-arrow-'+sign,'i'));
 const label=better&&worse?t('มีทั้งค่าสูงขึ้นและต่ำลง','Some stats increase and some decrease','属性有升有降'):
   better?t('ค่าสูงขึ้น','Stats increase','属性提升'):t('ค่าต่ำลง','Stats decrease','属性降低');
 return {icons,label};
}
function equipmentList(b,tab,worn,stock){
 b.book.classList.add('mp-equipment');
 const returnLabel=t('กลับไปหน้าอุปกรณ์','Back to equipment','返回装备');
 const more=moreMenu(b,tab,'gear',returnLabel);
 const dialog=el('mp-gear-detail','dialog');
 const heading=el('mp-title','b'),info=el('mp-gear-info'),controls=el('mp-group');
 const close=button('‹ '+back(),()=>dialog.close());
 dialog.append(heading,info,controls);
 dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
 b.book.append(dialog);
 function pane(source,equipped){
  const key=equipped?'worn':'stock';
  const label=equipped?t('อุปกรณ์ที่สวมใส่','Equipped','已装备'):t('อุปกรณ์ในคลัง','Inventory','装备仓库');
  const host=el('mp-gear-pane mp-'+key,'section');
  host.setAttribute('aria-label',label);
  const pageKey='gear:'+key,view=createBook(host,key,pageKey);
  $(view.book,'.mp-nav').setAttribute('aria-label',label);
  $(view.book,'.mp-picker').setAttribute('aria-label',t('เลือกหน้า ','Choose page ','选择页面 ')+label);
  const list=$(source,':scope > .lst'),rows=children(list);
  const count=equipped?rows.filter(r=>$(r,'.grow b')).length+'/'+rows.length:String(rows.length);
  view.top(wrap('mp-gear-heading',title(label),el('','small',count)));
  if(rows.length)view.stage.classList.add('mp-gear-grid');
  if(!equipped&&typeof SLOTS!=='undefined'&&typeof EQ!=='undefined'){
   // Pieces for the same slot stand together, in the order of the worn equipment.
   const order=row=>SLOTS.findIndex(([slot])=>slot===EQ[$(row,'[data-a="equip"]')?.dataset.v]?.slot);
   const slots=new Map(rows.map(row=>[row,order(row)]));
   rows.sort((x,y)=>slots.get(x)-slots.get(y));
  }
  rows.forEach((row,i)=>{
   const command=$(row,'[data-a="equip"],[data-a="unequip"]');
   const name=text($(row,'.grow b'));
   const meta=$(row,'.grow > span.sub');
   const slot=equipped?text($(row,':scope > .sub')):text(meta).split(' · ')[0];
   if(meta&&text(meta)===slot)meta.remove();
   const art=$(row,'.item-art')?.cloneNode(true);
   const tile=el('mp-gear-tile','button');
   tile.type='button';
   const description=el('mp-gear-copy');
   if(!name){
    tile.disabled=true;
    tile.classList.add('mp-vacant');
    description.append(el('','b',slot),el('','small',text($(row,'.grow'))));
    tile.append(el('mp-gear-outline','span','◇'),description);
   }else{
    const status=slot+(command?.disabled?' · '+text(command):'');
    const trend=equipped?null:gearTrend(row);
    const type=el('','small',status);
    description.append(el('','b',name),trend?wrap('mp-gear-meta',type,trend.icons):type);
    if(equipped){
     const stat=text($(row,'.grow > div.sub')).split(' · ')[0];
     if(stat)description.append(el('mp-gear-stat','span',stat));
    }
    tile.append(art||el('mp-gear-outline','span','✦'),description);
    tile.classList.toggle('mp-legend',!!$(row,'.legendary,.lgn'));
    if(!equipped&&command&&!command.disabled)tile.dataset.canEquip='';
    tile.setAttribute('aria-haspopup','dialog');
    tile.setAttribute('aria-label',name+' · '+status+(trend?' · '+trend.label:''));
    tile.onclick=()=>{
     const saved=pages.get(pageKey);
     if(saved)saved.anchor=i;
     heading.textContent=label+' · '+slot;
     dialog.setAttribute('aria-label',name);
     info.replaceChildren(row);
     // Delegate to the original equip/unequip action, preserving restrictions and comparisons.
     controls.replaceChildren(close);
     if(command)controls.append(command);
     dialog.showModal();
    };
   }
   view.add(name||slot,tile);
  });
  list?.remove();
  if(!rows.length){
   const note=$(source,'p');
   view.add(label,wrap('mp-gear-empty',title(t('คลังว่าง','Empty inventory','仓库为空')),note),{full:true});
  }
  for(const note of children(source))if(note.tagName!=='H3')more.add(label,card(title(label),note));
  source.remove();
  return view;
 }
 b.split(pane(worn,true),pane(stock,false));
 return more;
}
function character(b,stack){
 const tab=$(stack,':scope > .tabs'),profile=$(stack,':scope > .unit-frame');
 const label=text($(tab,'.on'))||displayName('hero');
 b.top(tab);
 const skills=all(stack,':scope > [data-panel-art="skills"]');
 const worn=$(stack,':scope > [data-panel-art="equipment"]'),stock=$(stack,':scope > [data-panel-art="inventory"]');
 if($(tab,'[data-a="herotab"][data-v="skill"].on')&&skills.some(n=>$(n,':scope > .row'))){
  profile?.remove();
  b=skillList(b,tab,skills);
 }else if(worn&&stock&&$(tab,'[data-a="herotab"][data-v="gear"].on')){
  profile?.remove();
  b=equipmentList(b,tab,worn,stock);
 }else if(profile){
  // First the character with everything that describes it, then the stat points.
  b.topic(t('ภาพรวม','Overview','总览'));
  b.add(label,profile,{style:'mp-profile'});
  const about=children(stack).filter(node=>!$(node,'.statgrid')&&!node.matches('[data-panel-art=promotion]'));
  for(const node of about)if(node.tagName==='DETAILS'){addDetails(b,node);node.remove()}
  for(const node of about)if(node.tagName!=='DETAILS')b.add(displayName('hero'),node);
  for(const node of children(b.host))if(node!==stack&&node.id!=='serviceSpeaker'&&node.tagName!=='DETAILS')b.add(label,node);
  b.topic();
 }
 const main=children(stack).filter(x=>x.matches('.stack.card:not(.adventure-advice)'))
  .sort((x,y)=>!!$(x,'.statgrid')-!!$(y,'.statgrid'));
 for(const section of main){
  const name=text($(section,'h3'))||label;
  if($(section,'.statgrid'))addStats(b,section);
  else if(section.matches('[data-panel-art=promotion]')){
   b.topic(name);
   for(const item of children(section))
    if(item.tagName==='H3')b.add(name,title(name),{heading:true});
    else b.add(text($(item,'.grow b'))||name,item,{style:'mp-promotion'});
   b.topic();
   section.remove();
  }
  else if($(section,'.lst'))addList(b,section,name);
  else if(children(section).length>2){addRows(b,name,children(section),'mp-skill');section.remove()}
  else b.add(name,section);
 }
 for(const node of children(stack)){
  if(node.tagName==='DETAILS')addDetails(b,node);
  else b.add(displayName('hero'),node);
 }
}
function compactPet(pet){
 const info=$(pet,'.pet-open .grow');
 if(!info)return;
 // Group the original metadata with the portrait, keeping all action targets intact.
 const meta=el('mp-pet-meta','span');
 const tags=$(pet,':scope > .row.wrap');
 meta.append($(info,'small'),...children(tags));
 const chip=$(meta,'.chip');
 if(chip)chip.dataset.points=text(chip).match(/\+\d+/)?.[0]||text(chip);
 tags?.remove();
 info.append(meta);
 const values=$(pet,'small.num');
 if(values){
  const stats=el('mp-pet-vitals','span');
  const meters=text(values).split(/\s*·\s*/);
  if(meters.length===2)values.replaceChildren(...meters.map(m=>el('','span',m)));
  stats.append(values,...all(pet,':scope > .bar'));
  info.append(stats);
 }
 const labels={
  beastStory:t('เรื่องราว','Story','故事'),
  autoStats:t('อัปออโต้','Auto','自动'),
  petStore:t('พักค่าย','Store','驻营'),
  petCarry:t('นำติดตัว','Carry','携带'),
  partytoggle:pet.dataset.location==='active'?t('สำรอง','Bench','替补'):t('ออกสู้','Fight','上阵')
 };
 for(const btn of all(pet,'.pet-actions button')){
  const label=labels[btn.dataset.a];
  if(!label)continue;
  const full=text(btn),points=full.match(/\+\d+/)?.[0];
  btn.title=full;
  btn.setAttribute('aria-label',full);
  btn.textContent=label;
  if(points)btn.append(el('mp-pet-points','span',points));
 }
}
function roster(b,stack){
 const tabs=all(stack,':scope > .tabs'),list=$(stack,'.pet-management');
 const filter=tabs[1];
 if(filter){
  const combo=el('mp-filter','select');
  combo.setAttribute('aria-label',t('กรองอสูร','Filter beasts','筛选灵兽'));
  children(filter).forEach((btn,i)=>combo.add(new Option(text(btn),i,false,btn.classList.contains('on'))));
  combo.onchange=()=>children(filter)[combo.selectedIndex]?.click();
  b.top(wrap('mp-team-tools',tabs[0],combo),filter);
 }else b.top(...tabs);
 const label=text($(tabs[1],'.on'))||displayName('team');
 b.topic(label.replace(/\s*\d+$/,''),{count:true});
 if(list)for(const pet of children(list)){
  compactPet(pet);
  const card=pet.matches('.pet-tile');
  b.add(text($(pet,'.pet-open b'))||label,pet,{style:card?'mp-roster':'',pet:card});
 }
 b.topic(t('ภาพรวมทีม','Team summary','队伍概况'),{join:true});
 const rest=children(stack).filter(node=>node!==list);
 // Beasts carried, their rule and then the advice.
 rest.sort((x,y)=>x.matches('.adventure-advice')-y.matches('.adventure-advice'));
 for(const node of rest){
  if(node.matches('.adventure-advice'))b.topic(t('คำแนะนำ','Advice','建议'),{join:true});
  b.add(displayName('team'),node,{style:node.classList.contains('roster-banner')?'mp-summary':''});
 }
 b.topic();
}
function beast(b,stack){
 const exit=action(stack,'petview'),team=action(stack,'partytoggle'),store=action(stack,'petStore');
 b.top(group(exit,team,store));
 const profile=$(stack,':scope > .unit-frame');
 const label=text($(profile,'h2,b'))||displayName('pet');
 const stats=children(stack).filter(node=>$(node,'.statgrid'));
 const skills=children(stack).filter(node=>!stats.includes(node)&&node.matches('.card.stack')&&$(node,'.skill-picture'));
 // One page about the beast itself, one for its stats and one for its skills.
 b.topic(t('ภาพรวม','Overview','总览'));
 b.add(label,profile,{style:'mp-profile'});
 for(const node of children(stack)){
  if(stats.includes(node)||skills.includes(node))continue;
  if($(node,'.row.wrap .pt'))continue;
  b.add(text($(node,'h3'))||label,node);
 }
 for(const node of children(stack).filter(n=>!stats.includes(n)&&!skills.includes(n)&&$(n,'.row.wrap .pt'))){
  const name=text($(node,'h3'))||label;
  b.topic(name,{join:true});
  node.classList.add('mp-evo');
  const notes=children(node).filter(x=>x.matches('.sub'));
  b.add(name,node);
  if(notes.length)b.add(name,card(...notes));
 }
 b.topic();
 for(const node of stats)addStats(b,node);
 for(const node of skills){
  const name=text($(node,'h3'))||label;
  b.topic(name);
  for(const part of children(node)){
   if(part.tagName==='H3')b.add(name,title(name),{heading:true});
   else addRows(b,name,[part],'mp-skill');
  }
  b.topic();
 }
}
// The grid only opens a detail view. Retain the game's actual commands and
// disabled states, including the recovery buttons on each character's page.
function supplyRecipients(b,row,id,it){
 const targets=bagHealTargets();
 const friend=typeof dungeonBagFriend==='function'&&dungeonBagFriend()?.friend;
 if(friend)targets.push({key:'dungeonFriend',name:friend.name,o:friend,st:dungeonFriendStats(friend)});
 const healing=!!(it.hp||it.mp||it.cure)&&!it.rev;
 const commands=healing?all(b.stage,'.mp-vitals [data-a="use"]'):all(row,'[data-a="use"]');
 const byValue=new Map(commands.map(btn=>[btn.dataset.v,btn]));
 const choices=el('mp-recipients');
 for(const {key,name,o,st} of targets){
  const command=byValue.get(id+':'+key);
  if(!command&&!healing)continue;
  const choice=command?command.cloneNode(false):el('','button');
  choice.className='mp-recipient';
  choice.type='button';
  if(!command)choice.disabled=true;
  const label=key==='P'?t('ตัวเอง','Self','自己')+' · '+name:name;
  const line=it.mp?'MP '+o.mp+'/'+st.mp:it.petExp?'Lv '+o.lv:'HP '+o.hp+'/'+st.hp;
  choice.append(el('','b',label),el('','small',line));
  choices.append(choice);
 }
 const ready=$(choices,'button:enabled');
 const hint=ready?t('แตะชื่อเพื่อใช้ 1 ชิ้น','Tap a recipient to use one','点选目标使用 1 个'):
  it.rev?t('ไม่มีอสูรที่ต้องชุบชีวิต','No beasts need reviving','没有需要复活的灵兽'):
  t('ยังไม่มีผู้รับที่ใช้ไอเทมนี้ได้','No eligible recipients','暂无可用目标');
 return wrap('mp-use',title(hint),choices);
}
function bagSupplies(b,source,label){
 const rows=all(source,'.bag-consumable');
 const section={full:true,supplies:true};
 if(!rows.length)return b.add(label,card(title(label),$(source,'p')),{supplies:true});
 const detail=el('mp-item-detail','dialog'),content=el('mp-item-body');
 const close=button('‹ '+back(),()=>detail.close());
 close.autofocus=true;
 detail.append(content,close);
 detail.addEventListener('click',e=>{
  if(e.target===detail||e.target.closest('button[data-a]:enabled'))detail.close();
 });
 b.book.append(detail);
 function tile(row){
  const id=row.dataset.consumable,it=CON[id];
  const heading=text($(row,'.bag-item-copy b'));
  const split=heading.lastIndexOf('×');
  const name=split<0?heading:heading.slice(0,split).trim();
  const quantity=split<0?'×'+S.P.items[id]:heading.slice(split);
  // Crystals and the eternal seal have their own artwork wrappers.
  if(!$(row,':scope > :first-child:not(.bag-item-copy)'))row.prepend(el('mp-item-emblem','span','✦'));
  const art=row.firstElementChild.cloneNode(true);
  const tap=button('',()=>{
   // Copy the presentation, never trigger a use command on the first tap.
   const info=row.cloneNode(true);
   content.replaceChildren(info);
   if(!it.seal&&!it.bagAction){
    $(info,'.bag-item-targets,:scope > .sub')?.remove();
    content.append(supplyRecipients(b,row,id,it));
   }
   detail.setAttribute('aria-label',heading);
   detail.showModal();
  },t('ดูรายละเอียด ','View details for ','查看详情 ')+heading);
  tap.setAttribute('aria-haspopup','dialog');
  tap.className='mp-item-tile';
  tap.dataset.item=id;
  tap.append(art,el('mp-item-name','b',name),el('mp-stock','span',quantity));
  return tap;
 }
 let first;
 const capacity=8;
 // Items with the same use share a page. Short groups join the next one.
 const kinds=[
  [t('ยาฟื้นพลัง','Recovery','恢复药'),it=>(it.hp||it.mp||it.rev)],
  [t('ยาแก้สถานะ','Remedies','状态药'),it=>it.cure],
  [t('ผนึก','Seals','封印'),it=>'seal' in it],
  [t('ผลึกและของใช้พิเศษ','Crystals & special items','结晶与特殊道具'),()=>true]
 ];
 const sets=kinds.map(([name])=>({names:[name],rows:[]}));
 for(const row of rows)sets[kinds.findIndex(([,test])=>test(CON[row.dataset.consumable]||{}))].rows.push(row);
 const sheets=[];
 for(const set of sets.filter(set=>set.rows.length)){
  const prior=sheets[sheets.length-1];
  if(prior&&prior.rows.length+set.rows.length<=capacity){
   prior.names.push(...set.names);prior.rows.push(...set.rows);
  }else for(let i=0;i<set.rows.length;i+=capacity)sheets.push({names:[...set.names],rows:set.rows.slice(i,i+capacity)});
 }
 for(const set of sheets){
  const grid=wrap('mp-supply-grid',set.rows.map(tile));
  const name=set.names.length===kinds.length?label:set.names.join(' · ');
  const page=b.add(name,grid,{...section,style:'mp-supplies'});
  first=first||page;
 }
 return first;
}
function bag(b,stack){
 const vitals=$(stack,'.bag-vitals'),supplies=$(stack,'[data-panel-art="supplies"]')||$(stack,'.bag-consumable')?.closest('.card');
 const banner=$(stack,'.roster-banner');
 const recover=t('ฟื้นพลัง','Recover','恢复');
 let hp,inventory,parts;
 b.topic(recover);
 // A target and all its original buttons share a single card, even at full HP/MP.
 for(const unit of children(vitals)){
  const c=b.add(text($(unit,'.grow b,b')),unit,{style:'mp-vitals'});
  hp=hp||c;
 }
 vitals?.remove();
 const healSkill=$(stack,':scope > section:not(.roster-banner)');
 if(healSkill)b.add(text($(healSkill,'h3')),healSkill);
 // The travelling team and the journal follow the same beasts, ahead of the items.
 const journal=action(b.host,'taleBook');
 if(banner||journal){
  b.topic(t('ขบวนและบันทึก','Team & journal','队伍与日志'),{join:true});
  b.add(displayName('team'),banner);
  b.add(text(journal),journal);
 }
 b.topic();
 const itemLabel=t('ยาและไอเทม','Items','道具');
 const timer=$(supplies,'[data-repellent-time]');
 if(supplies){
  inventory=bagSupplies(b,supplies,itemLabel);
  supplies.remove();
 }
 for(const node of children(stack)){
  if(node.tagName==='H2'||node===banner)continue;
  const label=text($(node,'h3'))||displayName('bag');
  const list=$(node,'.lst');
  if(list){
   // Selling is reachable from the heading, not only after the last fragment.
   const others=children(node).filter(n=>n!==list&&n.tagName!=='H3');
   b.topic(label);
   parts=b.add(label,group(title(label),...others),{start:true,wide:true,style:'mp-list-head'});
   const rows=children(list);
   for(let i=0;i<rows.length;i+=2)b.add(label,wrap('mp-pair',rows.slice(i,i+2).map(row=>card(row))));
   b.topic();
  }else parts=b.add(label,node);
 }
 const items=jump(b,itemLabel,inventory);
 if(timer)items.append(timer);
 b.top(group(jump(b,recover,hp),items,jump(b,t('ชิ้นส่วน','Fragments','碎片'),parts)));
}
function options(b,stack){
 const header=$(stack,':scope > .row');
 b.top(header);
 const own=q=>{const node=$(stack,q);return node&&children(stack).find(n=>n.contains(node))};
 const rest=new Set(children(stack));
 function section(name,nodes,extra,opts){
  const list=nodes.filter(n=>n&&rest.has(n));
  if(!list.length&&!extra)return;
  b.topic(name,opts);
  for(const node of list){
   rest.delete(node);
   if($(node,'.walk-joystick-preview')){
    // The explanation stays on the same card as the joystick.
    node.classList.add('mp-stick');
    b.add(text($(node,'h3')),node,{wide:true});
   }else if(node.tagName==='DETAILS')addDetails(b,node);
   else b.add(text($(node,'h3,b'))||name,node);
  }
  b.add(name,extra,{wide:true});
  b.topic();
 }
 // Backups, cloud and account management: one row of buttons under the character.
 const folds=children(stack).filter(n=>n.tagName==='DETAILS');
 folds.forEach(n=>rest.delete(n));
 const saves=folds.map(n=>foldButton(b,n)).filter(Boolean);
 const outside=children(b.host).filter(n=>n!==stack);
 section(t('ภาษาและเสียง','Language & sound','语言与声音'),[own('.language-panel'),own('#soundVolume')]);
 section(t('กราฟิก','Graphics','画质'),[own('#walkGraphicsLevel'),own('.sb-quality')]);
 section(t('ตำแหน่งจอยสติ๊ก','Joystick','摇杆'),[own('.walk-joystick-preview')]);
 section(t('ตัวละคร','Character','角色'),[$(stack,':scope > .card.row'),own('#renameName'),own('.achievement-grid')]);
 section(t('เซฟและบัญชี','Saves & account','存档与账号'),[own('[data-a="walkManualSave"]')],
  saves.length?wrap('mp-folds',saves):null,{join:true});
 section(t('ตั้งค่าอื่น ๆ','More settings','其他设置'),[...rest]);
 b.topic(t('ช่วยเหลือและเกี่ยวกับเกม','Help & about','帮助与关于'));
 // Lessons and the handbook, then the video and contacts.
 const place=n=>$(n,'[data-a="tutorialToggle"]')?0:$(n,'[data-a="webIntroReplay"]')?1:$(n,'.release-art-button')?2:n.matches('footer')?4:3;
 for(const node of outside.filter(n=>n.id!=='serviceSpeaker').sort((x,y)=>place(x)-place(y))){
  if(node.tagName==='DETAILS')addDetails(b,node);
  else b.add(text($(node,'h3'))||displayName('settings'),node);
 }
 b.topic();
}
function petPicker(b,node,label){
 const grid=$(node,'.cw-pet-grid');
 if(!grid){b.add(label,node);return []}
 const hints=children(node).filter(n=>n.tagName==='SMALL');
 for(const n of hints)n.remove();
 grid.style.setProperty('--mp-count',Math.max(1,children(grid).length));
 b.add(label,node,{urgent:true});
 return hints;
}
// Errors and warnings are read first, whatever the page contains.
function alerts(b,stack,label){
 for(const node of children(stack))if(node.matches('[role=alert],.warn')||/--bad/.test(node.getAttribute('style')||''))b.add(label,node);
}
function roomEntry(b,stack){
 const header=$(stack,':scope > .row'),picker=$(stack,'.activity-pet-picker');
 const room=picker?.parentElement||$(stack,':scope > .card.stack');
 const input=$(stack,'#wbRoomCode,#pvpRoomCode');
 const join=action(stack,b.kind==='world'?'wbJoin':'pvpJoin');
 const create=action(stack,b.kind==='world'?'wbCreate':'pvpCreate');
 const resume=action(stack,b.kind==='world'?'wbStatus':'pvpResume');
 b.top(header);
 const label=displayName(b.kind);
 const roomLabel=t('ห้องต่อสู้','Room','房间');
 if(b.kind==='world'&&picker)worldRules(b,stack,header);
 const team=action(stack,'pvpCreateTeam'),trio=action(stack,'pvpCreateTrio');
 const joinTeam=$(stack,'#pvpJoinTeam');
 b.topic(picker?t('จัดทีมและเข้าห้อง','Team & room','选择队伍与房间'):label);
 alerts(b,stack,label);
 // Use the original online controls. Even the shortest viewport must start on
 // the match choices, before a long roster or rules can cause a page break.
 if(team||trio){
  for(const btn of [team,trio].filter(Boolean)){
   const [name,note]=text(btn).split(' · ');
   if(note)btn.replaceChildren(el('','span',name),el('','small',note));
  }
  const wrapper=joinTeam?.closest('label');
  if(joinTeam){
   joinTeam.setAttribute('aria-label',t('เลือกทีมที่จะเข้าร่วม','Choose a team to join','选择要加入的队伍'));
   wrapper?.remove();
  }
  const choices=wrap('mp-pvp-sizes',create,team,trio);
  const controls=card(choices,wrap('mp-pvp-code',input,joinTeam),wrap('mp-pvp-enter',join,resume));
  b.repeat(b.add(roomLabel,controls,{style:'mp-room mp-pvp-lobby'}));
 }
 const hints=picker?petPicker(b,picker,label):[];
 // How many beasts may join and what they need: right beside the picker.
 // Rooms open to everyone and rooms with a code are two ways to do the same thing.
 const open=action(stack,'wbCreatePublic')?.parentElement;
 if(open&&open!==room){
  const name=$(open,'h4');
  name&&b.add(text(name),card(title(text(name)),group(all(open,'button')),$(open,'p')),{style:'mp-room',urgent:true});
  if(name)open.remove();
 }
 if(!team&&!trio&&(create||input||join)){
  const controls=card(group(create,resume),wrap('mp-join',input,join));
  b.repeat(b.add(roomLabel,controls,{style:'mp-room',urgent:true}));
 }
 if(b.kind==='world'&&room&&room!==stack&&$(room,':scope > h3'))b.add(label,room);
 // Remaining attempts this week.
 if(b.kind==='world')for(const node of children(stack))if(node.tagName==='P')b.add(label,node);
 if(hints?.length)b.add(label,card(hints));
 if(room&&room!==stack&&children(room).length===0&&!text(room))room.remove();
 const rulesLabel=t('กติกา','Rules','规则');
 // Inside a room the players and commands come first, and the rules after them.
 const rules=children(stack).filter(node=>picker||node.matches('p.sub')&&node.previousElementSibling===null);
 if(!picker){
  // Room code, how to leave it, your side, the agreement and only then the other side and the log.
  const place=n=>rules.includes(n)?9:action(stack,'pvpLeave')===n?1:n.matches('p.sub')?0.5:$(n,'.wager-panel')||action(n,'pvpReady')?3:
   n.tagName==='H3'||n.matches('.lst')?0:n.matches('.log')?8:0;
  const own=$(stack,':scope > .lst'),foes=all(stack,':scope > .lst')[1];
  const rank=n=>n===own||n===own?.previousElementSibling?2:n===foes||n===foes?.previousElementSibling?4:place(n);
  const order=children(stack).map((n,i)=>[n,rank(n),i]).sort((x,y)=>x[1]-y[1]||x[2]-y[2]);
  if(own)stack.append(...order.map(([n])=>n));
 }
 for(const node of children(stack)){
  if(rules.includes(node)||!stack.contains(node))continue;
  if(node.tagName==='H3'&&node.nextElementSibling?.matches('.lst')){
   const name=text(node),list=node.nextElementSibling;
   b.topic(name,{join:true});
   b.add(name,title(name),{heading:true});
   for(const unit of children(list))b.add(text($(unit,'.nm'))||name,unit);
   list.remove();
   b.topic(label);
   continue;
  }
  const stake=$(node,':scope > .wager-panel');
  if(stake&&action(node,'pvpReady')){
   b.topic(t('ยืนยันและเดิมพัน','Confirm & stake','确认与赌注'));
   b.add(label,node);
   b.add(text($(stake,'h3')),stake);
   b.topic(label);
   continue;
  }
  if(node.tagName==='DETAILS')addDetails(b,node);
  else if($(node,'.lst'))addList(b,node,label);
  else if(text(node)||children(node).length)b.add(label,node);
 }
 b.topic(rulesLabel);
 for(const node of rules){
  if(node.tagName==='DETAILS')addDetails(b,node);
  else if($(node,'.lst'))addList(b,node,label);
  else if(text(node)||children(node).length)b.add(label,node);
 }
 b.topic();
}
function raid(b,stack){
 const header=$(stack,':scope > .row'),register=action(stack,'campRegister'),refresh=action(stack,'campRefresh');
 const pickers=all(stack,':scope > .activity-pet-picker');
 b.top(header);
 if(pickers.length<2){
  if(refresh)header?.append(refresh);
  for(const node of children(stack)){
   if(node.matches('.lst'))addRows(b,displayName('camp'),children(node));
   else if(node.tagName==='DETAILS')addDetails(b,node);
   else b.add(displayName('camp'),node);
  }
  return;
 }
 // Two subjects: the beasts on guard at home, and the raid with the camps to attack.
 header?.insertBefore(refresh,header.lastElementChild);
 b.topic(t('ผลและแจ้งเตือน','Result & notices','结果与通知'));
 alerts(b,stack,displayName('camp'));
 b.add(displayName('camp'),$(stack,':scope > .card:not(.activity-pet-picker)'));
 const [guard,attack]=pickers,remark=$(stack,':scope > p');
 const notes=children(stack).filter(n=>n.tagName==='P'&&n!==remark);
 const caption=node=>text($(node,'legend')).replace(/ · .*$/,'');
 const state=children(b.host).filter(n=>n!==stack&&n.tagName==='P');
 b.topic(t('ทีมเฝ้าค่าย','Camp guard','营地守卫'));
 const hints=petPicker(b,guard,caption(guard));
 b.add(caption(guard),register,{urgent:true});
 for(const node of state)b.add(caption(guard),node);
 b.add(caption(guard),remark);
 if(hints?.length)b.add(caption(guard),card(...hints));
 b.topic(t('จู่โจม','Raid','突袭'));
 const same=text(wrap('',petPicker(b,attack,caption(attack)).map(n=>n.cloneNode(true))));
 if(same&&same!==text(wrap('',hints.map(n=>n.cloneNode(true)))))b.add(caption(attack),card(el('','small',same)));
 b.add(caption(attack),card(...notes),{style:'mp-notes'});
 for(const node of children(stack)){
  // Each camp already has its own frame, so more of them fit under the team.
  if(node.matches('.lst'))for(const row of children(node))b.add(text($(row,'b'))||displayName('camp'),row);
  else if(node.tagName==='DETAILS')addDetails(b,node);
  else b.add(displayName('camp'),node);
 }
 b.topic();
}
function wars(b,stack){
 const label=displayName(b.kind);
 const map=$(stack,'.cw-map-viewport,.siege-pan');
 const zoom=map?.previousElementSibling?.querySelector('[data-a="cwZoom"]')?map.previousElementSibling:null;
 const siege=b.kind==='guildwar';
 const dock=siege?action(stack,'go'):$(stack,':scope > .row');
 if(dock)b.top(siege&&map?group(dock):dock);
 if(siege&&map){
  const intro=[];
  for(let n=map.previousElementSibling;n?.tagName==='P'||n?.tagName==='H3';n=n.previousElementSibling)intro.unshift(n);
  // The castles, what to do now and the battles to enter are one subject.
  const fronts=all(stack,':scope > .card.row'),notices=[];
  for(let n=map.nextElementSibling;n?.tagName==='P';n=n.nextElementSibling)notices.push(n);
  b.topic(t('สนามรบ','Battlefield','战场'));
  if(intro.length)dock.parentElement.prepend(wrap('mp-siege-note',intro));
  b.add(label,map,{style:'mp-map'});
  for(const n of notices)b.add(label,n);
  for(const n of fronts)b.add(label,n);
  b.topic(t('กำหนดการ','Schedule','日程'),{join:true});
 }
 for(const node of children(stack)){
  if(node===zoom)continue;
  const name=text($(node,'h3'))||label;
  if(node===map)b.add(name,wrap('mp-warmap',zoom,map),{style:'mp-map',full:true});
  else if(node.tagName==='DETAILS')addDetails(b,node);
  else if(action(node,'cwTeam'))b.repeat(b.add(name,node));
  else if(node.matches('.cw-monthly,.cw-island-guide')||children(node).length>6){
   for(const item of children(node)){
    if(item.tagName==='DETAILS')addDetails(b,item);
    else b.add(name,card(item));
   }
  }
  else b.add(name,node);
 }
 b.topic();
}
// The catalog uses the same pager as team and inventory. Reading views have
// a fixed command row and an independently scrollable body for prose and stats.
const selections=new Map();
const bar=(...nodes)=>wrap('g2-bar',...nodes);
const reading=(...nodes)=>wrap('g2-reading',...nodes);
const allName=()=>t('ทั้งหมด','All','全部');
const sectionName=()=>t('หมวดหมู่','Category','分类');
const menuTitle=(stack)=>$(stack,':scope > .row:first-child,:scope > h2:first-child');
function choose(names,start,change,label=sectionName()){
 const pick=el('g2-select','select');
 pick.setAttribute('aria-label',label);
 names.forEach((s,i)=>pick.add(new Option(s,String(i))));
 pick.selectedIndex=Math.max(0,start);
 pick.onchange=()=>change(pick.selectedIndex);
 return pick;
}
// Keep the real game buttons connected. Their data-a, permissions and click
// handlers remain the sole source of truth for changing a game filter.
function compactFilter(buttons,label){
 const list=buttons.filter(Boolean);
 if(!list.length)return;
 const i=list.findIndex(x=>x.matches('.pri,.on,[aria-selected=true]'));
 const select=choose(list.map(n=>$(n,'.num')?text(n).replace(/\s*\d+$/,''):text(n)),i,j=>list[j].click(),label);
 list.forEach((x,j)=>select.options[j].disabled=x.disabled);
 const originals=wrap('g2-original',list);
 originals.hidden=true;
 return wrap('g2-filter',select,originals);
}
function sectionBook(host,kind,key=kind){
 const b=createBook(host,kind,'group2:'+key);
 b.book.classList.add('g2');
 return b;
}
function single(b,body){
 b.book.classList.add('g2-single');
 b.add('',body,{full:true});
}
function detailsView(parent,name,content,actions=[],restore){
 const b=sectionBook(parent.host,parent.kind,parent.kind+':read');
 b.book.classList.add('g2-detail');
 const leave=button('‹ '+back(),()=>{
  restore?.();
  parent.mount();
 });
 leave.classList.add('g2-back');
 b.top(bar(leave,title(name),...actions));
 single(b,reading(content));
 b.mount();
 b.stage.firstElementChild.firstElementChild.scrollTop=0;
}
function more(parent,name,body,caption=name){
 return button(caption,()=>detailsView(parent,name,body));
}
function chapter(b,label,nodes){
 const body=reading(nodes);
 b.add(label,body,{full:true});
 return body;
}
// A single toolbar changes categories without scrolling back through a list.
// Preserve the chosen category on re-render (e.g. after a refresh).
function sections(b,key,parts,head){
 parts=parts.filter(p=>p&&p[1]);
 if(!parts.length)return;
 const names=parts.map(p=>p[0]);
 const start=Math.max(0,names.indexOf(selections.get(key)));
 const bodies=parts.map(([,node])=>wrap('g2-section',node));
 const buttons=[];
 function activate(i){
  selections.set(key,names[i]);
  bodies.forEach((n,k)=>{n.hidden=k!==i});
  buttons.forEach((n,k)=>n.setAttribute('aria-current',String(k===i)));
  b.request();
 }
 if(head)b.top(head);
 if(parts.length>1){
  if(parts.length<=3&&names.every(n=>n.length<=17)||b.book.classList.contains('g3-no-guild')&&parts.length<=4){
   names.forEach((n,i)=>buttons.push(button(n,()=>activate(i))));
   b.top(bar(...buttons));
  }else b.top(bar(choose(names,start,activate)));
 }
 single(b,wrap('g2-sections',bodies));
 activate(start);
 return activate;
}
function tile(name,note,art,run){
 const btn=button('',run,[name,note].filter(Boolean).join(' · '));
 btn.className='g2-tile';
 const copy=art?.cloneNode(true);
 if(copy){
  for(const node of [copy,...all(copy,'[id],[data-a]')]){
   node.removeAttribute('id');node.removeAttribute('data-a');
  }
  copy.setAttribute('aria-hidden','true');
  btn.append(wrap('g2-art',copy));
 }
 const label=wrap('g2-label',el('','b',name),note&&el('','small',note));
 btn.append(label);
 return btn;
}
function grid(b,label,nodes,style='',count=8){
 const len=nodes.length;
 for(let i=0;i<len;i+=count){
  const end=Math.min(i+count,len);
  const page=wrap('g2-grid '+style,nodes.slice(i,end));
  b.add(label+' · '+(i+1)+'–'+end+' / '+len,page,{full:true});
 }
 if(!len)b.add(label,card(title(t('ไม่พบรายการ','No results','没有结果'))));
}
function catalog(main,kind,key,head,filters,entries,options={}){
 const search=el('g2-search','input');
 search.type='search';search.autocomplete='off';
 const hint=t('ค้นหาชื่อ','Search by name','搜索名称');
 search.placeholder=hint;
 search.setAttribute('aria-label',hint);
 search.value=selections.get('search:'+key)||'';
 const toolbar=bar(...filters,search);
 const normalize=s=>s.toLowerCase().normalize().replace(/\s+/g,'');
 const cards=entries.map(e=>({...e,match:normalize(e.find||e.name)}));
 const b=sectionBook(main,kind,key);
 b.top(head,toolbar);
 function draw(){
  const query=normalize(search.value);
  b.stage.replaceChildren();
  b.items.length=0;
  const nodes=[];
  for(const entry of cards){
   if(!entry.match.includes(query))continue;
   if(!entry.tile)entry.tile=tile(entry.name,entry.note,entry.art,()=>{
    if(entry.open)entry.open(b);
    else detailsView(b,entry.name,entry.body,entry.buttons);
   });
   if(entry.guide)entry.tile.dataset.menuGuide=entry.guide;
   if(kind==='forge'&&entry.body.classList.contains('forge-ready')){
    entry.tile.classList.add('forge-ready');
    const stock=t('วัตถุดิบครบ','All materials available','材料齐全');
    entry.tile.setAttribute('aria-label',[entry.name,stock,entry.note].filter(Boolean).join(' · '));
   }
   nodes.push(entry.tile);
  }
  grid(b,options.label||text($(head,'h2'))||text(head),nodes);

  if(b.book.isConnected){b.layout(0);b.show(0)}
  else b.mount();
 }
 // Refresh the results without replacing the input, so Android and iOS
 // keyboards stay open and composition of Thai characters is uninterrupted.
 search.oncompositionend=()=>search.oninput({});
 search.oninput=event=>{
  if(event.isComposing)return;
  selections.set('search:'+key,search.value);
  draw();
 };
 draw();
}
function catalogs(main,stack,kind){
 const best=kind==='bestiary',weapons=kind==='weaponbook';
 const group=$(stack,best?'.dex':weapons?'.weapon-book-grid':'.status-book-grid');
 if(!group)return false;
 const head=best?bar($(stack,'h2'),action(stack,'go')):menuTitle(stack);
 const filters=[];
 const extras=best?[$(stack,'p.sub'),$(main,'.frame-key')?.parentElement]:weapons?[]:[$(stack,':scope > .card.stack')];
 if(extras.some(Boolean))head.append(button(t('คำแนะนำ','Tips','说明'),()=>detailsView(books.get(main),text($(head,'h2')),extras)));
 const filter=compactFilter(all(stack,'.rarity-filters button'),t('ระดับ','Rarity','稀有度'));
 if(filter)filters.push(filter);
 const type=$(stack,'#weaponBookType');
 if(type){
  type.setAttribute('aria-label',text($(type.parentNode,'span'))||sectionName());
  filters.push(type);
 }
 let key=kind+':'+text($(filter,'.pri'))+':'+(type?.value||'');
 function show(table,suffix=''){
  const entries=children(table).map(row=>{
   const name=text($(row,best?'b':'h3'));
   const note=text($(row,best?'.dex-forms small':weapons?'.grow small':'p'));
   const art=best?$(row,'.dex-form')?.firstElementChild:weapons?$(row,'.row')?.firstElementChild:$(row,'.status-book-art');
   const buttons=[];
   const story=action(row,'beastStory');
   if(story)buttons.push(story);
   return {name,note:best?note.split(' · ').pop():note,art,body:row,buttons,find:best?text($(row,'.dex-forms'))||name:name};
  });
  catalog(main,kind,key+suffix,head,filters,entries,{label:text($(head,'h2'))});
 }
 if(!best&&!weapons){
  const groups=all(stack,'.status-book-grid');
  const names=groups.map(g=>text(g.previousElementSibling));
  const start=Number(selections.get('status')||0);
  filters.push(choose(names,start,i=>{selections.set('status',i);show(groups[i],i)}));
  show(groups[start]||group,start);
 }else show(group);
 return true;
}

function manuals(main,stack,kind){
 const b=sectionBook(main,kind);
 const header=menuTitle(stack);
 const name=text($(header,'h2'));
 const note=t('คำแนะนำ','Tips','说明');
 if(kind==='guide'){
  const links=children($(stack,'.guide-catalogs'));
  const secret=action(main,'secretBook');
  if(secret)links.push(secret);
  const steps=all(stack,'.guide-step');
  const extra=$(main,':scope > section');
  // Reuse the game's own art for these destinations.
  const firstStatus=Object.keys(STS)[0];
  const icons={
   statusbook:()=>statusBookArt(firstStatus,STS[firstStatus].n),
   elements:()=>Object.keys(EL).slice(1,4).map(elementIcon).join(''),
   bestiary:()=>portrait('kappa',52),classes:()=>portrait('player',52),
   weaponbook:()=>itemIcon(Object.keys(EQ).find(id=>EQ[id].slot==='weapon'),52),
   secretBook:()=>itemIcon('seal5',52)
  };
  for(const link of links){
   const icon=icons[link.dataset.v]||icons[link.dataset.a];
   if(!icon)continue;
   const art=el('g2-guide-art','span');
   art.setAttribute('aria-hidden','true');
   art.innerHTML=icon();
   link.replaceChildren(art,el('','span',text(link).replace(/\s*→$/,'').split(' · ')[0]));
  }
  const guide=wrap('g2-links',links);
  const label=text($(stack,'h3'));
  b.top(header);
  b.top(bar(more(b,label,steps,t('เริ่มเล่น 6 ขั้น','First steps','新手六步')),extra&&more(b,text($(extra,'h3')),extra,t('ธาตุและการต่อสู้','Elements & combat','属性与战斗'))));
  single(b,guide);
 }else if(kind==='classes'){
  const tree=$(stack,'.career-tree');
  const paths=children(tree);
  if(!paths.length)return false;
  const tips=[$(stack,':scope > .stack > .card'),$(stack,':scope > details')].filter(Boolean);
  header.append(more(b,note,tips));
  const starts=paths.map(n=>t('สาย','Path • ','职业系 · ')+text($(n,'h3')));
  const classes=paths.map(path=>[path,...all(path,'.career-branch,.career-final')].map(n=>{
   const heading=$(n,':scope > .row,:scope > summary');
   const title=text($(heading,'h3,b'));
   const skills=$(n,':scope > details.class-ability-guide');
   if(skills)skills.open=true;
   if(n.tagName==='DETAILS'){
    const row=wrap('row',children(heading));heading.replaceWith(row);
   }
   const retained=children(n).filter(c=>!c.matches('.career-branch,.career-final-grid'));
   return {title:n===path?t('เริ่มต้น · ','Base · ','初始 · ')+title:title,body:wrap('card stack g2-career',retained)};
  }));
  const saved=selections.get(kind)||[Math.max(0,paths.findIndex(n=>n.matches('.career-path-current'))),0];
  const body=reading(),stages=el('g2-stages');
  const family=choose(starts,saved[0],i=>setPath(i,0),t('สายอาชีพ','Class line','职业系'));
  function setPath(i,j){
   const rows=classes[i];
   function select(k){
    selections.set(kind,[i,k]);
    body.replaceChildren(rows[k].body);body.scrollTop=0;
   }
   stages.replaceChildren(choose(rows.map(r=>r.title),j,select,t('ขั้นอาชีพ','Class stage','职业阶段')));
   select(j);
  }
  setPath(...saved);
  b.top(header,bar(family,stages));single(b,body);
 }else if(kind==='elements'){
  const info=all(stack,':scope > p,:scope > .card:not(.stack),:scope > .card.stack');
  const key=children($(stack,'.element-key')),rows=children($(stack,'.tchart'));
  const statuses=$(stack,':scope > .lst');
  header.append(more(b,note,info));
  if(statuses)header.append(more(b,text(statuses.previousElementSibling),statuses,t('สถานะ','Status','状态')));
  b.top(header);
  const tiles=key.map((kind,i)=>{
   const title=text($(kind,'b'));
   return tile(title,text($(kind,'small')),kind.firstElementChild,()=>detailsView(b,title,[kind,wrap('tchart g2-match',rows[i])]));
  });
  grid(b,name,tiles,'g2-elements',tiles.length);
 }else return false;
 b.mount();return true;
}
function stores(main,stack,kind,ui){
 const list=$(stack,':scope > .lst'),tabs=$(stack,':scope > .tabs');
 if(!list||!tabs||kind==='shop'&&ui.shop==='sell')return false;
 const rows=children(list).filter(n=>n.matches('.item'));
 if(!rows.length)return false;
 const head=menuTitle(stack),name=text($(tabs,'.on'));
 const filter=compactFilter(children(tabs)),tier=$(list,':scope > .tabs');
 const scope=$(list,':scope > button[data-a=shoptab]');
 if(scope)head.append(scope);
 const filters=[filter];
 if(tier)filters.push(compactFilter(children(tier),t('ชุดเกราะ','Armor','护甲')));
 const hints=all(stack,':scope > p,:scope > .lst > p');
 if(hints.length)head.append(button(t('วิธีใช้','Help','帮助'),()=>detailsView(books.get(main),name,hints)));
 const entries=rows.map(row=>{
  const name=text($(row,'.grow b')),btn=$(row,'button');
  const notes=text($(row,'.grow small'));
  const note=btn?.dataset.a==='buy'?text(btn)+' '+t('เหรียญ','gold','金币'):notes;
  const art=row.firstElementChild?.matches('.grow')?null:row.firstElementChild;
  if(btn?.dataset.a==='buy')btn.prepend(t('ซื้อ · ','Buy · ','购买 · '));
  const guide=btn&&(!btn.disabled||btn.dataset.a==='craft')?btn.dataset.a:'';
  if(art?.matches('.item-art'))art.style.setProperty('--item-size','70px');
  const detail=wrap('card stack g2-sale',row);
  if(kind==='forge'&&row.classList.contains('forge-ready'))detail.classList.add('forge-ready');
  return {name,note,art,body:detail,buttons:btn?[btn]:[],guide};
 });
 const key=[kind,name,text($(filters[1],'.on')),text(scope)].join(':');
 catalog(main,kind,key,head,filters,entries,{label:name});
 return true;
}
function summon(main,stack){
 const machine=$(stack,'.gacha-machine'),rules=$(stack,':scope > details');
 if(!machine||!rules)return false;
 const b=sectionBook(main,'gacha');
 const header=menuTitle(stack),summary=text($(rules,'summary'));
 const moves=action(machine,'gachaDraw')?.parentElement;
 const count=$(machine,'b.num');
 if(!moves)return false;
 header.append(more(b,summary,children(rules).slice(1),t('อัตราสุ่ม','Rates','概率')));
 b.top(header,bar(count,...children(moves)));
 moves.remove();
 const status=children(stack).filter(n=>n!==rules&&n!==machine);
 single(b,reading(...status,machine));
 b.mount();return true;
}
function worldRules(b,stack,header){
 const rules=all(stack,':scope > details');
 if(!rules.length||!header)return;
 const name=t('กติกาและรางวัล','Rules & rewards','规则与奖励');
 const topics=children(rules[0]).slice(1);
 const parts=[];
 const rulesName=t('วิธีต่อสู้','Battle rules','战斗规则');
 const prizes=t('คะแนนและรางวัล','Scoring & rewards','积分和奖励');
 if(topics.length>=5){
  parts.push([rulesName,topics.slice(0,3)],[prizes,topics.slice(3)]);
 }else parts.push([name,topics]);
 for(const panel of rules.slice(1))parts.push([text($(panel,'summary')),children(panel).slice(1)]);
 rules.forEach(n=>n.remove());
 header.append(button(name,()=>{
  const info=sectionBook(b.host,'world','boss-info');
  const leave=button('‹ '+back(),()=>b.mount());
  leave.classList.add('g2-back');
  sections(info,'boss-info',parts,bar(leave,title(name)));
  info.mount();
 }));
}

function social(main,stack,kind){
 const key=kind==='mail'&&action(stack,'cwMailBack')?'mail-content':kind==='leader'?'leader:'+text($(stack,'.on')):kind;
 const b=sectionBook(main,kind,key);
 const head=menuTitle(stack);
 if(kind==='leader'){
  const list=all(stack,'.lbrow');
  const tabs=$(stack,'.tabs');
  if(!tabs||!head)return false;
  const note=$(stack,'p.sub'),reload=action(stack,'lbload');
  const lead=bar(head,compactFilter(children(tabs)),reload);
  b.top(lead);
  const remarks=[note].filter(Boolean);
  if(note)lead.append(button(t('กติกา','Rules','规则'),()=>detailsView(b,text(head),remarks)));
  const row=list.find(x=>$(x,'.badge'));
  if(row)lead.append(button(t('ของฉัน','Me','我的'),()=>{
   const item=b.items.find(it=>it.cell.contains(row));if(item)b.show(item.page);
  }));
  b.topic(t('อันดับ','Rank','排名'),{count:true});
  for(const item of list)b.add(text($(item,'.grow b'))||text($(item,'.grow')),item);
  b.topic();
  for(const n of children(stack))if(n!==tabs&&text(n)){
   // A remark by itself is not worth a page. Read it with the rules.
   if(list.length&&n.tagName==='P'&&!$(n,'button'))remarks.push(n);
   else b.add(text(head),n);
  }
  if(!b.items.length)b.add(text(head),card(title(t('ยังไม่มีอันดับ','No rankings yet','暂无排名'))));
 }else if(kind==='mail'){
  const toolbar=$(stack,'.mail-toolbar');
  if(!toolbar)return false;
  const letters=all(stack,'.cw-mail-row');
  const bulk=action(toolbar,'cwMailDeleteRead');
  if(bulk){
   const full=text(bulk);bulk.setAttribute('aria-label',full);bulk.title=full;
   bulk.textContent=t('ลบที่อ่านแล้ว','Clear read','删除已读');
  }
  toolbar.classList.add('g2-bar');
  b.top(toolbar);
  if(letters.length){
   for(const n of children(stack))if(!letters.includes(n))b.add(text(n),n);
   b.topic(t('จดหมาย','Mail','邮件'),{count:true});
   for(const n of letters)b.add(text($(n,'b'))||text(n),n);
   b.topic();
  }else{
   const actions=all(stack,'button');
   if(actions.length)b.top(bar(actions));
   single(b,reading(children(stack)));
  }
 }else if(kind==='friends'){
  const request=$(stack,'.friend-request-list');
  const members=request?.nextElementSibling;
  if(!members)return false;
  const info=$(stack,':scope > p.sub');
  const rest=children(stack).filter(n=>n!==head&&n!==request&&n!==members&&n!==info);
  const warning=rest.filter(n=>n.matches('.warn'));
  if(warning.length)b.top(warning);
  if(info)head.append(more(b,text($(head,'h2')),info,t('วิธีใช้','Help','帮助')));
  const requests=all(request,'button').length;
  if(members.childElementCount===1&&members.firstElementChild.matches('p')&&!$(members,'button')){
   members.classList.add('g3-empty');
   members.append(button(t('ดูผู้เล่นออนไลน์','See online players','查看在线玩家'),()=>switchTab(2)));
  }
  const switchTab=sections(b,kind,[
   [t('เพื่อน','Friends','好友'),members],
   [t('คำขอ','Requests','申请')+(requests?' ●':''),request],
   [t('ออนไลน์','Online','在线'),rest.filter(n=>!warning.includes(n))]
  ],head);
 }else if(kind==='guild'){
  if(!head)return false;
  const guild=action(stack,'guildLeave')?.closest('.card.stack');
  const mainActions=children(stack).filter(n=>n.matches('button[data-a=go]'));
  const war=mainActions.find(n=>n.matches('.card'));
  if(war){
   const caption=text($(war,'b'));
   if(caption){war.setAttribute('title',text(war));war.textContent=caption;war.className='btn sm'}
  }
  const home=mainActions.find(n=>n!==war);
  const goBack=action(head,'go');
  if(home&&goBack&&home.dataset.v===goBack.dataset.v)home.remove();
  if(war)head.append(war);
  if(home&&!goBack)head.append(home);
  if(head.firstElementChild?.matches('img,.pt'))head.firstElementChild.remove();
  const rules=all(stack,':scope > details');
  const remaining=children(stack).filter(n=>n!==head&&n!==guild&&!rules.includes(n)&&n!==home);
  const parts=[];
  if(guild){
   const leave=action(guild,'guildLeave');
   const rows=all(guild,':scope > .card.row');
   const about=$(guild,':scope > .row'),note=$(guild,':scope > p.sub');
   const h3=$(guild,':scope > h3');
   h3?.remove();
   const roster=wrap('g2-members',rows);
   const requests=children(guild).filter(n=>n!==about&&n!==leave&&n!==note);
   parts.push([t('สมาชิก','Members','成员'),[about,roster]],[t('ข้อมูลกิล','Guild','公会'),[...remaining,note,leave]]);
   if(requests.length)parts.push([text($(guild,'h3'))||t('ใบสมัคร','Applications','申请'),requests]);
  }else{
   b.book.classList.add('g3-no-guild');
   const form=action(stack,'guildCreate')?.closest('.card.stack');
   parts.push([t('อันดับกิล','Ranks','排名'),remaining.filter(n=>n!==form)]);
   if(form){
    form.classList.add('g3-create-guild');
    parts.push([t('สร้างกิล','Create','创建'),form]);
   }
  }
  for(const panel of rules){
   const search=$(panel,'#guildSearch');
   const name=guild?text($(panel,'summary')):search?t('ค้นหากิล','Search','搜索'):t('กติกา','Rules','规则');
   parts.push([name,children(panel).slice(1)]);
  }
  sections(b,kind,parts,head);
 }else return false;
 b.mount();return true;
}
function journal(main,stack,kind){
 const secret=$(stack,'.secret-journal');
 const b=sectionBook(main,kind,secret?'secret':kind);
 if(kind==='beaststory'){
  const heading=$(stack,'.beast-story-heading'),backBtn=action(stack,'beastStoryBack');
  if(!heading||!backBtn)return false;
  const name=text($(heading,'h2'));
  b.top(bar(backBtn,title(name)));
  const chapters=children(stack).filter(n=>n!==heading);
  for(const [index,part] of chapters.entries()){
   const label=text($(part,'summary,h3'))||name;
   if(part.tagName==='DETAILS')part.open=true;
   chapter(b,label,index?[part]:[wrap('g2-tale',heading,part)]);
  }
 }else{
  const gallery=$(stack,'.forest-gallery');
  if(!gallery&&!secret)return false;
  const header=menuTitle(stack);
  // Chapters added after the gallery belong with the other chapters, not in the title row.
  const covers=gallery?all(main,':scope > .story-cover'):[];
  gallery?.append(...covers);
  const extra=all(main,':scope > button');
  for(const n of extra){
   const name=text(n);n.setAttribute('aria-label',name);
   n.textContent=name.split(' · ')[0];
   n.classList.remove('full','secret-book-link');
  }
  b.top(header);
  if(extra.length)header.append(...extra);
  if(gallery){
   grid(b,text($(header,'h2')),children(gallery),'g2-covers');
   for(const n of children(stack))if(n!==gallery)b.add(text(n),n);
  }else{
   const secrets=all(stack,'.secret-journal');
   const prose=children(stack).filter(n=>!secrets.includes(n));
   const info=prose.filter(n=>n.matches('p'));
   const end=prose.filter(n=>!info.includes(n));
   sections(b,'secret',[
    [t('สถานที่','Places','地点'),[...info,...secrets]],
    [t('บทส่งท้าย','Epilogue','尾声'),end]
   ]);
  }
 }
 b.mount();return true;
}
function secondMenu(main,stack,kind,ui){
 if(['weaponbook','bestiary','statusbook'].includes(kind))return catalogs(main,stack,kind);
 if(['classes','elements','guide'].includes(kind))return manuals(main,stack,kind);
 if(['shop','forge'].includes(kind))return stores(main,stack,kind,ui);
 if(kind==='gacha'&&!$(stack,'.gacha-reveal-stage'))return summon(main,stack);
 if(['guild','friends','mail','leader'].includes(kind))return social(main,stack,kind);
 if(kind==='story'||kind==='beaststory')return journal(main,stack,kind);
 return false;
}
function secondCoupons(){
 const items=document.getElementById('couponItems'),main=items.closest('main');
 const header=$(main,'header'),packs=$(main,'#packs');
 if(!packs||!header||!main)return;
 const b=sectionBook(main,'coupons');
 const summary=$(header,'p');
 const shop=children(main).filter(n=>n!==header&&n!==packs&&!n.matches('aside,img,script'));
 const contact=$(main,'.coupon-contact');
 const parts=[
  [t('ไอเทม','Items','物品'),shop],
  [t('แพ็กคูปอง','Packs','礼包'),packs],
  [t('ติดต่อ','Contact','联系'),contact]
 ];
 main.classList.add('g2-coupons');
 header.classList.add('g2-bar');
 if(summary)summary.classList.add('g2-balance');
 sections(b,'coupons',parts,header);
 b.mount();
}
function secondPlaces(dialog,host){
 const name=text($(dialog,'#dialogTitle'));
 const area=text($(dialog,'#dialogText'));
 const columns=all(host,'.guide-column'),forests=all(host,'.forest-species-grid');
 const town=dialog.matches('.places-list')&&children(host).length>3&&children(host).every(n=>n.tagName==='BUTTON');
 if(!town&&!columns.length&&!forests.length)return false;
 dialog.classList.add('g2-map');
 if(town){
  const b=sectionBook(host,'town','town:'+name);
  grid(b,name,children(host),'g2-places');
  b.mount();
 }else if(columns.length){
  const groups=columns.map(c=>({name:text($(c,'h3')),buttons:children($(c,'.guide-list'))}));
  const key='travel:'+area;
  let current=selections.get(key)||0;
  function draw(i){
   selections.set(key,i);
   const b=sectionBook(host,'routes',key+':'+i);
   const pick=choose(groups.map(g=>g.name),i,draw);
   b.top(bar(pick,title(area)));
   grid(b,groups[i].name,groups[i].buttons,'g2-places g2-routes');
   b.mount();
  }
  draw(groups[current]?current:0);
 }else{
  const b=sectionBook(host,'entrance','door:'+name);
  const panel=forests[0].parentElement;
  const names=forests.map(g=>text(g.previousElementSibling)||name);
  const moves=all(panel,'button.forest-entry-action');
  // The walk-to action is a sibling of the preview, outside the entry panel.
  const route=$(host,':scope > button');
  if(route){route.classList.add('forest-route-action');moves.push(route)}
  for(const btn of moves){
   const old=text(btn);
   if(old.startsWith('เข้าสู่ด่าน ')&&old.endsWith(name)){
    btn.setAttribute('aria-label',old);btn.textContent=t('เข้าป่าคนเดียว','Enter solo','单人进入');
   }
  }
  const intro=children(panel).filter(n=>!moves.includes(n)&&!forests.includes(n)&&!n.matches('h4'));
  b.top(bar(...moves));
  const level=el('g2-door-level','small',area);
  const overview=wrap('g2-door',intro.shift(),level,intro);
  chapter(b,name,overview);
  forests.forEach((node,i)=>grid(b,names[i],children(node),'g2-species'));
  b.mount();
 }
 return true;
}

// Group 3 uses the actual game buttons. Keep each data-a, disabled state,
// and the original confirmation flow, even after changing pages.
function arrangeTeam(main,editor){
 const field=$(editor,'.hex-field'), tabs=$(editor,'.hex-tabs'), roster=$(editor,'.hex-roster');
 if(!field||!tabs||!roster)return false;
 const b=sectionBook(main,'formation');
 const backBtn=action(editor,'teamtab'),heading=$(editor,'h2');
 const hint=$(editor,'p'),count=$(editor,'strong');
 const rest=$(editor,':scope > button[data-a=hexTogglePet]');
 const reserves=$(editor,':scope > .row:not(.hex-tabs)');
 const instructions=$(editor,'small');
 const side=wrap('g3-lineup',count,roster);
 const actions=bar();
 if(rest)actions.append(rest);
 if(reserves){
  const name=text($(editor,'strong:last-of-type'));
  const reserveButton=button(t('ตัวสำรอง','Reserve','替补')+' · '+reserves.childElementCount,
    ()=>detailsView(b,name,[instructions,reserves]));
  // Match by UID, since two reserves may share the same name and form.
  reserves.className='g3-bench';
  for(const btn of children(reserves)){
   const pet=S.P.pets.find(p=>String(p.uid)===btn.dataset.v);
   if(!pet)continue;
   btn.setAttribute('aria-label',text(btn)+' Lv '+pet.lv);
   const art=el('g3-portrait');
   art.innerHTML=portrait(pet.sp,48,{form:pet.form});
   const label=wrap('g3-pet-title',el('','b',petName(pet)),el('','small','Lv '+pet.lv+' · HP '+pet.hp+' · MP '+pet.mp));
   btn.className='g3-reserve';
   btn.replaceChildren(art,label,el('g3-field-tag','span',t('ลงสนาม','Deploy','上阵')));
  }
  actions.append(reserveButton);
 }
 if(actions.childElementCount)side.append(actions);
 if(hint){
  const short=t('เลือกตัวละคร แล้วแตะช่องที่ต้องการ','Select a unit, then tap a hex.','选择角色，然后点击格子。');
  side.append(el('g3-hint','small',short));
  tabs.setAttribute('aria-label',text(hint));
 }
 field.style.setProperty('--lanes',$(field,'.hex-deploy').childElementCount);
 roster.dataset.units=roster.childElementCount;
 b.top(wrap('g3-formation-head',backBtn,heading,tabs));
 single(b,wrap('g3-deploy',side,field));
 b.mount();
 return true;
}

function campGroups(main,stack){
 const section=$(stack,'.camp-release'),tabs=$(stack,'.team-tools');
 if(!section||!tabs)return false;
 const groups=$(section,'.release-groups'),list=$(section,'.release-list');
 const heading=menuTitle(stack),name=$(section,'h3');
 const controls=$(section,'.release-actions');
 if(!groups&&!(list&&name&&controls))return false; // Original locked-state notice
 const b=sectionBook(main,'release',list?'release:'+text(name):'release');
 const intro=$(section,'p');
 if(groups){
  b.top(wrap('g3-release-head',heading,tabs));
  single(b,wrap('g3-release-menu',intro,groups,$(section,'small')));
 }else{
  const buttons=children(controls);
  b.top(bar(name,...buttons),intro);
  // campToggle looks up the chosen pet inside .release-list. Keep the
  // common ancestor while paging, so the current count never goes stale.
  b.stage.classList.add('release-list');
  grid(b,text(name),children(list),'g3-pets',6);
 }
 b.mount();
 return true;
}

function towerMenu(main,stack){
 const enter=action(stack,'towerConfirm'),refresh=action(stack,'towerRefresh');
 const list=$(stack,':scope > details'),head=menuTitle(stack);
 if(!enter||!refresh||!list||!head)return false; // No changes during rest or combat
 const panel=enter.closest('.card'),stats=$(panel,'h3'),art=$(main,'.activity-backdrop');
 const b=sectionBook(main,'arena');
 const alert=$(panel,'[role=alert]');
 const rows=all(list,':scope > .item');
 const view=button(t('คู่ต่อสู้','Rivals','对手'),()=>{
  const floorBook=sectionBook(main,'tower-list');
  const titleText=text($(list,'summary'));
  const close=button('‹ '+back(),()=>b.mount());
  floorBook.top(bar(close,title(titleText)));
  grid(floorBook,t('ชั้น','Floors','楼层'),rows,'g3-rivals',6);
  floorBook.mount();
 });
 head.insertBefore(view,head.lastElementChild);
 b.top(head,bar(enter,refresh));
 const banner=wrap('g3-tower-cover',art,stats);
 const instructions=wrap('g3-tower-rules',all(panel,'p:not([role=alert])'));
 const info=wrap('g3-tower',banner,instructions);
 if(alert)instructions.prepend(alert);
 single(b,info);
 b.mount();
 return true;
}

function sellMenu(main,stack){
 const list=$(stack,':scope > .lst'),tabs=$(stack,':scope > .tabs'),head=menuTitle(stack);
 if(!list||!tabs||!head)return false;
 const sections=[];
 for(const node of children(list)){
  if(node.matches('h3'))sections.push({name:text(node),title:node,items:[]});
  else if(node.matches('.item'))sections.at(-1)?.items.push(node);
  else if(node.tagName==='P'&&sections.length)sections.at(-1).empty=node;
  else return false;
 }
 if(!sections.length)return false;
 const filter=compactFilter(children(tabs));
 const key='sell-category';
 const choices=sections.map(({name,items})=>name+' · '+items.length);
 const current=Math.min(selections.get(key)??Math.max(0,sections.findIndex(g=>g.items.length)),sections.length-1);
 const category=choose(choices,current,show);
 function show(i){
  selections.set(key,i);
  const {name,items}=sections[i];
  if(!items.length){
   const b=sectionBook(main,'sell');
   b.top(head,bar(filter,category));
   single(b,wrap('g3-empty',sections[i].title,sections[i].empty));
   b.mount();
   return;
  }
  const entries=sections[i].entries??=items.map(row=>{
   const name=text($(row,'.grow b')),art=row.firstElementChild;
   const note=action(row,'sellgear')?text(action(row,'sellgear')):text($(row,'.grow small'));
   const buttons=all(row,'button');
   return {name,note,art,body:wrap('card stack g2-sale',row),buttons};
  });
  catalog(main,'shop','sell:'+i,head,[filter,category],entries,{label:name});
 }
 show(current);
 return true;
}

function thirdMenu(main,stack,kind,ui){
 if(kind==='team'&&stack.matches('.hex-editor'))return arrangeTeam(main,stack);
 if(kind==='team'&&ui.team==='releaseCamp')return campGroups(main,stack);
 if(kind==='arena')return towerMenu(main,stack);
 if(kind==='shop'&&ui.shop==='sell')return sellMenu(main,stack);
 return false;
}

// The log and the NPC quest board share one dialog, but have different actions.
// Keep the original handlers and rebuild from the game's fresh DOM on tracking changes.
function logPages(b,label,rows,count,style){
 if(rows.length<=count)b.book.classList.add('g2-single');
 for(let i=0;i<rows.length;i+=count){
  const items=rows.slice(i,i+count);
  const list=wrap('g4-list '+style,items);
  b.add((label?label+' · ':'')+(i+1)+'–'+(i+items.length)+' / '+rows.length,list,{full:true});
 }
}
function travelJournal(main,stack){
 const leave=action(stack,'taleBookBack');
 if(!leave)return false;
 const bookTitle=$(stack,':scope > h2'),intro=$(stack,':scope > p:not(.card)');
 const tabs=[
  {label:t('เรื่องราว','Stories','故事'),rows:[]},
  {label:t('ผลการเลือก','Choices','抉择'),rows:[]},
  {label:t('ข่าวลือ','Rumors','传闻'),rows:[]},
  {label:t('บทส่งท้าย','Epilogue','尾声'),rows:[]}
 ];
 // The journal groups stories, effects, follow-ups, rumors and epilogues in this order.
 // Effects and follow-ups share a tab but retain their own subtitles.
 let group=0,sub='';
 for(const n of children(stack)){
  if(n.tagName==='H3'){group++;sub=text(n);continue}
  if(n.matches('details,p.card')){
   const target=tabs[[0,1,1,2,3][group]];
   if(!target)return false;
   target.rows.push({n,sub,parts:children(n),summary:$(n,'summary'),art:$(n,'figure'),follow:$(n,'button')});
  }
 }
 const available=tabs.filter(a=>a.rows.length);
 function display(selected){
  const b=sectionBook(main,'tales','tales:'+selected.label);
  b.book.classList.add('g4-tales');
  b.top(bar(bookTitle,leave));
  if(!available.length){
   single(b,wrap('g4-empty',intro,el('','b',t('ยังไม่มีบันทึกการเดินทาง','No entries yet','尚无记录'))));
  }else{
   selections.set('tales',selected.label);
   const options=available.map(item=>{
    const btn=button(item.label+' '+item.rows.length,()=>{if(item!==selected)display(item)});
    btn.setAttribute('aria-current',String(item===selected));
    return btn;
   });
   if(options.length>1)b.top(bar(...options));
   const cards=selected.rows.map(({n,sub,parts,summary,art,follow},i)=>{
    const seq=String(i+1).padStart(2,'0');
    const details=summary?text(summary).split(' · '):[];
    const name=details[0]||selected.label+' '+seq;
    const label=details.slice(1).join(' · ')||sub;
    const note=summary?text(parts.find(part=>part.tagName==='P')):text(n);
    const open=button('',()=>{
     const body=wrap('g4-story',art,parts.filter(x=>x!==summary&&x!==follow&&x!==art));
     if(!summary){
      n.classList.remove('card');
      n.classList.add('g4-passage');
      body.append(n);
     }
     if(label)body.prepend(el('g4-kicker','small',label));
     if(intro&&selected===tabs[2])body.append(intro);
     detailsView(b,name,body,[follow].filter(Boolean));
    },summary?text(summary):note);
    open.className='g4-story-link';
    const thumb=art?art.cloneNode(false):el('g4-num','span',seq);
    let heading=summary?name:label;
    if(!summary&&selected===tabs[2])heading=options.length>1?'':selected.label;
    const copy=wrap('g4-copy',heading&&el('','b',heading),el('','span',summary&&label?label:note));
    open.append(thumb,copy,el('g4-chevron','span','›'));
    return open;
   });
   logPages(b,selected.label,cards,4,'g4-stories');
  }
  b.mount();
 }
 display(available.find(tab=>tab.label===selections.get('tales'))||available[0]||tabs[0]);
 return true;
}

function questLog(dialog,host){
 const marker=host.firstElementChild?.dataset;
 if(!marker?.logView)return false;
 const {logView:view,logCategory:category,logId:id}=marker;
 const b=sectionBook(host,'quest-log','log:'+view+':'+category+':'+id);
 const heading=$(dialog,'#dialogTitle'),banner=$(host,':scope > .quest-tracking-status');
 const links=all(host,':scope > button.quest-answer');
 const backButton=links[0];
 const captions={active:t('กำลังทำ','Active','进行中'),report:t('รอรายงาน','Ready to report','待提交'),completed:t('สำเร็จแล้ว','Completed','已完成')};
 const header=$(host,':scope > h3');
 const setHeading=label=>{heading.textContent=label;heading.title=label};
 if(view==='home'){
  const names=Object.values(captions);
  links.forEach((n,i)=>{
   const count=text(n).split(' · ').pop();
   n.className='g4-category';
   n.replaceChildren(el('g4-symbol','span',['✦','◆','✓'][i]),el('','b',names[i]),el('g4-total','span',count),el('g4-chevron','span','›'));
  });
  const hint=el('g4-hint','p',text($(dialog,'#dialogText')));
  const options=wrap('g4-categories',links);
  single(b,wrap('g4-home',banner,options,hint));
 }else if(view==='list'){
  const rows=all(host,':scope > .quest-log-row');
  if(!backButton||!header)return false;
  const short=captions[category]||text(header);
  setHeading(t('เควส','Quests','任务')+' · '+short+' '+rows.length);
  backButton.className='mp-button';
  b.top(bar(backButton,banner));
  if(!rows.length)single(b,wrap('g4-empty',$(host,':scope > p:not(.quest-tracking-status)')));
  else{
   for(const row of rows){
    const open=$(row,'.quest-answer'),track=$(row,'.quest-track');
    row.className='g4-log-row';
    row.classList.toggle('is-tracked',track?.getAttribute('aria-pressed')==='true');
    const label=text(open);
    open.className='g4-select-quest';
    open.setAttribute('aria-label',label);
    open.replaceChildren(el('','b',label),el('','small',row.dataset.questInfo));
    if(!track)open.append(el('g4-chevron','span','›'));
   }
   logPages(b,'',rows,6,'g4-quests');
  }
 }else{
  const entry=$(host,':scope > article.quest-entry');
  if(!entry||!backButton)return false;
  const titleNode=$(entry,':scope > h3'),objective=$(entry,':scope > h4');
  const steps=$(entry,':scope > ol:not(.quest-story-captions)');
  if(!titleNode||!objective||!steps)return false;
  const goal=objective.nextElementSibling,place=goal.nextElementSibling;
  const track=$(entry,':scope > .quest-track');
  const reward=steps.nextElementSibling;
  const badge=$(entry,':scope > .quest-main-badge');
  const art=$(entry,'.quest-event-scene,.quest-story-window,.quest-scene');
  const story=children(entry).filter(n=>![titleNode,objective,goal,place,track,steps,reward,badge].includes(n));
  const extra=children(host).filter(n=>n!==entry&&n!==backButton&&!n.matches('.quest-tracking-status'));
  setHeading(text(titleNode));
  backButton.className='mp-button';
  const key='log-detail:'+id;
  const tabs=[
   [t('เป้าหมาย','Objective','目标'),wrap('g4-focus',
     art&&wrap('g4-cover',art.cloneNode(true)),
     wrap('g4-side',badge,objective,goal,place,reward))],
   [t('ขั้นตอน','Steps','步骤'),wrap('g4-route',steps)],
   [t('เรื่องราว','Story','故事'),wrap('g4-narrative',story,extra)]
  ];
  const headerRow=wrap('g4-actions',backButton,track);
  b.top(headerRow);
  const body=wrap('g4-tabs',tabs.map(pair=>reading(pair[1])));
  const buttons=tabs.map(([label],i)=>button(label,()=>activate(i)));
  const strip=bar(...buttons);
  headerRow.insertBefore(strip,track||null);
  function activate(i){
   selections.set(key,i);
   buttons.forEach((btn,j)=>{
    btn.setAttribute('aria-current',String(i===j));
    body.children[j].hidden=i!==j;
   });
  }
  activate(selections.get(key)||0);
  single(b,body);
 }
 dialog.classList.add('g2-map','g4-log');
 b.book.dataset.view=view;
 b.mount();
 return true;
}

// Encounters in the forest: the place, its text and every answer come first, on one page.
// The party, the way to the boss and surrender follow on a page of their own.
// Low touch screens keep the side-by-side layout that the forest already has.
const forestWide=typeof matchMedia==='function'&&matchMedia('(orientation:landscape) and (max-height:600px) and (pointer:coarse)');
const forestStories='.secret-location,.forest-special,.forest-riddle,#worldTales,.warp-gate,.warp-arrival';
let forestBook;
function forestScene(main){
 if(forestBook&&!forestBook.book.isConnected){forestBook.destroy();forestBook=null}
 if(!forestWide||forestWide.matches||typeof S!=='object'||S.battle||$(main,'.fe-split,.fv-shop,.mp-book'))return;
 const aside=$(main,':scope > .forest-walk-layout > .forest-walk-story:not([hidden])');
 const stage=$(main,':scope > .stack > .forest-travel-stage');
 let giveUp=$(main,':scope > [data-a=surrender]');
 const host=aside||main;
 if(aside?.matches('.forest-walk-search-panel'))return forestSearch(aside);
 const box=stage&&$(stage,':scope > .card:has(>.door-g),:scope > .card:has(>.row>.door-g)');
 const root=aside?$(aside,forestStories+',.card:has(>.boss-gate-art)'):box||$(main,':scope > :is('+forestStories+')');
 if(!root||root.matches('#worldTales')&&action(root,'taleBookBack'))return;
 const place=forestParts(root);
 for(const n of all(main,':scope > p[role=status]'))place.read.unshift(n);
 const goOn=stage&&$(stage,':scope > [data-a=cont]'),listen=$(main,':scope > [data-a=taleListen]');
 const name=text($(root,'h2,h3'))||t('เหตุการณ์ในป่า','Forest event','林中事件');
 const b=forestBook=createBook(host,'zone','zone:'+name+':'+text(place.read[0]).slice(0,40));
 b.book.classList.add('mp-scene');
 let shortcuts;
 if(S.zone?.ev?.type==='village'&&$(root,'.lst'))shortcuts=forestVillage(b,root,place,listen);
 else{
  if(goOn)place.act.push(goOn);
  if(listen)place.act.push(listen);
  b.topic(name);
  if(place.title.length)b.add(name,wrap('mp-scene-title',place.title));
  if(place.art)b.add(name,sceneArt(place.art),{art:place.ratio});
  if(place.read.length)b.add(name,wrap('mp-panel mp-scene-read',place.read));
  // Without a party to show, surrender stays under the other buttons.
  if(giveUp&&!stage&&!place.team.length){place.act.push(giveUp);giveUp=null}
  if(place.act.length)b.add(name,sceneActions(place.act));
 }
 const party=t('ทีมและเส้นทาง','Party & route','队伍与路线');
 b.topic(party);
 for(const team of place.team)b.add(party,wrap('mp-panel mp-scene-team',title(text($(team,'summary'))),wrap('mp-scene-units',all(team,'.secret-status-row'))));
 const around=stage?[...children(stage).filter(n=>n!==box),...children(stage.parentElement).filter(n=>n!==stage)]:[];
 const mini=around.find(n=>n.matches('.mini')),trail=around.find(n=>n!==mini&&$(n,'.forest-trail'));
 const intro=around.filter(n=>n!==mini&&n!==trail&&!n.matches('button,.scene'));
 const buttons=around.filter(n=>n.matches('button'));
 const first=b.add(party,mini);b.add(party,trail);
 if(shortcuts&&first)shortcuts.append(jump(b,t('ทีม','Party','队伍'),first));
 if(intro.length)b.add(party,wrap('mp-panel mp-scene-about',intro));
 if(giveUp)buttons.push(giveUp);
 if(buttons.length)b.add(party,wrap('mp-scene-actions'+(buttons.length===2?' mp-abreast':''),buttons));
 b.topic();
 b.mount();
}
// Sort the original nodes of an encounter. Buttons keep their tokens and handlers.
function forestParts(root){
 const out={title:[],read:[],act:[],team:[],art:null,ratio:1.5};
 const pictures='.riddle-panel,.special-panel,.secret-panel,.tale-panel,.secret-portal,.route-banner,.boss-gate-art,.secret-scene';
 const take=(node,top)=>{
  if(node.matches('#secretEvent,.warp-gate>.card,.secret-choice-grid,.special-choices,.riddle-choices,.tale-choices')){
   for(const n of children(node))take(n,false);
   return;
  }
  if(node.matches('.secret-team'))return out.team.push(node);
  if(node.matches(pictures)&&!out.art){
   out.art=node;
   if(node.matches('.secret-portal'))out.ratio=1.05;
   else if(node.matches('.riddle-panel'))out.ratio=2;
   else if(node.matches('.special-panel'))out.ratio=2.15;
   return;
  }
  if(node.matches('button'))return out.act.push(node);
  if(node.matches('.row')&&children(node).length&&children(node).every(n=>n.matches('button')))return out.act.push(...children(node));
  if(node.matches('.chest'))return; // The picture above already shows the chest.
  if(top&&!out.read.length&&node.matches('h2,.row:has(h2),.row:has(h3),small,p.sub'))return out.title.push(node);
  out.read.push(node);
 };
 for(const n of children(root))take(n,true);
 return out;
}
function sceneArt(art){
 if(art.matches('.secret-portal'))return wrap('mp-scene-portal',art);
 const caption=$(art,'figcaption');
 const frame=wrap('mp-scene-art',art);
 if(text(caption)){frame.append(el('mp-scene-caption','span',text(caption)));caption.remove()}
 return frame;
}
function sceneActions(list){
 const choices=[],rest=[];
 for(const btn of list){
  const art=$(btn,':scope > :is(.forest-choice-art,.secret-panel,.tale-panel,.special-panel,.riddle-panel)');
  if(!art){rest.push(btn);continue}
  const picture=art.matches('.forest-choice-art')?art.firstElementChild:art;
  const label=text($(btn,':scope > strong'))||text($(art,'figcaption'))||picture?.getAttribute('aria-label')||'';
  $(picture,'figcaption')?.remove();
  const strong=$(btn,':scope > strong')||el('','strong',label);
  const thumb=el('mp-scene-thumb','span');
  art.replaceWith(thumb);thumb.append(picture);
  thumb.after(strong);
  btn.classList.remove('forest-event-choice');
  btn.classList.add('mp-scene-choice');
  choices.push(btn);
 }
 const grid=choices.length&&wrap('mp-scene-choices'+(choices.length===2?' mp-two':''),choices);
 return wrap('mp-scene-actions',grid,rest);
}
// The village sells potions, seals, items and two rare weapons: one kind per page.
function forestVillage(b,root,place,listen){
 const kinds=[t('ยา','Potions','药剂'),t('ผนึก','Seals','封印'),t('ไอเทม','Items','物品'),t('อาวุธ','Weapons','武器')];
 const groups=kinds.map(()=>[]);
 for(const row of all(root,':scope > .lst > .item')){
  const c=CON[$(row,'[data-v]')?.dataset.v]||{};
  groups[c.seal?1:c.hp||c.mp||c.rev||c.cure?0:2].push(row);
 }
 const gear=$(root,'.village-gear');
 groups[3]=all(gear,':scope > .item');
 const cont=place.act.find(n=>n.dataset.a==='cont');
 b.top(group(cont,listen));
 const shortcuts=group();
 b.top(shortcuts);
 const greet=text(root.querySelector(':scope > p'));
 groups.forEach((rows,i)=>{
  if(!rows.length)return;
  b.topic(kinds[i],{count:true});
  const note=i===0?greet:i===3?all(gear,':scope > h3,:scope > small').map(text).join(' · '):'';
  let first,lead=note&&el('mp-scene-note','p',note);
  for(const row of rows){
   const cell=b.add(kinds[i],[lead,row],{style:'mp-ware'});
   first??=cell;lead=null;
  }
  shortcuts.append(jump(b,kinds[i],first));
 });
 return shortcuts;
}
function forestSearch(aside){
 const box=$(aside,'#walkQuestSearch'),leave=$(aside,':scope > button'),heading=$(aside,':scope > h2');
 if(!box)return;
 const name=text(heading);
 const b=forestBook=createBook(aside,'zone','zone:search:'+name);
 b.book.classList.add('mp-scene');
 b.top(group(title(name),leave));
 const found=children(box).filter(n=>!n.hidden);
 b.topic(t('ร่องรอยภารกิจ','Quest clue','任务线索'));
 for(const n of found){
  if(n.matches('.quest-event'))b.add(name,eventPage(n,text($(n,':scope > h3')),text($(n,':scope > .quest-event-kicker'))),{full:true});
  else b.add(name,n.matches('button')?sceneActions([n]):card(n));
 }
 b.topic();
 b.mount();
}
forestWide&&forestWide.addEventListener?.('change',()=>{
 const main=document.querySelector('#app > main');
 if(typeof render==='function'&&main&&(forestBook?.book.isConnected||$(main,'.forest-walk-story:not([hidden]),.forest-travel-stage,[data-a=taleTalkBack]')))render();
});

function setupMenu(app){
 const main=$(app,':scope > main');
 if(!main||books.has(main))return;
 if(['zone','story'].includes(app.dataset.screen)&&(app.dataset.screen==='zone'||$(main,'#worldTales [data-a=taleTalkBack]')))return forestScene(main);
 const stack=$(main,':scope > .stack,:scope > article.beast-story');
 let kind=app.dataset.screen;
 if(!stack||main.matches('.online-combat-screen')||$(main,'.walk-battle-split,.walk-battle-panel,#combat,.hex-battle,.online-combat-screen'))return;
 const ui=typeof S==='object'?S.ui:{};
 if(kind==='team'&&ui.petView!=null)kind='pet';
 if(kind==='story'&&stack.id==='worldTales'&&travelJournal(main,stack))return;
 if(thirdMenu(main,stack,kind,ui))return;
 if(secondMenu(main,stack,kind,ui))return;
 const handler={hero:character,team:roster,pet:beast,bag,settings:options,pvp:roomEntry,world:roomEntry,camp:raid,countrywar:wars,guildwar:wars}[kind];
 if(!handler)return;
 if(kind==='team'&&!$(stack,'.team-tools')||kind==='team'&&(ui.team==='hexFormation'||ui.team==='releaseCamp'))return;
 if(['world','pvp','camp','guildwar','countrywar'].includes(kind)&&typeof compactBattleReady==='function'&&compactBattleReady(kind))return;
 if(kind==='countrywar'&&typeof COUNTRY_WAR!=='undefined'&&COUNTRY_WAR.battleOpen)return;
 const key=kind+':'+({team:ui.packFilter||'carried',hero:ui.hero||'stat',pet:ui.petView}[kind]||'');
 const b=createBook(main,kind,key);
 handler(b,stack);
 const rest=b.extras||b;
 for(const node of children(main)){
  if(node===stack)continue;
  if(node.id==='serviceSpeaker')node.classList.add('mp-speaker');
  // Scenery only decorates space that is free anyway.
  if(node.matches('.activity-backdrop')){rest.add(displayName(kind),node,{filler:true});continue}
  if(node.tagName==='DETAILS')addDetails(rest,node);
  else rest.add(text($(node,'h3'))||displayName(kind),node);
 }
 b.mount();
}


function questBoard(dialog){
 const host=$(dialog,'#dialogChoices');
 if(!host)return;
 const existing=books.get(host);
 if(existing&&host.contains(existing.book))return;
 existing?.destroy();
 dialog.classList.remove('mp-quests','g2-map','g4-log');
 dialog.classList.toggle('mp-hall',all(host,':scope > .service-art-choice').length>=4);
 if(questLog(dialog,host)||secondPlaces(dialog,host))return;
 const entries=children(host);
 const getCard=node=>node.matches('.quest-entry')?node:$(node,':scope > .quest-entry');
 if(!entries.some(getCard)||entries.some(n=>n.matches('.quest-answer')))return;
 dialog.classList.add('mp-quests');
 const name=text($(dialog,'#dialogTitle')),key='quests:'+name;
 const b=createBook(host,'quests',key);
 let index=0,hint=text($(dialog,'#dialogText'))&&el('mp-quest-hint','p',text($(dialog,'#dialogText')));
 // The latest result comes first, then the list. The instructions open the list.
 const jobs={name:t('งาน','Quests','任务'),count:true};
 b.topic(t('ผลภารกิจ','Quest result','任务结果'));
 const results=entries.filter(node=>!getCard(node));
 for(const node of results){
  const events=node.matches('.quest-event')?[node]:all(node,':scope > .quest-event');
  for(const event of events)b.add(name,eventPage(event,text($(event,':scope > h3')),text($(event,':scope > .quest-event-kicker'))),{full:true});
  if(!events.length)b.add(name,node);
 }
 // Accepting or reporting a quest shows what happened, not the page that was open before.
 if(results.length)pages.delete(key);
 b.topic(jobs.name,jobs);
 for(const node of entries){
  const cardNode=getCard(node);
  if(!cardNode)continue;
  const h=$(cardNode,':scope > h3');
  const caption=text(h)||text($(node,'summary'));
  const cmds=all(cardNode,':scope > .quest-answer:not([hidden])');
  const cmd=cmds.length===1?cmds[0]:null;
  let detail;
  const btn=button('',()=>{
   if(!detail)detail=questEntry(host,cardNode,caption,cmd,b);
   detail.mount();
  },caption);
  btn.classList.add('mp-quest-link');
  const n=el('mp-quest-number','span',String(++index).padStart(2,'0'));
  const info=el('mp-quest-name');
  info.append(el('','b',caption),el('','small',text(cmd)||text($(node,'summary'))||t('เลือกคำตอบ','Choose','选择')));
  btn.append(n,info,el('','span','›'));
  btn.classList.toggle('mp-available',!!cmd&&!cmd.disabled);
  b.add(caption,[hint,btn]);
  hint=null;
 }
 b.mount();
}
// One event is one page: the picture, then its text, terms, rewards and buttons.
function eventPage(event,heading,note=''){
 const scene=$(event,':scope > .quest-event-scene');
 const parts=children(event).filter(n=>n!==scene&&!n.matches('.quest-event-kicker,h3'));
 fitScene(scene);
 const page=wrap('quest-event mp-story mp-choice',scene,wrap('mp-choice-copy',wrap('mp-choice-head',title(heading),note&&el('','small',note)),parts));
 page.dataset.questEvent=event.dataset.questEvent||'';
 return page;
}
// Pictures keep their own proportions at whatever height the page can spare.
function fitScene(scene){
 if(!scene)return;
 const [w,h=1]=(scene.style.aspectRatio||(scene.matches('.quest-event-grid')?'1/1':'16/9')).split('/').map(Number);
 scene.style.setProperty('--ratio',(w/h||1).toFixed(3));
}
function questEntry(host,article,name,cmd,parent){
 const b=createBook(host,'entry','entry:'+name);
 b.top(group(button('‹ '+t('รายการ','List','列表'),()=>parent.mount()),cmd));
 const label=t('เป้าหมาย','Objective','目标');
 const offers=all(article,':scope > .quest-event-choice');
 const told=all(article,':scope > .quest-event-stack > .quest-event,:scope > .quest-event:not(.quest-event-choice)');
 all(article,'.quest-event-scene').forEach(fitScene);
 // The goal and what the giver says about it.
 b.topic(label);
 b.add(label,card($(article,':scope > .quest-main-badge'),title(name),told[0]&&$(told[0],'.quest-event-scene'),told[0]&&$(told[0],'.quest-event-next')),{style:'mp-intro'});
 for(const event of told){
  const parts=children(event).filter(n=>!n.matches('.quest-event-kicker,h3'));
  if(parts.length)b.add(label,wrap('quest-event mp-story mp-told',parts));
 }
 // Then the steps with their reward, sharing the first page when there is room.
 const steps=t('ขั้นตอนและรางวัล','Steps & reward','步骤与奖励');
 b.topic(steps,{join:true});
 const rank=n=>({OL:0,P:1,DETAILS:3}[n.tagName]??2);
 for(const item of children(article).sort((x,y)=>rank(x)-rank(y))){
  if(item.matches('h3,.quest-event-stack,.quest-event'))continue;
  if(item.tagName==='DETAILS')addDetails(b,item);
  else if(item.tagName==='OL')b.add(steps,card(item),{style:'mp-steps'});
  else if(!item.hidden)b.add(steps,card(item));
 }
 // One page per answer: its picture, consequences, cost and the button that chooses it.
 offers.forEach((offer,i)=>{
  const choice=t('ทางเลือก '+(i+1),'Choice '+(i+1),'选择 '+(i+1));
  b.topic(choice);
  b.add(choice,eventPage(offer,choice+' / '+offers.length),{full:true});
 });
 b.topic();
 return b;
}
function setupColosseum(form){
 const entry=form.parentNode;
 const rank=$(form,'.rank-profile'),modes=$(form,'.mode-picker'),demo=$(form,'#demo-profile');
 if(!modes||!rank)return;
 const b=createBook(form,'colo','colo');
 const label=displayName('colo'),rooms=t('ห้องต่อสู้','Room','房间');
 const rules=$(entry,'#open-rules'),ladder=$(entry,'.rank-ladder');
 b.top(modes);
 const ranked=$(form,'#rank-entry'),publicRooms=$(form,'#public-rooms'),privateRoom=$(form,'#create-private'),join=$(form,'.join'),practice=$(form,'#practice');
 // Entering a room is one page. Ranked play, the current shield and all nine ranks are the other.
 b.topic(rooms);
 if(demo)b.add(label,demo);
 b.add(rooms,publicRooms);
 b.add(rooms,wrap('mp-panel mp-create',privateRoom,join));
 b.add(label,practice);
 b.topic(t('จัดอันดับ','Ranked','排位'));
 b.add(t('จัดอันดับ','Ranked','排位'),ranked);
 b.add(label,rank);
 if(rules){rules.type='button';b.add(label,rules)}
 if(ladder){
  b.add(text($(ladder,'h2')),ladder);
  // The module that fills the ladder may finish after DOMContentLoaded.
  const list=$(ladder,'ol');
  if(list&&!list.childElementCount)new MutationObserver((_,watcher)=>{watcher.disconnect();b.request()}).observe(list,{childList:true});
 }
 b.topic();
 for(const node of children(form))b.add(label,node);
 const lobby=document.getElementById('lobby');
 lobby.classList.add('mp-lobby');
 b.mount();
 const sync=new MutationObserver(b.request);
 for(const target of [form,entry,lobby])sync.observe(target,{attributes:true,attributeFilter:['hidden']});
 sync.observe(b.stage,{childList:true,subtree:true,characterData:true});
 form.addEventListener('change',b.request);
 form.addEventListener('invalid',e=>{
  const item=b.items.find(it=>it.cell.contains(e.target));if(item)b.show(item.page)
 },true);
}
function watch(){
 const app=document.getElementById('app'),dialog=document.getElementById('townDialog'),form=document.getElementById('entry-form');
 if(app){
  let previous;
  const update=()=>{
   const main=$(app,':scope > main');
   if(previous&&previous!==main)books.get(previous)?.destroy();
   previous=main;
   setupMenu(app);
  };
  new MutationObserver(update).observe(app,{childList:true});
  update();
 }
 if(dialog){
  const host=$(dialog,'#dialogChoices');
  if(host){
   const update=()=>{
    if(dialog.open)questBoard(dialog);
    else if(!$(host,':scope > .mp-book'))dialog.classList.remove('mp-quests');
   };
   const observer=new MutationObserver(update);
   observer.observe(dialog,{attributes:true,attributeFilter:['open']});
   observer.observe(host,{childList:true});
   update();
  }
 }
 if(form)setupColosseum(form);
 if(document.getElementById('couponItems'))secondCoupons();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',watch,{once:true});
else watch();
})();
