"""Dibuja la sombra del suelo de cada carta de juego a la medida de su objeto (capa «Sombra arte»).
Uso: python dibujar_sombras.py CARPETA_SALIDA [Chaleco_1 ...]
La sombra sale de la silueta del PNG de src/Cartas_arte: nunca es más ancha que el objeto y es más
oscura donde el objeto está más cerca del suelo. Imprime la posición (x, y) en la que va cada PNG.
"""
import sys, os
import numpy as np, pymupdf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from dibujar_armas import png

ARTE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'Cartas_arte')
COLOR, ALFA = (13, 19, 18), 0.84          # los de la sombra de la plantilla (la capa va además al 55 %)
# Caja del arte dentro de la carta: izquierda, arriba, derecha, base
CAJAS = {'Persecutor': (271, 630, 1091, 1000), 'Cavalier': (271, 613, 1091, 1000), 'Lifer': (271, 584, 1091, 1000),
         'Adjudicator': (251, 601, 1111, 1000), 'Daga': (301, 564, 1061, 1000),
         'Chaleco_1': (511, 619, 851, 1000), 'Chaleco_2': (487, 598, 876, 1000), 'Chaleco_3': (447, 597, 915, 1000),
         'Mochila_1': (511, 637, 852, 1000), 'Mochila_2': (479, 589, 883, 1000), 'Mochila_3': (453, 558, 909, 1000),
         'Botiquin': (401, 465, 961, 1000), 'Venda': (365, 660, 996, 1260), 'Granada': (427, 440, 934, 1000),
         'Municion_ligera': (294, 682, 1068, 1260), 'Municion_pesada': (298, 560, 1063, 1260)}


def silueta(nombre, w, h):
    p = pymupdf.Pixmap(os.path.join(ARTE, nombre + '.png'))
    a = np.frombuffer(p.samples, dtype=np.uint8).reshape(p.height, p.width, p.n)[:, :, 3] > 60
    ys, xs = np.where(a.any(1))[0], np.where(a.any(0))[0]
    a = a[ys[0]:ys[-1] + 1, xs[0]:xs[-1] + 1]
    return a[(np.arange(h) * a.shape[0] // h)][:, (np.arange(w) * a.shape[1] // w)]


def suavizar(m, sigma, eje):
    r = int(sigma * 3); k = np.exp(-np.arange(-r, r + 1) ** 2 / (2 * sigma ** 2)); k /= k.sum()
    return np.apply_along_axis(lambda v: np.convolve(np.pad(v, r), k, 'valid'), eje, m)


def sombra(nombre):
    x0, y0, x1, y1 = CAJAS[nombre]; w, h = x1 - x0, y1 - y0
    a = silueta(nombre, w, h)
    altura = np.where(a.any(0), np.argmax(a[::-1], axis=0), h)            # distancia al suelo de cada columna
    if nombre.startswith('Municion'):                                  # la etiqueta no da sombra: solo las balas
        c = np.where(altura < 40)[0]; altura = altura[c[0]:c[-1] + 1]; x0 += int(c[0]); w = len(altura)
    fuerza = 0.30 + 0.70 * np.exp(-altura / 110)
    k = np.pad(fuerza, 60, mode='edge'); fuerza = suavizar(k, 20, 0)[60:-60]
    ry = min(42, max(26, w * 0.07)); alto = int(ry * 2 + 80); cy = alto / 2
    x = np.arange(w) + .5; y = np.arange(alto) + .5
    rx = w / 2 - 14                                                    # margen para que el difuminado quede dentro
    media = ry * np.sqrt(np.clip(1 - ((x - w / 2) / rx) ** 2, 0, 1))
    m = np.clip(media[None, :] - np.abs(y - cy)[:, None] + .5, 0, 1) * fuerza[None, :]
    m = suavizar(suavizar(m, 13, 0), 13, 1)
    borde = np.clip(np.minimum(x, w - x) / 16, 0, 1)                      # nada fuera del ancho del objeto
    m = m * borde[None, :] * ALFA
    im = np.zeros((alto, w, 4), np.uint8); im[:, :, :3] = COLOR; im[:, :, 3] = (m * 255).round()
    f = np.where(im[:, :, 3].any(1))[0]; c = np.where(im[:, :, 3].any(0))[0]
    return im[f[0]:f[-1] + 1, c[0]:c[-1] + 1], x0 + int(c[0]), int(y1 - 4 - cy) + int(f[0])


if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    for n in (sys.argv[2:] or CAJAS):
        im, x, y = sombra(n); png(os.path.join(out, n + '.png'), im)
        print(f'{n}: [{x}, {y}],  // {im.shape[1]} x {im.shape[0]}')
