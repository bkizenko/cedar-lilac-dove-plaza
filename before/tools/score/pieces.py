from sampler import *
import sys
# ---- THE HEARTH THEME (original). A = home, B = lift
A1="A4/1 D5/1.5 E5/.5 F5/1 | E5/1.5 D5/.5 C5/2 |";A2="A4/1 D5/1.5 E5/.5 G5/1 | F5/1 E5/.5 C5/.5 D5/2 |"
A3="F5/1 A5/1.5 G5/.5 F5/1 | G5/1.5 F5/.5 E5/1 C5/1 |";A4="D5/1 F5/.5 E5/.5 D5/1 C5/1 | D5/4 |"
AC=[('Dm',4),('C',4),('Dm/F',4),('Bb',2),('Dm',2),('F',4),('C/E',4),('Bb',4),('Dm',4)]
B1="C5/1 F5/1.5 G5/.5 A5/1 | A#5/1.5 A5/.5 G5/2 |";B2="A5/1 C6/1.5 A#5/.5 A5/1 | G5/1 F5/.5 E5/.5 F5/1 G5/1 |"
B3="A5/1.5 G5/.5 F5/1 D5/1 | G5/1.5 F5/.5 E5/1 C5/1 |";B4="D5/1 E5/.5 F5/.5 E5/1 C5/1 | D5/4 |"
BC=[('F',4),('Gm',4),('F/A',4),('Bb',2),('C',2),('Dm',4),('C/E',4),('Bb',2),('Am',2),('Dm',4)]

def first_fire():
    s=Score(58,112,3,rit=[(56,4,.12)],rt=3.4,wet=.42)
    # heartbeat drum: two soft strokes, breathing in and out
    for bar in range(2,27):
        b=bar*4;L=.34+.16*np.sin(np.pi*bar/27)
        s.hit('giant',b,L,-.1,.6);
        if bar%4!=3:s.hit('giant',b+.62,L*.6,-.1,.6)
        if bar>=12 and bar<24:
            s.hit('logL',b+2,.30,.35,.5);s.hit('logH',b+2.5+(bar%2)*.5,.24,.45,.5)
            if bar%2:s.hit('logH',b+3.5,.2,.45,.5)
        if 16<=bar<24:
            s.hit('clap',b+2,.26,-.35,.6);s.hit('shD',b+1,.16,.2,.4);s.hit('shU',b+3,.13,.2,.4)
    # low breath: bass recorder on the tonic, long rests between
    for b,n,d in((8,'D4',6),(24,'D4',5),(38,'C4',4),(42,'D4',6),(56,'D4',7),(72,'F4',4),(76,'D4',6),(90,'C4',4),(94,'D4',8)):s.note('recB',midi(n),b,d,.36,-.3,.7)
    o=dict(pan=.12,send=.75)
    s.line('oca',1,"A4/3 r/1 ~D5/3",.42,**o)
    s.line('oca',12,"A4/1 D5/2 F5/1 G5/1 F5/.5 D5/3.5",.5,**o)
    s.line('oca',25,"A4/1 D5/2 F5/.5 G5/.5 ~A5/3 G5/.5 F5/.5 D5/3",.55,**o)
    s.line('recT',38,"D5/1 C5/1 A4/3 r/1 C5/.5 D5/3",.5,pan=-.2,send=.7)
    s.line('oca',49,"C6/1.5 A5/.5 G5/1 A5/3 r/1 G5/.5 F5/.5 D5/4",.55,**o)
    s.line('recT',64,"A4/1 D5/1.5 F5/.5 G5/1 F5/1.5 D5/.5 C5/2",.55,pan=-.2,send=.7)
    s.line('oca',72,"A4/1 D5/1.5 F5/.5 A5/1 G5/1 F5/.5 C5/.5 D5/2",.58,**o)
    s.line('recT',80,"F5/1 A5/1.5 G5/.5 F5/1 G5/1.5 F5/.5 D5/2",.55,pan=-.2,send=.7)
    s.line('oca',80,"D5/4 C5/4",.36,**o)
    s.line('oca',88,"D5/1 F5/.5 G5/.5 F5/1 C5/1 D5/5",.5,**o)
    s.line('oca',101,"A4/2 D5/6",.36,**o)
    return s

def river_camp():
    s=Score(94,176,5,rt=1.7,wet=.24);s.ldg=1.65
    # plucked riff, D dorian, 3+3+2 feel (Age-of-Empires-style drive, own riff)
    r1="D3/.5 A3/.5 D4/.5 E4/.5 F4/.5 E4/.5 C4/.5 A3/.5";r2="C3/.5 G3/.5 C4/.5 E4/.5 G4/.5 E4/.5 C4/.5 G3/.5"
    r3="D3/.5 A3/.5 D4/.5 F4/.5 G4/.5 F4/.5 D4/.5 C4/.5";r4="G3/.5 D4/.5 G4/.5 A4/.5 B4/.5 A4/.5 G4/.5 D4/.5"
    for bar in range(42):
        if bar in(22,23):continue
        s.line('strum',bar*4,[r1,r1,r2,r3,r1,r4,r2,r3][bar%8],.40 if bar>3 else .32,tag='bg',leg=False,pan=-.32,send=.3,ring=.8,arc=.1)
    for bar in range(4,42):
        b=bar*4
        if bar in(22,23):s.hit('frameL',b,.4,0,.4);continue
        s.hit('frameL',b,.55,0,.35);s.hit('frameL',b+1.5,.40,0,.35);s.hit('frameL',b+3,.44,0,.35)
        for q,v in((.5,.16),(1,.3),(2,.34),(2.5,.18),(3.5,.26)):s.hit('frameSm',b+q,v,.35,.3)
        if bar>=8:
            for q in range(4):s.hit('shD',b+q,.17,.5,.2);s.hit('shU',b+q+.5,.11,.5,.2)
        if bar%8==7:
            for j,q in enumerate((2,2.5,3,3.25,3.5,3.75)):s.hit('darbHi',b+q,.22+.04*j,-.4,.3)
        if bar>=24:s.hit('clap',b+2,.24,-.1,.4);s.hit('darbLo',b+2.5,.26,-.4,.3)
    t="D5/1.5 E5/.5 F5/1 A5/1 | G5/1 E5/.5 C5/.5 E5/2 | D5/1.5 E5/.5 F5/.5 G5/.5 A5/1 | ~G5/1 F5/.5 E5/.5 D5/2 |"
    u="A5/1 A5/.5 G5/.5 F5/1 A5/1 | B5/1 A5/.5 G5/.5 D5/2 | C5/.5 E5/.5 G5/1 A5/.5 G5/.5 E5/1 | F5/.5 E5/.5 C5/1 D5/2 |"
    s.line('recT',32,t,.52,pan=.15,send=.45);s.line('recT',48,u,.56,pan=.15,send=.45)
    s.line('harp',64,"D5/3 A4/1 C5/3 G4/1 D5/3 F4/1 E5/2 D5/2",.42,leg=False,pan=.3,send=.5)
    pads(s,[('Dm',8),('C',4),('Dm',4)],64,[('recB',57,-.2,.9),('recT',65,.1,.7)],.38,send=.6)
    s.line('recT',88,"A4/1 D5/1.5 E5/.5 F5/1 E5/1.5 D5/.5 C5/2",.5,pan=.1,send=.7)  # hearth theme, exposed
    s.line('recT',96,t,.56,pan=.15,send=.45);s.line('oca',96,t,.38,tr=0,pan=-.15,send=.5)
    s.line('recT',112,u,.6,pan=.15,send=.45);s.line('harp',112,u,.36,leg=False,pan=.35,send=.4)
    pads(s,[('Dm',4),('G',4),('C',4),('Dm',4)]*2,112,[('recB',57,-.25,1)],.36,send=.5)
    s.line('recT',128,t,.58,pan=.15,send=.45);s.line('recA',128,"F5/4 E5/4 F5/4 E5/2 D5/2",.42,pan=-.2,send=.5)
    s.line('recT',144,u,.62,pan=.15,send=.45);s.line('harp',144,u,.4,leg=False,pan=.35,send=.4)
    s.note('harp',38,168,6,.5,ring=4);s.note('strum',50,168,6,.4,-.3,ring=4);s.note('recT',74,168,5,.4,.15);s.hit('frameL',168,.5)
    return s

def arp(s,prog,b,v,k='harp',pat=(0,2,3,4,5,4,3,2),step=.5,lo=38,pan=.25,send=.5):
    for name,d in prog:
        tones,bass=chord(name);ps=sorted(p for p in range(lo,lo+45) if p%12 in tones);bs=[p for p in range(lo,lo+12) if p%12==bass][0]
        ps=[bs]+[p for p in ps if p>bs+4]
        for i in range(int(d/step)):
            j=pat[i%len(pat)];s.note(k,ps[min(j,len(ps)-1)],b+i*step,step,v*(1.15 if i%8==0 else .85),pan=pan,send=send,ring=1.8)
        b+=d

def bronze_spring():
    s=Score(74,148,7,rit=[(16,3,.1),(80,4,.14)],rt=2.5,wet=.3);s.ldg=1.45
    arp(s,[('Dm',4),('C',4),('Bb',4),('Dm',4)],0,.42)
    arp(s,AC,16,.42);arp(s,BC,48,.46);
    arp(s,[('Dm',8),('Bb',4),('C',4)],80,.36,pat=(0,3,5,4),step=1)
    arp(s,AC,96,.45);arp(s,[('Bb',4),('C',4),('Dm',8)],128,.38,pat=(0,2,4,5),step=1)
    s.line('recT',16,A1+A2+A3+A4,.52,pan=-.12,send=.6)
    low=[('vc',45,.3,1),('vla',57,.15,.7),('vla',62,-.1,.6)]
    pads(s,AC,16,low[:1],.30,send=.6);pads(s,BC,48,low,.40,send=.6)
    s.line('fl',48,B1+B2,.50,pan=.1,send=.6);s.line('recT',64,B3+B4,.55,pan=-.12,send=.6)
    s.line('psal',50,"r/2 F5/4 E5/4 r/2 D5/2 C5/2",.34,pan=.45,send=.8)
    s.line('psal',80,"A5/3 G5/1 F5/3 E5/1 D5/3 F5/1 E5/3 G5/1",.42,pan=.3,send=.85)
    pads(s,[('Dm',8),('Bb',4),('C',4)],80,low,.34,send=.7)
    s.line('fl',96,A1+A2+A3+A4,.55,pan=.1,send=.6);s.line('recT',96,"F4/4 G4/4 A4/4 F4/2 A4/2 C5/4 G4/4 F4/4 F4/4",.42,pan=-.25,send=.6)
    pads(s,AC,96,[('cb',38,.35,.8)]+low,.42,send=.6)
    s.line('recT',128,"D5/1 F5/.5 E5/.5 D5/1 C5/1 E5/1 G5/1.5 F5/.5 E5/1 D5/7",.48,pan=-.12,send=.7)
    pads(s,[('Bb',4),('C',4),('Dm',8)],128,low,.34,send=.7)
    for bar in list(range(12,20))+list(range(24,32)):
        b=bar*4;s.hit('frameL',b,.32,-.2,.5);s.hit('frameSm',b+2,.2,.3,.5);s.hit('frameL',b+2.5,.22,-.2,.5)
        if bar%2:s.hit('frameSm',b+3.5,.16,.3,.5)
    s.note('harp',38,142,5,.4,ring=5);s.note('harp',50,142.1,5,.35,ring=5);s.note('harp',62,142.2,5,.32,ring=5);s.note('harp',69,142.3,5,.3,ring=5)
    return s

def winter_omen():
    s=Score(54,100,11,rit=[(48,4,.15)],rt=4.0,wet=.42,bright=4200);s.ldg=1.4
    P=[('Dm',8),('Bb',4),('Gm',4)]
    st=[('cb',38,.3,.9),('vc',50,.25,.8),('vla',57,.05,.8),('vla',62,-.2,.7)]
    pads(s,P+[('Dm',4),('Am',4),('Bb',4),('Dm',4)],0,st[1:3]+st[3:],.26,send=.8)
    for b,n in((0,'D5'),(3,'A5'),(8,'F5'),(11,'D5'),(16,'D5'),(19,'E5'),(24,'F5'),(27,'A5'),(40,'A5'),(48,'D5'),(52,'C6'),(60,'A5'),(84,'D5'),(87,'A5'),(92,'D5')):s.note('chime',midi(n),b,3,.36,.35,.9,ring=5)
    s.line('vc',16,"A3/1 D4/2 E4/1 F4/3 E4/1 D4/2 C4/2 D4/4",.50,pan=.2,send=.65)
    prog=[('Dm',4),('C',4),('Dm/F',4),('Bb',2),('Dm',2),('F',4),('C/E',4),('Bb',4),('Dm',4)]
    pads(s,prog,32,st,.36,send=.75)
    s.line('svln',32,A1+A2+A3+A4,.50,pan=-.25,send=.75)
    arp(s,prog,32,.28,pat=(0,3,4,3),step=1,send=.8)
    pads(s,[('Gm',4),('Dm/F',4),('Bb',4),('Am',4)],64,st+[('vln',69,-.35,.6)],.42,send=.75)
    s.line('vln',64,"A#5/2 A5/1 G5/1 A5/3 F5/1 D5/1.5 E5/.5 F5/2 E5/4",.48,pan=-.3,send=.75)
    s.line('vc',80,"A3/1 D4/2 E4/1 F4/2 E4/1 C4/1 D4/8",.46,pan=.2,send=.7)
    pads(s,[('Dm',4),('Bb',2),('Am',2),('Dm',10)],80,st,.28,send=.8)
    s.note('harp',38,88,8,.36,ring=6);s.note('harp',50,88.2,8,.3,ring=6)
    return s

def smoke_on_the_ridge():
    s=Score(104,192,13,rt=2.0,wet=.24);s.ldg=1.75
    o1=("D2",1,0,0,1,0,0,1,0);
    seq=['D2']*4+['Bb1','C2','D2','D2'];up={'D2':('A2','F2'),'Bb1':('F2','D2'),'C2':('G2','E2'),'G1':('D2','Bb1'),'A1':('E2','C#2')}
    def ost(bar,root,v):
        q,w=up[root];pt=[root,root,q,root,root,q,root,w]
        for i,n in enumerate(pt):
            a=v*(1.25 if i in(0,3,6) else .72);m=midi(n)
            s.note('vcs',m+12 if m<36 else m,bar*4+i*.5,.45,a,.35,.35,ring=.35,layer=.3+.45*a);
            if v>.45:s.note('vlas',m+24 if m<36 else m+12,bar*4+i*.5,.45,a*.75,.05,.35,ring=.3,layer=.3+.4*a)
    pads(s,[('D5',16),('D5',16),('D5',16)],0,[('cb',38,.35,1),('vc',50,.3,.8)],.40,send=.6)
    for bar in range(2,44):
        if 24<=bar<28:continue
        ost(bar,(seq if bar<36 else ['G1','G1','D2','D2','Bb1','C2','A1','A1'])[bar%8],.46 if bar<12 else .54)
    for bar in range(0,45):
        b=bar*4;e=.58 if bar<12 else .72
        if 24<=bar<28:
            s.hit('giant',b,.4,0,.6);s.hit('giant',b+.7,.25,0,.6);continue
        if 1:s.hit('giantM' if bar>=12 else 'giant',b,e,0,.5)
        if bar>=2:s.hit('giant',b+1.5,e*.7,0,.5);s.hit('giant',b+3,e*.8,0,.5)
        if bar>=8:
            for q,v,k in((.5,.2,'darbT'),(1,.3,'darbHi'),(2,.42,'darbLo'),(2.5,.22,'darbT'),(3.5,.34,'darbHi')):s.hit(k,b+q,v*(1.2 if bar>=12 else .9),-.45,.35)
        if bar>=12:s.hit('frameL',b+2,.5,.4,.4)
        if bar%8==7 and bar>7:
            for j in range(8):s.hit('giant',b+2+j*.25,.3+.05*j,.1,.5)
        if bar in(11,27,35):s.hit('cymC4',b+4-4*104/60*.95,.30,.2,.6)
        if bar in(12,28,36,44):s.hit('bd',b,.85,0,.6);s.hit('cymS',b,.35,.2,.6)
    kw=dict(pan=-.35,send=.6)
    s.line('horn',32,"D4/3 E4/1 F4/4 E4/3 D4/1 A3/4",.52,**kw)
    h="A3/2 D4/3 E4/1 F4/2 | E4/3 D4/1 C4/4 | A3/2 D4/3 E4/1 G4/2 | F4/2 E4/1 C4/1 D4/4 |"
    s.line('horn',48,h,.68,**kw);s.line('tbn',48,"D3/8 C3/8 D3/8 A#2/4 D3/4",.5,pan=.3,send=.5)
    s.line('horn',80,"A3/3 F4/1 E4/4 D4/3 C#4/1 A3/4",.6,**kw)
    pads(s,[('Dm',4),('Bb',4),('Gm',4),('A',4)],96,[('cb',38,.35,1),('vc',50,.3,.9),('vla',57,0,.8),('vln',69,-.35,.8)],.44,send=.7)
    s.line('svln',96,"A5/3 G5/1 F5/3 D5/1 A#5/2 A5/1 G5/1 E5/2 C#5/2",.5,pan=-.2,send=.75)
    s.line('horn',112,h,.75,**kw);s.line('vln',112,h,.6,tr=12,pan=-.35,send=.55);s.line('tbn',112,"D3/4 F3/4 C3/4 E3/4 D3/4 F3/4 A#2/4 D3/4",.6,pan=.3,send=.5)
    pads(s,[('Gm',8),('Dm',8),('Bb',4),('C',4),('A',8)],144,[('tbn',46,.3,1),('horn',55,-.35,1),('vln',67,-.35,.9),('vln',74,-.3,.8)],.47,send=.6)
    s.line('vln',144,"D6/4 A#5/2 G5/2 A5/4 F5/4 D6/3 C6/1 E6/3 D6/1 C#6/8",.6,pan=-.3,send=.6)
    pads(s,[('D5',6)],176,[('tbn',38,.3,1),('horn',50,-.3,1),('vc',50,.3,1),('vln',69,-.3,.7)],.62,send=.7)
    return s

def empire_rising():
    s=Score(76,184,17,rit=[(32,3,.1),(96,4,.14),(160,3,.1)],rt=2.9,wet=.32,bright=6500);s.ldg=1.4
    full=[('cb',38,.4,.95),('vc',50,.3,.95),('vla',57,.08,.85),('vla',62,-.08,.8),('vln',69,-.35,.7)]
    # dawn: harp + strings, solo oboe has the first half of the theme
    arp(s,[('Dm',4),('C',4),('Bb',4),('Dm',4)]+AC[4:],0,.40)
    pads(s,[('Dm',4),('C',4),('Bb',4),('Dm',4)]+AC[4:],0,full[1:4],.30,send=.7)
    s.line('ob',16,A3+A4,.46,pan=.1,send=.65)
    # theme A: horn, answered by flute
    pads(s,AC,32,full,.42,send=.6);arp(s,AC,32,.40)
    s.line('horn',32,A1+A2,.58,tr=-12,pan=-.35,send=.65);s.line('fl',48,A3+A4,.55,pan=.05,send=.6);s.line('clar',48,"A4/4 G4/4 F4/4 F4/4",.42,pan=.2,send=.6)
    # theme B: violins soar, horns inner line
    pads(s,BC,64,full,.52,send=.6);arp(s,BC,64,.42)
    s.line('vln',64,B1+B2+B3+B4,.68,pan=-.32,send=.6);s.line('horn',64,"A3/4 A#3/4 C4/4 D4/2 E4/2 F4/4 E4/4 D4/2 C4/2 D4/4",.46,pan=-.4,send=.6)
    s.line('vc',80,"D4/2 F4/2 E4/2 G4/2 F4/2 E4/2 D4/4",.5,pan=.3,send=.6)
    # quiet memory of the first era: ocarina, frame drum
    s.line('oca',97,"A4/1 D5/2 F5/1 G5/1 F5/.5 D5/4.5",.46,pan=.1,send=.85)
    pads(s,[('Dm',8),('Bb',4),('C',4)],96,full[1:4],.28,send=.8);s.hit('giant',96,.34);s.hit('giant',96.6,.22);s.hit('giant',104,.34);s.hit('giant',104.6,.22)
    s.line('psal',106,"F5/2 G5/4",.34,pan=.4,send=.85)
    # finale: A then B, tutti
    s.hit('cymC4',112-4*76/60*.97,.3,.2,.6)
    pads(s,AC+BC[:4]+[('Bb',2),('C',2),('Dm',4),('Bb',4),('C',4),('D',10)],112,full,.60,send=.6);arp(s,AC+BC[:4],112,.44)
    s.line('vln',112,A1+A2+A3+A4,.70,pan=-.32,send=.6);s.line('horn',112,A1+A2+A3+A4,.62,tr=-12,pan=-.38,send=.6);s.line('fl',112,A1+A2+A3+A4,.45,tr=12,pan=.05,send=.6)
    s.line('tbn',112,"D3/4 C3/4 F3/4 A#2/2 D3/2 F3/4 E3/4 A#2/4 D3/4",.48,pan=.3,send=.5)
    s.line('vln',144,B1+B2,.76,pan=-.32,send=.6);s.line('horn',144,B1+B2,.64,tr=-12,pan=-.38,send=.6)
    s.line('vln',160,"F5/1 G5/1 G5/1 E5/1 | A5/1.5 G5/.5 F5/2 | D5/1 F5/1 A#5/1.5 A5/.5 | G5/1 A5/1 C6/1 E5/1 | F#5/10",.74,pan=-.32,send=.6)
    s.line('horn',160,"D4/2 E4/2 F4/4 F4/4 G4/4 A4/10",.62,pan=-.38,send=.65)
    s.line('tbn',144,"F3/4 G3/4 A3/4 A#3/2 C4/2 A#2/2 C3/2 D3/4 A#2/4 C3/4 D3/10",.52,pan=.3,send=.5)
    for bar in range(16,24):s.hit('giant',bar*4,.36,.1,.5);s.hit('frameL',bar*4+2.5,.28,-.2,.5)
    for bar in range(28,43):
        b=bar*4;s.hit('bd',b,.62,0,.5);s.hit('giant',b+1.5,.38,.1,.5);s.hit('giant',b+3,.44,.1,.5);s.hit('frameL',b+2,.4,-.25,.4)
        if bar%4==3:
            for j in range(4):s.hit('giant',b+3+j*.25,.34+.06*j,.1,.5)
    for b in(112,144,174):s.hit('cymS',b,.4,.2,.6)
    s.hit('cymC4',144-4*76/60*.97,.34,.2,.6);s.hit('cymC4',174-4*76/60*.97,.34,.2,.6);s.hit('bd',174,.8,0,.6)
    return s
ALL=[first_fire,river_camp,bronze_spring,winter_omen,smoke_on_the_ridge,empire_rising]
if __name__=='__main__':
    for f in ALL:
        if len(sys.argv)>1 and f.__name__ not in sys.argv[1:]:continue
        s=f();s.render('out/'+f.__name__);print(f.__name__,round(s.len/SR),'s',len(s.log),'notes',flush=True)
