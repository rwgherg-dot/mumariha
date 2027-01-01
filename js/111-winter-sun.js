import {MathUtils,Vector2} from 'three';

const {clamp,smoothstep}=MathUtils;
export const sunrise=480, sunset=915;
export const daylightAt=t=>smoothstep(t,430,515)*(1-smoothstep(t,880,960));

// East to west along the southern horizon. The disk keeps moving below
// the horizon after sunset while the high clouds are still illuminated.
export function solarArc(t,sun) {
  const phase=clamp((t-sunrise)/(sunset-sunrise),-.25,1.25)*Math.PI;
  const h=Math.sin(phase),azimuth=Math.PI*.5-phase;
  const altitude=.394*h+.006;
  const plane=Math.cos(altitude);
  sun.set(Math.sin(azimuth)*plane,Math.sin(altitude),Math.cos(azimuth)*plane);
  if(sun.z<0) sun.setZ(-sun.z*.35).normalize();
}

// Sky, snow and ice use the same two layers, including their parallax.
// A soft horizon clamp represents the curvature of distant cloud banks.
export const cloudsGLSL=`
  uniform sampler2D cloudField;
  uniform vec2 cloudOffset;
  uniform float cloudBase;
  vec2 cloudPlane(vec2 xz,vec3 dir){
    return xz*(1./240.)+dir.xz/(max(0.,dir.y)+.14);
  }
  float cloudAt(vec2 plane){
    vec2 uv=plane-cloudOffset;
    float base=texture2D(cloudField,uv*vec2(.17,.28)).r;
    float billows=texture2D(cloudField,(plane-cloudOffset*.86)*.68).r;
    return base*.72+billows*.28;
  }
  float bankAt(float density){
    return smoothstep(cloudBase-.083,cloudBase+.09,density);
  }
`;

// CPU counterpart of the two filtered reads, once per frame. The main
// directional light therefore dims under the same bank as the sky disk.
export function cloudLighting(sky){
  const u=sky.material.uniforms;
  const {data,width:n}=u.cloudField.value.image;
  const offset=new Vector2();
  u.cloudOffset={value:offset};
  u.cloudBase={value:.68};
  const mask=n-1;
  function sample(u,v){
    const x=u*n-.5,z=v*n-.5,i=Math.floor(x),j=Math.floor(z);
    const a=(j&mask)*n,b=((j+1)&mask)*n;
    const l=i&mask,r=(i+1)&mask;
    const fx=x-i,fz=z-j;
    return ((data[a+l]*(1-fx)+data[a+r]*fx)*(1-fz)+(data[b+l]*(1-fx)+data[b+r]*fx)*fz)/255;
  }
  return function update(dt,weather,camera,sun,cover,dawn){
    const travel=dt*(.52+.64*weather.wind)/240;
    offset.x+=Math.cos(weather.direction)*travel;
    offset.y+=Math.sin(weather.direction)*travel;
    const x=camera.position.x/240+sun.x/(Math.max(0,sun.y)+.14);
    const z=camera.position.z/240+sun.z/(Math.max(0,sun.y)+.14);
    const density=.72*sample((x-offset.x)*.17,(z-offset.y)*.28)
      +.28*sample((x-offset.x*.86)*.68,(z-offset.y*.86)*.68);
    const base=u.cloudBase.value=.685-.29*cover-.085*dawn;
    return smoothstep(density,base-.083,base+.09);
  };
}

// A single radiance function is used at every preset. All colours below
// are linear; the render path applies the display transform exactly once.
export const winterSky=`
  float elevation=max(ray.y,0.);
  float gradient=sqrt(min(1.,elevation));
  float mu=clamp(dot(ray,winterSun),-1.,1.);
  float facing=max(0.,mu);
  float nearSun=facing*facing*facing;
  float solarDistance=length(ray-winterSun);
  float penumbra=max(.00065,.64*fwidth(solarDistance));
  float disc=1.-smoothstep(.0064-penumbra,.0064+penumbra,solarDistance);
  float east=smoothstep(-.4,.4,winterSun.x);
  float warm=winterWarm;
  float daylight=winterDay;
  float height=smoothstep(.005,.22,elevation);
  vec2 plane=cloudPlane(cameraPosition.xz,ray);
  float layer=cloudAt(plane);
  float coverage=bankAt(layer);
  // Light slips under the higher cloud deck near a winter sunrise.
  float opening=warm*(1.-smoothstep(.018,.115,elevation))*(.36+.52*east);
  coverage*=1.-opening;
  vec3 sky=mix(horizon,zenith,gradient);
  vec3 dayBlue=mix(vec3(.32,.61,.92),vec3(.004,.112,.345),smoothstep(.0,.32,elevation));
  dayBlue=mix(dayBlue,vec3(.0018,.011,.061),smoothstep(.19,.97,elevation));
  sky=mix(sky,dayBlue,daylight*(1.-warm));
  vec3 rose=mix(vec3(1.13,.21,.095),vec3(1.12,.31,.16),east);
  vec3 peach=mix(vec3(1.44,.55,.18),vec3(1.42,.59,.22),east);
  vec3 ember=mix(rose,peach,smoothstep(.0,.075,elevation));
  ember=mix(ember,mix(vec3(.42,.143,.205),vec3(.21,.156,.178),east),
    smoothstep(.072,.245,elevation));
  ember=mix(ember,vec3(.032,.048,.095),smoothstep(.2,.62,elevation));
  sky=mix(sky,ember,warm*(.16+.84*nearSun));
  // Belt of Venus opposite the sun above the blue shadow of the earth.
  float belt=smoothstep(.006,.095,elevation)*(1.-smoothstep(.10,.24,elevation));
  sky+=warm*max(0.,-mu)*belt*vec3(.143,.045,.072);
  float highCloud=clamp(.65+1.35*(.55-layer),.32,1.08);
  vec3 cloudLit=mix(vec3(.022,.032,.054),vec3(.93,.985,1.07),daylight);
  vec3 lowLight=mix(vec3(.26,.12,.17),vec3(.101,.119,.155),east);
  cloudLit=mix(cloudLit,lowLight,warm);
  cloudLit+=warm*nearSun*vec3(1.2,.38,.115)*(1.-smoothstep(.045,.31,elevation));
  vec3 ceiling=overcastTint*(1.075-.19*gradient+.38*(layer-.5));
  vec3 clouds=mix(cloudLit*highCloud,ceiling,skyOvercast);
  vec3 tint=mix(vec3(1.,.945,.84),vec3(1.,.405,.098),warm);
  #ifdef EXTREME_WINTER
    float radius=abs(solarDistance-.386);
    float dog=exp(-abs(elevation-winterSun.y)*56.-radius*51.);
    vec3 spectrum=mix(vec3(1.,.48,.21),vec3(.52,.75,1.),smoothstep(.375,.401,solarDistance));
    sky+=spectrum*glowStrength*height*(1.-warm)*(.039*exp(-radius*98.)+.19*dog);
    #ifdef SUPER_WINTER
      sky+=vec3(.095,.12,.16)*polarHaze*exp(-elevation*12.)*daylight*(1.-warm);
      float veil=texture2D(cloudField,(plane-cloudOffset*.78)*vec2(.49,1.41)).r;
      clouds*=1.+.22*(veil-.5);
    #endif
  #endif
  float edge=4.*coverage*(1.-coverage);
  clouds+=tint*edge*glowStrength*(.095+1.1*pow(facing,14.));
  sky=mix(sky,clouds,coverage*(.85+.11*height));
  sky=mix(sky,ceiling,skyOvercast);
  float through=(1.-.86*coverage)*(1.-skyOvercast);
  float softness=exp(-solarDistance*5.7);
  float aureole=exp(-solarDistance*38.);
  float direct=through*glowStrength;
  sky+=tint*direct*(.46*softness+2.42*aureole+disc*17.);
  // A dim diffuse spot rather than a second hard disk in snowfall.
  sky+=vec3(1.,.885,.641)*glowStrength*(1.-weather)*skyOvercast*
    (.34*softness+.32*aureole+.48*disc);
`;
