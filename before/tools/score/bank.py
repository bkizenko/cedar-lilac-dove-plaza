import os,re,glob,numpy as np,soundfile as sf,functools
R='/home/claude/sgossner/';V=R+'vcsl/';O=R+'vsco-2-ce/'
SR=44100
N={'C':0,'D':2,'E':4,'F':5,'G':7,'A':9,'B':11}
def midi(s):
    m=re.match(r'([A-Ga-g])(#|b)?(-?\d)$',s);return N[m[1].upper()]+(1 if m[2]=='#' else -1 if m[2]=='b' else 0)+12*(int(m[3])+1)
def note_of(fn):
    b=os.path.basename(fn)[:-4]
    for t in re.split(r'[_\- .]',b):
        if re.match(r'^[A-G](#|b)?-?\d$',t):return midi(t)
D={
 'harp':V+'Chordophones/Composite Chordophones/Folk Harp/*_v3_*',
 'harpS':V+'Chordophones/Composite Chordophones/Folk Harp/*_v2_*',
 'strum':V+'Chordophones/Composite Chordophones/Strumstick/Finger/*_vl2_*',
 'dan':V+'Chordophones/Zithers/Dan Tranh/Vibrato/*mf*',
 'psal':V+'Chordophones/Zithers/Psaltery, Bowed and Plucked/LongBow/*',
 'psalP':V+'Chordophones/Zithers/Psaltery, Bowed and Plucked/Pluck/*',
 'oca':V+'Aerophones/Edge-blown Aerophones/Ocarina, Typical/Sustains/SusVib/*',
 'recT':V+'Aerophones/Edge-blown Aerophones/Baroque Tenor Recorder/SusVib/*',
 'recB':V+'Aerophones/Edge-blown Aerophones/Baroque Bass Recorder/SusVib/*',
 'recA':V+'Aerophones/Edge-blown Aerophones/Baroque Alto Recorder/SusVib/*',
 'mbira':V+'Idiophones/Plucked Idiophones/Nyunga*/*',
 'kal':V+'Idiophones/Plucked Idiophones/Kalimba, Tanzania/*',
 'bal':V+'Idiophones/Struck Idiophones/Balafon/Traditional Mallet/*',
 'chime':V+'Idiophones/Struck Idiophones/Hand Chimes/*',
 'glass':V+'Idiophones/Friction Idiophones/Wine Glasses/Sustains/Slow/*',
 'vln':O+'Strings/Violin Section/susVib/*','vla':O+'Strings/Viola Section/susvib/*','vc':O+'Strings/Cello Section/susvib/*',
 'cb':O+'Strings/Solo Contrabass/SusVib/*','svln':O+'Strings/Solo Violin/Arco Vib/*',
 'vcp':O+'Strings/Cello Section/pizzT/*','vcs':O+'Strings/Cello Section/spic/*','vlas':O+'Strings/Viola Section/spic/*',
 'horn':O+'Brass/F Horn/sus/*','tbn':O+'Brass/Tenor Trombone/sus/*','fl':O+'Woodwinds/Flute/susvib/*','ob':O+'Woodwinds/Oboe/Vib/*',
 'clar':O+'Woodwinds/Clarinet/susLong/*','bsn':O+'Woodwinds/Bassoon/vib/*',
}
D.update({'pno':V+'Chordophones/Zithers/Grand Piano, Steinway B/Sus/*','vlnT':O+'Strings/Violin Section/Trem/*','vcT':O+'Strings/Cello Section/trem/*','vlp':O+'Strings/Violin Section/Pizz/*','vlns':O+'Strings/Violin Section/Spic/*','mar':V+'Idiophones/Struck Idiophones/Marimba/*'})
def files(k):return sorted(f for f in glob.glob(D[k].replace('[','[[]')) if f.lower().endswith('.wav'))
def f0(x,sr,exp):
    n=min(len(x),int(sr*1.2));s=x[int(sr*.12):n]
    if len(s)<sr*.15:s=x[:n]
    s=s*np.hanning(len(s));F=np.abs(np.fft.rfft(s,2**18));fr=np.fft.rfftfreq(2**18,1/sr)
    best=[]
    for o in(-24,-12,0,12,24):
        for c in np.arange(-150,151,5):
            f=440*2**((exp+o-69+c/100)/12);h=0
            for k,w in((1,1),(2,.8),(3,.6),(4,.4)):
                i=int(f*k/fr[1]); h+=w*F[max(0,i-3):i+4].max() if i<len(F) else 0
            # penalise empty half-harmonics (suboctave errors)
            i1=int(f/fr[1]);h+=1.0*F[i1-3:i1+4].max()
            best.append((h,o,c))
    return max(best)[1:]
