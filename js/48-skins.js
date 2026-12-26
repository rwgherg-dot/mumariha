import * as T from 'three';

export const categories=['Снегоход','Ледобур','Рыбак'];
export const catalog=[
  [
    ['Стандарт',0,0xe8501c,0x1b1e24,0xffc21a,'Заводская сборка'],
    ['Полярник',28000,0xe9f5ff,0x153556,0x15c9ff,'Высокое стекло и экспедиционные кофры'],
    ['Ралли',36000,0x141820,0x343a45,0xff4924,'Заднее антикрыло и спортивные воздухозаборники'],
    ['Спасатель',42000,0xee3425,0xf6f6eb,0xffcc30,'Медицинские контейнеры и сигнальная дуга'],
    ['Северное сияние',60000,0x562aba,0x132243,0x47ffdd,'Боковые световые полосы и парные плавники'],
  ],[
    ['Ручной',0,0x861828,0x41494e,0x94a9b5,'Классический бур'],
    ['Шторм',8000,0x027fb8,0x142436,0x9eefff,'Ребристый узел и широкая защитная шайба'],
    ['Турбо',12000,0xfb6221,0x312c29,0xffbc47,'Угловой редуктор с кассетой'],
    ['Золотой лёд',16000,0xf3b732,0x252326,0xffe6a1,'Латунные кольца и гранёная муфта'],
    ['Пульсар',21000,0xe03976,0x241e47,0x5dfdeb,'Световые кольца и двойной кожух'],
  ],[
    ['Рыболов',0,0x232633,0x141821,0x777f90,'Чёрная мембранная куртка, шлем и зеркальная маска'],
    ['Дед Мороз',14000,0xb51b2b,0x981e26,0xfff4df,'Колпак с помпоном, борода и меховая опушка'],
    ['Спасатель',19000,0xf36419,0x2a3445,0xeaf877,'Каска с фонарём и сигнальный жилет'],
    ['Сноубордист',24000,0x1e4c87,0x101f3c,0x45e6f4,'Закрытый шлем и зеркальная маска'],
    ['Полярный медведь',32000,0xe3e8ec,0xb1c3da,0x374460,'Меховой капюшон с ушами и мордочкой'],
  ],
].flatMap((list,slot)=>list.map(([name,price,main,base,accent,detail],id)=>
  ({slot,id,name,price,main,base,accent,detail})));

function variant(slot,id) { return catalog.find(item=>item.slot===slot && item.id===id) || catalog[slot*5]; }

// Only rebuild attachments when a player changes their outfit.
function attachment(parent,slot,build) {
  let active=0,group;
  return (raw,force=false)=>{
    if(!force&&active===(raw||0)) return;
    const item=variant(slot,raw);
    if(!force&&active===item.id) return;
    active=item.id;
    if(group) {
      group.removeFromParent();
      group.traverse(part=>{if(part.isMesh){part.geometry.dispose();part.material.dispose();}});
    }
    group=new T.Group();
    parent.add(group);
    function add(geo,color,x,y,z,glow=false) {
      const mat=new T.MeshStandardMaterial({color,roughness:.58,metalness:slot===2 ? .01 : .28});
      if(glow) {mat.emissive.setHex(color);mat.emissiveIntensity=1.35;}
      const mesh=new T.Mesh(geo,mat);
      mesh.position.set(x,y,z);
      group.add(mesh);
      return mesh;
    }
    const box=(c,x,y,z,w,h,d,glow)=>add(new T.BoxGeometry(w,h,d),c,x,y,z,glow);
    const oval=(c,x,y,z,w,h,d,glow)=>{
      const part=add(new T.SphereGeometry(1,16,10),c,x,y,z,glow);
      part.scale.set(w,h,d);
      return part;
    };
    const tube=(c,y,r,h,glow)=>add(new T.CylinderGeometry(r,r,h,16),c,0,y,0,glow);
    build(item,{group,add,box,oval,tube});
  };
}

export function sledStyle(chassis,body,ski,bars,coat,primary,secondary,accent,extra=[]) {
  const sources=[primary,secondary,accent].map(c=>new T.Color(c));
  let masks,factory;
  const change=attachment(chassis,0,({id,main,base,accent:trim},{box})=>{
    if(!masks) masks=[body.geometry,ski,...bars.children.map(part=>part.geometry),...extra.map(part=>part.geometry??part)].filter(g=>g?.attributes.color).map(g=>{
      const attr=g.attributes.color;
      const indices=[[],[],[]],c=new T.Color();
      for(let i=0;i<attr.count;i++) {
        c.fromBufferAttribute(attr,i);
        const j=sources.findIndex(s=>Math.abs(s.r-c.r)+Math.abs(s.b-c.b)+Math.abs(s.g-c.g)<.00001);
        if(j>=0) indices[j].push(i);
      }
      return {attr,indices};
    });
    const palette=id?[main,base,trim].map(c=>new T.Color(c)):factory?[new T.Color(factory),sources[1],sources[2]]:sources;
    for(const {attr,indices} of masks) {
      indices.forEach((list,k)=>{const c=palette[k]; for(const i of list) attr.setXYZ(i,c.r,c.g,c.b);});
      attr.needsUpdate=true;
    }
    if(!id) return;
    for(const side of [-1,1]) {
      if(id===1 || id===3) {
        box(main,.318*side,.804,-.986,.245,.313,.425);
        box(base,.318*side,.97,-.986,.257,.056,.44);
        box(trim,.444*side,.82,-.99,.012,.044,.33);
        if(id===3) box(trim,.445*side,.82,-.99,.015,.19,.044);
      }
      if(id===2) {
        box(base,.19*side,1.05,-1.13,.034,.29,.07);
        for(let i=0;i<3;i++) box(trim,side*.235,.73,.45+.085*i,.036,.135,.04).rotation.x=.32;
      }
      if(id===3) box(base,.215*side,1.15,-1.18,.035,.54,.035);
      if(id===4) {
        box(trim,side*.574,.44,-.31,.025,.023,.88,true);
        box(main,side*.24,.991,-1.03,.04,.32,.18).rotation.x=-.58;
        box(trim,side*.24,1.1,-1.09,.046,.045,.195,true).rotation.x=-.58;
      }
    }
    if(id===1) {
      const glass=box(0x779eb9,0,1.27,.41,.53,.39,.025);
      glass.rotation.x=-.35;
      Object.assign(glass.material,{transparent:true,opacity:.38,depthWrite:false});
    }
    if(id===2) box(trim,0,1.185,-1.13,.69,.038,.15).rotation.x=-.14;
    if(id===3) box(trim,0,1.425,-1.18,.51,.069,.085,true);
  });
  let lastSuit;
  return (skins,color)=>{
    const repaint=color!==factory;
    factory=color;
    change(skins?.[0],repaint&&!skins?.[0]);
    const suit=skins?.[2]||0;
    if(suit!==lastSuit) {coat.color.setHex(suit?variant(2,suit).main:0x263e48);lastSuit=suit;}
  };
}

export function drillStyle(rotor,blade,packed=false) {
  const original=blade.color.clone();
  return attachment(rotor,1,({id,main,base,accent},{group,tube,box})=>{
    blade.color.copy(original);
    if(!id) return;
    blade.color.setHex(main);
    if(packed) {group.rotation.x=-Math.PI/2;group.position.z=.38;group.scale.setScalar(.68);}
    tube(base,.845,.037,.27);
    if(id===1) {
      tube(main,.695,.093,.027);
      for(let i=0;i<5;i++) tube(accent,.76+i*.043,.048,.014);
    }
    if(id===2) {
      box(main,0,.865,-.025,.136,.146,.15);
      box(base,0,.86,-.122,.13,.11,.08);
      box(accent,0,.89,-.164,.094,.015,.008);
    }
    if(id===3) {
      for(const y of [.7,.765,.949,.995]) tube(main,y,.049,.026);
      box(accent,0,.86,0,.076,.114,.076).rotation.y=.785;
    }
    if(id===4) for(const y of [.765,.931]) {
      tube(main,y,.057,.101);tube(accent,y,.06,.021,true);
    }
  });
}

export function suitStyle(head,torso,m) {
  const originals=[...new Set([m.coat,m.hat,m.trim,m.knee,m.mitten])].map(mat=>
    [mat,mat.color.clone(),mat.map]);
  const hat=head.getObjectByName('winter-hat');
  const coat=attachment(torso,2,({id,accent},{box,oval})=>{
    if(id===1) {
      oval(accent,0,.496,.04,.37,.09,.338);
      for(let i=0;i<3;i++) oval(0xffcb55,0,.12+i*.1,.515,.022,.022,.018);
    }
    if(id===2) for(const side of [-1,1]) {
      box(accent,.216*side,.305,.391,.059,.37,.042).rotation.x=-.53;
      box(accent,.221*side,.22,-.251,.065,.32,.028);
    }
    if(id===3) oval(accent,0,.54,.055,.284,.064,.238);
    if(id===4) oval(0xfaf8eb,0,.217,.403,.201,.232,.127);
  });
  const face=attachment(head,2,({id,main,base,accent},{add,box,oval})=>{
    hat.visible=!id;
    for(const [mat,color,map] of originals) {
      mat.color.copy(color); mat.map=map;
      if(id) {mat.map=null;mat.color.setHex(mat===m.coat?main:mat===m.trim?accent:base);}
      mat.needsUpdate=true;
    }
    if(id===1) {
      add(new T.ConeGeometry(.19,.28,24),main,.02,.239,0).rotation.z=-.24;
      oval(accent,.058,.377,0,.058,.058,.058);
      oval(accent,0,.113,.012,.196,.059,.195);
      oval(accent,0,-.116,.136,.143,.151,.072);
    }
    if(id===2 || id===3) {
      oval(id===2?main:base,0,.116,0,.179,.137,.187);
      if(id===2) {
        box(base,0,.14,.164,.151,.073,.065);
        box(0xffecb0,0,.14,.202,.107,.041,.018,true);
      } else {
        oval(base,0,.017,.114,.168,.085,.097);
        oval(accent,0,.033,.146,.151,.058,.074).material.metalness=.56;
        oval(base,0,-.071,.11,.135,.088,.085);
      }
    }
    if(id===4) {
      oval(main,0,.06,-.034,.201,.212,.184);
      for(const side of [-1,1]) {
        oval(main,.15*side,.215,0,.069,.074,.049);
        oval(base,.15*side,.215,.038,.041,.044,.024);
        oval(accent,.059*side,.172,.12,.016,.018,.016);
      }
      oval(0xf7f7ff,0,.112,.156,.085,.051,.041);
      oval(accent,0,.125,.195,.034,.022,.014);
    }
  });
  return id=>{coat(id);face(id);};
}

