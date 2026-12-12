"""Bake 16 aerial frames per runner, normal and legendary, with Blender."""
import sys
from pathlib import Path
from math import pi, sin
sys.path.insert(0,str(Path(__file__).resolve().parent))
import studio as s
from studio import Vector, Matrix, loc

def visor(p,i):
    # Only a rotating runner exposes the front to the chase camera.
    depth=[.6,.65,.59,.67][i]
    z=-.12 if i==3 else 0
    s.part(p,(0,depth,z),(.99,.22,.55 if i!=3 else .37),'070921',.104)
    color=['00ff62+' if s.legendary else '00faff+','44caff+','ffde18+','ff1739+' if s.legendary else 'df21ff+'][i]
    for side in [-1,1]:
        s.part(p,(side*.205,depth+.113,z),(.117,.044,.241),color,.02,rot=(0,side*32 if i>=2 else 0,0))

helmet=s.helmet
def head(p,i):
    helmet(p,i)
    visor(p,i)
s.helmet=head
s.cam.data.ortho_scale=36
s.scene.render.resolution_x=1536
s.scene.render.resolution_y=192
s.scene.cycles.samples=16
for row in range(16):
    s.pieces=[]
    s.legendary=row>=8
    i=s.character=row//2%4
    for col in range(8):
        u=(8*(row%2)+col)/15
        angle=360*(u-.35*sin(2*pi*u)/(2*pi))
        tuck=sin(pi*u)
        pivot=Matrix.Translation(Vector(((col-3.5)*4.5,0,0)))
        rotation=[(26*tuck,angle,0),(-angle,0,35*tuck),
                  (-angle,angle,44*tuck),(angle,-32*tuck,0)][i]
        root=loc(pivot,a=rotation[0],h=rotation[1],t=rotation[2])
        s.runner(loc(root,0,-.27,-1.53),i,26+15*u)
    s.scene.render.filepath=str(Path(sys.argv[-1])/f'{row}.png')
    s.b.ops.render.render(write_still=True)
    for obj in s.pieces:s.b.data.objects.remove(obj,do_unlink=True)
