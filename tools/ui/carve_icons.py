"""Turns the flat masks into carved bone, hide and stone pieces. python3 tools/ui/carve_icons.py <maskdir> assets/ui/icons"""
import sys,os,glob,json,cv2,numpy as np
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'../visual'));import textures as T
src,out=sys.argv[1:3];os.makedirs(out,exist_ok=True);cut=lambda a:a[:512,:512]
n1=cut(T.fbm(5,5,41));n2=cut(T.fbm(16,5,42));edge=cut(T.fbm(22,4,43));pit=np.clip(cut(T.fbm(40,3,44))-.34,0,1)*2.2;cr=np.clip(1-np.abs(cut(T.fbm(7,5,45)))*26,0,1)
COL={'default':'#dccfb0','meat':'#b9604a','fish':'#8fa8ae','berries':'#94587a','grain':'#cfa94e','water':'#7ba9ba','wood':'#a8794b','stone':'#a5a096','flint':'#7c8791','hide':'#ab845f','clay':'#a8623f','pot':'#b27848','rope':'#c2aa78','coat':'#b08a62','boots':'#a07a55','heart':'#b4523f','fire':'#d2743a','warm':'#d2743a','cold':'#a3bdc8','down':'#b4523f','up':'#d9a441','dry':'#d9a441','copper':'#b5713c','iron':'#8b9096'}
yy,xx=np.mgrid[0:512,0:512].astype('f4');L=np.array([-.52,-.70,.49])
for f in sorted(glob.glob(src+'/*.png')):
    k=os.path.basename(f)[:-4];m=cv2.imread(f,0).astype('f4')/255;m=cv2.remap(m,xx+edge*7,yy+np.roll(edge,97,0)*7,cv2.INTER_LINEAR);a=np.clip((cv2.GaussianBlur(m,(0,0),1.6)-.5)*3.2+.5,0,1);inside=(a>.5).astype('u1')
    d=np.minimum(cv2.distanceTransform(inside,cv2.DIST_L2,5),13)/13;h=np.sin(d*np.pi/2)*15+n2*1.5-pit*3-cr*2.2;h=cv2.GaussianBlur(h.astype('f4'),(0,0),1.5);gx=cv2.Sobel(h,cv2.CV_32F,1,0,ksize=3)/8;gy=cv2.Sobel(h,cv2.CV_32F,0,1,ksize=3)/8;n=np.stack([-gx,-gy,np.full_like(h,.85)],-1);n/=np.linalg.norm(n,axis=-1,keepdims=True);dif=np.clip(n@L,0,1);spec=np.clip(n@np.array([-.3,-.42,.856]),0,1)**26
    c=np.array([int(COL.get(k,COL['default'])[i:i+2],16)/255 for i in(5,3,1)]);sh=(.34+1.0*dif)*(1+.20*n1+.10*n2)*(1-.42*pit)*(1-.38*cr)*(.62+.38*np.clip(d*1.6,0,1));rgb=c*sh[...,None]+spec[...,None]*.16
    s=cv2.GaussianBlur(np.roll(a,(9,3),(0,1)),(0,0),5)*.62;al=a+s*(1-a);rgb=np.where(al[...,None]>1e-3,rgb*a[...,None]/np.maximum(al,1e-3)[...,None],0);cv2.imwrite(f'{out}/{k}.png',cv2.resize(np.dstack([np.clip(rgb,0,1)*255,al*255]).astype('u1'),(128,128),interpolation=cv2.INTER_AREA))
