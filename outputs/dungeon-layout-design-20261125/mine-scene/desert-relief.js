'use strict';
// All cut lines are in the same survey coordinates as the tiles. Repainting
// through these mattes keeps the original masonry, including gaps in the rails.
function desertRelief(narrowBridge=false) {
 const pieces=[],feet=[];
 function part(d,box,base,plane='road',casts=true){
  const path=new Path2D(d);pieces.push({path,box,base,plane,casts});return path;
 }
 function column(x,y,w,h,plane='road'){
  const points=[[-.54,0],[-.55,-.11],[-.4,-.13],[-.32,-.17],[-.31,-.78],[-.49,-.81],[-.5,-.96],[-.1,-1],[.51,-.96],[.51,-.81],[.34,-.77],[.33,-.16],[.49,-.12],[.54,-.025],[.12,.01]];
  const path=new Path2D();points.forEach(([a,b],i)=>path[i?'lineTo':'moveTo'](x+a*w,y+b*h));path.closePath();
  pieces.push({path,box:[x-w*.56,y-h,w*1.12,h*1.02],base:y,plane,casts:true});feet.push({x,y,w,plane});
 }
 if(!narrowBridge){
 for(const p of [[175.8,245,15,45],[196,246,8,17],[706,138,12,30],[727,133,14,54],[751,137,16,49],[770,149,17,50],[793,159,16,45],[816,159,16,45],[834,160,15,44],[855,161,13,18],[907,345,13,42],[931,341,14,48],[660,629,17,49],[1029,302,12,57],[1046,310,12,58],[1066,317,14,61]])column(...p);
 for(const p of [[487,282,14,43],[508,289,17,46],[537,295,17,46],[651,250,10,39]])column(...p,'temple');
 part('M717 80 Q737 71 754 85 L773 100 795 111 815 110 835 115 841 121 841 126 832 130 814 122 790 125 768 111 750 99 Q739 87 724 92 L718 91Z',[716,72,127,61],153,'road');
 }
 const pierL='M549 489 L553 488 553 485 556 484 557 481 558 484 561 486 560 489 564 490 563 494 562 503 565 504 564 510 564 529 566 531 566 540 568 541 568 548 550 549 549 541 550 540 549 511 547 508 548 504Z';
 const pierR='M620 491 L623 489 623 486 626 482 629 487 628 490 633 491 633 495 632 496 632 504 635 505 634 510 633 511 633 535 635 536 635 544 621 546 619 541 620 537 619 512 619 507 618 504Z';
 const face='M549 504 Q586 486 633 504 L633 511 624 512 621 535 617 535 617 521 Q615 509 597 508 Q577 506 565 525 L565 540 551 541Z';
 const front=new Path2D(face);front.addPath(new Path2D(pierL));front.addPath(new Path2D(pierR));
 // The stone handrail is open between its two horizontal beams.
 function rail(path,x0,x1,y,curve,postCount){
  const top=x=>y-curve*(1-((2*x-x0-x1)/(x1-x0))**2);
  const strip=(a,b)=>{path.moveTo(x0,top(x0)+a);for(let x=x0;x<=x1;x++)path.lineTo(x,top(x)+a);
   for(let x=x1;x>=x0;x--)path.lineTo(x,top(x)+b);path.closePath()};
  strip(0,1.15);strip(5.5,7.25);
  for(let i=0;i<=postCount;i++){const x=x0+(x1-x0)*i/postCount,t=top(x);path.rect(x-.55,t-.75,1.2,7.6)}
 }
 rail(front,560,624,narrowBridge?507:497,5.2,7);
 const back=new Path2D();
 rail(back,551,619,narrowBridge?501:488.4,5.2,6);
 if(!narrowBridge)back.addPath(new Path2D('M547 483L550 481 550 476 552 473 552 469 554 472 556 475 556 480 560 482 559 486 559 491 555 494 548 491Z M612 482L615 480 615 474 618 468 620 472 622 477 621 480 624 482 623 491 617 494 612 491Z'));
 pieces.push({path:back,box:[546,467,80,narrowBridge?43:29],base:narrowBridge?503:490,plane:'rearRail',casts:true});
 pieces.push({path:front,box:[546,478,91,73],base:548,plane:'frontRail',casts:false});
 const deck=new Path2D(narrowBridge
  ?'M539 505 Q558 495 584 494 Q607 493 627 500 L642 496 642 515 633 545 620 546 619 527 Q619 510 595 510 Q573 509 565 525 L565 545 541 553Z'
  :'M539 491 Q548 495 559 490 Q588 481 615 490 Q630 497 642 484 L642 515 633 545 620 546 619 527 Q619 508 595 508 Q573 508 565 525 L565 545 541 553Z');
 deck.addPath(front);deck.addPath(back);
 pieces.push({path:deck,box:[539,467,105,88],base:550,plane:'overpass',casts:false});
 // Rock faces and abutments just outside the opening also conceal the lower trail.
 part('M394 546 Q473 551 543 504 L550 507 551 545 Q487 558 402 577Z M631 505 Q676 535 736 554 L741 566 Q680 554 631 545Z',[394,502,350,79],571,'lowerWall',false);
 // Near-side rail runs flanking the open paths. Each mast is separate from
 // the cap so the hero remains visible between balusters.
 function fence(points){
  for(let i=1;i<points.length;i++){
   const [x,y]=points[i-1],[u,v]=points[i],n=Math.max(1,Math.round(Math.hypot(u-x,v-y)/8));
   const path=new Path2D();
   path.moveTo(x,y-3.5);path.lineTo(u,v-3.5);path.lineTo(u,v-2.7);path.lineTo(x,y-2.7);path.closePath();
   for(let j=0;j<=n;j++){const t=j/n;path.rect(x+(u-x)*t-.5,y+(v-y)*t-4.7,1,4.8)}
   pieces.push({path,box:[Math.min(x,u)-1,Math.min(y,v)-5,Math.abs(u-x)+2,Math.abs(v-y)+6],base:(y+v)/2,plane:'road',casts:true});
  }
 }
 if(!narrowBridge)fence([[475,470],[487,482],[502,490],[516,495],[534,496],[546,495]]);
 fence([[703,548],[724,558],[745,562],[769,567],[794,569],[820,566],[849,560]]);
 function inFoot(x,y,plane){return feet.some(p=>p.plane===plane&&Math.abs(x-p.x)<p.w*.43&&Math.abs(y-p.y+1.4)<2.2)}
 return {pieces,inFoot};
}
