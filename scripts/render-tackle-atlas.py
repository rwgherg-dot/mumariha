"""Render actual exported tackle meshes with a lightweight offscreen GLES studio.
The supplemental atlas leaves the original market atlas (other categories) untouched. No source artwork is needed.
Usage: python scripts/render-tackle-atlas.py data_dir [--update-atlas] [--gallery path]
"""
import os,sys,ctypes as C,json,argparse
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw,ImageFont,ImageOps
os.environ.setdefault('EGL_PLATFORM','surfaceless')
E=C.CDLL('libEGL.so.1');G=C.CDLL('libGLESv2.so.2')
I=C.c_int;U=C.c_uint;F=C.c_float;P=C.c_void_p
def ef(n,ret,*args):
 f=getattr(E,n);f.argtypes=args;f.restype=ret;return f
def gf(n,ret,*args):
 f=getattr(G,n);f.argtypes=args;f.restype=ret;return f
getproc=ef('eglGetProcAddress',P,C.c_char_p)
getplat=C.CFUNCTYPE(P,U,P,P)(getproc(b'eglGetPlatformDisplayEXT'))
display=getplat(0x31DD,None,None)
a,b=I(),I();assert ef('eglInitialize',U,P,P,P)(display,C.byref(a),C.byref(b))
assert ef('eglBindAPI',U,U)(0x30A0)
attrib=(I*17)(0x3024,8,0x3023,8,0x3022,8,0x3021,8,0x3025,24,0x3033,1,0x3040,0x40,0x3038)
conf=P();n=I();assert ef('eglChooseConfig',U,P,P,P,I,P)(display,attrib,C.byref(conf),1,C.byref(n)) and n.value
S=int(os.environ.get("TACKLE_RENDER_SIZE","384"))
surf=ef('eglCreatePbufferSurface',P,P,P,P)(display,conf,(I*5)(0x3057,S,0x3056,S,0x3038))
ctx=ef('eglCreateContext',P,P,P,P,P)(display,conf,None,(I*3)(0x3098,3,0x3038))
assert ef('eglMakeCurrent',U,P,P,P,P)(display,surf,surf,ctx)
def shader(kind,src):
 s=gf('glCreateShader',U,U)(kind);source=C.c_char_p(src.encode())
 gf('glShaderSource',None,U,I,P,P)(s,1,C.byref(source),None);gf('glCompileShader',None,U)(s)
 status=I();gf('glGetShaderiv',None,U,U,P)(s,0x8B81,C.byref(status))
 if not status.value:
  buf=C.create_string_buffer(8192);gf('glGetShaderInfoLog',None,U,I,P,P)(s,len(buf),None,buf);raise RuntimeError(buf.value.decode())
 return s
vertex="""#version 300 es
precision highp float;layout(location=0)in vec3 pos;layout(location=1)in vec3 normal;layout(location=2)in vec2 uv;
uniform mat4 matrix;out vec3 N;out vec2 V;
void main(){gl_Position=matrix*vec4(pos,1.);N=normal;V=uv;}
"""
fragment="""#version 300 es
precision highp float;in vec3 N;in vec2 V;out vec4 frag;
uniform vec3 color,viewDir,emissive;uniform float metal,rough;uniform sampler2D tex;uniform int hasTex;
const float PI=3.14159265;
vec3 direct(vec3 n,vec3 v,vec3 light,vec3 radiance,vec3 base,vec3 F0){
 vec3 h=normalize(v+light);float nv=max(dot(n,v),.001),nl=max(dot(n,light),0.),nh=max(dot(n,h),.001),vh=max(dot(v,h),0.);
 float a=rough*rough,a2=a*a,den=nh*nh*(a2-1.)+1.,D=a2/(PI*den*den+.00001);
 float k=(rough+1.)*(rough+1.)/8.,g=(nv/(nv*(1.-k)+k))*(nl/(nl*(1.-k)+k));
 vec3 F=F0+(1.-F0)*pow(1.-vh,5.);
 return radiance*nl*((1.-F)*(1.-metal)*base/PI + D*g*F/(4.*nv*max(nl,.001)));
}
void main(){
 vec3 n=normalize(N), v=normalize(viewDir), base=color;
 if(hasTex==1)base*=texture(tex,V).rgb;
 vec3 refl=reflect(-v,n);
 vec3 F0=mix(vec3(.045),base,metal);
 // Broad studio panels and cool bounce; strong enough for dark metal without washing out paint.
 float k=pow(max(dot(refl,normalize(vec3(2.,3.,1.))),0.),mix(24.,2.,rough));
 float r=pow(max(dot(refl,normalize(vec3(-2.,1.,-2.))),0.),mix(16.,1.8,rough));
 float f=pow(max(dot(refl,normalize(vec3(.0,.6,3.))),0.),mix(12.,2.,rough));
 vec3 env=vec3(.11,.135,.16)+k*vec3(.9,.81,.65)+r*vec3(.49,.65,.88)+f*vec3(.36,.43,.49);
 vec3 F=F0+(1.-F0)*pow(1.-max(dot(n,v),0.),5.);
 vec3 outC=base*(1.-metal)*(.25+.21*max(n.y,0.))+F*env+emissive;
 outC+=direct(n,v,normalize(vec3(3.,4.,2.)),vec3(3.0,2.7,2.4),base,F0);
 outC+=direct(n,v,normalize(vec3(-4.,2.,-3.)),vec3(1.,1.3,1.65),base,F0);
 outC+=direct(n,v,normalize(vec3(-.2,.7,3.)),vec3(.52,.56,.61),base,F0);
 outC=outC/(1.+outC*.38);
 frag=vec4(mix(outC*12.92,1.055*pow(max(outC,vec3(0)),vec3(1./2.4))-.055,step(.0031308,outC)),1.);
}
"""
prog=gf('glCreateProgram',U)()
for typ,src in [(0x8B31,vertex),(0x8B30,fragment)]:gf('glAttachShader',None,U,U)(prog,shader(typ,src))
gf('glLinkProgram',None,U)(prog);status=I();gf('glGetProgramiv',None,U,U,P)(prog,0x8B82,C.byref(status));assert status.value
gf('glUseProgram',None,U)(prog)
loc=gf('glGetUniformLocation',I,U,C.c_char_p)
def u(name,v):
 l=loc(prog,name.encode())
 if isinstance(v,int):gf('glUniform1i',None,I,I)(l,v)
 elif isinstance(v,float):gf('glUniform1f',None,I,F)(l,v)
 elif len(v)==16:gf('glUniformMatrix4fv',None,I,I,U,P)(l,1,0,np.array(v,dtype=np.float32).ctypes.data)
 else:gf('glUniform3f',None,I,F,F,F)(l,*v)
glgen=gf('glGenBuffers',None,I,P);bind=gf('glBindBuffer',None,U,U);data=gf('glBufferData',None,U,C.c_ssize_t,P,U)
vbo,ibo=U(),U();glgen(1,C.byref(vbo));glgen(1,C.byref(ibo))
bind(0x8892,vbo);bind(0x8893,ibo)
for i,n,offset in [(0,3,0),(1,3,12),(2,2,24)]:
 gf('glEnableVertexAttribArray',None,U)(i);gf('glVertexAttribPointer',None,U,I,U,U,I,P)(i,n,0x1406,0,32,P(offset))
gf('glViewport',None,I,I,I,I)(0,0,S,S);gf('glEnable',None,U)(0x0B71);gf('glEnable',None,U)(0x0B44)
gf('glClearColor',None,F,F,F,F)(0,0,0,0)
def upload_texture(path,w,h,encoded=False):
 t=U();gf('glGenTextures',None,I,P)(1,C.byref(t));gf('glBindTexture',None,U,U)(0x0DE1,t)
 if encoded:
  im=Image.open(path).convert('RGBA');w,h=im.size;a=np.asarray(im,dtype=np.uint8).copy()
 else:a=np.fromfile(path,dtype=np.uint8)
 gf('glTexImage2D',None,U,I,I,I,I,I,U,U,P)(0x0DE1,0,0x8C43,w,h,0,0x1908,0x1401,a.ctypes.data)
 for par,val in [(0x2801,0x2703),(0x2800,0x2601),(0x2802,0x2901),(0x2803,0x2901)]:gf('glTexParameteri',None,U,U,I)(0x0DE1,par,val)
 gf('glGenerateMipmap',None,U)(0x0DE1);return t.value
def render(root,m,mats,tex):
 aspect=m.get('aspect',1);w,h=(S,round(S/aspect)) if aspect>=1 else (round(S*aspect),S)
 gf('glViewport',None,I,I,I,I)(0,0,w,h)
 v=np.fromfile(root/(m['file']+'.verts'),dtype=np.float32);i=np.fromfile(root/(m['file']+'.idx'),dtype=np.uint32)
 bind(0x8892,vbo);data(0x8892,v.nbytes,v.ctypes.data,0x88E0);bind(0x8893,ibo);data(0x8893,i.nbytes,i.ctypes.data,0x88E0)
 gf('glClear',None,U)(0x4000|0x0100);u('matrix',m['matrix']);u('viewDir',m['view']);u('tex',0)
 for d in m['draws']:
  mat=mats[d['material']];u('color',mat['color']);u('metal',float(mat['metal']));u('rough',float(mat['rough']));u('emissive',mat['emissive'])
  t=mat['texture'];u('hasTex',int(t>=0))
  if t>=0:gf('glBindTexture',None,U,U)(0x0DE1,tex[t])
  gf('glDrawElements',None,U,I,U,P)(0x0004,d['count'],0x1405,P(d['offset']*4))
 pixels=np.empty((h,w,4),dtype=np.uint8);gf('glReadPixels',None,I,I,I,I,U,U,P)(0,0,w,h,0x1908,0x1401,pixels.ctypes.data)
 return Image.fromarray(pixels[::-1].copy(),'RGBA')
def main():
 parser=argparse.ArgumentParser();parser.add_argument('data',type=Path);parser.add_argument('--update-atlas',action='store_true');parser.add_argument('--gallery',type=Path);parser.add_argument('--cells',type=Path)
 args=parser.parse_args();root=args.data;meta=json.loads((root/'meta.json').read_text());mats=meta['materials']
 tex=[upload_texture(root/t['file'],t['w'],t['h'],t.get('encoded',False)) for t in meta['textures']]
 atlas={};images=[]
 if args.cells:args.cells.mkdir(parents=True,exist_ok=True)
 for j,m in enumerate(meta['models']):
  im=render(root,m,mats,tex)
  if im.getbbox() is None:raise RuntimeError('Empty rendering: '+m['id'])
  if args.cells:im.save(args.cells/(m['file']+'.png'))
  if args.gallery:
   thumb=ImageOps.contain(im,(192,192),Image.Resampling.LANCZOS)
   tile=Image.new('RGBA',(192,192));tile.paste(thumb,((192-thumb.width)//2,(192-thumb.height)//2));images.append((m['id'],tile))
  if args.update_atlas and m['index']>=0:
   a,cell=divmod(m['index'],108)
   if a not in atlas:
    path=Path('assets/images/tackle-thumbs-%d.webp'%a)
    atlas[a]=Image.open(path).convert('RGBA') if path.exists() else Image.new('RGBA',(1536,1152))
   atlas[a].paste(im.resize((128,128),Image.Resampling.LANCZOS),((cell%12)*128,(cell//12)*128))
  if j%40==0:print('Rendered',j+1,'/',len(meta['models']),flush=True)
 for a,img in atlas.items():img.save('assets/images/tackle-thumbs-%d.webp'%a,quality=90,method=5,exact=True)
 if args.gallery:
  cols=6;rows=(len(images)+cols-1)//cols;canvas=Image.new('RGB',(cols*200,rows*218),(36,39,42))
  d=ImageDraw.Draw(canvas);font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',12)
  for j,(name,im) in enumerate(images):
   x=j%cols*200+4;y=j//cols*218
   canvas.paste(im,(x,y),im);d.text((x+7,y+195),name,font=font,fill=(219,222,223))
  args.gallery.parent.mkdir(parents=True,exist_ok=True);canvas.save(args.gallery,quality=92)
 print('Rendered',len(meta['models']),'models;',len(atlas),'updated sheets')
if __name__=='__main__':main()
