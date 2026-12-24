"""Finds notes a semitone apart that sound together for a beat or more, without making any sound."""
import sys,shutil
import room;room.Score._put=lambda *a:None;room.Score.hit=lambda *a,**k:None
import functools
@functools.lru_cache(None)
def roots(k):return sorted({c['root'] for c in room.bank(k)})
def note(s,k,m,b,d,v=.6,leg=False,tag='bg',**kw):
    m=room.midi(m) if isinstance(m,str) else m
    if min(abs(r-m) for r in roots(k))>room.BEND:s.bad=getattr(s,'bad',set())|{(k,m)}
    s.w.append((k,m,b,d,tag))
room.Score.note=note
import pieces3 as P
for k in sys.argv[1:] or P.ALL:
    try:s=P.ALL[k][1]()
    except Exception as e:print(k,'FAILS',repr(e));continue
    shutil.rmtree(s.tmp,ignore_errors=True);w=sorted(s.w,key=lambda q:q[2]);seen=set()
    for i,(a,m,b,d,t) in enumerate(w):
        for a2,m2,b2,d2,t2 in w[i+1:]:
            if b2>=b+d:break
            if room.I[a][1]=='pluck' and room.I[a2][1]=='pluck':continue
            o=min(b+d,b2+d2)-b2
            if abs(m-m2)%12 in(1,11) and o>=(1.9 if s.B[-1]>300 else .95):seen.add((round(b2,1),a,m,a2,m2,round(o,1)))
    ld=[m for _,m,_,_,t in w if t=='ld'];print(k,'cannot play',sorted(getattr(s,'bad',[])),'tune',min(ld),sorted(ld)[len(ld)//2],max(ld),'over',max(b+d for _,_,b,d,_ in w),'of',s.B[-1],'seconds',round(s.t(max(b+d for _,_,b,d,_ in w))),'LATE' if max(b+d for _,_,b,d,_ in w)>s.B[-1]-1 else '','clashes',len(seen),sorted(seen)[:14])
