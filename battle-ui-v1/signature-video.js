(function(scope){
 'use strict';
 scope.playSignatureVideo=function(video,src,{soundOn=()=>false,onProgress,onFinish}){
  const android=/Android/i.test(navigator.userAgent);
  let active=true,mutedFallback=android&&navigator.userActivation?.isActive!==true;
  let restarted=false,mediaTime=0,watchdog,pauseRetry,frame;
  const syncSound=()=>{video.muted=mutedFallback||!soundOn()||document.hidden;};
  function cancel(){
   if(!active)return;
   active=false;clearTimeout(watchdog);clearTimeout(pauseRetry);
   if(frame!==undefined)video.cancelVideoFrameCallback?.(frame);
   document.removeEventListener('lab-sound-change',syncSound);
   document.removeEventListener('visibilitychange',syncSound);
   video.ontimeupdate=video.onended=video.onerror=video.onpause=null;
  }
  function finish(){
   if(!active)return;
   cancel();onFinish();
  }
  function watch(ms){
   clearTimeout(watchdog);watchdog=setTimeout(recover,ms);
  }
  function progress(time){
   if(!active||time<mediaTime+.02)return;
   if(mediaTime===0)onProgress();
   mediaTime=time;
   watch(android?2300:8000);
  }
  function paint(_,metadata){
   if(!active)return;
   progress(metadata.mediaTime);
   frame=video.requestVideoFrameCallback(paint);
  }
  function start(){
   video.play().catch(error=>{
    if(!active)return;
    if(error.name==='NotAllowedError'&&!video.muted){
     mutedFallback=true;syncSound();start();
    }else if(android&&error.name==='AbortError'&&!restarted)recover();
    else finish();
   });
  }
  function recover(){
   if(!active)return;
   if(!android||restarted||video.ended||document.hidden){finish();return;}
   restarted=true;mutedFallback=true;syncSound();
   // Restart the media pipeline at its current position after an interruption.
   video.pause();watch(mediaTime>0?3000:4500);start();
  }
  video.playsInline=true;
  video.preload='auto';
  video.defaultMuted=mutedFallback||!soundOn()||document.hidden;
  syncSound();
  document.addEventListener('lab-sound-change',syncSound);
  document.addEventListener('visibilitychange',syncSound);
  video.onended=video.onerror=finish;
  video.ontimeupdate=()=>progress(video.currentTime);
  video.onpause=()=>{
   if(!android||!active||video.ended||document.hidden)return;
   clearTimeout(pauseRetry);
   pauseRetry=setTimeout(()=>{if(video.paused)recover();},350);
  };
  if(video.requestVideoFrameCallback)frame=video.requestVideoFrameCallback(paint);
  watch(android?5500:8000);
  video.src=src;start();
  return cancel;
 };
})(window);
