import {stories,crops} from './forest-stories-data.mjs';

// Return only the selected panel and its source rectangle. The walk client
// already has these same solo sheets, including on Android.
function tile(file,width,height,cols,rows,col,row,inset=2){
 const x=Array.isArray(cols)?cols[col]:width*col/cols;
 const y=Array.isArray(rows)?rows[row]:height*row/rows;
 const w=Array.isArray(cols)?cols[col+1]-x:width/cols;
 const h=Array.isArray(rows)?rows[row+1]-y:height/rows;
 return {file,rect:[width,height,x+inset,y+inset,w-inset*2,h-inset*2]};
}
function tale(zone,row,col){
 if(zone===8)return tile('stage7/quests.png.webp',1024,1536,[0,341,683,1024],[0,225,442,662,926,1208,1536],col,row);
 if(col===3){
  const [y,h]=[[2,246],[255,246],[509,248],[769,257],[1038,260],[1309,271],[1593,320]][[7,1,2,3,4,5,6].indexOf(zone)];
  return {file:'tales/followups-v1.webp',rect:[821,1916,2,y,262,h]};
 }
 const key=crops.zones[zone],grid=crops.tales[key];
 return tile('tales/'+key+'-v1.webp',...grid.size,grid.x,grid.y,col,row,5);
}
function riddle(id,index){
 const d=stories.riddles.find(o=>o.id===id);
 if(d?.zone===8)return tile('stage7/riddles.png.webp',1254,1254,[0,418,660,942,1254],[0,313,628,941,1254],index,d.stageSevenRow);
 return tile('riddles/'+id+'-v1.webp',512,768,1,crops.riddles[id]||4,0,index);
}
function secret(id,index){
 return tile(id==='ironreliquary'?'stage7/story.png.webp':'secrets/'+id+'-story-v1.webp',1536,1024,3,3,index%3,Math.floor(index/3));
}
// Slot zero is the narrative. Remaining slots are the offered choices in order.
export function storyPanel(zone,plan,record,slot=0){
 const {place,storyId:id}=plan;
 switch(place){
  case 'villager':
  case 'taleFollow':
  case 'taleEvent':{
   const d=place==='taleEvent'?stories.special.find(o=>o.id===id):stories.quests.find(o=>o.id===record.quest);
   // A quest may continue in a different forest. Always use its home zone.
   return d?tale(d.zone,d.row,slot):{file:'tales/roadside-villagers-v2.webp'};
  }
  case 'specialEvent':
   return zone===8?tile('stage7/events.png.webp',1024,1536,1,[0,511,1003,1536],0,slot)
    :tile('events/'+id+'-v1.webp',768,1080,1,id==='desert'?[0,360,695,1080]:3,0,slot);
  case 'riddleReward':
  case 'riddleHazard':return riddle(id,slot);
  case 'secret':
   if(zone===7)return slot===1?tale(zone,5,1):secret(id,slot===2?4:0);
   if(zone===8)return slot?tale(zone,5,slot):secret(id,2);
   if(!record.solved)return secret(id,slot?5+slot:1);
   return slot?tale(zone,5,slot):tale(zone,5,0);
  case 'falseBoss':{
   if(record.question===3)return riddle('false-boss-stone',record.entry>Math.floor(record.max*.5)?3:2);
   if(record.question==null)return slot===2?{file:'boss-gates/gate-6.webp'}:riddle('false-boss-stone',slot);
   return riddle('false-boss-'+['lightning','chase','escape'][record.question],slot);
  }
  case 'warp':
   return slot===2?{file:'secrets/warp-trap-v1.webp'}:{file:'boss-gates/gate-'+Math.min(6,zone+1)+'.webp'};
 }
}
