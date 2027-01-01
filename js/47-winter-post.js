import { mobile } from './66-mobile.js';
import * as THREE from 'three';

// All passes share the same fullscreen triangle. Only the first render visits
// the game scene. Menus, the HUD and the catch viewer never go through this path.
const vertexShader = `
  varying vec2 coord;
  void main() {
    coord = position.xy * .5 + .5;
    gl_Position = vec4(position.xy,0.,1.);
  }
`;
const common = `
  varying vec2 coord;
  uniform sampler2D frameColor;
  uniform highp sampler2D frameDepth;
  uniform vec2 pixel;
  uniform vec2 tile;
  uniform vec2 sun;
  uniform vec3 sunlight;
  uniform float day;
`;

// RGB is light above a soft threshold. Alpha stores optical transmission
// towards the sun. A tree, a roof or a nearby player blocks the shafts.
const highlights = common + `
  vec4 bright(vec2 p) {
    vec3 rgb = max(texture2D(frameColor,p).rgb,vec3(0.));
    // Bright diffuse snow covers most of the viewport. Keep it below
    // bloom threshold even at noon; retain glints and the sun's core.
    float l = dot(rgb,vec3(.30,.60,.10));
    float threshold = mix(.43,1.74,day);
    float high = smoothstep(threshold*.65,threshold*1.35,l);
    float sky = step(.9999999,texture2D(frameDepth,p).r);
    return vec4(min(vec3(5.),max(rgb-.5*threshold,vec3(0.)))*high*.20,sky*smoothstep(.28,1.56,l));
  }
  void main() {
    vec2 d = tile*.25;
    gl_FragColor = .25*(bright(coord-d)+bright(coord+d)
      +bright(coord+vec2(d.x,-d.y))+bright(coord+vec2(-d.x,d.y)));
  }
`;

const scatter = common + `
  uniform sampler2D lights;
  uniform vec2 direction;
  uniform float sunPower;
  void main() {
    vec3 glow = texture2D(lights,coord).rgb*.227027;
    glow += .316216*(texture2D(lights,coord+direction*1.384615).rgb
                    +texture2D(lights,coord-direction*1.384615).rgb);
    glow += .070270*(texture2D(lights,coord+direction*3.230769).rgb
                    +texture2D(lights,coord-direction*3.230769).rgb);
    #ifdef SUN_SHAFTS
      float beam = 0.;
      if (sunPower > .001) {
        vec2 delta = sun-coord;
        float radius=length(delta*vec2(pixel.y/pixel.x,1.));
        float falloff=(1.-smoothstep(.02,.63,radius))*smoothstep(.0,.045,radius);
        // A trunk can hide the disk while some light still gets through
        // the surrounding canopy. Do not scatter a full beam through it.
        float source=texture2D(lights,sun).a;
        float jitter = fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
        for(int i=0;i<STEPS;i++){
          float t=(float(i)+jitter)/float(STEPS);
          vec2 uv=coord+delta*t*.92;
          beam += texture2D(lights,uv).a*(.53+.67*t);
        }
        beam *= sunPower*falloff*(.19+.81*source)/float(STEPS);
      }
    #else
      float beam = texture2D(lights,coord).a*.4 +
                   .3*(texture2D(lights,coord+direction).a+texture2D(lights,coord-direction).a);
    #endif
    gl_FragColor = vec4(glow,beam);
  }
`;

const compose = common + `
  uniform sampler2D halo;
  uniform vec2 clipRange;
  uniform float focalPixels;
  uniform vec4 cinema;
  uniform vec4 atmosphereGrade;
  uniform float eyeAdapt;
  uniform float focusStrength;
  uniform float contactRange;
  float distanceAt(vec2 uv) {
    float z=texture2D(frameDepth,uv).r;
    return clipRange.x / (1.-z*(1.-clipRange.x/clipRange.y));
  }
  #ifdef CONTACTS
    // Opposed samples cancel the slope of a flat lake. Reject large depth
    // discontinuities so the tip of a fishing rod doesn't darken the horizon.
    float horizon(vec2 offset,float z,float extent) {
      // Keep each pair symmetric even when the projected radius is subpixel.
      offset=floor(abs(offset)/pixel+.5)*sign(offset)*pixel;
      float a=z-distanceAt(coord-offset);
      float b=z-distanceAt(coord+offset);
      vec2 dz=vec2(a,b);
      vec2 tangent=dz*inversesqrt(dz*dz+extent*extent);
      vec2 fade=1.-smoothstep(vec2(.16),vec2(.67),abs(dz));
      return max(0.,dot(tangent,fade)-.08);
    }
    float contacts(float z) {
      if(z>contactRange || z<.18) return 1.;
      float r=clamp(.19*focalPixels/z,2.,23.);
      float span=z*r/focalPixels;
      vec2 d=pixel*r;
      float occ=horizon(vec2(d.x,0.),z,span)+horizon(vec2(0.,d.y),z,span);
      #ifdef MOBILE_CONTACTS
        occ*=1.8;
      #else
        occ+=horizon(d*.27,z,span*.382)+horizon(vec2(d.x,-d.y)*.27,z,span*.382);
      #endif
      return 1.-min(.42,.129*occ)*(1.-smoothstep(contactRange*.5,contactRange,z));
    }
  #endif
  void main() {
    vec3 rgb = max(texture2D(frameColor,coord).rgb,vec3(0.));
    float z=distanceAt(coord);
    #ifdef CONTACTS
      rgb *= contacts(z);
    #endif
    // Centre-weighted autofocus is opt-in and only active with the HUD hidden.
    float blur=0.;
    if(focusStrength>.0) {
      float zFocus=distanceAt(vec2(.5));
      float coc=abs(1./max(.3,z)-1./max(.3,zFocus));
      blur=smoothstep(.011,.24,coc)*focusStrength;
      if(blur>.01) {
        vec2 radius=pixel*blur*min(8.,focalPixels*.006);
        vec3 sum=rgb;
        float weight=1.;
        for(int i=0;i<16;i++){
          float a=float(i)*2.399963;
          vec2 uv=coord+vec2(cos(a),sin(a))*radius*sqrt((float(i)+.5)/16.);
          float sampleZ=distanceAt(uv);
          float w=smoothstep(.70,.97,sampleZ/z);
          sum+=texture2D(frameColor,uv).rgb*w;
          weight+=w;
        }
        rgb=sum/weight;
      }
    }
    vec4 veil = texture2D(halo,coord);
    vec2 wide=tile*2.7;
    vec3 bloom=.5*veil.rgb+.125*(
        texture2D(halo,coord+wide).rgb+texture2D(halo,coord-wide).rgb+
        texture2D(halo,coord+vec2(wide.x,-wide.y)).rgb+
        texture2D(halo,coord+vec2(-wide.x,wide.y)).rgb);
    rgb += bloom*mix(.87,.64,day)*cinema.y;
    rgb += sunlight*veil.a*.29*smoothstep(.72,12.,z)*cinema.z;
    if(cinema.x>.5){
      float warmth=atmosphereGrade.x;
      float air=atmosphereGrade.y;
      float wet=atmosphereGrade.z;
      // Local contrast is bounded to prevent bright rims around line and rod.
      vec3 nearby=.25*(texture2D(frameColor,coord+vec2(pixel.x,0.)).rgb+
                       texture2D(frameColor,coord-vec2(pixel.x,0.)).rgb+
                       texture2D(frameColor,coord+vec2(0.,pixel.y)).rgb+
                       texture2D(frameColor,coord-vec2(0.,pixel.y)).rgb);
      vec3 detail=texture2D(frameColor,coord).rgb-nearby;
      rgb+=clamp(detail,-.11,.11)*cinema.w*(1.-blur);
      float fog=air*(1.-exp(-.006*min(z,250.)))*(1.-smoothstep(320.,1020.,z));
      float towardSun=exp(-2.2*length((coord-sun)*vec2(pixel.y/pixel.x,1.)))*atmosphereGrade.w;
      vec3 nightMist=mix(vec3(.009,.0105,.012),vec3(.008,.008,.008),wet);
      vec3 mist=mix(nightMist,mix(vec3(.34,.50,.73),vec3(1.,.401,.148),warmth*towardSun),
        day*(.44+.56*day));
      rgb=mix(rgb,mist,fog*(.112+.086*wet+.25*towardSun));
      float luma=luminance(rgb);
      vec3 cool=mix(vec3(.91,.985,1.08),vec3(.88,.81,1.13),warmth);
      rgb*=mix(vec3(1.),mix(cool,vec3(1.05,1.,.945),smoothstep(.06,.92,luma)),.20+.80*day);
      rgb=mix(rgb,vec3(luma),.19*wet);
      vec2 streak=(coord-.5)+(sun-.5)*.51;
      streak.x*=pixel.y/pixel.x;
      rgb+=sunlight*veil.a*.04*exp(-dot(streak,streak)*160.);
      rgb=max(rgb*eyeAdapt,vec3(0.));
    }
    // Keep blue shade and warm highlights separate before the ACES shoulder.
    float l=luminance(rgb);
    vec3 grade=mix(vec3(.91,.99,1.075),vec3(1.055,1.005,.96),smoothstep(.08,1.15,l));
    rgb *= mix(vec3(1.),grade,day*.58);
    rgb = max(vec3(0.),mix(vec3(luminance(rgb)),rgb,1.+.055*day));
    vec2 corner=coord-.5;
    rgb *= 1.-.15*dot(corner,corner);
    gl_FragColor=vec4(rgb,1.);
    #include <tonemapping_fragment>
    gl_FragColor.rgb += day*.19*gl_FragColor.rgb*(1.-gl_FragColor.rgb)*(2.*gl_FragColor.rgb-1.);
    #include <colorspace_fragment>
  }
`;

export function createWinterPost(renderer, quality, antialias) {
  const high = quality === 2;
  const gl = renderer.getContext();
  if (!renderer.extensions.has('EXT_color_buffer_float') &&
      !renderer.extensions.has('EXT_color_buffer_half_float')) return null;
  const supported = antialias ? gl.getInternalformatParameter(gl.RENDERBUFFER,gl.RGBA16F,gl.SAMPLES) : [];
  const samples = Array.from(supported || []).filter(n=>n>0 && n<=4).pop() || 0;
  const frame = new THREE.WebGLRenderTarget(1,1,{
    type:THREE.HalfFloatType, samples, depthTexture:new THREE.DepthTexture(1,1,THREE.UnsignedIntType),
  });
  const a = new THREE.WebGLRenderTarget(1,1,{depthBuffer:false});
  const b = new THREE.WebGLRenderTarget(1,1,{depthBuffer:false});
  const size = new THREE.Vector2(), sunRay = new THREE.Vector3();
  const uniforms = {
    frameColor:{value:frame.texture}, frameDepth:{value:frame.depthTexture},
    halo:{value:a.texture}, lights:{value:null},
    pixel:{value:new THREE.Vector2()}, tile:{value:new THREE.Vector2()},
    direction:{value:new THREE.Vector2()}, clipRange:{value:new THREE.Vector2()},
    cinema:{value:new THREE.Vector4(0,1,1,0)}, atmosphereGrade:{value:new THREE.Vector4()},
    eyeAdapt:{value:1},focusStrength:{value:0},contactRange:{value:48},
    day:{value:1}, focalPixels:{value:1}, sun:{value:new THREE.Vector2()},
    sunPower:{value:0}, sunlight:{value:new THREE.Vector3()},
  };
  function pass(fragmentShader,defines={},toneMapped=false) {
    return new THREE.ShaderMaterial({vertexShader,fragmentShader,uniforms,defines,
      toneMapped,depthTest:false,depthWrite:false,blending:THREE.NoBlending});
  }
  const extract=pass(highlights);
  const horizontal=pass(scatter,{SUN_SHAFTS:1,STEPS:high&&!mobile?24:12});
  const vertical=pass(scatter);
  const finish=pass(compose,high?(mobile?{CONTACTS:1,MOBILE_CONTACTS:1}:{CONTACTS:1}):{},true);
  const triangle=new THREE.BufferGeometry();
  triangle.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
  const mesh=new THREE.Mesh(triangle,extract);
  mesh.frustumCulled=false;
  const flat=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
  function draw(material,target) {
    mesh.material=material;
    renderer.setRenderTarget(target);
    renderer.render(mesh,flat);
  }
  let lastDraw=0;
  function render(scene,camera,sky,focus=0,pressure=0) {
    renderer.getDrawingBufferSize(size);
    const w=size.x,h=size.y;
    if(w<1 || h<1) return true;
    const resized = frame.width!==w || frame.height!==h;
    const stride=high&&!mobile?4:6;
    uniforms.contactRange.value=pressure>=4?3:pressure>=2?12:mobile?28:48;
    const x=Math.ceil(w/stride),y=Math.ceil(h/stride);
    frame.setSize(w,h);
    a.setSize(x,y);
    b.setSize(x,y);
    uniforms.pixel.value.set(1/w,1/h);
    uniforms.tile.value.set(1/x,1/y);
    uniforms.clipRange.value.set(camera.near,camera.far);
    uniforms.focalPixels.value=h*.5*camera.projectionMatrix.elements[5];
    renderer.setRenderTarget(frame);
    if(resized && gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE) {
      renderer.setRenderTarget(null);
      return false;
    }
    renderer.render(scene,camera);

    uniforms.focusStrength.value=focus*.5;
    const fx=sky.cinema;
    const now=performance.now();
    if(fx?.enabled){
      uniforms.cinema.value.set(1,fx.bloom,fx.shafts,fx.sharp);
      uniforms.atmosphereGrade.value.set(sky.warm,fx.haze,sky.overcast??0,0);
      // The shared renderer exposure is responsible for headlight adaptation.
      const target=THREE.MathUtils.lerp(1.16-.19*sky.day+.035*(sky.overcast??0),1,(1-sky.day)**2);
      uniforms.eyeAdapt.value=lastDraw?THREE.MathUtils.damp(uniforms.eyeAdapt.value,target,1.65,(now-lastDraw)*.001):target;
      lastDraw=now;
    } else {
      uniforms.cinema.value.set(0,1,1,0);
      uniforms.eyeAdapt.value=1;
      lastDraw=0;
    }
    uniforms.day.value=sky.day;
    uniforms.sunlight.value.set(1,.89-.36*sky.warm,.7-.43*sky.warm);
    sunRay.copy(sky.sun).transformDirection(camera.matrixWorldInverse);
    uniforms.sunPower.value=0;
    if(sunRay.z<-.01) {
      sunRay.applyMatrix4(camera.projectionMatrix);
      uniforms.sun.value.set(.5+.5*sunRay.x,.5+.5*sunRay.y);
      const edge=Math.max(Math.abs(sunRay.x),Math.abs(sunRay.y));
      uniforms.sunPower.value=sky.day*sky.clear*(1-THREE.MathUtils.smoothstep(edge,.84,1.));
      uniforms.atmosphereGrade.value.w=sky.clear*(1-THREE.MathUtils.smoothstep(edge,.9,1.45));
    }
    draw(extract,a);
    uniforms.lights.value=a.texture;
    uniforms.direction.value.set(1.25/x,0);
    draw(horizontal,b);
    uniforms.lights.value=b.texture;
    uniforms.direction.value.set(0,1.25/y);
    draw(vertical,a);
    draw(finish,null);
    return true;
  }
  return {render,dispose(){
    for(const obj of [frame,a,b,extract,horizontal,vertical,finish,triangle]) obj.dispose();
  }};
}
