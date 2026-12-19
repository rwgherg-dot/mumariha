// Instrumental arrangements of traditional Christmas tunes. Each bar starts
// with its chord, then melody notes in eighths. Uppercase C is middle C.
const songs=[
  {name:'Jingle Bells',bpm:128,beats:4,shift:0,swing:.14,bars:[
    'C E2 E2 E4','C E2 E2 E4','C E2 G2 C3 D','C E8',
    'F F2 F2 F3 F','C F2 E2 E2 E E','D D2 D2 E2 D2','G G8',
    'C E2 E2 E4','C E2 E2 E4','C E2 G2 C3 D','C E8',
    'F F2 F2 F3 F','C F2 E2 E2 E E','G G2 G2 F2 D2','C C8',
  ]},
  {name:'Deck the Halls',bpm:116,beats:4,shift:2,swing:.04,bars:[
    'C G3 F E2 D2','C C2 D2 E2 C2','G D E F D E3 D','C C2 H2 C4',
    'C G3 F E2 D2','C C2 D2 E2 C2','G D E F D E3 D','C C2 H2 C4',
    'G D3 E F2 D2','C E3 F G2 D2','D E F G A B2 c2','G B2 A2 G4',
    'C G3 F E2 D2','C C2 D2 E2 C2','F A A A A G3 F','C E2 D2 C4',
  ]},
  {name:'We Wish You a Merry Christmas',bpm:114,beats:3,shift:-3,swing:0,bars:[
    'G -4 G2','C c2 c d c B','F A2 A2 A2','D d2 d e d c','G B2 G2 G2',
    'E e2 e f e d','Am c2 A2 G G','G A2 d2 B2','C c4 G2',
    'C c2 c2 c2','G B4 B2','Am c2 B2 A2','G G4 G2',
    'E e2 d d c B','Am G2 G2 G G','G A2 d2 B2','C c6',
  ]},
];
const notes={L:-5,H:-1,C:0,D:2,E:4,F:5,G:7,A:9,B:11,c:12,d:14,e:16,f:17};
const chords={C:[0,4,7],F:[5,9,12],G:[-5,-1,2],D:[2,6,9],Am:[-3,0,4],E:[4,8,11]};

// Generate a compact bank of one-shots once, instead of a PCM buffer for
// the entire playlist. The browser resamples each instrument to concert pitch.
function instruments(context) {
  const rate=24000;
  const bank={};
  let seed=127;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2147483648)-1;
  function sample(name,length,fn) {
    const b=context.createBuffer(1,Math.ceil(length*rate),rate),v=b.getChannelData(0);
    for(let i=0;i<v.length;i++){
      const t=i/rate;
      v[i]=fn(t,1643.84*t)*Math.min(1,(length-t)*60);
    }
    bank[name]=b;
  }
  const sin=Math.sin,exp=Math.exp;
  sample('keys',2.4,(t,a)=>Math.min(1,t*280)*(
    (sin(a)+.38*sin(a*1.002))*exp(-1.85*t)*.57+
    (.31*sin(2.003*a)+.17*sin(3.008*a)+.09*sin(5.03*a))*exp(-4.4*t)+.06*random()*exp(-65*t)));
  sample('strings',4.2,(t,a)=>{
    const phase=a+.19*sin(33*t);
    return Math.min(1,t*9)*(.28*sin(phase)+.23*sin(phase*.994)+.25*sin(phase*1.006)
      +.15*sin(phase*2.002)+.085*sin(phase*3.01)+.02*random());
  });
  sample('bass',1,(t,a)=>Math.min(1,t*230)*(.77*sin(a)+.22*sin(a*2)+.09*sin(a*3))*exp(-4.5*t));
  sample('chime',3,(t,a)=>Math.min(1,t*160)*exp(-2.2*t)*(.7*sin(a)+.21*sin(a*2.74)+.13*sin(a*5.42)));
  sample('kick',.4,t=>sin(345*t+23*(1-exp(-38*t)))*exp(-13*t));
  let prev=0;
  sample('bells',.29,t=>{
    const n=random(),h=n-prev;prev=n;
    return exp(-16*t)*(.18*h+.13*sin(25700*t)+.19*sin(32460*t)+.12*sin(38750*t));
  });
  sample('brush',.25,t=>(.4*random()+.25*sin(1180*t))*exp(-21*t));
  return bank;
}

export function radioAudio(context,master) {
  const bank=instruments(context);
  const channel=context.createGain();
  channel.gain.value=0;
  channel.connect(master);
  const room=context.createDelay(.3),returnGain=context.createGain();
  room.delayTime.value=.093;
  returnGain.gain.value=.12;
  channel.connect(room).connect(returnGain).connect(master);
  let index=0,bar=0,next=0,timer=null,prev=0;
  function play(name,at,pitch,volume,length) {
    const source=context.createBufferSource(),gain=context.createGain();
    source.buffer=bank[name];
    source.playbackRate.value=2**(pitch/12);
    gain.gain.setValueAtTime(volume,at);
    gain.gain.setTargetAtTime(0,at+length,.036);
    source.connect(gain).connect(channel);
    source.start(at);
    source.stop(at+length+.2);
  }
  function schedule() {
    const now=context.currentTime;
    if(next<now) next=now+.018;
    if(next>now+.48) return;
    const song=songs[index],beat=60/song.bpm;
    const [key,...line]=song.bars[bar].split(' ');
    const chord=chords[key].map(n=>n+song.shift);
    const duration=beat*song.beats;
    const strings=index===2 || (index===0 && bar>=16);
    for(const n of chord) play('strings',next,n-12,.085,duration*.93);
    for(let j=0;j<song.beats;j++) {
      const t=next+j*beat;
      if(j===0 || j===2 && song.beats===4) {
        play('bass',t,chord[j===0?0:2]-24,.32,beat*1.22);
        play('kick',t,0,.165,.31);
      } else {
        play('brush',t,0,.11,.21);
        chord.forEach((n,k)=>play('keys',t+k*.011,n,.104,beat*.53));
      }
      play('bells',t,0,j%2?.13:.075,.19);
      play('bells',t+beat*(.5+song.swing),2,.09,.16);
    }
    let count=0;
    for(const token of line) {
      const steps=Number(token.slice(1))||1;
      const t=next+beat*(count*.5+(count%2)*song.swing);
      if(token[0]!=='-') {
        const pitch=notes[token[0]]+song.shift;
        play('keys',t,pitch,.34,beat*steps*.47);
        if(strings) play('strings',t,pitch,.22,beat*steps*.43);
        if(!strings || steps>=3) play('chime',t,pitch+12,.145,beat*steps*.53);
      }
      count+=steps;
    }
    next+=duration;
    if(++bar===song.bars.length) {bar=0;index=(index+1)%songs.length;next+=.36;}
  }
  return level=>{
    if(level>0 && timer===null) {
      schedule();
      timer=setInterval(schedule,180);
    }
    if(!level && timer!==null) {clearInterval(timer);timer=null;}
    if(Math.abs(prev-level)>.005 || !level && prev) {
      channel.gain.setTargetAtTime(level*.81,context.currentTime,level ? .13 : .07);
      prev=level;
    }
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
