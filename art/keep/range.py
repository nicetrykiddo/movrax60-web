from concurrent.futures import ThreadPoolExecutor
from urllib.request import urlopen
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


def tile(pair):
    x, y = pair
    cache = Path('/tmp') / f'denali-{x}-{y}.png'
    if not cache.exists():
        url = f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/12/{x}/{y}.png'
        with urlopen(url, timeout=16) as response:
            cache.write_bytes(response.read())
    pixels = np.asarray(Image.open(cache), dtype='f')
    return pixels[:,:,0]*256+pixels[:,:,1]+pixels[:,:,2]/256-32768

with ThreadPoolExecutor(6) as pool:
    tiles = list(pool.map(tile, [(x, y) for y in range(1113, 1117) for x in range(325, 333)]))
height = np.block([tiles[i:i + 8] for i in range(0, 32, 8)])

h = (height - 2910) * .0108
h -= 14 * (1 - ramp(62, 100, z))
h += field(.54) * .093 + field(.18) * .044
mesh = zoom(gaussian_filter(h, 1.55), (257 / rows, 513 / cols), order=1)
np.round(mesh * 512).astype('<i2').tofile(out / "ridge.bin")
dz, dx = np.gradient(h, step)
ny = 1 / np.sqrt(1 + dx * dx + dz * dz)
shadow = np.zeros_like(h)
for k in np.unique(np.geomspace(1, 330, 48).astype(int)):
    other = np.roll(h, (-round(k * .37), -k), axis=(0, 1))
    shadow = np.maximum(shadow, (other - h) / (step * k))
sun = np.maximum(0, (.48 - dx - .37 * dz) * ny) * (1 - ramp(.33, .57, shadow))
occlusion = np.zeros_like(h)
for radius in [2, 7, 19, 39]:
    occlusion += (h - gaussian_filter(h, radius)) / (radius * step)
grit = field(.32)
snow = ramp(-4, 14, h + 2 * field(4) + grit) * ramp(.54, .92, ny + .065 * grit - .12 * occlusion)
shade = np.clip(.49 + .34 * ny + occlusion * .28 + .055 * grit, .14, 1)
data = np.stack([shade, sun, snow], axis=-1)
Image.fromarray((255 * np.clip(data, 0, 1)).astype('uint8')).save(out / "strata.webp", quality=98)
