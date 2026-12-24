"""Finds notes a semitone apart that sound together for a beat or more, without making any sound."""
import sys,shutil
import room;room.Score._put=lambda *a:None;room.Score.hit=lambda *a,**k:None
room.Score.pick=(lambda f:lambda s,k,m,v,a=():f(s,k,m,v,a))(room.Score.pick)
import pieces3 as P
for k in sys.argv[1:] or P.ALL:
    s=P.ALL[k][1]();shutil.rmtree(s.tmp,ignore_errors=True);w=sorted(s.w,key=lambda q:q[2]);seen=set()
    for i,(a,m,b,d,t) in enumerate(w):
        for a2,m2,b2,d2,t2 in w[i+1:]:
            if b2>=b+d:break
            if room.I[a][1]=='pluck' and room.I[a2][1]=='pluck':continue
            o=min(b+d,b2+d2)-b2
            if abs(m-m2)%12 in(1,11) and o>=(1.9 if s.B[-1]>300 else .95):seen.add((round(b2,1),a,m,a2,m2,round(o,1)))
    print(k,len(seen),sorted(seen)[:14])
