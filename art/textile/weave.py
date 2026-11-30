"""Rebuild the editable Cycles studio and the texture-free web rig with Blender."""
import json
import math
import random
from bisect import bisect_right
from math import cos, pi, sin
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt

ROOT = Path(__file__).resolve().parents[2]
HERE = ROOT / "art/textile"
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
rig = bpy.data.collections.new("Jacquard — web rig")
scene.collection.children.link(rig)
rng = random.Random(6319)


def textile(name, rgb, metal=0.04):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*rgb, 1)
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bsdf = nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*rgb, 1)
    bsdf.inputs["Roughness"].default_value = .64
    bsdf.inputs["Metallic"].default_value = metal
    bsdf.inputs["Sheen Weight"].default_value = .55
    bsdf.inputs["Sheen Roughness"].default_value = .62
    bsdf.inputs["Sheen Tint"].default_value = (*[channel*.65+.28 for channel in rgb], 1)
    bsdf.inputs["Anisotropic"].default_value = .3

    def calc(operation, first, second=None):
        node = nodes.new("ShaderNodeMath")
        node.operation = operation
        for index, value in enumerate((first, second)):
            if isinstance(value, (int, float)):
                node.inputs[index].default_value = value
            elif value is not None:
                links.new(value, node.inputs[index])
        return node.outputs[0]

    uv = nodes.new("ShaderNodeTexCoord")
    axes = nodes.new("ShaderNodeSeparateXYZ")
    links.new(uv.outputs["UV"], axes.inputs[0])
    x = calc("MULTIPLY", axes.outputs["X"], 1312)
    y = calc("MULTIPLY", axes.outputs["Y"], 1056)
    warp = calc("FLOOR", x)
    weft = calc("FLOOR", y)

    def strand(across, along, pick):
        rib = calc("COSINE", calc("MULTIPLY", across, 2*pi))
        core = calc("MULTIPLY_ADD", rib, -.42)
        core.node.inputs[2].default_value = .58
        crossing = calc("SUBTRACT", along, pick)
        rise = calc("COSINE", calc("MULTIPLY", crossing, pi/2))
        crimp = calc("MULTIPLY_ADD", rise, .17)
        crimp.node.inputs[2].default_value = .83
        return calc("MULTIPLY", core, crimp)

    height = calc("MAXIMUM", strand(x, calc("SUBTRACT", y, 1), warp), strand(y, weft, x))
    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = .22
    bump.inputs["Distance"].default_value = .00075
    links.new(height, bump.inputs["Height"])
    links.new(bump.outputs[0], bsdf.inputs["Normal"])
    return mat


wine = textile("Oxblood silk", (.215, .037, .030))
copper = textile("Copper brocade", (.92, .80, .62), .10)
ink = textile("Crest ink", (.008, .008, .009))
selvedge = textile("Twisted copper thread", (.57, .25, .081), .25)
plum = textile("Mulberry reverse", (.104, .027, .072))
indigo = textile("Midnight lining", (.031, .030, .081))
raw = textile("Raw silk", (.30, .106, .064))
hero_pos = (1.80, -.18, 1.65)


def drape(u, v, loc=hero_pos, w=4.35, h=3.49, yaw=.11, phase=.31):
    x = (u-.5)*w + .43*sin(v*2.2+phase)*(u-.24) + .18*(v-.5)
    d = (.41*sin(u*8.6+phase+v*.85) + .17*sin(u*16.1-v*5.3)
         + .22*(1-v)*sin(u*4.6+phase) + .037*sin(28*u+7*v)*(1-v)**2)
    z = (v-.5)*h + .17*sin(u*5.1+phase) + .34*u + .12*u*u
    return Vector((loc[0]+cos(yaw)*x-sin(yaw)*d,
                   loc[1]+sin(yaw)*x+cos(yaw)*d, loc[2]+z))


hoist_bottom = drape(0, 0)
hoist_top = drape(0, 1)


def surface(u, v):
    # Blend the shaped silk into a straight edge where it hangs from the hoist.
    t = max(0, min(1, u/.16))
    return drape(u, v) + (hoist_bottom.lerp(hoist_top, v) - drape(0, v))*(1-t*t*(3-2*t))


def cloth_coordinates(point):
    # X and height are monotonic in the cloth coordinates. Invert both
    # together to bind stitch tubes and the fringe to the underlying fabric.
    u = (point.x-hero_pos[0])/4.35+.5
    v = (point.z-hero_pos[2])/3.49+.5
    for _ in range(5):
        pos = surface(u, v)
        du = (surface(u+.001, v)-pos)*1000
        dv = (surface(u, v+.001)-pos)*1000
        dx, dz = point.x-pos.x, point.z-pos.z
        det = du.x*dv.z-du.z*dv.x
        u += (dx*dv.z-dz*dv.x)/det
        v += (du.x*dz-du.z*dx)/det
    return (max(0, min(1, u)), max(0, min(1, v)), 0)


def make_mesh(name, verts, faces, mats, uv=None, binding=None):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    rig.objects.link(obj)
    for mat in mats:
        mesh.materials.append(mat)
    for poly in mesh.polygons:
        poly.use_smooth = True
    if uv is not None:
        layer = mesh.uv_layers.new()
        for loop in mesh.loops:
            layer.data[loop.index].uv = uv[loop.vertex_index]
    cloth = mesh.attributes.new("_CLOTH", "FLOAT_VECTOR", "POINT")
    coords = binding if binding is not None else map(cloth_coordinates, verts)
    cloth.data.foreach_set("vector", [coord for point in coords for coord in point])
    return obj


def make_flag(name, nx, ny, position, material, crest=False):
    uv = [(x/nx, y/ny) for y in range(ny+1) for x in range(nx+1)]
    if crest:
        # Constrain triangle edges to the original vector tracing. The emblem is
        # woven from a second material in the surface, even at extreme close-up.
        edges = []
        # Match the browser's 27-by-21 collision lattice. The fine mesh and
        # the crest contours can subdivide each cell but never bridge its fold.
        stride = nx+1
        for row in range(21):
            for col in range(27):
                a = row*2*stride+col*2
                b, c = a+2, a+2*stride
                if col < 26:
                    edges.append((a,b))
                if row < 20:
                    edges.append((a,c))
                if col < 26 and row < 20:
                    edges.append((b,c))
        for group in json.loads((ROOT/"art/pin/enamel.json").read_text()):
            for ring in group:
                start = len(uv)
                last = None
                for x, y in ring[:-1]:
                    if last and math.dist(last, (x,y)) < 3:
                        continue
                    last = (x,y)
                    uv.append(((x/1254+.21)/1.42, (y/1254+.155)/1.31))
                count = len(uv)-start
                if count >= 3:
                    edges.extend((start+i, start+(i+1)%count) for i in range(count))
        points, _, faces, *_ = delaunay_2d_cdt([Vector(p) for p in uv], edges, [], 0, 1e-7, False)
        uv = [tuple(p) for p in points]
    else:
        faces = [(i, i+1, i+nx+2, i+nx+1) for y in range(ny) for x in range(nx)
                 for i in [y*(nx+1)+x]]
    obj = make_mesh(name, [position(u,v) for u,v in uv], faces,
                    [material, copper, ink] if crest else [material], uv, [(u, v, 0) for u, v in uv])
    if crest:
        source = bpy.data.images.load(str(ROOT/"art/pin/original.png"))
        size = source.size[0]
        pixels = np.empty(size*size*4, dtype=np.float32)
        source.pixels.foreach_get(pixels)
        mask = pixels.reshape(size,size,4)[:,:,0]
        face_ink = [(428, 579, 385, 436), (658, 757, 363, 403), (598, 668, 407, 436)]
        for face in obj.data.polygons:
            u,v = np.mean([uv[i] for i in face.vertices], axis=0)
            ix,iy = int((u*1.42-.21)*size),int((v*1.31-.155)*size)
            if not (0 <= ix < size and 0 <= iy < size):
                continue
            if mask[iy, ix] > .25:
                face.material_index = 1
            elif any(left <= ix <= right and top <= size-iy <= bottom
                     for left, right, top, bottom in face_ink):
                face.material_index = 2
        bpy.data.images.remove(source)


make_flag("01 | House standard", 52, 40, surface, wine, True)
# Tubular chain stitches and unravelled yarn share the cloth binding.
verts, faces, thread_materials = [], [], []
def yarn(points, radius, material_index, taper=0, root_u=None):
    sides = 4
    if root_u is not None:
        fringe_binding.extend((root_u, 0, i/(len(points)-1)) for i in range(len(points)) for _ in range(sides))
    start = len(verts)
    for i, point in enumerate(points):
        tangent = (points[min(i+1,len(points)-1)] - points[max(i-1,0)]).normalized()
        cross = tangent.cross(Vector((0,1,0)))
        if cross.length < .001:
            cross = tangent.cross(Vector((1,0,0)))
        a = cross.normalized()
        b = tangent.cross(a)
        thickness = radius*(1-taper*(i/max(1,len(points)-1))**1.4)
        for side in range(sides):
            angle = side*2*pi/sides
            verts.append(point+thickness*(a*cos(angle)+b*sin(angle)))
        if i:
            j = start+i*sides
            for side in range(sides):
                nxt = (side+1)%sides
                faces.append((j-sides+side,j-sides+nxt,j+nxt,j+side))
                thread_materials.append(material_index)


def transfer_yarn(name, materials, binding=None):
    obj = make_mesh(name, verts, faces, materials, binding=binding)
    for face, index in zip(obj.data.polygons, thread_materials):
        face.material_index = index
    verts.clear()
    faces.clear()
    thread_materials.clear()
    return obj


# Each vertex of a stitch has its own cloth UV. A rounded yarn crown rises
# off the silk and tapers back into its needle holes at the two ends.
embroidery_uv = []
width, height = 4.35, 3.49


def stitch_point(u, v, offset):
    along = surface(u+.0001, v) - surface(u-.0001, v)
    up = surface(u, v+.0001) - surface(u, v-.0001)
    return surface(u, v) + along.cross(up).normalized()*offset


def embroider(start, end, radius, side, strand_height):
    du, dv = end[0]-start[0], end[1]-start[1]
    dx, dy = du*width, dv*height
    length = math.hypot(dx, dy)
    cross_u, cross_v = -dy/length/width, dx/length/height
    def vertex(u, v, lift):
        verts.append(stitch_point(u, v, side*lift))
        embroidery_uv.append((u, v, 0))
        return len(verts)-1

    def face(indices):
        faces.append(indices if side == 1 else indices[::-1])
        thread_materials.append(0)

    # A single vertex at each needle hole closes the crown without end caps.
    entry = vertex(*start, .0005)
    for row, t in enumerate((.24, .69)):
        arch = sin(pi*t)
        for col, (spread, crown) in enumerate(((-1, 0), (-.62, .78), (0, 1), (.62, .78), (1, 0))):
            across = radius*(.23+.77*arch**.5)*spread
            u = start[0]+du*t+cross_u*across
            v = start[1]+dv*t+cross_v*across
            i = vertex(u, v, .0005+strand_height*arch*crown)
            if col and row == 0:
                face((entry, i-1, i))
            elif col:
                face((i-6, i-1, i, i-5))
    tip = vertex(*end, .0005)
    for i in range(tip-5, tip-1):
        face((i, tip, i+1))


def finish_embroidery(name, material):
    transfer_yarn(name, [material], embroidery_uv)
    embroidery_uv.clear()


def rounded_border(left, bottom, right, top, radius, spacing, thread_radius):
    rx, ry = radius/width, radius/height
    path = []
    for cx, cy, angle in [(right-rx, top-ry, 0), (left+rx, top-ry, 90),
                          (left+rx, bottom+ry, 180), (right-rx, bottom+ry, 270)]:
        for i in range(9):
            a = math.radians(angle+i*90/8)
            path.append((cx+rx*cos(a), cy+ry*sin(a)))
    path.append(path[0])
    lengths = [0.]
    for a, b in zip(path, path[1:]):
        lengths.append(lengths[-1]+math.hypot((b[0]-a[0])*width, (b[1]-a[1])*height))
    stitches = round(lengths[-1]/spacing)

    def at(distance):
        segment = min(len(path)-2, bisect_right(lengths, distance)-1)
        t = (distance-lengths[segment])/(lengths[segment+1]-lengths[segment])
        a, b = path[segment:segment+2]
        return (a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t)

    for i in range(stitches):
        start, end = (at((i+t)*lengths[-1]/stitches) for t in (.03,.97))
        for side in (-1, 1):
            embroider(start, end, thread_radius, side, thread_radius*.85)


rounded_border(.012, .012, .982, .979, .034, .049, .0038)
rounded_border(.020, .021, .974, .970, .028, .049, .0028)
finish_embroidery("05 | Double-turned hem stitching", selvedge)
fringe_binding = []
# Three plies wind around a common core. The bound part stays full through
# most of its length and the plies separate only at the cut end.
for i in range(104):
    u = (i+.5+rng.uniform(-.12,.12))/104
    root = surface(u, 0)
    length = rng.uniform(.135,.171)
    radius = rng.uniform(.0033,.0041)
    lean = rng.uniform(-.010,.010)
    phase = rng.random()*2*pi
    for ply in range(3):
        points = []
        for k in range(17):
            t = k/16
            tail = max(0, (t-.78)/.22)
            angle = phase+2*pi*(ply/3+1.55*t)
            coil = radius*(.86+.85*tail*tail)
            points.append(root + Vector((
                lean*t*t+coil*cos(angle),
                .004*sin(pi*t)+coil*sin(angle),
                .002-length*t,
            )))
        yarn(points, radius, int((ply+i)%5 == 0), .29, u)
transfer_yarn("06 | Hanging silk fringe", [selvedge, raw], fringe_binding)

# A closed line of backstitch ends inside the turned hem on all four sides.
band_gold = textile("Honey silk binding", (.76, .40, .14), .13)
rounded_border(.047, .054, .944, .137, .076, .035, .0046)
finish_embroidery("Competition band | Backstitch", band_gold)

glyphs = [[(-.50,0),(0,.60),(.50,0),(0,-.60),(-.50,0)],
          [(0,-.60),(0,.60)], [(-.55,0),(.55,0)], [(-.46,-.46),(.46,.46)],
          [(cos(i*pi/24)*.47,sin(i*pi/24)*.47) for i in range(49)]]
for mark in range(5):
    center = .16+mark*.156

    def emblem(x, y):
        return (center+x*.026, .095+y*.033)

    for side in (-1,1):
        # Slanted satin stitches overlap around the rim like a bullion-thread badge.
        for i in range(72):
            a = i*2*pi/72
            embroider(emblem(.84*cos(a-.045), .84*sin(a-.045)),
                      emblem(1.04*cos(a+.047), 1.04*sin(a+.047)), .0068, side, .0048)
        routes = [glyphs[mark]]
        if mark == 2:
            routes.append([(0,-.55),(0,.55)])
        if mark == 3:
            routes.append([(-.46,.46),(.46,-.46)])
        for route in routes:
            for start, end in zip(route, route[1:]):
                dx, dy = end[0]-start[0], end[1]-start[1]
                length = math.hypot(dx, dy)
                steps = max(1, round(length/.075))
                for j in range(steps):
                    t = (j+.5)/steps
                    x, y = start[0]+dx*t, start[1]+dy*t
                    ax, ay = (-dy*.092+dx*.024)/length, (dx*.092+dy*.024)/length
                    embroider(emblem(x-ax,y-ay), emblem(x+ax,y+ay), .006, side, .0048)
    foil = textile("Event thread %d"%(mark+1), (.98,.68,.37), .16)
    finish_embroidery("Mark_%d"%(mark+1), foil)

# Double-faced cloth carries a maker's label on its reverse.
nx,ny=28,12
uv=[(x/nx,y/ny) for y in range(ny+1) for x in range(nx+1)]
label_faces=[(i,i+nx+1,i+nx+2,i+1) for y in range(ny) for x in range(nx) for i in [y*(nx+1)+x]]
make_mesh("Roster_label",[stitch_point(.623+u*.266,.192+v*.184,-.027) for u,v in uv],
          label_faces,[plum],uv,[(.623+u*.266,.192+v*.184,0) for u,v in uv])
for v in (.20,.368):
    yarn([stitch_point(.63+i*.25/70,v,-.036) for i in range(71)],.0055,0)
for u in (.63,.88):
    yarn([stitch_point(u,.20+i*.168/35,-.036) for i in range(36)],.0055,0)
for i in range(8):
    u=.662+i*.026
    yarn([stitch_point(u+k*.001,.235+k*.008,-.039) for k in range(12)],.0062,0)
transfer_yarn("Roster_binding",[copper])

# Store a usable lighting rig and camera in the editable source.
def aim(obj, target):
    obj.rotation_euler = (Vector(target)-obj.location).to_track_quat('-Z','Y').to_euler()


for name, loc, rgb, power, size in [
    ("Softbox · honey",(-1.35,-3.3,5.3),(1,.64,.37),670,4),
    ("Rim · tangerine",(6,1.2,4.8),(1,.43,.23),520,3),
    ("Bounce · dusk",(4.8,-2.7,2.45),(.48,.42,.9),150,4.4)]:
    bpy.ops.object.light_add(type="AREA",location=loc)
    obj = bpy.context.object
    obj.name, obj.data.color, obj.data.energy, obj.data.size = name, rgb, power, size
    aim(obj,(2,0,1.5))
bpy.ops.object.camera_add(location=(.15,-8.4,2.72))
camera = bpy.context.object
camera.data.lens = 35
aim(camera,(.21,.2,1.56))
scene.camera = camera
sweep = [(-22,-.58),(3,-.58)] + [(3+4*sin(i*pi/40),3.42-4*cos(i*pi/40)) for i in range(1,21)] + [(7,16)]
backdrop = bpy.data.meshes.new("Seamless studio")
backdrop.from_pydata([(x,y,z) for y,z in sweep for x in (-24,24)],[],
                     [(2*i,2*i+1,2*i+3,2*i+2) for i in range(len(sweep)-1)])
studio=bpy.data.objects.new("Cyclorama",backdrop)
scene.collection.objects.link(studio)
backdrop.materials.append(textile("Studio velvet",(.015,.009,.019)))
for face in backdrop.polygons:
    face.use_smooth=True
scene.world = bpy.data.worlds.new("Amethyst studio")
scene.world.color = (.055,.035,.06)
scene.render.engine = 'CYCLES'
scene.cycles.samples = 32
scene.cycles.use_denoising = True
scene.render.resolution_x,scene.render.resolution_y = 1600,1000
scene.render.resolution_percentage = 100
bpy.ops.object.select_all(action='DESELECT')
for obj in rig.objects:
    obj.select_set(True)
bpy.ops.wm.save_as_mainfile(filepath=str(HERE/"standard.blend"),compress=True)
bpy.ops.export_scene.gltf(filepath=str(ROOT/"public/models/standard.glb"),use_selection=True,
                          export_attributes=True,export_animations=False)
