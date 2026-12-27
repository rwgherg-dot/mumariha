"""Generate road detail channels solely from the three CC0 source height maps.
Usage: python scripts/build-road-history-atlas.py <source-directory> <output.webp>
Source directory is the extracted road-scan-work tree with snow01, snow05, tire.
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter
src=Path(sys.argv[1])
def read(p):
    im=Image.open(p)
    a=np.asarray(im,dtype=np.float32)
    return a if a.ndim==2 else a[:,:,:3].mean(axis=2)
def relief(a):
    low,high=np.percentile(a,[4,96])
    return np.clip((high-a)/max(1e-5,high-low),0,1)
def scaled(a):
    return np.asarray(Image.fromarray(np.uint8(np.clip(a,0,1)*255)).resize((256,1024),Image.Resampling.LANCZOS))
car=read(src/'snow05/textures/snow_05_disp_2k.png')
# Crop the one scanned wheel lane rather than copying the muddy road albedo.
car=relief(car[:,int(car.shape[1]*.015):int(car.shape[1]*.29)])
heavy=read(src/'tire/TireTracks001_2K-JPG_Displacement.jpg')
heavy=np.rot90(heavy,1);heavy=relief(heavy)
ground=read(src/'snow01/textures/snow_01_disp_2k.png')
ground=relief(ground)
# Remove broad boot impressions and use only subdued granular texture.
blur=np.asarray(Image.fromarray(np.uint8(ground*255)).filter(ImageFilter.GaussianBlur(radius=9)),dtype=np.float32)/255
grain=np.clip(.5+(ground-blur)*1.6,0,1)
atlas=np.stack([scaled(car),scaled(heavy),scaled(grain)],axis=2)
# Match the endpoints for seamless filtering without repeating the road itself.
for k in range(20):
    frac=(20-k)/40
    a=atlas[k].astype(float);b=atlas[-1-k].astype(float)
    atlas[k]=a*(1-frac)+b*frac;atlas[-1-k]=b*(1-frac)+a*frac
Image.fromarray(atlas).save(sys.argv[2],quality=92,method=6,lossless=True)
