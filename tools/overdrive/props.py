"""Offline scenery and obstacle atlas. Share the runners' camera and materials."""
import sys
from pathlib import Path
from math import sin, cos, pi
sys.path.insert(0, str(Path(__file__).resolve().parent))
import studio as s
from studio import part, ball, ring, loc, cord, Matrix, Vector, up, b, scene

s.pieces = []
ink, steel, glass = '151733', '405078', '090923'
lamp, ice, amber = 'fffbde+', '22edff+', 'ffb10b+'
orange, grape, cherry = 'ff5603', '8113df', 'dd0030'

def box(p,x,y,z,w,d,h,color,r=.035,tilt=0):
    part(p,(x,y,z),(w,d,h),color,r,rot=(0,tilt,0))

def arrow(p,z,sign,width=.91):
    for side in [-1,1]:
        box(p,side*width*.25,-.34,z,width*.73,.084,.158,lamp,.04,side*sign*39)

def barrier(p,i):
    color=[orange,grape,cherry][i]
    led=[amber,'dc73ff+','ff2938+'][i]
    top=[1.1,2.5,2.65][i]
    h=top if i!=1 else 1.16
    z=top-h/2
    for side in [-1,1]:
        x=side*.859
        box(p,x,0,top/2,.18,.4,top,ink,.07)
        box(p,x,-.204,top/2,.068,.044,top-.22,led,.018)
        box(p,x,0,.12,.27,.67,.24,steel,.06)
        box(p,x,-.33,.118,.165,.04,.053,lamp,.018)
    box(p,0,0,z,1.88,.49,h,ink,.13)
    box(p,0,-.19,z,1.69,.19,h-.12,color,.09)
    for side in [-1,1]:
        for y in [-1,1]:
            box(p,.78*side,-.241,z+y*(h*.5-.136),.277,.13,.168,steel,.046)
            ball(p,.78*side,-.313,z+y*(h*.5-.136),.061,.025,.061,led)
        box(p,0,-.295,z+side*(h*.5-.109),1.23,.05,.045,led,.018)
    if i==2:
        for a in [-45,45]: box(p,0,-.342,z,.192,.097,1.48,lamp,.04,a)
        for sign in [-1,1]:
            for j in range(-3,4):
                box(p,j*.18,-.29,z+sign*.966,.09,.042,.242,'740021',.015,24)
    else:
        arrow(p,z,1 if i==0 else -1)
        if i==1: box(p,0,0,z-h*.5,1.55,.28,.06,'f055ff+',.02)

def drone(p):
    for side in [-1,1]:
        x=side*.766
        ring(p,x,0,.045,.42,.55,ink)
        ring(p,x,0,.23,.535,.163,cherry)
        ring(p,x,0,.314,.49,.052,lamp)
        ring(p,x,0,-.206,.322,.054,amber)
        ball(p,x,0,.393,.154,.154,.174,steel)
    box(p,0,0,0,1.33,1.07,1.21,cherry,.31)
    box(p,0,-.352,.015,1.3,.51,.92,ink,.233)
    box(p,0,-.53,.015,1.161,.195,.748,glass,.096)
    for a in [-45,45]: box(p,0,-.631,.03,.125,.053,.726,'ff1423+',.025,a)
    for j in range(-1,2): box(p,j*.178,-.483,-.466,.113,.072,.082,amber,.027)
    ring(p,0,0,.615,.298,.098,ink)
    ball(p,0,0,.669,.19,.19,.14,'ff1200+')

def pickup(p,i):
    # The token retains the double-slash emblem and hexagonal silhouette.
    if i in [4,15]:
        q=loc(p,t=12 if i==4 else 52)
        for y,r,d,c in [(0,.64,.228,'b65102'),(-.091,.611,.142,'ffaf08'),(-.167,.51,.066,'fff271'),(-.2,.447,.048,'ff7b00')]:
            part(q,(0,y,0),(2*r,2*r,d),c,.021,'hex',(90,0,0))
        for x in [-.116,.116]: box(q,x,-.242,0,.135,.066,.536,lamp,.025,22)
        return
    color=['13ceff+', 'ff28cb+', '47ff65+'][i-5]
    for y,r,d,c in [(0,1.33,.39,steel),(-.14,1.259,.195,color),(-.219,1.115,.18,glass)]:
        part(p,(0,y,0),(r,r,d),c,.068,'tube',(90,0,0))
    if i==5:
        cord(p,[(x,-.338,z) for x,z in [(0,.345),(.3,.237),(.236,-.142),(0,-.364),(-.236,-.142),(-.3,.237),(0,.345)]],.058,color)
        box(p,0,-.352,.018,.077,.044,.326,lamp)
    if i==6:
        cord(p,[(-.238,-.356,.185),(-.238,-.356,-.098),(0,-.356,-.269),(.238,-.356,-.098),(.238,-.356,.185)],.093,color)
        for sign in [-1,1]: box(p,sign*.238,-.356,.247,.19,.184,.156,lamp)
    if i==7:
        for x in [-.17,.135]:
            for sign in [-1,1]: box(p,x,-.352,sign*.14,.126,.102,.424,color,.04,-sign*36)

def island(p):
    rng=s.random.Random(17)
    ball(p,0,0,-.45,4.61,3.94,1.16,'169c8d')
    ball(p,0,0,-.13,4.48,3.8,.865,'93d72a')
    for n in range(14):
        a=n*2.4
        ball(p,1.96*sin(a),1.64*cos(a),-.24,.58,.63,.61,'497895')
        ring(p,.43*sin(n/13*pi),0,.24+n*.268,.477-.013*n,.306,'ae5423' if n%3 else 'dc822b')
    for n in range(12):
        q=loc(p,0,0,3.85,t=n*137)
        vs=[]; faces=[]
        for k in range(11):
            u=k/10
            width=.601*sin(pi*u)**.72
            z=(1.55 if n%2 else .644)*sin(pi*u*.82)-1.17*u*u
            vs.extend([(2.34*u,w*width,z-.37*abs(w)*width) for w in [-1,0,1]])
            if k:
                m=k*3
                faces.extend([(m-3,m,m+1,m-2),(m-2,m+1,m+2,m-1)])
        data=b.data.meshes.new('Frond')
        data.from_pydata(vs,[],faces)
        data.materials.append(s.material(['68c922','0d9841','a3dd21','16a93b'][n%4]))
        obj=s.add('Leaf',data)
        obj.matrix_world=q
        for f in data.polygons: f.use_smooth=True
        obj.modifiers.new('Leaf edge','SOLIDIFY').thickness=.028
    for j in range(3): ball(p,(j-1)*.32,-.245,3.73-.257*(j%2),.48,.48,.49,'ff960a')
    for j in range(15):
        x=rng.uniform(-1.51,1.51)
        z=rng.uniform(.14,.35)
        ball(p,x,-.71,z,.59,.55,.43,'198e33')
        ball(p,x,-1,z+.08,.21,.21,.21,'ff3579' if j%2 else 'ffbd00')

def scenery(p,i):
    if i==8: island(p)
    elif i==10:
        for j in [-1,0,1]:
            h=4.2-abs(j)*1.58
            q=loc(p,j*.92,0,0)
            ring(q,0,0,h/2-.6,1.04,h+1.2,'502132')
            for z in [0,h-.66,h]:
                ring(q,0,0,z,1.17,.238,steel)
                ring(q,0,0,z-.125,1.1,.115,'ff4200+')
            for k in range(4):
                ang=(k-1.5)*.58
                box(loc(q,t=ang*57),0,-.525,h*.45,.115,.06,h-.96,'ff5d04+',.025)
            for a in [-1,0,1]:
                part(q,(a*.244,0,h+.45-abs(a)*.17),(.433,.445,1.14-abs(a)*.35),amber,0,'fin',(0,a*18,0))
    elif i==9:
        led='ff46dc+'
        for j in [-1,0,1]:
            h=4.61-abs(j)*1.47
            q=loc(p,j*.818,0,0,t=21)
            box(q,0,0,h/2-.5,.96,1.27,h+1,ink,.115)
            for k in range(8):
                z=(h-.62)*k/8+.13
                box(q,0,0,z,1.01,1.32,.12,led if k%2==0 else steel)
            ring(q,0,0,h-.24,.831,.53,steel)
            ring(q,0,0,h+.04,.706,.079,led)
            ring(q,0,0,h+.36,.07,.69,ice)
    elif i==11:
        for j in [-1,1,0]:
            q=loc(p,.38*j,0,-.68,h=25*j,t=21)
            h=4.05-abs(j)
            part(q,(0,0,h/2),(1.16,1.16,h),'37bcff',.022,'hex')
            part(q,(0,0,h+.585),(1.16,1.16,1.17),'88faff',0,'tip')
    elif i==12:
        q=loc(p,h=-24)
        ball(q,0,0,0,2.53,2.53,2.53,'8b23d2')
        for z in [-.4,-.2,.2]: ring(q,0,0,z,2.56-z*z*.79,.088,'fa4cfa')
        for r in [1.69,1.94]:
            cord(q,[(r*cos(k*pi/10),r*sin(k*pi/10),0) for k in range(21)],.064,amber)
        ball(q,1.47,-1.22,.08,.411,.411,.411,ivory)
    else:
        ring(p,0,0,.657,.235,1.62,ink)
        ring(p,0,0,.712,.239,.83,ice)
        for z in [.16,1.28]: ring(p,0,0,z,.338,.18,steel)
        ball(p,0,0,1.464,.31,.31,.31,lamp)
        if i==13:
            part(p,(.615,0,1.167),(.764,.162,1.226),'ff2933',0,'fin',(0,90,0))
            for j in range(2): box(p,.25+.154*j,-.068,1.166,.081,.045,.391,lamp,.015,18)

ivory=s.ivory
# Each square is centered on the local origin except grounded models.
for i in range(16):
    root=Matrix.Translation(Vector(((i%4-1.5)*4,0,0))+up*((1.5-i//4)*4))
    size=[3.2]*3+[2.5]+[1.6]*4+[8]*4+[5,2.8,2.8,1.6]
    pivot=[1.34]*3+[0]*5+[2]*4+[0,.65,.65,0]
    p=root @ Matrix.Scale(4/size[i],4) @ Matrix.Translation(-up*pivot[i])
    if i<3: barrier(p,i)
    elif i==3: drone(p)
    elif i<8 or i==15: pickup(p,i)
    else: scenery(p,i)
scene.view_settings.look='AgX - Very High Contrast'
s.cam.data.ortho_scale=16
scene.render.resolution_x=scene.render.resolution_y=1536
scene.render.filepath=sys.argv[-1]
b.ops.render.render(write_still=True)
