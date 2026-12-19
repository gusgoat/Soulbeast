// Shared by Colosseum, the practice worker and the other player chat forms.
// build.py reads the same expressions for the server-side PostgreSQL check.
// Match distinctive phrases inside Thai/Chinese sentences. Short/ambiguous words
// require boundaries so that หีบ, กู้ป้อม, class, assist, etc. are unaffected.
const phrases = /ควย|ไอ้?(ควาย|โง่|สัตว์|สัด|หน้าหมา|ระยำ|เวร|กาก|ห่า|เชี่ย|ส้นตีน|ดอก)|อี(ดอก|ควาย|เหี้ย|สัส|สัตว์|เวร|โง่)|เหี้ย|เฮี้ย|เชี่ย|เย็ด|เย้ด|เยดแม่|ห่า(มึง|เอ๊ย|เอ้ย)|แม่ง|มึง|สัส|ส้นตีน|ชาติชั่ว|ชิบหาย|ฉิบหาย|หีแม่|หน้าหี([^บ]|$)|ดอกทอง|ไปตายซะ|fuck|fukyou|bitch|asshole|dickhead|bullshit|shithead|bastard|cocksucker|motherfuk|nigg(er|a)|死妈|死媽|操你|草你妈|草你媽|傻逼|傻屌|狗娘养|狗娘養|去死吧|妈的|媽的|混蛋|王八蛋|婊子|废物|廢物/;
const tokens = /(^|[^a-zก-๙])(กู|หี|หำ|สัด|ไอ้สัต|ระยำ|ห่า|เวรเอ๊ย|shit|shitty|cunt|dick|whore|slut|pussy|stfu|wtf|fuk|wanker|twat|ass|piss|moron|idiot|dumbass|retard|douchebag)([^a-zก-๙]|$)/;
const leet = '013457@$';
const plain = 'oieastas';
export function blockedChat(value) {
  const lower=value.normalize('NFKC').toLowerCase().replace(/\u0e4d\u0e32/g,'ำ').replace(/[\p{Cf}\uFE00-\uFE0F]/gu,'');
  const folded=lower.replace(/[013457@$]/g,c=>plain[leet.indexOf(c)]);
  const compact=folded.replace(/[^a-zก-๙一-鿿]/g,'');
  return phrases.test(compact)||phrases.test(lower.replace(/[^a-zก-๙一-鿿]/g,''))||
    tokens.test(lower)||tokens.test(folded)||tokens.test(compact);
}

export function cleanChat(value) {
  if(typeof value!=='string'||value.length>1000)return '';
  const text=value.replace(/[\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g,'')
    .replace(/[\s\p{Cc}]+/gu,' ').trim();
  return [...text].length<=240 && /[^\s\p{Cf}\uFE00-\uFE0F]/u.test(text)?text:'';
}
