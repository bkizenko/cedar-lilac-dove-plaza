import sys;sys.path.insert(0,'/home/claude/hwvis/tools/visual')
from textures import *
# cloth: plain weave, uneven hand-spun thread
y,x=np.mgrid[0:N,0:N].astype('f4');n=64;wx,wy=fbm(4,4,41)*5,fbm(4,4,42)*5;u=(x+wx)*n/N;v=(y+wy)*n/N;ov=((np.floor(u)+np.floor(v))%2)
a=np.abs(np.sin(np.pi*u));b=np.abs(np.sin(np.pi*v));h=np.where(ov>0,a*(.55+.45*b),b*(.55+.45*a));sl=fbm(40,3,43,1,.08)*(ov>0)+fbm(40,3,44,.08,1)*(ov<1);c=np.clip(.36+.36*h+.30*sl+.25*fbm(3,5,45),0,1)
save('tex','cloth',tint(c,(.13,.12,.10),(.52,.49,.44),(.95,.92,.86)),cv2.GaussianBlur((h+.5*sl).astype('f4'),(0,0),.9),5)
H,T=strands(5200,420,3,.05,46,.25);T=T*(1+.3*fbm(6,4,47));save('tex','hair',tint(T,(.07,.06,.055),(.50,.46,.42),(1,.95,.88)),cv2.GaussianBlur(H,(0,0),.9),6)
# suede: soft tanned skin, fine nap, faint creases and handling marks
st=fbm(3,6,51);w=np.clip(1-np.abs(fbm(5,5,52,1,.5))*9,0,1);gr=fbm(150,3,53);c=np.clip(.55+.26*st-.12*w+.13*gr+.10*fbm(18,4,54),0,1);save('tex','suede',tint(c,(.16,.13,.105),(.52,.455,.39),(.93,.86,.77)),cv2.GaussianBlur((.5*st-.35*w+.35*gr+.3*fbm(20,4,55)).astype('f4'),(0,0),1.),5)
