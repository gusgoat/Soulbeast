// Shared by the walk settings, both hex battle pages and the skill renderer.
// Keep this preference independent of the 3D overworld's render budget.
(() => {
  if (typeof window==='undefined' || typeof document==='undefined' || window.BattleGraphics) return;
  const key = 'soulbeast-battle-graphics-v1';
  const profiles = [
    {idle:20, busy:15, particles:1, board:1, smoothing:'low'},
    {idle:30, busy:24, particles:0, board:2, smoothing:'low'},
    {idle:45, busy:30, particles:2, board:2.5, smoothing:'medium'},
    {idle:60, busy:60, particles:3, board:3, smoothing:'high'}
  ];
  const valid = n => Number.isInteger(n) && n >= 1 && n <= profiles.length;
  function get(k) { try { return localStorage.getItem(k); } catch { return null; } }
  const read = () => {const n=Number(get(key));return valid(n) ? n : 2;};
  let level = read();
  const dpr = () => window.devicePixelRatio || 1;
  const active = () => profiles[level - 1];
  function sprite(px, source) {
    // Never stretch a low resolution sheet into an artificial HD atlas.
    if (level === 4) return source;
    const density = level === 1 ? Math.min(1.25, dpr()) :
      level === 3 ? Math.max(2, dpr() * 1.35) : dpr() * 1.15;
    return Math.max(1, Math.min(source, Math.ceil(px * density)));
  }
  function particles(normalCap, width=1, height=1) {
    const limit = active().particles || normalCap;
    const ratio = Math.min(dpr(), limit);
    // Bound the memory used by a single oversized burst on high-DPI devices.
    return level <= 2 ? ratio : Math.min(ratio, Math.sqrt(2400000 / Math.max(1,width*height)));
  }
  function board(scale, normalCap=2) {
    const boost = level === 4 ? 1.5 : level === 3 ? 1.25 : 1;
    return Math.min(level===2 ? normalCap : active().board, Math.max(1, scale * dpr() * boost));
  }
  function idleRate(acting,crowded) {
    if(crowded && level<=2) return level===1 ? (acting?10:15) : (acting?12:18);
    return acting ? active().busy : active().idle;
  }
  const labels = {
    th:['กราฟิกการต่อสู้','ประหยัด','ปกติ','สูง','สูงสุด',
      'ลดภาระเครื่องและประหยัดแบตเตอรี่','สมดุลระหว่างความคมชัดและความลื่นไหล',
      'เพิ่มความละเอียดเอฟเฟกต์และความลื่นไหลของท่ายืน',
      'ใช้ภาพตัวละครเต็มความละเอียดต้นฉบับและเอฟเฟกต์ละเอียดที่สุด อาจใช้แบตเตอรี่มากขึ้น',
      'ปิด','ปรับได้ทันทีระหว่างต่อสู้ เวลาในเกมยังเดินอยู่','บันทึกในเครื่องนี้แล้ว','ใช้ได้เฉพาะหน้านี้'],
    en:['Battle graphics','Low','Normal','High','Ultra',
      'Use less power and reduce rendering load.','Balance clarity and performance.',
      'Sharper effects and smoother idle motion.','Full source sprites and the most detailed effects. Uses more power.',
      'Close','Changes apply immediately. Battle timers keep running.','Saved on this device','Applies to this page only'],
    'zh-CN':['战斗画质','节能','标准','高','极高',
      '降低渲染负载，节省电量。','平衡画质与流畅度。','提升特效清晰度和待机动作流畅度。',
      '使用原始分辨率的角色图像和最高画质的特效，耗电量可能增加。','关闭','立即生效，战斗计时不会暂停。','已保存到此设备','仅在当前页面生效']
  };
  const words = () => labels[get('sealbeast_language_v1') || get('soulbeast_supabase_test_language_v1')] || labels.th;
  function choices() {
    const t = words();
    return '<div class="sb-quality" translate="no"><div class="sb-levels" role="group" aria-label="'+t[0]+'">'+
      profiles.map((p,i)=>'<button type="button" data-sb-level="'+(i+1)+'" aria-pressed="'+(level===i+1)+'">'+t[i+1]+'</button>').join('')+
      '</div><p class="sb-description" aria-live="polite">'+t[level+4]+'</p><small class="sb-saved" role="status"></small></div>';
  }
  function settingsHTML() {
    return '<section class="card stack" translate="no"><h3>'+words()[0]+'</h3>'+choices()+'</section>';
  }
  function refresh(message='') {
    const t = words();
    document.documentElement.dataset.battleQuality = String(level);
    document.querySelectorAll('.sb-quality').forEach(root=>{
      root.querySelectorAll('[data-sb-level]').forEach(b=>{
        b.setAttribute('aria-pressed',String(Number(b.dataset.sbLevel)===level));
      });
      root.querySelector('.sb-description').textContent=t[level+4];
      root.querySelector('.sb-saved').textContent=message;
    });
    const open=document.getElementById('sb-quality-open');
    if(open)open.title=t[0]+' · '+t[level];
  }
  function select(n) {
    if (!valid(n)) return;
    level=n;
    try { localStorage.setItem(key,String(level)); } catch {}
    refresh(words()[get(key)===String(n)?11:12]);
  }
  window.addEventListener('storage', e=>{
    if(e.key===key || e.key===null){ level=read();refresh(); }
  });
  window.addEventListener('pageshow',e=>{if(e.persisted){level=read();refresh();}});
  document.addEventListener('click',e=>{
    const choice=e.target.closest?.('.sb-quality [data-sb-level]');
    if(choice)select(Number(choice.dataset.sbLevel));
  });
  function mount() {
    const sound=document.getElementById('labSound');
    const field=document.querySelector('main > .field #board')?.parentElement;
    if (document.getElementById('combat') && (sound || field) && !document.getElementById('sb-quality-open')) {
      const t=words();
      const open=document.createElement('button');
      open.id='sb-quality-open';
      open.type='button';
      open.setAttribute('aria-label',t[0]);
      open.setAttribute('aria-haspopup','dialog');
      open.innerHTML='<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5"/><path stroke-width="3.5" d="M12 1v4m0 14v4M1 12h4m14 0h4M4.2 4.2 7 7m10 10 2.8 2.8M4.2 19.8 7 17M17 7l2.8-2.8"/></svg>';
      if(sound) {
        const rotate=document.getElementById('rotateAim');
        if(rotate) sound.before(rotate);
        sound.before(open);
      }
      else field.append(open);
      const dialog=document.createElement('dialog');
      dialog.id='sb-quality-dialog';
      dialog.setAttribute('aria-labelledby','sb-quality-title');
      dialog.setAttribute('translate','no');
      dialog.innerHTML='<div><strong id="sb-quality-title">'+t[0]+'</strong><button type="button" aria-label="'+t[9]+'">×</button></div>'+choices()+'<footer>'+t[10]+'</footer>';
      document.body.append(dialog);
      dialog.querySelector('button').onclick=()=>dialog.close();
      dialog.addEventListener('click',e=>{
        const r=dialog.getBoundingClientRect();
        if(e.target===dialog&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))dialog.close();
      });
      open.onclick=()=>{
        refresh();
        dialog.showModal();
        dialog.querySelector('[aria-pressed=true]').focus({preventScroll:true});
      };
    }
    refresh();
  }
  window.BattleGraphics=Object.freeze({active,sprite,particles,board,idleRate,settingsHTML,level:()=>level});
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});
  else mount();
})();

if(typeof document!=='undefined'){const style=document.createElement('style');style.textContent="#labNav>#sb-quality-open,.field>#sb-quality-open,#sb-quality-dialog>div:first-child button {\n  display:grid;place-items:center;flex:0 0 auto;width:34px;height:34px;\n  min-height:0;min-width:0;padding:0;border-radius:50%;box-sizing:border-box;\n  border:1px solid #ac8c54;background:radial-gradient(circle at 40% 20%,#305766,#102534 78%);\n  box-shadow:inset 0 0 0 2px #0b1923;color:#ffe4a6;font:24px/1 system-ui;cursor:pointer\n}\n#labNav>#labTitle{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n#labNav>#labSound{flex:none;white-space:nowrap}\n#labNav>#sb-quality-open{margin-left:auto;width:38px;height:38px}\n#sb-quality-open svg{pointer-events:none}\n.field>#sb-quality-open{position:absolute;inset:5px auto auto 6px;z-index:4}\n#sb-quality-dialog {\n  width:min(390px,94vw);box-sizing:border-box;max-height:90dvh;overflow:auto;\n  position:fixed;inset:0;margin:auto;padding:16px;color:#fff0c9;\n  font:15px/1.5 system-ui,sans-serif;\n  background:radial-gradient(ellipse at 50% -50%,#305967,transparent 74%),#0c1f2b;\n  border:1px solid #e1bb72;border-radius:15px;box-shadow:inset 0 0 0 4px #091721,inset 0 0 0 5px #6a583c,0 10px 32px #0007\n}\n#sb-quality-dialog::backdrop{background:#02091394}\n#sb-quality-dialog>div:first-child{display:flex;align-items:center;justify-content:space-between;margin-bottom:14px}\n#sb-quality-title{font-size:18px;color:#ffe5a2}\n.sb-quality .sb-levels{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px}\n.sb-quality .sb-levels>button[data-sb-level]{\n  position:relative;width:100%;min-width:0;min-height:48px;padding:3px 1px;\n  border-radius:8px;border:1px solid #65818d;color:#d7e6ea;\n  background:linear-gradient(#243f50,#122532);font:600 clamp(11px,3.4vw,14px)/1.4 system-ui,sans-serif;\n  box-shadow:none;text-shadow:none;cursor:pointer\n}\n.sb-quality .sb-levels>button[data-sb-level][aria-pressed=true]{\n  background:linear-gradient(#ffe7ae,#cea05b);border-color:#ffe8b0;color:#2c1b09;\n  box-shadow:inset 0 0 0 2px #956a32\n}\n.sb-quality .sb-levels>button:focus-visible{outline:2px solid #8dfff4;outline-offset:2px}\n.sb-quality .sb-description{color:#e0edf1;font-size:14px;line-height:1.5;margin:12px 0 4px;min-height:3em}\n.sb-quality .sb-saved:not(:empty){display:block;color:#99e6cb;font-size:12px}\n#sb-quality-dialog footer{border-top:1px solid #93754380;margin-top:10px;padding-top:9px;font-size:12px;color:#b7cbd3}\n";document.head.append(style);}
(function(g){'use strict';
const storage=g.localStorage;
const KEY='soulbeast-country-graphics-v1',SCHEMA='soulbeast-country-graphics-schema-v2',CHANGE='walk-graphics-changed';
const levels=Object.freeze([{"name":"ประหยัดสุด","description":"ประหยัดสุด · อสูร 3D พร้อมกันสูงสุด 1 ตัว · เป้าหมาย 20 FPS","scale":0.75,"pixels":500000,"frameMs":50,"fps":20,"effects":0,"beastBudget":1,"beastInterval":0.16},{"name":"ประหยัด","description":"ประหยัด · อสูร 3D พร้อมกันสูงสุด 2 ตัว · เป้าหมาย 25 FPS","scale":1,"pixels":700000,"frameMs":40,"fps":25,"effects":0,"beastBudget":2,"beastInterval":0.125},{"name":"ค่อนข้างประหยัด","description":"ค่อนข้างประหยัด · อสูร 3D พร้อมกันสูงสุด 3 ตัว · เป้าหมาย 30 FPS","scale":1.3,"pixels":700000,"frameMs":32,"fps":30,"effects":1,"beastBudget":3,"beastInterval":0.1},{"name":"สมดุล","description":"สมดุล · อสูร 3D พร้อมกันสูงสุด 3 ตัว · เป้าหมาย 30 FPS","scale":1.5,"pixels":900000,"frameMs":32,"fps":30,"effects":1,"beastBudget":3,"beastInterval":0.1},{"name":"สูง","description":"สูง · อสูร 3D พร้อมกันสูงสุด 4 ตัว · เป้าหมาย 30 FPS","scale":2,"pixels":1600000,"frameMs":32,"fps":30,"effects":1,"beastBudget":4,"beastInterval":0.083},{"name":"สูงสุด","description":"สูงสุด · อสูร 3D พร้อมกันสูงสุด 4 ตัว · เป้าหมาย 60 FPS","scale":2.5,"pixels":2400000,"frameMs":16,"fps":60,"effects":2,"beastBudget":4,"beastInterval":0.067}].map(Object.freeze));
const valid=level=>Number.isInteger(level)&&level>=1&&level<=levels.length;
function read(){let saved;try{saved=Number(storage.getItem(KEY));if(storage.getItem(SCHEMA)!=='2'){if(saved>=1&&saved<=4)saved=[0,2,4,5,6][saved];if(valid(saved))storage.setItem(KEY,String(saved));storage.setItem(SCHEMA,'2');}}catch{}return valid(saved)?saved:(g.matchMedia?.('(pointer: coarse)').matches?4:6);}
function write(level){if(!valid(level))return read();try{storage.setItem(KEY,String(level));storage.setItem(SCHEMA,'2');}catch{return read();}g.dispatchEvent(new Event(CHANGE));return level;}
function active(){return levels[read()-1];}
function settingsHTML(){const level=read(),setting=levels[level-1];return '<section class="card stack" aria-labelledby="walkGraphicsTitle"><h3 id="walkGraphicsTitle">กราฟิกฉากประเทศและอสูร 3D</h3><label class="row" for="walkGraphicsLevel"><span class="grow">ระดับกราฟิก</span><output id="walkGraphicsValue" for="walkGraphicsLevel">'+level+' · '+setting.name+'</output></label><input id="walkGraphicsLevel" type="range" min="1" max="6" step="1" value="'+level+'" aria-valuetext="'+level+' · '+setting.name+'" aria-describedby="walkGraphicsDescription"><div class="row" aria-hidden="true"><small class="grow">1 · ประหยัดสุด</small><small>6 · สูงสุด</small></div><p id="walkGraphicsDescription">'+setting.description+'</p><small>ใช้ทันทีและจดจำไว้ในเบราว์เซอร์เครื่องนี้</small></section>'+(g.BattleGraphics?.settingsHTML()||'');}
if(g.document)g.document.addEventListener('input',event=>{const slider=event.target;if(slider.id!=='walkGraphicsLevel')return;const level=write(Number(slider.value)),setting=levels[level-1],label=level+' · '+setting.name;slider.value=level;slider.setAttribute('aria-valuetext',label);const value=g.document.getElementById('walkGraphicsValue'),description=g.document.getElementById('walkGraphicsDescription');if(value)value.textContent=label;if(description)description.textContent=setting.description;});
g.WalkGraphics=Object.freeze({KEY,SCHEMA,CHANGE,levels,read,write,active,settingsHTML});
})(typeof window==='undefined'?globalThis:window);
