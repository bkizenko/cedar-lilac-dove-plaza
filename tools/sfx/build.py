"""Builds the fighting sounds and the sounds of work and water: each variation is two to five real recordings laid together at slightly different pitch and time.
All sources are CC0 (THIRD_PARTY_ASSETS.md). Writes public/audio/sfx/fight.{ogg,mp3} and src/game/fightClips.ts (where each clip starts, in seconds, and how loud it is); the same for world.{ogg,mp3} and worldClips.ts.
usage: python3 build.py"""
import os,glob,json,subprocess,sys,numpy as np,soundfile as sf,soxr
from scipy.signal import butter,sosfilt
SR=32000;H=os.path.dirname(os.path.abspath(__file__))+'/../../';A=os.environ.get('HW_SND','/home/claude/snd/')
C=A+'src_free-sfx-library/sounds/lavender-cc0-sounds/';K=A+'src_sidekick-sounds/sword/';KI=[p for p in glob.glob(A+'src_kenney-impact-sounds-for-godot/**/*impact_mining_000.ogg',recursive=True)][0].rsplit('/',1)[0]+'/';KR=[p for p in glob.glob(A+'src_kenney-rpg-audio-for-godot/**/*drop_leather.ogg',recursive=True)][0].rsplit('/',1)[0]+'/'
L=A+'lib/';B=L+'body_percussion/Samples/body/';M=L+'karoryfer.272-merry-orks/samples/';T=L+'Karoryfer.HorsePulse/Samples/';V=os.environ.get('HW_SGOSSNER','/home/claude/sgossner/')+'vcsl/'
r=np.random.default_rng(1224)
def g(*p):
    o=sorted(sum((glob.glob(q) for q in p),[]));assert o,p;return o
P=dict(
 punch=g(KI+'*punch_heavy*.ogg',KI+'*punch_medium*.ogg'),soft=g(KI+'*soft_heavy*.ogg'),plank=g(KI+'*plank_medium*.ogg'),mine=g(KI+'*mining*.ogg'),grass=g(KI+'*footstep_grass*.ogg'),
 wood=g(C+'100-CC0-w*/wood_hit_0[5789].ogg',C+'75*/bfh1_wood_hit_*.ogg'),crack=g(C+'100-CC0-w*/wood_cracking*.ogg'),snap=g(C+'100-CC0-w*/wood_breaking*.ogg',C+'75*/bfh1_wood_breaking*.ogg'),hammer=g(C+'100-CC0-w*/wood_hammer*.ogg'),
 leather=g(KR+'drop_leather.ogg',KR+'*small_leather*.ogg'),belt=g(KR+'cloth_belt*.ogg'),cloth=g(KR+'cloth_[1-4].ogg'),slice=g(KR+'knife_slice*.ogg'),
 belly=g(B+'belly*_vl2*.wav'),chest=g(B+'chest*_vl2*.wav'),stomp=g(B+'stomp*_vl2*.wav'),half=g(B+'halfstomp*_vl2*.wav'),heel=g(B+'heel*_vl2*.wav'),
 mud=g(C+'25-CC0-mud*/mud_0[3458].ogg'),clash=g(K+'clash/*.flac'),metal=g(C+'75*/bfh1_metal_hit_0[245].ogg',C+'100-CC0-w*/metal_hit_03.ogg'),rock=g(C+'75*/bfh1_rock_hit*.ogg'),
 light=g(K+'chop/dagger*.flac',K+'chop/sabre*.flac'),heavy=g(K+'chop/axe*.flac',K+'chop/spear*.flac',K+'chop/seax*.flac'),arrow=g(K+'flyby/scythian*pass-*.flac',K+'flyby/scythian*passby-1.flac',K+'flyby/crossbow*passby*.flac'),
 string=g(T+'fx/fx_perc_2_f*.wav',T+'fx/fx_perc_1_f*.wav'),frame=g(V+'Membranophones/Struck Membranophones/Frame Drum/HDrumL_HitMuted*'),clave=g(V+'Idiophones/Struck Idiophones/Claves/*.wav'),block=g(V+'Idiophones/Struck Idiophones/Woodblock/*.wav'),
 shout=g(*[M+'misc/%s_rr*.wav'%w for w in('hey','oi','ey','ay','argh','oh')]),long=g(*[M+'vowels/%s_rr*.wav'%w for w in('a_from_car','oo_from_door','a_from_pat','o_from_ago')],M+'misc/argh*.wav',M+'misc/ay*.wav'),
 hornq=g(os.environ.get('HW_SGOSSNER','/home/claude/sgossner/')+'vsco-2-ce/Brass/F Horn/sus/*_D2_v3*',os.environ.get('HW_SGOSSNER','/home/claude/sgossner/')+'vsco-2-ce/Brass/F Horn/sus/*_D2_v2*'),tuba=g(L+'karoryfer.war-tuba/Samples/d1_s_vl[34]*cnd*',L+'karoryfer.war-tuba/Samples/db1_s_vl[34]*cnd*'),
 hurt=g(C+'80-CC0-creature-SFX/hurt_0[1345].ogg',C+'80-CC0-creature-sfx-2/human_0[2356].ogg'),ugh=g(M+'misc/ugh*.wav'))
def load(f,cache={}):
    if f in cache:return cache[f]
    x,sr=sf.read(f,always_2d=True,dtype='float32');x=x.mean(1)
    if sr!=SR:x=soxr.resample(x,sr,SR)
    m=np.abs(x);x=x[max(0,int(np.argmax(m>.05*m.max()))-int(.003*SR)):][:4*SR];w=np.convolve(x**2,np.ones(640)/640,'same').max()
    cache[f]=x/np.sqrt(w+1e-12)*.1;return cache[f]
def filt(x,lo=0,hi=0):
    if lo:x=sosfilt(butter(2,lo,'high',fs=SR,output='sos'),x)
    if hi:x=sosfilt(butter(2,hi,'low',fs=SR,output='sos'),x)
    return x
last={}
def take(p):
    q=P[p];u=last.setdefault(p,[]);c=[f for f in q if f not in u] or q;f=c[int(r.integers(len(c)))];u.append(f);del u[:-max(1,min(len(q)-1,6))];return f
def lay(sec,*parts):
    """parts: (pool, dB, start, semitones, low cut, high cut)"""
    y=np.zeros(int(sec*SR))
    for p,db,at,st,lo,hi in parts:
        x=load(take(p));st+=float(r.uniform(-1.2,1.2));x=filt(soxr.resample(x,SR*2**(st/12),SR),lo,hi)*10**((db+float(r.uniform(-1.5,1.5)))/20);i=int((at+float(r.uniform(0,.006)))*SR);x=x[:len(y)-i];y[i:i+len(x)]+=x
    return y
def air(y,far=0.):
    """Open ground: one bounce off the earth and a little duller with distance."""
    d=int(.0055*SR);z=y.copy();z[d:]-=.22*filt(y,0,2500)[:-d];e=int(.083*SR)
    if len(y)>e:z[e:]+=.05*filt(y,200,1400)[:-e]
    return filt(z,60,7800*(1-far)+1900*far)
def many(sec,n,make,spread,hi):
    y=np.zeros(int(sec*SR))
    for i in range(n):
        x=make(i);t=int(spread(i)*SR);x=filt(x,0,hi*float(r.uniform(.6,1.2)))*float(r.uniform(.45,1.));x=x[:len(y)-t];y[t:t+len(x)]+=x
    return y
def fade(y,tail,head=.002):
    n=int(tail*SR);y=y.copy();y[-n:]*=np.cos(np.linspace(0,np.pi/2,n))**2;h=int(head*SR);y[:h]*=np.linspace(0,1,h);return y
def shouts(sec,n,pool,lo,hi,top,first=.0,span=.8):return many(sec,n,lambda i:lay(sec,(pool,0,0,float(r.uniform(lo,hi)),90,0)),lambda i:first+span*(i/n)**1.2*float(r.uniform(.6,1)),top)
def run(sec,feet,step,parts):
    y=np.zeros(int(sec*SR))
    for a in range(feet):
        t=float(r.uniform(0,step));p=step*float(r.uniform(.9,1.1));s=float(r.uniform(.5,1))
        while t<sec-.16:
            x=lay(.16,*parts)*s*float(r.uniform(.7,1.1));i=int(t*SR);x=x[:len(y)-i];y[i:i+len(x)]+=x;t+=p*float(r.uniform(.94,1.06))
    return y
def gallop(sec):
    y=np.zeros(int(sec*SR));t=.0;s=float(r.uniform(.42,.47))
    while t<sec-.3:
        for o,v in((0,.75),(.10,.85),(.20,1.)):
            x=lay(.17,('stomp',0,0,-3,50,1400),('block',-15,.002,-14,150,2200),('grass',-9,.004,-5,120,3500))*v;i=int((t+o+r.uniform(0,.012))*SR);x=x[:len(y)-i];y[i:i+len(x)]+=x
        t+=s
    return y
def horn(sec):
    # an ox horn's call: it slides up into the note, swells, and falls off
    x=load(take('hornq'))[:int(sec*SR)];x=np.pad(x,(0,int(sec*SR)-len(x)));t=np.arange(len(x))/SR;bend=2**((-1.6*np.exp(-t/.07)-.9*np.clip((t-sec+.45)/.45,0,1)**2)/12);i=np.interp(np.cumsum(bend)/SR,t,x)
    u=lay(sec,('tuba',-7,.05,1,60,1800),('tuba',-8,.9,1,60,1500));return filt((i+u)*(.45+.55*np.clip(t/.5,0,1)),70,3200)
def scrap(sec):
    def one(i):
        q=['wood','plank','punch','soft','leather','hammer'][int(r.integers(6))];return lay(.5,(q,0,0,-1,90,0),('belly',-5,.002,-3,60,1500))
    y=many(sec,17,one,lambda i:sec*.82*(i+float(r.uniform(0,.9)))/17,3600);return y+.55*many(sec,5,lambda i:lay(.8,(['shout','hurt','ugh'][i%3],0,0,-3,120,0)),lambda i:float(r.uniform(0,sec-.8)),2400)
# clip name: (how many, seconds, target dB of its loudest moment, maker, distance)
W={
 'swingLight':(4,.30,-32,lambda:lay(.30,('light',0,0,-1,260,5200),('cloth',-9,.02,-2,150,4000)),0),
 'swingHeavy':(4,.38,-30,lambda:lay(.38,('heavy',0,0,-2,130,3800),('cloth',-7,.02,-4,100,3000)),0),
 'wood':(6,.42,-22,lambda:lay(.42,('wood',0,0,-2,70,5200),('plank',-5,.002,-3,80,4200),('crack',-17,.012,-5,300,5000),('soft',-6,0,-4,50,900)),0),
 'hide':(5,.34,-23,lambda:lay(.34,('leather',-3,0,-4,90,3800),('soft',0,0,-3,50,1800),('frame',-10,.001,-3,60,1600),('punch',-7,.003,-3,60,2600)),0),
 'flesh':(6,.34,-23,lambda:lay(.34,('punch',0,0,-3,55,2400),('belly',-3,.002,-4,55,1600),('mud',-15,.008,-3,150,2400)),0),
 'cut':(5,.36,-24,lambda:lay(.36,('slice',-9,0,-3,350,5200),('punch',-1,.012,-2,60,2400),('cloth',-9,.004,-3,200,3800),('mud',-13,.018,-2,200,2600)),0),
 'bone':(4,.34,-23,lambda:lay(.34,('crack',-9,.002,-6,250,4200),('punch',0,0,-2,60,2600),('clave',-17,.001,-9,300,3200),('chest',-4,.002,-3,60,1500)),0),
 'metal':(6,.46,-24,lambda:lay(.46,('clash',-3,0,-5,350,4600),('metal',-6,.002,-6,200,3400),('hammer',-3,0,-4,70,2400),('soft',-7,0,-3,50,900)),0),
 'stone':(4,.32,-23,lambda:lay(.32,('mine',-5,0,-4,150,4200),('rock',-9,.003,-4,200,4500),('soft',0,0,-4,50,1100)),0),
 'shield':(5,.44,-22,lambda:lay(.44,('plank',0,0,-5,60,3600),('frame',-5,.001,-6,50,1500),('wood',-4,.003,-5,60,3000),('belt',-13,.03,-3,200,3500)),0),
 'bow':(4,.34,-27,lambda:lay(.34,('string',0,0,2,90,3600),('light',-7,.01,1,400,5000),('leather',-11,0,0,150,3500)),0),
 'arrowFly':(4,.42,-31,lambda:lay(.42,('arrow',0,0,-2,350,5200)),0),
 'arrowWood':(4,.26,-24,lambda:lay(.26,('hammer',0,0,1,120,4200),('wood',-5,.001,2,120,3800),('string',-13,.01,7,300,3000)),0),
 'arrowGround':(3,.24,-29,lambda:lay(.24,('half',0,0,3,80,1800),('grass',-3,.002,0,200,4500),('hammer',-11,0,2,200,3000)),0),
 'arrowFlesh':(3,.26,-25,lambda:lay(.26,('punch',0,0,2,90,3000),('slice',-11,0,0,400,5000),('cloth',-9,.004,0,200,3800)),0),
 'cry':(9,.85,-23,lambda:lay(.85,('shout',0,0,float(r.uniform(-4,0)),110,4200)),.15),
 'roar':(4,2.5,-20,lambda:shouts(2.5,15,'long',-6,-1,3600)+.8*shouts(2.5,9,'shout',-6,0,3200,.1,1.2)+.35*run(2.5,6,.33,(('grass',0,0,-3,80,3000),('half',-2,0,-3,50,1200))),.3),
 'hurt':(8,.55,-25,lambda:lay(.55,('hurt',0,0,-2,120,3600)) if r.random()<.7 else lay(.55,('ugh',0,0,-1,120,3400)),.1),
 'fall':(5,.62,-25,lambda:lay(.62,('stomp',-2,.0,-4,45,1300),('belly',-2,.05,-6,45,1100),('belt',-7,.02,-4,120,3200),('grass',-5,.06,-4,120,3200),('half',-6,.17,-4,50,1200)),0),
 'run':(4,1.25,-28,lambda:run(1.25,7,.32,(('grass',0,0,-2,90,3600),('half',-3,0,-3,50,1200))),.1),
 'hooves':(4,1.3,-24,lambda:gallop(1.3),.1),
 'horn':(2,2.1,-19,lambda:horn(2.1),.1),
 'scrap':(4,2.1,-22,lambda:scrap(2.1),.45),
}
def wave(sec):
    # one breaker: it gathers, falls, and draws back over the stones
    x=load(take('ocean'));x=x[int(r.uniform(0,.35)*len(x)):];n=int(sec*SR);x=np.resize(x,n);t=np.arange(n)/SR;top=float(r.uniform(1.7,2.3))
    low=filt(x,40,420)*np.exp(-((t-top)/.55)**2)*1.9;mid=filt(x,200,1500)*np.where(t<top,np.exp(-((t-top)/.8)**2),np.exp(-(t-top)/1.1));hiss=filt(x,900,4200)*np.where(t<top,np.exp(-((t-top)/.4)**2),np.exp(-(t-top)/1.5))*.55
    w=lay(sec,('flow',-9,top,-3,200,2200));return low+mid+hiss+w*np.exp(-np.clip(t-top,0,9)/1.6)
P.update(ocean=g(V+'Membranophones/Other Membranophones/Ocean Drum/*.wav'),splash=g(C+'40-cc0*/splash_*.ogg'),flow=g(C+'40-cc0*/loop_water*.ogg',C+'100-cc0-sfx-2/*loop_water*.ogg',C+'30-cc0-sfx-loops/water_flowing.ogg'),creak=g(KR+'creak_*.ogg',C+'100-CC0-w*/wood_squeak*.ogg'),slam=g(C+'100-CC0-w*/wood_slam*.ogg'),saw=g(C+'bb - Japanese Pull Saw*/Scrape*.wav',C+'bb - Japanese Pull Saw*/Wop*.wav'))
def swell(y,up,down):
    n=len(y);return y*np.minimum(1,np.arange(n)/(up*SR))*np.minimum(1,np.arange(n)[::-1]/(down*SR))
W2={
 'oar':(6,1.15,-29,lambda:lay(1.15,('hammer',-13,0,-7,60,1100),('splash',-5,.16,-3,150,3000))+swell(lay(1.15,('flow',-8,.1,-2,150,2200)),.35,.6),.1),
 'hull':(4,1.7,-32,lambda:lay(1.7,('creak',0,.1,-7,70,1500))+swell(lay(1.7,('flow',-7,0,-5,80,1100)),.5,.8),.1),
 'sail':(4,1.0,-31,lambda:lay(1.0,('cloth',0,0,-9,70,1700),('belt',-5,.12,-10,60,1300),('cloth',-5,.38,-8,80,1900)),.1),
 'splash':(5,.9,-27,lambda:lay(.9,('splash',0,0,-2,120,3600),('splash',-6,.05,-6,70,1600)),0),
 'ram':(3,1.5,-20,lambda:lay(1.5,('slam',0,0,-6,45,1800),('snap',-4,.05,-5,90,3200),('creak',-5,.25,-9,60,1300),('splash',-7,.12,-6,80,2000)),0),
 'wave':(4,5.2,-33,lambda:swell(wave(5.2),.6,1.2),.2),
 'pick':(6,.32,-29,lambda:lay(.32,('mine',0,0,-3,180,4200),('rock',-10,.004,-3,300,4500),('soft',-7,0,-4,50,900)),0),
 'hoe':(5,.42,-32,lambda:lay(.42,('half',-1,0,-3,50,1400),('mud',-8,.02,-3,120,2600),('grass',-5,.05,-4,120,3400)),0),
 'saw':(4,1.1,-34,lambda:swell(lay(1.1,('saw',0,0,-5,180,2800),('saw',-4,.5,-7,180,2400)),.05,.3),0),
 'creak':(4,.9,-32,lambda:lay(.9,('creak',0,0,-4,90,2000)),0),
}
def weight(x):
    """A-weighted level of the loudest 100 ms"""
    n=1<<int(np.ceil(np.log2(len(x))));f=np.fft.rfftfreq(n,1/SR);a=(12194**2*f**4)/((f**2+20.6**2)*np.sqrt((f**2+107.7**2)*(f**2+737.9**2))*(f**2+12194**2)+1e-9)*1.2589
    y=np.fft.irfft(np.fft.rfft(x,n)*a,n)[:len(x)];return 10*np.log10(np.convolve(y**2,np.ones(SR//10)/(SR//10),'same').max()+1e-12)
def pack(W,name,ts,Type,PRE,title):
    out=[];pos=0;ix={};gap=int(.06*SR);out.append(np.zeros(gap));pos=gap
    for k,(n,sec,db,mk,far) in W.items():
        v=[]
        for _ in range(n):
            y=fade(air(mk(),far),.35 if sec>1 else .10,.004 if sec<1 else .05);y*=10**((db-weight(y))/20);p=np.abs(y).max()
            if p>.5:y=np.tanh(y/p*1.35)/np.tanh(1.35)*p*.8;y*=10**((db-weight(y))/20) # round off the sharpest tip
            v.append([round(pos/SR,4),round(len(y)/SR,3)]);out+=[y,np.zeros(gap)];pos+=len(y)+gap
        ix[k]=v;print(k,n,'x',sec,'s at',db,'dB, peak',round(float(20*np.log10(max(np.abs(o).max() for o in out[-2*n::2]))),1))
    x=np.concatenate(out).astype('f4');top=np.abs(x).max();gain=.89/top;x*=gain;print('total',round(len(x)/SR,1),'s; stored',round(20*np.log10(gain),1),'dB hotter; decoded at 48 kHz',round(len(x)/SR*48000*4/1e6,1),'MB')
    d=H+'public/audio/sfx/';sf.write(f'/tmp/hw{name}.wav',x,SR,subtype='FLOAT')
    subprocess.run(['ffmpeg','-loglevel','error','-y','-i',f'/tmp/hw{name}.wav','-c:a','libvorbis','-q:a','4',d+name+'.ogg'],check=True);subprocess.run(['ffmpeg','-loglevel','error','-y','-i',f'/tmp/hw{name}.wav','-c:a','libmp3lame','-b:a','72k',d+name+'.mp3'],check=True)
    kinds='|'.join(f"'{k}'" for k in W)
    with open(H+'src/game/'+ts,'w') as f:
        f.write('/** Written by tools/sfx/build.py; do not edit. Where every '+title+' sound sits in public/audio/sfx/'+name+'.ogg: [start, length] in seconds.\n *  level: dB (A) of the loudest tenth of a second once scale is applied. */\n')
        f.write(f'export type {Type}={kinds};\nexport const {PRE}_FILE=\'/audio/sfx/{name}\',{PRE}_TYPES=[\'.ogg\',\'.mp3\'] as const,{PRE}_SECONDS={len(x)/SR:.2f},{PRE}_SCALE={1/gain:.4f};\nexport const {PRE}_CLIPS:Record<{Type},readonly (readonly [number,number])[]>={{\n')
        for k,v in ix.items():f.write(f' {k}:{json.dumps(v,separators=(",",":"))},\n')
        f.write('};\nexport const '+PRE+'_LEVEL:Record<'+Type+',number>={'+','.join(f'{k}:{W[k][2]}' for k in W)+'};\n')
pack(W,'fight','fightClips.ts','FightClip','FIGHT','fighting');pack(W2,'world','worldClips.ts','WorldClip','WORLD','working and water')
