import { engineRevs } from './59-snowmobile-dynamics.js?v=buran1';
import { fireworkSound } from './50-radio.js?v=hook1';
const SOUND_FILES = {
  drag: 'drag-hardy.wav',
  'lake-ice-long-1': 'lake-ice-long-1.wav', 'lake-ice-long-2': 'lake-ice-long-2.wav', 'lake-ice-long-3': 'lake-ice-long-3.wav',
  'lake-ice-1': 'lake-ice-1.wav', 'lake-ice-2': 'lake-ice-2.wav',
  'lake-ice-3': 'lake-ice-3.wav', 'lake-ice-4': 'lake-ice-4.wav',
  sled: 'sled-snow.wav',
  'snowmobile-idle': 'snowmobile-idle-short.wav',
  'snowmobile-rev': 'snowmobile-rev-short.wav',
  drill: 'drill.wav',
  cast: 'cast.wav',
  bite: 'bite.wav',
  catch: 'catch.wav',
  miss: 'miss.wav',
  step: 'step.wav',
  step2: 'step2.wav',
  ice: 'ice.wav',
  splash: 'splash.wav',
  wind: 'wind.wav',
};

const LEVELS = {
  'lake-ice-long-1': 0.55, 'lake-ice-long-2': 0.55, 'lake-ice-long-3': 0.55,
  'lake-ice-1': 0.55, 'lake-ice-2': 0.55, 'lake-ice-3': 0.55, 'lake-ice-4': 0.55,
  drill: 0.74, cast: 0.67, bite: 0.55, catch: 0.62, miss: 0.38,
  step: 0.46, step2: 0.50, ice: 0.40, splash: 0.71, wind: 1,
};

export function createGameAudio() {
  const files = new Map(Object.entries(SOUND_FILES).map(([name, file]) => [
    name,
    fetch(new URL(`../assets/audio/${file}`, import.meta.url))
      .then((response) => {
        if (!response.ok) {
          console.warn(`[audio] Не найден файл: assets/audio/${file} (HTTP ${response.status})`);
          return null;
        }
        return response.arrayBuffer();
      })
      .catch((err) => {
        console.warn(`[audio] Ошибка загрузки assets/audio/${file}:`, err);
        return null;
      }),
  ]));

  const sounds = new Map();
  let context;
  let master;
  let windGain;
  let windSource;
  const engineSources = [null, null];
  let engineStarting = false;
  let engineRevRecording;
  let engineThrottleSince = null;
  let lastEnginePop = -Infinity;
  let sledSource;
  let sledGain;
  let sledStarting = false;
  let windStrength = 0;

  let drillSource = null;
  let drillGain = null;
  let drillStarting = false;
  let drillWanted = false;

  let moveSource = null;
  let moveGain = null;
  let moveMode = null;
  let moveToken = 0;

  let muted = false;
  // Eight filtered transients from paulprit, Fly Fishing Reel Running_5
  // https://freesound.org/people/paulprit/sounds/507099/ (CC0 1.0).
  let ratchet, toothIndex=0, nextTooth=0;
  function dragClick(speed,count=1,dt=.016) {
    if(!ratchet || muted || context.state!=='running' || speed<=0)return;
    const now=context.currentTime;
    // Space teeth on the audio clock even if one frame spans several.
    // Avoid a backlog of clicks after a stalled frame.
    const spacing=Math.min(dt/Math.max(1,count),.018/speed);
    nextTooth=Math.max(now,Math.min(now+.012,nextTooth));
    for(let i=0;i<Math.min(5,count)&&nextTooth<now+.085;i++){
      const source=context.createBufferSource(), gain=context.createGain();
      source.buffer=ratchet;
      const duration=ratchet.duration/8;
      toothIndex=(toothIndex+1+Math.floor(Math.random()*3))%8;
      gain.gain.value=.32+.32*Math.min(1,speed);
      source.connect(gain).connect(master);
      source.onended=()=>{source.disconnect();gain.disconnect();};
      source.start(nextTooth,duration*toothIndex,duration);
      nextTooth+=spacing;
    }
  }

  let volume = 0.85;

  function updateMaster() {
    if (master && context) {
      master.gain.setTargetAtTime(muted ? 0 : volume * 0.90, context.currentTime, 0.04);
    }
  }

  function load(name) {
    if (!sounds.has(name)) {
      const pending = files.get(name)
        .then((bytes) => {
          if (!bytes || !context) return null;
          return context.decodeAudioData(bytes.slice(0));
        })
        .catch((err) => {
          console.warn(`[audio] Не удалось декодировать ${SOUND_FILES[name]}:`, err);
          return null;
        });
      sounds.set(name, pending);
    }
    return sounds.get(name);
  }

  function setWind(strength) {
    windStrength = Math.max(0, Math.min(1, Number(strength) || 0));
    if (windGain && context) {
      windGain.gain.setTargetAtTime(windStrength * 0.58, context.currentTime, 1.1);
    }
  }

  async function startWind() {
    const buffer = await load('wind');
    if (!buffer || windSource || !context || context.state !== 'running') return;
    windSource = context.createBufferSource();
    windSource.buffer = buffer;
    windSource.loop = true;
    windSource.loopStart = 0.18;
    windSource.loopEnd = Math.max(0.2, buffer.duration - 0.18);
    windSource.connect(windGain);
    windSource.start();
  }

  function stopMoveNode() {
    if (!moveSource || !moveGain || !context) return;
    const src = moveSource;
    const g = moveGain;
    moveSource = null;
    moveGain = null;

 const now = context.currentTime;
    g.gain.cancelScheduledValues(now);
    g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), now);
    g.gain.setTargetAtTime(0.0001, now, 0.02);

    try { src.stop(now + 0.06); } catch {}
    setTimeout(() => {
      try { src.stop(); } catch {}
      try { src.disconnect(); g.disconnect(); } catch {}
    }, 65);
  }

  async function startMoveNode(mode, token) {
    if (!context || muted) return;
    if (context.state !== 'running') {
      try { await context.resume(); } catch {}
    }
    if (token !== moveToken || muted || context.state !== 'running') return;

    const soundName = mode === 'run' ? 'step2' : 'step';
    const buffer = await load(soundName);
    if (!buffer || token !== moveToken || muted || context.state !== 'running') return;

    stopMoveNode();

    const source = context.createBufferSource();
    const gain = context.createGain();
    const pad = Math.min(0.04, buffer.duration * 0.04);

    source.buffer = buffer;
    source.loop = true;
    source.loopStart = pad;
    source.loopEnd = Math.max(pad + 0.05, buffer.duration - pad);

    gain.gain.setValueAtTime(0.001, context.currentTime);
    gain.gain.setTargetAtTime(LEVELS[soundName], context.currentTime, 0.025);

    source.connect(gain).connect(master);
    source.start();

    moveSource = source;
    moveGain = gain;
  }

  function setMovementSound(nextMode) {
    const normalized = nextMode === 'walk' || nextMode === 'run' ? nextMode : null;
    if (normalized === moveMode && (normalized === null || moveSource)) return;
    moveMode = normalized;
    moveToken += 1;
    stopMoveNode();
    if (moveMode) startMoveNode(moveMode, moveToken);
  }

  async function startDrill({ intensity = 1, rate = 1 } = {}) {
    if (!context || muted) return;
    drillWanted = true;
    if (context.state !== 'running') {
      try { await context.resume(); } catch {}
    }
    if (!drillWanted || muted || context.state !== 'running') return;
    if (drillSource || drillStarting) return;
    drillStarting = true;

    try {
      const buffer = await load('drill');
      if (!buffer || !drillWanted || muted || context.state !== 'running' || drillSource) return;

      const source = context.createBufferSource();
      const gain = context.createGain();
      const pad = Math.min(0.05, buffer.duration * 0.05);

      source.buffer = buffer;
      source.loop = true;
      source.loopStart = pad;
      source.loopEnd = Math.max(pad + 0.05, buffer.duration - pad);
      source.playbackRate.value = Math.max(0.6, Math.min(1.6, rate));

      const targetGain = LEVELS.drill * Math.max(0, Math.min(1.2, intensity));
      gain.gain.setValueAtTime(0.001, context.currentTime);
      gain.gain.setTargetAtTime(targetGain, context.currentTime, 0.03);

      source.connect(gain).connect(master);
      source.start();

      drillSource = source;
      drillGain = gain;
    } finally {
      drillStarting = false;
    }
  }

  function updateDrill({ intensity = 1, rate = 1 } = {}) {
    if (!drillSource || !drillGain || !context) {
      if (!muted && context && !drillWanted) startDrill({ intensity, rate });
      return;
    }
    const targetGain = LEVELS.drill * Math.max(0, Math.min(1.2, intensity));
    const clampedRate = Math.max(0.6, Math.min(1.6, rate));
    drillGain.gain.setTargetAtTime(targetGain, context.currentTime, 0.04);
    drillSource.playbackRate.setTargetAtTime(clampedRate, context.currentTime, 0.04);
  }

  function stopDrill() {
    drillWanted = false;
    if (!drillSource || !drillGain || !context) return;
    const src = drillSource;
    const g = drillGain;
    drillSource = null;
    drillGain = null;

    const now = context.currentTime;
    g.gain.cancelScheduledValues(now);
    g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), now);
    g.gain.setTargetAtTime(0.0001, now, 0.03);

    setTimeout(() => {
      try { src.stop(); } catch {}
      try { src.disconnect(); g.disconnect(); } catch {}
    }, 90);
  }

  // Overlap the ends of each recording so its loop has no hard seam.
  function makeEngineLoop(buffer, start, end, fade) {
    const rate = buffer.sampleRate;
    const first = Math.floor(start * rate);
    const last = Math.min(buffer.length, Math.floor(end * rate));
    const overlap = Math.floor(fade * rate);
    const length = last - first - overlap;
    const result = context.createBuffer(buffer.numberOfChannels, length, rate);
    for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
      const input = buffer.getChannelData(channel);
      const output = result.getChannelData(channel);
      for (let i = 0; i < length; i++) {
        const position = first + overlap + i;
        if (i >= length - overlap) {
          const mix = (i - (length - overlap)) / overlap;
          output[i] = input[position] * (1 - mix) + input[first + i - (length - overlap)] * mix;
        } else output[i] = input[position];
      }
    }
    return result;
  }

  async function startEngine() {
    if (engineStarting || engineSources.every(Boolean)) return;
    engineStarting = true;
    try {
      const [idle, rev] = await Promise.all([load('snowmobile-idle'), load('snowmobile-rev')]);
      for (const [name, buffer] of [['snowmobile-idle', idle], ['snowmobile-rev', rev]]) {
        if (buffer) continue;
        sounds.delete(name);
        files.set(name, fetch(new URL(`../assets/audio/${SOUND_FILES[name]}`, import.meta.url))
          .then((response) => response.ok ? response.arrayBuffer() : null)
          .catch(() => null));
      }
      if (rev) engineRevRecording = rev;
      // Use the steady part of the rev recording, with its ends aligned in phase.
      for (const [index, buffer, start, end, fade] of [[0, idle, 0, 8, 0.35], [1, rev, 1.51, 1.988958, 0.05]]) {
        if (!buffer || engineSources[index]) continue;
        const source = context.createBufferSource();
        const gain = context.createGain();
        source.buffer = makeEngineLoop(buffer, start, end, fade);
        source.loop = true;
        gain.gain.value = 0;
        source.connect(gain).connect(master);
        source.start();
        engineSources[index] = { source, gain };
      }
    } finally {
      engineStarting = false;
    }
  }

  function playEnginePop(now, movement) {
    const offset = 0.795;
    const duration = 0.1;
    const source = context.createBufferSource();
    const gain = context.createGain();
    source.buffer = engineRevRecording;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.11 + movement * 0.08, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    source.connect(gain).connect(master);
    source.onended = () => { source.disconnect(); gain.disconnect(); };
    source.start(now, offset, duration);
  }

  // Tap only the idle loop, upstream of volume, mute and the rev crossfade.
  // Never feed ambient sounds or the microphone into the headlamp.
  let idleMeter, idleSamples;
  function readIdlePulse() {
    const idle = engineSources[0];
    if (!idle || context.state !== 'running' || !context.createAnalyser) return;
    if (!idleMeter) {
      idleMeter = context.createAnalyser();
      idleMeter.fftSize = 2048;
      idleSamples = new Float32Array(idleMeter.fftSize);
      idle.source.connect(idleMeter);
    }
    idleMeter.getFloatTimeDomainData(idleSamples);
    // About 40 ms of the recording smooths individual exhaust transients.
    // Its steady RMS is 0.096 with excursions of roughly ±0.02.
    const n = Math.min(idleSamples.length, Math.round(context.sampleRate * .04));
    let sum = 0;
    for (let i = idleSamples.length - n; i < idleSamples.length; i++) {
      sum += idleSamples[i] * idleSamples[i];
    }
    if (sum > 0) return Math.max(-1, Math.min(1, (Math.sqrt(sum / n) - .096) / .02));
  }

  function setEngine(active, speed, throttle, parkedGain = 0) {
    if (!context || !engineSources.some(Boolean)) return;
    const movement = Math.min(1, Math.abs(speed) / 15);
    const revs = engineRevs(speed, throttle);
    const mix = Math.max(0, Math.min(1, (revs - 0.12) / 0.82));
    const now = context.currentTime;

    if (!active || throttle < -0.08) {
      engineThrottleSince = null;
    } else if (throttle >= 0.6) {
      engineThrottleSince ??= now;
    } else if (throttle <= 0.08) {
      if (engineThrottleSince !== null && now - engineThrottleSince >= 0.18
          && speed >= 6 && now - lastEnginePop >= 0.55
          && engineRevRecording && !muted && context.state === 'running') {
        playEnginePop(now, movement);
        lastEnginePop = now;
      }
      engineThrottleSince = null;
    }

    const [idle, rev] = engineSources;
    if (idle) {
      idle.gain.gain.setTargetAtTime(active ? 0.8 * (1 - (rev ? mix : 0)) : parkedGain, now, 0.22);
      idle.source.playbackRate.setTargetAtTime(0.95 + revs * 0.35, now, 0.35);
    }
    if (rev) {
      rev.gain.gain.setTargetAtTime(active ? (idle ? mix : 1) * 0.5 : 0, now, 0.22);
      rev.source.playbackRate.setTargetAtTime(0.72 + revs * 0.48, now, 0.25);
    }
  }

  async function startSled() {
    if (sledStarting || sledSource) return;
    sledStarting = true;
    try {
      const buffer = await load('sled');
      if (!buffer || sledSource) return;
      const source = context.createBufferSource();
      const gain = context.createGain();
      source.buffer = makeEngineLoop(buffer, 0, 8, 0.35);
      source.loop = true;
      gain.gain.value = 0;
      source.connect(gain).connect(master);
      source.start();
      sledSource = source;
      sledGain = gain;
    } finally { sledStarting = false; }
  }

  function setSled(speed) {
    if (!sledSource) return;
    const motion = Math.max(0, Math.min(1, ((Number(speed) || 0) - 0.08) / 1.4));
    sledGain.gain.setTargetAtTime(Math.sqrt(motion) * 1.6, context.currentTime, 0.18);
    sledSource.playbackRate.setTargetAtTime(0.8 + motion * 0.4, context.currentTime, 0.25);
  }

  return {
    dragClick,
    sonarPing(){
      if(!context||muted||context.state!=='running')return;
      const osc=context.createOscillator(),gain=context.createGain(),t=context.currentTime;
      osc.frequency.setValueAtTime(1160,t);
      gain.gain.setValueAtTime(0,t);
      gain.gain.linearRampToValueAtTime(.13,t+.006);
      gain.gain.exponentialRampToValueAtTime(.0001,t+.14);
      osc.connect(gain).connect(master);
      osc.onended=()=>{osc.disconnect();gain.disconnect();};
      osc.start(t);osc.stop(t+.15);
    },
    firework() { if(context && !muted) fireworkSound(context,master); },
    unlock() {
      const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!Context) return;
      if (!context) {
        context = new Context();
        master = context.createGain();
        master.gain.value = muted ? 0 : volume * 0.90;
        master.connect(context.destination);
        windGain = context.createGain();
        windGain.gain.value = windStrength * 0.58;
        windGain.connect(master);
        for (const name of files.keys()) load(name);
        load("drag").then(buffer=>{ratchet=buffer;});
      }
      startEngine().catch((error) => console.warn('[audio] Не удалось запустить двигатель:', error));
      startSled().catch((error) => console.warn('[audio] Не удалось запустить звук корыта:', error));
      if (context.state !== 'running') context.resume().then(startWind).catch(() => {});
      else if (!windSource) startWind();
    },
    async play(name, intensity = 1) {
      if (!context || muted || !files.has(name) || name === 'wind' || name === 'sled' || name.startsWith('snowmobile-')) return;
      const buffer = await load(name);
      if (!buffer || muted || context.state !== 'running') return;
      const source = context.createBufferSource();
      const gain = context.createGain();
      gain.gain.value = LEVELS[name] * Math.max(0, Math.min(1.2, intensity));
      source.buffer = buffer;
      source.playbackRate.value = 0.94 + Math.random() * 0.12;
      source.connect(gain).connect(master);
      source.onended = () => { source.disconnect(); gain.disconnect(); };
      source.start();
    },
    setEngine, readIdlePulse,
    setSled,
    setMovementSound,
    startDrill,
    updateDrill,
    stopDrill,
    setMuted(value) {
      muted = Boolean(value);
      if (muted) {
        stopDrill();
        setMovementSound(null);
      }
      updateMaster();
    },
    setVolume(value) {
      volume = Math.max(0, Math.min(1, Number(value) || 0));
      updateMaster();
    },
    setWind,
  };
}

