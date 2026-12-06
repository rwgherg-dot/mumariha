const SOUND_FILES = {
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

    setTimeout(() => {
      try { src.stop(); } catch {}
      try { src.disconnect(); g.disconnect(); } catch {}
    }, 60);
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
        windGain.gain.value = windStrength * 0.58;
        windGain.connect(master);
        for (const name of files.keys()) load(name);
      }
      if (context.state !== 'running') context.resume().then(startWind).catch(() => {});
      else if (!windSource) startWind();
    },
    async play(name, intensity = 1) {
      if (!context || muted || !files.has(name) || name === 'wind') return;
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
