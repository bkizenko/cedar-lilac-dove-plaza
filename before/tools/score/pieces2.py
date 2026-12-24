from pieces import *
def beats(txt):return sum(float(w.split('/')[1]) for w in txt.replace('|',' ').split())
STR=[('cb',36,.4,.9),('vc',48,.3,.95),('vla',57,.08,.85),('vla',62,-.1,.8),('vln',69,-.35,.7)]
MID=STR[1:4];LOW=STR[1:3]
PAN={'pno':0,'recT':-.12,'recA':.2,'recB':-.3,'oca':.12,'fl':.1,'ob':.15,'clar':.22,'svln':-.2,'vln':-.32,'vc':.28,'horn':-.36,'tbn':.3,'harp':.3,'psal':.4,'chime':.35,'strum':-.32,'vlp':-.3,'mbira':-.35,'mar':.3,'bsn':.25,'vlnT':-.3,'vcT':.3,'vla':.05,'vcp':.3}
def band(s,b,prog,mel=None,leads=(),pad=(),pv=.36,ar=None,also=()):
    """one pass of a section. leads=[(inst,transpose,vel)], ar=(inst,vel,pattern,step,lowest), also=[(inst,text,vel)]"""
    n=sum(d for _,d in prog)
    if mel:assert beats(mel)==n,(s.name,beats(mel),n)
    for k,tr,v in leads:s.line(k,b,mel,v,tr=tr,leg=k in SUST,pan=PAN[k],send=.6)
    for k,t,v in also:s.line(k,b,t,v,leg=k in SUST,pan=PAN[k],send=.6,tag='bg')
    if pad:pads(s,prog,b,pad,pv,send=.6)
    if ar:arp(s,prog,b,ar[1],k=ar[0],pat=ar[2],step=ar[3],lo=ar[4],pan=PAN[ar[0]]*.6,send=.45)
    return b+n
def grid(s,k,b,bars,pt,v,pan=0,step=.5,send=.4,vary=0):
    L=len(pt)*step
    for i in range(int(bars)):
        for j,c in enumerate(pt):
            if c!='.' and s.r.random()>=vary:s.hit(k,b+i*L+j*step,v*{'X':1.2,'x':.85,'o':.55}[c],pan,send)
def roll(s,k,b,n,v0,v1,step=.25,pan=0):
    for j in range(n):s.hit(k,b+j*step,v0+(v1-v0)*j/n,pan,.5)
def P(t,d=4):return [(c,d) for c in t.split()]
def new(name,bpm,n,seed,g=1.4,**k):
    s=Score(bpm,n,seed,**k);s.name=name;s.ldg=g;return s
def end(s,b,notes,k='pno',v=.36):
    for i,n in enumerate(notes.split()):s.note(k,midi(n),b+i*.09,5,v*(1-.05*i),PAN[k]*.6,.6,ring=5)
FLOW=(0,3,4,5,6,5,4,3);WALTZ=(0,3,5,4,5,3);SOFT=(0,3,4,3)

def cave_paintings():
    s=new('cave',54,104,31,1.1,rt=4.2,wet=.46)
    o1="E5/3 r/1 | G5/1 A5/3 | ~E5/1.5 D5/.5 C5/2 | A4/3 r/1";o2="A5/1.5 C6/.5 A5/2 | G5/1 E5/3 | D5/1 E5/1 G5/1 E5/1 | A4/3 r/1"
    r1="A3/2 C4/2 | D4/1 E4/3 | C4/1 A3/3 r/4"
    for b,t,k,v in((2,o1,'oca',.46),(18,r1,'recB',.5),(32,o2,'oca',.5),(48,"C5/1 D5/1 E5/2 G5/1.5 E5/.5 D5/2 C5/1 D5/.5 C5/.5 A4/2 r/4",'recT',.5),(64,o1,'oca',.52),(64,"A4/4 E5/4 A4/4 E4/4",'recT',.34),(80,o2,'oca',.52),(80,"A4/4 C5/4 G4/4 E4/4",'recT',.36)):s.line(k,b,t,v,pan=PAN[k],send=.8)
    for b in range(0,96,16):
        s.note('glass',76,b,10,.2,.5,.9);s.note('glass',81,b+6,9,.17,-.5,.9)
    for bar in range(8,24):
        for i,n in enumerate(('A3','E4','G4','E4')):
            if bar%4!=3 or i<2:s.note('mbira',midi(n),bar*4+i,1,.26,-.35,.7,ring=2.5)
    for bar in range(3,25):s.hit('giant',bar*4,.3,0,.7);s.hit('giant',bar*4+2.5 if bar%2 else bar*4+.6,.2,0,.7)
    for b in(30,62,94):s.hit('bell',b,.12,.4,.9)
    s.line('recB',96,"A3/2 E4/6",.4,pan=-.3,send=.8);return s
def mammoth_trail():
    s=new('mam',98,184,32,1.5,rt=2,wet=.26)
    m="B4/2 D5/1 E5/1 | G5/1.5 E5/.5 D5/2 | E5/1 D5/.5 B4/.5 A4/2 | B4/4 | E5/1.5 G5/.5 A5/2 | B5/1 A5/.5 G5/.5 E5/2 | G5/1 E5/.5 D5/.5 B4/1 D5/1 | E5/4"
    rf="E4/.5 E4/.5 G4/.5 E4/1 D4/.5 B3/1"
    for b0,n in((8,24),(88,12),(136,12)):
        for i in range(n):s.line('recB',b0+i*4,rf,.46,pan=-.3,send=.45,tag='bg',arc=.1)
    s.line('recT',24,m,.58,pan=.1);s.line('recT',56,m,.62,pan=.1);s.line('oca',56,"B4/4 D5/4 A4/4 B4/4 E5/4 G5/4 D5/4 B4/4",.4,pan=-.1)
    s.line('oca',104,m,.55,pan=.12);s.line('recT',104,m,.55,pan=-.15);s.line('recT',144,m,.66,pan=.1);s.line('recA',144,m,.5,tr=12,pan=.3) if 0 else s.line('oca',144,m,.55,pan=.25)
    grid(s,'giant',0,22,'X..x..x.',.66,0);grid(s,'giant',96,20,'X..x..xx',.74,0)
    grid(s,'logL',4,20,'..x..x..',.4,.35);grid(s,'logH',8,20,'x.x..x.x',.3,.45,vary=.15);grid(s,'logL',96,20,'..x..x..',.44,.35);grid(s,'logH',96,20,'x.xx.x.x',.33,.45,vary=.1)
    grid(s,'clap',40,12,'..x...x.',.36,-.35);grid(s,'clap',88,22,'..x...x.',.42,-.35);grid(s,'frameL',56,8,'x..x..x.',.5,-.15);grid(s,'frameL',104,18,'x..x..x.',.56,-.15);grid(s,'shD',24,38,'x.x.x.x.',.17,.55)
    for b in(22,54,94,102,142):roll(s,'giant',b,8,.3,.75)
    s.hit('giantM',176,.8);s.line('oca',176,"B4/1 E5/5",.45,pan=.1,send=.8);return s
def reed_and_rain():
    s=new('reed',88,144,33,1.4,rt=2.8,wet=.34)
    A=P('Dm G Dm C Dm G Am Dm',3);a="A4/1 D5/1 E5/1 | G5/2 D5/1 | E5/1 F5/1 A5/1 | G5/3 | F5/1 E5/1 D5/1 | B4/2 D5/1 | C5/1 A4/1 C5/1 | D5/3"
    B=P('F C G Dm F C Am Dm',3);b_="A5/2 G5/1 | E5/2 G5/1 | D5/1 G5/1 B5/1 | A5/3 | C6/1 A5/1 F5/1 | G5/1 E5/1 C5/1 | E5/1 D5/1 C5/1 | D5/3"
    b=band(s,0,A[:4],ar=('mbira',.3,WALTZ,.5,50));w=('mbira',.32,WALTZ,.5,50);p=('pno',.27,WALTZ,.5,38)
    b=band(s,b,A,a,[('recT',0,.5)],ar=w);b=band(s,b,B,b_,[('recT',0,.54)],LOW,.28,p)
    b=band(s,b,A,a,[('fl',0,.5)],MID,.32,p,[('recT',"D4/3 G4/3 F4/3 E4/3 A4/3 G4/3 E4/3 D4/3",.4)]);b=band(s,b,B,b_,[('fl',0,.54),('recT',0,.4)],MID,.38,w,[('vc',"F3/3 G3/3 B3/3 A3/3 F3/3 E3/3 A3/3 D3/3",.4)])
    b=band(s,b,A,a,[('recT',0,.48)],LOW,.26,p);band(s,b,P('G Dm',6),"B4/2 D5/1 C5/3 D5/6",[('recT',0,.4)],ar=('mbira',.24,SOFT,1,50))
    grid(s,'frameS',36,36,'x....o',.24,.2);return s
def morning_smoke():
    s=new('morn',68,125,34,1.3,rt=3,wet=.36,rit=[(72,3,.1)])
    A=P('F C/E Dm Bb F/A Bb C C');a="C5/1 F5/1 A5/1.5 G5/.5 | G5/3 E5/1 | F5/1 A5/1 D5/1.5 C5/.5 | D5/3 r/1 | C5/1 F5/1 A5/1 C6/1 | A#5/1.5 A5/.5 F5/2 | G5/1.5 F5/.5 E5/1 F5/1 | G5/4"
    B=P('Dm Am Bb F Gm F/A Bb C');b_="A5/2 F5/1 D5/1 | E5/1.5 C5/.5 C5/2 | D5/1 F5/1 A#5/1.5 A5/.5 | A5/3 C6/1 | A#5/1.5 A5/.5 G5/1 D5/1 | C6/1.5 A#5/.5 A5/1 F5/1 | G5/1 F5/1 D5/1 F5/1 | G5/4"
    p=('pno',.26,FLOW,.5,36);b=band(s,0,A[:2],ar=p)
    b=band(s,b,A,a,[('pno',0,.44)],ar=p);b=band(s,b,B,b_,[('pno',0,.48)],MID,.34,p,[('vc',"D3/4 A3/4 A#3/4 A3/4 G3/4 A3/4 A#3/4 C4/4",.4)])
    b=band(s,b,A,a,[('svln',0,.46),('pno',12,.24)],STR,.4,p,[('horn',"A3/4 G3/4 F3/4 F3/4 A3/4 A#3/4 G3/4 C4/4",.32)])
    band(s,b,P('Bb C F')+[('F',8)],"D5/1 F5/1 A#5/1 A5/1 | G5/1.5 F5/.5 E5/1 G5/1 | F5/4 r/8",[('pno',0,.42),('fl',0,.36)],MID,.32,p);end(s,b+15,'F2 C3 A3 F4 C5');return s
def long_river():
    s=new('river',96,175,35,1.4,rt=2.8,wet=.34)
    A=P('C C/E F G Am F C/G G',3);a="E5/2 G5/1 | C6/2 G5/1 | A5/1 G5/1 F5/1 | D5/3 | C5/1 E5/1 A5/1 | A5/1 G5/1 F5/1 | E5/2 D5/1 | D5/3"
    B=P('Am Em F C Bb F G G',3);b_="E5/1 A5/1 C6/1 | B5/2 G5/1 | A5/1 C6/1 A5/1 | G5/3 | A#5/2 F5/1 | A5/2 C6/1 | B5/1 A5/1 G5/1 | D5/3"
    p=('pno',.27,WALTZ,.5,36);h=('harp',.32,WALTZ,.5,36);b=band(s,0,A[:4],ar=p)
    b=band(s,b,A,a,[('pno',0,.44)],ar=p);b=band(s,b,A,a,[('fl',0,.5)],LOW,.3,h);b=band(s,b,B,b_,[('ob',0,.46)],MID,.36,h,[('vc',"A3/3 G3/3 F3/3 E3/3 D4/3 C4/3 B3/3 G3/3",.42)])
    b=band(s,b,A,a,[('vln',0,.54),('fl',12,.32)],STR,.42,p,[('horn',"G3/3 G3/3 A3/3 B3/3 C4/3 A3/3 G3/3 B3/3",.36)]);b=band(s,b,B,b_,[('svln',0,.54)],STR,.42,p)
    b=band(s,b,A,a,[('recT',0,.48),('pno',0,.26)],LOW,.28,h);band(s,b,P('F G C C',3)+[('C',6)],"F5/1 A5/1 C6/1 | B5/2 D5/1 | C5/6 r/6",[('fl',0,.44)],MID,.3,p);end(s,b+13,'C2 G2 E3 C4 G4 E5');return s
def golden_fields():
    s=new('gold',100,180,36,1.45,rt=2,wet=.26)
    A=P('G C G D Em C D G');a="D5/.5 G5/1 A5/.5 B5/1 D5/1 | E5/.5 G5/1 E5/.5 D5/2 | B4/.5 D5/.5 G5/1 B5/1 A5/1 | A5/3 r/1 | G5/.5 B5/1 G5/.5 E5/1 G5/1 | C6/1 B5/.5 A5/.5 G5/1 E5/1 | F#5/1 A5/1 D5/1 F#5/1 | G5/4"
    B=P('C G Am D C G/B D G');b_="E5/1 G5/1 C6/1 B5/.5 A5/.5 | B5/1.5 G5/.5 D5/2 | C5/1 E5/1 A5/1 G5/1 | F#5/2 A5/2 | G5/1 E5/.5 G5/.5 C6/1 B5/1 | D6/1.5 B5/.5 G5/2 | A5/1 B5/.5 A5/.5 F#5/1 D5/1 | G5/4"
    st=('strum',.34,(0,2,3,4,3,2,4,3),.5,50);h=('harp',.34,FLOW,.5,38);b=band(s,0,A[:4],ar=st)
    b=band(s,b,A,a,[('recT',0,.52)],ar=st);b=band(s,b,B,b_,[('fl',0,.52)],LOW,.3,h,[('vcp',"C3/2 G3/2 G2/2 D3/2 A2/2 E3/2 D3/2 A2/2 C3/2 G3/2 B2/2 D3/2 D3/2 A2/2 G2/2 D3/2",.42)])
    b=band(s,b,A,a,[('fl',0,.52),('vlp',0,.4)],MID,.32,st);b=band(s,b,B,b_,[('vln',0,.56),('recT',0,.4)],STR,.42,h,[('horn',"E4/4 D4/4 C4/4 D4/4 E4/4 D4/4 F#4/4 G4/4",.36)])
    b=band(s,b,A,a,[('recT',0,.56),('fl',12,.32)],MID,.34,st);end(s,b,'G2 D3 B3 G4 D5','harp',.4)
    grid(s,'frameL',16,40,'x..x..x.',.32,-.1);grid(s,'frameSm',16,40,'..o.x..o',.26,.3,vary=.1);grid(s,'shD',48,32,'x.x.x.x.',.15,.5);grid(s,'tamb',112,16,'..x...x.',.18,.4);return s
def harvest_festival():
    s=new('harv',352,650,37,1.6,rt=1.5,wet=.22)
    A=P('D D G A D G A D',6);a="D5/2 F#5/1 A5/2 F#5/1 | A5/1 B5/1 A5/1 F#5/2 D5/1 | G5/2 B5/1 B5/1 A5/1 G5/1 | E5/2 C#5/1 A4/3 | D5/2 F#5/1 A5/2 F#5/1 | G5/1 A5/1 B5/1 D6/2 B5/1 | A5/1 G5/1 F#5/1 E5/2 C#5/1 | D5/5 r/1"
    B=P('Bm G D A Bm G A D',6);b_="B5/2 B5/1 D6/2 B5/1 | B5/1 A5/1 G5/1 D5/3 | F#5/1 G5/1 A5/1 D6/2 A5/1 | C#6/2 B5/1 A5/3 | B5/2 B5/1 D6/2 B5/1 | B5/1 C#6/1 D6/1 B5/2 G5/1 | A5/1 B5/1 A5/1 G5/1 F#5/1 E5/1 | D5/5 r/1"
    C=P('D C G D D C G D',6);c="F#5/3 A5/2 F#5/1 | E5/3 G5/2 E5/1 | D5/1 G5/1 B5/1 B5/2 G5/1 | A5/6 | F#5/2 A5/1 D6/2 A5/1 | G5/1 E5/1 C5/1 E5/3 | B4/1 D5/1 G5/1 F#5/2 E5/1 | D5/5 r/1"
    st=('strum',.38,(0,3,4,2,3,4),1,50);pz=[('vcp',38+4,.3,1.1),('vlp',62,-.2,.7),('vlp',66,-.3,.7)]
    b=band(s,0,A[:4],ar=st);L=[(A,a,['recT'],0),(A,a,['recT','vlp'],0),(B,b_,['svln'],1),(B,b_,['svln','recT'],1),(C,c,['ob','clar'],1),(C,c,['fl','svln'],2),(A,a,['recT','svln'],2),(B,b_,['fl','svln'],2),(C,c,['pno'],3),(C,c,['recT','pno'],3),(A,a,['recT','svln','fl'],2),(A,a,['vln','recT','fl'],2),(B,b_,['vln','svln','fl'],2)]
    for prog,m,ks,lev in L:
        b0=b;b=band(s,b,prog,m,[(k,0,(.6 if i==0 else .42)) for i,k in enumerate(ks)],ar=st if lev!=3 else ('harp',.36,(0,3,4,2,3,4),1,38))
        if lev>=1:
            for i,(ch,d) in enumerate(prog):
                t,bs=chord(ch)
                for q,o in((0,0),(3,7)):s.note('vcp',38+(bs+o-2)%12,b0+i*6+q,2,.52,.3,.35,ring=.8)
        if lev==2:pads(s,prog,b0,MID,.32,send=.5)
        grid(s,'frameL',b0,8,'X..x.x',.5 if lev else .34,-.1,1);
        if lev!=3:grid(s,'tamb',b0,8,'x..x..' if lev<2 else 'xoxxox',.22,.4,1)
        if lev>=1:grid(s,'clap',b0,8,'...x..',.42,-.3,1)
        if lev==2:grid(s,'giant',b0,8,'x....o',.45,0,1);grid(s,'darbHi',b0,8,'.ox.ox',.3,-.45,1)
        roll(s,'frameS',b-3,3,.25,.45,1,.2)
    s.hit('giantM',b,.6);s.hit('clap',b,.5);s.hit('tamb',b,.35,.4);end(s,b,'D2 A2 D3 F#3','harp',.45);s.line('svln',b,"D5/5",.5,pan=-.2);s.line('recT',b,"A5/5",.4);return s
def harvest_moon():
    s=new('hmoon',72,125,38,1.35,rt=3,wet=.36,rit=[(72,3,.12)])
    A=P('G D/F# Em C G/B C Am D');a="B4/1 D5/1 G5/1.5 F#5/.5 | F#5/2 A5/1 D5/1 | E5/1 G5/1 B5/1.5 A5/.5 | G5/3 E5/1 | D5/1 G5/1 B5/1 D6/1 | C6/1.5 B5/.5 G5/2 | A5/1 B5/.5 C6/.5 A5/1 E5/1 | F#5/3 D5/1"
    B=P('Em Bm C G Am G/B C D');b_="G5/1 B5/1 E6/1.5 D6/.5 | D6/2 B5/2 | C6/1 B5/.5 A5/.5 G5/1 E5/1 | D5/3 D5/1 | E5/1 A5/1 C6/1 B5/1 | B5/1.5 A5/.5 G5/2 | E5/1 G5/1 A5/1 C6/1 | A5/4"
    p=('pno',.27,FLOW,.5,38);b=band(s,0,A[:2],ar=p);b=band(s,b,A,a,[('svln',0,.5)],ar=p);b=band(s,b,B,b_,[('svln',0,.54)],MID,.36,p,[('vc',"E3/4 F#3/4 G3/4 B3/4 C4/4 B3/4 G3/4 F#3/4",.42)])
    b=band(s,b,A,a,[('pno',0,.44),('recT',0,.4)],STR,.38,('harp',.3,FLOW,.5,38),[('horn',"D4/4 D4/4 B3/4 C4/4 D4/4 E4/4 C4/4 A3/4",.34)])
    band(s,b,P('C D G')+[('G',8)],"E5/1 G5/1 C6/1 B5/1 | A5/1.5 G5/.5 F#5/1 A5/1 | G5/6 r/6",[('svln',0,.48)],MID,.32,p);end(s,b+15,'G2 D3 B3 G4 B4');return s
def first_snow():
    s=new('snow',62,122,39,1.3,rt=3.8,wet=.42)
    A=P('D A/C# Bm G D/F# G A A');a="A5/2 F#5/1 E5/1 | E5/2 C#5/2 | D5/2 F#5/1 B5/1 | A5/4 | A5/2 D6/1 C#6/1 | B5/2 G5/2 | F#5/1 E5/1 D5/1 B4/1 | E5/4"
    B=P('Bm F#m G D G D/F# Em A');b_="F#5/1 B5/1 D6/2 | C#6/2 A5/2 | B5/1 A5/1 G5/1 D5/1 | F#5/4 | G5/1 B5/1 D6/1 B5/1 | A5/2 F#5/2 | G5/1 F#5/1 E5/1 D5/1 | E5/4"
    p=('pno',.24,SOFT,1,38);p2=('pno',.23,FLOW,.5,38);b=band(s,0,A[:2],ar=p);b=band(s,b,A,a,[('pno',0,.40),('chime',0,.3)],ar=p)
    b=band(s,b,B,b_,[('clar',0,.42)],MID,.32,p2);b=band(s,b,A,a,[('vln',0,.46),('chime',12,.2)],STR,.36,p2,[('vc',"F#3/4 E3/4 D3/4 G3/4 A3/4 B3/4 A3/4 C#4/4",.4)])
    band(s,b,P('G A D D'),"B4/1 D5/1 G5/1 F#5/1 | E5/2 C#5/2 | D5/6 r/2",[('pno',0,.36),('chime',0,.26)],MID,.28,p);end(s,b+13,'D2 A2 F#3 D4 A4');return s
def old_bones():
    s=new('bones',50,96,40,1.5,rt=4.5,wet=.48,bright=4000)
    A=P('Em C Em B Em F C B');a="B4/2 C5/2 | B4/4 | E5/1.5 F5/.5 E5/2 | D#5/4 | B4/1 E5/1 G5/1 F5/1 | E5/4 | C5/2 A#4/2 | B4/4"
    T=[('cb',34,.4,.9),('vcT',45,.3,.6),('vcT',52,.1,.5),('vlnT',64,-.35,.4)]
    for b in(0,8,40,48,80,88):s.note('pno',28,b,6,.34,.1,.8,ring=5);s.note('pno',40,b+.05,6,.26,.1,.8,ring=5);s.note('pno',77 if b%16 else 76,b+3,3,.2,.4,.9,ring=4)
    for b in(0,30,62,84):s.hit('cymB',b,.16,.4,.9);
    for b in(6,46,78):s.hit('gongS',b,.16,-.4,.9)
    band(s,0,P('E5 E5'),pad=T[:2],pv=.3);band(s,8,A,a,[('psal',12,.4)],T,.34);band(s,40,P('Em F','' and 4 or 4),pad=T,pv=.36);s.line('recB',40,"E4/3 F4/1 E4/2 B3/2",.44,pan=-.3,send=.8)
    band(s,48,A,a,[('svln',0,.48)],T,.42);s.line('psal',50,"r/6 B5/4 r/4 F#5/4 r/6 E5/4 r/2",.3,pan=.45,send=.9,tag='bg')
    band(s,80,P('Em C Em'),"E5/2 F5/1 E5/1 | G5/1 E5/3 | E5/4",[('oca',0,.4)],T[:3],.3)
    for b in range(8,88,4):s.hit('giant',b,.24,0,.8);s.hit('giant',b+.7,.15,0,.8)
    return s
def market_day():
    s=new('mkt',114,218,41,1.6,rt=1.5,wet=.2)
    A=P('Am G D Am')*2;a="A4/.5 C5/.5 D5/.5 E5/1 D5/.5 E5/1 | G5/.5 E5/.5 D5/.5 B4/1 D5/.5 B4/1 | D5/.5 F#5/.5 A5/1 F#5/.5 E5/.5 D5/1 | E5/1.5 C5/.5 A4/2";a=a+" | "+a.replace("E5/1.5 C5/.5 A4/2","C5/.5 B4/.5 G4/1 A4/2")
    B=P('C G Am Em C G D Am');b_="G5/1 E5/.5 G5/.5 C6/1 B5/.5 A5/.5 | B5/1 G5/.5 D5/.5 G5/2 | A5/.5 G5/.5 E5/1 C5/.5 D5/.5 E5/1 | B4/1.5 D5/.5 E5/2 | G5/1 E5/.5 G5/.5 C6/1 B5/1 | D6/.5 B5/.5 G5/1 B5/1 D5/1 | F#5/.5 A5/.5 F#5/.5 D5/.5 E5/.5 F#5/.5 G5/.5 B4/.5 | A4/4"
    st=('strum',.4,(0,3,2,4,0,3,4,2),.5,50);bass="A2/1.5 A2/.5 E3/1 G2/1 | G2/1.5 G2/.5 D3/1 B2/1 | D3/1.5 D3/.5 A2/1 F#2/1 | A2/1.5 E3/.5 A2/2"
    bb="C3/2 G2/2 G2/2 D3/2 A2/2 E3/2 E2/2 B2/2 C3/2 G2/2 G2/2 D3/2 D3/2 F#2/2 A2/4"
    b=band(s,0,A[:4],ar=st);b=band(s,b,A,a,[('recT',0,.56)],ar=st,also=[('vcp',bass+' | '+bass,.5)]);b=band(s,b,B,b_,[('svln',0,.54)],ar=st,also=[('vcp',bb,.5)])
    b=band(s,b,A,a,[('ob',0,.52),('vlp',0,.42)],ar=st,also=[('vcp',bass+' | '+bass,.5)]);b=band(s,b,B,b_,[('fl',0,.54),('svln',0,.4)],MID,.3,st,[('vcp',bb,.52)])
    s.line('strum',b,a.split(' | ',4)[0]+' | '+a.split(' | ')[1],.5,leg=False,pan=-.2);b+=8
    b=band(s,b,A,a,[('recT',0,.58),('svln',0,.44)],LOW,.3,st,[('vcp',bass+' | '+bass,.54)]);b=band(s,b,A,a,[('recT',0,.6),('vln',0,.44),('fl',12,.3)],MID,.34,st,[('vcp',bass+' | '+bass,.54)]);end(s,b,'A2 E3 A3 C4 E4','harp',.4);s.hit('darbLo',b,.6,-.3)
    grid(s,'darbLo',16,46,'X...x...',.5,-.35);grid(s,'darbHi',16,46,'..xo.xx.',.34,-.45,vary=.08);grid(s,'tamb',48,38,'x.x.x.x.',.17,.4);grid(s,'frameL',80,29,'x..x....',.38,.1);grid(s,'clap',80,16,'..x...x.',.28,.3);return s
def stone_and_timber():
    s=new('stone',94,168,42,1.5,rt=2,wet=.26)
    A=P('Em D A Em Em D A Em');a="E4/1 G4/1 A4/1 B4/1 | D5/1.5 B4/.5 A4/2 | C#5/1 A4/1 E5/1 C#5/1 | B4/4 | E5/1 D5/.5 B4/.5 G4/1 A4/1 | F#4/1.5 A4/.5 D5/2 | C#5/1 B4/.5 A4/.5 F#4/1 A4/1 | E4/4"
    B=P('G D Em Bm C D Em Em');b_="D5/2 B4/1 G4/1 | A4/1.5 F#4/.5 A4/2 | G4/1 B4/1 E5/1 D5/1 | D5/1.5 B4/.5 F#4/2 | E4/1 G4/1 C5/1 E5/1 | F#5/1 E5/.5 D5/.5 A4/2 | B4/1 G4/1 F#4/1 D4/1 | E4/4"
    o=('vcp',.46,(0,2,3,2,0,3,2,3),.5,40);m=('mar',.34,(3,4,5,4,3,5,4,5),.5,52);b=band(s,0,A[:4],ar=o)
    b=band(s,b,A,a,[('clar',0,.52)],ar=o);b=band(s,b,A,a,[('horn',0,.56)],LOW,.34,o);b=band(s,b,B,b_,[('vla',0,.56),('fl',12,.42)],MID,.34,m,[('vcp',"G2/2 D3/2 D3/2 A2/2 E3/2 B2/2 B2/2 F#2/2 C3/2 G2/2 D3/2 A2/2 E3/2 B2/2 E2/4",.48)])
    b=band(s,b,A,a,[('horn',0,.6),('vln',12,.5)],STR,.44,o);b=band(s,b,A[4:],a.split(' | ',4)[4],[('recT',12,.48)],ar=m);s.note('horn',52,b,5,.4,-.35);s.note('vc',40,b,5,.4,.3);s.hit('giantM',b,.6)
    grid(s,'giant',16,36,'X...x...',.5);grid(s,'logL',0,40,'..x...x.',.36,.35);grid(s,'logH',16,36,'x..x..x.',.26,.45);grid(s,'frameL',48,28,'..x..xx.',.36,-.3);return s
def sails_out():
    s=new('sails',282,374,43,1.5,rt=2.6,wet=.3)
    A=P('D C G D D C G A',6);a="A4/1 D5/2 E5/1 F#5/2 | G5/3 E5/2 C5/1 | D5/2 B4/1 D5/2 G5/1 | F#5/6 | A5/3 F#5/2 D5/1 | C6/3 G5/2 E5/1 | B5/2 A5/1 G5/2 D5/1 | E5/6"
    B=P('Bm G D A G D C D',6);b_="F#5/2 B5/1 D6/3 | D6/2 B5/1 G5/3 | A5/2 D6/1 F#5/3 | E5/6 | G5/2 B5/1 D6/3 | A5/2 F#5/1 D5/3 | C6/2 B5/1 A5/1 G5/1 E5/1 | D5/6"
    h=('harp',.36,(0,3,4,5,4,3),1,38);p=('pno',.3,(0,3,4,5,4,3),1,38);b=band(s,0,A[:4],ar=h);b=band(s,b,A,a,[('fl',0,.5)],LOW,.3,h);b=band(s,b,B,b_,[('svln',0,.54)],LOW,.32,p);b=band(s,b,A,a,[('horn',-12,.56),('ob',0,.4)],MID,.38,p)
    b=band(s,b,B,b_,[('vln',0,.6)],STR,.46,h,[('horn',"D4/6 D4/6 F#4/6 E4/6 D4/6 F#4/6 E4/6 D4/6",.42),('vc',"B2/3 F#3/3 G3/6 D3/3 A3/3 C#4/6 B3/6 A3/6 G3/6 F#3/6",.44)])
    b=band(s,b,A[:4],a.split(' | ',4)[0]+' | '+' | '.join(a.split(' | ')[1:4]),[('recT',0,.46)],ar=h);b=band(s,b,A,a,[('vln',0,.62),('horn',-12,.56),('fl',12,.36)],STR,.5,p);b=band(s,b,B,b_,[('vln',0,.68),('horn',-12,.6),('fl',0,.4)],STR,.54,h,[('tbn',"B2/6 G2/6 D3/6 A2/6 G2/6 D3/6 C3/6 D3/6",.44)])
    b=band(s,b,B[4:],' | '.join(b_.split(' | ')[4:]),[('vln',0,.66),('horn',-12,.6)],STR,.52,p);pads(s,[('D',14)],b,STR,.5);s.line('horn',b,"A4/12",.5,pan=-.35);end(s,b,'D2 A2 F#3 D4 A4')
    grid(s,'frameL',72,24,'x..x.o',.38,-.1,1);grid(s,'giant',168,8,'x..x..',.42,0,1);grid(s,'giant',240,20,'X..x.x',.5,0,1);grid(s,'shD',120,16,'x..x..',.15,.5,1);grid(s,'shD',240,20,'x..x..',.15,.5,1)
    for q in(168,240,288,360):s.hit('cymS',q,.3,.2,.6)
    return s
def eighths(s,k,prog,b,pt,v,lo,pan=0,ring=.35,send=.3):
    for ch,d in prog:
        t,bs=chord(ch);r=lo+(bs-lo)%12;f=[x for x in t if x!=bs%12];tr=[r,r+(f[-1]-bs)%12,r+12,r+12+(f[0]-bs)%12]
        for i in range(int(d*2)):
            c=pt[i%len(pt)]
            if c!='.':s.note(k,tr[int(c)],b+i*.5,.45,v*(1.25 if i%8 in(0,3,6) else .8),pan,send,ring=ring)
        b+=d
def march_out():
    s=new('march',116,197,44,2.2,rt=2,wet=.25)
    A=P('Cm Ab Eb Bb Cm Ab Fm G');a="C4/1 D#4/.5 F4/.5 G4/2 | G#4/1.5 G4/.5 D#4/2 | G4/1 A#4/1 D#5/1.5 D5/.5 | D5/2 A#4/2 | D#5/1 D5/.5 C5/.5 G4/2 | G#4/1 C5/1 D#5/1.5 D5/.5 | C5/1 G#4/1 F4/1 G#4/1 | G4/4"
    B=P('Ab Bb Cm Cm Ab Bb C C');b_="C6/2 D#6/1 C6/1 | D6/2 A#5/2 | G5/1 C6/1 D#6/1.5 D6/.5 | C6/4 | C6/1 D#6/1 G#5/1 C6/1 | A#5/1 D6/1 F6/1 D6/1 | E6/4 | G5/4"
    def eng(pr,b,v,p=True):
        eighths(s,'vcs',pr,b,'00100102',v,36,.35);
        if p:eighths(s,'pno',pr,b,'0.1.2.1.',v*.75,36,0,.6);eighths(s,'vlas',pr,b,'22322323',v*.7,43,.05,.3)
    eng(P('Cm Cm Cm Cm'),0,.44,False);b=16;eng(A,b,.5);b=band(s,b,A,a,[('horn',0,.62)]);eng(A,b,.54);b=band(s,b,A,a,[('horn',0,.68),('vln',12,.56)],LOW,.4,also=[('tbn',"C3/4 G#2/4 D#3/4 A#2/4 C3/4 G#2/4 F3/4 G2/4",.5)])
    eng(B,b,.52);b=band(s,b,B,b_,[('vln',0,.66)],STR,.5,also=[('horn',"D#4/4 F4/4 G4/4 G4/4 D#4/4 F4/4 G4/4 E4/4",.52)])
    pads(s,P('Cm Ab Fm G'),b,MID,.36);s.line('svln',b,"G5/3 D#5/1 C5/3 D#5/1 G#5/2 F5/1 C5/1 D5/2 B4/2",.52,pan=-.2);eighths(s,'pno',P('Cm Ab Fm G'),b,'01232123',.34,48,0,.9);b+=16
    eng(A,b,.58);b=band(s,b,A,a,[('horn',0,.72),('vln',12,.62),('fl',24,.34)],STR,.46,also=[('tbn',"C3/4 G#2/4 D#3/4 A#2/4 C3/4 G#2/4 F3/4 G2/4",.56)]);eng(B,b,.58);b=band(s,b,B,b_,[('vln',0,.74),('horn',-12,.64)],STR,.56,also=[('tbn',"G#2/4 A#2/4 C3/4 C3/4 G#2/4 A#2/4 C3/8",.58)])
    s.hit('bd',b,.9);s.hit('giantM',b,.9);s.note('horn',60,b,3,.6,-.3);s.note('vc',48,b,3,.6,.3);s.note('tbn',48,b,3,.55,.3)
    grid(s,'giant',0,8,'X..x..x.',.6);grid(s,'giantM',32-16,20,'X.......',.72);grid(s,'giant',32,20,'...x..xx',.6);grid(s,'giantM',128,16,'X...X...',.78);grid(s,'giant',128,16,'..xx.xxx',.6);grid(s,'frameL',16,24,'..x...x.',.5,.35);grid(s,'frameL',128,16,'..X...X.',.58,.35);grid(s,'darbHi',48,16,'x.xxx.xx',.36,-.45);grid(s,'darbHi',128,16,'x.xxx.xx',.4,-.45);grid(s,'clap',128,16,'..x...x.',.36,-.2)
    for q in(14,46,78,126,158):roll(s,'giant',q,8,.35,.85)
    for q in(48,80,128,160):s.hit('cymS',q,.42,.2,.6);s.hit('bd',q,.8)
    s.hit('cymC4',128-7.5,.3,.2,.6);return s
def hold_the_wall():
    s=new('hold',132,214,45,2.2,rt=2.2,wet=.27)
    A=P('Gm Gm Eb D Gm Cm D Gm');a="D5/3 D#5/1 | D5/2 A#4/2 | G5/2 A#5/1 G5/1 | F#5/4 | G5/1 A5/1 A#5/1 D6/1 | D#6/1.5 D6/.5 C6/2 | A5/1 C6/1 A5/1 F#5/1 | G5/4"
    B=P('Eb F Gm Gm Eb F D D');b_="A#5/2 G5/1 D#5/1 | A5/2 F5/1 C5/1 | D5/1 G5/1 A#5/1 A5/1 | G5/4 | G5/1 A#5/1 D#6/2 | F6/1 D#6/1 C6/1 A5/1 | D6/4 | F#5/4"
    T=[('vcT',43,.3,.8),('vcT',50,.1,.7),('vlnT',62,-.3,.6)]
    pads(s,P('Gm Gm Gm D'),0,T,.36);eighths(s,'pno',P('Gm Gm Gm D'),0,'01232132',.42,43,0,.6);b=16
    def eng(pr,b,v):eighths(s,'pno',pr,b,'01232132',v*.85,43,0,.6);eighths(s,'vcs',pr,b,'0..0..0.',v*1.1,31+5,.35);
    eng(A,b,.5);b=band(s,b,A,a,[('svln',0,.58)],T,.38);eng(A,b,.54);eighths(s,'vlns',A,b,'22322322',.38,55,-.35,.3);b=band(s,b,A,a,[('vln',0,.66),('horn',-12,.58)],LOW,.42,also=[('tbn',"G2/8 D#3/4 D3/4 G2/4 C3/4 D3/4 G2/4",.54)])
    eng(B,b,.54);b=band(s,b,B,b_,[('vln',0,.66)],STR,.48,also=[('horn',"G4/4 F4/4 D4/4 D4/4 D#4/4 F4/4 F#4/8",.54)])
    pads(s,P('Gm Eb Cm D'),b,T,.4);s.line('vc',b,"D4/3 C4/1 A#3/4 D#4/2 D4/1 C4/1 D4/4",.6,pan=.25);s.hit('gong',b,.35,-.3,.7);grid(s,'giant',b,4,'x.x.....',.4);b+=16
    eng(A,b,.58);eighths(s,'vlns',A,b,'22322322',.42,55,-.35,.3);b=band(s,b,A,a,[('vln',0,.72),('horn',-12,.64)],STR,.46,also=[('tbn',"G2/8 D#3/4 D3/4 G2/4 C3/4 D3/4 G2/4",.58)]);eng(B,b,.6);b=band(s,b,B,b_,[('vln',0,.76),('horn',-12,.66)],STR,.56,also=[('tbn',"D#3/4 F3/4 G2/8 D#3/4 F3/4 D3/8",.6)])
    eng(P('Gm Gm Eb D'),b,.6);pads(s,P('Gm Gm Eb D'),b,STR,.56);s.line('horn',b,"G4/4 D4/4 D#4/4 F#4/4",.7,pan=-.35);s.line('vln',b,"D6/4 A#5/4 G5/4 A5/4",.68,pan=-.3);b+=16;pads(s,[('G5',6)],b,STR[:3],.6);s.hit('bd',b,.9);s.hit('giantM',b,.9);s.note('pno',31,b,5,.6,ring=5);s.note('pno',43,b,5,.55,ring=5)
    grid(s,'giant',16,8,'X.....x.',.56);grid(s,'giantM',48,16,'X..x..x.',.68);grid(s,'giantM',128,20,'X..X..X.',.74);grid(s,'giant',48,16,'.xx.xx.x',.4,.2);grid(s,'giant',128,20,'.xx.xx.x',.5,.2);grid(s,'darbHi',48,16,'xoxxoxxo',.32,-.45);grid(s,'darbHi',128,20,'xoxxoxxo',.38,-.45);grid(s,'frameL',48,16,'....X...',.6,.35);grid(s,'frameL',128,20,'....X...',.66,.35)
    for q in(46,78,126,158,190):roll(s,'giant',q,8,.4,.9)
    for q in(48,80,128,160,192,208):s.hit('cymS',q,.42,.2,.6);s.hit('bd',q,.8)
    return s
def ashes():
    s=new('ash',52,104,46,1.3,rt=3.8,wet=.42,rit=[(72,3,.12)])
    A=P('Bm G D A Bm G Em F#');a="F#5/2 D5/1 B4/1 | D5/3 C#5/.5 B4/.5 | A4/2 F#5/1 E5/1 | E5/4 | F#5/1 B5/2 A5/1 | G5/1.5 F#5/.5 D5/2 | E5/1 G5/1 F#5/1 E5/1 | F#5/4"
    p=('pno',.27,SOFT,1,35);p2=('pno',.25,FLOW,.5,35);b=band(s,0,A[:2],ar=p);b=band(s,b,A,a,[('pno',0,.42)],ar=p);b=band(s,b,A,a,[('svln',0,.5)],MID,.36,p2,[('vc',"B2/4 D3/4 F#3/4 C#3/4 D3/4 D3/4 G3/4 A#3/4",.4)])
    b=band(s,b,A[4:],' | '.join(a.split(' | ')[4:]),[('vc',-12,.54),('vln',0,.36)],STR,.4,p2);band(s,b,P('G F# Bm'),"D5/1 E5/1 D5/1 B4/1 | C#5/2 A#4/2 | B4/4",[('pno',0,.36)],LOW,.28,p);end(s,b+12,'B1 F#2 D3 B3 F#4',v=.3);return s
def victory_fires():
    s=new('vic',104,184,47,1.6,rt=1.9,wet=.26)
    A=P('G F C G G F C D');a="G4/.5 B4/.5 D5/1 G5/1 D5/1 | F5/1 A5/.5 G5/.5 F5/2 | E5/1 G5/1 C6/1 B5/.5 A5/.5 | B5/2 G5/2 | D6/1 B5/.5 G5/.5 D5/1 G5/1 | C6/1 A5/.5 F5/.5 A5/2 | G5/1 E5/.5 G5/.5 C6/1 A5/1 | A5/2 D5/2"
    B=P('Em C G D Em C D G');b_="E5/1 G5/1 B5/1.5 A5/.5 | G5/1 E5/1 C6/2 | B5/1 A5/.5 G5/.5 D5/2 | F#5/1 A5/1 D6/2 | B5/1 G5/1 E6/1.5 D6/.5 | C6/1 B5/.5 A5/.5 G5/1 E5/1 | F#5/1 G5/1 A5/1 C6/1 | B5/1 G5/3"
    st=('strum',.38,(0,3,4,2,3,4,2,3),.5,50);h=('harp',.38,FLOW,.5,38);b=band(s,0,A[:4],ar=st);b=band(s,b,A,a,[('recT',0,.56)],ar=st);b=band(s,b,A,a,[('svln',0,.54),('recT',0,.42)],LOW,.36,st)
    b=band(s,b,B,b_,[('vln',0,.62),('horn',-12,.52)],STR,.46,h);b=band(s,b,A,a,[('horn',-12,.64),('vln',0,.58),('fl',12,.36)],STR,.48,st,[('tbn',"G2/4 F3/4 C3/4 G2/4 G2/4 F3/4 C3/4 D3/4",.48)]);b=band(s,b,B,b_,[('vln',0,.7),('horn',-12,.62),('fl',0,.4)],STR,.54,h,[('tbn',"E3/4 C3/4 G2/4 D3/4 E3/4 C3/4 D3/4 G2/4",.52)]);pads(s,[('G',7)],b,STR,.56);end(s,b,'G2 D3 G3 B3','harp',.5);s.hit('bd',b,.85);s.hit('cymS',b,.4)
    grid(s,'giant',0,20,'X..x..x.',.5);grid(s,'giant',80,24,'X..xx.x.',.62);grid(s,'clap',16,40,'..x...x.',.38,-.3);grid(s,'tamb',48,32,'x.x.x.x.',.2,.4);grid(s,'frameL',16,40,'x..x..x.',.44,-.1);grid(s,'darbHi',48,32,'..xo.xx.',.32,-.45)
    for q in(46,78,110,142):roll(s,'giant',q,8,.3,.75)
    for q in(80,112,144):s.hit('cymS',q,.36,.2)
    return s
def halls_of_the_ancestors():
    s=new('halls',64,125,48,1.4,rt=3.6,wet=.4,rit=[(72,3,.1)])
    A=P('Fm Db Ab Eb Fm Db Bbm C');a="C5/1 F5/1.5 G5/.5 G#5/1 | G#5/1.5 G5/.5 F5/2 | D#5/1 G#5/1 C6/1.5 A#5/.5 | A#5/2 G5/2 | G#5/1 G5/.5 F5/.5 C5/2 | F5/1 G#5/1 C#6/1.5 C6/.5 | A#5/1 G#5/1 F5/1 C#5/1 | E5/2 C5/2"
    B=P('Ab Eb Fm Cm Db Ab Bbm C');b_="C6/2 D#6/1 C6/1 | A#5/2 G5/2 | G#5/1 C6/1 F6/1.5 D#6/.5 | C6/1 G5/1 D#5/2 | F5/1 G#5/1 C#6/1.5 C6/.5 | C6/1 G#5/1 D#5/2 | C#5/1 F5/1 A#5/1 G#5/1 | G5/4"
    p=('pno',.3,FLOW,.5,36);b=band(s,0,A[:2],ar=p);b=band(s,b,A,a,[('vc',-12,.56)],LOW[:1],.24,p);b=band(s,b,B,b_,[('svln',0,.54)],MID,.4,p,[('horn',"D#4/4 D#4/4 C4/4 G3/4 F4/4 D#4/4 C#4/4 E4/4",.4)])
    b=band(s,b,A,a,[('vln',0,.66),('horn',-12,.58)],STR,.52,p,[('tbn',"F3/4 C#3/4 G#2/4 D#3/4 F3/4 C#3/4 A#2/4 C3/4",.46)]);band(s,b,P('Db Eb Fm')+[('Fm',8)],"F5/1 G#5/1 C#6/1 C6/1 | A#5/1 G5/1 D#5/1 G5/1 | F5/8 r/4",[('vln',0,.6),('horn',-12,.52)],STR,.46,p);end(s,b+16,'F1 F2 C3 G#3 F4')
    grid(s,'giant',40,16,'x.....o.',.36);grid(s,'giantM',72,11,'X.....x.',.5);s.hit('gong',72,.35,-.3,.7);s.hit('cymS',72,.3);s.hit('gong',104,.3,-.3,.7);return s
def wonder_of_the_age():
    s=new('wond',80,168,49,1.45,rt=3,wet=.34,rit=[(40,3,.08),(136,3,.12)],bright=6500)
    A=P('Bb F/A Gm Eb Bb/D Eb F F');a="D5/1 F5/1 A#5/1.5 C6/.5 | C6/2 A5/1 F5/1 | D6/1.5 C6/.5 A#5/1 G5/1 | G5/1 A#5/1 D#5/2 | F5/1 A#5/1 D6/1 F6/1 | D#6/1.5 D6/.5 C6/1 A#5/1 | C6/1 D6/.5 C6/.5 A5/1 F5/1 | C6/4"
    B=P('Gm Dm Eb Bb Cm Bb/D Eb F');b_="D6/1.5 C6/.5 A#5/1 G5/1 | A5/2 F5/2 | G5/1 A#5/1 D#6/1.5 D6/.5 | D6/2 A#5/2 | C6/1 D#6/1 G5/1 C6/1 | D6/1 A#5/1 F5/2 | G5/1 A#5/1 C6/1 D#6/1 | C6/4"
    p=('pno',.32,FLOW,.5,34);h=('harp',.4,FLOW,.5,36);b=band(s,0,A[:2],ar=p);b=band(s,b,A,a,[('pno',0,.44),('clar',0,.36)],MID,.32,p);b=band(s,b,B,b_,[('fl',0,.5),('ob',0,.38)],MID,.4,h,[('vc',"G3/4 A3/4 A#3/4 F3/4 G3/4 F3/4 G3/4 A3/4",.42)])
    b=band(s,b,A,a,[('vln',0,.68),('horn',-12,.6)],STR,.54,h,[('tbn',"A#2/4 A2/4 G2/4 D#3/4 D3/4 D#3/4 F3/8",.48)]);b=band(s,b,B,b_,[('horn',-12,.66),('vln',0,.6)],STR,.54,p,[('tbn',"G2/4 D3/4 D#3/4 A#2/4 C3/4 D3/4 D#3/4 F3/4",.5)])
    b=band(s,b,P('Eb F Eb F'),"G5/1 A#5/1 D#6/1 D6/1 | C6/1 A5/1 F5/1 C6/1 | A#5/1 D#6/1 G5/1 A#5/1 | A5/1 C6/1 D#6/1 F6/1",[('vln',0,.74),('horn',-12,.68)],STR,.58,h);pads(s,[('Bb',14)],b,STR,.62);s.line('vln',b,"D6/12",.7,pan=-.3);s.line('horn',b,"F4/12",.64,pan=-.35);s.line('tbn',b,"A#2/12",.56,pan=.3);end(s,b,'Bb1 F2 D3 Bb3 F4',v=.5)
    grid(s,'giant',72,24,'X..x..x.',.5);grid(s,'frameL',72,24,'..x...x.',.36,-.3)
    for q in(72,104,136,b):s.hit('bd',q,.8);s.hit('cymS',q,.38,.2)
    s.hit('cymC4',72-5.2,.3,.2);s.hit('cymC4',b-5.2,.36,.2);roll(s,'giant',b-2,8,.35,.8);return s
def night_watch():
    s=new('night',58,116,50,1.3,rt=3.8,wet=.42)
    A=P('Am F C G Am F Dm E');a="E5/2 C5/1 A4/1 | C5/3 A4/1 | G4/1 E5/2 D5/1 | D5/4 | E5/1 A5/2 G5/1 | A5/1 F5/1 C5/2 | D5/1 F5/1 E5/1 D5/1 | E5/4"
    p=('pno',.25,SOFT,1,38);p2=('pno',.23,FLOW,.5,38);b=band(s,0,A[:2],ar=p);b=band(s,b,A,a,[('pno',0,.4)],ar=p);b=band(s,b,A,a,[('recT',0,.44)],LOW,.28,p2);b=band(s,b,A[4:],' | '.join(a.split(' | ')[4:]),[('vc',-12,.5)],MID,.32,p2);b=band(s,b,A[4:6]+A[2:4],"E5/1 A5/2 G5/1 | A5/1 F5/1 C5/2 | G4/1 E5/2 D5/1 | D5/4",[('pno',0,.38),('recT',0,.32)],MID,.28,p2)
    band(s,b-0,P('F E Am'),"C5/1 D5/1 C5/1 A4/1 | B4/2 G#4/2 | A4/4",[('pno',0,.32)],LOW,.24,p);end(s,b+12,'A1 E2 C3 A3 E4',v=.28)
    for q in(4,24,44,64,84):s.note('glass',76,q,9,.15,.5,.9)
    return s
NEW=[cave_paintings,mammoth_trail,reed_and_rain,morning_smoke,long_river,golden_fields,harvest_festival,harvest_moon,first_snow,old_bones,market_day,stone_and_timber,sails_out,march_out,hold_the_wall,ashes,victory_fires,halls_of_the_ancestors,wonder_of_the_age,night_watch]
if __name__=='__main__':
    for f in NEW:
        if len(sys.argv)>1 and f.__name__ not in sys.argv[1:]:continue
        s=f();s.render('out/'+f.__name__);n=int(s.len/SR);g={}
        for (k,t),a in s.en.items():g.setdefault(t,np.zeros(n//12));g[t]+=a[:n//12*12].reshape(-1,12).sum(1)
        l,q=g.get('ld'),g.get('bg');last=max(b+d for _,_,b,d in s.log)
        print(f'{f.__name__:24}{n:4}s {len(s.log):5} notes lastbeat {last:.0f}/{s.B[-1]:.0f} lead:',[int(round(10*np.log10((x+1e-9)/(y+1e-9)))) if x>1e-6 else '--' for x,y in zip(l,q)],flush=True)
