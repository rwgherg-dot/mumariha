const LEVELS = {
  drill: 0.74, cast: 0.67, bite: 0.55, catch: 0.62, miss: 0.38,
  step: 0.46, step2: 0.46, ice: 0.40, splash: 0.71, wind: 1,
};

export function createGameAudio() {
  const files = new Map(Object.keys(LEVELS).map((name) => [name, fetch(new URL(`../assets/audio/${name}.wav`, import.meta.url))
    .then((response) => response.ok ? response.arrayBuffer() : null)
    .catch(() => null)]));
  const sounds = new Map();
  let context;
  let master;
  let windGain;
  let windSource;
  let windStrength = 0;
  let muted = false;
  let volume = 0.85;

  function updateMaster() {
    if (master) master.gain.setTargetAtTime(muted ? 0 : volume * 0.90, context.currentTime, 0.04);
  }

  function load(name) {
    if (!sounds.has(name)) {
      const pending = files.get(name).then((bytes) => bytes ? context.decodeAudioData(bytes) : null).catch(() => null);
      sounds.set(name, pending);
    }
    return sounds.get(name);
  }

  function setWind(strength) {
    windStrength = Math.max(0, Math.min(1, Number(strength) || 0));
    if (windGain) windGain.gain.setTargetAtTime(windStrength * 0.58, context.currentTime, 1.1);
  }

  async function startWind() {
    const buffer = await load('wind');
    if (!buffer || windSource || context.state !== 'running') return;
    windSource = context.createBufferSource();
    windSource.buffer = buffer;
    windSource.loop = true;
    windSource.loopStart = 0.18;
    windSource.loopEnd = buffer.duration - 0.18;
    windSource.connect(windGain);
    windSource.start();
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
    setMuted(value) {
      muted = Boolean(value);
      updateMaster();
    },
    setVolume(value) {
      volume = Math.max(0, Math.min(1, Number(value) || 0));
      updateMaster();
    },
    setWind,
  };
}
