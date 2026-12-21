"""Build in Blender 5.2, -b --factory-startup -P art/fisherman.py. Coordinates in mm, Y up, facing +Z."""
import bpy, bmesh, numpy as np, os, sys, random
from math import *
from mathutils import Vector as V, Matrix
from pathlib import Path
art=Path(__file__).parent
out=art.parent/'assets/models'
cache=art.parent.parent/'nylon'
cache.mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
sc.unit_settings.system='METRIC'
sc.render.image_settings.file_format='JPEG'
sc.render.image_settings.quality=93
sc.render.image_settings.color_mode='RGB'
random.seed(41)
def image(name,buf,data=True):
    path=str(cache/(name+'.jpg'))
    if buf is not None:
        im=bpy.data.images.new(name,2048,2048,alpha=False)
        im.colorspace_settings.name='Non-Color'
        rgba=np.ones((2048,2048,4),np.float32)
        rgba[:,:,:3]=buf
        im.pixels.foreach_set(rgba.ravel())
        im.filepath_raw=path
        im.file_format='JPEG'
        im.save(quality=94)
        bpy.data.images.remove(im)
    im=bpy.data.images.load(path)
    im.colorspace_settings.name='Non-Color' if data else 'sRGB'
    im.pack()
    return im

def fabric():
    if (cache/'twillORM.jpg').exists():
        return [image('twill'+key,None,key!='Base') for key in ['Base','Normal','ORM']]
    n=2048
    rng=np.random.default_rng(42)
    y,x=np.mgrid[:n,:n].astype('f')*(2*pi/n)
    def noise(freq):
        a=np.zeros_like(x)
        for k in range(12):
            i,j=rng.integers(-freq,freq+1,2)
            a+=np.sin(i*x+j*y+rng.random()*tau)
        return a*.12
    a=noise(9); b=noise(70); c=noise(29)
    U=x*256+a+b*.22
    W=y*256+c+b*.18
    weave=np.cos(U)*.26+np.sin(W)*.28+.32*np.cos((U+W)*.5)*np.sin(U-W)
    fine=rng.normal(0,.35,(n,n)).astype('f')
    # Fine, directional creasing of laminated nylon between major folds.
    field=noise(13)*2+noise(37)*.33
    crease=np.exp(-np.abs(np.sin(4*x-7*y+field)) * 6)
    h=weave+fine*.43+b*.52+a*.9+c*.55-1.6*crease
    f=np.clip(.89+.026*a+.022*b+.02*c-.09*crease+.055*weave+.035*fine,0,1)
    base=image('twillBase',f[:,:,None],False)
    dy,dx=np.gradient(h)
    normal=image('twillNormal',np.stack([.5-.39*dx,.5-.39*dy,np.ones_like(h)*.97],2).clip(0,1))
    orm=image('twillORM',np.stack([.925+.09*weave+.07*b,.685+.08*h+.035*fine,np.zeros_like(h)],2).clip(0,1))
    return base,normal,orm
base,normal,orm=fabric()
def mat(name,color,r=.7,m=0,tex=0):
    ma=bpy.data.materials.new(name);ma.use_nodes=True
    nodes=ma.node_tree.nodes; link=ma.node_tree.links.new
    p=nodes.get('Principled BSDF')
    p.inputs['Roughness'].default_value=r
    p.inputs['Metallic'].default_value=m
    rgb=tuple((u/255)**2.2 for u in bytes.fromhex(color))+(1,)
    p.inputs['Base Color'].default_value=ma.diffuse_color=rgb
    def node(typ,x,y):
        ob=nodes.new(typ);ob.location=(x,y);return ob
    if tex:
        def img(i,y):
            t=node('ShaderNodeTexImage',-1150,y);t.image=i;return t.outputs[0]
        mix=node('ShaderNodeMixRGB',-680,400);mix.blend_type='MULTIPLY'
        mix.inputs[0].default_value=1;mix.inputs[2].default_value=rgb
        link(img(base,450),mix.inputs[1]);link(mix.outputs[0],p.inputs['Base Color'])
        norm=node('ShaderNodeNormalMap',-640,-480);norm.inputs[0].default_value=tex
        link(img(normal,-460),norm.inputs[1]);link(norm.outputs[0],p.inputs['Normal'])
        split=node('ShaderNodeSeparateColor',-750,0);link(img(orm,0),split.inputs[0])
        link(split.outputs[1],p.inputs['Roughness']);link(split.outputs[2],p.inputs['Metallic'])
        if 'glTF Material Output' not in bpy.data.node_groups:
            g=bpy.data.node_groups.new('glTF Material Output','ShaderNodeTree')
            g.interface.new_socket(name='Occlusion',in_out='INPUT',socket_type='NodeSocketFloat')
        occ=node('ShaderNodeGroup',-460,60);occ.node_tree=bpy.data.node_groups['glTF Material Output']
        link(split.outputs[0],occ.inputs[0])
    return ma
coat=mat('Membrane','32333c',tex=.87)
pant=mat('Softshell','31323b',tex=.52)
rein=mat('Cordura','42464e',tex=1.22)
web=mat('Nylon','777f90',tex=.86)
pack=mat('Ripstop','24272e',tex=.85)
mask=mat('Mesh','2e3036',tex=1.63)
thread=mat('Piping','444855',.74)
rub=mat('Rubber','101216',.68)
leath=mat('Leather','1f2229',.48)
plastic=mat('Acetal','1a1d24',.36)
shell=mat('Graphite','191c22',.48,.16)
steel=mat('Alloy','8a929f',.34,.83)
lens=mat('Chrome','c6d0dc',.055,1)
red=mat('Pull','e1401e',.43)
snow=mat('Frost','d2dbe5',.89)
wine=mat('Enamel','861828',.29,.43)
def loc(p):return V((p[0],-p[2],p[1]))*.001
def clamp(t):return min(1,max(0,t))
def mix(a,b,t):return a+(b-a)*t
def weight(a,b,t):
    f=clamp(t);f=f*f*(3-2*f)
    return {a:1-f,b:f}
def sp(x,n):return copysign(abs(x)**n,x)
def rot(s):return Matrix.Rotation(s*pi/6,3,'Z')
def arm(s,t,x=0,z=0):return V((s*206,1462,0))+rot(s)@V((s*x,-t,z))
def side(s):return 'L' if s>0 else 'R'
def digit(s,i,j):return ['Index','Middle','Ring','Little','Thumb'][i]+str(j)+side(s)
def knuckle(s,i,j):
    if i==4:return arm(s,620+j*20,-13-j*11,34+9*j)
    return arm(s,[667,672,668,661][i]+j*[25,27,25,22][i],-j*j*1.45,(1.5-i)*23)
data=bpy.data.armatures.new('Humanoid')
rig=bpy.data.objects.new('FishermanRig',data);sc.collection.objects.link(rig)
bpy.context.view_layer.objects.active=rig;rig.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
def bone(name,a,b,parent=None):
    k=data.edit_bones.new(name);k.head=loc(a);k.tail=loc(b)
    if parent:k.parent=data.edit_bones[parent]
bone('Hips',(0,920,0),(0,1060,0))
for name,y,h,parent in [('Spine',1060,180,'Hips'),('Chest',1240,212,'Spine'),('Neck',1452,139,'Chest'),('Head',1591,191,'Neck')]:
    bone(name,(0,y,0),(0,y+h,0),parent)
for s in (-1,1):
    l=side(s)
    bone('Shoulder'+l,(s*42,1452,0),arm(s,0),'Chest')
    bone('UpperArm'+l,arm(s,0),arm(s,320),'Shoulder'+l)
    bone('Forearm'+l,arm(s,320),arm(s,590),'UpperArm'+l)
    bone('Hand'+l,arm(s,590),arm(s,670),'Forearm'+l)
    for i in range(5):
        for j in range(3):bone(digit(s,i,j),knuckle(s,i,j),knuckle(s,i,j+1),'Hand'+l if not j else digit(s,i,j-1))
    bone('Thigh'+l,(s*103,920,0),(s*126,508,25),'Hips')
    bone('Shin'+l,(s*126,508,25),(s*144,104,0),'Thigh'+l)
    bone('Foot'+l,(s*144,104,0),(s*144,48,141),'Shin'+l)
    bone('Toes'+l,(s*144,48,141),(s*144,48,211),'Foot'+l)
bpy.ops.object.mode_set(mode='OBJECT')
groups={}
def part(name,w):
    global G,W
    G=groups.setdefault(name,([],[],[],[],[],[])); W=w
def surface(m,n,k,fn,wrap=True,cap=True,uv=(1,1),shade=None):
    vs,fs,ms,uvs,ws,cs=G
    start=len(vs);r=n if wrap else n+1
    for j in range(k+1):
        for i in range(r):
            u,v=i/n,j/k
            p=V(fn(u,v));vs.append(loc(p))
            a=W(p,u,v) if callable(W) else W
            ws.append({a:1} if type(a)==str else a)
            c=shade(u,v) if shade else 1.
            cs.append((c,c,c,1))
    for j in range(k):
        for i in range(n):
            a=start+j*r+i;b=start+j*r+(i+1)%r
            fs.append((a,b,b+r,a+r));ms.append(m)
            uvs.append([(x*uv[0]/n,y*uv[1]/k) for x,y in [(i,j),(i+1,j),(i+1,j+1),(i,j+1)]])
    if wrap and cap:
        for j in [0,k]:
            fs.append(tuple(start+j*r+i for i in range(n)));ms.append(m)
            uvs.append([(.5+.4*cos(tau*i/n),.5+.4*sin(tau*i/n)) for i in range(n)])
def tube(m,pts,r=2,n=6,closed=False):
    pts=list(map(V,pts))
    if closed:pts.append(pts[0])
    frames=[]
    for i,p in enumerate(pts):
        d=(pts[i+1 if i+1<len(pts) else 1 if closed else i]-pts[i-1 if i else -2 if closed else 0]).normalized()
        a=d.orthogonal().normalized() if i==0 else (a-d*a.dot(d)).normalized()
        frames.append((a,d.cross(a)))
    def f(u,v):
        j=round(v*(len(pts)-1));a,b=frames[j]
        return pts[j]+(a*cos(tau*u)+b*sin(tau*u))*(r[j] if type(r)==list else r)
    surface(m,n,len(pts)-1,f,cap=not closed,uv=(.12,.6))
def box(m,p,w,h,d,angle=0):
    R=Matrix.Rotation(angle,3,'Z')
    surface(m,4,1,lambda u,v:V(p)+R@V((w*.7071*sin(tau*u+pi/4),h*(v-.5),d*.7071*cos(tau*u+pi/4))),uv=(.32,.1))
def oval(m,p,x,y,z,n=10,k=6):
    surface(m,n,k,lambda u,v:V(p)+V((x*sin(tau*u)*cos((v-.5)*3.08),y*sin((v-.5)*3.08),z*cos(tau*u)*cos((v-.5)*3.08))),uv=(.33,.25))
def loft(m,rows,n=24,warp=None,power=1,uv=(1,1),shade=None):
    def fn(u,v):
        y,x,z,a,b=rows[round(v*(len(rows)-1))]
        t=u*tau;P=V((x+a*sp(sin(t),power),y,z+b*sp(cos(t),power)))
        return warp(P,t,v) if warp else P
    surface(m,n,len(rows)-1,fn,uv=uv,shade=shade)
def strap(m,pts,width,depth,axis=(1,0,0),norm=(0,0,1)):
    pts=list(map(V,pts))
    def f(u,v):
        i=round(v*(len(pts)-1));a=tau*u+pi/4
        return pts[i]+V(axis)*width*.7071*sin(a)+V(norm)*depth*.7071*cos(a)
    surface(m,4,len(pts)-1,f,uv=(.28,1))
def profile(rows,t):
    for a,b in zip(rows,rows[1:]):
        if t<=b[0]:
            return [mix(x,y,clamp((t-a[0])/(b[0]-a[0]))) for x,y in zip(a,b)]
    return rows[-1]
def folds(t,y,phase=0):
    q=y*.084+4.4*sin(2*t+phase+y*.011)+2.2*sin(3*t+y*.019)
    return (3.4*sin(5*t+y*.016+phase)+2.2*cos(9*t-y*.013)+4.4*sin(q)+2.9*sin(2*q+1)+1.5*cos(13*t+y*.053))
def torso(p,u,v):
    y=p.y
    return weight('Hips','Spine',(y-987)/164) if y<1152 else weight('Spine','Chest',(y-1152)/194)
def jacket(t,y,extra=0):
    _,a,b,z=profile([(925,205,151,5),(957,203,149,5),(1030,184,137,6),(1067,172,129,7),(1095,179,128,6),(1155,188,140,6),(1280,196,143,4),(1360,210,149,3),(1442,231,138,0),(1487,225,129,0),(1515,173,101,0),(1540,99,90,0)],y)
    # Diagonal tension ridges between the shoulder harness, pockets and waist.
    phi=.044*y+5*cos(3*t+sin(.019*y))+.58*sin(.065*y)
    seam=sin(phi)+.48*sin(2*phi+1)
    d=(folds(t,y)*.48+6.6*seam)*(.54+.83*abs(sin(t)))*min(1,.17+abs(y-1067)/42,.23+(y-925)/29)+extra
    return V(((a+d)*sp(sin(t),.89),y,z+(b+d)*sp(cos(t),.89)))
part('Jacket',torso)
surface(coat,48,46,lambda u,v:jacket(tau*u,925+615*v),uv=(1.9,1),shade=lambda u,v:1-.32*exp(-((v-.233)/.05)**2)-.35*v**9)
def line(a,b,n):return [mix(a,b,i/n) for i in range(n+1)]
strap(coat,[jacket(0,y,6) for y in line(925,1512,46)],47,9)
for t in [-.09,.09]:
    tube(pack,[jacket(t,y,11) for y in line(926,1515,36)],1.9,5)
tube(pack,[jacket(t,950,2) for t in line(0,tau,49)],1.5,5)
for s in [-1,1]:
    def pocket(t):return jacket(s*(.55+t*.33),1232-t*137,4)
    tube(pack,[pocket(t) for t in line(0,1,21)],5,7)
    tube(rub,[pocket(t)+V((s*3,0,4)) for t in line(0,1,21)],2,5)
    tube(plastic,[pocket(0),pocket(0)+V((s*5,-23,8))],4)
    tube(pack,[jacket(s*t,1455+39*cos(t),2) for t in line(.56,2.4,19)],1.2,4)
# Hood folded outwards and storm collar
loft(coat,[(1328,0,-169,62,54),(1363,0,-156,126,91),(1450,0,-130,172,137),(1520,0,-108,173,119),(1559,0,-92,152,87),(1573,0,-101,136,68),(1552,0,-121,109,47)],32,lambda p,t,v:p+V((sin(t)*folds(t,p.y),13*cos(3*t),cos(t)*folds(t,p.y))))
for i in range(2):
    tube(pack,[(163*sin(t),1514+26*i+14*cos(3*t),-105+103*cos(t)) for t in line(1.13,5.15,30)],5,7)
loft(coat,[(1475,0,3,111,118),(1492,0,3,130,135),(1520,0,4,144,148),(1540,0,4,138,145),(1558,0,6,137,147),(1576,0,6,126,140),(1582,0,7,111,121),(1549,0,7,93,105)],36,lambda p,t,v:p+V((cos(t*6)*4,8*sin(3*t)-13*cos(t),sin(t*5+v*12)*5)))
strap(pack,[(-5,1450,146),(-5,1490,152),(-5,1527,157),(-4,1558,148)],32,7)
tube(plastic,[(-1,1498,158),(0,1528,161),(0,1536,161)],[3,6,5])
for s in [-1,1]:
    tube(pack,[(s*14,1541,154),(s*65,1554,134),(s*104,1551,102),(s*135,1563,49)],3)
    tube(rub,[(s*112,1552,88),(s*141,1571,53),(s*157,1591,19),(s*144,1602,6),(s*104,1592,17)],2,5)
    box(plastic,(s*137,1569,57),12,19,9,-s*.43)
tube(red,[(1,1532,164),(6,1517,169),(7,1512,169)],[2,5,3],8)

# Fully covered head, replaceable shell and goggles
part('Balaclava','Head')
loft(mask,[(1512,0,9,83,85),(1572,0,11,89,94),(1591,0,48,68,72),(1606,0,39,81,91),(1632,0,29,92,104),(1654,0,23,96,109),(1674,0,24,97,111),(1712,0,16,101,109),(1778,0,14,92,92),(1810,0,9,63,59)],32,power=.91,uv=(1.74,1))
def face(u,v):
    t=(u-.5)*1.8
    return V((96*sp(sin(t),.91),1593+v*93+13*abs(t),34+103*sp(cos(t),.91)+12*exp(-19*t*t)*v-12*(1-v)**4))
surface(mask,26,10,face,False,uv=(.35,.17))
for s in [-1,1]:
    tube(rub,[face((1+s)*.5,v) for v in line(0,1,6)],2.3)
    tube(pack,[face(.5+s*.387,v) for v in line(.12,.75,6)],1.5,5)
part('Helmet','Head')
def dome(t,v):
    a=1.69*(1-v)+.014
    return V((116*sin(t)*sin(a),1726+124*cos(a)+62*(max(cos(t),0)**1.35)*(1-v)**3,11+136*cos(t)*sin(a)))
surface(shell,52,16,lambda u,v:dome(tau*u,v),uv=(1,.5))
tube(rub,[dome(t,0) for t in line(0,tau,52)],5,8)
tube(plastic,[dome(t,.61) for t in line(0,tau,40)],1.3,5)
for s in [-1,1]:
    oval(rub,(s*95,1665,3),19,72,65,16,10)
    oval(shell,(s*101,1683,-13),15,52,58,14,8)
    for off in [-.58,-2.36]:
        t=s*off
        pts=[dome(t+.151*cos(a),.31+.041*sin(a)) for a in line(0,tau,16)]
        tube(plastic,pts,1.7,5)
        surface(rub,16,2,lambda u,v:dome(t+(.05+.1*v)*cos(tau*u),.31+(.012+.03*v)*sin(tau*u))+V((sin(t)*1.5,1.3,cos(t)*1.5)),cap=False)
    tube(rub,[(s*96,1649,-44),(s*109,1625,5),(s*81,1589,42),(s*35,1571,81),(0,1570,89)],7,7)
    tube(plastic,[(s*103,1661,31),(s*98,1622,35),(s*81,1589,45)],8,7)
    box(red,(s*90,1600,47),11,15,12,-s*.44)
    for i in range(18):
        a=random.uniform(.03,3.1)*s;v=random.uniform(.07,.67);r=random.uniform(.018,.1)
        tube(thread,[dome(a+d,v+d*.42)+V((sin(a),.7,cos(a)))*.65 for d in [0,r/2,r]],[.09,.56,.11],3)
part('Goggles','Head')
loft(rub,[(1677,0,10,119,114),(1681,0,10,121,115),(1719,0,10,121,115),(1724,0,10,119,114)],36,lambda p,t,v:p+V((0,6*cos(t),0)))
for s in [-1,1]:
    box(plastic,(119*s,1701,19),9,49,32)
    for z in [8,28]:box(rub,(124*s,1701,z),3,41,4)
def glass(u,v):
    a=(u-.5)*2
    t=a*(1.343-.078*abs(2*v-1)**5)
    low=1643+15*a*a+35*exp(-((a/.166)**2))+7*abs(a)**8
    high=1756-16*a*a-13*abs(a)**8
    return V(((109+4*sin(pi*v))*sin(t),mix(low,high,v),19+(139+7*sin(pi*v))*cos(t)))
rim=[glass(u,0) for u in line(0,1,40)]+[glass(1,v) for v in line(.125,1,7)]+[glass(u,1) for u in line(.975,0,39)]+[glass(0,v) for v in line(.875,0,7)]
tube(rub,[p-V((0,0,6)) for p in rim],7.3,7)
tube(plastic,rim,2.4,6)
surface(lens,44,12,glass,False)
# Soft backpack, harness, doubler straps and belt
part('Pack',torso)
loft(pack,[(1028,0,-169,122,61),(1042,0,-177,148,88),(1080,0,-187,159,99),(1160,0,-183,161,101),(1290,0,-180,153,100),(1420,0,-174,147,94),(1462,0,-161,136,82),(1497,0,-145,100,55)],32,lambda p,t,v:p+V((sin(t)*folds(t,p.y)*.45,0,cos(t)*folds(t,p.y)*.5)),.65)
loft(coat,[(1063,0,-268,95,21),(1084,0,-269,122,34),(1196,0,-267,123,48),(1280,0,-264,119,41),(1341,0,-254,82,28)],28,power=.66)
tube(rub,[(-131,1104,-274),(-124,1289,-285),(-88,1348,-280),(0,1367,-276),(88,1348,-280),(124,1289,-285),(131,1104,-274)],4)
for s in (-1,1):
    tube(plastic,[(s*15,1365,-276),(s*21,1323,-298)],4)
    for y in [1117,1269]:
        strap(rein,[(s*152,y,-148),(s*163,y,-215),(s*133,y,-273),(s*92,y,-304)],22,6,(0,1,0),(s*.7,0,-.7))
        box(plastic,(s*100,y,-304),29,31,11)
    pts=[V((s*x,y,z)) for x,y,z in [(105,1420,-183),(125,1509,-136),(128,1536,-82),(125,1545,0),(117,1531,74),(107,1501,127),(101,1443,148),(102,1380,151),(111,1330,147),(126,1285,138)]]
    surface(rein,10,len(pts)-1,lambda u,v:pts[round(v*(len(pts)-1))]+V((22*sp(sin(u*tau),.6),10*cos(tau*u)*sin(pi*v),10*sp(cos(tau*u),.6)*(-cos(pi*v)))),uv=(.25,1.4))
    for k in [-18,18]:
        tube(pack,[p+V((k,3,5)) for p in pts],2.2,5)
    strap(web,[p+V((0,4,10)) for p in pts[4:]],21,4)
    box(plastic,(s*125,1291,149),41,35,13,-s*.31)
    box(plastic,(s*106,1458,151),38,17,14,-s*.14)
    for y in [1283,1297]:box(web,(s*125,y,157),29,5,4,-s*.31)
    tail=[(s*x,y,z) for x,y,z in [(125,1284,155),(166,1217,111),(192,1154,55),(188,1116,-23),(164,1116,-146)]]
    strap(web,tail,24,6,(s*.4,.65,-.65),(s*.7,0,.7))
    strap(rein,[(s*171,1196,99),(s*201,1095,48),(s*207,994,32),(s*217,967,30)],19,3,(.3,0,-1),(1,0,0))
for y,h,w in [(1068,34,41),(1340,22,32)]:
    if y<1200:
        loft(web,[(y-h/2,0,6,181,137),(y-h/2+3,0,6,183,140),(y+h/2-3,0,6,183,140),(y+h/2,0,6,181,137)],40,power=.89,uv=(2,.08))
        z=150
    else:
        strap(web,[(-112,y,160),(-54,y-3,168),(0,y-3,170),(55,y-3,168),(112,y,160)],h,6,(0,1,0))
        z=173
    box(plastic,(0,y,z),w+20,h+5,14)
    box(rub,(5,y,z+6),w-9,h,9)
    for s in [-1,1]:
        box(rein,(s*(w*.5),y,z+7),6,h,5)
        box(plastic,(s*(w*.5+22),y,z-4),6,h+5,9)
    box(steel,(-6,y,z+11),3,h-5,3,-.24)

# Articulated sleeves, gloves and lower body
for s in [-1,1]:
    l=side(s)
    def sleeveW(p,u,v):
        t=(rot(-s)@(p-arm(s,0))).y*-1
        if t<90:return weight('Chest','UpperArm'+l,(t+69)/128)
        return weight('UpperArm'+l,'Forearm'+l,(t-241)/158)
    part('Sleeve'+l,sleeveW)
    def sleeve(u,v):
        t=-71+665*v;a=u*tau
        _,r=profile([(-71,19),(-61,49),(-35,79),(4,88),(99,82),(204,79),(289,74),(333,79),(418,74),(508,66),(547,70),(580,60),(594,54)],t)
        r+=folds(a,t,s)*min(1,v*10,(1-v)*16)*(.57+.87*exp(-((t-314)/117)**2)+.56*exp(-((t-520)/52)**2))
        return arm(s,t,r*sin(a)-max(0,22-.15*max(0,t)),r*cos(a)*1.045)
    surface(coat,24,44,sleeve,uv=(1,1.3))
    tube(pack,[sleeve(.3,v) for v in line(.1,.94,34)],1.9,5)
    for t,r,h,m in [(574,63,38,pack),(559,67,13,leath),(591,57,9,rub)]:
        surface(m,20,1,lambda u,v:arm(s,t+(v-.5)*h,r*sin(tau*u),r*cos(tau*u)),uv=(.53,.1))
    part('Glove'+l,'Hand'+l)
    def palm(u,v):
        t,x,z=profile([(567,48,48),(602,41,50),(625,33,48),(650,29,51),(673,23,48),(685,15,37)],567+118*v)
        return arm(s,t,x*sp(sin(tau*u),.8),z*sp(cos(tau*u),.8))
    surface(leath,16,10,palm,uv=(.55,.18))
    tube(rub,[arm(s,608,41*sin(t),50*cos(t)) for t in line(0,tau,20)],3,6)
    for z in [-22,0,22]:tube(rein,[arm(s,621,32,z),arm(s,641,30,z),arm(s,664,24,z)],2,5)
    for i in range(5):
        def fingerW(p,u,v):
            j=min(2,int(v*3))
            return weight(digit(s,i,j-1) if j else 'Hand'+l,digit(s,i,j),min(1,.51+(v*3-j)*1.8))
        part('Glove'+l,fingerW)
        pts=[knuckle(s,i,0).lerp(knuckle(s,i,3),v)+rot(s)@V((s*3*sin(v*pi),0,0)) for v in line(0,1,8)]
        tube(leath,pts,[r*(1.21 if i==4 else 1) for r in [13,13,12,12.5,11,11.8,11,10,6]],9)
        tube(rub,[p+rot(s)@V((s*10,0,3)) for p in pts[1:-1:2]],1.65,4)
    def legW(p,u,v):
        if p.y>825:return weight('Thigh'+l,'Hips',(p.y-825)/160)
        return weight('Shin'+l,'Thigh'+l,(p.y-413)/182)
    part('Trousers',legW)
    def leg(a,y,d=0):
        _,x,z,r,b=profile([(146,144,0,81,96),(189,143,0,83,93),(235,140,-5,83,91),(275,139,-2,79,80),(345,135,0,84,86),(400,132,5,81,91),(505,126,22,82,92),(570,122,16,86,96),(674,119,6,98,104),(786,110,0,105,118),(888,98,0,105,124),(980,96,0,96,111)],y)
        f=folds(a,y,s*2)*(.54+1.3*exp(-((y-292)/121)**2)+.32*sin(a*3+y*.023)) + d
        return V((s*(x+(r+f)*sin(a)),y,z+(b+f)*cos(a)))
    surface(pant,28,54,lambda u,v:leg(u*tau,146+834*v),uv=(1.16,1.45),shade=lambda u,v:1-.31*v**8-.145*max(0,-sin(u*tau)))
    def panel(u,v):
        a=(u-.5)*2.47
        return leg(a,397+190*v+abs(a)*(8+v*18),5)
    surface(rein,14,13,panel,False,uv=(.47,.45))
    for k in (0,1):
        tube(pack,[panel(u,k) for u in line(0,1,14)],2,5)
        tube(pack,[panel(k,v) for v in line(0,1,13)],2,5)
    tube(pack,[leg(1.59,y,2) for y in line(154,940,46)],2,5)
    tube(rub,[leg(1.18,y,5) for y in line(705,913,16)],5,7)
    tube(steel,[leg(1.18,898,9),leg(1.18,886,10)],4)
    tube(rub,[leg(1.18,888,11),leg(1.18,856,14)],3)
    part('Boots','Foot'+l)
    def shoe(p,t,v):return p+V((s*(144+p.z*.077),0,0))
    def boot(x,y,z):return V((s*(144+z*.077+x),y,z))
    for i in range(9):
        z=-84+34*i
        for h in [-1,1]:
            box(rub,boot(h*(19 if i in (0,8) else 32),10,z),37 if i in (0,8) else 66,20,26)
    loft(rub,[(13,0,55,72,151),(21,0,55,79,156),(39,0,55,79,156),(45,0,55,74,153)],24,shoe,.73)
    loft(leath,[(38,0,52,75,151),(55,0,52,74,150),(77,0,52,72,148),(92,0,46,70,139),(101,0,30,68,119),(127,0,1,68,93),(159,0,-2,67,86),(215,0,-5,66,79)],24,shoe,.78)
    for y,m in [(33,thread),(48,rub)]:
        tube(m,[boot(77*sp(sin(t),.73),y,55+154*sp(cos(t),.73)) for t in line(0,tau,28)],2,5)
    for i in range(5):
        y=95+i*13;z=[157,133,116,100,94][i]
        for h in [-1,1]:
            oval(steel,boot(h*39,y,z-12),6,5,6,6,3)
            tube(rein,[boot(h*39,y,z-9),boot(0,y+6,z+3),boot(-h*39,y+13,z-26)],3.3,6)
    for h in [-1,1]:
        tube(thread,[boot(h*68,52,-41),boot(h*70,66,33),boot(h*67,88,84),boot(h*45,91,144)],1.9,5)
    tube(pack,[boot(70*sin(t),70+15*cos(t),121+46*cos(t)) for t in line(-1.41,1.41,12)],3,6)
    for i in range(41):
        t=random.uniform(-pi,pi);y=random.uniform(17,48)
        p=boot(78*sp(sin(t),.73),y,55+155*sp(cos(t),.73))
        oval(snow,p,random.uniform(5,14),random.uniform(2,6),7,4,2)
    for h in [-1,1]:
        tube(pack,[boot(h*64,56,123),boot(h*52,72,149),boot(h*39,86,151),boot(h*39,107,117),boot(h*40,143,77)],4,6)
    for y in [51,54]:
        tube(thread,[boot(72*sin(t),y+3*cos(t),67+139*cos(t)) for t in line(-1.6,1.6,14)],1.1,4)
part('Trousers','Hips')
loft(pant,[(805,0,-4,115,75),(847,0,-6,165,113),(901,0,-3,183,130),(976,0,0,167,118)],24,power=.85)
# Stand-alone crank with the game's exact grip centres
part('Auger',None)
tube(wine,[(0,12,0),(0,693,0)],13,16)
surface(wine,4,152,lambda u,v:V(((12+54*u)*cos(v*tau*4.2),42+620*v+20*(1-u),(12+54*u)*sin(v*tau*4.2))),False)
tube(steel,[(0,661,0),(0,1013,0),(8,1032,0),(228,1096,0),(240,1111,0),(240,1305,0),(230,1320,0),(-90,1387,0),(-100,1400,0),(-100,1583,0)],12,16)
for x,y in [(-100,1500),(240,1190)]:
    tube(rub,[(x,y+j,0) for j in [-78,-71,-66,66,71,78]],[26,31,26,26,31,26],20)
    for j in range(-55,64,11):tube(plastic,[(x,y+j,0),(x,y+j+2,0)],27,16)
box(steel,(0,18,0),129,25,24)
for s in [-1,1]:
    box(plastic,(42*s,8,7*s),48,14,30)
    for y in [17,683,882]:
        tube(steel,[(-23,y,0),(23,y,0)],7,6)
        tube(steel,[(0,y-9,0),(0,y+9,0)],19,12)
# Mesh build, weight binding and progressive simplification
def create(name,batch):
    vs,fs,ms,uvs,ws,cs=batch
    me=bpy.data.meshes.new(name)
    me.from_pydata(vs,[],fs)
    mats=list(dict.fromkeys(ms))
    for m in mats:me.materials.append(m)
    uv=me.uv_layers.new()
    for poly,m,coords in zip(me.polygons,ms,uvs):
        poly.material_index=mats.index(m)
        poly.use_smooth=len(poly.vertices)==4 and m!=wine
        for i,c in zip(poly.loop_indices,coords):uv.data[i].uv=c
    if name!='Auger':
        col=me.color_attributes.new(name='COLOR_0',type='BYTE_COLOR',domain='POINT')
        for dest,color in zip(col.data,cs):dest.color=color
    bm=bmesh.new();bm.from_mesh(me);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(me);bm.free();me.update()
    ob=bpy.data.objects.new('LOD0_'+name if name!='Auger' else name,me);sc.collection.objects.link(ob)
    if name!='Auger':
        for i,d in enumerate(ws):
            for key,w in d.items():
                if w>.0001:(ob.vertex_groups.get(key) or ob.vertex_groups.new(name=key)).add([i],w,'REPLACE')
        ob.parent=rig;ob.modifiers.new('Skin','ARMATURE').object=rig
    return ob
items=[create(k,v) for k,v in groups.items()]
auger=items.pop()
def count(obs):return sum(sum(len(p.vertices)-2 for p in ob.data.polygons) for ob in obs)
def simplify(ob,r):
    bpy.context.view_layer.objects.active=ob
    dec=ob.modifiers.new('Reduce','DECIMATE');dec.ratio=r
    if len(ob.modifiers)>1:bpy.ops.object.modifier_move_up(modifier=dec.name)
    bpy.ops.object.modifier_apply(modifier=dec.name)
    ob.data.validate();ob.data.update()
total=count(items);print('Raw',total,flush=True)
if total>49700:
    for ob in items:
        simplify(ob,49000/total)
total=count(items);print('LOD0',total,flush=True)
lods=[]
for i,target in [(1,15000),(2,5000)]:
    temp=[]
    for ob in items:
        low=ob.copy();low.data=ob.data.copy();sc.collection.objects.link(low)
        low.name=ob.name.replace('LOD0','LOD'+str(i))
        simplify(low,(target-8)/total)
        temp.append(low)
    for o in temp:
        bm=bmesh.new();bm.from_mesh(o.data)
        bmesh.ops.triangulate(bm,faces=list(bm.faces))
        bm.to_mesh(o.data);bm.free();o.data.validate();o.data.update()
    missing=target-count(temp)
    if missing>0:
        # Split interior edges on the coat to spend the remaining triangle budget.
        obj=next(ob for ob in temp if 'Jacket' in ob.name)
        bm=bmesh.new();bm.from_mesh(obj.data)
        bmesh.ops.triangulate(bm,faces=list(bm.faces))
        if missing%2:
            edge=max((e for e in bm.edges if e.is_boundary),key=lambda e:e.calc_length())
            bmesh.ops.subdivide_edges(bm,edges=[edge],cuts=1,use_grid_fill=True)
            bmesh.ops.triangulate(bm,faces=[f for f in bm.faces if len(f.verts)>3])
        bmesh.ops.poke(bm,faces=sorted(bm.faces,key=lambda f:-f.calc_area())[:missing//2])
        bm.to_mesh(obj.data);bm.free();obj.data.validate();obj.data.update()
    print(i,count(temp),flush=True)
    lods.extend(temp)
def export(name,obs):
    bpy.ops.object.select_all(action='DESELECT')
    for ob in obs:ob.select_set(True)
    bpy.context.view_layer.objects.active=obs[0]
    restore=[]
    for o in obs:
        if o.type=='MESH' and any(len(p.vertices)>4 for p in o.data.polygons):
            restore.append((o,o.data))
            o.data=o.data.copy()
            bm=bmesh.new();bm.from_mesh(o.data)
            bmesh.ops.triangulate(bm,faces=[f for f in bm.faces if len(f.verts)>4])
            bm.to_mesh(o.data);bm.free();o.data.validate();o.data.update()
    bpy.ops.export_scene.gltf(filepath=str(out/(name+'.glb')),use_selection=True,export_tangents=True,export_vertex_color="ACTIVE",export_animations=False,export_yup=True,export_image_format='AUTO',export_jpeg_quality=92,export_extras=False)
    for ob,mesh in restore:ob.data=mesh
export('ice_auger',[auger])
export('fisherman_pro',[rig]+items+lods)
# Blender's glTF exporter drops the constant tint of a Multiply node.
# Keep shared JPEGs, restore linear factors and consolidate texture references.
import struct,json
path=out/'fisherman_pro.glb'
buf=path.read_bytes()
offset=20+struct.unpack_from('<I',buf,12)[0]
doc=json.loads(buf[20:offset])
# Skinned geometry is in model space. Avoid a redundant transform parent.
root=next(n for n in doc['nodes'] if n['name']=='FishermanRig')
for idx in list(root['children']):
    if 'skin' in doc['nodes'][idx]:
        root['children'].remove(idx)
        doc['scenes'][0]['nodes'].append(idx)
for m in doc['materials']:
    p=m['pbrMetallicRoughness']
    if 'baseColorTexture' in p:
        p['baseColorFactor']=list(bpy.data.materials[m['name']].diffuse_color)
        for t in (p['baseColorTexture'],p['metallicRoughnessTexture'],m['normalTexture'],m['occlusionTexture']):
            t['index']=doc['textures'][t['index']]['source']
doc['textures']=[dict(sampler=0,source=i) for i in range(len(doc['images']))]
chunk=json.dumps(doc,separators=(',',':')).encode()
chunk+=b' '*(-len(chunk)%4)
path.write_bytes(buf[:8]+struct.pack('<II',20+len(chunk)+len(buf)-offset,len(chunk))+b'JSON'+chunk+buf[offset:])
for ob in lods:ob.hide_set(True);ob.hide_render=True
auger.location.x=-.98
bpy.ops.object.select_all(action='DESELECT');rig.select_set(True)
bpy.context.view_layer.objects.active=rig
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        area.spaces.active.region_3d.view_distance=3
        area.spaces.active.region_3d.view_location=(0,0,.92)
        area.spaces.active.shading.color_type='MATERIAL'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(art/'fisherman_pro.blend'),compress=True)
