"""Plays plan.json from demo.mjs with the shipped fight.ogg, at the level the game would, alone and over the music. usage: python3 demo.py plan.json out_folder music.mp3"""
import json,sys,subprocess,numpy as np
SR=44100;H=__file__.rsplit('/',3)[0]+'/' if __file__.count('/')>2 else '../../'
def dec(f,ch):return np.frombuffer(subprocess.run(['ffmpeg','-loglevel','error','-i',f,'-f','f32le','-ac',str(ch),'-ar',str(SR),'-'],capture_output=True,check=True).stdout,'f4').reshape(-1,ch)
from scipy.signal import butter,sosfilt
import re
x=dec(H+'public/audio/sfx/fight.ogg',1)[:,0];scale=float(re.search(r'FIGHT_SCALE=([\d.]+)',open(H+'src/game/fightClips.ts').read())[1]);y=np.zeros((SR*32,2),'f4')
for v in json.load(open(sys.argv[1])):
    a=x[int(v['start']*SR):int((v['start']+v['length'])*SR)];n=int(len(a)/v['rate']);a=np.interp(np.arange(n)*v['rate'],np.arange(len(a)),a);a=sosfilt(butter(2,min(v['cut'],20000),'low',fs=SR,output='sos'),a)*v['gain']*scale
    t=(v['pan']+1)*np.pi/4;i=int(v['t']*SR);a=a[:len(y)-i];y[i:i+len(a),0]+=a*np.cos(t);y[i:i+len(a),1]+=a*np.sin(t)
fx=y*.5*.314;mu=dec(sys.argv[3],2)[SR*60:SR*92]*.238*.8 # default sliders; spring, day; music stepped down a little under the fight
def lufs(z):
    p=subprocess.run(['ffmpeg','-hide_banner','-f','f32le','-ac','2','-ar',str(SR),'-i','-','-af','ebur128','-f','null','-'],input=z.astype('f4').tobytes(),capture_output=True).stderr.decode();M=[float(m) for m in re.findall(r'S:\s*(-?[\d.]+)',p)];return float(p.split('I:')[-1].split()[0]),max(M)
print('fight',lufs(fx),'music',lufs(mu),'peak of both',float(20*np.log10(np.abs(fx+mu).max())))
for n,z in(('fight-alone',fx),('fight-with-music',fx+mu)):
    z=z*(.7/np.abs(z).max());subprocess.run(['ffmpeg','-loglevel','error','-y','-f','f32le','-ac','2','-ar',str(SR),'-i','-','-t','31','-af','afade=out:st=29:d=2','-q:a','4',f'{sys.argv[2]}/{n}-30s.mp3'],input=z.astype('f4').tobytes(),check=True)
