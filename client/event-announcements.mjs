// Presentation only. The authoritative activity service supplies publish() events.
// Never infer a boss spawn from a device clock or create an activity here.
const phases = { active: 0, expired: 1, defeated: 2 };
const countries = { blue: 'เหมันตคีรี', green: 'พนาสมุทร', red: 'อัคนีบรรพต' };
export function normalizeAnnouncement(value) {
 if (!value || !/^[\w-]{1,100}$/.test(value.id || '') || !Object.hasOwn(phases, value.status)) return null;
 const end = Number(value.end);
 if (!Number.isFinite(end) || end <= 0) return null;
 return { id: value.id, status: value.status === 'active' && !value.serverManaged && end <= Date.now() ? 'expired' : value.status,
  end, serverManaged: value.serverManaged===true, country: Object.hasOwn(countries,value.country) ? value.country : null,
  name: String(value.name || 'บอสอาณาจักร').slice(0, 80),
  species: /^[a-z][a-z0-9_-]{0,59}$/.test(value.species||'') ? value.species : null,
  level: Math.max(1, Math.min(999, Number(value.level) || 1)),
  location: String(value.location || '').slice(0, 120),
  winner: String(value.winner || '').slice(0, 80) };
}
export function newerAnnouncement(previous, next) {
 if (!previous) return true;
 if (previous.id === next.id) return phases[next.status] >= phases[previous.status];
 return next.end > previous.end;
}
const asset = name => new URL('../assets/' + name, import.meta.url).href;
// Profile art from the beast menu (atlasFace / mistPortrait). Numeric values
// index its 4 x 4 atlas in row-major order. Never use map or motion sprites.
const bossProfiles = {
 "qilin": "assets/media/f52f778aef5eaa0b132732a2.webp",
 "unicorn": "assets/media/753e705ed4fa81d696da5c89.webp",
 "pegasus": "assets/media/e41600f77497fb2ff95ae313.webp",
 "erawan": "assets/media/f96e518e78a1b5589f007485.webp",
 "baihu": "assets/media/cf6ac6efb738d271f91db73d.webp",
 "lamassu": "assets/media/0d9d292549eab4b3c3a69477.webp",
 "fenrir": "assets/media/958ea09c91f58c6a5fb56477.webp",
 "kraken": "assets/media/2f813cea18302c90647107e4.webp",
 "phoenix": "assets/media/f9fac85ae3e5cb34ce505614.webp",
 "garuda": "assets/media/ca34639e25d56fdf43dacedb.webp",
 "lunar_stag": "assets/media/4b0a2196167c8ed764adbcbe.webp",
 "thorn_queen": "assets/media/0eb5fdd83f1f6243cde572a5.webp",
 "mist_serpent": "assets/media/c19c317808811f4c7dbf0da2.webp",
 "crow_emperor": "assets/media/7e072f0e64cd160e21c337f5.webp",
 "sand_colossus": "assets/media/2c16ac22fe502a09609ecb88.webp",
 "scorpion_pharaoh": "assets/media/14223d5f6936da182382d6ef.webp",
 "storm_wyvern": "assets/media/03dfce2222898d89a486de11.webp",
 "frost_lich": "assets/media/7fb6bb38aeca3da2ad55807c.webp",
 "fallen_seraph": "assets/media/c0f2a25d9a2841b900d41bc9.webp",
 "sun_devourer": "assets/media/a32799c94f8c7ea4c1876fc1.webp",
 "vampire_queen": "assets/media/5285257e210501529040eae3.webp",
 "abyss_emperor": "assets/media/c175dddb0800084a19e3deac.webp",
 "jade_moon_hare": 0,
 "tempest_lynx": 1,
 "bloom_jade_mare": 2,
 "obsidian_scarab": 3,
 "aurora_whale": 4,
 "ember_jackal": 5,
 "prism_owl": 6,
 "dusk_panther": 7,
 "primordial_ouroboros": 8,
 "dawn_valkyrie": 9,
 "astral_dragon": 10,
 "cosmic_tortoise": 11,
 "solar_sovereign": 12,
 "infinite_sea_serpent": 13,
 "void_phoenix": 14,
 "eclipse_wolf": 15,
 "legend2_aegis_dragon": "assets/beasts/eclipse-v2/legend2_aegis_dragon.webp",
 "legend2_tricephalos": "assets/beasts/eclipse-v2/legend2_tricephalos.webp",
 "legend2_aurorion": "assets/beasts/eclipse-v2/legend2_aurorion.webp",
 "legend2_abyssarch": "assets/beasts/eclipse-v2/legend2_abyssarch.webp",
 "legend2_selestia": "assets/beasts/eclipse-v2/legend2_selestia.webp",
 "legend2_aerelion": "assets/beasts/eclipse-v2/legend2_aerelion.webp",
 "legend2_myriapod": "assets/beasts/eclipse-v2/legend2_myriapod.webp",
 "legend2_yggwarden": "assets/beasts/eclipse-v2/legend2_yggwarden.webp",
 "tide-dragon-lancer": "https://zycmmtvubzyxduxqpuzl.supabase.co/storage/v1/object/public/soulbeast-game-assets/hex-trial/f80631010ac003dc6be6227b12b7d59c6da2980453d53c1a722226bba1c2bfd5.webp",
 "emerald-gorgon": "https://zycmmtvubzyxduxqpuzl.supabase.co/storage/v1/object/public/soulbeast-game-assets/hex-trial/a90d7f17b52080a929fcc280db3294252b2a834316e73fb3e7bdb0029308923f.webp",
 "solar_pentadrake": "assets/beasts/solar/solar_pentadrake.webp",
 "solar_mortivar": "assets/beasts/solar/solar_mortivar.webp",
 "solar_aureolith": "assets/beasts/solar/solar_aureolith.webp",
 "solar_heliotheon": "assets/beasts/solar/solar_heliotheon.webp",
 "solar_ferroth": "assets/beasts/solar/solar_ferroth.webp",
 "solar_cryostag": "assets/beasts/solar/solar_cryostag.webp",
 "solar_raijaku": "assets/beasts/solar/solar_raijaku.webp",
 "solar_thalassyr": "assets/beasts/solar/solar_thalassyr.webp",
 "fel-axe-drake": "https://zycmmtvubzyxduxqpuzl.supabase.co/storage/v1/object/public/soulbeast-game-assets/hex-trial/156e319781902a73a2c9f0848bf3d313df6a04b6f226e7b1aeda841826ad3c9b.webp",
 "violet-dread-rider": "https://zycmmtvubzyxduxqpuzl.supabase.co/storage/v1/object/public/soulbeast-game-assets/hex-trial/0c55948e13779c4d2d964368c2bde7c4ac68eab86ea36f0e7d99f2826685c2ba.webp",
 "crimson-wing-demon": "https://zycmmtvubzyxduxqpuzl.supabase.co/storage/v1/object/public/soulbeast-game-assets/hex-trial/a3d0ee7c0066b79d87efdd0256023212c2730cac170f93f7d461149b588fe0ec.webp",
 "golden-staff-monkey": "https://zycmmtvubzyxduxqpuzl.supabase.co/storage/v1/object/public/soulbeast-game-assets/hex-trial/21d9bc42078fac4b95589d50dad0186791ba72f1c2780bc715ff430c49eb9e7e.webp"
};
function visible(el) {
 if (!el || !el.getClientRects().length) return false;
 for (let node = el; node?.nodeType === 1; node = node.parentElement) {
  const css = getComputedStyle(node);
  if (node.hidden || css.display === 'none' || css.visibility === 'hidden') return false;
 }
 return true;
}
export function mountAnnouncements() {
 if (window.SoulbeastAnnouncements) return window.SoulbeastAnnouncements;
 // The outer scene owns notifications; HUD/menu frames must not duplicate them.
 if (parent !== window) return null;
 const walkingPage = /\/tools\/(?:town|hemant)-walk-demo\/index\.html$/.test(location.pathname);
 const context = (() => { try { return JSON.parse(sessionStorage.getItem('soulbeast-online-walk-v1') || '{}'); } catch { return {}; } })();
 const scope = [context.owner, context.code, context.environment].map(v => String(v || '')).join(':');
 const key = 'soulbeast-event-announcement-v1:' + scope;
 let pending = null, acknowledged = '', manual = false, previousFocus = null, full = false, timer, scheduled = false, content = '';
 try { const stored = JSON.parse(sessionStorage.getItem(key) || '{}'); pending = normalizeAnnouncement(stored.pending); acknowledged = stored.acknowledged || ''; } catch {}
 const host = document.createElement('div'); host.id = 'eventAnnouncements';
 const shadow = host.attachShadow({ mode: 'open' });
 shadow.innerHTML = `<style>
 :host{position:relative;z-index:10025;font-family:Tahoma,sans-serif;color:#ffe9af}
 [hidden]{display:none!important}button{font:inherit;color:inherit;cursor:pointer;border:1px solid #d2ae59;border-radius:12px;background:linear-gradient(#244b56,#092832);padding:10px 16px;min-height:44px}button:focus-visible{outline:3px solid #fff}
 .compact{position:fixed;top:calc(env(safe-area-inset-top,0px) + 100px);left:10px;right:10px;max-width:520px;margin:auto;display:flex;gap:8px;align-items:center;border:1px solid #d2ae59;border-radius:12px;background:#08232ff2;padding:5px 8px;box-shadow:0 4px 14px #0008;font-size:13px}
 .compact .details{flex:1;text-align:left;border:0;background:none;padding:5px;line-height:1.5}.close{padding:5px 12px;font-size:22px}
 .shade{position:fixed;inset:0;background:#0009;display:grid;place-items:center;padding:16px;box-sizing:border-box}
 .card{box-sizing:border-box;position:relative;width:min(440px,100%);max-height:calc(100dvh - 32px);overflow:auto;padding:26px 22px;border:2px solid #d2ae59;border-radius:18px;background:radial-gradient(ellipse at top,#194b58,#061923 80%);box-shadow:0 0 0 4px #132d37,0 15px 50px #000b;text-align:center}
 .boss-portrait{display:block;width:min(164px,48vw);aspect-ratio:1;overflow:hidden;margin:0 auto 10px;border:1px solid #a8844d;border-radius:12px;background:#091d2a}.boss-portrait img{display:block;width:100%;height:100%;object-fit:contain}
 .boss-portrait img.atlas{width:400%;height:400%;object-fit:fill}
 .compact .boss-portrait{width:44px;flex:none;margin:0;border-radius:8px}.logo{width:190px;max-width:70%;height:auto}.card h2{font-size:25px;margin:16px 0}.card p{line-height:1.7}.flag{width:48px;height:34px;object-fit:contain;vertical-align:middle;margin-right:8px}.card .close{position:absolute;right:8px;top:8px}.continue{width:100%;margin-top:12px}
 @media (orientation:landscape) and (max-height:640px){
  .shade{
   grid-template: minmax(0,1fr) / minmax(0,1fr);
   padding:max(10px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) max(10px,env(safe-area-inset-bottom)) max(12px,env(safe-area-inset-left));
  }
  .card{
   --gap:clamp(6px,2.6dvh,12px);
   width:min(630px,100%);max-height:100%;padding:clamp(10px,4dvh,22px) clamp(12px,3vw,24px);
   display:grid;grid-template-columns:minmax(0,34fr) minmax(0,66fr);grid-template-rows:repeat(5,auto);
   gap:var(--gap) clamp(20px,5vw,40px);align-items:center;
   font-size:clamp(14px,2.5vw,17px);line-height:1.35;
   background:radial-gradient(ellipse at 18% 14%,#215564,transparent 55%),linear-gradient(135deg,#0c303b,#061923 88%);
  }
  .card:focus{outline:1px solid #ffe3a4;outline-offset:-3px}
  .card::before{content:"";position:absolute;left:calc(34% + 10px);top:7%;bottom:7%;width:1px;background:linear-gradient(transparent,#ecbd6d99 25% 75%,transparent)}
  .card .close{top:5px;right:5px;width:44px;min-height:44px;padding:0;z-index:1}
  .card .logo{grid-area:1/1;justify-self:center;width:100%;max-width:190px;max-height:clamp(36px,14dvh,58px);object-fit:contain}
  .card .boss-portrait{
   grid-area:2/1/-1;place-self:center;width:min(94%,46dvh,174px);margin:0;
   box-shadow:0 0 0 3px #071f2a,0 0 0 4px #d6b77680,0 5px 14px #0006;
  }
  .card:has(.boss-portrait[hidden]) .logo{grid-row:1/-1}
  .card h2,.card p,.card .continue{grid-column:2;margin:0;min-width:0;overflow-wrap:anywhere;text-wrap:balance}
  .card h2{grid-row:1;font-size:clamp(18px,3.3vw,24px);line-height:1.3;margin-right:38px;text-align:left;color:#ffdf95;text-shadow:0 2px 4px #0009}
  .card p{line-height:1.35;text-align:left}
  .card .country{grid-row:2;margin-right:38px;display:flex;align-items:center;font-size:.94em;color:#f8dca1}
  .card .flag{width:clamp(32px,12dvh,44px);height:clamp(22px,8dvh,31px)}
  .card .description{grid-row:3;font-weight:bold;color:#fff2cf;font-size:1.12em}
  .card .location{grid-row:4;color:#bad8dc;font-size:.93em}
  .card:has(.location:empty) h2{font-size:clamp(17px,3vw,21px)}
  .card:has(.location:empty) .description{font-size:1em}
  .card p:empty{display:none}
  .card .continue{grid-row:5;font-weight:bold;min-height:44px;padding:7px 12px;box-shadow:inset 0 1px #fff2,0 3px 7px #0004}
 }
 @media (orientation:landscape) and (max-height:267px){
  .card{--gap:4px;font-size:14px;padding-block:8px}
  .card h2{font-size:17px}
  .card .logo{max-height:32px}
  .card .boss-portrait{width:min(90%,43dvh)}
 }
 @media(prefers-reduced-motion:no-preference){.card{animation:appear .15s ease-out}@keyframes appear{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:translateY(0)}}}
 </style><aside class="compact" hidden aria-label="ประกาศกิจกรรม"><span class="boss-portrait" hidden></span><button class="details"></button><button class="close" aria-label="อ่านแล้วและปิดประกาศ">×</button></aside>
 <div class="shade" hidden><section class="card" role="dialog" aria-modal="true" aria-labelledby="eventTitle" tabindex="-1"><button class="close" aria-label="ปิดประกาศ">×</button><img class="logo" alt="SoulBeast"><h2 id="eventTitle"></h2><span class="boss-portrait" hidden></span><p class="country"></p><p class="description"></p><p class="location"></p><button class="continue">รับทราบ</button></section></div>`;
 const get = selector => shadow.querySelector(selector);
 get('.logo').src = asset('ui/soulbeast-logo-v2.webp');
 const signature = () => pending ? pending.id + ':' + pending.status : '';
 function persist() { try { sessionStorage.setItem(key, JSON.stringify({ pending, acknowledged })); } catch {} }
 function busy() {
  if (!walkingPage) return true;
  if (window.walkAnnouncementBusy?.() || window.walkSocial?.isOpen || window.walkAtlas?.isOpen?.()) return true;
  return [...document.querySelectorAll('dialog[open],iframe:not(#hudTop):not(#hudBottom),[aria-modal="true"],.quest-art-view,.walk-loading,#worldAtlas')].some(visible);
 }
 function setFull(value) {
  if (full === value) return;
  full = value;
  document.documentElement.toggleAttribute('data-event-announcement-open', value);
  dispatchEvent(new CustomEvent('soulbeast-announcement-visibility', { detail: { open: value } }));
  if (value) { previousFocus = document.activeElement; dispatchEvent(new Event('blur')); get('.card').focus({ preventScroll: true }); }
  else if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
 }
 function renderPortrait(event) {
  const slots = shadow.querySelectorAll('.boss-portrait');
  for (const slot of slots) {
   slot.hidden = true;
   slot.replaceChildren();
  }
  if (event.status !== 'active' || !Object.hasOwn(bossProfiles, event.species)) return;
  const art = bossProfiles[event.species];
  const atlas = typeof art === 'number';
  const url = atlas ? asset('beasts/mist-beasts.webp') : new URL(art, new URL('../', import.meta.url)).href;
  for (const slot of slots) {
   const image = new Image();
   image.alt = event.name;
   if (atlas) {
    image.className = 'atlas';
    image.style.transform = 'translate(' + (-25 * (art % 4)) + '%, ' + (-25 * Math.floor(art / 4)) + '%)';
   }
   image.onload = () => { if (image.parentNode === slot) slot.hidden = false; };
   image.onerror = () => {
    image.onerror = null;
    setTimeout(() => { if (image.parentNode === slot) image.src = url; }, 1000);
   };
   slot.append(image);
   image.src = url;
  }
 }
 function render() {
  scheduled = false;
  clearTimeout(timer);
  // Native dialogs occupy the browser top layer. Keep the compact notice in
  // that layer too, rather than hiding it behind a bag or NPC dialog.
  const dialogs = [...document.querySelectorAll('dialog[open]')].filter(visible);
  const container = dialogs.at(-1) || document.body;
  if (host.parentElement !== container) container.append(host);
  if (pending?.status === 'active' && !pending.serverManaged && pending.end <= Date.now()) { pending = { ...pending, status: 'expired' }; manual = false; persist(); }
  const show = pending && signature() !== acknowledged && !document.hidden;
  const expanded = !!show && (manual || !busy());
  get('.compact').hidden = !show || expanded;
  get('.shade').hidden = !expanded;
  if (show && content !== JSON.stringify(pending)) {
   content = JSON.stringify(pending);
   if(pending.status==='active'){
    const id=pending.id,voiceKey='soulbeast-kingdom-awakened:'+id;
    void import('./game-system-voices.mjs?v=1').then(({systemVoice})=>{
     if(document.hidden||pending?.id!==id||pending.status!=='active')return;
     try{
      if(sessionStorage.getItem(voiceKey))return;
      sessionStorage.setItem(voiceKey,'1');
     }catch{}
     systemVoice('kingdom-awakened',()=>pending?.id===id&&pending.status==='active');
    }).catch(()=>{});
   }
   renderPortrait(pending);
   const title = pending.status === 'active' ? 'บอสอาณาจักรปรากฏตัว!' : pending.status === 'defeated' ? 'บอสอาณาจักรถูกปราบแล้ว' : 'กิจกรรมบอสอาณาจักรสิ้นสุดแล้ว';
   get('#eventTitle').textContent = title;
   get('.details').textContent = title + ' · แตะดูรายละเอียด';
   const country = get('.country'); country.replaceChildren();
   if (pending.country) { const flag = document.createElement('img'); flag.className = 'flag'; flag.alt = ''; flag.src = asset('ui/country-war/flag-' + pending.country + '-v1.webp'); country.append(flag, document.createTextNode(countries[pending.country])); }
   get('.description').textContent = pending.status === 'active' ? `${pending.name} · Lv ${pending.level}` : pending.status === 'defeated' ? (pending.winner ? 'ผู้ปิดฉาก: ' + pending.winner : 'ขอบคุณผู้ผนึกที่ร่วมต่อสู้') : 'หมดเวลารอบนี้แล้ว ติดตามประกาศรอบต่อไป';
   get('.location').textContent = pending.status === 'active' && pending.location ? 'สถานที่: ' + pending.location : '';
  }
  if (show && pending.status === 'active' && !pending.serverManaged) timer = setTimeout(schedule, Math.min(2147483647, Math.max(1, pending.end - Date.now())));
  setFull(expanded);
 }
 function schedule() { if (!scheduled) { scheduled = true; requestAnimationFrame(render); } }
 function dismiss() { acknowledged = signature(); manual = false; persist(); schedule(); }
 get('.details').onclick = () => { manual = true; schedule(); };
 shadow.querySelectorAll('.close,.continue').forEach(button => button.onclick = dismiss);
 shadow.addEventListener('keydown', e => {
  e.stopPropagation();
  if (e.key === 'Escape') { e.preventDefault(); dismiss(); }
  if (full && e.key === 'Tab') { const buttons = [...get('.card').querySelectorAll('button')]; const index = buttons.indexOf(shadow.activeElement); e.preventDefault(); buttons[(index + (e.shiftKey ? -1 : 1) + buttons.length) % buttons.length].focus(); }
 });
 addEventListener('keydown', e => { if (full && !e.composedPath().includes(host)) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
 addEventListener('visibilitychange', schedule);
 addEventListener('soulbeast-activity-changed', schedule);
 addEventListener('click', () => { if (pending && signature() !== acknowledged) schedule(); });
 const observer = new MutationObserver(() => { if (pending && signature() !== acknowledged) schedule(); });
 observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden', 'open', 'class', 'style'] });
 document.body.append(host);
 const api = Object.freeze({
  clear(){pending=null;manual=false;persist();schedule();},
  publish(value) {
   const next = normalizeAnnouncement(value);
   if (!next || !newerAnnouncement(pending, next)) return false;
   if(JSON.stringify(pending)===JSON.stringify(next))return true;
   if (pending && signature() !== next.id + ':' + next.status) manual = false;
   pending = next; persist(); schedule(); return true;
  }
 });
 window.SoulbeastAnnouncements = api;
 addEventListener('soulbeast-event-announcement', e => api.publish(e.detail));
 schedule(); return api;
}
if (typeof window !== 'undefined') {
 const announcements=mountAnnouncements();
 if(announcements)import('./kingdom-boss-feed.mjs?v=kingdom-boss-patrol-1').then(m=>m.mountKingdomBossFeed(announcements)).catch(()=>{});
}
