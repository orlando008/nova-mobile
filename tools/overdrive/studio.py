"""Blender 4.3 offline runner models. Render one row at a time."""
import bpy as b, sys, os, random
from math import sin,cos,pi,radians
from mathutils import Vector, Matrix, Euler
from functools import lru_cache

b.ops.wm.read_factory_settings(use_empty=True)
scene=b.context.scene
scene.render.engine='CYCLES'
scene.cycles.samples=24
scene.cycles.max_bounces=1
scene.cycles.use_denoising=False
scene.render.film_transparent=True
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
scene.world=b.data.worlds.new('Sky')
scene.world.color=(.57,.65,.88)
def add(name,data):
    o=b.data.objects.new(name,data)
    scene.collection.objects.link(o)
    return o
cam=add('Camera',b.data.cameras.new('lens'))
scene.camera=cam
cam.data.type='ORTHO'
pitch=radians(77)
cam.rotation_euler.x=pitch
up=Vector((0,cos(pitch),sin(pitch)))
cam.location=(0,-30*sin(pitch),30*cos(pitch))
for direction,color,power,angle in [
    ((-4,-4,7),(1,.84,.68),6,28),((5,1,3),(.23,.84,1),8,24),
    ((-4,3,2),(.7,.4,1),9,18),((2,-5,2),(.8,.72,1),1.6,35)]:
    lamp=add('Sun',b.data.lights.new('Softbox','SUN'))
    lamp.rotation_euler=Vector(direction).to_track_quat('Z','Y').to_euler()
    lamp.data.color=color
    lamp.data.energy=power
    lamp.data.angle=radians(angle)

white='ffebd6'; ivory='fff9f0'; black='160f27'; rubber='231930'
purple='7214a0'; tint='bc41f3'; cyan='00e8fc'; gold='ffa909'; sun='ffed45'
blue='123eca'; navy='070939'; red='e70029'; violet='8714df'
legendary = False
palettes = [
    {white:gold, 'f0cfb6':'f0950a', purple:'201c16', '380d57':gold, '310b49':black,
     '391452':'311502', cyan:'00ed54', '036780':'00682a'},
    {white:gold, navy:'310458', blue:'35218c', cyan+'+':'ff6a00+'},
    {red:blue, '71091c':'080d46', '610021':'09175d', '8e340a':'062599', sun+'+':cyan+'+'},
    {violet:'e20022', 'ae20ed':'aa0011', tint:'ff1231', '301946':'16121f',
     '302040':'1d1923', '50326b':'383038', '140b20':'0c0911'}
]
def material(c):
    return surface_material(palettes[character].get(c,c) if legendary else c)

@lru_cache(None)
def surface_material(c):
    m=b.data.materials.new(c)
    m.use_nodes=True
    shader=m.node_tree.nodes.get('Principled BSDF').inputs
    rgb=tuple((v/255)**2.2 for v in bytes.fromhex(c[:6]))+(1,)
    shader['Base Color'].default_value=rgb
    shader['Roughness'].default_value=.29 if c!=rubber else .54
    shader['Metallic'].default_value=.56 if c in (gold,purple,blue,red,black,violet) else .18
    if c.endswith('+'):
        shader['Emission Color'].default_value=rgb
        shader['Emission Strength'].default_value=1.8
    return m

def loc(p,x=0,y=0,z=0,a=0,h=0,t=0):
    return p @ Matrix.Translation((x,y,z)) @ Euler(tuple(map(radians,(a,h,t)))).to_matrix().to_4x4()

@lru_cache(None)
def mesh(shape,dims,c,r,palette):
    # Include palette in the cache key so each row can also be baked independently.
    if shape=='ball': b.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=16)
    elif shape=='hex': b.ops.mesh.primitive_cylinder_add(vertices=6,radius=1,depth=2)
    elif shape=='tip': b.ops.mesh.primitive_cone_add(vertices=6,radius1=1,radius2=0,depth=2)
    elif shape=='tube': b.ops.mesh.primitive_cylinder_add(vertices=36,radius=1,depth=2)
    elif shape=='fin': b.ops.mesh.primitive_cone_add(vertices=4,radius1=1,radius2=0,depth=2)
    else: b.ops.mesh.primitive_cube_add()
    o=b.context.object
    o.data.transform(Matrix.Diagonal((*[v/2 for v in dims],1)))
    if r:
        mod=o.modifiers.new('Fillet','BEVEL')
        mod.width=r
        mod.segments=1 if r>.32 else 5
        if r>.32:
            mod=o.modifiers.new('Trim','BEVEL')
            mod.width=.068
            mod.segments=4
    for f in o.data.polygons: f.use_smooth=True
    if shape!='ball': o.modifiers.new('Normals','WEIGHTED_NORMAL')
    data=b.data.meshes.new_from_object(o.evaluated_get(b.context.evaluated_depsgraph_get()))
    b.data.objects.remove(o,do_unlink=True)
    data.materials.append(material(c))
    return data

def part(p,xyz,dims,c,r=0,shape='box',rot=(0,0,0)):
    data=mesh(shape,dims,c,r,character if legendary else None)
    o=add(shape,data)
    o.matrix_world=loc(p,*xyz,*rot)
    pieces.append(o)
def ball(p,x,y,z,w,d,h,c): part(p,(x,y,z),(w,d,h),c,0,'ball')
def ring(p,x,y,z,w,d,c,side=False):
    part(p,(x,y,z),(w,w,d),c,min(.035,d*.24),'tube',(0,90 if side else 0,0))
def cord(p,points,r,c):
    curve=b.data.curves.new('Flex','CURVE')
    curve.dimensions='3D'
    curve.bevel_depth=r
    curve.bevel_resolution=3
    s=curve.splines.new('BEZIER')
    s.bezier_points.add(len(points)-1)
    for k,pt in zip(s.bezier_points,points):
        k.co=pt
        k.handle_left_type=k.handle_right_type='AUTO'
    curve.materials.append(material(c))
    o=add('Flex',curve)
    o.matrix_world=p
    pieces.append(o)

def logo(p,c):
    for i in (-1,1): part(p,(i*.085,0,0),(.103,.03,.26),c,.012,rot=(0,30,0))
def star(p,size,c):
    for a in range(4):
        q=loc(p,h=a*90)
        part(q,(0,0,size*.5),(size*.72,.085,size),c,0,'fin')
def helmet(p,i):
    if i==0:
        part(p,(0,0,0),(1.54,1.19,1.22),white,.34)
        part(p,(0,-.443,0),(1.04,.32,.86),'f0cfb6',.156)
        for s in (-1,1):
            for z in (-.068,.068):
                part(p,(s*.613,-.457,z),(.42,.035,.081),'391452',.016,rot=(0,0,s*44))
            part(p,(s*.415,-.425,.485),(.032,.36,.027),'bc8b7e',.009,rot=(44,-s*25,0))
    elif i==1:
        ball(p,0,0,0,1.49,1.34,1.34,navy)
        ring(p,0,0,-.373,1.31,.15,ivory)
        if legendary:
            for j in range(3):
                pts=[]
                for k in range(24):
                    a=k*.19+2*pi*j/3
                    x=.024*k*cos(a)
                    z=.09+.014*k*sin(a)
                    pts.append((x,-.67*max(0,1-(x/.745)**2-(z/.67)**2)**.5,z))
                cord(p,pts,.012,['ff29ae+','b738ff+','5187ff+'][j])
            ball(p,0,-.67,.09,.107,.06,.107,'fff2a5+')
        rng=random.Random(19)
        for j in range(55):
            a=rng.uniform(-1.25,1.25); v=rng.uniform(-.37,1.25)
            q=loc(p,.745*sin(a)*cos(v),-.67*cos(a)*cos(v),.67*sin(v),-v*57,0,a*57)
            if j%10==0: star(q,.06,'71dbff+')
            else: ball(q,0,0,0,.023,.023,.023,rng.choice(['58cdff+','fff2aa+','a847ff+']))
        star(loc(p,0,.02,.61),.265,gold)
    elif i==2:
        ball(p,0,0,0,1.38,1.22,1.29,red)
        for x,w,c in [(0,.199,ivory),(-.36,.022,'71091c'),(.36,.022,'71091c')]:
            ball(p,x,0,0,w*2.6,1.25*cos(x*1.56),1.32*cos(x*1.56),c)
        ring(p,0,0,-.485,.96,.14,'610021')
    else:
        # Taper the crown of the hood and flare its lower hem.
        ball(p,0,0,-.18,1.33,1.16,.87,black)
        data=b.data.meshes.new('Silk')
        vs=[]; fs=[]
        profile=[(-.29,.75),(-.24,.78),(-.06,.737),(.22,.61),(.51,.41),(.72,.15),(.79,.01)]
        for k,(z,r) in enumerate(profile):
            for n in range(48):
                a=2*pi*n/48
                vs.append((r*sin(a),-.93*r*cos(a),z+.045*cos(3*a)*r))
                if k:
                    m=48*k+n; u=48*k+(n+1)%48
                    fs.append((m-48,u-48,u,m))
        data.from_pydata(vs,[],fs)
        for f in data.polygons: f.use_smooth=True
        data.materials.append(material('301946'))
        o=add('Hood',data);o.matrix_world=p;pieces.append(o)
        cord(p,[(0,-r*.93,z+.045*r) for z,r in profile],.011,'140b20')
        cord(p,[(.77*sin(n*.2),-.72*cos(n*.2),-.24+.035*cos(.6*n)) for n in range(-10,11)],.022,'50326b')
        for x in (.26,.38):
            part(p,(x,-.486,.25),(.08,.045,.32),tint,.014,rot=(-29,15,27))
    if i in (1,2):
        for s in (-1,1):
            for x,r,d,c in [(.665,.54,.17,black),(.746,.5,.13,gold),(.819,.345,.06,blue if i==1 else red),(.85,.21,.04,cyan+'+' if i==1 else sun+'+')]:
                ring(p,s*x,0,-.074,r,d,c,True)
            if i==2:
                part(p,(s*.846,0,.32),(.33,.2,.84),gold,0,'fin',(0,s*25,0))

def runner(base,i,f):
    phase=2*pi*(f/24 if f<24 else (f-24)/19 if f<44 else (f-44)/20)
    jump=sin(pi*(f-24)/19) if 24<=f<44 else 0
    low=.5-.5*cos(pi*min(1,(f-43)/7)) if f>=44 else 0
    run=(1-jump)*(1-low)
    wave=cos(phase-.54)
    shell=[white,blue,red,'302040'][i]; trim=[purple,gold,gold,violet][i]
    wobble=(.045 if i!=1 else .015)*cos(2*phase)*run
    hips=loc(base,.048*wave*run,0,1.01-wobble-low*(.40 if i==1 else .49))
    body=loc(hips,0,0,0,-[12,8,15,23][i]-low*46-jump*9,4*wave*run,9*cos(phase)*run)
    head=loc(body,0,0,1.39,9+low*11,-2*wave*run,-6*cos(phase)*run)
    helmet(head,i)
    ring(body,0,0,.82,.52,.29,black)
    ball(body,0,0,.405,.91,.75,.95,shell)
    ring(body,0,0,.125,.826,.153,trim if i!=1 else ivory)
    ring(body,0,0,.024,.715,.12,black)
    if i==0:
        part(body,(0,-.36,.47),(.75,.38,.69),'380d57',.125)
        part(body,(0,-.447,.49),(.71,.29,.62),purple,.093)
        logo(loc(body,0,-.599,.49),"00ff53+" if legendary else ivory)
        for x in range(-3,4,2): part(body,(x*.081,-.44,.85),(.104,.11,.174),gold,.028)
        end=(-1.04+.09*wave,-.89,.47+.15*sin(phase+.4))
        cord(body,[(-.21,-.52,.24),(-.51,-.76,.05),(-.87,-.86,.094),end],.053,'310b49')
        plug=loc(body,*end,0,-22+8*wave,0)
        part(plug,(0,0,.09),(.348,.21,.246),purple,.044)
        for x in (-.077,.077): part(plug,(x,-.11,.09),(.068,.03,.107),"00ff53+" if legendary else gold,.009)
    if i==1:
        wheel=loc(base,0,0,.599)
        for x,r,d,c in [(0,1.19,.56,rubber),(0,1.11,.60,blue),(0,.97,.63,cyan+'+'),(0,.87,.644,navy)]:
            ring(wheel,x,0,0,r,d,c,True)
        if legendary:
            for x in [-.268,.268]:
                ring(wheel,x,0,0,1.177,.056,'ff6505+',True)
        for n in range(10):
            q=loc(wheel,a=n*36-phase*180/pi)
            part(q,(0,0,.596),(.55,.054,.022),'080716',.006,rot=(0,0,-29))
    if i==3:
        ring(body,0,0,.79,1.03,.21,violet)
        for j in range(2):
            pts=[]
            for n in range(14):
                u=n/13
                pts.append((u*(1.24-j*.22),-.44-.68*u+.1*sin(phase-5*u),.83+u*(.64-j*.5)+.185*sin(phase-6*u)*u))
            data=b.data.meshes.new('Scarf')
            data.from_pydata([(x,y,z+s*(.085+.042*n/13)) for n,(x,y,z) in enumerate(pts) for s in (-1,1)],[],[(k,k+1,k+3,k+2) for k in range(0,26,2)])
            data.materials.append(material([violet,'ae20ed'][j]))
            o=add('Scarf',data);o.matrix_world=body;pieces.append(o)
            o.modifiers.new('Fold','SOLIDIFY').thickness=.026
    for s in (-1,1):
        swing=s*wave*run*(.38 if i==1 else 1)
        arm=loc(body,s*.46,0,.64,-43*swing+low*16+jump*20,-s*(24+jump*38+low*2),0)
        ball(arm,0,0,0,.368,.365,.36,shell)
        ring(arm,0,0,-.11,.326,.105,trim)
        ring(arm,0,0,-.259,.266,.26,black)
        elbow=loc(arm,0,0,-.39,(63+12*swing)*(1-low)*(1-jump)+5,0,0)
        ball(elbow,0,0,0,.284,.28,.28,rubber)
        ring(elbow,0,0,-.175,.31,.278,trim if not i else shell)
        ring(elbow,0,0,-.286,.337,.086,trim if i!=3 else white)
        glove=white if i<2 else rubber
        ball(elbow,0,0,-.432,.32,.344,.343,glove)
        ball(elbow,-s*.122,-.068,-.39,.15,.191,.193,glove)
        if i==1: continue
        # Touchdown, support, toe-off, heel lift, recovery and reach.
        u=(phase*3/pi+(3 if s<0 else 0))%6
        def gait(keys):
            k=int(u)
            t=u-k
            a,b,c,d=[keys[j%6] for j in range(k-1,k+3)]
            return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)))
        lead=gait([32,7,-27,-17,29,59])
        fold=gait([25,30,31,82,101,69])
        toe=gait([0,-2,-53,-78,-52,-13])
        thigh=loc(hips,s*.215,0,0,lead*run+(47+s*23)*jump+low*(62+s*9),-s*5,0)
        ring(thigh,0,0,-.18,.293,.37,black)
        ring(thigh,0,0,-.116,.323,.121,shell)
        knee=loc(thigh,0,0,-.396,-fold*run-75*jump-low*(137+s*7))
        ball(knee,0,0,0,.32,.32,.32,rubber)
        ring(knee,0,0,-.175,.363,.294,shell)
        ring(knee,0,0,-.097,.374,.07,ivory if i!=3 else violet)
        foot=loc(knee,0,0,-.392,(toe-lead+fold)*run-23*jump+low*12)
        sole=[cyan,None,cyan+"+" if legendary else gold,'756884'][i]
        part(foot,(0,.072,-.045),(.46,.667,.385),shell,.166)
        part(foot,(0,.078,-.174),(.475,.656,.202),sole,.099)
        ball(foot,0,.078,-.254,.411,.588,.095,['036780',None,'8e340a',rubber][i])
        for n in range(-2,3):
            part(foot,(0,.08+.093*n,-.298),(.285-.018*n*n,.051,.026),sole,.012)
        if i==2:
            for x in (-.085,.085): ball(foot,x,-.258,-.115,.122,.05,.118,sun+'+')

if __name__ == "__main__":
    legendary = "--legendary" in sys.argv
    args=sys.argv[sys.argv.index('--')+1:]
    if legendary: args.remove("--legendary")
    folder=args[0]
    for row in map(int,args[1:]):
        pieces=[]
        for col in range(8):
            i,f=divmod(row*8+col,64)
            if row==32: i,f=col%4,4 if col<4 else 56
            character=i
            runner(Matrix.Translation(Vector(((col-3.5)*4.25,0,0))-1.555*up),i,f)
        cam.data.ortho_scale=34
        scene.render.resolution_x=2048
        scene.render.resolution_y=256
        scene.render.filepath=os.path.join(folder,str(row)+'.png')
        b.ops.render.render(write_still=True)
        for o in pieces: b.data.objects.remove(o,do_unlink=True)
