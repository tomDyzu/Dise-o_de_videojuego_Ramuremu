"""Dibuja en pixel art las armas de las cartas (diseños propios, modernos y tecnológicos) y las guarda en src/Cartas_arte.
Uso: python dibujar_armas.py CARPETA_SALIDA [Persecutor Cavalier Lifer Adjudicator Daga]
Cada arma se dibuja plana sobre una rejilla de píxeles, se le pone contorno negro y se gira como el resto del arte.
"""
import sys, os, zlib, struct, math
import numpy as np

OUT = (13, 15, 19)
# metal / polímero oscuro (luz, medio, sombra)
MET = ('8b97a3', '5c6772', '3b434c')
DRK = ('59636e', '363e47', '22282f')
BLK = ('414a54', '272d34', '181c21')
PAL = ('eef2f5', 'bcc6ce', '87939e')
LENS = ('c8f4ff', '3fb6d8', '1b6f92')
LED = '58e0ff'
OSCURO = 0.78                                            # el usuario pidió las armas un poco más oscuras (1 = colores tal cual)
LUCES = LENS + (LED, 'ff5a4d')                           # visores y testigos no se oscurecen


def rgb(h): return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


class Arma:
    def __init__(s, w, h, ox=3, oy=3):
        s.W, s.H, s.ox, s.oy = w + 2 * ox, h + 2 * oy, ox, oy
        s.c = np.zeros((s.H, s.W, 3), int); s.a = np.zeros((s.H, s.W), bool)
        s.Y, s.X = np.mgrid[0:s.H, 0:s.W]

    def mask(s, pts):
        m = np.zeros((s.H, s.W), bool); px, py = s.X + .5 - s.ox, s.Y + .5 - s.oy
        n = len(pts)
        for i in range(n):
            (x1, y1), (x2, y2) = pts[i], pts[(i + 1) % n]
            if y1 == y2: continue
            cr = ((y1 > py) != (y2 > py)) & (px < (x2 - x1) * (py - y1) / (y2 - y1) + x1)
            m ^= cr
        return m

    @staticmethod
    def grow(m):
        g = m.copy()
        g[1:] |= m[:-1]; g[:-1] |= m[1:]; g[:, 1:] |= m[:, :-1]; g[:, :-1] |= m[:, 1:]
        return g

    def pieza(s, pts, col, borde=True):
        """Polígono con luz arriba, sombra abajo y contorno negro."""
        m = s.mask(pts); hi, md, lo = map(rgb, col)
        if borde:
            g = s.grow(m) & ~m; s.c[g] = OUT; s.a |= g
        s.c[m] = md; s.a |= m
        up = m.copy(); up[1:] &= ~m[:-1]
        dn = m.copy(); dn[:-1] &= ~m[1:]
        s.c[dn] = lo; s.c[up] = hi

    def r(s, x, y, w, h, col, borde=True): s.pieza([(x, y), (x + w, y), (x + w, y + h), (x, y + h)], col, borde)

    def px(s, x, y, w, h, hexcol):
        s.c[y + s.oy:y + s.oy + h, x + s.ox:x + s.ox + w] = rgb(hexcol); s.a[y + s.oy:y + s.oy + h, x + s.ox:x + s.ox + w] = True

    def hueco(s, pts):
        """Agujero que deja ver el fondo, con su contorno."""
        m = s.mask(pts); g = s.grow(m) & ~m
        s.c[g] = OUT; s.a[m] = False

    def rail(s, x, y, w):
        s.r(x, y, w, 2, DRK)
        for i in range(x + 1, x + w - 1, 4): s.px(i, y, 2, 1, '0d0f13')

    def ranuras(s, x, y, n, paso, w=2, h=3, incl=1):
        for i in range(n):
            for k in range(h): s.px(x + i * paso + (h - 1 - k) * incl // 1, y + k, w, 1, '101317')

    def velo(s, pts, f):
        """Oscurece (f < 1) o aclara lo ya dibujado dentro del polígono."""
        m = s.mask(pts) & s.a; s.c[m] = (s.c[m] * f).clip(0, 255)

    def oscurecer(s, f):
        luz = np.zeros((s.H, s.W), bool)
        for h in LUCES: luz |= (s.c == np.array(rgb(h))).all(axis=2)
        s.c[~luz] = (s.c[~luz] * f).round().astype(int)
        return s

    def tornillo(s, x, y): s.px(x, y, 1, 1, '0d0f13')


def persecutor():
    T = ('dcc79c', 'b89a68', '85693f')                      # polímero color arena
    a = Arma(114, 50, 3, 3); o = 11
    a.pieza([(18, o + 4), (34, o + 4), (34, o + 10), (18, o + 10)], DRK)                                  # tubo
    a.pieza([(3, o + 2), (22, o + 2), (25, o + 5), (25, o + 12), (18, o + 12), (9, o + 20), (3, o + 20)], T)   # culata
    a.hueco([(9, o + 8), (18, o + 8), (18, o + 10), (10, o + 16), (9, o + 16)])
    a.r(0, o + 1, 3, 20, BLK)
    a.px(12, o + 4, 7, 1, '85693f')
    a.pieza([(36, o + 13), (45, o + 13), (41, o + 31), (31, o + 31), (32, o + 26)], BLK)                  # empuñadura
    for i in range(3): a.px(35 - i // 2, o + 19 + 3 * i, 5, 1, '4b545f')
    a.pieza([(45, o + 14), (56, o + 14), (56, o + 21), (45, o + 21)], DRK); a.hueco([(46, o + 15), (54, o + 15), (54, o + 20), (46, o + 20)])
    a.px(49, o + 15, 1, 3, '59636e')
    a.pieza([(55, o + 13), (67, o + 13), (71, o + 32), (60, o + 32)], MET)                                # cargador
    for i in range(4): a.px(61 + i, o + 17 + 3 * i, 5, 1, '22282f')
    a.r(59, o + 32, 13, 2, BLK)
    a.pieza([(32, o + 6), (68, o + 6), (68, o + 15), (36, o + 15), (32, o + 12)], DRK)                    # cajón inferior
    a.pieza([(30, o), (69, o), (74, o + 4), (74, o + 9), (62, o + 9), (58, o + 6), (30, o + 6)], T)          # carcasa superior
    a.px(46, o + 2, 9, 2, '22282f'); a.px(46, o + 2, 9, 1, '8b97a3')                                      # ventana de expulsión
    a.px(40, o + 10, 6, 2, '181c21'); a.px(41, o + 10, 1, 1, LED); a.px(43, o + 10, 1, 1, LED)            # testigo
    a.tornillo(35, o + 9); a.tornillo(57, o + 12); a.tornillo(64, o + 11)
    a.r(98, o + 4, 12, 3, MET)                                                                          # cañón
    a.pieza([(72, o), (97, o), (100, o + 3), (100, o + 8), (94, o + 12), (72, o + 12)], T)                  # guardamanos
    a.ranuras(76, o + 4, 4, 5, 2, 4); a.px(74, o + 10, 19, 1, '85693f')
    a.pieza([(76, o + 13), (87, o + 13), (83, o + 18), (76, o + 18)], BLK)                                  # tope de mano
    a.r(106, o + 2, 8, 7, BLK); a.px(108, o + 3, 1, 5, '59636e'); a.px(111, o + 3, 1, 5, '59636e')
    a.rail(32, o - 3, 62)
    a.pieza([(44, o - 4), (44, o - 9), (47, o - 11), (60, o - 11), (63, o - 9), (63, o - 4)], BLK)            # mira
    a.pieza([(59, o - 9), (63, o - 9), (63, o - 5), (59, o - 5)], LENS); a.px(48, o - 8, 5, 2, '59636e'); a.px(55, o - 8, 1, 1, LED)
    return a


def cavalier():
    a = Arma(118, 54, 3, 3); o = 13
    B = ('8da0b3', '5f7184', '3f4d5c')                      # acero azulado
    a.pieza([(3, o + 1), (24, o + 1), (30, o + 4), (30, o + 13), (14, o + 13), (9, o + 21), (3, o + 21)], DRK)    # culata
    a.r(0, o, 3, 22, BLK); a.px(8, o + 5, 14, 2, '181c21'); a.px(8, o + 9, 10, 1, '59636e')
    a.pieza([(34, o + 14), (43, o + 14), (39, o + 31), (29, o + 31)], BLK)
    for i in range(3): a.px(33 - i // 2, o + 20 + 3 * i, 5, 1, '4b545f')
    a.pieza([(43, o + 15), (53, o + 15), (53, o + 22), (43, o + 22)], DRK); a.hueco([(44, o + 16), (51, o + 16), (51, o + 21), (44, o + 21)])
    a.px(47, o + 16, 1, 3, '59636e')
    a.pieza([(52, o + 13), (77, o + 13), (77, o + 34), (74, o + 37), (55, o + 37), (52, o + 34)], MET)          # caja de munición
    a.pieza([(56, o + 18), (73, o + 18), (73, o + 26), (56, o + 26)], BLK)                                # contador digital
    for x0, segs in ((59, 'abcdef'), (66, 'afgcde')):
        S = {'a': (0, 0, 4, 1), 'b': (3, 0, 1, 3), 'c': (3, 2, 1, 3), 'd': (0, 4, 4, 1), 'e': (0, 2, 1, 3), 'f': (0, 0, 1, 3), 'g': (0, 2, 4, 1)}
        for q in segs: x, y, w, h = S[q]; a.px(x0 + x, o + 20 + y, w, h, LED)
    a.px(56, o + 30, 17, 1, '3b434c'); a.px(56, o + 33, 17, 1, '3b434c')
    a.pieza([(30, o), (82, o), (82, o + 13), (34, o + 13), (30, o + 9)], B)                                  # cajón
    a.pieza([(44, o + 2), (72, o + 2), (72, o + 7), (48, o + 7)], DRK); a.px(50, o + 4, 18, 1, '8b97a3')
    for x in (34, 40, 76): a.tornillo(x, o + 4)
    a.px(34, o + 9, 6, 1, '3f4d5c'); a.px(76, o + 9, 2, 1, 'ff5a4d')                                      # testigo rojo
    a.r(104, o + 3, 10, 4, MET)
    a.pieza([(82, o - 1), (104, o - 1), (106, o + 2), (106, o + 9), (102, o + 12), (82, o + 12)], DRK)          # camisa del cañón
    for y in (1, 5): a.ranuras(85, o + y, 4, 5, 3, 2, 0)
    a.px(84, o + 9, 19, 1, '8da0b3')
    a.r(110, o + 1, 8, 8, BLK); a.px(112, o + 2, 1, 6, '59636e'); a.px(115, o + 2, 1, 6, '59636e')
    a.pieza([(93, o + 13), (97, o + 13), (92, o + 34), (88, o + 34)], MET); a.r(86, o + 34, 7, 2, BLK)          # bípode
    a.pieza([(98, o + 13), (102, o + 13), (110, o + 34), (106, o + 34)], MET); a.r(105, o + 34, 7, 2, BLK)
    a.r(91, o + 12, 12, 3, BLK)
    a.rail(32, o - 3, 48)
    a.pieza([(68, o - 4), (71, o - 9), (90, o - 9), (90, o - 6), (74, o - 6), (73, o - 4)], BLK)                # asa
    a.pieza([(38, o - 4), (38, o - 10), (41, o - 13), (56, o - 13), (59, o - 10), (59, o - 4)], DRK)          # mira
    a.pieza([(55, o - 11), (59, o - 11), (59, o - 5), (55, o - 5)], LENS); a.px(42, o - 9, 8, 3, '181c21'); a.px(43, o - 8, 2, 1, 'ff5a4d')
    return a


def lifer():
    R = ('c4634f', '8f3b2d', '5f241b')                      # polímero rojo oscuro
    a = Arma(108, 46, 3, 3); o = 11
    a.pieza([(3, o + 4), (20, o + 4), (30, o + 1), (36, o + 1), (36, o + 12), (28, o + 14), (18, o + 14), (10, o + 23), (3, o + 23)], DRK)
    a.pieza([(8, o + 7), (22, o + 7), (26, o + 5), (26, o + 9), (16, o + 11), (10, o + 17), (8, o + 17)], R)
    a.r(0, o + 3, 3, 21, BLK)
    a.pieza([(33, o + 13), (42, o + 13), (37, o + 29), (28, o + 29)], BLK)
    for i in range(3): a.px(32 - i // 2, o + 18 + 3 * i, 5, 1, '4b545f')
    a.pieza([(42, o + 14), (53, o + 14), (53, o + 21), (42, o + 21)], DRK); a.hueco([(43, o + 15), (51, o + 15), (51, o + 20), (43, o + 20)])
    a.px(46, o + 15, 1, 3, '59636e')
    a.pieza([(34, o - 1), (64, o - 1), (64, o + 14), (38, o + 14), (34, o + 10)], DRK)                      # cajón
    a.pieza([(38, o + 1), (54, o + 1), (50, o + 5), (38, o + 5)], R)
    a.px(56, o + 2, 6, 3, '181c21'); a.px(56, o + 2, 6, 1, '8b97a3')
    for i in range(5):                                                                              # cartuchos de reserva
        a.r(39 + 4 * i, o + 8, 3, 4, R, True); a.px(39 + 4 * i, o + 11, 3, 1, 'd9b45a')
    a.tornillo(62, o + 11); a.px(59, o + 9, 2, 1, LED)
    a.r(64, o, 40, 6, MET)                                                                          # dos cañones
    a.r(64, o + 7, 36, 6, MET); a.px(66, o + 2, 34, 1, 'bcc6ce'); a.px(66, o + 9, 32, 1, 'bcc6ce')
    a.pieza([(67, o + 6), (92, o + 6), (90, o + 17), (70, o + 17)], BLK)                                    # corredera
    a.pieza([(70, o + 8), (89, o + 8), (88, o + 11), (70, o + 11)], R)
    for i in range(5): a.px(72 + 4 * i, o + 13, 2, 3, '4b545f')
    a.pieza([(98, o - 2), (108, o - 2), (108, o + 15), (98, o + 15)], BLK)                                  # freno de boca
    for y in (1, 8): a.px(101, o + y, 5, 3, '59636e'); a.px(101, o + y + 1, 5, 1, '0d0f13')
    a.rail(36, o - 4, 60)
    a.pieza([(46, o - 5), (46, o - 9), (48, o - 11), (57, o - 11), (59, o - 9), (59, o - 5)], BLK)            # punto rojo
    a.pieza([(56, o - 9), (59, o - 9), (59, o - 6), (56, o - 6)], LENS); a.px(49, o - 8, 4, 1, '59636e'); a.px(49, o - 6, 1, 1, 'ff5a4d')
    a.r(92, o - 6, 3, 2, BLK)
    return a


def adjudicator():
    V = ('a9bb79', '74874a', '4c5a2e')                      # verde oliva
    a = Arma(138, 48, 3, 3); o = 15
    a.pieza([(3, o + 2), (30, o + 2), (34, o + 5), (34, o + 11), (22, o + 11), (13, o + 20), (3, o + 20)], V)      # culata de chasis
    a.hueco([(9, o + 8), (21, o + 8), (12, o + 16), (9, o + 16)])
    a.r(0, o + 1, 3, 20, BLK); a.r(9, o - 1, 15, 3, BLK); a.px(12, o + 2, 1, 2, '181c21'); a.px(20, o + 2, 1, 2, '181c21')
    a.pieza([(5, o + 21), (9, o + 21), (9, o + 27), (5, o + 27)], MET)
    a.pieza([(37, o + 12), (46, o + 12), (42, o + 28), (32, o + 28)], BLK)
    for i in range(3): a.px(36 - i // 2, o + 17 + 3 * i, 5, 1, '4b545f')
    a.pieza([(46, o + 13), (56, o + 13), (56, o + 19), (46, o + 19)], DRK); a.hueco([(47, o + 14), (54, o + 14), (54, o + 18), (47, o + 18)])
    a.px(50, o + 14, 1, 2, '59636e')
    a.pieza([(57, o + 12), (70, o + 12), (71, o + 24), (59, o + 24)], MET); a.px(60, o + 16, 9, 1, '22282f'); a.px(60, o + 19, 9, 1, '22282f')
    a.r(94, o + 4, 34, 3, MET); a.px(94, o + 4, 34, 1, 'bcc6ce')                                          # cañón largo
    a.pieza([(32, o + 1), (74, o + 1), (74, o + 12), (36, o + 12), (32, o + 9)], DRK)                      # cajón
    a.px(48, o + 3, 14, 3, '181c21'); a.px(49, o + 3, 12, 1, 'bcc6ce')                                    # cerrojo
    a.r(44, o + 6, 2, 5, MET); a.r(42, o + 10, 5, 3, BLK)
    a.px(66, o + 8, 5, 2, '181c21'); a.px(67, o + 8, 1, 1, LED); a.px(69, o + 8, 1, 1, LED)
    a.pieza([(72, o + 1), (98, o + 1), (102, o + 4), (102, o + 8), (96, o + 12), (72, o + 12)], V)              # guardamanos
    a.ranuras(76, o + 5, 5, 5, 2, 3); a.px(74, o + 10, 21, 1, '4c5a2e')
    a.pieza([(90, o + 13), (94, o + 13), (87, o + 29), (83, o + 29)], MET); a.r(81, o + 29, 7, 2, BLK)          # bípode
    a.pieza([(95, o + 13), (99, o + 13), (107, o + 29), (103, o + 29)], MET); a.r(102, o + 29, 7, 2, BLK)
    a.r(88, o + 12, 12, 3, BLK)
    a.pieza([(126, o + 1), (138, o + 1), (138, o + 10), (126, o + 10)], BLK)                                # freno de boca
    for x in (128, 131, 134): a.px(x, o + 2, 1, 7, '59636e')
    a.rail(36, o - 2, 60)
    a.r(48, o - 5, 5, 3, BLK); a.r(70, o - 5, 5, 3, BLK)
    a.pieza([(38, o - 12), (44, o - 12), (48, o - 11), (76, o - 11), (81, o - 14), (91, o - 14), (91, o - 4), (81, o - 4), (76, o - 6), (48, o - 6), (44, o - 5), (38, o - 5)], DRK)
    a.pieza([(88, o - 13), (91, o - 13), (91, o - 5), (88, o - 5)], LENS); a.r(38, o - 11, 2, 5, LENS)         # visor
    a.r(58, o - 15, 8, 4, BLK); a.px(60, o - 14, 1, 2, '59636e'); a.px(63, o - 14, 1, 2, '59636e')
    a.px(52, o - 9, 18, 1, '8b97a3'); a.px(83, o - 10, 2, 2, LED)
    return a


def daga():
    a = Arma(86, 24, 3, 3); o = 5
    a.pieza([(34, o + 1), (74, o + 1), (86, o + 13), (34, o + 13)], PAL)                                    # hoja
    a.pieza([(34, o + 1), (70, o + 1), (73, o + 4), (34, o + 4)], MET, False)                               # lomo oscuro
    a.px(36, o + 5, 40, 1, '3b434c')
    a.px(34, o + 11, 50, 1, 'eef2f5'); a.px(34, o + 10, 49, 1, '9fb4c4')                                # filo
    for i in range(6): a.px(38 + 3 * i, o + 1, 1, 2, '0d0f13')                                      # dientes del lomo
    a.hueco([(42, o + 7), (58, o + 7), (60, o + 9), (42, o + 9)])                                           # aligerado
    a.pieza([(29, o - 3), (34, o - 3), (34, o + 17), (31, o + 17), (29, o + 14)], BLK); a.px(31, o, 1, 11, '59636e')    # guarda
    a.pieza([(6, o + 1), (29, o + 1), (29, o + 13), (24, o + 13), (22, o + 14), (17, o + 14), (15, o + 13), (6, o + 13)], DRK)  # mango
    a.pieza([(9, o + 3), (26, o + 3), (26, o + 11), (9, o + 11)], ('7f93a6', '52667a', '384858'))
    for i in range(4): a.px(11 + 4 * i, o + 5, 2, 5, '181c21')
    a.pieza([(1, o), (6, o), (6, o + 14), (1, o + 14), (-1, o + 11), (-1, o + 3)], BLK)                       # pomo
    a.hueco([(2, o + 5), (4, o + 5), (4, o + 9), (2, o + 9)])
    return a


# nombre: (dibujo, ángulo hacia arriba, caja máxima en la carta)
ARMAS = {'Persecutor': (persecutor, 15, (820, 440)), 'Cavalier': (cavalier, 15, (820, 440)), 'Lifer': (lifer, 15, (820, 440)),
         'Adjudicator': (adjudicator, 15, (860, 440)), 'Daga': (daga, 28, (760, 440))}


def png(path, a):
    h, w = a.shape[:2]
    raw = b''.join(b'\0' + a[y].tobytes() for y in range(h))
    ch = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d))
    open(path, 'wb').write(b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 6, 0, 0, 0)) +
                           ch(b'IDAT', zlib.compress(raw, 9)) + ch(b'IEND', b''))


def girar(a, ang, caja, SS=4, escala=None):
    """Gira la rejilla y la escala para que lo dibujado quepa justo en `caja` (bordes de píxel suavizados)."""
    t = math.radians(ang); co, si = math.cos(t), math.sin(t)
    ys, xs = np.nonzero(a.a)
    P = np.array([(x + dx, y + dy) for x, y in zip(xs, ys) for dx in (0, 1) for dy in (0, 1)], float)
    U, V = P[:, 0] * co + P[:, 1] * si, -P[:, 0] * si + P[:, 1] * co
    s = min(caja[0] / (U.max() - U.min()), caja[1] / (V.max() - V.min()))
    s = escala or s
    w, h = math.ceil((U.max() - U.min()) * s), math.ceil((V.max() - V.min()) * s)
    yy, xx = np.mgrid[0:h * SS, 0:w * SS]
    u, v = (xx + .5) / SS / s + U.min(), (yy + .5) / SS / s + V.min()
    gx, gy = np.floor(u * co - v * si).astype(int), np.floor(u * si + v * co).astype(int)
    ok = (gx >= 0) & (gx < a.W) & (gy >= 0) & (gy < a.H)
    gx, gy = gx.clip(0, a.W - 1), gy.clip(0, a.H - 1)
    al = (a.a[gy, gx] & ok).astype(float); c = a.c[gy, gx] * al[..., None]
    b = lambda z: z.reshape(h, SS, w, SS, *z.shape[2:]).mean(axis=(1, 3))
    A, C = b(al), b(c); C = C / np.maximum(A, 1e-6)[..., None]
    return np.dstack([C.round().clip(0, 255), (A * 255).round()]).astype(np.uint8), s


if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    for n in (sys.argv[2:] or ARMAS):
        f, ang, caja = ARMAS[n]; im, s = girar(f().oscurecer(OSCURO), ang, caja)
        png(os.path.join(out, n + '.png'), im); print(n, im.shape[1], 'x', im.shape[0], 'pixel %.1f' % s)
