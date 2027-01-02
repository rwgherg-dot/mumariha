// Shared by the tree exporter and the renderer. Each species atlas is a
// 2 by 2 set of profiles. Each profile is a 5 by 5 hemi-octahedral grid.
export const PROFILES=4, GRID=5, TILES=2*GRID, TILE_SIZE=144;
export const PIVOT=.54, HALF_SPAN=.67, MAX_ZOOM_GAIN=1.2;
// The last half of the 3D radius blends into the baked crown. Keep the
// largest manual radius inside the first understory thinning band.
export const TREE_DETAIL_MAX=100, TREE_BLEND_START=.5;

// Four form codes per species leave half of each 1/16 step spare. Store
// the thinning distance there (0 = permanent skyline), with no additional
// instance attribute. All finite cutoffs are below 1024 metres.
export function encodeCrown(p){
  return p.foliage+p.form/16+(Number.isFinite(p.end)?p.end/32768:0);
}
export const limitCrown=`
  float cutoff=fract(instanceColor.b*16.)*2048.;
  float groveDistance=length(foot-groveEye.xz);
  float reach=cutoff<1.?groveSight.x:min(groveSight.x,cutoff*groveSight.y);
  canopyBand.y=1.-smoothstep(reach-min(65.,reach*.16),reach,groveDistance);
`;


export const profileSeed=(kind,form)=>97512+form*175+kind*8417;
// First draw in the exporter's seeded growth sequence (local azimuth).
export const leaderAngle=(kind,form)=>
  ((Math.imul(profileSeed(kind,form),1664525)+1013904223)>>>0)/4294967296*(2*Math.PI);

// Frame selection and projection are vertex work. The colour atlas already
// contains the fine occlusion. No second atlas, depth march or per-fragment
// light loop is needed for the thousands of trees on the opposite shore.
export const viewVaryings=`
  varying vec2 uvA,uvB,uvC;
  varying vec3 viewBlend;
  varying vec4 groveTint;
`;
export const frameProjection=`
  uniform vec3 groveSky,groveSun,groveSunDir;
  const float frameSpan=${(2*HALF_SPAN).toFixed(4)};
  const float lastFrame=${(GRID-1).toFixed(1)};
  const float tilesAcross=${TILES.toFixed(1)};
  vec3 crownRight(vec3 d){
    return dot(d.xz,d.xz)>.00001?normalize(vec3(d.z,0.,-d.x)):vec3(1.,0.,0.);
  }
  vec2 frameUV(vec2 grid,vec3 p,vec3 ray,vec2 atlasBlock){
    vec2 g=grid/lastFrame;
    vec2 horizontal=vec2(g.x+g.y-1.,g.x-g.y);
    vec3 n=normalize(vec3(horizontal.x,1.-abs(horizontal.x)-abs(horizontal.y),horizontal.y));
    vec3 r=crownRight(n),upward=cross(n,r);
    vec3 onPlane=p-ray*(dot(n,p)/max(.38,dot(n,ray)));
    vec2 coord=.5+vec2(dot(onPlane,r),-dot(onPlane,upward))/frameSpan;
    return (atlasBlock+grid+clamp(coord,.042,.958))/tilesAcross;
  }
`;
export const orientCrown=`
  vec3 localX=instanceMatrix[0].xyz,localY=instanceMatrix[1].xyz,localZ=instanceMatrix[2].xyz;
  vec3 toEye=groveEye-instanceMatrix[3].xyz-localY*${PIVOT};
  vec3 ray=vec3(dot(toEye,localX)/dot(localX,localX),
                max(0.,dot(toEye,localY)/dot(localY,localY)),dot(toEye,localZ)/dot(localZ,localZ));
  ray=length(ray)>.0001?normalize(ray):vec3(0.,0.,1.);
  // Keep the entire footprint when looking down from a hill or helicopter.
  // At lake level trim the large transparent margins around a tapered crown.
  float aerial=smoothstep(.08,.38,ray.y);
  float row=1.-uv.y;
  float fir=1.-step(.25,instanceColor.b);
  // Leave the open space beside the lower trunk out of the geometry.
  float broad=mix(.24,.548,smoothstep(.0,.33,row))-.14*smoothstep(.67,1.,row);
  float span=mix(broad,.37-.21*row*row,fir);
  float width=mix(span,.613,aerial);
  vec3 r=crownRight(ray),u=cross(ray,r);
  vec3 panelPoint=(2.*uv.x-1.)*width*r+(row-.5)*1.194*u;
  // Recover some projected area as the lower storeys leave the picture.
  // Widen the visible outline without changing the collision footprint.
  vec3 outline=panelPoint;
  outline.xz*=1.+.17*smoothstep(165.,565.,groveDistance/groveSight.y);
  transformed=outline+vec3(0.,${PIVOT},0.);
  // Snap small changes of elevation to the rim. Only two neighbours on
  // that rim have nonzero weights. Higher views use the interior triangles.
  vec3 direction=vec3(ray.x,ray.y*aerial,ray.z);
  vec3 oct=direction/(abs(direction.x)+direction.y+abs(direction.z));
  vec2 gridPos=clamp(.5+.5*vec2(oct.x+oct.z,oct.x-oct.z),0.,1.)*lastFrame;
  vec2 cell=min(floor(gridPos),vec2(lastFrame-1.));
  vec2 outside=step(vec2(lastFrame*.5),cell);
  vec2 c=cell+outside,advance=1.-2.*outside;
  vec2 f=(gridPos-c)*advance;
  vec2 middle=(f.x>f.y?vec2(advance.x,0.):vec2(0.,advance.y));
  viewBlend=vec3(1.-max(f.x,f.y),abs(f.x-f.y),min(f.x,f.y));
  float profile=floor(fract(instanceColor.b*2.)*8.+.001);
  vec2 block=vec2(mod(profile,2.),floor(profile*.5))*${GRID.toFixed(1)};
  // When the whole tree occupies about one percent of the screen,
  // sample one frame. Blend back to adjacent views as the player zooms.
  float screenHeight=.5*treeHeight*projectionMatrix[1][1]/max(1.,length(toEye));
  float detail=smoothstep(.012,.023,screenHeight);
  vec3 closest=viewBlend.x>=max(viewBlend.y,viewBlend.z)?vec3(1.,0.,0.)
    :(viewBlend.y>=viewBlend.z?vec3(0.,1.,0.):vec3(0.,0.,1.));
  viewBlend=mix(closest,viewBlend,detail);
  uvA=viewBlend.x>.001?frameUV(c,panelPoint,ray,block):vec2(0.);
  uvB=viewBlend.y>.001?frameUV(c+middle,panelPoint,ray,block):vec2(0.);
  uvC=viewBlend.z>.001?frameUV(c+advance,panelPoint,ray,block):vec2(0.);
  vec3 roundN=normalize(vec3(panelPoint.x,.14+.42*row,panelPoint.z));
  roundN=normalize(mat3(instanceMatrix)*roundN);
  float illumination=.11+.71*max(0.,dot(roundN,groveSunDir));
  float rime=mix(.85,.97,1.-fir)+.16*row;
  // Mip filtering lowers the coverage of fine twigs and trunks first.
  float coverage=mix(.145,.225,smoothstep(.009,.042,screenHeight));
  groveTint=vec4((groveSky+groveSun*illumination)*instanceColor.r*rime,coverage);
`;
export const sampleCrown=`
  vec4 tint=vec4(0.);
  if(viewBlend.x>.001)tint+=texture2D(map,uvA,-.25)*viewBlend.x;
  if(viewBlend.y>.001)tint+=texture2D(map,uvB,-.25)*viewBlend.y;
  if(viewBlend.z>.001)tint+=texture2D(map,uvC,-.25)*viewBlend.z;
  if(tint.a<groveTint.a)discard;
  diffuseColor.rgb=groveTint.rgb*min(vec3(1.),tint.rgb/tint.a);
`;

