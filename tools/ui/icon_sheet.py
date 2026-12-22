import cv2,numpy as np,sys
from PIL import Image,ImageDraw,ImageFont
sys.path.insert(0,'/home/claude/hwvis/tools/visual');import textures as T
S=512;n1=T.fbm(6,5,1)[:S,:S];n2=T.fbm(40,4,2)[:S,:S];n3=T.fbm(110,3,3)[:S,:S]
hx=lambda h:np.array([int(h[i:i+2],16)/255 for i in(1,3,5)])
SRC=dict(food='g',wood='g',stone='g',people='g',copper='g',iron='g',water='g',grain='g',map='g',build='d',village='d',ages='d',council='d',wonders='d',realm='d')
def load(k):
    p={'g':'/tmp/goods/','d':'/tmp/dock/'}[SRC[k]]+k+'.png';a=np.array(Image.open(p).convert('RGBA').resize((S,S),3)).astype('f4')/255;return a[...,:3],a[...,3]
def mask(k):m=cv2.imread(f'r/{k}.png',0).astype('f4')/255;return m
def relief(k,lo,hi,edge,depth=26,rough=.10,spec=.25):
    m=mask(k);i=(m>.5).astype('u1');d=cv2.distanceTransform(i,cv2.DIST_L2,5);h=np.sqrt(np.clip(1-(1-np.clip(d/depth,0,1))**2,0,1))*depth;h=cv2.GaussianBlur(h,(0,0),2.2)+n1*3.0+n2*rough*9
    gx=cv2.Sobel(h,cv2.CV_32F,1,0,ksize=3)/8;gy=cv2.Sobel(h,cv2.CV_32F,0,1,ksize=3)/8;N=np.dstack([-gx,-gy,np.full_like(gx,1.)]);N/=np.linalg.norm(N,axis=2,keepdims=True);L=np.array([-.50,-.66,.56]);L/=np.linalg.norm(L);dif=np.clip((N*L).sum(2),0,1);H=L+[0,0,1];H/=np.linalg.norm(H);sp=np.clip((N*H).sum(2),0,1)**26
    t=np.clip(.12+dif*.95+n1*.16+n2*.10,0,1)[...,None];c=hx(lo)*(1-t)+hx(hi)*t;e=np.clip(1-d/7,0,1)[...,None]*np.clip(dif*1.5-.6,0,1)[...,None];c=c*(1-e*.7)+hx(edge)*e*.7+sp[...,None]*spec;return np.clip(c,0,1),m
def A(k):
    if k=='heart':return relief(k,'#30100d','#8a3a2f','#b8705f',46,.05,.07)
    c,a=load(k)
    g=(c@[.3,.59,.11])[...,None];c=g+(c-g)*(.8 if k=='food' else .55);q=np.percentile(g[a>.6],[4,96]);c=(c-q[0])/(q[1]-q[0]+1e-3)*.62+.13;return np.clip(c*[1.03,1.,.94],0,1),a
def D(k):
    if k=='heart':c,a=relief(k,'#222222','#dddddd','#ffffff',46,.04,.05)
    else:c,a=load(k)
    g=c@[.3,.59,.11];q=np.percentile(g[a>.6],[3,97]);g=np.clip((g-q[0])/(q[1]-q[0]+1e-3),0,1)**.85;t=g[...,None];lo,mi,hi=hx('#4b3a29'),hx('#a08a68'),hx('#eaddbf');return np.where(t<.5,lo+(mi-lo)*t*2,mi+(hi-mi)*(t*2-1)),a
def B(k):return relief(k,'#4a3419','#c39a5b','#f0d49a',24,.09,.22)
def C(k):
    m=cv2.GaussianBlur(mask(k),(0,0),3)+n2*.30+n1*.12;a=np.clip((m-.46)*7,0,1);gr=np.clip(.80+n3*.9+n2*.35,.0,1);a=a*np.clip(gr+.12,.35,1);col={'food':'#b8683a','wood':'#a8794a','stone':'#b9b1a0','heart':'#a8412f','copper':'#bd6c3c','iron':'#98a0a4','water':'#7d9ea6','grain':'#c49a48'}.get(k,'#d3c3a0');c=np.ones((S,S,3))*hx(col)*(1+.20*n1[...,None]+.16*n3[...,None]);return np.clip(c,0,1),a
KA=['food','wood','stone','people','heart','copper','iron'];NA=['1448','9384','774','173 / 227','74%','3','12'];KB=['build','village','ages','council','wonders','realm']
F='/usr/share/fonts/truetype/';import glob;f_=[x for x in glob.glob('/usr/share/fonts/**/*.ttf',recursive=True) if 'DejaVuSans.ttf' in x or 'LiberationSans-Regular' in x][0];fb=[x for x in glob.glob('/usr/share/fonts/**/*.ttf',recursive=True) if 'LiberationSans-Bold.ttf' in x or 'DejaVuSans-Bold.ttf' in x][0]
def ic(fn,k,s):
    c,a=fn(k);im=np.dstack([c,a]);pre=im.copy();pre[...,:3]*=a[...,None];r=cv2.resize(pre.astype('f4'),(s,s),interpolation=cv2.INTER_AREA);al=r[...,3:];rgb=np.where(al>1e-3,r[...,:3]/np.maximum(al,1e-3),0);return Image.fromarray((np.clip(np.dstack([rgb,al]),0,1)*255).astype('u1'),'RGBA')
def put(B_,im,x,y):
    sh=Image.new('RGBA',im.size,(0,0,0,0));sh.putalpha(im.getchannel('A').point(lambda v:int(v*.55)));B_.alpha_composite(sh,(x+1,y+2));B_.alpha_composite(im,(x,y))
def panel(w,h):
    t=np.array(Image.open('/home/claude/scale/site/a/leather.jpg').convert('RGB').resize((256,256))).astype('f4')/255;t=np.tile(t,(h//256+1,w//256+1,1))[:h,:w];g=(t@[.3,.59,.11])[...,None];c=np.array([.135,.112,.092])*(.8+g*1.1);im=Image.fromarray((np.clip(np.dstack([c,np.full((h,w),.86)]),0,1)*255).astype('u1'),'RGBA');m=Image.new('L',(w*3,h*3),0);ImageDraw.Draw(m).rounded_rectangle((0,0,w*3-1,h*3-1),18,fill=255);m=m.resize((w,h),3);im.putalpha(Image.fromarray((np.array(m).astype('f4')*.86).astype('u1')));d=ImageDraw.Draw(im);d.rounded_rectangle((0,0,w-1,h-1),6,outline=(150,124,88,110));return im
def row(fn,name,bg):
    W,H=1500,330;im=bg.copy().convert('RGBA');n=ImageFont.truetype(fb,21);p=panel(860,50);im.alpha_composite(p,(28,58));x=46
    for k,v in zip(KA,NA):put(im,ic(fn,k,34),x,66);ImageDraw.Draw(im).text((x+42,71),v,font=n,fill=(240,230,208));x+=int(42+n.getlength(v)+30)
    p=panel(6*64+16,64);im.alpha_composite(p,(28,236));x=36
    for i,k in enumerate(KB):
        if i==1:ImageDraw.Draw(im).rounded_rectangle((x+1,243,x+62,292),5,fill=(96,74,46,255),outline=(196,160,98,255))
        put(im,ic(fn,k,44),x+10,246);x+=64
    x=470
    for k in['food','stone','people','village','council','heart']:put(im,ic(fn,k,150),x,166);x+=168
    ImageDraw.Draw(im).text((28,16),name,font=ImageFont.truetype(fb,24),fill=(255,250,235),stroke_width=3,stroke_fill=(30,24,16));return im
src=Image.open('/tmp/Town in summer.png').convert('RGB').crop((0,190,1280,470)).resize((1500,330),3)
row(A,'',src).convert('RGB').save('/tmp/Icon set.png')
