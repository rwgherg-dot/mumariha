import os,sys,ctypes as C,re,json
from pathlib import Path
import numpy as np
from PIL import Image
os.environ.setdefault('EGL_PLATFORM','surfaceless')
E=C.CDLL('libEGL.so.1'); G=C.CDLL('libGLESv2.so.2')
I=C.c_int; U=C.c_uint; F=C.c_float; P=C.c_void_p
def ef(n,ret,*args):
 f=getattr(E,n);f.restype=ret;f.argtypes=args;return f
def gf(n,ret,*args):
 f=getattr(G,n);f.restype=ret;f.argtypes=args;return f
getproc=ef('eglGetProcAddress',P,C.c_char_p)
getplat=C.CFUNCTYPE(P,U,P,P)(getproc(b'eglGetPlatformDisplayEXT'))
display=getplat(0x31DD,None,None)
a,b=I(),I()
assert ef('eglInitialize',U,P,P,P)(display,C.byref(a),C.byref(b))
assert ef('eglBindAPI',U,U)(0x30A0)
attrib=(I*15)(0x3024,8,0x3023,8,0x3022,8,0x3021,8,0x3025,24,0x3033,1,0x3040,0x40,0x3038)
conf=P();n=I()
assert ef('eglChooseConfig',U,P,P,P,I,P)(display,attrib,C.byref(conf),1,C.byref(n)) and n.value
W,H=1280,720
surf=ef('eglCreatePbufferSurface',P,P,P,P)(display,conf,(I*5)(0x3057,W,0x3056,H,0x3038))
ctx=ef('eglCreateContext',P,P,P,P,P)(display,conf,None,(I*3)(0x3098,3,0x3038))
assert ef('eglMakeCurrent',U,P,P,P,P)(display,surf,surf,ctx)
print('EGL / GL',a.value,b.value,gf('glGetString',C.c_char_p,U)(0x1F02),gf('glGetString',C.c_char_p,U)(0x1F01),flush=True)
cs=gf('glCreateShader',U,U);ss=gf('glShaderSource',None,U,I,P,P);compilegl=gf('glCompileShader',None,U);getiv=gf('glGetShaderiv',None,U,U,P);getlog=gf('glGetShaderInfoLog',None,U,I,P,P)
def shader(kind,source):
 s=cs(kind);encoded=C.c_char_p(source.encode());ss(s,1,C.byref(encoded),None);compilegl(s);status=I();getiv(s,0x8B81,C.byref(status))
 if not status.value:
  size=I();getiv(s,0x8B84,C.byref(size));buf=C.create_string_buffer(size.value+1);getlog(s,size.value,None,buf)
  for line in buf.value.decode().splitlines()[:25]:print(line,flush=True)
  Path('terrain-shader-error.glsl').write_text(source)
  raise RuntimeError('shader failed')
 return s
cp=gf('glCreateProgram',U);attach=gf('glAttachShader',None,U,U);link=gf('glLinkProgram',None,U);gpiv=gf('glGetProgramiv',None,U,U,P);gplog=gf('glGetProgramInfoLog',None,U,I,P,P)
def program(v,f):
 p=cp();attach(p,shader(0x8B31,v));attach(p,shader(0x8B30,f));link(p);status=I();gpiv(p,0x8B82,C.byref(status))
 if not status.value:
  size=I();gpiv(p,0x8B84,C.byref(size));buf=C.create_string_buffer(size.value+1);gplog(p,size.value,None,buf);raise RuntimeError(buf.value.decode())
 return p
# Standard Three.js GLSL chunk source extracted directly from real material.
# WebGLRenderer-style definitions and declarations; one directional light,
# one hemisphere light, the in-game fog and output tone mapping.
defines="""#define NUM_DIR_LIGHTS 1
#define NUM_POINT_LIGHTS 0
#define NUM_SPOT_LIGHTS 0
#define NUM_SPOT_LIGHT_COORDS 0
#define NUM_SPOT_LIGHT_MAPS 0
#define NUM_SPOT_LIGHT_SHADOWS 0
#define NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS 0
#define NUM_DIR_LIGHT_SHADOWS 0
#define NUM_POINT_LIGHT_SHADOWS 0
#define NUM_RECT_AREA_LIGHTS 0
#define NUM_HEMI_LIGHTS 1
#define NUM_CLIPPING_PLANES 0
#define UNION_CLIPPING_PLANES 0
#define USE_COLOR
#define USE_FOG
#define FOG_EXP2
#define USE_MAP
#define MAP_UV uv
#define USE_ROUGHNESSMAP
#define ROUGHNESSMAP_UV uv
#define UNROLLED_LOOP_INDEX 0
#define PI 3.141592653589793
"""
# 'common' supplies PI; don't define redundantly.
defines=defines.replace('#define PI 3.141592653589793\n','')
normaldefs='#define USE_NORMALMAP\n#define USE_NORMALMAP_TANGENTSPACE\n#define NORMALMAP_UV uv\n'
prefix='#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;\n#define texture2D texture\n#define textureCube texture\n#define texture2DLodEXT textureLod\n#define texture2DGradEXT textureGrad\n#define textureCubeLodEXT textureLod\n'
vprefix='''#define attribute in
#define varying out
uniform mat4 modelMatrix, modelViewMatrix, projectionMatrix, viewMatrix;
uniform mat3 normalMatrix;
uniform vec3 cameraPosition;
uniform bool isOrthographic;
in vec3 position,normal,color;
in vec2 uv;
'''
fprefix='''#define varying in
out highp vec4 pc_fragColor;
#define gl_FragColor pc_fragColor
uniform mat4 viewMatrix;
uniform vec3 cameraPosition;
uniform bool isOrthographic;
vec4 linearToOutputTexel(vec4 c){vec3 v=max(c.rgb,vec3(0.));return vec4(mix(v*12.92,1.055*pow(v,vec3(1./2.4))-.055,step(vec3(.0031308),v)),c.a);}
'''
def source(path,low=False):
 v=Path(str(path)+'.vert').read_text();f=Path(str(path)+'.frag').read_text()
 # For this test there are no shadow sampler arrays. Indexed loop code and
 # the shader statements remain identical to the material's actual source.
 def adjust(s):return re.sub(r'#pragma unroll_loop_(?:start|end)','',s)
 d=defines+('' if low else normaldefs)+('#define EXTREME_WINTER\n' if '--extreme' in sys.argv else '')
 tone=''
 if (Path(path).parent/'tonemapping.glsl').exists():
  tone='#define TONE_MAPPING\n'+Path(Path(path).parent/'tonemapping.glsl').read_text()+'\nvec3 toneMapping(vec3 color){return ACESFilmicToneMapping(color);}'
 return prefix+d+vprefix+adjust(v),prefix+d+fprefix+adjust(f.replace('void main()',tone+'\nvoid main()',1))
def make(path,low=False):
 v,f=source(path,low);return program(v,f)
use=gf('glUseProgram',None,U);ul=gf('glGetUniformLocation',I,U,C.c_char_p);al=gf('glGetAttribLocation',I,U,C.c_char_p)
u1f=gf('glUniform1f',None,I,F);u1i=gf('glUniform1i',None,I,I);u2f=gf('glUniform2f',None,I,F,F);u3f=gf('glUniform3f',None,I,F,F,F);u4f=gf('glUniform4f',None,I,F,F,F,F)
um4=gf('glUniformMatrix4fv',None,I,I,U,P);um3=gf('glUniformMatrix3fv',None,I,I,U,P)
def uniform(p,key,val):
 loc=ul(p,key.encode())
 if loc<0:return
 if isinstance(val,int):u1i(loc,val)
 elif isinstance(val,(float,np.floating)):u1f(loc,val)
 else:
  ar=np.array(val,dtype=np.float32).reshape(-1)
  if len(ar)==16:um4(loc,1,0,ar.ctypes.data)
  elif len(ar)==9:um3(loc,1,0,ar.ctypes.data)
  elif len(ar)==4:u4f(loc,*ar)
  elif len(ar)==3:u3f(loc,*ar)
  elif len(ar)==2:u2f(loc,*ar)
genbuf=gf('glGenBuffers',None,I,P);bindbuf=gf('glBindBuffer',None,U,U);bufdata=gf('glBufferData',None,U,C.c_ssize_t,P,U)
genvao=gf('glGenVertexArrays',None,I,P);bindvao=gf('glBindVertexArray',None,U);ena=gf('glEnableVertexAttribArray',None,U);vertexptr=gf('glVertexAttribPointer',None,U,I,U,U,I,P)
draw=gf('glDrawElements',None,U,I,U,P)
enable=gf('glEnable',None,U);disable=gf('glDisable',None,U);clearcolor=gf('glClearColor',None,F,F,F,F);clear=gf('glClear',None,U);viewport=gf('glViewport',None,I,I,I,I)
read=gf('glReadPixels',None,I,I,I,I,U,U,P)
gentex=gf('glGenTextures',None,I,P);activetex=gf('glActiveTexture',None,U);bindtex=gf('glBindTexture',None,U,U);texparam=gf('glTexParameteri',None,U,U,I);teximage=gf('glTexImage2D',None,U,I,I,I,I,I,U,U,P);mipmap=gf('glGenerateMipmap',None,U)
materials=Path(__file__).resolve().parents[1]/'assets/graphics/materials'
texs={}
def texture(path,color=False,half=False):
 key=(str(path),color)
 if key in texs:return texs[key]
 tex=U();gentex(1,C.byref(tex));bindtex(0x0DE1,tex.value)
 if half:
  data=np.fromfile(path,dtype=np.uint16).reshape(1024,1024,4).copy();w=h=1024
  teximage(0x0DE1,0,0x881A,w,h,0,0x1908,0x140B,data.ctypes.data)
 else:
  img=Image.open(path).convert('RGBA');w,h=img.size
  data=np.ascontiguousarray(np.array(img)[::-1])
  teximage(0x0DE1,0,0x8C43 if color else 0x8058,w,h,0,0x1908,0x1401,data.ctypes.data)
 texparam(0x0DE1,0x2801,0x2703);texparam(0x0DE1,0x2800,0x2601)
 texparam(0x0DE1,0x2802,0x812F if path.name=='road-history-scans.webp' else 0x2901);texparam(0x0DE1,0x2803,0x2901);mipmap(0x0DE1);texs[key]=tex.value
 return tex.value
def bind_maps(p,kind,old,root,meta):
 names={
 'freshColor':('Snow007A_1K-JPG_Color.jpg',True),
 'freshNormal':('Snow007A_1K-JPG_NormalGL.jpg',False),
 'freshRough':('Snow007A_1K-JPG_Roughness.jpg',False),
 'packedColor':('snow_floor_diff_1k.jpg',True),
 'packedNormal':('snow_floor_nor_gl_1k.jpg',False),
 'packedRough':('snow_floor_rough_1k.jpg',False),
 'bankColor':('snow_03_diff_1k.jpg',True),
 'bankNormal':('snow_03_nor_gl_1k.jpg',False),
 'bankRough':('snow_03_rough_1k.jpg',False),
 'map':('Snow007A_1K-JPG_Color.jpg',True),
 'normalMap':('Snow007A_1K-JPG_NormalGL.jpg',False),
 'roughnessMap':('Snow007A_1K-JPG_Roughness.jpg',False),
 'roadHistoryScan':('road-history-scans.webp',False),
 }
 if old:
  main='Snow010A' if kind=='road' else 'Snow007A'
  alt='Snow007A' if kind=='road' else 'Snow010A'
  names={'map':(main+'_1K-JPG_Color.jpg',True),'normalMap':(main+'_1K-JPG_NormalGL.jpg',False),'roughnessMap':(main+'_1K-JPG_Roughness.jpg',False),
         'snowAltColor':(alt+'_1K-JPG_Color.jpg',True),'snowAltNormal':(alt+'_1K-JPG_NormalGL.jpg',False),
         'snowBankColor':('Snow004_1K-JPG_Color.jpg',True),'snowBankNormal':('Snow004_1K-JPG_NormalGL.jpg',False)}
 if 'v3' in str(root) or 'v4' in str(root) or 'v5' in str(root) or 'final' in str(root):
  names.update({'packedColor':('snow_floor_diff_1k.jpg',True),'packedNormal':('snow_floor_nor_gl_1k.jpg',False),
      'packedRough':('snow_floor_rough_1k.jpg',False),'bankNormal':('snow_03_nor_gl_1k.jpg',False)})
 unit=0
 for key,(path,color) in names.items():
  if ul(p,key.encode())<0:continue
  # Activating before generating a texture prevents overwriting a prior unit.
  activetex(0x84C0+unit)
  tex=texture(root/path if path.endswith('.raw') else materials/path,color,path.endswith('.raw'))
  bindtex(0x0DE1,tex);uniform(p,key,unit);unit+=1
 if ul(p,b'roadHistoryCoords')>=0:
  x,z,w,h=meta['roadBounds'];w,h=int(w),int(h)
  if 'roadLayout' in meta:w,h=map(int,meta['roadLayout'][:2])
  key=(str(root/'road-coords.raw'),False)
  activetex(0x84C0+unit)
  if key not in texs:
   t=U();gentex(1,C.byref(t));bindtex(0x0DE1,t.value)
   byte_atlas=meta.get('roadDataType')=='rgba8'
   data=np.fromfile(root/'road-coords.raw',dtype=np.uint8 if byte_atlas else np.float32)
   teximage(0x0DE1,0,0x8058 if byte_atlas else 0x8814,w,h,0,0x1908,0x1401 if byte_atlas else 0x1406,data.ctypes.data)
   texparam(0x0DE1,0x2801,0x2601 if byte_atlas else 0x2600);texparam(0x0DE1,0x2800,0x2601 if byte_atlas else 0x2600)
   texparam(0x0DE1,0x2802,0x812F);texparam(0x0DE1,0x2803,0x812F);texs[key]=t.value
  bindtex(0x0DE1,texs[key]);uniform(p,'roadHistoryCoords',unit);uniform(p,'roadHistoryBounds',meta['roadBounds']);uniform(p,'roadHistoryReady',1.)
  if 'roadLayout' in meta:uniform(p,'roadHistoryLayout',meta['roadLayout'])
def srgb(a):
 a=np.clip(np.array(a),0,1);return np.where(a<.0031308,a*12.92,1.055*a**(1/2.4)-.055)
def setup(p,view,kind,old):
 use(p)
 for key,val in {'modelMatrix':np.eye(4),'modelViewMatrix':view['view'],'viewMatrix':view['view'],'projectionMatrix':view['matrix'],
    'normalMatrix':np.array(view['view']).reshape(4,4)[:3,:3].flatten(),'cameraPosition':view['position'],'isOrthographic':0,
    'diffuse':[1,1,1],'emissive':[0.,0.,0.],'roughness':.98,'metalness':0.,'opacity':1.,'normalScale':[.11 if kind=='road' else .26]*2,
    'normalMapTransform':np.eye(3),'mapTransform':np.eye(3),'roughnessMapTransform':np.eye(3),
    'toneMappingExposure':1.05,'fogColor':view['fog'],'fogDensity':float(view['density']),'ambientLightColor':[0,0,0],
    'directionalLights[0].direction':view['sun']['direction'],'directionalLights[0].color':np.array(view['sun']['color'])*view['sun']['strength'],
    'hemisphereLights[0].direction':np.array(view['view']).reshape(4,4)[1,:3],
    'hemisphereLights[0].skyColor':np.array(view['hemi']['color'])*view['hemi']['strength'],
    'hemisphereLights[0].groundColor':np.array(view['hemi']['ground'])*view['hemi']['strength']}.items():
  uniform(p,key,val)
simplev='''#version 300 es
precision highp float;in vec3 position,normal,color;uniform mat4 modelViewMatrix,projectionMatrix;uniform mat3 normalMatrix;out vec3 vN,vC;out float dist;
void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;vN=normalMatrix*normal;vC=color;dist=-p.z;}
'''
simplef='''#version 300 es
precision highp float;in vec3 vN,vC;in float dist;uniform vec3 fogColor,lightDir;uniform float fogDensity;uniform int ice;out vec4 frag;
void main(){vec3 c=ice==1?vec3(.29,.50,.63):vC;float light=.65+.35*max(0.,dot(normalize(vN),lightDir));c=c*light;float fog=1.-exp(-dist*dist*fogDensity*fogDensity);c=mix(c,fogColor,fog);frag=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1.);}
'''
obj=program(simplev,simplef)
clay=program(simplev,'''#version 300 es
precision highp float;in vec3 vN,vC;in float dist;uniform vec3 fogColor;uniform float fogDensity;out vec4 frag;
void main(){float lit=max(0.,dot(normalize(vN),normalize(vec3(-.72,.35,.60)))); vec3 c=vec3(.29,.34,.40)+vec3(.55,.53,.49)*lit;
float fog=1.-exp(-dist*dist*fogDensity*fogDensity);frag=vec4(mix(c,fogColor,fog),1.);}''')
def main(root,low=False):
 meta=json.loads((root/'meta.json').read_text());old='before' in str(root)
 progs={m['id']:make(root/m['id'],low) for m in meta['materials']};print('compiled terrain',root,low,flush=True)
 if '--compile-only' in sys.argv:return
 for name,view in meta['views'].items():
  if any(s.startswith('--view=') for s in sys.argv) and '--view='+name not in sys.argv:continue
  vertices=np.fromfile(root/(name+'.verts'),dtype=np.float32)
  indices=np.fromfile(root/(name+'.idx'),dtype=np.uint32)
  vao,vbo,ebo=U(),U(),U();genvao(1,C.byref(vao));bindvao(vao.value);genbuf(1,C.byref(vbo));genbuf(1,C.byref(ebo))
  bindbuf(0x8892,vbo.value);bufdata(0x8892,vertices.nbytes,vertices.ctypes.data,0x88E4)
  bindbuf(0x8893,ebo.value);bufdata(0x8893,indices.nbytes,indices.ctypes.data,0x88E4)
  viewport(0,0,W,H);enable(0x0B71);disable(0x0B44);clearcolor(*[float(x) for x in srgb(view['fog'])],1.);clear(0x4100)
  for group in view['groups']:
   kind=group['type'];p=clay if '--clay' in sys.argv and kind=='ground' else progs.get(kind,obj);setup(p,view,kind,old)
   if p!=obj and p!=clay:bind_maps(p,kind,old,root,meta)
   else:
    uniform(p,'ice',1 if kind=='ice' else 0);uniform(p,'lightDir',view['sun']['direction'])
   for attr,n,offset in [('position',3,0),('normal',3,3),('color',3,6),('uv',2,9),('snowBank',1,11),('snowPacked',1,12)]:
    loc=al(p,attr.encode())
    if loc>=0:ena(loc);vertexptr(loc,n,0x1406,0,13*4,P(offset*4))
   draw(0x0004,group['count'],0x1405,P(group['offset']*4))
  pixels=np.empty((H,W,4),dtype=np.uint8);read(0,0,W,H,0x1908,0x1401,pixels.ctypes.data)
  path=str(root)+'-'+name+('-low' if low else '')+('-geometry' if '--clay' in sys.argv else '')+'.jpg';Image.fromarray(pixels[::-1,:,:3]).save(path,quality=94)
  print('render',path,flush=True)
if __name__=='__main__':
 for arg in sys.argv[1:]:
  if not arg.startswith('--'):main(Path(arg),'--low' in sys.argv)
