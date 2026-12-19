// Instrumental bell arrangements in eighth notes. No external streams.
const tunes=[
  [4,.238,[
    'E4 E4 E8 E4 E4 E8','E4 G4 C6 D2 E16',
    'F4 F4 F6 F2 F4 E4 E4 E2 E2','E4 D4 D4 E4 D8 G8',
    'E4 E4 E8 E4 E4 E8','E4 G4 C6 D2 E16',
    'F4 F4 F6 F2 F4 E4 E4 E2 E2','G4 G4 F4 D4 C16',
  ],['C','C','F','G','C','C','F','C']],
  [3,.259,[
    'c4 c2 d2 c2 B2','A4 A4 A4','d4 d2 e2 d2 c2','B4 G4 G4',
    'e4 e2 f2 e2 d2','c4 A4 G2 G2','A4 d4 B4','c8 G4',
    'c4 c4 c4','B8 B4','c4 B4 A4','G8 d4',
    'e4 d2 c2 B2 A2','G4 G4 G2 G2','A4 d4 B4','c12',
  ],['C','F','D','G','E','A','G','C','C','G','A','G','C','C','G','C']],
];
const pitch={C:0,D:2,E:4,F:5,G:7,A:9,B:11,c:12,d:14,e:16,f:17};
function score(context) {
  const rate=22050;
  const length=tunes.reduce((sum,[beats,step,bars])=>sum+beats*2*step*bars.length+1,0);
  const buffer=context.createBuffer(1,Math.ceil(length*rate),rate);
  const data=buffer.getChannelData(0);
  // Cache the bell strikes at each pitch instead of scheduling hundreds of nodes.
  const samples=new Map();
  function note(time,key,gain) {
    if(!samples.has(key)) {
      const w=2*Math.PI*261.626*2**(key/12);
      const sample=new Float32Array(rate*1.35);
      for(let i=0;i<sample.length;i++) {
        const t=i/rate, angle=w*t;
        sample[i]=Math.min(1,t*150)*Math.exp(-4.3*t)*(Math.sin(angle)
          +.33*Math.sin(angle*2.008)+.2*Math.sin(angle*3.99)*Math.exp(-7*t));
      }
      samples.set(key,sample);
    }
    const start=Math.floor(time*rate),sample=samples.get(key);
    for(let i=0;i<sample.length && i+start<data.length;i++) data[start+i]+=sample[i]*gain;
  }
  let time=.1;
  for(const [beats,step,bars,chords] of tunes) {
    bars.forEach((bar,i)=>{
      const root=pitch[chords[i]]-12;
      for(let j=0;j<beats*2;j+=2) {
        note(time+j*step,root+(j?7:0),.16);
        note(time+(j+1)*step,root+12,.085);
      }
      let at=time;
      for(const token of bar.split(' ')) {
        note(at,pitch[token[0]]+12,.28);
        at+=Number(token.slice(1))*step/(beats===4?4:2);
      }
      time+=step*beats*2;
    });
    time+=1;
  }
  return buffer;
}

export function radioAudio(context,master) {
  const channel=context.createGain();
  const filter=context.createBiquadFilter();
  filter.type='lowpass';filter.frequency.value=3500;
  channel.gain.value=0;
  filter.connect(channel).connect(master);
  let source,buffer,prev=0;
  return level=>{
    if(level>0 && !source) {
      buffer ||= score(context);
      source=context.createBufferSource();
      source.buffer=buffer;source.loop=true;
      source.connect(filter);source.start(0,(Date.now()/1000)%buffer.duration);
    }
    if(Math.abs(prev-level)>.005 || level===0 && prev!==0) {
      channel.gain.setTargetAtTime(level*.62,context.currentTime,.12);
      prev=level;
    }
    if(!level && source) {source.stop(context.currentTime+.5);source=null;}
  };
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
