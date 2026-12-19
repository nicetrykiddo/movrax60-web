import bpy
import bmesh
from math import pi, cos, sin, radians
from mathutils import Vector
import random
import os

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = int(os.getenv("SPP", "24"))
scene.cycles.max_bounces = 4
scene.cycles.sample_clamp_indirect = 2
scene.cycles.use_denoising = True
prefs = bpy.context.preferences.addons["cycles"].preferences
try:
    prefs.compute_device_type = "OPTIX"
    prefs.refresh_devices()
    if any(d.type == "OPTIX" for d in prefs.devices):
        for dev in prefs.devices:
            dev.use = dev.type == "OPTIX"
        scene.cycles.device = "GPU"
except (RuntimeError, TypeError):
    pass
scene.world = bpy.data.worlds.new("Dusk")
scene.world.color = (0.135, 0.218, 0.39)
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.view_settings.exposure = 0.3
random.seed(536)


def finish(name, c, rough, metal=0, glow=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nodes = m.node_tree.nodes
    link = m.node_tree.links.new
    p = nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (*c, 1)
    p.inputs["Roughness"].default_value = rough
    p.inputs["Metallic"].default_value = metal
    if glow:
        p.inputs["Emission Color"].default_value = (*c, 1)
        p.inputs["Emission Strength"].default_value = glow
        return m
    co = nodes.new("ShaderNodeTexCoord")

    def noise(scale):
        n = nodes.new("ShaderNodeTexNoise")
        n.inputs["Scale"].default_value = scale
        n.inputs["Detail"].default_value = 6
        n.inputs["Roughness"].default_value = 0.71
        n.inputs["Distortion"].default_value = 0.43
        link(co.outputs["Object"], n.inputs["Vector"])
        return n.outputs["Fac"]

    ramp = nodes.new("ShaderNodeValToRGB")
    a, b = ramp.color_ramp.elements
    a.position = 0.29
    b.position = 0.69
    a.color = (*(k * 0.28 for k in c), 1)
    b.color = (*(k * 1.6 for k in c), 1)
    link(noise(3.1), ramp.inputs["Fac"])
    link(ramp.outputs[0], p.inputs["Base Color"])
    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.54
    bump.inputs["Distance"].default_value = 0.014 if not metal else 0.003
    link(noise(39), bump.inputs["Height"])
    link(bump.outputs[0], p.inputs["Normal"])
    return m


mats = [
    finish("Slate", (0.184, 0.191, 0.197), 0.68),
    finish("Basalt", (0.056, 0.066, 0.08), 0.34),
    finish("Limestone", (0.44, 0.395, 0.334), 0.72),
    finish("Gilt", (0.633, 0.344, 0.099), 0.31, 0.71),
    finish("Amber", (1, 0.36, 0.087), 0.21, 0, 7),
    finish("Paving", (0.12, 0.128, 0.15), 0.29),
]
bm = bmesh.new()


def box(x, y, h, w, d, t, m=0, a=0):
    verts = bmesh.ops.create_cube(bm, size=1)["verts"]
    for v in verts:
        u, r, z = v.co
        v.co = (
            x + w * u * cos(a) - t * z * sin(a),
            y + d * r,
            h + w * u * sin(a) + t * z * cos(a),
        )
        for f in v.link_faces:
            f.material_index = m


def column(x, y, h, r, length, m=0, segments=12):
    verts = bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segments,
        radius1=r,
        radius2=r,
        depth=length,
    )["verts"]
    for v in verts:
        v.co += Vector((x, y, h))
        for f in v.link_faces:
            f.material_index = m


def rib(x, y, h, r, t, d, m):
    for i in range(23):
        angle = pi * (i + 0.5) / 23
        box(
            x + r * cos(angle),
            y,
            h + r * sin(angle),
            r * 0.138,
            d,
            t,
            m,
            angle + pi / 2,
        )


def spire(x, y, h, r, depth, mat=1):
    verts = bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=12,
        radius1=r,
        radius2=0.04,
        depth=depth,
    )["verts"]
    for v in verts:
        v.co += Vector((x, y, h + depth / 2))
        for face in v.link_faces:
            face.material_index = mat


def tower():
    column(0, 0, 0, 2.45, 19, 0, 24)
    for h in (-4, -0.2, 3.6, 7.4, 9.45):
        for dh, r, t, mat in [
            (0, 2.63, 0.28, 1),
            (0.19, 2.76, 0.085, 3),
            (0.31, 2.68, 0.14, 2),
        ]:
            column(0, 0, h + dh, r, t, mat, 24)
    column(0, 0, 8.5, 2.78, 1.8, 1, 24)
    column(0, 0, 9.42, 3.05, 0.19, 2, 24)
    spire(0, 0, 9.52, 3.15, 7.8)
    column(0, 0, 17.52, 0.058, 1.28, 3, 8)
    for j in range(12):
        a = pi * j / 6
        x, y = 2.45 * cos(a), 2.45 * sin(a)
        column(x, y, 0, 0.246, 18.89, 2, 8)
        column(x, y, 9.42, 0.45, 1.82, 0, 8)
        column(x, y, 10.28, 0.513, 0.12, 3, 8)
        spire(x, y, 10.34, 0.55, 2.4)
        for i in range(3):
            b = a + pi / 12
            u, v = 2.42 * cos(b), 2.42 * sin(b)
            h = i * 3.8 - 2.05
            column(u, v, h, 0.245, 2.61, 1, 8)
            column(
                u * 1.068,
                v * 1.068,
                h,
                0.107,
                2.05,
                4 if random.random() < 0.38 else 2,
                8,
            )
        column(x * 1.125, y * 1.125, 8.36, 0.17, 1.41, 2, 8)


turret = os.getenv("ASSET") == "tower"
if turret:
    tower()
else:
    for k in range(8):
        for j in range(4):
            x = (k - 3.5) * 1.12
            box(
                x,
                (j + 0.5) * 1.2,
                -2.4 + random.uniform(-0.006, 0.006),
                1.112,
                1.192,
                0.24,
                5,
            )
    for s in (-1, 1):
        x = 4.18 * s
        box(x, 2.4, -1.98, 0.83, 4.8, 0.72)
        for r, h, t, m in [
            (0.94, -1.63, 0.12, 2),
            (0.85, -1.52, 0.09, 1),
            (0.89, -1.44, 0.078, 3),
        ]:
            box(x, 2.4, h, r, 4.8, t, m)
        for i in range(13):
            box(x, i * 0.4, -1.9, 0.87, 0.389, 0.39, 1)
        for i in range(10):
            box(x, 0, -1.86 + i * 0.7, 1.05, 1.1, 0.695, 0)
        for j in range(5):
            y = (j - 2) * 0.246
            xx = x - s * (0.54 + (0.17 if j == 2 else 0))
            radius = 0.19 if j == 2 else 0.124
            column(xx, y, 1.25, radius, 5.68, 1 if j % 2 else 2)
            for sign in (-1, 1):
                for h, r, l, m in [
                    (2.31, 1.1, 0.054, 3),
                    (2.44, 1.13, 0.14, 0),
                    (2.57, 1.38, 0.11, 2),
                    (2.68, 1.48, 0.07, 3),
                    (2.81, 1.63, 0.17, 0),
                ]:
                    column(xx, y, 1.25 + h * sign, r * radius, l, m)
        for h, w, t, m in [
            (-2, 1.85, 0.5, 1),
            (-1.73, 1.92, 0.095, 2),
            (-1.62, 1.78, 0.12, 3),
            (4.16, 1.65, 0.2, 0),
            (4.33, 1.84, 0.14, 2),
            (4.44, 1.92, 0.07, 3),
            (4.56, 1.95, 0.17, 0),
        ]:
            box(x, 0, h, w, w * 0.83, t, m)
        for d in [-1, 1]:
            xx = x - 0.63 * s
            box(xx, d * 0.72, 1.33, 0.17, 0.17, 5.32, 1)
        for j in range(1, 12):
            column(x, 0.4 * j, -1.98, 0.083, 0.69, 2, 8)
        for z, r, l, m in [
            (0.21, 0.24, 0.13, 1),
            (0.31, 0.21, 0.08, 3),
            (0.68, 0.137, 0.69, 4),
            (1.06, 0.19, 0.08, 3),
            (1.16, 0.14, 0.14, 1),
            (1.28, 0.072, 0.11, 3),
        ]:
            column(s * 3.03, 0, z, r, l, m)
        box(3.28 * s, 0, 0.18, 0.7, 0.19, 0.17, 3)
        for i in range(5):
            a = i * pi * 0.4
            column(s * 3.03 + 0.161 * cos(a), 0.161 * sin(a), 0.68, 0.017, 0.7, 3, 6)
        for offset in (-0.052, 0.052):
            box(s * 2.68 + offset, 2.4, -2.276, 0.028, 4.8, 0.012, 3)
        for y in (1.52, 3.28):
            column(x, y, 1.55, 0.096, 5.95, 1)
            column(x, y, 4.5, 0.153, 0.19, 3)
        for h, w in [(5.14, 0.31), (5.43, 0.18), (5.6, 0.1)]:
            box(x, 2.4, h, 1.14, 4.8, w, 0)
    for r, d, m, t, y in [
        (4.16, 1.29, 0, 0.76, 0),
        (3.77, 0.82, 2, 0.15, 0),
        (3.62, 0.59, 3, 0.093, 0),
        (3.49, 0.44, 1, 0.19, 0),
        (3.36, 0.25, 2, 0.12, 0),
        (4.24, 0.12, 3, 0.082, -0.69),
        (4.24, 0.12, 3, 0.082, 0.69),
    ]:
        rib(0, y, 4.635, r, t, d, m)
    for i in range(17):
        a = pi * (i + 0.5) / 17
        box(4.2 * cos(a), 2.4, 4.62 + 4.2 * sin(a), 0.789, 4.8, 0.21, 1, a + pi / 2)

mesh = bpy.data.meshes.new("Arcade")
bm.to_mesh(mesh)
bm.free()
o = bpy.data.objects.new("Tower" if turret else "Arcade", mesh)
scene.collection.objects.link(o)
for m in mats:
    mesh.materials.append(m)
bpy.context.view_layer.objects.active = o
o.select_set(True)
mod = o.modifiers.new("Worn edges", "BEVEL")
mod.width = 0.024
mod.segments = 1
mod.use_clamp_overlap = False
mod.limit_method = "ANGLE"
mod.angle_limit = 0.77
bpy.ops.object.modifier_apply(modifier=mod.name)
print("Packing", len(o.data.polygons), flush=True)
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.smart_project(
    angle_limit=1.32,
    island_margin=0.0016,
    margin_method="FRACTION",
    rotate_method="AXIS_ALIGNED",
)
bpy.ops.object.mode_set(mode="OBJECT")
print("Packed", flush=True)
bpy.ops.export_scene.gltf(
    filepath="/tmp/tower.glb" if turret else "/tmp/arcade.glb",
    export_format="GLB",
    use_selection=True,
    export_materials="NONE",
    export_texcoords=True,
    export_normals=True,
)
for n in [] if turret else (-1, 1):
    other = o.copy()
    other.location.y = n * 4.8
    scene.collection.objects.link(other)
    other.select_set(False)


def light(kind, pos, c, p, size, aim):
    data = bpy.data.lights.new(kind, kind)
    data.color = c
    data.energy = p
    if kind == "AREA":
        data.size = size
    if kind == "POINT":
        data.shadow_soft_size = size
    if kind == "SUN":
        data.angle = size
    lamp = bpy.data.objects.new(kind, data)
    scene.collection.objects.link(lamp)
    lamp.location = pos
    lamp.rotation_euler = (
        (Vector(aim) - lamp.location).to_track_quat("-Z", "Y").to_euler()
    )


light("SUN", (9, 3, 6), (0.57, 0.73, 1), 3.5, 0.074, (0, 0, 0))
for s in (-1, 1):
    light("AREA", (s * 6, 2, 3), (0.49, 0.68, 1), 490, 4, (0, 2, 0))
    for y in (-4.8, 0, 4.8):
        light("POINT", (s * 2.74, y, 0.8), (1, 0.43, 0.132), 57, 0.24, (0, 0, 0))
size = int(os.getenv("SIZE", "2560"))
for kind in ["COMBINED"] if turret else ["COMBINED", "NORMAL", "ROUGHNESS"]:
    color = kind == "COMBINED"
    img = bpy.data.images.new(
        kind, width=size, height=size, alpha=False, float_buffer=color
    )
    if not color:
        img.colorspace_settings.name = "Non-Color"
    for m in mats:
        t = m.node_tree.nodes.new("ShaderNodeTexImage")
        t.image = img
        m.node_tree.nodes.active = t
    scene.cycles.samples = int(os.getenv("SPP", "24")) if color else 1
    print(kind, flush=True)
    bpy.ops.object.bake(type=kind, margin=3, margin_type="EXTEND")
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    path = ("/tmp/tower-" if turret else "/tmp/bay-") + kind + ".png"
    if color:
        img.save_render(path, scene=scene)
    else:
        img.filepath_raw = path
        img.file_format = "PNG"
        img.save()
