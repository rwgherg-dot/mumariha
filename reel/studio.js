import * as T from 'three';
import {createWorld} from '../js/04-world.js';
import {createTipUpModel} from '../js/21-tackle-models.js';
import {makeHoleTemplate} from '../js/05-ice.js';
import {createSnowmobileModel} from '../js/12-snowmobile.js';

export async function studio(shots) {
  const menu=await Promise.all(shots.map(async url=>{
    const im=new Image(); im.src=url; await im.decode(); return im;
  }));
  const W=720,H=1280, lime='#e3ff52',white='#ffffff',ink='#101616';
  const surface=()=>Object.assign(document.createElement('canvas'),{width:W,height:H});
  const film=surface(), ctx=film.getContext('2d',{alpha:false});
  const renderer=new T.WebGLRenderer({canvas:surface(),antialias:true,preserveDrawingBuffer:true});
  renderer.setSize(W,H,false);
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.05;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(52,W/H,.045,2000);
  const world=createWorld(scene);
  world.setViewportHeight(H);
  const base=new T.Vector3(-23,0,0);
  const hole=makeHoleTemplate(), rig=createTipUpModel({design:'wood',flagHeight:.55,trimColor:0xff3612,price:1});
  scene.add(hole,rig);
  hole.position.copy(base);rig.position.copy(base);
  const arm=rig.getObjectByName('arm');
  const sled=createSnowmobileModel(scene,{illuminate:true,shadows:false});
  sled.root.position.copy(base).add(new T.Vector3(-1.1,0,-3.1));
  sled.root.rotation.y=.35;
  sled.setRiderVisible(false);
  sled.setHeadlight(false);
  const clamp=x=>Math.max(0,Math.min(x,1));
  const ease=x=>{x=clamp(x);return x*x*(3-2*x)};
  const normal={shadows:2048,distance:2000,trees:100,snow:100,reflections:1,detail:1,filtering:8};
  const low={shadows:0,distance:400,trees:50,snow:25,reflections:0,detail:0,filtering:1};
  function quality(options) {
    renderer.shadowMap.enabled=!!options.shadows;
    world.applyGraphics(options);
    camera.far=options.distance;
    camera.updateProjectionMatrix();
  }
  quality(normal);
  function paint(time,subject,angle,range,height,aim) {
    camera.position.copy(subject).add(new T.Vector3(Math.sin(angle)*range,height,Math.cos(angle)*range));
    camera.lookAt(subject.x,subject.y+aim,subject.z);
    world.setNetworkClock(time);
    world.update(1/30,camera);
    renderer.render(scene,camera);
    ctx.drawImage(renderer.domElement,0,0);
  }
  function snap() {
    const pic=surface();
    pic.getContext('2d').drawImage(film,0,0);
    return pic;
  }
  function shade(a,b,opacity=.88) {
    const g=ctx.createLinearGradient(0,a,0,b);
    g.addColorStop(0,'rgba(6,17,25,'+opacity+')');g.addColorStop(1,'rgba(6,17,25,0)');
    ctx.fillStyle=g;ctx.fillRect(0,Math.min(a,b),W,Math.abs(b-a));
  }
  function label(txt,x,y,size,color=white,width=585) {
    ctx.fillStyle=color;
    ctx.font='bold '+size+'px "DejaVu Sans",sans-serif';
    ctx.fillText(txt,x,y,width);
  }
  function tag(txt,x,y,color=lime) {
    ctx.font='bold 21px "DejaVu Sans"';
    const width=ctx.measureText(txt).width+30;
    ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x,y,width,39,9);ctx.fill();
    label(txt,x+15,y+27,21,ink);
  }
  function headline(kicker,a,b,progress) {
    shade(0,510,.94);
    ctx.save();ctx.translate(0,22*(1-ease(progress*6)));
    tag(kicker,44,124);
    label(a,41,240,64);
    label(b,41,314,64,lime);
    ctx.restore();
  }
  function panel(i,progress,bottom=false) {
    ctx.fillStyle='rgba(9,19,25,.54)';ctx.fillRect(0,0,W,H);
    const im=menu[i],w=572,h=im.height*w/im.width;
    const y=380+18*(1-ease(progress*4));
    const visible=Math.min(h,615);
    ctx.save();
    ctx.beginPath();ctx.roundRect(44,y,w,visible,24);ctx.clip();
    ctx.drawImage(im,44,y-(bottom?h-visible:0),w,h);
    ctx.restore();
  }
  let backdrop,before,after;
  return function shoot(frame) {
    const t=frame/30;
    let clean,name;
    if(t<2.5) {
      const p=t/2.5,age=Math.max(0,t-.4);
      arm.rotation.z=1.31*Math.exp(-age*10)*Math.cos(age*17);
      paint(24+t,base,.62-.52*p,1.64-.32*p,.79-.27*p,.24);
      if(frame===32){clean=film.toDataURL();name='ice'}
      if(frame===74)backdrop=snap();
      headline('МУМАРИХА','Настрой графику','под свой телефон',t);
    } else if(t<5.5) {
      const p=t-2.5,i=Math.min(3,Math.floor(p/.75));
      ctx.drawImage(backdrop,0,0);
      panel(i,p);
      headline('НАСТРОЙКИ  /  ГРАФИКА','Четыре режима','качества',p);
      for(let j=0;j<4;j++) {
        ctx.fillStyle=j<=i?lime:'#ffffff55';ctx.fillRect(44+j*145,1020,136,6);
      }
    } else if(t<9.5) {
      const p=t-5.5;
      if(!before) {
        const view=()=>paint(31,sled.root.position,1.08,5.6,1.17,.54);
        quality(low);view(); before=snap();
        quality(normal);view();after=snap();
      }
      if(frame===178){clean=before.toDataURL();name='light-scene'}
      if(frame===268){clean=after.toDataURL();name='full-scene'}
      const split=W*(1-ease((p-.85)/2.25));
      ctx.drawImage(after,0,0);
      ctx.save();ctx.beginPath();ctx.rect(0,0,split,H);ctx.clip();ctx.drawImage(before,0,0);ctx.restore();
      ctx.fillStyle=lime;if(split>0&&split<W)ctx.fillRect(split-2,0,4,H);
      headline('ОДИН РАКУРС','Тени, лес','и отражения',p);
      shade(1280,800,.78);
      if(split>155)tag('МИНИМУМ',44,955,white);
      if(split<450)tag('МАКСИМУМ',439,955);
    } else if(t<12.5) {
      const p=t-9.5;
      ctx.drawImage(after,0,0);
      panel(4,p,true);
      headline('РУЧНАЯ НАСТРОЙКА','13 параметров','от FPS до снега',p);
    } else {
      const p=(t-12.5)/3.5;
      if(frame===375)sled.setHeadlight(true);
      renderer.toneMappingExposure=1.35;
      paint(785+15*p,sled.root.position,-.42+.86*p,5.15-1.22*p,1.42-.76*p,.53);
      if(frame===423){clean=film.toDataURL();name='evening'}
      headline('МУМАРИХА','Плавность','или максимум?',t-12.5);
      shade(H,817,.73);
      label('А ты что выберешь?',44,991,36);
    }
    return {frame:film.toDataURL('image/jpeg',.955),clean,name};
  };
}
