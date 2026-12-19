// Live performances from Wikimedia Commons. Source pages:
// https://commons.wikimedia.org/wiki/File:J_I_N_G_L_E_Bells_Performed_by_U.S._Navy_Band_at_DAR_Constitution_Hall_in_Washington.webm
// https://commons.wikimedia.org/wiki/File:Joy_To_The_World.ogg
// https://commons.wikimedia.org/wiki/File:Silent_Night_(choral).ogg
const root='https://upload.wikimedia.org/wikipedia/commons/transcoded/';
const concert='J_I_N_G_L_E_Bells_Performed_by_U.S._Navy_Band_at_DAR_Constitution_Hall_in_Washington.webm';
const tracks=[
  root+'9/90/'+concert+'/'+concert+'.240p.vp9.webm',
  root+'4/4b/Joy_To_The_World.ogg/Joy_To_The_World.ogg.mp3',
  root+'a/a0/Silent_Night_%28choral%29.ogg/Silent_Night_%28choral%29.ogg.mp3',
];

// First full refrain in the concert, first downbeats in the choral recordings.
const cues=[43.03,.96,1.02];

// Stream only the current track. Route the audio through the same volume
// control as the lake, without decoding a whole concert into a PCM buffer.
export function radioAudio(context,master) {
  const song=new Audio();
  song.crossOrigin='anonymous';
  song.preload='none';
  const channel=context.createGain();
  channel.gain.value=0;
  context.createMediaElementSource(song).connect(channel).connect(master);
  let index=0,level=0,failures=0,pauseTimer,retryTimer,blocked=false;
  let outsideSince=null;
  function cue() {
    if(song.readyState>=1 && song.duration>cues[index]) song.currentTime=cues[index];
  }
  song.onloadedmetadata=cue;
  function play() {
    if(!level) return;
    if(!song.src) song.src=tracks[index];
    blocked=false;
    song.play().catch(error=>{
      if(error.name==='NotAllowedError') blocked=true;
      // The media error event handles network and unsupported format errors.
    });
  }
  function next() {
    index=(index+1)%tracks.length;
    song.src=tracks[index];
    play();
  }
  song.onended=next;
  song.onplaying=()=>{failures=0;};
  song.onerror=()=>{
    clearTimeout(retryTimer);
    if(++failures>=tracks.length) {
      failures=0;
      retryTimer=setTimeout(next,30000);
    } else next();
  };
  function setLevel(value) {
    const started=level>0;
    if(Math.abs(value-level)<.005 && started===(value>0)) return;
    level=value;
    channel.gain.setTargetAtTime(level*.68,context.currentTime,.09);
    if(!started && level) {
      clearTimeout(pauseTimer);
      if(outsideSince!==null && performance.now()-outsideSince>2000) cue();
      outsideSince=null;
      play();
    } else if(started && !level) {
      outsideSince=performance.now();
      pauseTimer=setTimeout(()=>song.pause(),380);
    }
  }
  setLevel.resume=()=>{if(blocked && level) play();};
  return setLevel;
}

export function fireworkSound(context,master) {
  const buffer=context.createBuffer(1,context.sampleRate,context.sampleRate);
  const data=buffer.getChannelData(0);
  for(let i=0;i<data.length;i++) data[i]=(Math.random()*2-1)*Math.exp(-6*i/data.length);
  const source=context.createBufferSource(),filter=context.createBiquadFilter();
  filter.type='lowpass';filter.frequency.value=520;
  source.buffer=buffer;
  source.connect(filter).connect(master);
  source.start();
}
