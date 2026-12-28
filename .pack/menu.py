# Menu theme of Captain of Knowledge. Written for this game, every sound is computed here. 24 bars, 104 bpm, loops.
import numpy as np, subprocess, wave
SR=44100; BPM=104; B=60/BPM; BARS=24; N=int(round(BARS*4*B*SR)); rng=np.random.default_rng(7)
f=lambda m:440*2**((m-69)/12)
dry=np.zeros((2,N)); wet=np.zeros((2,N))
def put(x,beat,vol,pan=0.,rev=.25,hum=.006):
    i=int((beat*B+rng.uniform(0,hum))*SR)%N; l,r=np.cos((pan+1)*np.pi/4),np.sin((pan+1)*np.pi/4)
    for off in range(0,len(x),N):
        s=x[off:off+N]; idx=(np.arange(len(s))+i)%N
        for c,g in ((0,l),(1,r)):
            dry[c,idx]+=s*vol*g; wet[c,idx]+=s*vol*g*rev
def oud(m,dur,bright=.5):
    # plucked string, two courses slightly apart, short wooden body
    out=0
    for d in (-.0012,.0013):
        F=f(m)*(1+d); P=SR/F; n=int(P); fr=P-n; L=int(SR*min(2.2,dur+.9)); ex=rng.uniform(-1,1,n+2)
        for _ in range(int(3-2*bright)+1): ex=(ex+np.roll(ex,1))/2
        pos=int(n*.18); ex=ex-np.roll(ex,pos)
        y=np.zeros(L); y[:n+2]=ex; g=.9955 if m<60 else .993
        for a in range(n+2,L,n-1):
            b=min(a+n-1,L); k=np.arange(a,b); y[k]=g*((1-fr)*.5*(y[k-n]+y[k-n-1])+fr*.5*(y[k-n-1]+y[k-n-2]))
        out=out+y
    t=np.arange(len(out))/SR; e=np.where(t<dur,1,np.exp(-(t-dur)*9)); out=out*e
    return out/np.max(np.abs(out))
def bass(m,dur):
    t=np.arange(int(SR*(dur+.15)))/SR; F=f(m); x=np.sin(2*np.pi*F*t)+.35*np.sin(4*np.pi*F*t)*np.exp(-t*5)+.12*np.sin(6*np.pi*F*t)*np.exp(-t*9)
    return x*np.minimum(1,t/.006)*np.exp(-t*1.6)*np.clip((dur+.15-t)/.12,0,1)
def flute(m,dur):
    t=np.arange(int(SR*(dur+.12)))/SR; F=f(m); vib=.0045*np.clip((t-.18)/.3,0,1)*np.sin(2*np.pi*5.4*t); slide=-.03*np.exp(-t*38)
    ph=2*np.pi*np.cumsum(F*(1+vib+slide))/SR
    x=np.sin(ph)+.32*np.sin(2*ph+.4)+.16*np.sin(3*ph)+.05*np.sin(4*ph)
    br=rng.normal(size=len(t)); br=np.convolve(br,np.ones(9)/9,'same'); x=x+br*.16*(.35+np.exp(-t*22))
    return x*np.minimum(1,t/.045)*np.clip((dur+.12-t)/.11,0,1)*(1-.12*np.exp(-t*3))
def pad(ms,dur):
    t=np.arange(int(SR*(dur+.5)))/SR; x=0
    for m in ms:
        for d in (-.004,0,.0045):
            p=rng.uniform(0,6.28); F=f(m)*(1+d); x=x+sum(np.sin(2*np.pi*F*k*t+p*k)/k**1.75 for k in range(1,7))
    return x/len(ms)/3*np.minimum(1,t/.32)*np.clip((dur+.5-t)/.5,0,1)
def doum(): t=np.arange(int(SR*.42))/SR; return np.sin(2*np.pi*(72*t+ 46*(1-np.exp(-t*34))/34*1.6))*np.exp(-t*10.5)+.16*rng.normal(size=len(t))*np.exp(-t*160)
def hp(x): return np.diff(x,prepend=0)
def tek(v=1): t=np.arange(int(SR*.16))/SR; return (hp(rng.normal(size=len(t)))*.55*np.exp(-t*62)+.5*np.sin(2*np.pi*930*v*t)*np.exp(-t*48)+.3*np.sin(2*np.pi*1480*v*t)*np.exp(-t*70))
def shaker(): t=np.arange(int(SR*.09))/SR; return hp(hp(rng.normal(size=len(t))))*.3*np.minimum(1,t/.018)*np.exp(-t*52)
def clap():
    t=np.arange(int(SR*.22))/SR; n=hp(rng.normal(size=len(t))); n=np.convolve(n,np.ones(3)/3,'same')
    return n*sum(np.where(t>=d,np.exp(-(t-d)*(120 if d<.02 else 30)),0) for d in (0,.011,.022))*.5
def bell(m): t=np.arange(int(SR*2))/SR; F=f(m); return (np.sin(2*np.pi*F*t)*np.exp(-t*2.6)+.4*np.sin(2*np.pi*F*2.76*t)*np.exp(-t*5)+.2*np.sin(2*np.pi*F*5.4*t)*np.exp(-t*9))*np.minimum(1,t/.002)
CH={'Dm':(38,[62,65,69]),'Bb':(34,[62,65,70]),'C':(36,[60,64,67]),'Gm':(31,[62,67,70]),'F':(41,[60,65,69]),'A':(33,[61,64,69])}
prog='Dm Dm Bb C Dm Dm Gm A  Dm F C Gm Bb F Gm A  Bb C Dm Dm Bb C A A'.split()
riff=[[62,0,69,0,67,65,64,65],[62,0,62,64,65,0,69,0],[70,0,69,67,69,0,65,0],[67,0,65,64,67,0,64,0],[62,0,69,0,67,65,64,65],[62,0,69,70,72,0,69,0],[70,0,69,67,70,69,67,65],[64,0,65,67,64,0,61,0]]
lead={8:[(69,1.5),(74,.5),(74,1),(76,1)],9:[(77,1.5),(76,.5),(72,2)],10:[(76,1.5),(74,.5),(72,1),(74,1)],11:[(70,1.5),(69,.5),(67,2)],12:[(74,1.5),(72,.5),(70,1),(74,1)],13:[(72,1.5),(70,.5),(69,2)],14:[(70,1),(69,.5),(67,.5),(70,1),(74,1)],15:[(73,2),(76,1),(69,1)],
16:[(74,.75),(74,.25),(77,1),(74,1),(77,1)],17:[(76,.75),(76,.25),(79,1),(76,1),(72,1)],18:[(77,1.5),(76,.5),(74,2)],19:[(69,.5),(74,.5),(76,.5),(77,.5),(79,.5),(77,.5),(76,.5),(74,.5)],20:[(77,1),(74,1),(70,1),(77,1)],21:[(79,1),(76,1),(72,1),(79,1)],22:[(81,2),(79,.5),(77,.5),(76,.5),(74,.5)],23:[(73,1),(70,.5),(69,1.5)]}
for b,c in enumerate(prog):
    at=b*4; root,tri=CH[c]; full=b>=8; hero=b>=16
    # the sea of strings
    put(pad(tri,4*B),at,.13 if not full else .16 if not hero else .2,0,.6,0)
    if hero: put(pad([x+12 for x in tri[:2]],4*B),at,.07,.3,.6,0)
    for o,d in ((0,1.4),(1.5,.45),(2,.9),(3,.45),(3.5,.45)) if b>=2 else ((0,3),): put(bass(root+(12 if root<33 else 0) if o not in(3.5,) else root+(19 if root<33 else 7),d*B),at+o,.34,0,.05,.002)
    if not full:
        for i,m in enumerate(riff[b]):
            if m: put(oud(m,.55*B if riff[b][(i+1)%8] else 1.0*B),at+i/2,.34 if i%4==0 else .27,-.22,.3)
            if m and b>=4 and i%2==0: put(oud(m-12,.6*B,.2),at+i/2,.17,.25,.25)
    else:
        arp=[tri[0]-12,tri[1],tri[2],tri[1],tri[0],tri[2],tri[1],tri[2]]
        for i,m in enumerate(arp): put(oud(m,.42*B,.3),at+i/2,.15 if i%4 else .2,-.45,.3)
        o=0
        for m,d in lead[b]:
            put(flute(m,d*B*.93),at+o,.155 if not hero else .15,.12,.55)
            if hero: put(oud(m,d*B*.8,.8),at+o,.2,.3,.3); 
            if hero and d>=1: put(flute(m-12,d*B*.93),at+o,.06,-.2,.5)
            o+=d
    # maqsum: doum tek . tek doum . tek .
    if b>=2:
        for o,k in ((0,'d'),(.5,'t'),(1.5,'t'),(2,'d'),(3,'t')): put(doum() if k=='d' else tek(),at+o,.42 if k=='d' else .19,0 if k=='d' else .15,.12,.004)
        for o in (.75,1.25,2.5,2.75,3.5,3.75): 
            if full or b>=4: put(tek(1.25),at+o,.055+.03*(o in(3.5,3.75)),-.3,.15)
    if b>=4:
        for i in range(8): put(shaker(),at+i/2+(.02 if i%2 else 0),.10 if i%2 else .06,.5,.1)
    if hero:
        for o in (1,3): put(clap(),at+o,.2,-.1,.3)
    if b in(7,15,23):
        for i in range(8): put(tek(1+.03*i),at+3+i/8 if b!=23 else at+2.5+i*.1875,.07+.02*i,.2-.05*i,.2)
    if b in(0,8,16): put(bell(74),at,.10,.35,.8); put(bell(81),at+.02,.05,-.35,.8)
# room: circular reverb, so the end runs into the start
n=int(SR*1.7); t=np.arange(n)/SR
for c in (0,1):
    ir=rng.normal(size=n)*np.exp(-t*3.6)*np.minimum(1,t/.012); ir=np.convolve(ir,np.ones(5)/5,'same'); ir/=np.sqrt((ir**2).sum()); h=np.zeros(N); h[:n]=ir
    dry[c]+=.55*np.fft.irfft(np.fft.rfft(wet[c])*np.fft.rfft(h),N)
X=np.fft.rfft(dry); fq=np.fft.rfftfreq(N,1/SR); X*=(fq/35)**2/(1+(fq/35)**2); x=np.fft.irfft(X,N)
x=x/np.sqrt((x**2).mean())*10**(-17/20); x=np.tanh(x*1.05)/1.05; pk=np.abs(x).max(); x*=min(1,.92/pk)
print('peak',round(np.abs(x).max(),3),'rms dB',round(20*np.log10(np.sqrt((x**2).mean())),1),'seconds',N/SR,'seam',np.abs(x[:,0]-x[:,-1]).max())
for b in range(0,24,2): s=x[:,int(b*4*B*SR):int((b+2)*4*B*SR)]; print(b,round(20*np.log10(np.sqrt((s**2).mean())),1),end=' | ')
# the file holds a little more than one round, so the loop can start anywhere inside it
y=np.concatenate([x,x[:,:int(SR*.5)]],1); w=wave.open('/tmp/menu.wav','wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((y.T*32767).astype('<i2').tobytes()); w.close()
subprocess.run('mkdir -p src/music && ffmpeg -y -loglevel error -i /tmp/menu.wav -c:a libmp3lame -b:a 80k -joint_stereo 1 src/music/menu.mp3 && ls -l src/music; ffmpeg -hide_banner -i src/music/menu.mp3 -af ebur128 -f null - 2>&1 | grep -E "I:|LRA:|Peak" | tail -3',shell=True)
