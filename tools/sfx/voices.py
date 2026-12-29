"""Puts real voices into the fight recording, in the places of the old ones (fightClips.ts stays as it is).
Source: "Male Grunt/Yelling sounds" by HaelDB, CC0, https://opengameart.org/content/male-gruntyelling-sounds . Four men, recorded clean.
They are never moved more than half a tone: slowed voices are what sounded like the dead walking.   python3 tools/sfx/voices.py <folder with the wav files>"""
import sys,re,subprocess,numpy as np,soundfile as sf,soxr
from scipy.signal import butter,sosfilt
D=sys.argv[1]+'/';A='public/audio/sfx/fight';SR=44100;r=np.random.default_rng(29)
src=subprocess.run(['ffmpeg','-v','error','-i',A+'.ogg','-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True,check=True).stdout
y=np.frombuffer(src,np.float32).copy();t=open('src/game/fightClips.ts').read();old=y.copy()
seg=lambda k:[tuple(map(float,p)) for p in re.findall(r'\[([\d.]+),([\d.]+)\]',re.search(r'\n '+k+r':\[(.*?)\],\n',t).group(1))]
f=lambda x,lo,hi:sosfilt(butter(2,hi,'low',fs=SR,output='sos'),sosfilt(butter(2,lo,'high',fs=SR,output='sos'),x))
loud=lambda x:np.sqrt(np.convolve(f(x,300,5000)**2,np.ones(SR//10)/(SR//10),'same').max()+1e-12)
def man(n,st=0.):
    x,s=sf.read(D+n+'.wav',always_2d=True);x=x.mean(1);m=np.abs(x);on=np.where(m>.06*m.max())[0];x=x[max(0,on[0]-200):on[-1]+2000];x=soxr.resample(x,s*2**(st/12),SR);return x/loud(x)*.1
def fit(x,n,tail):
    x=np.pad(x,(0,max(0,n-len(x))))[:n].copy();h=int(tail*SR);x[-h:]*=np.cos(np.linspace(0,np.pi/2,h))**2;x[:60]*=np.linspace(0,1,60);return x
def put(k,make):
    for i,(a,l) in enumerate(seg(k)):
        i0,n=int(a*SR),int(l*SR);was=loud(old[i0:i0+n]);x=make(i,n);x=x/loud(x)*was;p=np.abs(x).max();y[i0:i0+n]=x*min(1,.92/p)
def open_air(x,far=0.):
    z=x.copy();d=int(.012*SR);z[d:]+=.16*f(x,150,2600)[:-d];e=int(.09*SR);z[e:]+=.06*f(x,200,1500)[:-e];return f(z,110,7600-3600*far)
CRY='3yell5 1yell8 3yell14 yell13 1yell3 3yell8 1yell10 3yell11 2yell2'.split();HURT='3grunt3 yell6 3grunt5 1yell16 1yell14 3grunt2 1yell2 yell7'.split()
LONG='3yell1 3yell2 3yell6 3yell9 yell1 yell2 yell4 yell5 yell10 yell11 2yell5 2yell8 3yell10 1yell4 3yell12 2yell4'.split()
put('cry',lambda i,n:fit(open_air(man(CRY[i])),n,.12));put('hurt',lambda i,n:fit(open_air(man(HURT[i])),n,.14))
def crowd(i,n):
    x=np.zeros(n)
    for j,k in enumerate(r.permutation(LONG)):
        v=man(k,float(r.uniform(-.5,.5)));far=float(r.uniform(.1,.9));s=int(SR*(.02+1.05*(j/len(LONG))**1.4*r.uniform(.6,1)));v=open_air(v,far)*(1.1-.8*far);v=v[:n-s];x[s:s+len(v)]+=v
    feet=seg('run')[i%4];a=old[int(feet[0]*SR):int((feet[0]+feet[1])*SR)];x[:len(a)]+=a/loud(a)*.05;x[len(a)-2000:len(a)-2000+min(len(a),n-len(a)+2000)]+=(a/loud(a)*.05)[:n-len(a)+2000];return fit(x,n,.5)
put('roar',crowd)
def scuffle(i,n):# many at once: feet, arms, now and then a man
    x=np.zeros(n);pick=lambda k:(lambda q:old[int(q[0]*SR):int((q[0]+q[1])*SR)])(seg(k)[int(r.integers(len(seg(k))))])
    for k,m,g in(('run',3,.05),('shield',5,.06),('wood',4,.05),('metal',3,.04),('flesh',3,.05)):
        for _ in range(m):
            a=pick(k);s=int(r.uniform(0,max(1,n-len(a))));a=a[:n-s];x[s:s+len(a)]+=a/loud(a)*g*r.uniform(.6,1.1)
    for k in r.choice(CRY+HURT,2,replace=False):
        v=open_air(man(k),.7)*.35;s=int(r.uniform(.1,.7)*(n-len(v))) if len(v)<n else 0;v=v[:n-s];x[s:s+len(v)]+=v
    return fit(x,n,.35)
put('scrap',scuffle)
sf.write('/tmp/fight.wav',y,SR,subtype='PCM_16')
subprocess.run(['ffmpeg','-v','error','-y','-i','/tmp/fight.wav','-c:a','libvorbis','-q:a','5',A+'.ogg'],check=True);subprocess.run(['ffmpeg','-v','error','-y','-i','/tmp/fight.wav','-c:a','libmp3lame','-q:a','4',A+'.mp3'],check=True);print('seconds',len(y)/SR)
