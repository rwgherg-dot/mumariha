import * as T from 'three';

export const cameraId='ice-camera';
const black=0x17232b,rubber=0x253741,trim=0xe6a13d;

export function cameraThumbnail(){
  const image=document.createElement('canvas');
  image.width=320;image.height=200;
  image.style.cssText='display:block;width:100%;height:100%;object-fit:contain';
  const c=image.getContext('2d');
  const g=c.createLinearGradient(0,0,0,200);
  g.addColorStop(0,'#468986');g.addColorStop(.85,'#163943');g.addColorStop(1,'#36514b');
  c.fillStyle=g;c.fillRect(0,0,320,200);
  c.fillStyle='#132e32';
  c.beginPath();c.ellipse(158,116,56,19,-.04,0,Math.PI*2);c.fill();
  c.beginPath();c.moveTo(117,116);c.lineTo(76,92);c.lineTo(83,116);c.lineTo(76,139);c.fill();
  c.fillStyle='#f6d18b';c.beginPath();c.arc(195,111,3,0,Math.PI*2);c.fill();
  c.strokeStyle='#c9e8e2';c.beginPath();c.moveTo(224,0);c.lineTo(224,105);c.stroke();
  c.fillRect(221,105,6,9);
  c.fillStyle='#ecfff9';c.font='bold 20px sans-serif';c.fillText('ОМУТ  7',16,29);
  return image;
}

export function cameraUnit(texture,tilt=.46){
  const rig=new T.Group(),body=new T.Group();
  function block(parent,x,y,z,w,h,d,color){
    const part=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color,roughness:.72}));
    part.position.set(x,y,z);parent.add(part);return part;
  }
  block(rig,0,.013,0,.386,.026,.186,black);
  for(const sign of [-1,1]){
    block(rig,.183*sign,.105,0,.015,.19,.047,rubber);
    block(rig,.192*sign,.166,0,.014,.042,.044,trim);
  }
  body.position.y=.169;body.rotation.x=-tilt;rig.add(body);
  block(body,0,0,0,.35,.238,.049,black);
  block(body,0,.121,.023,.356,.008,.085,rubber);
  for(const sign of [-1,1])block(body,sign*.172,0,.02,.008,.237,.019,rubber);
  for(let i=0;i<4;i++)block(body,.069+i*.026,-.105,.026,.016,.009,.006,i===3?trim:rubber);
  block(body,-.114,-.106,.026,.072,.005,.005,trim);
  if(!texture){
    texture=new T.CanvasTexture(cameraThumbnail());texture.colorSpace=T.SRGBColorSpace;
  }
  const screen=new T.Mesh(new T.PlaneGeometry(.32,.20),
    new T.MeshBasicMaterial({map:texture,toneMapped:false,fog:false}));
  screen.name='camera-screen';
  screen.position.set(0,.006,.0255);body.add(screen);
  return rig;
}

export function installMonitor(target){
  const mount=new T.Group();
  const monitor=cameraUnit(target.texture,.82);
  // The narrow portrait view fits the unit just beyond the far lip.
  const narrow=window.matchMedia('(orientation: portrait)').matches;
  monitor.position.set(narrow?-.076:-.295,.022,narrow?-.245:-.055);
  monitor.rotation.y=narrow ? .08 : .27;
  mount.add(monitor);
  const cable=new T.CatmullRomCurve3([
    new T.Vector3(-.11,.16,-.02).applyQuaternion(monitor.quaternion).add(monitor.position),
    new T.Vector3(narrow?-.22:-.246,.077,-.135),
    new T.Vector3(-.102,.031,-.072),new T.Vector3(-.052,.014,-.028),
    new T.Vector3(-.052,-.15,-.028)
  ]);
  mount.add(new T.Mesh(new T.TubeGeometry(cable,20,.0035,6,false),new T.MeshStandardMaterial({color:black})));
  for(const [y,r,h,color] of [[.012,.025,.023,trim],[-.15,.023,.055,black]]){
    const part=new T.Mesh(new T.CylinderGeometry(r,r,h,12),new T.MeshStandardMaterial({color}));
    part.position.set(-.052,y,-.028);mount.add(part);
  }
  return mount;
}
