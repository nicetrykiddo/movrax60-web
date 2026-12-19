import numpy as np
from scipy.ndimage import gaussian_filter
from PIL import Image

rng = np.random.default_rng(1208)
size = 1024


def noise(radius):
    v = gaussian_filter(rng.standard_normal((size, size)), radius, mode="wrap")
    return v / np.std(v)


grain = noise(.34)
layer = noise(18) + .55 * noise(5) + .33 * noise(2) + .14 * grain
vein = np.exp(-np.abs(noise(50) + layer * .22) * 19)
pits = np.maximum(0, noise(1.1) - 1.68)
height = np.tanh(layer) * .66 - pits * .23 + .06 * grain + .14 * vein
dy, dx = np.gradient(height)
value = .49 + .12 * layer + .17 * vein - .31 * pits + .073 * grain
pixels = np.stack((.5 - dx, .5 - dy, value), axis=-1)
Image.fromarray((255 * np.clip(pixels, 0, 1)).astype('uint8')).save('public/keep/slate.webp', quality=89)
