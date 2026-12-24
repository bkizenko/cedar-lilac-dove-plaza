"""The score as remade on 24 December 2026 (room.py). Leads sit between the cello's low string and C5; nothing thin on top.
usage: python3 pieces3.py <out folder> [names]"""
import sys,time
from room import *
def riff(s,k,b,notes,v,step=.5,acc=(0,3,6),d=.42,ring=.25,**kw):
    for i,n in enumerate(notes.split()):
        if n!='.':s.note(k,midi(n),b+i*step,step*d*2 if d<1 else d,v*(1.22 if i%8 in acc else .78),ring=ring,**kw)
def gate():
    s=Score('Stand at the Gate',112,240,101,room=Room(rt=1.8,wet=.8),tail=5,air=7)
    r1="D2 D2 D3 D2 D2 C3 D2 A2";r2="D2 D2 D3 D2 F2 E2 F2 C3";g="G2 G2 D3 G2 G2 D3 Bb2 G2";c="C2 C2 G2 C2 C2 G2 E2 C2";b_="Bb1 Bb1 F2 Bb1 Bb1 F2 D2 Bb1".replace('Bb1','Bb2').replace('F2','F3').replace('D2','D3');a="A2 A2 E3 A2 A2 E3 C#3 A2";f="F2 F2 C3 F2 F2 C3 A2 F2"
    one=[r1,r2,f,r1,g,r2,c,r1];two=[r1,c,b_,r2,b_,f,a,r1]
    h1="D3/3 E3/.5 F3/.5 | A3/3 G3/1 | F3/1.5 G3/.5 A3/1 C4/1 | D4/4 | Bb3/2 A3/1 G3/1 | A3/3 F3/1 | G3/1.5 F3/.5 E3/1 C3/1 | D3/3 r/1"
    h2="A4/2 G4/1 F4/1 | E4/1.5 F4/.5 G4/2 | F4/1 E4/.5 D4/.5 Bb3/2 | D4/3 A3/1 | Bb3/1 D4/1 F4/1.5 E4/.5 | C4/2 A3/2 | A3/1 C#4/1 E4/1 C#4/1 | D4/3 r/1"
    P1=prog('Dm Dm F Dm Gm Dm C Dm');P2=prog('Dm C Bb Dm Bb F A Dm')
    def eng(bar,rs,v,low=True):
        for i,q in enumerate(rs):
            riff(s,'tagel',(bar+i)*4,q,v)
            if low:riff(s,'celliS',(bar+i)*4,q,v*.95)
    def drums(bar,n,v,full):
        b=bar*4;s.beat('giant',b,n,'X..x..x.',v);s.beat('bobB',b,n,'x..X..xo',v*.75)
        s.beat('bobT',b,n,'.ox.xo.x' if full else '..x..x..',v*.55,vary=.06);s.beat('stomp',b,n,'x...x...',v*.6)
        if full:s.beat('bobHs',b,n,'g.xog.xx',v*.42,vary=.08);s.beat('clap',b,n,'..x...x.',v*.42);s.beat('frame',b,n,'....X...',v*.7)
    s.note('bass','D2',0,8,.42);s.note('bass','D2',8,8,.46);s.note('celli','D2',4,12,.36);s.beat('giant',0,4,'X......x',.5);s.beat('chest',0,4,'x.x.....',.4);s.roll('bobT',14,8,.2,.5)
    eng(4,[r1,r2,r1,r2],.46,False);drums(4,4,.52,False);s.note('horn','D3',22,2,.4);s.note('horn','A3',24,6,.46);s.note('horn','G3',30,2,.4)
    eng(8,[r1,r2,g,r2,r1,r2,c,r1],.5);drums(8,8,.6,True)
    s.line('horn',36,"D3/1 A3/3",.55);s.line('trom',44,"D3/1 A3/3",.5);s.line('horn',52,"D3/1 F3/1 A3/2 C4/1 A3/3",.6);s.roll('giant',62,8,.3,.75)
    eng(16,one,.52);drums(16,8,.68,True);s.line('horn',64,h1,.68);s.line('trom',64,h1,.5,tag='bg');pads(s,P1,64,[('bass',38,.9),('celli',50,.7)],.4);s.roll('bobT',94,8,.3,.6)
    eng(24,two,.5);drums(24,8,.6,True);s.line('violas',96,h2,.62);s.line('cello',96,h2,.55,tr=-12);pads(s,P2,96,[('bass',38,.9),('trom',50,.6)],.4);s.roll('giant',126,8,.3,.8)
    eng(32,one,.55);drums(32,8,.72,True);s.line('horn',128,h1,.7);s.line('trom',128,h1,.56);s.line('violas',128,"A4/3 G4/1 | F4/4 | A4/3 G4/1 | F4/4 | G4/3 Bb4/1 | A4/4 | G4/2 E4/2 | F4/4",.5,tag='bg');pads(s,P1,128,[('bass',38,1),('celli',50,.8)],.44)
    s.note('bass','D2',160,8,.44);s.note('bass','F1',168,8,.42);s.note('bass','A1',176,8,.46);s.hit('gong',160,.3)
    s.line('cello',161,"D4/2 F4/1.5 E4/.5 | D4/1 ~C4/1 A3/3 r/1 | Bb3/1.5 A3/.5 G3/1 Bb3/1 | A3/2 C#3/2 E3/3",.58);s.beat('chest',160,6,'x.x.....',.5);s.beat('giant',160,6,'x.....o.',.42)
    s.beat('bobT',172,3,'x.xox.xo',.4);s.beat('stomp',176,2,'x.x.x.x.',.5);s.roll('giant',180,16,.25,.9);s.roll('bobB',182,8,.4,.8)
    eng(46,one,.6);drums(46,8,.8,True);s.line('horn',184,h1,.78);s.line('trom',184,h1,.66);s.line('celli',184,h1,.6,tag='bg');s.line('violas',184,"A4/2 G4/1 F4/1 | E4/2 D4/2 | F4/1 G4/1 A4/2 | F4/4 | G4/2 F4/1 E4/1 | F4/2 A4/2 | G4/1 F4/1 E4/2 | F4/4",.62,tag='bg');pads(s,P1,184,[('bass',38,1),('trom',45,.6)],.5)
    eng(54,[two[0],two[1],two[2],two[6]],.6);drums(54,4,.82,True);s.line('violas',216,"A4/2 G4/1 F4/1 | E4/1.5 F4/.5 G4/2 | F4/1 E4/.5 D4/.5 Bb3/2 | C#4/2 E4/2",.7);s.line('horn',216,"D3/4 E3/4 D3/4 C#3/2 E3/2",.66,tag='bg');s.line('trom',216,"A3/4 G3/4 F3/4 E3/4",.6,tag='bg');s.roll('giant',230,8,.5,.95)
    for k,n in(('horn','D3'),('trom','A3'),('trom','D4'),('celli','D2'),('violas','D4'),('bass','D2')):s.note(k,n,232,3.5,.7)
    s.hit('giantM',232,.95);s.hit('bd',232,.8);s.hit('giant',235,.7);s.hit('giant',235.5,.5);s.hit('stomp',236,.8);s.hit('giantM',236,.85)
    s.mix(giant=1.35,giantM=1.35,bobB=1.3,bobT=1.7,bobHs=2.2,frame=1.7,clap=1.7,stomp=1.6,bass=.95,horn=1.05,chest=1.5);return s
def embers():
    s=Score('Low Embers',52,108,102,room=Room(12,18,6.5,rt=2.3,wet=1.05,warm=.85),tail=7,sway=.03)
    # a watch fire: long rests, one voice at a time, nothing above A4
    def drone(b,n,d,v=.3):s.note('bass',n,b,d,v)
    for b,n,d in((0,'D2',9),(11,'D2',8),(21,'G1',7),(28,'D2',8),(39,'Bb1',7),(46,'A1',6),(52,'D2',10),(65,'F2',6),(71,'C2',6),(77,'G1',6),(83,'D2',8),(94,'D2',12)):drone(b,n,d)
    def pick(b,ns,v=.34,gap=.5,k='harp'):
        for i,n in enumerate(ns.split()):s.note(k,n,b+i*gap,1,v*(1-.06*i),ring=4)
    pick(1,'D3 A3 D4',.36,.75);pick(9,'A2 E3 C4',.3,.75)
    s.line('cello',12,"D3/3 F3/1 E3/1.5 D3/.5 A2/3",.5);pick(20.5,'G2 D3 Bb3',.3,.75)
    s.line('cello',23,"Bb2/1.5 D3/.5 F3/2 E3/1 C3/1 D3/4",.5);pick(34,'D3 A3 F4 E4',.32,.75)
    s.line('recB',38,"A3/1 D4/2 F4/1.5 E4/.5 D4/1 C4/3",.46);s.line('recB',49,"A3/1 C4/1.5 ~D4/3.5",.42);pick(47,'A2 E3 A3',.28)
    s.hit('giant',52,.26);s.hit('giant',52.7,.16);s.hit('giant',60,.24);s.hit('giant',60.7,.15);pick(56,'D3 A3 D4 F4',.3,.75)
    s.line('cello',63,"A3/2 C4/1 D4/3 C4/1 A3/1 G3/1.5 F3/.5 G3/2",.55);pads(s,[('F',6),('C',6),('Gm',6),('Dm',8)],65,[('celli',45,.8),('violas',53,.7),('violas',60,.6)],.26)
    s.line('cello',77,"Bb3/2 A3/1 G3/1 F3/1 E3/1 D3/5",.52);pick(80,'G2 D3 Bb3',.26,.75);pick(88,'D3 A3 E4',.3,.75)
    s.line('recB',90,"D4/1.5 F4/.5 E4/1 A3/3",.4);s.line('cello',97,"A2/1 D3/2 ~E3/1 D3/6",.44);pick(100,'D2 A2 D3 A3',.3,1);pick(105,'F4 D4',.2,1)
    for b in(4,31,58,86):s.hit('frame',b,.14)
    for b in(22.5,62.4,96.4):s.hit('bowN',b,.1)
    s.mix(harp=2.0,bass=1.5,recB=1.15,celli=1.5,violas=1.4,giant=2,frame=2,bowN=1.5);return s
def river():
    s=Score('The Long River',184,344,103,room=Room(rt=1.9,wet=.85),tail=5,sway=.01,air=4)
    # rowing: long-short pulls in six, D with a flat seventh, a song passed from boat to boat
    A="D4/2 E4/1 F#4/3 | A4/2 G4/1 F#4/2 E4/1 | D4/2 E4/1 G4/2 F#4/1 | E4/5 r/1 | C4/2 D4/1 E4/3 | G4/2 F#4/1 E4/2 C4/1 | D4/1 E4/1 F#4/1 E4/2 C4/1 | D4/5 r/1"
    B="A4/3 B4/2 A4/1 | G4/2 E4/1 C4/3 | D4/2 F#4/1 A4/3 | G4/2 F#4/1 E4/3 | A4/3 B4/2 A4/1 | C5/2 A4/1 G4/3 | F#4/2 E4/1 C4/2 E4/1 | D4/5 r/1"
    PA=prog('D D G Am C C Am D',6);PB=prog('D C D Em D C Am D',6);root={'D':'D2 . A2 D3 . A2','G':'G2 . D3 G3 . D3','Am':'A2 . E3 A3 . E3','C':'C3 . G2 C3 . G2','Em':'E2 . B2 E3 . B2'}
    def row(b,P,v,k='tagel'):
        for i,(c,_) in enumerate(P):
            for j,n in enumerate(root[c].split()):
                if n!='.':s.note(k,n,b+i*6+j,.9,v*(1.2 if j==0 else .95 if j==3 else .7),ring=.7)
    def strum(b,P,v):
        for i,(c,_) in enumerate(P):
            t,_b=chord(c);ps=[p for p in range(50,72) if p%12 in t][:4]
            for j in(0,3,5):
                for q,p in enumerate(ps if j!=3 else ps[::-1]):s.note('strum',p,b+i*6+j+q*.06,1.2,v*(1. if j==0 else .7),ring=.8)
    def oars(b,n,v,full=True):
        s.beat('giant',b,n,'X..x..',v,1);s.beat('frame',b,n,'x..o.x',v*.75,1)
        if full:s.beat('stomp',b,n,'x.....',v*.8,1);s.beat('frameSm',b,n,'..x..x',v*.5,1);s.beat('shU',b,n,'..o..o',v*.35,1)
    low=[('bass',38,.9),('celli',50,.7)];mid=low+[('violas',57,.6),('violas',62,.55)]
    row(0,PA[:2],.42);s.note('bass','D2',0,12,.36);row(12,PA[4:6]+PA[:2],.46);oars(12,4,.4,False);b=36
    row(b,PA,.48);oars(b,8,.44,False);s.line('cello',b,A,.62,tr=-12);b+=48
    row(b,PA,.48);strum(b,PA,.36);oars(b,8,.5);s.line('recT',b,A,.55);pads(s,PA,b,low,.32);b+=48
    row(b,PB,.5);strum(b,PB,.38);oars(b,8,.52);s.line('violas',b,B,.6);s.line('cello',b,B,.5,tr=-12);pads(s,PB,b,low[:1]+[('horn',50,.6)],.36);b+=48
    # the bend in the river: oars rest
    pads(s,prog('Am C G D',6),b,mid,.34);s.line('cello',b,"E4/3 C4/2 A3/1 | G3/3 C4/3 | B3/2 D4/1 G4/2 F#4/1 | A3/5 r/1",.56);s.beat('giant',b,4,'x.....',.3,1)
    for q,n in enumerate(('A2','C3','G2','D3')):s.note('harp',n,b+q*6,5,.4,ring=3);s.note('harp',midi(n)+7,b+q*6+2,3,.3,ring=3)
    b+=24
    row(b,PA,.52);strum(b,PA,.4);oars(b,8,.6);s.line('horn',b,"D3/6 D3/3 A3/3 B3/6 C4/6 G3/6 C4/3 G3/3 A3/6 D3/5 r/1",.5,tag='bg');s.line('violas',b,A,.62);s.line('recT',b,A,.42);s.beat('clap',b,8,'...x..',.34,1);pads(s,PA,b,low,.4);b+=48
    row(b,PB,.54);strum(b,PB,.42);oars(b,8,.64);s.line('violas',b,B,.68);s.line('celli',b,B,.6,tr=-12);s.line('horn',b,"D3/6 E3/6 A3/6 B3/6 D3/6 G3/6 E3/3 C3/3 D3/5 r/1",.52,tag='bg');s.beat('clap',b,8,'...x..',.38,1);s.beat('bobT',b,8,'x.xx.x',.36,1);pads(s,PB,b,low[:1],.46);b+=48
    row(b,PA[4:],.46);oars(b,4,.42,False);s.line('cello',b,"C4/2 D4/1 E4/3 | G4/2 F#4/1 E4/2 C4/1 | D4/1 E4/1 F#4/1 E4/2 C4/1 | D4/6",.55,tr=-12);s.line('recT',b,"G4/6 E4/6 E4/3 C4/3 D4/6",.36,tag='bg');b+=24
    for i,n in enumerate('D2 A2 D3 F#3 A3'.split()):s.note('harp',n,b+i*.35,5,.42,ring=4)
    s.note('bass','D2',b,8,.36);s.note('celli','A2',b,8,.3);s.hit('giant',b,.45);s.mix(strum=.62,tagel=1.1,recT=1.1,giant=1.5,frame=1.6,frameSm=1.6,clap=1.5,stomp=1.5,bobT=1.6,shU=1.4);return s
# ---- the rest of the score: one bar-by-bar band, a different groove and different players for each piece
def riffs(s,k,b,P,pt,v,lo,step=.5,ring=.3):
    """pattern: 0 root, 1 fifth, 2 octave, 3 third above it, 4 fifth above that, . rest"""
    for ch,d in P:
        t,bs=chord(ch);r=lo+(bs-lo)%12;f=(t[-1]-bs)%12 or 7;th=(t[1]-bs)%12 if len(t)>2 else 7;tr=(r,r+f,r+12,r+12+th,r+12+f)
        for i in range(int(round(d/step))):
            c=pt[i%len(pt)]
            if c!='.':s.note(k,tr[int(c)],b+i*step,step*.9,v*(1.2 if i%len(pt)==0 else .8),ring=ring)
        b+=d
def strums(s,k,b,P,at,v,lo,bar=4,up=.045,n=4,ring=.9):
    for ch,d in P:
        t,_=chord(ch);ps=[p for p in range(lo,lo+19) if p%12 in t][:n]
        for j in range(int(d/bar)):
            for i,q in enumerate(at):
                for h,p in enumerate(ps if i%2==0 else ps[::-1][:n-1]):s.note(k,p,b+j*bar+q+h*up,.8,v*(1 if i==0 else .72),ring=ring)
        b+=d
def beats(t):return sum(float(w.split('/')[1]) for w in t.replace('|',' ').split())
def sec(s,b,P,mel=None,leads=(),pad=(),pv=.34,riff=(),strum=(),drums=(),also=()):
    """one pass: leads (player, transpose, strength); riff (player, pattern, strength, lowest note, step); strum (player, beats, strength, lowest, bar); drums (drum, pattern, strength, step); also (player, text, strength)"""
    n=sum(d for _,d in P)
    if mel:assert abs(beats(mel)-n)<.01,(s.name,beats(mel),n)
    for i,(k,tr,v) in enumerate(leads):s.line(k,b,mel,v,tr=tr)
    for k,x,v in also:s.line(k,b,x,v,tag='bg')
    if pad:pads(s,P,b,pad,pv)
    for k,pt,v,lo,st in riff:riffs(s,k,b,P,pt,v,lo,st)
    for k,at,v,lo,bar in strum:strums(s,k,b,P,at,v,lo,bar)
    for k,pt,v,st in drums:s.beat(k,b,n/(len(pt)*st),pt,v,st,vary=.04)
    return b+n
def last(s,b,ns,k='harp',v=.42,gap=.12):
    for i,n in enumerate(ns.split()):s.note(k,n,b+i*gap,4,v*(1-.05*i),ring=4)
BA=('bass',36,.9);CE=('celli',48,.7);VA=('violas',55,.65);VB=('violas',61,.6);HO=('horn',52,.55);TR=('trom',46,.6)
def half(P):
    n=sum(d for _,d in P)/2;c=0
    for i,(_,d) in enumerate(P):
        if c>=n:return P[i:]
        c+=d
def tail(m,n):return ' | '.join(m.split(' | ')[n:])
def new(name,bpm,n,seed,**k):
    k.setdefault('room',Room(rt=1.8,wet=.85));k.setdefault('air',4);return Score(name,bpm,n,seed,**k)

def festival():
    s=new('Harvest Festival',336,628,201,room=Room(rt=1.2,wet=.6),air=5)
    A=prog('D D G A D G A D',6);a="D5/2 F#5/1 A5/2 F#5/1 | A5/1 B5/1 A5/1 F#5/2 D5/1 | G5/2 B5/1 B5/1 A5/1 G5/1 | E5/2 C#5/1 A4/3 | D5/2 F#5/1 A5/2 F#5/1 | G5/1 A5/1 B5/1 D6/2 B5/1 | A5/1 G5/1 F#5/1 E5/2 C#5/1 | D5/5 r/1"
    B=prog('G D A D G D A D',6);b_="B5/2 B5/1 D6/2 B5/1 | A5/1 F#5/1 A5/1 D6/3 | C#6/1 B5/1 A5/1 E5/2 G5/1 | F#5/2 A5/1 D5/3 | B5/2 B5/1 D6/2 B5/1 | A5/1 B5/1 A5/1 F#5/2 D5/1 | E5/1 F#5/1 G5/1 A5/2 C#5/1 | D5/5 r/1"
    C=prog('D C G D D C A D',6);c="F#5/3 A5/2 F#5/1 | E5/3 G5/2 E5/1 | D5/1 G5/1 B5/1 B5/2 G5/1 | A5/6 | F#5/2 A5/1 D6/2 A5/1 | G5/1 E5/1 C5/1 E5/3 | C#5/1 E5/1 G5/1 F#5/2 E5/1 | D5/5 r/1"
    st=(('strum',(0,2,3,5),.44,50,6),);tg=(('tagel','0.21.2',.5,38,1),);dr=(('frame','X..x.x',.55,1),('hands','...x..',.42,1));full=dr+(('stomp','x.....',.6,1),('tamb','x.xx.x',.2,1),('bobT','x.xx.x',.4,1),('giant','X..o..',.5,1))
    b=sec(s,0,A[:4],strum=st,drums=(('stomp','x.....',.5,1),('hands','...x..',.4,1)));b=sec(s,b,A,a,[('recT',-12,.56)],strum=st,drums=dr[:1]);b=sec(s,b,A,a,[('recT',-12,.56),('fiddle',-12,.45)],strum=st,riff=tg,drums=dr)
    b=sec(s,b,B,b_,[('fiddle',-12,.6)],strum=st,riff=tg,drums=full);b=sec(s,b,B,b_,[('fiddle',-12,.6),('cello',-24,.5)],(BA,CE),.34,riff=tg,strum=st,drums=full)
    b=sec(s,b,C,c,[('violas',-12,.6)],strum=st,riff=tg,drums=dr);b=sec(s,b,C,c,[('violas',-12,.6),('recT',-12,.45)],(BA,CE),.34,riff=tg,strum=st,drums=full)
    b=sec(s,b,half(A),tail(a,4),[('recT',-12,.5)],drums=(('stomp','x.....',.6,1),('hands','...x.x',.5,1),('bobT','x.xx.x',.45,1)))
    b=sec(s,b,B,b_,[('fiddle',-12,.62),('recT',-12,.45)],(BA,CE,VA),.36,riff=tg,strum=st,drums=full);b=sec(s,b,C,c,[('violas',-12,.6),('cello',-24,.55)],(BA,HO),.4,riff=tg,strum=st,drums=full)
    b=sec(s,b,A,a,[('fiddle',-12,.6),('violas',-12,.6),('recT',-12,.5)],(BA,CE,HO),.42,riff=tg,strum=st,drums=full);b=sec(s,b,B,b_,[('fiddle',-12,.66),('violas',-12,.6),('cello',-24,.6)],(BA,CE,HO),.46,riff=tg,strum=st,drums=full)
    s.hit('stomp',b,.9);s.hit('hands',b,.8);s.hit('giant',b,.7);last(s,b,'D3 A3 D4 F#4','strum',.5,.05);s.note('cello','D3',b,4,.6);s.mix(strum=.62,recT=1.25,stomp=1.7,hands=1.4,frame=1.6,giant=1.4,bobT=1.7);return s
def moon():
    s=new('Harvest Moon',92,168,202,swing=.1,air=4)
    A=prog('G D/F# Em C G G/B C D');a="B4/1 D5/1 G5/1.5 F#5/.5 | F#5/2 A5/1 D5/1 | E5/1 G5/1 B5/1.5 A5/.5 | G5/3 E5/1 | D5/1 G5/1 B5/1 D6/1 | B5/1.5 A5/.5 G5/2 | A5/1 B5/.5 C6/.5 A5/1 E5/1 | F#5/3 D5/1"
    B=prog('C G C D C G D G');b_="E5/1 G5/1 C6/1.5 B5/.5 | B5/2 G5/2 | A5/1 G5/.5 A5/.5 G5/1 E5/1 | F#5/3 D5/1 | E5/1 G5/1 C6/1 A5/1 | B5/1.5 A5/.5 G5/1 D5/1 | F#5/1 A5/1 G5/1 F#5/1 | G5/4"
    ly=(('strum',(0,1.5,2.5,3.5),.36,50,4),);bs=(('celloP','0...1.0.',.5,38,.5),);sf=(('frame','x...o.x.',.4,.5),('hands','..x...x.',.26,.5));mo=sf+(('bobT','..x.xo.x',.34,.5),('shU','.x.x.x.x',.26,.5))
    b=sec(s,0,A[:4],strum=ly,riff=bs,drums=sf[:1]);b=sec(s,b,A,a,[('cello',-12,.6)],strum=ly,riff=bs,drums=sf);b=sec(s,b,B,b_,[('fiddle',-12,.55)],(CE,VA),.32,riff=bs,strum=ly,drums=mo)
    b=sec(s,b,A,a,[('clarinet',-12,.55),('cello',-24,.4)],(BA,VA),.34,riff=(('harp','0.2.4.3.',.36,43,.5),)+bs,drums=mo);b=sec(s,b,B,b_,[('fiddle',-12,.58),('violas',-12,.5)],(BA,CE,HO),.38,riff=bs,strum=ly,drums=mo+(('giant','X.....o.',.42,.5),))
    b=sec(s,b,half(B),tail(b_,4),[('cello',-12,.55)],strum=ly,riff=bs,drums=sf[:1]);last(s,b,'G2 D3 B3 D4 G4');s.note('cello','G2',b,4,.45);s.mix(strum=.72,frame=1.8,hands=1.6,bobT=1.8,giant=1.4);return s
def golden():
    s=new('Golden Fields',104,208,203,room=Room(rt=1.4,wet=.7),air=5)
    A=prog('G C G D Em C D G');a="D5/.5 G5/1 A5/.5 B5/1 D5/1 | E5/.5 G5/1 E5/.5 D5/2 | B4/.5 D5/.5 G5/1 B5/1 A5/1 | A5/3 r/1 | G5/.5 B5/1 G5/.5 E5/1 G5/1 | C6/1 B5/.5 A5/.5 G5/1 E5/1 | F#5/1 A5/1 D5/1 F#5/1 | G5/4"
    B=prog('C G Am D C G/B D G');b_="E5/1 G5/1 C6/1 B5/.5 A5/.5 | B5/1.5 G5/.5 D5/2 | C5/1 E5/1 A5/1 G5/1 | F#5/2 A5/2 | G5/1 E5/.5 G5/.5 C6/1 B5/1 | D6/1.5 B5/.5 G5/2 | A5/1 B5/.5 A5/.5 F#5/1 D5/1 | G5/4"
    st=(('strum',(0,.5,1.5,2,3,3.5),.42,50,4),);tg=(('tagel','0.2102.1',.46,38,.5),);dr=(('frame','X..x..x.',.5,.5),('frameSm','..x...x.',.3,.5));mo=dr+(('bobT','x.xx.x.x',.36,.5),('hands','..x...x.',.34,.5),('shD','x.x.x.x.',.2,.5))
    b=sec(s,0,A[:4],strum=st,drums=dr[:1]);b=sec(s,b,A,a,[('recT',-12,.58)],strum=st,riff=tg,drums=dr);b=sec(s,b,B,b_,[('violas',-12,.6)],(BA,CE),.34,riff=tg,strum=st,drums=mo);b=sec(s,b,A,a,[('fiddle',-12,.55),('cello',-24,.45)],riff=tg,strum=st,drums=mo)
    b=sec(s,b,prog('Em C G D'),"B4/2 G4/1 E4/1 | E4/1.5 G4/.5 C5/2 | B4/1 A4/1 G4/1 D4/1 | A4/4",[('cello',0,.55)],(BA,CE,VA),.36,drums=dr[:1]);b=sec(s,b,B,b_,[('violas',-12,.62),('fiddle',-12,.5)],(BA,CE,HO),.42,riff=tg,strum=st,drums=mo+(('giant','X..o..x.',.5,.5),))
    b=sec(s,b,A,a,[('recT',-12,.55),('violas',-12,.55),('cello',-24,.5)],(BA,CE),.38,riff=tg,strum=st,drums=mo+(('giant','X..o..x.',.5,.5),));last(s,b,'G2 D3 G3 B3 D4');s.hit('giant',b,.6);s.note('cello','G2',b,4,.5);s.mix(strum=.62,recT=1.25,frame=1.7,bobT=1.7,hands=1.5,giant=1.4);return s
def wonder():
    s=new('Wonder of the Age',84,192,204,room=Room(13,22,8,rt=2.3,wet=.95),air=6)
    A=prog('Bb F/A Gm Eb Bb/D Eb F F');a="D5/1 F5/1 A#5/1.5 C6/.5 | C6/2 A5/1 F5/1 | D6/1.5 C6/.5 A#5/1 G5/1 | G5/1 A#5/1 D#5/2 | F5/1 A#5/1 D6/2 | D#6/1.5 D6/.5 C6/1 A#5/1 | C6/1 D6/.5 C6/.5 A5/1 F5/1 | C6/4"
    B=prog('Gm Dm Eb Bb Cm Bb/D Eb F');b_="D6/1.5 C6/.5 A#5/1 G5/1 | A5/2 F5/2 | G5/1 A#5/1 D#6/1.5 D6/.5 | D6/2 A#5/2 | C6/1 D#6/1 G5/1 C6/1 | D6/1 A#5/1 F5/2 | G5/1 A#5/1 C6/1 D#6/1 | C6/4"
    en=(('celliS','0.120.1.',.5,34,.5),('tagel','0..1..2.',.46,38,.5));dr=(('giant','X..x..x.',.6,.5),('bobB','x...x.x.',.5,.5));mo=dr+(('bobT','..xo.xx.',.45,.5),('frame','....X...',.6,.5),('stomp','x...x...',.5,.5))
    b=sec(s,0,A[:4],None,(),(BA,CE,VA),.34,riff=(('harp','0.2.3.2.',.4,41,.5),));b=sec(s,b,A,a,[('cello',-12,.6)],(BA,CE,VA),.36,riff=(('harp','0.2.3.2.',.4,41,.5),),drums=dr[:1]);b=sec(s,b,B,b_,[('violas',-12,.62)],(BA,CE,HO),.42,riff=en,drums=dr);s.roll('giant',b-2,8,.3,.8)
    b=sec(s,b,A,a,[('trom',-24,.66),('violas',-12,.62),('celli',-24,.55)],(BA,HO,VA),.48,riff=en,drums=mo);s.roll('giant',b-2,8,.3,.8);b=sec(s,b,B,b_,[('violins',-12,.62),('celli',-24,.66),('trom',-24,.5)],(BA,TR,HO),.5,riff=en,drums=mo)
    b=sec(s,b,prog('Eb F Gm Eb'),"G4/2 A#4/1 G4/1 | A4/2 C5/1 A4/1 | A#4/2 D5/2 | A#4/1 G4/1 D#4/2",[('cello',0,.6)],(BA,CE,VA),.4,riff=(('harp','0.2.3.2.',.42,41,.5),),drums=dr[:1])
    s.roll('giant',b-2,8,.4,.9);b=sec(s,b,half(A),tail(a,4),[('trom',-24,.72),('violins',-12,.62),('violas',-12,.66)],(BA,CE,HO),.54,riff=en,drums=mo)
    for k,n in(('trom','Bb3'),('horn','D3'),('celli','F3'),('violas','D4'),('bass','Bb1')):s.note(k,n,b,6,.66)
    s.hit('giantM',b,.9);s.hit('bd',b,.8);s.mix(harp=1.4,giant=1.4,bobB=1.4,bobT=1.8,frame=1.7,stomp=1.6);return s
def empire():
    s=new('Empire Rising',92,184,205,room=Room(13,22,8,rt=2.2,wet=.95),air=7)
    A=prog('Dm C Dm/F Bb:2 Dm:2 F C/E Bb Dm');a="A4/1 D5/1.5 E5/.5 F5/1 | E5/1.5 D5/.5 C5/2 | A4/1 D5/1.5 E5/.5 G5/1 | F5/1 E5/.5 C5/.5 D5/2 | F5/1 A5/1.5 G5/.5 F5/1 | G5/1.5 F5/.5 E5/1 C5/1 | D5/1 F5/.5 E5/.5 D5/1 C5/1 | D5/4"
    B=prog('F Gm F/A Bb:2 C:2 Dm C/E Bb:2 Am:2 Dm');b_="C5/1 F5/1.5 G5/.5 A5/1 | A#5/1.5 A5/.5 G5/2 | A5/1 C6/1.5 A#5/.5 A5/1 | G5/1 F5/.5 E5/.5 F5/1 G5/1 | A5/1.5 G5/.5 F5/1 D5/1 | G5/1.5 F5/.5 E5/1 C5/1 | D5/1 E5/.5 F5/.5 E5/1 C5/1 | D5/4"
    en=(('celliS','0012001.',.5,34,.5),('tagel','0.1.0.12',.46,38,.5));dr=(('giant','X..x..x.',.62,.5),('frame','....x...',.5,.5));mo=dr+(('bobB','x..xx.x.',.5,.5),('bobHs','.ox.xoxx',.4,.5),('stomp','x...x...',.55,.5),('clap','..x...x.',.4,.5))
    b=sec(s,0,half(A),None,(),(BA,CE),.36,riff=(('tagel','0..1..2.',.42,38,.5),),drums=dr[:1]);b=sec(s,b,A,a,[('cello',-12,.62)],(BA,CE,HO),.38,riff=en[1:],drums=dr);b=sec(s,b,B,b_,[('violas',-12,.64),('cello',-24,.5)],(BA,CE,HO),.42,riff=en,drums=dr+mo[2:3]);s.roll('giant',b-2,8,.3,.8)
    b=sec(s,b,A,a,[('trom',-12,.66),('violas',-12,.6),('celli',-24,.6)],(BA,HO),.46,riff=en,drums=mo)
    b=sec(s,b,prog('Dm Bb F C'),"A4/2 F4/1 D4/1 | D4/1.5 F4/.5 A#4/2 | A4/1 G4/1 F4/1 C4/1 | E4/4",[('recB',0,.55)],(BA,CE,VA),.36,riff=(('harp','0.2.3.2.',.4,38,.5),),drums=(('giant','x.......',.4,.5),));s.roll('giant',b-2,8,.3,.9)
    b=sec(s,b,B,b_,[('violins',-12,.64),('violas',-12,.6),('celli',-24,.66)],(BA,TR,HO),.5,riff=en,drums=mo);b=sec(s,b,half(A),tail(a,4),[('trom',-12,.72),('celli',-24,.7),('violas',-12,.66)],(BA,CE,HO),.54,riff=en,drums=mo)
    for k,n in(('trom','D4'),('trom','A3'),('horn','D3'),('celli','D2'),('violas','F4'),('bass','D2')):s.note(k,n,b,5,.7)
    s.hit('giantM',b,.95);s.hit('bd',b,.8);s.mix(harp=1.4,giant=1.4,bobB=1.4,bobHs=2,frame=1.7,stomp=1.6,clap=1.6);return s
def halls():
    s=new('Halls of the Ancestors',66,130,206,room=Room(13,24,9,rt=2.8,wet=1.),air=5)
    A=prog('Fm Db Ab Eb Fm Db Bbm C');a="C5/1 F5/1.5 G5/.5 G#5/1 | G#5/1.5 G5/.5 F5/2 | D#5/1 G#5/1 C6/1.5 A#5/.5 | A#5/2 G5/2 | G#5/1 G5/.5 F5/.5 C5/2 | F5/1 G#5/1 C#6/1.5 C6/.5 | A#5/1 G#5/1 F5/1 C#5/1 | E5/2 C5/2"
    B=prog('Ab Eb Fm Cm Db Ab Bbm C');b_="C6/2 D#6/1 C6/1 | A#5/2 G5/2 | G#5/1 C6/1 D#6/2 | C6/1 G5/1 D#5/2 | F5/1 G#5/1 C#6/1.5 C6/.5 | C6/1 G#5/1 D#5/2 | C#5/1 F5/1 A#5/1 G#5/1 | G5/4"
    hp=(('harp','0.2.4.3.',.38,41,.5),);dr=(('giant','X.....x.',.5,.5),);mo=dr+(('bobB','x...x...',.45,.5),('frame','....x...',.45,.5))
    b=sec(s,0,A[:2],None,(),(BA,CE),.34,riff=hp);b=sec(s,b,A,a,[('cello',-24,.62)],(BA,CE,VA),.34,riff=hp);b=sec(s,b,B,b_,[('violas',-12,.6)],(BA,CE,HO),.4,riff=hp,drums=dr);b=sec(s,b,A,a,[('celli',-24,.66),('trom',-24,.58),('violas',-12,.52)],(BA,HO,VA),.46,riff=hp,drums=mo)
    b=sec(s,b,prog('Db Eb Fm Fm'),"F4/1 G#4/1 C#5/1 C5/1 | A#4/1 G4/1 D#4/1 G4/1 | F4/4 | r/4",[('cello',0,.58)],(BA,CE,VA),.36,riff=hp,drums=dr);last(s,b-3,'F2 C3 G#3 C4');s.mix(harp=1.6,giant=1.5,bobB=1.5,frame=1.5);return s
def snow():
    s=new('First Snow',64,124,207,room=Room(12,18,7,rt=2.5,wet=1.),air=3,sway=.025)
    A=prog('D A/C# Bm G D/F# G A A');a="A5/2 F#5/1 E5/1 | E5/2 C#5/2 | D5/2 F#5/1 B5/1 | B5/1 A5/1 G5/2 | A5/2 D6/1 C#6/1 | B5/2 G5/2 | F#5/1 E5/1 D5/1 B4/1 | E5/4"
    B=prog('Bm F#m G D G D/F# Em A');b_="F#5/1 B5/1 D6/2 | C#6/2 A5/2 | B5/1 A5/1 G5/1 D5/1 | F#5/4 | G5/1 B5/1 D6/1 B5/1 | A5/2 F#5/2 | G5/1 F#5/1 E5/1 D5/1 | E5/4"
    h=(('harp','0...2...3...1...',.42,38,.25),);b=sec(s,0,A[:2],riff=h);b=sec(s,b,A,a,[('cello',-12,.55)],riff=h);b=sec(s,b,B,b_,[('clarinet',-12,.5)],(BA,CE),.28,riff=h,drums=(('giant','x.......',.24,.5),));b=sec(s,b,A,a,[('violas',-12,.52),('cello',-24,.42)],(BA,CE,VA),.32,riff=h,drums=(('giant','x.......',.28,.5),))
    b=sec(s,b,prog('G A D D'),"B4/1 D5/1 G4/1 F#4/1 | E4/2 C#4/2 | D4/4 | r/4",[('cello',0,.48)],(BA,CE),.26,riff=h);last(s,b-3.4,'D2 A2 D3 F#3 A3');s.mix(harp=1.7,giant=1.6);return s
def smoke_m():
    s=new('Morning Smoke',76,140,208,air=4)
    A=prog('F C/E Dm Bb F/A Bb C C');a="C5/1 F5/1 A5/1.5 G5/.5 | G5/3 E5/1 | F5/1 A5/1 D5/1.5 C5/.5 | D5/3 r/1 | C5/1 F5/1 A5/1 C6/1 | A#5/1.5 A5/.5 F5/2 | G5/1.5 F5/.5 E5/1 F5/1 | G5/4"
    B=prog('Dm Am Bb F Gm F/A Bb C');b_="A5/2 F5/1 D5/1 | E5/1.5 C5/.5 C5/2 | D5/1 F5/1 A#5/1.5 A5/.5 | A5/3 C6/1 | A#5/1.5 A5/.5 G5/1 D5/1 | C6/1.5 A#5/.5 A5/1 F5/1 | G5/1 F5/1 D5/1 F5/1 | G5/4"
    st=(('strum',(0,1.5,2.5),.36,50,4),);bs=(('tagel','0...1.2.',.42,38,.5),);dr=(('frame','x..o..x.',.36,.5),('frameSm','....x...',.24,.5))
    b=sec(s,0,A[:2],strum=st);b=sec(s,b,A,a,[('cello',-12,.58)],strum=st,riff=bs);b=sec(s,b,B,b_,[('recT',-12,.54)],(BA,CE),.3,riff=bs,strum=st,drums=dr);b=sec(s,b,A,a,[('violas',-12,.56),('cello',-24,.48)],(BA,HO),.36,riff=bs,strum=st,drums=dr)
    b=sec(s,b,half(B),tail(b_,4),[('clarinet',-12,.5)],(BA,CE,VA),.32,riff=bs,strum=st,drums=dr[:1]);last(s,b,'F2 C3 A3 C4 F4');s.note('cello','F2',b,4,.45);s.mix(strum=.66,recT=1.2,frame=1.8,frameSm=1.7);return s
def market():
    s=new('Market Day',116,236,209,room=Room(rt=1.2,wet=.6),air=5)
    A=prog('Am G D Am Am G D Am');q="A4/.5 C5/.5 D5/.5 E5/1 D5/.5 E5/1 | G5/.5 E5/.5 D5/.5 B4/1 D5/.5 B4/1 | D5/.5 F#5/.5 A5/1 F#5/.5 E5/.5 D5/1 | E5/1.5 C5/.5 A4/2";a=q+' | '+q.replace("E5/1.5 C5/.5 A4/2","D5/.5 C5/.5 B4/1 A4/2")
    B=prog('C G Am Em C G D Am');b_="G5/1 E5/.5 G5/.5 C6/1 B5/.5 A5/.5 | B5/1 G5/.5 D5/.5 G5/2 | A5/.5 G5/.5 E5/1 C5/.5 D5/.5 E5/1 | B4/1.5 D5/.5 E5/2 | G5/1 E5/.5 G5/.5 C6/1 B5/1 | D6/.5 B5/.5 G5/1 B5/1 D5/1 | F#5/.5 A5/.5 F#5/.5 D5/.5 E5/.5 F#5/.5 G5/.5 B4/.5 | A4/4"
    tg=(('tagel','0.02.10.',.52,38,.5),);st=(('strum',(0,.5,1.5,2.5,3),.42,52,4),);dr=(('bobB','X...x...',.5,.5),('bobT','..xo.xx.',.48,.5),('bobHs','.x..x..x',.34,.5));mo=dr+(('hands','..x...x.',.38,.5),('tamb','x.x.x.x.',.2,.5),('frame','X..x....',.45,.5))
    b=sec(s,0,A[:4],riff=tg,drums=dr[:2]);b=sec(s,b,A,a,[('recT',-12,.6)],riff=tg,drums=dr);b=sec(s,b,B,b_,[('fiddle',-12,.56)],riff=tg,strum=st,drums=mo);b=sec(s,b,A,a,[('cello',-12,.6),('celloP',-12,.45)],riff=tg,strum=st,drums=mo);b=sec(s,b,B,b_,[('violas',-12,.6),('recT',-12,.42)],(BA,CE),.34,riff=tg,strum=st,drums=mo)
    b=sec(s,b,A[:4],q,[('celloP',-12,.62)],drums=dr+(('hands','..x...x.',.45,.5),));b=sec(s,b,A,a,[('recT',-12,.6),('fiddle',-12,.5)],(BA,CE),.34,riff=tg,strum=st,drums=mo);b=sec(s,b,half(A),tail(a,4),[('recT',-12,.6),('violas',-12,.56),('cello',-24,.5)],(BA,CE),.4,riff=tg,strum=st,drums=mo)
    s.hit('bobB',b,.8);s.hit('hands',b,.7);last(s,b,'A2 E3 A3 C4 E4','harp',.46,.06);s.mix(strum=.62,recT=1.25,bobB=1.6,bobT=1.9,bobHs=2,hands=1.5,frame=1.5);return s
def timber():
    s=new('Stone and Timber',98,200,210,room=Room(rt=1.5,wet=.75),air=6)
    A=prog('Em D A Em Em D A Em');a="E4/1 G4/1 A4/1 B4/1 | D5/1.5 B4/.5 A4/2 | C#5/1 A4/1 E5/1 C#5/1 | B4/4 | E5/1 D5/.5 B4/.5 G4/1 A4/1 | F#4/1.5 A4/.5 D5/2 | C#5/1 B4/.5 A4/.5 F#4/1 A4/1 | E4/4"
    B=prog('G D Em Bm C D Em Em');b_="D5/2 B4/1 G4/1 | A4/1.5 F#4/.5 A4/2 | G4/1 B4/1 E5/1 D5/1 | D5/1.5 B4/.5 F#4/2 | E4/1 G4/1 C5/1 E5/1 | F#5/1 E5/.5 D5/.5 A4/2 | B4/1 G4/1 F#4/1 D4/1 | E4/4"
    tg=(('celliS','0..20.1.',.5,36,.5),('tagel','0.0.2.1.',.44,38,.5));wk=(('giant','X...x...',.6,.5),('logL','..x...x.',.45,.5),('stomp','x...x...',.55,.5));mo=wk+(('logH','x..x..x.',.36,.5),('bobT','.xx..xx.',.42,.5),('frame','..x..xx.',.4,.5))
    b=sec(s,0,A[:4],riff=tg[1:],drums=wk);b=sec(s,b,A,a,[('cello',-12,.64)],riff=tg,drums=wk);b=sec(s,b,A,a,[('trom',-12,.62),('cello',-12,.45)],(BA,CE),.36,riff=tg,drums=mo);b=sec(s,b,B,b_,[('violas',0,.6)],(BA,CE,HO),.4,riff=tg,drums=mo)
    b=sec(s,b,A[:4],None,(),riff=(('marimba','0.2.1.2.',.4,40,.5),),drums=mo);b=sec(s,b,A,a,[('trom',-12,.68),('celli',-12,.62),('violas',0,.55)],(BA,HO),.44,riff=tg,drums=mo);b=sec(s,b,half(A),tail(a,4),[('cello',-12,.55)],riff=tg[1:],drums=wk)
    s.hit('giantM',b,.8);s.hit('stomp',b,.8);s.note('cello','E2',b,4,.55);s.mix(giant=1.5,logL=1.5,logH=1.5,stomp=1.8,bobT=1.8,frame=1.6);return s
def victory():
    s=new('Victory Fires',108,212,211,room=Room(rt=1.5,wet=.75),air=6)
    A=prog('G F C G G F C D');a="G4/.5 B4/.5 D5/1 G5/1 D5/1 | F5/1 A5/.5 G5/.5 F5/2 | E5/1 G5/1 C6/1 B5/.5 A5/.5 | B5/2 G5/2 | D6/1 B5/.5 G5/.5 D5/1 G5/1 | C6/1 A5/.5 F5/.5 A5/2 | G5/1 E5/.5 G5/.5 C6/1 A5/1 | A5/2 D5/2"
    B=prog('Em C G D Em C D G');b_="E5/1 G5/1 B5/1.5 A5/.5 | G5/1 E5/1 C6/2 | B5/1 A5/.5 G5/.5 D5/2 | F#5/1 A5/1 D6/2 | B5/1 G5/1 D6/2 | C6/1 B5/.5 A5/.5 G5/1 E5/1 | F#5/1 G5/1 A5/1 C6/1 | B5/1 G5/3"
    st=(('strum',(0,.5,1.5,2,3,3.5),.42,50,4),);tg=(('tagel','0.0210.1',.52,38,.5),);dr=(('giant','X..x..x.',.62,.5),('stomp','x...x...',.6,.5),('hands','..x...x.',.48,.5));mo=dr+(('bobT','x.xx.xxo',.45,.5),('bobHs','..xo.xx.',.38,.5),('frame','x..x..x.',.45,.5))
    b=sec(s,0,A[:4],drums=dr);b=sec(s,b,A,a,[('cello',-12,.62)],riff=tg,strum=st,drums=dr);b=sec(s,b,A,a,[('fiddle',-12,.55),('cello',-24,.52)],(BA,CE),.36,riff=tg,strum=st,drums=mo);b=sec(s,b,B,b_,[('violas',-12,.64),('celli',-24,.55)],(BA,HO),.44,riff=tg,strum=st,drums=mo)
    b=sec(s,b,half(A),tail(a,4),[('recT',-12,.6)],drums=mo);s.roll('giant',b-2,8,.4,.9);b=sec(s,b,A,a,[('trom',-24,.7),('violas',-12,.62),('fiddle',-12,.5)],(BA,CE,HO),.48,riff=tg,strum=st,drums=mo);b=sec(s,b,half(B),tail(b_,4),[('trom',-24,.72),('violas',-12,.66),('celli',-24,.6)],(BA,HO),.5,riff=tg,strum=st,drums=mo)
    for k,n in(('trom','G3'),('trom','D4'),('horn','G2'),('violas','B4'),('bass','G1')):s.note(k,n,b,4,.7)
    s.hit('giantM',b,.95);s.hit('stomp',b,.9);s.hit('hands',b,.8);s.mix(strum=.62,recT=1.25,giant=1.5,stomp=1.8,hands=1.5,bobT=1.9,bobHs=2,frame=1.6);return s
def march():
    s=new('March Out',118,232,212,room=Room(rt=1.8,wet=.8),air=8)
    A=prog('Cm Ab Eb Bb Cm Ab Fm G');a="C4/1 D#4/.5 F4/.5 G4/2 | G#4/1.5 G4/.5 D#4/2 | G4/1 A#4/1 D#5/1.5 D5/.5 | D5/2 A#4/2 | D#5/1 D5/.5 C5/.5 G4/2 | G#4/1 C5/1 D#5/1.5 D5/.5 | C5/1 G#4/1 F4/1 G#4/1 | G4/4"
    B=prog('Ab Bb Cm Cm Ab Bb Cm G');b_="C5/2 D#5/1 C5/1 | D5/2 A#4/2 | G4/1 C5/1 D#5/1.5 D5/.5 | C5/4 | C5/1 D#5/1 G#4/1 C5/1 | A#4/1 D5/1 F5/1 D5/1 | D#5/3 C5/1 | B4/4"
    en=(('celliS','00100102',.54,33,.5),('tagel','0.0.1.02',.5,38,.5));dr=(('giant','X..x..x.',.66,.5),('stomp','X...X...',.7,.5));mo=dr+(('bobB','x.xx..xx',.55,.5),('bobHs','xoxxxoxx',.42,.5),('frame','..x...x.',.55,.5),('clap','..x...x.',.42,.5))
    b=sec(s,0,prog('Cm Cm Cm Cm'),riff=en[1:],drums=dr);b=sec(s,b,A,a,[('trom',-12,.68)],(BA,CE),.4,riff=en,drums=dr+mo[2:3]);b=sec(s,b,A,a,[('trom',-12,.7),('violas',0,.58)],(BA,HO),.44,riff=en,drums=mo);b=sec(s,b,B,b_,[('violas',0,.66),('celli',-12,.6)],(BA,TR,HO),.48,riff=en,drums=mo)
    b=sec(s,b,prog('Cm Ab Fm G'),"G4/3 D#4/1 | C4/3 D#4/1 | G#4/2 F4/1 C4/1 | D4/2 B3/2",[('cello',0,.62)],(BA,CE),.38,drums=(('chest','x.x.....',.5,.5),('giant','x.....o.',.45,.5)));s.roll('giant',b-4,16,.25,.95)
    b=sec(s,b,A,a,[('trom',-12,.78),('celli',-12,.66),('violas',0,.64)],(BA,HO),.5,riff=en,drums=mo);b=sec(s,b,B,b_,[('violas',0,.72),('celli',-12,.7),('trom',-12,.62)],(BA,HO,TR),.54,riff=en,drums=mo)
    for k,n in(('trom','C4'),('trom','G3'),('horn','C3'),('celli','C2'),('bass','C2')):s.note(k,n,b,4,.75)
    s.hit('giantM',b,.95);s.hit('bd',b,.85);s.mix(giant=1.4,stomp=1.8,bobB=1.4,bobHs=2.1,frame=1.7,clap=1.6,chest=1.6);return s
def sails():
    s=new('Sails Out',276,540,213,air=5)
    A=prog('D C G D D C G A',6);a="A4/1 D5/2 E5/1 F#5/2 | G5/3 E5/2 C5/1 | D5/2 B4/1 D5/2 G5/1 | F#5/6 | A5/3 F#5/2 D5/1 | C6/3 G5/2 E5/1 | B5/2 A5/1 G5/2 D5/1 | E5/6"
    B=prog('Bm G D A G D A D',6);b_="F#5/2 B5/1 D6/3 | D6/2 B5/1 G5/3 | A5/2 D6/1 F#5/3 | E5/6 | G5/2 B5/1 D6/3 | A5/2 F#5/1 D5/3 | E5/2 G5/1 F#5/1 E5/1 C#5/1 | D5/6"
    tg=(('tagel','0.21.2',.5,38,1),);st=(('strum',(0,3,5),.42,50,6),);dr=(('frame','X..x.o',.5,1),('giant','X..o..',.5,1));mo=dr+(('bobT','x.xx.x',.42,1),('stomp','x.....',.55,1),('shU','..x..x',.28,1))
    b=sec(s,0,A[:4],riff=tg,drums=dr[:1]);b=sec(s,b,A,a,[('cello',-12,.6)],riff=tg,strum=st,drums=dr);b=sec(s,b,B,b_,[('fiddle',-12,.56)],(BA,CE),.34,riff=tg,strum=st,drums=mo);b=sec(s,b,A,a,[('violas',-12,.62),('recT',-12,.42)],(BA,CE,HO),.4,riff=tg,strum=st,drums=mo)
    b=sec(s,b,prog('Bm G D A',6),"F#4/6 | G4/3 B4/3 | A4/3 F#4/3 | E4/6",[('cello',0,.56)],(BA,CE,VA),.38,riff=(('harp','0.2.3.',.42,38,1),),drums=dr[1:]);b=sec(s,b,B,b_,[('violas',-12,.66),('fiddle',-12,.52),('celli',-24,.6)],(BA,HO),.46,riff=tg,strum=st,drums=mo);b=sec(s,b,A,a,[('recT',-12,.56),('celloP',-24,.45)],riff=tg,strum=st,drums=dr+(('hands','...x..',.4,1),));b=sec(s,b,B,b_,[('fiddle',-12,.58),('cello',-24,.55)],(BA,CE),.4,riff=tg,strum=st,drums=mo);b=sec(s,b,A,a,[('trom',-24,.62),('violas',-12,.64),('celli',-24,.6)],(BA,HO),.48,riff=tg,strum=st,drums=mo);b=sec(s,b,half(B),tail(b_,4),[('violas',-12,.62),('cello',-24,.56)],(BA,CE),.4,riff=tg,strum=st,drums=mo)
    last(s,b,'D2 A2 D3 F#3 A3','harp',.46,.4);s.note('cello','D3',b,8,.5);s.hit('giant',b,.6);s.mix(strum=.62,recT=1.25,frame=1.6,giant=1.5,bobT=1.8,stomp=1.6,harp=1.4);return s
def mammoth():
    s=new('Mammoth Trail',100,196,214,room=Room(rt=1.6,wet=.8),air=6)
    A=prog('Em D C Em Em D C Em');a="B4/2 D5/1 E5/1 | F#5/1.5 E5/.5 D5/2 | E5/1 D5/.5 B4/.5 G4/2 | B4/4 | E5/1.5 G5/.5 F#5/2 | A5/1 F#5/.5 E5/.5 D5/2 | G5/1 E5/.5 D5/.5 C5/1 D5/1 | E5/4"
    rf=(('tagel','00.20.10',.56,40,.5),);dr=(('giant','X..x..x.',.7,.5),('bobB','x..xx.x.',.5,.5));mo=dr+(('bobT','.xx.xx.x',.5,.5),('logL','..x..x..',.45,.5),('stomp','x...x...',.6,.5),('clap','..x...x.',.42,.5));hv=mo+(('bobHs','xoxx.xox',.4,.5),('frame','x..x..x.',.45,.5))
    b=sec(s,0,A[:4],drums=dr);b=sec(s,b,A,a,[('recB',-12,.62)],riff=rf,drums=mo[:4]);b=sec(s,b,A,a,[('cello',-12,.64),('recB',-12,.45)],riff=rf,drums=mo);b=sec(s,b,A[:4],None,(),riff=(('celloP','0..10.2.',.5,40,.5),),drums=hv)
    b=sec(s,b,A,a,[('trom',-12,.6),('cello',-24,.55)],(BA,),.4,riff=rf,drums=hv);b=sec(s,b,half(A),None,(),drums=hv+(('chest','x.x.x.x.',.5,.5),));b=sec(s,b,A,a,[('cello',-12,.66),('violas',-12,.6),('recB',-12,.5)],(BA,CE),.42,riff=rf,drums=hv)
    s.hit('giantM',b,.9);s.hit('stomp',b,.9);s.note('recB','E4',b,5,.45);s.mix(giant=1.4,bobB=1.5,bobT=1.9,logL=1.5,stomp=1.8,clap=1.6,bobHs=2,frame=1.6,chest=1.6);return s
def camp():
    s=new('River Camp',96,192,215,room=Room(rt=1.4,wet=.7),air=5)
    A=prog('Dm C Dm C:2 Dm:2');t="D5/1.5 E5/.5 F5/1 A5/1 | G5/1 E5/.5 C5/.5 E5/2 | D5/1.5 E5/.5 F5/.5 G5/.5 A5/1 | ~G5/1 F5/.5 E5/.5 D5/2"
    B=prog('Dm G C C:2 Dm:2');u="A5/1 A5/.5 G5/.5 F5/1 A5/1 | B5/1 A5/.5 G5/.5 D5/2 | C5/.5 E5/.5 G5/1 A5/.5 G5/.5 E5/1 | F5/.5 E5/.5 C5/1 D5/2"
    rf=(('strum','01232310',.42,50,.5),);tg=(('tagel','0..1..2.',.48,38,.5),);dr=(('frame','X..x..x.',.55,.5),('frameSm','.gxox..x',.34,.5));mo=dr+(('bobT','x.x.xx.o',.4,.5),('hands','..x...x.',.36,.5),('shU','.x.x.x.x',.26,.5))
    b=sec(s,0,A,riff=rf);b=sec(s,b,A,None,(),riff=rf+tg,drums=dr);b=sec(s,b,A,t,[('recT',-12,.58)],riff=rf+tg,drums=dr);b=sec(s,b,B,u,[('recT',-12,.6)],riff=rf+tg,drums=mo);b=sec(s,b,A,t,[('cello',-12,.6)],riff=rf+tg,drums=mo);b=sec(s,b,B,u,[('cello',-12,.6),('recT',-12,.4)],riff=rf+tg,drums=mo)
    b=sec(s,b,prog('Dm F C Dm'),"A4/1 D4/1.5 E4/.5 F4/1 | A4/1.5 G4/.5 F4/2 | E4/1 G4/1 E4/1 C4/1 | D4/4",[('recB',0,.54)],(BA,CE,VA),.32,drums=(('giant','x......o',.36,.5),))
    b=sec(s,b,A,t,[('violas',-12,.6),('recT',-12,.45)],(BA,CE),.34,riff=rf+tg,drums=mo);b=sec(s,b,B,u,[('violas',-12,.62),('cello',-24,.54)],(BA,HO),.38,riff=rf+tg,drums=mo+(('giant','X..o..x.',.5,.5),));b=sec(s,b,A,t,[('recT',-12,.6),('violas',-12,.56),('cello',-24,.54)],(BA,CE),.4,riff=rf+tg,drums=mo+(('giant','X..o..x.',.5,.5),))
    b=sec(s,b,A[2:],tail(t,2),[('recT',-12,.5)],riff=rf,drums=dr);last(s,b,'D3 A3 D4 F4','strum',.44,.08);s.mix(frame=1.7,frameSm=1.8,bobT=1.8,hands=1.5,giant=1.5,strum=.75,recT=1.25);return s
def reed():
    s=new('Reed and Rain',92,150,216,room=Room(rt=1.9,wet=.9),air=3,sway=.02)
    A=prog('Dm G Dm C Dm G Am Dm',3);a="A4/1 D5/1 E5/1 | G5/2 D5/1 | E5/1 F5/1 A5/1 | G5/3 | F5/1 E5/1 D5/1 | B4/2 D5/1 | C5/1 A4/1 C5/1 | D5/3"
    B=prog('F C G Dm F C Am Dm',3);b_="A5/2 G5/1 | E5/2 G5/1 | D5/1 G5/1 B5/1 | A5/3 | C6/1 A5/1 F5/1 | G5/1 E5/1 C5/1 | E5/1 D5/1 C5/1 | D5/3"
    w=(('mbira','0.2.1.',.42,50,.5),);h=(('harp','0...2.',.36,38,.5),);dr=(('frameS','x....o',.3,.5),('bobT','..o.x.',.3,.5))
    b=sec(s,0,A[:4],riff=w);b=sec(s,b,A,a,[('recT',-12,.52)],riff=w,drums=dr[:1]);b=sec(s,b,B,b_,[('cello',-12,.55)],riff=w+h,drums=dr);b=sec(s,b,A,a,[('recB',-12,.55)],(BA,CE),.28,riff=w+h,drums=dr);b=sec(s,b,B,b_,[('recT',-12,.55),('cello',-24,.45)],(BA,VA),.32,riff=w+h,drums=dr);b=sec(s,b,A,a,[('cello',-12,.52)],riff=w,drums=dr[:1]);b=sec(s,b,prog('G Dm',3),"B3/2 D4/1 | D4/3",[('recB',0,.42)],riff=w)
    last(s,b,'D2 A2 D3 F3');s.mix(harp=1.5,frameS=2,bobT=1.8);return s
def ashes():
    s=new('Ashes',54,106,217,room=Room(12,20,8,rt=2.6,wet=1.),air=3,sway=.03)
    A=prog('Bm G D A Bm G Em F#');a="F#5/2 D5/1 B4/1 | D5/3 C#5/.5 B4/.5 | A4/2 F#5/1 E5/1 | E5/4 | F#5/1 B5/2 A5/1 | G5/1.5 F#5/.5 D5/2 | E5/1 G5/1 F#5/1 E5/1 | F#5/2 C#5/2"
    h=(('harp','0...2...',.4,35,.5),);b=sec(s,0,A[:2],None,(),(('bass',35,.9),),.32,riff=h);b=sec(s,b,A,a,[('cello',-24,.56)],riff=h);b=sec(s,b,A,a,[('violas',-12,.52),('cello',-24,.4)],(('bass',35,.9),CE,VA),.34,riff=h,drums=(('giant','x.......',.26,.5),))
    b=sec(s,b,half(A),tail(a,4),[('cello',-12,.55)],(('bass',35,.9),CE,HO),.32,riff=h);b=sec(s,b,prog('G F# Bm'),"D4/1 E4/1 D4/1 B3/1 | C#4/2 A#3/2 | B3/4",[('recB',0,.44)],(('bass',35,.9),CE),.26,riff=h);last(s,b,'B1 F#2 B2 D3 F#3','harp',.36,.3);s.mix(harp=1.7,giant=1.8);return s
def bones():
    s=new('Old Bones',52,100,218,room=Room(12,22,9,rt=3.,wet=1.1),air=2,sway=.03)
    A=prog('Em Em/B Em B Em F C B');a="B4/2 C5/2 | B4/4 | E5/1.5 F5/.5 E5/2 | D#5/4 | B4/1 E5/1 G5/1 F5/1 | A5/1 F5/1 E5/2 | C5/2 E5/2 | B4/4"
    b=0
    for q in(0,4,40,44,80,84,88):s.note('bass','E1',q,4,.4)
    for q,n in((2,'E2 B2 G3'),(42,'E2 B2 G3'),(82,'E2 B2 G3'),(90,'E2 E3 B3')):last(s,q,n,'harp',.4,.7)
    s.beat('giant',0,24,'xg......',.34);b=sec(s,8,A,a,[('cello',-24,.55)],(BA,CE),.3);s.line('recB',b,"E4/3 F4/1 | E4/2 B3/2",.46);b=sec(s,b+8,A,a,[('violas',-12,.48),('cello',-24,.5)],(BA,CE,HO),.34);s.line('recB',b+2,"E4/2 F4/1 E4/1 B3/6",.4)
    for q in(6,46,78):s.hit('gong',q,.2)
    for q in(12,30,52,70):s.hit('tagN',q,.18)
    s.mix(harp=1.7,giant=1.8,tagN=1.2);return s
def fire():
    s=new('First Fire',60,118,219,room=Room(12,18,7,rt=2.4,wet=1.),air=3,sway=.03)
    for bar in range(1,28):
        L=.34+.18*np.sin(np.pi*bar/28);s.hit('giant',bar*4,L);s.hit('giant',bar*4+.62,L*.6)
        if bar%4!=3 and bar>5:s.hit('bobT',bar*4+2,.3);s.hit('bobT',bar*4+2.5+(bar%2)*.5,.24)
        if 12<=bar<25:s.hit('hands',bar*4+2,.28);s.hit('stomp',bar*4,.4)
    for b,n,d in((4,'D2',8),(20,'D2',8),(36,'C2',4),(40,'D2',8),(56,'D2',8),(72,'F2',4),(76,'D2',8),(92,'D2',8)):s.note('bass',n,b,d,.34)
    s.line('recB',2,"A3/3 r/1 ~D4/4",.46);s.line('recB',12,"A3/1 D4/2 F4/1 G4/1 F4/.5 D4/3.5",.52);s.line('recT',25,"A4/2 G4/.5 F4/.5 D4/1 C4/1 D4/3",.52);s.line('cello',36,"D4/1 C4/1 A3/3 r/1 C4/.5 D4/3",.55)
    s.line('recT',48,"C5/1.5 A4/.5 G4/1 A4/3 r/1 G4/.5 F4/.5 D4/4",.55);s.line('cello',62,"A3/1 D4/1.5 F4/.5 G4/1 F4/1.5 D4/.5 C4/2",.58);s.line('recT',72,"A4/1.5 F4/.5 G4/1 F4/.5 C4/.5 D4/3",.55);s.line('cello',72,"F3/4 C3/2 D3/4",.42)
    s.line('violas',80,"F4/1 A4/1.5 G4/.5 F4/1 G4/1.5 F4/.5 D4/2",.55);s.line('cello',80,"D3/4 C3/2 D3/2",.45);s.line('recB',90,"D4/1 F4/.5 G4/.5 F4/1 C4/1 D4/5",.5);s.line('recB',103,"A3/2 D4/6",.4)
    for q,n in((8,'D3 A3 D4'),(32,'C3 G3 E4'),(46,'D3 A3 F4'),(70,'F3 C4 A4'),(100,'D3 A3 D4')):last(s,q,n,'harp',.38,.5)
    s.mix(harp=1.6,giant=1.6,bobT=1.8,hands=1.7,stomp=1.7);return s
def cave():
    s=new('Cave Paintings',58,112,220,room=Room(9,26,8,rt=3.2,wet=1.15),air=3,sway=.03)
    o1="E4/3 r/1 | G4/1 A4/3 | ~E4/1.5 D4/.5 C4/2 | A3/3 r/1";o2="A4/1.5 C5/.5 A4/2 | G4/1 E4/3 | D4/1 E4/1 G4/1 E4/1 | A3/3 r/1"
    for b,t,k,v in((2,o1,'recB',.5),(18,"A3/2 C4/2 | D4/1 E4/3 | C4/1 A3/3 r/4",'cello',.52),(32,o2,'recT',.52),(48,"C4/1 D4/1 E4/2 G4/1.5 E4/.5 D4/2 C4/1 D4/.5 C4/.5 A3/2 r/4",'cello',.55),(64,o1,'recT',.54),(64,"A3/4 E3/4 A3/4 E3/4",'cello',.42),(80,o2,'violas',.52),(80,"A3/4 C4/4 G3/4 E3/4",'cello',.44),(96,"A3/2 E4/6",'recB',.42)):s.line(k,b,t,v)
    for bar in range(8,24):
        for i,n in enumerate(('A3','E4','G4','E4')):
            if bar%4!=3 or i<2:s.note('mbira',n,bar*4+i,1,.34,ring=2)
    for bar in range(2,26):s.hit('giant',bar*4,.4);s.hit('giant',bar*4+(2.5 if bar%2 else .6),.26);s.hit('bobT',bar*4+2,.24)
    for b in range(0,100,8):s.note('bass','A1' if b%16==0 else 'E1',b,7,.32)
    s.mix(giant=1.8,bobT=1.7,mbira=.9);return s
def bronze():
    s=new('Bronze Spring',80,160,221,air=4)
    A=prog('Dm C Dm/F Bb:2 Dm:2 F C/E Bb Dm');a="A4/1 D5/1.5 E5/.5 F5/1 | E5/1.5 D5/.5 C5/2 | A4/1 D5/1.5 E5/.5 G5/1 | F5/1 E5/.5 C5/.5 D5/2 | F5/1 A5/1.5 G5/.5 F5/1 | G5/1.5 F5/.5 E5/1 C5/1 | D5/1 F5/.5 E5/.5 D5/1 C5/1 | D5/4"
    B=prog('F Gm F/A Bb:2 C:2 Dm C/E Bb:2 Am:2 Dm');b_="C5/1 F5/1.5 G5/.5 A5/1 | A#5/1.5 A5/.5 G5/2 | A5/1 C6/1.5 A#5/.5 A5/1 | G5/1 F5/.5 E5/.5 F5/1 G5/1 | A5/1.5 G5/.5 F5/1 D5/1 | G5/1.5 F5/.5 E5/1 C5/1 | D5/1 E5/.5 F5/.5 E5/1 C5/1 | D5/4"
    h=(('harp','0.2.3.1.',.42,38,.5),);tg=(('tagel','0..1..2.',.42,38,.5),);dr=(('frame','x..o..x.',.42,.5),('frameSm','..x...x.',.28,.5));mo=dr+(('bobT','x.xo.x.x',.34,.5),)
    b=sec(s,0,A[:4],riff=h);b=sec(s,b,A,a,[('recT',-12,.54)],riff=h,drums=dr[:1]);b=sec(s,b,B,b_,[('cello',-12,.6)],(BA,CE),.32,riff=h+tg,drums=dr);b=sec(s,b,A,a,[('violas',-12,.56),('recT',-12,.4)],(BA,CE),.34,riff=h+tg,drums=mo);b=sec(s,b,half(B),tail(b_,4),[('cello',-12,.55)],(BA,CE,VA),.32,riff=h,drums=dr[:1]);last(s,b,'D2 A2 D3 F3 A3');s.mix(harp=1.5,frame=1.8,frameSm=1.7,bobT=1.7);return s
def omen():
    s=new('Winter Omen',56,108,222,room=Room(12,22,8,rt=2.8,wet=1.05),air=3,sway=.03)
    P=prog('Dm Dm Bb Gm');A=prog('Dm C Dm/F Bb:2 Dm:2 F C/E Bb Dm');a="A4/1 D5/1.5 E5/.5 F5/1 | E5/1.5 D5/.5 C5/2 | A4/1 D5/1.5 E5/.5 G5/1 | F5/1 E5/.5 C5/.5 D5/2 | F5/1 A5/1.5 G5/.5 F5/1 | G5/1.5 F5/.5 E5/1 C5/1 | D5/1 F5/.5 E5/.5 D5/1 C5/1 | D5/4"
    h=(('harp','0...2...',.38,38,.5),);b=sec(s,0,P,None,(),(BA,CE),.32,riff=h);b=sec(s,b,prog('Dm Dm Bb Dm'),"A3/1 D4/2 E4/1 | F4/3 E4/1 | D4/2 C4/2 | D4/4",[('cello',-12,.56)],(BA,),.3,riff=h);b=sec(s,b,A,a,[('violas',-12,.54)],(BA,CE,HO),.34,riff=h,drums=(('giant','x......g',.36,.5),))
    b=sec(s,b,prog('Gm Dm/F Bb Am'),"A#4/2 A4/1 G4/1 | A4/3 F4/1 | D4/1.5 E4/.5 F4/2 | E4/4",[('cello',0,.58)],(BA,CE,VA),.38,riff=h,drums=(('giant','x..x....',.4,.5),));b=sec(s,b,half(A),tail(a,4),[('recB',-12,.5),('cello',-24,.45)],(BA,CE),.32,riff=h,drums=(('giant','x......g',.34,.5),));last(s,b,'D2 A2 D3 F3','harp',.38,.3);s.mix(harp=1.7,giant=1.7);return s
def ford():
    s=new('Drums at the Ford',372,700,223,room=Room(rt=1.7,wet=.8),air=8)
    A=prog('Gm Gm F Gm Eb F Dm Gm',6);a="G3/3 A#3/2 C4/1 | D4/5 C4/1 | A#3/2 A3/1 F3/3 | G3/6 | A#3/3 C4/2 D#4/1 | F4/3 C4/3 | D4/2 C4/1 A#3/2 A3/1 | G3/5 r/1"
    B=prog('Cm Gm Eb D Cm Eb F D',6);b_="G4/3 D#4/2 C4/1 | D4/3 A#3/3 | G4/2 F4/1 D#4/2 A#3/1 | A3/6 | D#4/3 G4/3 | A#4/3 G4/2 D#4/1 | F4/2 G4/1 A4/3 | F#4/3 D4/3"
    en=(('tagel','0.0100',.56,38,1),('celliS','0..1.2',.54,38,1));dr=(('giant','X..x.x',.7,1),('stomp','X..x..',.6,1));mo=dr+(('bobB','x.xx.x',.55,1),('bobT','.xx.xx',.5,1),('frame','...X..',.6,1));hv=mo+(('bobHs','x.xoxx',.44,1),('clap','...x..',.45,1))
    b=sec(s,0,A[:4],drums=dr);b=sec(s,b,A[:4],None,(),riff=en,drums=mo);b=sec(s,b,A,a,[('trom',0,.66),('cello',-12,.5)],riff=en,drums=mo);b=sec(s,b,B,b_,[('violas',0,.64)],(BA,CE,HO),.42,riff=en,drums=mo);s.roll('giant',b-4,8,.35,.9,.5);b=sec(s,b,A,a,[('trom',0,.72),('celli',0,.62)],(BA,HO),.46,riff=en,drums=hv)
    b=sec(s,b,prog('Eb Cm Gm D',6),"G4/4 F4/2 | D#4/4 C4/2 | A#3/3 D4/3 | A3/6",[('cello',0,.62)],(BA,CE),.38,drums=(('chest','x.x...',.55,1),('giant','x....o',.5,1)));b=sec(s,b,A[:4],None,(),riff=en[:1],drums=hv);s.roll('giant',b-4,8,.35,.95,.5)
    c="D4/2 G3/1 A#3/3 | D4/2 C4/1 A#3/3 | A3/2 C4/1 F4/3 | D4/6 | G4/2 F4/1 D#4/3 | F4/2 D#4/1 C4/3 | D4/2 A3/1 F#3/3 | G3/5 r/1";C=prog('Gm Gm F Gm Eb F D Gm',6)
    b=sec(s,b,C,c,[('celli',0,.66),('cello',0,.5)],(BA,),.4,riff=en,drums=mo);b=sec(s,b,C,c,[('trom',0,.72),('violas',0,.6)],(BA,CE,HO),.46,riff=en,drums=hv);b=sec(s,b,B,b_,[('cello',0,.64)],(BA,CE),.4,riff=en,drums=mo);b=sec(s,b,A,a,[('celli',0,.68),('violas',0,.45)],(BA,),.42,riff=en,drums=mo);s.roll('giant',b-4,8,.35,.95,.5)
    b=sec(s,b,B,b_,[('violas',0,.7),('celli',-12,.66)],(BA,TR,HO),.5,riff=en,drums=hv);b=sec(s,b,A,a,[('trom',0,.8),('celli',0,.7),('violas',0,.6)],(BA,HO),.52,riff=en,drums=hv);b=sec(s,b,A,a,[('trom',0,.82),('celli',0,.72),('violas',12,.62)],(BA,HO,TR),.54,riff=en,drums=hv)
    for k,n in(('trom','G3'),('trom','D4'),('horn','G2'),('celli','G2'),('bass','G1')):s.note(k,n,b,10,.75)
    s.hit('giantM',b,.95);s.hit('bd',b,.85);s.hit('stomp',b,.9);s.mix(giant=1.4,stomp=1.7,bobB=1.4,bobT=1.8,bobHs=2.1,frame=1.7,clap=1.6,chest=1.6);return s
def coals():
    s=new('Banked Coals',56,112,224,room=Room(12,18,6.5,rt=2.3,wet=1.),air=2,sway=.03)
    # a second night piece: two old people humming by the fire; low lyre strokes, long gaps
    def stroke(b,ns,v=.36):last(s,b,ns,'harp',v,.22)
    for b,ns in((0,'A2 E3 A3 C4'),(8,'F2 C3 A3'),(16,'G2 D3 B3'),(24,'A2 E3 C4'),(32,'F2 C3 A3 C4'),(40,'E2 B2 G#3'),(48,'A2 E3 A3'),(56,'D3 A3 F4'),(64,'F2 C3 A3'),(72,'E2 B2 G#3'),(80,'A2 E3 C4'),(88,'F2 C3 A3'),(96,'A1 E2 A2 E3 C4')):stroke(b,ns)
    s.line('recB',4,"E4/2 C4/1 A3/1 C4/3",.46);s.line('cello',18,"D4/1.5 C4/.5 B3/2 A3/4",.52);s.line('recB',30,"A3/1 C4/1 E4/2 D4/1 C4/3",.46);s.line('cello',42,"B3/1 G#3/1 E3/2 A3/4",.5)
    s.line('cello',54,"A3/1 C4/1 D4/2 F4/1 E4/1 D4/1 C4/3",.56);s.line('violas',56,"F3/8 A3/4",.3,tag='bg');s.line('recB',68,"C4/1 D4/1 E4/2 D4/1 B3/3",.44);s.line('cello',80,"E4/2 C4/1 A3/1 C4/2 A3/4",.5);s.line('cello',94,"C3/1 B2/1 A2/6",.44)
    for b,n in((0,'A1'),(16,'G1'),(24,'A1'),(32,'F1'),(48,'A1'),(56,'D2'),(64,'F1'),(72,'E1'),(80,'A1'),(88,'F1'),(96,'A1')):s.note('bass',n,b,7,.3)
    for b in(12,36,60,84):s.hit('frame',b,.16);s.hit('bowN',b+2.6,.1)
    s.mix(harp=1.8,bass=1.5,frame=1.8,bowN=1.3);return s
ALL=dict(gate=('stand-at-the-gate',gate),embers=('low-embers',embers),river=('long-river',river),ford=('drums-at-the-ford',ford),coals=('banked-coals',coals),festival=('harvest-festival',festival),moon=('harvest-moon',moon),golden=('golden-fields',golden),wonder=('wonder-of-the-age',wonder),empire=('empire-rising',empire),halls=('halls-of-the-ancestors',halls),snow=('first-snow',snow),morning=('morning-smoke',smoke_m),market=('market-day',market),timber=('stone-and-timber',timber),victory=('victory-fires',victory),march=('march-out',march),sails=('sails-out',sails),mammoth=('mammoth-trail',mammoth),camp=('river-camp',camp),reed=('reed-and-rain',reed),ashes=('ashes',ashes),bones=('old-bones',bones),fire=('first-fire',fire),cave=('cave-paintings',cave),bronze=('bronze-spring',bronze),omen=('winter-omen',omen))
def report(k):
    i,f=ALL[k];t=time.time();s=f();end=max(b+d for _,_,b,d,_ in s.w);r,e=s.balance();n=len(s.w);ld=[m for _,m,_,_,t_ in s.w if t_=='ld'];sec=round(s.len/SR);B=s.B[-1]
    s.render(f'{sys.argv[1]}/{i}');print(k,i,sec,'s',n,'notes, last beat',end,'of',B,'| tune',min(ld),'-',max(ld),'over the rest by',r,e,'|',round(time.time()-t),'s work',peak(),'MB',flush=True)
if __name__=='__main__':
    os.makedirs(sys.argv[1],exist_ok=True);ks=sys.argv[2:] or list(ALL)
    if len(ks)==1:report(ks[0])
    else: # one process per piece, so memory goes back between them
        import subprocess
        for k in ks:subprocess.run([sys.executable,__file__,sys.argv[1],k])
