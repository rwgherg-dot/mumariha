import { chromium } from 'playwright';
import fs from 'node:fs';
const browser = await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--enable-webgl','--disable-dev-shm-usage']});
const page = await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true});
page.on('pageerror', e => console.error(e));
page.on('console', m=> {if(m.type()==='error') console.error(m.text().slice(0,800))});
const html=fs.readFileSync('index.html','utf8').replace(/<script type="module"[^>]*><\/script>/g,'').replace('https://unpkg.com/three@0.170.0/examples/jsm/', './reel/node_modules/three/examples/jsm/');
await page.route('**/*',route=>{
  const url = new URL(route.request().url());
  if(url.hostname!=='127.0.0.1')return route.abort();
  if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:html});
  return route.continue();
});
await page.goto('http://127.0.0.1:8080/');
await page.evaluate(async()=>{
  document.getElementById('game').hidden=false;
  document.getElementById('game').dataset.screen='graphics';
  document.getElementById('game').classList.add('menu-background');
  document.getElementById('loading').hidden=true;
  document.getElementById('graphics-screen').hidden=false;
  const {createGraphics}=await import('/js/33-graphics.js');
  createGraphics(()=>{});
  await document.fonts.ready;
});
const shots=[];
for(const [i,preset] of ['fast','medium','high','max','medium'].entries()) {
  await page.selectOption('#graphics-preset',preset);
  await page.locator('.graphics-scroll').evaluate((el,bottom)=>el.scrollTop=bottom?el.scrollHeight:0,i===4);
  const bytes=await page.locator('#graphics-screen').screenshot({animations:'disabled'});
  if(i===0||i===3||i===4)fs.writeFileSync('output/menu-'+(i===4?'controls':preset)+'.png',bytes);
  shots.push('data:image/png;base64,'+bytes.toString('base64'));
}
await page.evaluate(async shots=>{
  const {studio}=await import('/reel/studio.js');
  window.shoot=await studio(shots);
},shots);
for(let f=0;f<480;f++){
  const result=await page.evaluate(f=>window.shoot(f),f);
  fs.writeFileSync('frames/'+String(f).padStart(4,'0')+'.jpg',Buffer.from(result.frame.split(',')[1],'base64'));
  if(result.clean)fs.writeFileSync('output/'+result.name+'.png',Buffer.from(result.clean.split(',')[1],'base64'));
  if(f===32)fs.copyFileSync('frames/0032.jpg','output/cover.jpg');
  if(f%60===0)console.log(f,'/480');
}
await browser.close();

// Original 120 bpm plucked melody, bass and percussion.
const rate=44100, samples=Buffer.alloc(16*rate*2), tau=Math.PI*2;
let seed=23, previous=0;
for(let i=0;i<16*rate;i++){
  const t=i/rate, k=Math.floor(t*2), s=t%0.5, bar=Math.floor(t/2);
  const n=(seed=seed*16807%2147483647)/1073741824-1, hi=n-previous;
  previous=n;
  const root=[110,87.307,130.813,97.999][bar%4];
  const kick=Math.sin(tau*(51*s+1.6*(1-Math.exp(-s*40))))*Math.exp(-s*15)*.59;
  const bass=Math.sin(tau*root/2*s)*Math.min(1,60*s)*Math.exp(-s*4)*.26;
  const clap=k%2?n*Math.exp(-s*22)*.21:0;
  const hat=hi*Math.exp(-(s%.25)*75)*.074;
  let chime=0;
  for(let j=0;j<5;j++){
    const step=Math.floor(t*4)-j;
    if(step<0)continue;
    const age=t-step/4;
    const note=[64,0,69,72,0,71,0,67,65,0,69,0,72,76,0,72,67,0,64,67,0,72,0,76,74,0,71,0,67,0,62,0][step%32];
    if(!note)continue;
    const phase=tau*440*2**((note-69)/12)*age;
    chime+=(Math.sin(phase)+.28*Math.sin(phase*2.006))*Math.min(1,age*160)*Math.exp(-age*5)*.165;
  }
  samples.writeInt16LE(Math.round(30000*Math.tanh(kick+bass+clap+hat+chime)),2*i);
}
fs.writeFileSync('beat.raw',samples);
