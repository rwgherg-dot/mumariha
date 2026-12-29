import * as THREE from 'three';

// The utility sled has one convex, fluted lens. Project the pattern from the
// front so the prisms run straight across the existing spherical cap.
function fitLens({geometry,material}){
  geometry.computeBoundingBox();
  const {min,max}=geometry.boundingBox;
  const p=geometry.getAttribute('position');
  const uv=new THREE.BufferAttribute(new Float32Array(p.count*2),2);
  for(let i=0;i<p.count;i++){
    uv.setXY(i,(p.getX(i)-min.x)/(max.x-min.x),(p.getY(i)-min.y)/(max.y-min.y));
  }
  geometry.setAttribute('uv',uv);

  // Separate silver daylight reflections from the light passing through the
  // glass. Bake both once, with mipmaps to keep the fine ribs stable in motion.
  const n=128, glass=new Uint8Array(n*n*4), reflector=new Uint8Array(n*n*4);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=(i+.5)*2/n-1,y=(j+.5)*2/n-1,r=Math.hypot(x,y);
    const waist=Math.abs(y)<.23;
    const groove=Math.cos(Math.PI*x*(waist?12:19));
    const glint=Math.pow(.5+.5*groove,5);
    const seam=Math.exp(-((Math.abs(y)-.23)**2)*2300);
    const rim=Math.exp(-((r-.91)**2)*800);
    const silver=.23+.17*y+.22*glint+.34*rim+.12*seam
      +.26*Math.exp(-((r-.68)**2)*85)*Math.abs(x);
    const center=Math.exp(-16*(x*x+1.55*y*y));
    const bowl=(.39+.09*groove+.12*glint+.085*Math.cos(17*r))*(1-.63*r*r);
    const light=Math.max(0,(bowl+.56*center+.18*rim)*(1-.5*seam));
    const k=(j*n+i)*4;
    glass[k]=glass[k+1]=glass[k+2]=Math.round(255*Math.min(1,silver));
    reflector[k]=Math.round(255*Math.min(1,light));
    reflector[k+1]=Math.round(reflector[k]*(1-.22*Math.min(1,r)));
    reflector[k+2]=Math.round(reflector[k]*(.52+.48*center));
    glass[k+3]=reflector[k+3]=255;
  }
  function texture(pixels){
    const map=new THREE.DataTexture(pixels,n,n,THREE.RGBAFormat);
    map.generateMipmaps=true;
    map.minFilter=THREE.LinearMipmapLinearFilter;
    map.magFilter=THREE.LinearFilter;
    map.needsUpdate=true;
    return map;
  }
  material.map=texture(glass);
  material.emissiveMap=texture(reflector);
  material.color.setHex(0xb3c2c9);
  material.metalness=.28;
  material.emissiveIntensity=0;
  return max.z;
}

export function createBuranHeadlight(lens,glowMap,readIdlePulse){
  const front=fitLens(lens), material=lens.material;
  const color=material.emissive;
  // Visible even on phones without bloom. Depth testing hides the halo behind
  // obstacles, and its direction follows chassis pitch, lean and suspension.
  const halo=new THREE.Sprite(new THREE.SpriteMaterial({
    map:glowMap,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,fog:false
  }));
  lens.geometry.boundingBox.getCenter(halo.position);
  halo.position.z=front+.008;
  halo.visible=false;
  lens.add(halo);
  const eye=new THREE.Vector3(),axis=new THREE.Vector3();
  let emission=0,glare=0;
  // The reflector is directional. Keep the glass readable off-axis, but
  // reserve the bright centre and the bloom for a view into the headlamp.
  lens.onBeforeRender=(_renderer,_scene,camera)=>{
    if(!emission)return;
    eye.setFromMatrixPosition(camera.matrixWorld).sub(axis.setFromMatrixPosition(halo.matrixWorld));
    axis.setFromMatrixColumn(halo.matrixWorld,2).normalize();
    const distance=eye.length();
    const facing=eye.dot(axis)/Math.max(.001,distance);
    material.emissiveIntensity=emission*(.28+.72*THREE.MathUtils.smoothstep(facing,.05,.92));
    halo.material.opacity=glare*THREE.MathUtils.smoothstep(facing,.24,.94)
      *(1-THREE.MathUtils.smoothstep(distance,28,68));
  };

  let heat=0,charge=0,pulse=0,time=0;
  return {
    color,power:0,meanPower:0,
    update(dt,on,revs){
      // The regulator reaches its limit well before full throttle. The belt
      // and engine take a little longer to spin down than to pick up speed.
      const target=THREE.MathUtils.smoothstep(revs,.015,.32);
      charge=THREE.MathUtils.damp(charge,target,target>charge?8:4,dt);
      time+=dt;
      if(!on&&!heat)return;
      const voltage=on ? .78+.22*charge : 0;
      heat=THREE.MathUtils.damp(heat,voltage,voltage>heat?10:4.7,dt);
      if(!on&&heat<.065)heat=0;

      // Follow the actual idle recording. Without Web Audio, retain its slow
      // uneven beat and a smaller fast component at idle playback speed.
      let beat=0;
      if(on&&charge<.995){
        beat=readIdlePulse?.()??(.48*Math.sin(17.2*time)+.22*Math.sin(6.7*time)
          +.28*Math.sin(64.9*time+.45*Math.sin(3*time)));
      }
      pulse=THREE.MathUtils.damp(pulse,beat,30,dt);
      const ripple=.22*(1-charge)*pulse;
      // Lamp flux is very sensitive to voltage. The glass retains a visible
      // amber afterglow for a little longer than the beam lights the ground.
      this.meanPower=heat**3.4;
      this.power=this.meanPower*(1+ripple);
      const warmth=heat*heat*(1+.35*ripple);
      color.setRGB(1,.018+.64*warmth,.003+.177*warmth*warmth);
      emission=5.1*heat**2.55*(1+ripple);
      material.emissiveIntensity=emission;
      glare=.42*this.power;
      halo.visible=glare>.001;
      halo.material.color.copy(color);
      halo.scale.setScalar(.36+.46*heat);
    },
    dispose(){
      material.map.dispose();
      material.emissiveMap.dispose();
      // The sprite uses the tail lamp's shared map and the model owns both materials.
    }
  };
}
