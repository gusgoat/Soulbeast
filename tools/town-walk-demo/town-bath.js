/* Character layer for the three capital baths. Water depth is in world
   coordinates, so the same waterline applies to the hero and other visitors. */
window.TownBath=(()=>{
 'use strict';
 function tr(th,en,zh){
   const lang=(document.documentElement.lang||'th').toLowerCase();
   return lang.startsWith('en')?en:lang.startsWith('zh')?zh:th;
 }
 const name=()=>tr('ท่านปู่เคราขาว','Whitebeard','白须老人');
 const title=()=>!window.SBPavilionBridge?name():tr('รางวัลประจำวัน','Daily reward','每日奖励');
 const place=()=>tr('ศาลากลางบ่อ','Spring Pavilion','池心亭');
 const id='spring-elder';
 function create(country,F){
  const spring=TownSpring.create(country,F),{x,y}=spring;
  const elder=new Image();
  const ready=new Promise(resolve=>{elder.onload=elder.onerror=resolve;elder.src='spring-elder.webp?v=1'});
  const tile=country==='blue'?2:country==='red'?1:0;
  const stop={id,x,y:y+6,w:0,h:0,kind:'elder',color:'#ffd879',choices:[],
    get name(){return place()+' · '+title()},get npc(){return name()+' · '+title()}};
  const still=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  function draw(c,X,Y,z,t,p,overview,atlas,sprite){
    const w=294*z,h=278*z;
    if(X+w<0||Y+h<0||X-w>c.canvas.width||Y-h>c.canvas.height)return;
    const behind=!overview&&p.y<y&&Math.abs(p.x-x)<119&&(y-p.y)*F<252;
    c.save();
    if(behind)c.globalAlpha=.32;
    if(atlas?.naturalWidth){
      const cell=atlas.naturalWidth/3;
      sprite(X,Y).drawImage(atlas,cell,cell*tile,cell,cell,X-w*.5,Y-h*.873,w,h);
    }
    const artHeight=(94+(still||overview?0:.9*Math.sin(t*2.1)))*z;
    if(elder.naturalWidth){
      const wide=artHeight*elder.naturalWidth/elder.naturalHeight;
      c.beginPath();c.ellipse(X,Y+z,wide*.49,6*z,0,0,2*Math.PI);
      c.fillStyle='#25181197';c.fill();
      c.drawImage(elder,X-wide/2,Y+z-artHeight,wide,artHeight);
    }
    c.restore();
  }
  // The title follows the pavilion, but must not collide with the phone HUD.
  let hudRects=[],hudChange=0,hudSize='';
  function behindHud(X,at,wide,W,H){
    const now=performance.now(),key=W+'x'+H+' '+document.body.className;
    if(key!==hudSize||now>hudChange){
      hudSize=key;hudChange=now+300;
      hudRects=Array.from(document.querySelectorAll('.location,.map,.tools>*,#hudTop,#hudBottom,#walkHudToggle,#interact,#joystick'),el=>el.getBoundingClientRect())
        .filter(r=>r.width>0&&r.height>0);
    }
    return hudRects.some(r=>at+18>r.top&&at-16<r.bottom&&X+wide/2+4>r.left&&X-wide/2-4<r.right);
  }
  function label(c,sx,sy,z,W,H,hero){
    const X=sx(x),Y=sy(y+6);
    if(X<0||X>W||Y<0||Y>H+100||hero.y<y&&Math.abs(hero.x-x)<125)return;
    const at=Y-239*z;
    if(at<28||at>H)return;
    c.save();
    c.font='bold 12px Tahoma,sans-serif';c.textAlign='center';c.textBaseline='middle';
    const text=title(),wide=c.measureText(text).width+30;
    if(behindHud(X,at,wide,W,H)){c.restore();return;}
    c.beginPath();c.roundRect(X-wide/2,at-13,wide,23,8);
    c.fillStyle='#091e20eb';c.strokeStyle='#ddbb76';c.lineWidth=1;c.fill();c.stroke();
    c.fillStyle='#ffe4a7';c.fillText(text,X,at-1);
    c.beginPath();c.moveTo(X-5,at+10);c.lineTo(X,at+15);c.lineTo(X+5,at+10);c.fill();
    c.restore();
  }
  function bathe(c,o,amount,sx,sy,z,t,moving,paintActor){
    const X=sx(o.x),Y=sy(o.y),pet=o.kind==='presenceCompanion';
    const level=amount*z,offset=level*(pet?24:66),r=z*(pet?17:30);
    const anim=still?0:t;
    c.save();
    c.beginPath();c.ellipse(X,Y,r*1.17,r*.4,0,0,2*Math.PI);
    c.fillStyle='rgba(3,39,53,'+amount*.48+')';c.fill();
    // Clip before drawing the sunken model. No ground shadow on the water.
    c.save();c.beginPath();c.rect(X-188*z,Y-305*z,376*z,305*z+1);
    c.clip();c.translate(0,offset);paintActor();c.restore();
    c.translate(X,Y);c.globalAlpha=Math.min(1,amount*3);
    c.lineCap='round';
    for(let i=0;i<3;i++){
      const k=(anim*(moving?.86:.34)+i/3)%1;
      const radius=r*(.67+k*(moving?1.53:.76));
      c.beginPath();c.ellipse(0,0,radius,radius*.29,0,.05,3.1);
      c.strokeStyle='rgba(232,255,248,'+(.92*(1-k))+')';
      c.lineWidth=(2.2-1.4*k)*z+.24;c.stroke();
      if(moving){
       for(const side of [-1,1]){
        const dx=side*(r*.8+13*z*k),dy=-Math.sin(Math.PI*k)*z*9+2*z;
        c.beginPath();c.ellipse(dx,dy,1.35*z,2.25*z,side*.32,0,Math.PI*2);c.fillStyle='#d8ffffdd';c.fill();
       }
      }
    }
    c.restore();
  }
  function present(dialog){
    const choices=dialog.querySelector('#dialogChoices');
    choices.replaceChildren();
    const head=dialog.querySelector('#dialogTitle'),text=dialog.querySelector('#dialogText');
    head.textContent=title();
    if(!window.SBPavilionBridge){
     text.textContent=tr('แวะพักแช่น้ำก่อนได้เลยนะ ผู้ผนึก','Rest in the spring, Sealer.','封印师，先泡泡温泉吧。');
    }else{
    text.textContent=tr('แวะมาหาข้าทุกวัน รับเหรียญฟรีตามเลเวลได้ที่นี่',
      'Stop by every day for free coins based on your level.',
      '每天可按等级免费领取金币。');
    const visit=document.createElement('button');
    visit.type='button';
    visit.id='pavilionRewards';
    visit.textContent=!window.SBPavilionSales?tr('รับรางวัลประจำวัน','Daily rewards','每日奖励'):tr('รับรางวัลและดูแพ็ก','Rewards and packs','领取奖励与查看礼包');
    visit.style.cssText='display:block;width:100%;margin-top:8px;min-height:38px;color:#ffdfa1;text-align:center;pointer-events:auto';
    visit.onclick=()=>window.SBPavilion.open({view:'elder'});
    text.append(visit);
    dialog.addEventListener('close',()=>visit.remove(),{once:true});
    }
    const card=document.createElement('figure');
    card.className='spring-host';
    const art=elder.cloneNode();art.alt=name();
    const caption=document.createElement('figcaption');caption.textContent=name();
    card.append(art,caption);dialog.prepend(card);
    dialog.classList.add('spring-dialog');
    dialog.addEventListener('close',()=>{card.remove();dialog.classList.remove('spring-dialog')},{once:true});
    dialog.showModal();
  }
  return {stop,ready,draw,label,bathe,present,spring,place};
 }
 return {create};
})();
