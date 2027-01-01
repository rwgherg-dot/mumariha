// Shared by the tree exporter and the renderer. Each species atlas is a
// 2 by 2 set of profiles. Each profile is a 5 by 5 hemi-octahedral grid.
export const PROFILES=4, GRID=5, TILES=2*GRID, TILE_SIZE=192;
export const PIVOT=.54, HALF_SPAN=.67;

export const profileSeed=(kind,form)=>97512+form*175+kind*8417;
// First draw in the exporter's seeded growth sequence (local azimuth).
export const leaderAngle=(kind,form)=>
  ((Math.imul(profileSeed(kind,form),1664525)+1013904223)>>>0)/4294967296*(2*Math.PI);

export const viewVaryings=`
  varying vec4 viewA,viewB,viewC;
  varying vec3 viewBlend,viewTile;
  varying vec3 treeAxisX,treeAxisY;
`;
export const frameProjection=`
  const float frameSpan=${(2*HALF_SPAN).toFixed(4)};
  const float lastFrame=${(GRID-1).toFixed(1)};
  const float tilesAcross=${TILES.toFixed(1)};
  vec3 crownRight(vec3 d){
    return dot(d.xz,d.xz)>.00001?normalize(vec3(d.z,0.,-d.x)):vec3(1.,0.,0.);
  }
  // Project the same ray into a captured view. xy is the intersection at
  // its pivot plane, zw the change in UV per unit of captured depth.
  vec4 frameRay(vec2 grid,vec3 p,vec3 ray,vec2 atlasBlock,out float tile){
    vec2 g=grid/lastFrame;
    vec2 horizontal=vec2(g.x+g.y-1.,g.x-g.y);
    vec3 n=normalize(vec3(horizontal.x,1.-abs(horizontal.x)-abs(horizontal.y),horizontal.y));
    vec3 r=crownRight(n),upward=cross(n,r);
    vec3 stepRay=ray/max(.38,dot(n,ray));
    vec3 onPlane=p-stepRay*dot(n,p);
    vec2 panel=atlasBlock+grid;
    tile=panel.y*tilesAcross+panel.x;
    return vec4(.5+vec2(dot(onPlane,r),-dot(onPlane,upward))/frameSpan,
                dot(stepRay,r),-dot(stepRay,upward));
  }
`;
export const orientCrown=`
  // Use the physical camera position, including altitude. Turning the
  // camera in place does not change the angle from a tree to the viewer.
  vec3 localX=instanceMatrix[0].xyz,localY=instanceMatrix[1].xyz,localZ=instanceMatrix[2].xyz;
  vec3 toEye=groveEye-instanceMatrix[3].xyz-localY*${PIVOT};
  vec3 ray=vec3(dot(toEye,localX)/dot(localX,localX),
                max(0.,dot(toEye,localY)/dot(localY,localY)),dot(toEye,localZ)/dot(localZ,localZ));
  ray=length(ray)>.0001?normalize(ray):vec3(0.,0.,1.);
  vec3 r=crownRight(ray),u=cross(ray,r);
  vec3 panelPoint=position.x*r+(position.y-${PIVOT})*u;
  transformed=panelPoint+vec3(0.,${PIVOT},0.);
  vec3 oct=ray/(abs(ray.x)+ray.y+abs(ray.z));
  vec2 gridPos=clamp(.5+.5*vec2(oct.x+oct.z,oct.x-oct.z),0.,1.)*lastFrame;
  vec2 cell=min(floor(gridPos),vec2(lastFrame-1.));
  // Mirror the diagonal of each quadrant to follow the octahedron seams.
  vec2 outside=step(vec2(lastFrame*.5),cell);
  vec2 c=cell+outside,advance=1.-2.*outside;
  vec2 f=(gridPos-c)*advance;
  vec2 middle=(f.x>f.y?vec2(advance.x,0.):vec2(0.,advance.y));
  viewBlend=vec3(1.-max(f.x,f.y),abs(f.x-f.y),min(f.x,f.y));
  float profile=floor(fract(instanceColor.b*2.)*8.+.5);
  vec2 block=vec2(mod(profile,2.),floor(profile*.5))*${GRID.toFixed(1)};
  viewA=frameRay(c,panelPoint,ray,block,viewTile.x);
  viewB=frameRay(c+middle,panelPoint,ray,block,viewTile.y);
  viewC=frameRay(c+advance,panelPoint,ray,block,viewTile.z);
  treeAxisX=mat3(modelViewMatrix)*normalize(localX);
  treeAxisY=mat3(modelViewMatrix)*normalize(localY);
`;
export const viewSampling=`
  uniform sampler2D groveRelief;
  const float tilesAcross=${TILES.toFixed(1)};
  void readBranch(vec4 projection,float tile,float weight,inout vec4 tint,inout vec3 localNormal){
    vec2 corner=vec2(mod(floor(tile+.5),tilesAcross),floor((tile+.5)/tilesAcross));
    // Limit the filter footprint to the active tile, even for a
    // horizon tree only a handful of pixels tall.
    vec2 gradX=dFdx(projection.xy),gradY=dFdy(projection.xy);
    float footprint=max(length(gradX),length(gradY));
    float shrink=1./(tilesAcross*max(1.,footprint*14.));
    gradX*=shrink;
    gradY*=shrink;
    vec2 border=vec2(clamp(footprint*1.1,.022,.081));
    vec2 start=clamp(projection.xy,border,1.-border);
    vec2 uv0=(corner+start)/tilesAcross;
    vec4 initial=textureGrad(map,uv0,gradX,gradY);
    vec4 surface=textureGrad(groveRelief,uv0,gradX,gradY);
    float depth=surface.a/max(initial.a,.006)-.5;
    vec2 offset=projection.zw*depth*smoothstep(.04,.44,initial.a);
    vec2 p=projection.xy+offset;
    vec2 uv=(corner+clamp(p,border,1.-border))/tilesAcross;
    vec4 sampleColor=textureGrad(map,uv,gradX,gradY);
    vec4 shape=textureGrad(groveRelief,uv,gradX,gradY);
    // Reveal edges disoccluded by the depth shift without erasing fine
    // twigs. All quantities were integrated with the same coverage.
    float recover=.55*(1.-smoothstep(.0,.28,sampleColor.a));
    sampleColor=mix(sampleColor,initial,recover);
    shape=mix(shape,surface,recover);
    float inside=1.-step(.5-border.x,max(abs(p.x-.5),abs(p.y-.5)));
    tint+=sampleColor*(weight*inside);
    localNormal+=(2.*shape.rgb-sampleColor.aaa)*(weight*inside);
  }
`;
export const sampleCrown=`
  vec4 crownColor=vec4(0.);
  vec3 crownNormal=vec3(0.);
  readBranch(viewA,viewTile.x,viewBlend.x,crownColor,crownNormal);
  readBranch(viewB,viewTile.y,viewBlend.y,crownColor,crownNormal);
  readBranch(viewC,viewTile.z,viewBlend.z,crownColor,crownNormal);
  // A gradual coverage threshold keeps the small gaps between branches.
  float coverageRank=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  if(crownColor.a<.12+.32*coverageRank)discard;
  diffuseColor.rgb*=min(vec3(1.),crownColor.rgb/max(.08,crownColor.a));
`;
export const shadeCrown=`
  vec3 localN=crownNormal/max(.08,crownColor.a);
  vec3 surfaceN=mat3(treeAxisX,treeAxisY,cross(treeAxisX,treeAxisY))*localN;
  normal=normalize(surfaceN+vec3(0.,.04,.21));
  float upper=clamp(dot(normal,viewMatrix[1].xyz),0.,1.);
  float snow=smoothstep(.125,.52,diffuseColor.b);
  diffuseColor.rgb*=mix(vec3(1.),vec3(.94,.985,1.)*(.75+.23*standColor.g+.13*upper),snow);
  diffuseColor.rgb*=standColor.r;
  roughnessFactor=.94-.16*snow;
`;

