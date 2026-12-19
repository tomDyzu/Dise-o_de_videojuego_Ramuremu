# Prepara el arte en pixel art de las cartas de juego:
# quita el fondo blanco exterior (relleno desde los bordes) y recorta al contenido.
# Uso: python -I preparar_arte.py <entrada.png> <salida.png> [x0 y0 x1 y1]
#   x0 y0 x1 y1: recorte previo (p. ej. una carta de una página escaneada del PDF antiguo).
#   Con recorte, solo se conserva la pieza más grande (se quitan textos e iconos sueltos de alrededor).
import sys
import numpy as np
import pymupdf

src, dst = sys.argv[1], sys.argv[2]
box = [int(v) for v in sys.argv[3:7]] if len(sys.argv) >= 7 else None
p = pymupdf.Pixmap(src)
if p.alpha == 0:
    p = pymupdf.Pixmap(p, 1)
a = np.frombuffer(p.samples, dtype=np.uint8).reshape(p.height, p.width, 4).copy()
if box:
    x0, y0, x1, y1 = box
    a = a[y0:y1, x0:x1].copy()
white = (a[:, :, :3].astype(int).sum(axis=2) >= 740) | (a[:, :, 3] == 0)


def grow_from(seed, allowed):
    """Relleno por inundación (4 vecinos) desde `seed`, solo por `allowed`."""
    m = seed & allowed
    while True:
        g = m.copy()
        g[1:, :] |= m[:-1, :]; g[:-1, :] |= m[1:, :]
        g[:, 1:] |= m[:, :-1]; g[:, :-1] |= m[:, 1:]
        g &= allowed
        if (g == m).all():
            return m
        m = g


# Fondo: blanco conectado con el borde (los brillos blancos interiores se conservan)
edge = np.zeros_like(white)
edge[0, :] = edge[-1, :] = True; edge[:, 0] = edge[:, -1] = True
bg = grow_from(edge, white)
a[bg, 3] = 0

if box:
    # Quedarse con la pieza más grande
    solid = a[:, :, 3] > 0
    left = solid.copy(); best = None; best_n = 0
    while left.any():
        ys, xs = np.where(left)
        seed = np.zeros_like(left); seed[ys[0], xs[0]] = True
        comp = grow_from(seed, solid)
        n = int(comp.sum())
        if n > best_n:
            best, best_n = comp, n
        left &= ~comp
    a[~best, 3] = 0

ys, xs = np.where(a[:, :, 3] > 0)
a = np.ascontiguousarray(a[ys.min():ys.max() + 1, xs.min():xs.max() + 1])
out = pymupdf.Pixmap(pymupdf.csRGB, a.shape[1], a.shape[0], a.tobytes(), 1)
out.save(dst)
print(dst, a.shape[1], a.shape[0])
