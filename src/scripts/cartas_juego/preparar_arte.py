# Prepara el arte en pixel art de las cartas de juego:
# quita el fondo blanco exterior (relleno desde los bordes) y recorta al contenido.
# Uso: python -I preparar_arte.py <entrada.png> <salida.png>
import sys
import numpy as np
import pymupdf

src, dst = sys.argv[1], sys.argv[2]
p = pymupdf.Pixmap(src)
if p.alpha == 0:
    p = pymupdf.Pixmap(p, 1)
a = np.frombuffer(p.samples, dtype=np.uint8).reshape(p.height, p.width, 4).copy()
white = (a[:, :, :3].astype(int).sum(axis=2) >= 760) | (a[:, :, 3] == 0)

# Relleno por inundación desde el borde, solo por píxeles blancos (los brillos interiores se conservan)
bg = np.zeros_like(white)
bg[0, :] = white[0, :]; bg[-1, :] = white[-1, :]; bg[:, 0] = white[:, 0]; bg[:, -1] = white[:, -1]
while True:
    grow = bg.copy()
    grow[1:, :] |= bg[:-1, :]; grow[:-1, :] |= bg[1:, :]
    grow[:, 1:] |= bg[:, :-1]; grow[:, :-1] |= bg[:, 1:]
    grow &= white
    if (grow == bg).all():
        break
    bg = grow
a[bg, 3] = 0

ys, xs = np.where(a[:, :, 3] > 0)
a = a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
out = pymupdf.Pixmap(pymupdf.csRGB, a.shape[1], a.shape[0], a.tobytes(), 1)
out.save(dst)
print(dst, a.shape[1], a.shape[0])
