from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates, zoom
from PIL import Image

out = Path("public/keep")
rng = np.random.default_rng(714)
rows, cols = 1024, 2048
z, x = np.mgrid[61:205:1024j, -144:144:2048j].astype('f')
step = 144 / (rows - 1)


def field(scale, u=x, v=z):
    grid = rng.standard_normal((256, 256), dtype=np.float32)
    return map_coordinates(grid, [v / scale, u / scale], order=3, mode="grid-wrap")


def ramp(a, b, t):
    y = np.clip((t - a) / (b - a), 0, 1)
    return y * y * (3 - 2 * y)


u = x + field(12) * 2.5 + field(3) * .54
v = z + field(11) * 2 + field(2) * .27
h = np.full_like(x, -19)
for depth, size, span in [(174, 33, 31), (133, 21, 24), (104, 11, 18), (81, 5, 15)]:
    for a in np.arange(-150, 152, span * .91):
        px = a + rng.uniform(-8, 8)
        pz = depth + rng.uniform(-7, 7)
        high = size * rng.uniform(.65, 1.28)
        if depth < 120:
            high -= 13 * np.exp(-((px - 6) / 21) ** 2)
        dx, dz = (u - px) / span, (v - pz) / span
        h = np.maximum(h, high - 1.18 * (size + 5) * np.sqrt(dx * dx + dz * dz))
h = np.maximum(h, 27 - np.hypot((u - 18) * 1.14, (v - 144) * .9))
h = np.maximum(h, -11 + 3 * field(20))
strength = .45 + ramp(-6, 23, h)
for scale in [11, 5.5, 2.75, 1.375, .688, .344, .172]:
    ridge = np.abs(field(scale, u + .39 * v, v * .65))
    h += strength * (.68 - ridge) * scale ** .78 * .52
h = gaussian_filter(h, .72)
for i in range(12):
    dz, dx = np.gradient(h, step)
    h += np.clip(np.hypot(dx, dz) - .65, 0, 1) * (gaussian_filter(h, 1) - h) * .33
mesh = zoom(gaussian_filter(h, 1.55), (257 / rows, 513 / cols), order=1)
np.round(mesh * 512).astype('<i2').tofile(out / "ridge.bin")
dz, dx = np.gradient(h, step)
ny = 1 / np.sqrt(1 + dx * dx + dz * dz)
shadow = np.zeros_like(h)
for k in np.unique(np.geomspace(1, 330, 48).astype(int)):
    other = np.roll(h, (-k, -round(k * .44)), axis=(0, 1))
    shadow = np.maximum(shadow, (other - h) / (step * k))
sun = np.maximum(0, (.32 - .44 * dx - dz) * ny) * (1 - ramp(.2, .46, shadow))
occlusion = np.zeros_like(h)
for radius in [2, 7, 19, 39]:
    occlusion += (h - gaussian_filter(h, radius)) / (radius * step)
grit = field(.32)
snow = ramp(4, 16, h + 2.4 * field(5) + grit) * ramp(.41, .77, ny + .09 * grit - .13 * occlusion)
shade = np.clip(.49 + .34 * ny + occlusion * .28 + .055 * grit, .14, 1)
data = np.stack([shade, sun, snow], axis=-1)
Image.fromarray((255 * np.clip(data, 0, 1)).astype('uint8')).save(out / "strata.webp", quality=94)
