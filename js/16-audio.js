const SOUND_FILES = {
  'lake-ice-long-1': 'ice_crack.mp3', 'lake-ice-long-2': 'ice_crack.mp3', 'lake-ice-long-3': 'ice_crack.mp3',
  'lake-ice-1': 'ice_crack.mp3', 'lake-ice-2': 'ice_crack.mp3',
  'lake-ice-3': 'ice_crack.mp3', 'lake-ice-4': 'ice_crack.mp3',
  'ice-crack': 'ice_crack.mp3',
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
  wind: 'wind.mp3',
  blizzard: 'blizzard.mp3',
};

const LEVELS = {
  'lake-ice-long-1': 0.65, 'lake-ice-long-2': 0.65, 'lake-ice-long-3': 0.65,
  'lake-ice-1': 0.65, 'lake-ice-2': 0.65, 'lake-ice-3': 0.65, 'lake-ice-4': 0.65,
  'ice-crack': 0.65,
  drill: 0.74, cast: 0.67, bite: 0.55, catch: 0.62, miss: 0.38,
  step: 0.46, step2: 0.50, ice: 0.40, splash: 0.71, wind: 0.65, blizzard: 0.85,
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
  let blizzardGain;
  let blizzardSource;
  let lastIceCrack = -Infinity;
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
    if (!context) return;
    const now = context.currentTime;
    const stormTarget = windStrength > 0.55 ? Math.min(1, (windStrength - 0.55) / 0.35) : 0;
    if (windGain) {
      const baseWind = (0.20 + windStrength * 0.45) * (1 - stormTarget * 0.45) * LEVELS.wind;
      windGain.gain.setTargetAtTime(baseWind, now, 1.2);
    }
    if (blizzardGain) {
      // При начале бури звук метели плавно усиливается ~15 секунд, а при стихании плавно затухает
      const rampTime = stormTarget > 0 ? 5.0 : 2.8;
      blizzardGain.gain.setTargetAtTime(stormTarget * LEVELS.blizzard, now, rampTime);
    }
  }

  async function startWind() {
    if (!context || context.state !== 'running') return;
    if (!windSource) {
      const windBuffer = await load('wind');
      if (windBuffer && !windSource && context.state === 'running') {
        const pad = Math.min(0.15, windBuffer.duration * 0.05);
        windSource = context.createBufferSource();
        windSource.buffer = windBuffer;
        windSource.loop = true;
        windSource.loopStart = pad;
        windSource.loopEnd = Math.max(pad + 0.1, windBuffer.duration - pad);
        windSource.connect(windGain);
        windSource.start();
      }
    }
    if (!blizzardSource) {
      const blizzardBuffer = await load('blizzard');
      if (blizzardBuffer && !blizzardSource && context.state === 'running') {
        const pad = Math.min(0.15, blizzardBuffer.duration * 0.05);
        blizzardSource = context.createBufferSource();
        blizzardSource.buffer = blizzardBuffer;
        blizzardSource.loop = true;
        blizzardSource.loopStart = pad;
        blizzardSource.loopEnd = Math.max(pad + 0.1, blizzardBuffer.duration - pad);
        blizzardSource.connect(blizzardGain);
        blizzardSource.start();
      }
    }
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
    drillWanted = true;
    if (!context || muted) return;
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
    if (!drillSource || !drillGain || !context) return;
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

  function setEngine(active, speed, throttle) {
    if (!context || !engineSources.some(Boolean)) return;
    const movement = Math.min(1, Math.abs(speed) / 15);
    const load = Math.abs(throttle);
    const revs = Math.min(1, movement * (0.42 + 0.23 * load) + 0.39 * load);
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
      idle.gain.gain.setTargetAtTime(active ? 0.8 * (1 - (rev ? mix : 0)) : 0, now, 0.22);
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
    unlock() {
      const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!Context) return;
      if (!context) {
        context = new Context();
        master = context.createGain();
        master.gain.value = muted ? 0 : volume * 0.90;
        master.connect(context.destination);
        windGain = context.createGain();
        windGain.gain.value = Math.max(0.15, windStrength * 0.55) * LEVELS.wind;
        windGain.connect(master);
        blizzardGain = context.createGain();
        blizzardGain.gain.value = 0;
        blizzardGain.connect(master);
        for (const name of files.keys()) load(name);
      }
      startEngine().catch((error) => console.warn('[audio] Не удалось запустить двигатель:', error));
      startSled().catch((error) => console.warn('[audio] Не удалось запустить звук корыта:', error));
      if (context.state !== 'running') context.resume().then(startWind).catch(() => {});
      else if (!windSource || !blizzardSource) startWind();
    },
    async play(name, intensity = 1) {
      if (!context || muted || !files.has(name) || name === 'wind' || name === 'blizzard' || name === 'sled' || name.startsWith('snowmobile-')) return;
      if (name.startsWith('lake-ice') || name === 'ice-crack') {
        const now = context.currentTime;
        if (lastIceCrack < 0) {
          lastIceCrack = now - Math.random() * 30;
          return;
        }
        const minGap = 230 + Math.random() * 30;
        if (now - lastIceCrack < minGap) return;
        lastIceCrack = now;
      }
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
    setEngine,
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

