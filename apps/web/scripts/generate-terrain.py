"""Deterministic, original PartyBoard diffuse textures (Pillow + NumPy).
Run with Python from any working directory. No external assets or network.
"""
from pathlib import Path
import math
import numpy as np
from PIL import Image, ImageDraw

N = 512
OUT = Path(__file__).resolve().parents[1] / "src" / "art"
YY, XX = np.mgrid[0:N, 0:N]
rng = np.random.default_rng(290317)

def periodic_noise(scale, seed):
    gen = np.random.default_rng(seed)
    grid = gen.uniform(-1.0, 1.0, (scale, scale))
    xs = XX * scale / N
    ys = YY * scale / N
    xi, yi = xs.astype(int), ys.astype(int)
    tx, ty = xs-xi, ys-yi
    tx, ty = tx*tx*(3-2*tx), ty*ty*(3-2*ty)
    return ((1-tx)*(1-ty)*grid[yi,xi] + tx*(1-ty)*grid[yi,(xi+1)%scale]
        + (1-tx)*ty*grid[(yi+1)%scale,xi] + tx*ty*grid[(yi+1)%scale,(xi+1)%scale])

def fbm(seed):
    return sum(periodic_noise(k,seed+k)*w for k,w in ((4,.45),(8,.25),(16,.15),(32,.08),(64,.04),(128,.03)))

def surface(base, noise, multipliers=(1,1,1)):
    return np.asarray(base, float)[None,None,:] + noise[:,:,None]*np.asarray(multipliers)[None,None,:]

def as_image(a):
    return Image.fromarray(np.clip(a,0,255).astype(np.uint8),"RGB")

def save(im,name):
    OUT.mkdir(parents=True,exist_ok=True)
    im.save(OUT / f"terrain-{name}.webp", "WEBP", quality=84, method=6)

def wrap_line(draw,x,y,dx,dy,color,width=1):
    for ox in (-N,0,N):
        for oy in (-N,0,N):
            if -8 <= x+ox <= N+8 and -8 <= y+oy <= N+8:
                draw.line((x+ox,y+oy,x+ox+dx,y+oy+dy),fill=color,width=width)

def grass():
    noise = fbm(311)*48 + periodic_noise(256,312)*11
    im = as_image(surface((101,133,57),noise,(.9,1,.7)))
    d = ImageDraw.Draw(im,"RGBA")
    # Low-contrast hand-painted grass blade marks, wrapped at both edges.
    for _ in range(12000):
        x,y = rng.integers(0,N,2)
        dx = int(rng.integers(-3,4))
        dy = -int(rng.integers(1,5))
        alpha = int(rng.integers(35,112))
        color = (178,181,91,alpha) if rng.random()<.56 else (43,80,35,alpha)
        wrap_line(d,x,y,dx,dy,color)
    return im

def road():
    noise = fbm(511)*39 + periodic_noise(128,512)*15 + periodic_noise(256,513)*12
    im=as_image(surface((184,151,98),noise,(1,.95,.75)))
    d=ImageDraw.Draw(im,"RGBA")
    for _ in range(5300):
        x,y=rng.integers(0,N,2); r=int(rng.choice((1,1,1,1,2,3)))
        color=(105,78,50,int(rng.integers(30,100))) if rng.random()<.62 else (229,207,161,int(rng.integers(30,92)))
        for ox,oy in ((0,0),(-N,0),(N,0),(0,-N),(0,N),(-N,-N),(N,N),(-N,N),(N,-N)):
            px,py=x+ox,y+oy
            if -r<=px<N+r and -r<=py<N+r:
                d.ellipse((px-r,py-r,px+r,py+r*.65),fill=color)
    return im

def masonry():
    rows = 8; rowh=N//rows
    im=surface((107,99,83), fbm(717)*32+periodic_noise(128,720)*7)
    grain=fbm(718)*28+periodic_noise(128,719)*14
    for row in range(rows):
        count=5 if row%2==0 else 6
        weights=rng.uniform(.8,1.25,count); bounds=np.r_[0,np.cumsum(weights/weights.sum()*N)]
        shift=int((row%2)*N/(2*count))
        ypos=YY-row*rowh
        warpedx=(XX+periodic_noise(32,721+row)*1.2-shift)%N
        for col in range(count):
            width=bounds[col+1]-bounds[col]
            xpos=(warpedx-bounds[col])
            edge=np.minimum(np.minimum(xpos,width-xpos),np.minimum(ypos,rowh-ypos))
            mask=(edge>=2.2)
            # Rounded ashlar corners and recessed mortar between irregular blocks.
            corner=np.sqrt(np.maximum(4.4-np.minimum(xpos,width-xpos),0)**2+np.maximum(4.4-np.minimum(ypos,rowh-ypos),0)**2)
            mask &= (corner<=4.2)
            base=np.array((170,157,133))+rng.uniform(-14,14)+rng.uniform(-3,3,3)
            bevel=(np.maximum(0,5.5-ypos)+np.maximum(0,5.5-xpos))*3.5 - (np.maximum(0,ypos-rowh+5.5)+np.maximum(0,xpos-width+5.5))*4.5
            stone=surface(base,grain + bevel,(1,1,.88))
            im[mask]=stone[mask]
    return as_image(im)

def roof():
    rows=16; cols=10
    rh=N/rows; cw=N/cols
    im = surface((94,55,41),periodic_noise(128,818)*10)
    grain=fbm(811)*19+periodic_noise(128,812)*13
    for row in range(rows):
        y=YY-row*rh
        x=(XX-(row%2)*cw/2)%N
        for col in range(cols):
            u=x-col*cw
            # Rounded lower shingle edge, staggered rows and subtle terracotta tonal variation.
            curved= rh-1.7 - 4*((u-cw/2)/(cw/2))**4
            mask=(y>=.6)&(y<curved)&(u>=.8)&(u<cw-.8)
            base=np.array((156,81,56))+rng.uniform(-19,19)+rng.uniform(-3,3,3)
            bevel= (1-y/rh)*12 + np.cos((u-cw/2)*math.pi/cw)*8 - np.maximum(y-rh+5,0)*6
            tile=surface(base,grain+bevel,(1,.75,.58))
            im[mask]=tile[mask]
    return as_image(im)

if __name__=="__main__":
    for name,fn in (("grass",grass),("stone",masonry),("road",road),("roof",roof)):
        save(fn(),name)
        print(name)
