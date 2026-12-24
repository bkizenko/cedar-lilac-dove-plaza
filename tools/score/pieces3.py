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
    s.note('bass','D2',b,8,.36);s.note('celli','A2',b,8,.3);s.hit('giant',b,.45);s.mix(strum=.8,tagel=1.1,recT=1.1,giant=1.5,frame=1.6,frameSm=1.6,clap=1.5,stomp=1.5,bobT=1.6,shU=1.4);return s
ALL=dict(gate=('stand-at-the-gate',gate),embers=('low-embers',embers),river=('long-river',river))
def report(k):
    i,f=ALL[k];t=time.time();s=f();end=max(b+d for _,_,b,d,_ in s.w);r,e=s.balance();n=len(s.w);ld=[m for _,m,_,_,t_ in s.w if t_=='ld'];sec=round(s.len/SR);B=s.B[-1]
    s.render(f'{sys.argv[1]}/{i}');print(k,i,sec,'s',n,'notes, last beat',end,'of',B,'| tune',min(ld),'-',max(ld),'over the rest by',r,e,'|',round(time.time()-t),'s work',peak(),'MB',flush=True)
if __name__=='__main__':
    os.makedirs(sys.argv[1],exist_ok=True);ks=sys.argv[2:] or list(ALL)
    if len(ks)==1:report(ks[0])
    else: # one process per piece, so memory goes back between them
        import subprocess
        for k in ks:subprocess.run([sys.executable,__file__,sys.argv[1],k],check=True)
