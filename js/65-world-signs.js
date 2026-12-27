import * as T from 'three';
// The same monochrome palette and Oswald family as mono.css. Each board has
// its real aspect ratio, so tall letters remain tall on wide shop fascias.
const names=['ПРИЁМ РЫБЫ','РЫБОЛОВНЫЕ СНАСТИ','КАРТЫ КЛЁВА','ПРОКАТ СНЕГОХОДОВ','СТОЯНКА','В ДЕРЕВНЮ','НА ЛЁД','КАФЕ','МУМАРИХА','РЫНОК'];
const cache=new Map();
    function glyph(ctx,i,x,y){
      ctx.save();ctx.translate(x,y);ctx.strokeStyle='#eeeeee';ctx.fillStyle='#eeeeee';ctx.lineWidth=7;ctx.lineJoin='round';ctx.lineCap='round';
      ctx.beginPath();
      if(i===0){
        ctx.moveTo(-44,0);ctx.quadraticCurveTo(-8,-33,34,-8);ctx.lineTo(53,-26);
        ctx.lineTo(53,26);ctx.lineTo(34,8);ctx.quadraticCurveTo(-8,33,-44,0);ctx.stroke();
        ctx.beginPath();ctx.arc(-24,-3,3.8,0,Math.PI*2);ctx.fill();
      }else if(i===1){
        ctx.moveTo(-29,-22);ctx.quadraticCurveTo(14,-40,32,-3);ctx.lineTo(27,13);
        ctx.quadraticCurveTo(24,30,6,30);ctx.quadraticCurveTo(-9,30,-12,16);ctx.moveTo(-12,16);ctx.lineTo(-2,18);
        ctx.stroke();ctx.beginPath();ctx.arc(32,-10,8,0,Math.PI*2);ctx.stroke();
        ctx.beginPath();ctx.moveTo(-44,26);ctx.lineTo(-26,5);ctx.stroke();
      }else if(i===2){
        ctx.moveTo(-46,-22);ctx.lineTo(-15,-32);ctx.lineTo(15,-19);ctx.lineTo(46,-29);ctx.lineTo(46,27);
        ctx.lineTo(15,35);ctx.lineTo(-15,23);ctx.lineTo(-46,31);ctx.closePath();ctx.stroke();
        ctx.beginPath();ctx.moveTo(-15,-32);ctx.lineTo(-15,23);ctx.moveTo(15,-19);ctx.lineTo(15,35);ctx.stroke();
        ctx.beginPath();ctx.arc(24,0,9,0,Math.PI*2);ctx.stroke();
      }else if(i===5||i===6||i===9){
        const d=i===6?1:-1;
        ctx.moveTo(-d*42,0);ctx.lineTo(d*40,0);
        ctx.moveTo(d*8,-29);ctx.lineTo(d*40,0);ctx.lineTo(d*8,29);ctx.stroke();
      }else if(i===7){
        ctx.rect(-39,-17,62,47);ctx.moveTo(23,-9);ctx.quadraticCurveTo(49,-12,49,7);ctx.quadraticCurveTo(49,25,23,21);ctx.moveTo(-49,39);ctx.lineTo(48,39);ctx.moveTo(-21,-29);ctx.quadraticCurveTo(-32,-42,-20,-50);ctx.moveTo(3,-29);ctx.quadraticCurveTo(-8,-42,4,-50);ctx.stroke();
      }else if(i===8){
        ctx.moveTo(-47,30);ctx.lineTo(-13,-30);ctx.lineTo(5,0);ctx.lineTo(19,-22);ctx.lineTo(50,30);ctx.closePath();ctx.stroke();
      }else{
        ctx.moveTo(-40,20);ctx.lineTo(38,20);ctx.quadraticCurveTo(53,15,53,5);
        ctx.moveTo(-34,1);ctx.lineTo(-9,-12);ctx.lineTo(10,-12);ctx.lineTo(25,1);ctx.lineTo(39,1);
        ctx.moveTo(-6,-12);ctx.lineTo(9,-31);ctx.lineTo(23,-31);ctx.moveTo(12,-31);ctx.lineTo(29,-34);
        ctx.moveTo(-14,1);ctx.lineTo(-28,18);ctx.stroke();
      }
      ctx.restore();
    }

function paintSign(ctx,id,w,h){
  ctx.fillStyle='#141414';ctx.fillRect(0,0,w,h);
  const g=ctx.createLinearGradient(0,0,0,h);g.addColorStop(0,'#262626');g.addColorStop(1,'#151515');
  ctx.fillStyle=g;ctx.fillRect(4,4,w-8,h-8);
  ctx.strokeStyle='#888888';ctx.lineWidth=2;ctx.strokeRect(7,7,w-14,h-14);
  const icon=h*.53,iconX=h*.68,usable=w-h*1.35;
  ctx.save();ctx.translate(iconX,h*.5);ctx.scale(icon/110,icon/110);glyph(ctx,id,0,0);ctx.restore();
  const label=names[id]||'';
  let size=Math.floor(h*.72);
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#eeeeee';
  do{ctx.font='600 '+size+'px Oswald, "Arial Narrow", sans-serif';if(ctx.measureText(label).width<=usable-h*.18)break;size-=2;}while(size>14);
  ctx.fillText(label,h*1.27+usable*.5,h*.51);
}
export function worldSignMaterial(id,aspect){
  const key=id+':'+aspect.toFixed(2);
  if(cache.has(key))return cache.get(key);
  const c=document.createElement('canvas');
  c.width=1024;c.height=Math.max(96,Math.round(c.width/aspect));
  const ctx=c.getContext('2d'),h=c.height,w=c.width;
  const draw=()=>paintSign(ctx,id,w,h);
  draw();
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const mat=new T.MeshBasicMaterial({map,toneMapped:false});
  mat.userData.worldSign=true;cache.set(key,mat);
  if(document.fonts)document.fonts.load('600 64px Oswald',names[id]).then(()=>{draw();map.needsUpdate=true;}).catch(()=>{});
  return mat;
}
// The current lodge has eight wide signs. Keep their existing 1024px
// resolution and individual aspect ratios in one strip atlas. It is one
// draw call and a single font refresh, rather than eight separate materials.
export function lodgeSignAtlas(specs){
  const width=1024,pad=4,rows=[];let total=0;
  for(const {id,aspect} of specs){
    const h=Math.max(96,Math.round(width/aspect));
    rows.push({id,h,top:total+pad});total+=h+pad*2;
  }
  const key='lodge-signs:'+rows.map(r=>r.id+':'+r.h).join(',');
  let mat=cache.get(key);
  if(!mat){
    const c=document.createElement('canvas');c.width=width;c.height=total;
    const g=c.getContext('2d');
    const draw=()=>{
      g.fillStyle='#141414';g.fillRect(0,0,width,total);
      for(const row of rows){
        g.save();g.translate(0,row.top);paintSign(g,row.id,width,row.h);g.restore();
      }
    };
    draw();
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    mat=new T.MeshBasicMaterial({map,toneMapped:false});
    mat.userData.worldSign=true;mat.userData.signRows=rows;
    cache.set(key,mat);
    if(document.fonts)document.fonts.load('600 64px Oswald',rows.map(r=>names[r.id]).join(' ')).then(()=>{draw();map.needsUpdate=true;}).catch(()=>{});
  }
  return {mat,geometry(index,w,h){
    const geo=new T.PlaneGeometry(w,h),uv=geo.attributes.uv,row=rows[index];
    const y0=(total-row.top-row.h+.5)/total,y1=(total-row.top-.5)/total;
    for(let i=0;i<uv.count;i++)uv.setY(i,y0+(y1-y0)*uv.getY(i));
    return geo;
  }};
}
// A single small atlas for all six real parking positions. Keep the digits
// legible from a vehicle without adding six separately uploaded textures.
export function parkingNumberMaterial(){
  const key='parking-numbers';
  if(cache.has(key))return cache.get(key);
  const c=document.createElement('canvas');c.width=768;c.height=128;
  const g=c.getContext('2d');
  const draw=()=>{
    g.fillStyle='#171717';g.fillRect(0,0,c.width,c.height);
    g.strokeStyle='#888888';g.lineWidth=2;g.fillStyle='#f0f0f0';
    g.textAlign='center';g.textBaseline='middle';g.font='600 88px Oswald, "Arial Narrow", sans-serif';
    for(let i=0;i<6;i++){
      const left=i*128;g.strokeRect(left+6,6,116,116);
      g.fillText(String(i+1),left+64,64);
    }
  };
  draw();
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const mat=new T.MeshBasicMaterial({map,toneMapped:false});
  mat.userData.worldSign=true;cache.set(key,mat);
  if(document.fonts)document.fonts.load('600 88px Oswald','123456').then(()=>{draw();map.needsUpdate=true;}).catch(()=>{});
  return mat;
}
export function setWorldSignFiltering(value){for(const m of cache.values()){if(m.map.anisotropy!==value){m.map.anisotropy=value;m.map.needsUpdate=true;}}}
