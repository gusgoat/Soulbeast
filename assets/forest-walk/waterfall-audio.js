import {PUBLISHED_FOREST_MEDIA} from './published-scene-assets.js?v=heaven-waterfall-release-1';

const file='eisenkern1982-waterfall-176958.mp3';
export function waterfallGain(distance){
  if(!Number.isFinite(distance))return 0;
  const near=5,far=34,t=Math.max(0,Math.min(1,(far-distance)/(far-near)));
  return .8*t*t*(3-2*t);
}
export function waterfallAudioURL(){
  return ['localhost','127.0.0.1','[::1]'].includes(globalThis.location?.hostname)&&!new URLSearchParams(globalThis.location?.search).has('storage')
    ?new URL('./audio/'+file,import.meta.url).href:'https://zycmmtvubzyxduxqpuzl.supabase.co/storage/v1/object/public/soulbeast-game-assets/'+PUBLISHED_FOREST_MEDIA['audio/waterfall'];
}

// Match the capital's enableWater loop and moving low-pass filter. The
// destination already includes the game's master and effects volume controls.
function capitalWater(context, gain) {
  const buffer = context.createBuffer(1, context.sampleRate * 4, context.sampleRate);
  const samples = buffer.getChannelData(0);
  let seed = 9173, low = 0;
  for (let i = 0; i < samples.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const white = seed / 4294967296 * 2 - 1;
    low = (low + .02 * white) / 1.02;
    samples[i] = low * 4 + white * .1;
  }
  const source = context.createBufferSource(), filter = context.createBiquadFilter();
  source.buffer = buffer;
  source.loop = true;
  filter.type = 'lowpass';
  filter.frequency.value = 1800;
  source.connect(filter);
  filter.connect(gain);
  try {
    source.start();
  } catch (error) {
    source.disconnect();
    filter.disconnect();
    throw error;
  }
  return {source, filter};
}

// One source for the nearest visible cascade. Only allocate the old recording
// if this device cannot construct the procedural source on the shared context.
export function startWaterfallAudio(getMix) {
  let context, destination, gain, source, filter, recording;
  let distance = Infinity, target = 0, closed = false, mayPlay = true;
  function release() {
    if (recording) {
      recording.pause();
      recording.removeAttribute('src');
      recording.load();
    } else {
      source?.stop();
    }
    source?.disconnect();
    filter?.disconnect();
    gain?.disconnect();
    context = destination = gain = source = filter = recording = null;
    mayPlay = true;
  }
  function connect(ctx, output) {
    context = ctx;
    destination = output;
    gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(output);
    try {
      ({source, filter} = capitalWater(ctx, gain));
    } catch {
      recording = new Audio();
      recording.loop = true;
      recording.preload = 'none';
      recording.crossOrigin = 'anonymous';
      source = ctx.createMediaElementSource(recording);
      source.connect(gain);
      recording.src = waterfallAudioURL();
    }
  }
  function update() {
    if (closed) return;
    const mix = getMix?.() || {};
    target = mix.enabled && !document.hidden ? waterfallGain(distance) : 0;
    if (target > 0) {
      const output = mix.destination || mix.effectsBus?.();
      const ctx = mix.context || output?.context;
      if (!output || !ctx || ctx.state === 'closed') {
        target = 0;
      } else if (ctx !== context || output !== destination) {
        release();
        try {
          connect(ctx, output);
        } catch {
          release();
          target = 0;
          return;
        }
      }
    }
    if (!gain) return;
    const now = context.currentTime;
    if (filter) {
      // The existing forest curve peaks at .8, the capital loop at .2.
      gain.gain.setTargetAtTime(target * .25, now, .15);
      if (target > 0) filter.frequency.setTargetAtTime(1300 + Math.sin(now * .8) * 220, now, .2);
    } else {
      gain.gain.setTargetAtTime(target * 4, now, .18);
      if (!target) {
        recording.pause();
      } else if (recording.paused && mayPlay) {
        mayPlay = false;
        const clip = recording;
        Promise.resolve(clip.play()).then(() => {
          if (clip === recording) mayPlay = true;
        }, () => {});
      }
    }
  }
  function gesture() { mayPlay = true; update(); }
  const gestures = ['pointerdown', 'click', 'keydown'];
  document.addEventListener('visibilitychange', update);
  for (const type of gestures) document.addEventListener(type, gesture, {passive:true});
  return {
    updateDistance(value) { distance = value; update(); },
    status: () => ({
      distance, target,
      playing: filter ? target > 0 && context.state === 'running' : !!recording && !recording.paused,
      source: filter ? 'procedural' : recording?.currentSrc || recording?.src || ''
    }),
    close() {
      if (closed) return;
      closed = true;
      target = 0;
      document.removeEventListener('visibilitychange', update);
      for (const type of gestures) document.removeEventListener(type, gesture);
      release();
    }
  };
}
