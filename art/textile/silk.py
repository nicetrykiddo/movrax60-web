import bpy, json, os, random, math
import numpy as np
from pathlib import Path
from mathutils import Vector
from math import pi, tau, sin, cos

root = Path.cwd()
sc = bpy.context.scene
for o in sc.objects:
    o.hide_render = True
prefs = bpy.context.preferences.addons["cycles"].preferences
sc.cycles.device = "CPU"
try:
    prefs.compute_device_type = "OPTIX"
    prefs.refresh_devices()
    if any(d.type == "OPTIX" for d in prefs.devices):
        for device in prefs.devices:
            device.use = device.type == "OPTIX"
        sc.cycles.device = "GPU"
except (RuntimeError, TypeError):
    pass
sc.cycles.use_denoising = True
sc.cycles.denoising_use_gpu = sc.cycles.device == "GPU"
sc.cycles.denoiser = "OPENIMAGEDENOISE"
sc.cycles.use_adaptive_sampling = True
sc.cycles.adaptive_threshold = 0.008
sc.cycles.max_bounces = 5
sc.cycles.diffuse_bounces = 2
sc.cycles.glossy_bounces = 3
sc.cycles.sample_clamp_indirect = 3
sc.cycles.blur_glossy = 0.5
sc.view_settings.view_transform = "AgX"
sc.view_settings.look = "AgX - Medium High Contrast"
sc.view_settings.exposure = -0.67
sc.world.color = (0.034, 0.052, 0.11)
sc.render.filter_size = 1.15
rng = np.random.default_rng(14329)
random.seed(3123)


def mat(name, c, r=0.5, s=0.25, a=0.35, m=0):
    t = bpy.data.materials.new(name)
    t.use_nodes = True
    p = t.node_tree.nodes["Principled BSDF"]
    for nm, val in [
        ("Base Color", (*c, 1)),
        ("Roughness", r),
        ("Sheen Weight", s),
        ("Sheen Roughness", 0.54),
        ("Sheen Tint", (*(np.array(c) * 0.55 + 0.24), 1)),
        ("Anisotropic", a),
        ("Metallic", m),
    ]:
        p.inputs[nm].default_value = val
    return t


def weave(mat, amount):
    t = mat.node_tree

    def n(name):
        return t.nodes.new("ShaderNode" + name)

    def conn(a, b):
        t.links.new(a, b)

    def f(op, x, y=0):
        b = n("Math")
        b.operation = op
        for i, v in enumerate((x, y)):
            if isinstance(v, (int, float)):
                b.inputs[i].default_value = v
            else:
                conn(v, b.inputs[i])
        return b.outputs[0]

    c = n("TexCoord")
    uv = c.outputs["UV"]
    pos = n("SeparateXYZ")
    conn(uv, pos.inputs[0])

    def noise(k, detail=2):
        a = n("TexNoise")
        a.inputs["Scale"].default_value = k
        a.inputs["Detail"].default_value = detail
        a.inputs["Roughness"].default_value = 0.63
        conn(uv, a.inputs[0])
        return a.outputs[0]

    u = f("ADD", f("MULTIPLY", pos.outputs[0], 525), f("MULTIPLY", noise(88), 0.43))
    v = f("ADD", f("MULTIPLY", pos.outputs[1], 413), f("MULTIPLY", noise(97), 0.43))

    def rib(k, p):
        height = f("ADD", 0.53, f("MULTIPLY", f("COSINE", f("MULTIPLY", tau, k)), 0.47))
        top = f(
            "ADD",
            0.67,
            f(
                "MULTIPLY",
                0.33,
                f("COSINE", f("MULTIPLY", pi / 2, f("SUBTRACT", p, f("FLOOR", k)))),
            ),
        )
        return f("MULTIPLY", height, top)

    twill = f("MAXIMUM", rib(u, v), rib(v, f("ADD", u, 1.0)))
    fiber = noise(4900, 1)
    result = f("ADD", twill, f("MULTIPLY", fiber, 0.38))
    b = n("Bump")
    b.inputs["Distance"].default_value = 0.0028
    b.inputs["Strength"].default_value = amount
    conn(result, b.inputs["Height"])
    bsdf = t.nodes["Principled BSDF"]
    conn(b.outputs[0], bsdf.inputs["Normal"])
    v = f(
        "ADD",
        f("MULTIPLY", result, 1.04),
        f("ADD", 0.095, f("MULTIPLY", noise(220, 3), 0.32)),
    )
    dye = n("VectorMath")
    dye.operation = "SCALE"
    dye.inputs[0].default_value = bsdf.inputs["Base Color"].default_value[:3]
    conn(v, dye.inputs["Scale"])
    conn(dye.outputs[0], bsdf.inputs["Base Color"])


silk = mat("Crimson", (0.35, 0.006, 0.016), 0.56, 0.235, 0.42)
weave(silk, 0.68)
white = mat("Ivory", (0.89, 0.765, 0.572), 0.39, 0.27, 0.68)
ink = mat("Carbon", (0.004, 0.005, 0.008), 0.68, 0.05, 0.2)
edge = mat("Edge", (0.81, 0.666, 0.48), 0.4, 0.34, 0.52)
core = mat("Couching", (0.41, 0.304, 0.22), 0.62, 0.15, 0.2)
red = mat("Stitch", (0.57, 0.021, 0.039), 0.47, 0.24, 0.3)


def mesh(name, v, faces, mats, ids=None, uv=None):
    data = bpy.data.meshes.new(name)
    v = np.asarray(v, dtype="f").reshape(-1, 3)
    faces = np.asarray(faces, dtype="i")
    verts = data.vertices
    verts.add(len(v))
    verts.foreach_set("co", v.ravel())
    data.loops.add(faces.size)
    data.loops.foreach_set("vertex_index", faces.ravel())
    data.polygons.add(len(faces))
    data.polygons.foreach_set(
        "loop_start", np.arange(0, faces.size, faces.shape[1], dtype="i")
    )
    data.polygons.foreach_set("use_smooth", np.ones(len(faces), dtype=bool))
    for a in mats:
        data.materials.append(a)
    if ids is not None:
        data.polygons.foreach_set("material_index", np.array(ids, dtype="i").ravel())
    data.update()
    if uv is not None:
        m = data.uv_layers.new()
        m.data.foreach_set("uv", np.array(uv, dtype="f")[faces.ravel()].ravel())
    obj = bpy.data.objects.new(name, data)
    sc.collection.objects.link(obj)
    return obj


def shape(x, z):
    s, c = np.sin, np.cos
    q = x - z * 0.39
    d = (
        0.185 * s(4.13 * q + 0.19 * z * z + 0.32)
        + 0.107 * s(2.95 * x + 1.62 * z + 2.4)
        + 0.083 * s(x * 4.77 + z * 1.34 + 0.73)
    )
    d += 0.049 * s(7.57 * q - 1.87 * z + 0.35 * x) * (0.6 + 0.53 * c(z + x * 0.75))
    d += (
        0.032
        * s(11.2 * x - 3.1 * z + 0.47 * s(x * 4.2))
        * (0.54 + 0.46 * s(z * 5.6 - 0.78))
    )
    d += 0.013 * s(19.8 * q - 1.47 * x - 4 * z) * (0.52 + 0.42 * c(z * 4.3 + x * 2.1))
    d += (
        0.005
        * s(36 * x - 13 * z + 3 * s(x * 3.2 + z))
        * (0.51 + 0.46 * s(x * 4 + z * 7))
    )
    d += 0.141 * np.maximum(x - 1.04, 0) * s(x * 5 + z * 5 - 0.9)
    return np.stack(
        (
            x + 0.058 * z + 0.046 * c(2 * z + 2.2 * x),
            d,
            z
            + 0.069 * s(x * 3.56 + z * 0.85)
            - 0.002 * x
            + 0.038 * s(6 * x - 1.75 * z),
        ),
        axis=-1,
    )


def lift(x, z, h=0.0):
    p = shape(x, z)
    if np.isscalar(h) and h == 0:
        return p
    N = np.cross(shape(x + 0.00005, z) - p, shape(x, z + 0.00005) - p)
    N /= np.linalg.norm(N, axis=-1, keepdims=True)
    return p + np.asarray(h)[..., None] * N


width, height = 4.66, 3.53


def loc(u, v):
    return (u - 0.5) * width, (v - 0.5) * height


def fromart(q):
    return loc((q[..., 0] / 1254 + 0.21) / 1.42, (q[..., 1] / 1254 + 0.155) / 1.31)


def grid(w, h):
    v, u = np.mgrid[0 : h + 1, 0 : w + 1]
    i = (v * (w + 1) + u)[:-1, :-1].ravel()
    return u.ravel() / w, v.ravel() / h, np.stack((i, i + 1, i + w + 2, i + w + 1), 1)


u, v, quads = grid(656, 494)
x, z = loc(u, v)
away = np.minimum(0.5 * width - np.abs(x), 0.5 * height - np.abs(z))
h = 0.007 * np.exp(-np.square((away - 0.023) / 0.015)) + 0.008 * np.exp(
    -np.square((away - 0.061) / 0.014)
)
h += 0.00039 * (
    np.sin(149 * x + 12 * z) * np.cos(122 * z + 9 * x)
) + 0.00013 * rng.normal(size=len(x))
body = mesh("Silk", lift(x, z, h), quads, [silk], uv=np.stack((u, v), 1))
s = body.modifiers.new("Backing", "SOLIDIFY")
s.thickness = 0.005
s.use_rim = True


def thread(name, ends, size, base, rise, material, n=7, radius=0.88):
    ends = np.asarray(ends, dtype=np.float32)
    a, b = ends[:, 0], ends[:, 1]
    delta = b - a
    perp = np.stack((-delta[:, 1], delta[:, 0]), 1)
    perp /= np.linalg.norm(perp, axis=-1, keepdims=True).clip(0.00001)
    t = np.linspace(0.0, 1.0, n)[None, :, None]
    p = a[:, None] + t * delta[:, None]
    arch = np.sin(t * pi)
    angle = np.linspace(-pi / 2, pi / 2, 5)
    wid = np.sin(angle)
    crown = np.cos(angle)
    wav = rng.uniform(0.91, 1.12, (len(a), 1, 1))
    crest = base + arch**0.53 * rise * wav
    radius = size * wav * (radius + (1 - radius) * arch)
    path = (
        p[:, :, None, :]
        + perp[:, None, None, :]
        * (wid * radius + arch * rng.normal(0, size * 0.081, (len(a), 1, 1)))[..., None]
    )
    h = crest + crown * radius * 0.97
    pos = lift(*path.reshape(-1, 2).T, h.ravel())
    k = np.arange(len(a) * n * 5).reshape(-1, n, 5)[:, :-1, :-1].ravel()
    f = np.stack((k, k + 5, k + 6, k + 1), 1)
    return mesh(name, pos, f, [material])


data = json.loads((root / "art/pin/enamel.json").read_text())
paths = []
for group in data:
    for r in group:
        paths.append(np.stack(fromart(np.array(r)), axis=1))


def tatami(paths, angle, spacing, step, mat):
    rot = np.array([[cos(angle), -sin(angle)], [sin(angle), cos(angle)]])
    rows = {}
    for path in paths:
        line = path @ rot
        for (x, z), (X, Z) in zip(line, line[1:]):
            for i in range(
                math.ceil(min(z, Z) / spacing), math.ceil(max(z, Z) / spacing)
            ):
                rows.setdefault(i, []).append(x + (X - x) * (i * spacing - z) / (Z - z))
    runs = []
    for i, cross in rows.items():
        y = i * spacing
        cross.sort()
        for l, r in zip(cross[0::2], cross[1::2]):
            offset = ((i * 3 % 7) / 7 - 0.5) * step
            breaks = [l]
            for k in range(
                math.floor((l - offset) / step) + 1, math.ceil((r - offset) / step)
            ):
                j = k * step + offset + random.uniform(-0.0018, 0.0018)
                if j > l + 0.008 and j < r - 0.008:
                    breaks.append(j)
            breaks.append(r)
            for a, b in zip(breaks, breaks[1:]):
                if b - a > 0.0004:
                    runs.append(
                        [
                            [a - 0.0004, y],
                            [b + 0.0004, y + random.uniform(-0.0004, 0.0004)],
                        ]
                    )
    base = np.array(runs) @ rot.T
    a, b = base[:, 0], base[:, 1]
    side = spacing * 0.56 * np.array([-sin(angle), cos(angle)])
    verts = np.stack((a - side, b - side, b + side, a + side), axis=1).reshape(-1, 2)
    mesh(
        "Backing",
        lift(*verts.T, 0.008),
        np.arange(len(verts)).reshape(-1, 4),
        [core if mat == white else ink],
    )
    print("STITCHES", len(runs), flush=True)
    for i in range(0, len(runs), 7000):
        thread(
            "Twill",
            np.asarray(runs[i : i + 7000]) @ rot.T,
            spacing * 0.546,
            0.008,
            0.0053,
            mat,
            n=7,
            radius=0.63,
        )


eyes = [4, 5, 8]
tatami(paths, 0.72, 0.0052, 0.041, white)
tatami([paths[i] for i in eyes], -0.65, 0.0037, 0.03, ink)


def rim(paths, size, step):
    runs = []
    for path in paths:
        d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]
        if d[-1] < 0.058:
            continue
        s = np.linspace(0, d[-1], round(d[-1] / step), endpoint=False)

        def sample(s):
            return np.stack([np.interp(s % d[-1], d, v) for v in path.T], axis=1)

        center = sample(s)
        delta = sample(s + 0.004) - sample(s - 0.004)
        delta = delta / np.linalg.norm(delta, axis=1, keepdims=True).clip(0.0001)
        n = np.stack((delta[:, 1], -delta[:, 0]), axis=1)
        width = size * min(1, d[-1] * 4)
        runs.extend(
            np.stack(
                [
                    center - width * n - delta * 0.002,
                    center + width * n + delta * 0.002,
                ],
                axis=1,
            )
        )
    return runs


thread(
    "Satin border",
    rim([p for i, p in enumerate(paths) if i not in eyes], 0.010, 0.004),
    0.0024,
    0.002,
    0.018,
    edge,
    n=9,
)
thread(
    "Face", rim([paths[i] for i in eyes], 0.0026, 0.003), 0.0019, 0.006, 0.011, ink, n=7
)


def hem():
    source = bpy.data.objects["05 | Double-turned hem stitching"].data
    coords = np.empty((len(source.vertices), 3), dtype="f")
    source.attributes["_CLOTH"].data.foreach_get("vector", coords.ravel())
    coords = coords.reshape(-1, 12, 3)[::2, [0, -1], :2]
    pts = np.stack(loc(*coords.transpose(2, 0, 1)), 2)
    thread("Selvedge", pts, 0.0036, 0.002, 0.006, red, 9)


hem()


def axis(lamp, target):
    lamp.rotation_euler = (
        (Vector(target) - lamp.location).to_track_quat("-Z", "Y").to_euler()
    )


def light(name, loc, col, power, w, h, aim=(0, 0, 0)):
    l = bpy.data.lights.new(name, "AREA")
    l.color = col
    l.energy = power
    l.shape = "RECTANGLE"
    l.size = w
    l.size_y = h
    o = bpy.data.objects.new(name, l)
    sc.collection.objects.link(o)
    o.location = loc
    axis(o, aim)


light("Silk", (-2.6, -1.98, 3.69), (1, 0.94, 0.87), 387, 2.8, 1.15)
light("Moon", (2.7, 1.9, 2.4), (0.49, 0.73, 1), 1280, 3, 0.56)
light("Ice", (4.5, -1.0, 0.57), (0.53, 0.75, 1), 367, 0.56, 3.4)
light("Return", (-0.7, -3.5, -1.17), (0.60, 0.74, 1), 38, 3.8, 1.4)
light("Red", (-3, 0.5, -2.4), (1, 0.16, 0.22), 72, 2, 0.8)
source = [o for o in sc.objects if o.type == "MESH" and not o.hide_render]
surface = mat("Surface", (0.5, 0.5, 0.5))
u, v, quads = grid(208, 160)
x, z = loc(u, v)
away = np.minimum(0.5 * width - np.abs(x), 0.5 * height - np.abs(z))
h = 0.005 * np.exp(-np.square((away - 0.023) / 0.015)) + 0.005 * np.exp(
    -np.square((away - 0.061) / 0.014)
)
target = mesh("Flag", lift(x, z, h), quads, [surface], uv=np.stack((u, v), 1))
bpy.ops.object.select_all(action="DESELECT")
target.select_set(True)
bpy.context.view_layer.objects.active = target
target.data.calc_loop_triangles()
bpy.ops.export_scene.gltf(
    filepath="/tmp/silk.glb",
    export_format="GLB",
    use_selection=True,
    export_materials="NONE",
    export_texcoords=True,
    export_normals=True,
)
for obj in source:
    obj.select_set(True)
node = surface.node_tree.nodes.new("ShaderNodeTexImage")
surface.node_tree.nodes.active = node
res = int(os.getenv("SIZE", 3584))
for kind in os.getenv("MAPS", "COMBINED,NORMAL").split(","):
    print(kind, res, flush=True)
    lighting = kind == "COMBINED"
    t = bpy.data.images.new(
        kind,
        width=res,
        height=round(res * height / width),
        alpha=False,
        float_buffer=lighting,
    )
    node.image = t
    if not lighting:
        t.colorspace_settings.name = "Non-Color"
    sc.cycles.samples = int(os.getenv("SPP", "28")) if lighting else 1
    bpy.ops.object.bake(
        type=kind,
        use_selected_to_active=True,
        cage_extrusion=0.032,
        max_ray_distance=0.078,
        margin=3,
        target="IMAGE_TEXTURES",
    )
    file = "/tmp/" + kind.lower() + ".png"
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGB"
    if lighting:
        t.save_render(file, scene=sc)
    else:
        t.filepath_raw = file
        t.file_format = "PNG"
        t.save()
    print(file, flush=True)
    bpy.data.images.remove(t)
