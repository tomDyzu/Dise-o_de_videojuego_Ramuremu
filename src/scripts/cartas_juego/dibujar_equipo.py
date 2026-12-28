"""Dibuja en pixel art los chalecos y las mochilas de las cartas, con el mismo estilo que dibujar_armas.py.
Uso: python dibujar_equipo.py CARPETA_SALIDA [Chaleco_1 ... Mochila_3]
Cada nivel conserva su color (chaleco: gris, dorado, cian; mochila: gris, marrón, verde) y va más equipado que el anterior.
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from dibujar_armas import Arma, girar, png, MET, DRK, BLK, LED

TELA = ('4c5661', '333b45', '20262d')


class Pieza(Arma):
    """Dibujo de frente; `eje` es el centro para las piezas simétricas."""
    def __init__(s, w, h, eje): super().__init__(w, h, 3, 3); s.eje = eje
    def m(s, pts): return [(2 * s.eje - x, y) for x, y in pts]
    def par(s, pts, col): s.pieza(pts, col); s.pieza(s.m(pts), col)
    def parr(s, x, y, w, h, col): s.par([(x, y), (x + w, y), (x + w, y + h), (x, y + h)], col)
    def parpx(s, x, y, w, h, c): s.px(x, y, w, h, c); s.px(2 * s.eje - x - w, y, w, h, c)

    def molle(s, x, y, w, filas, paso=4):
        """Cintas horizontales cosidas (sistema modular)."""
        for f in range(filas):
            s.px(x, y + f * paso, w, 2, '4c5661'); s.px(x, y + f * paso + 1, w, 1, '20262d')
            for i in range(x + 3, x + w - 1, 5): s.px(i, y + f * paso, 1, 2, '14181d')

    def hebilla(s, x, y): s.r(x, y, 4, 3, BLK); s.px(x + 1, y + 1, 2, 1, '7d8894')


def bolsillo(a, x, y, w, h, col):
    a.r(x, y, w, h, col); a.r(x, y, w, 3, col); a.px(x + w // 2 - 1, y + 2, 2, 2, '14181d')


def chaleco_1():
    P = ('a9b2bb', '7b858f', '525b64'); a = Pieza(64, 56, 32)
    a.pieza([(21, 3), (43, 3), (41, 18), (23, 18)], BLK)                                          # espalda
    a.par([(8, 25), (18, 23), (18, 44), (9, 46)], TELA); a.parpx(10, 30, 5, 1, '4c5661'); a.parpx(10, 37, 5, 1, '4c5661')
    a.par([(13, 3), (22, 0), (25, 14), (15, 17)], TELA); a.parpx(16, 6, 5, 1, '7d8894')              # tirantes
    a.pieza([(15, 14), (24, 12), (27, 17), (37, 17), (40, 12), (49, 14), (50, 25), (50, 50), (46, 54), (18, 54), (14, 50), (14, 25)], TELA)
    a.pieza([(21, 21), (43, 21), (46, 25), (46, 35), (43, 38), (21, 38), (18, 35), (18, 25)], P)         # placa
    a.px(22, 24, 12, 1, 'c6cdd4'); a.px(21, 35, 22, 1, '525b64')
    a.parpx(20, 26, 1, 1, '20262d'); a.parpx(20, 33, 1, 1, '20262d')
    for x in (17, 28, 39): bolsillo(a, x, 42, 8, 9, DRK)
    a.velo([(41, 12), (60, 12), (60, 56), (41, 56)], .86)
    return a


def chaleco_2():
    P = ('d9bd6a', 'a8873a', '6d5522'); a = Pieza(68, 60, 34)
    a.pieza([(22, 2), (46, 2), (44, 19), (24, 19)], BLK)
    a.par([(6, 25), (18, 23), (18, 48), (8, 50)], TELA); a.par([(6, 29), (14, 28), (14, 43), (8, 44)], P)   # placas laterales
    a.par([(13, 4), (23, 0), (27, 14), (16, 18)], TELA)
    a.par([(8, 6), (20, 2), (23, 8), (22, 12), (9, 16), (6, 12)], P); a.parpx(11, 9, 7, 1, '6d5522')          # hombreras
    a.pieza([(16, 15), (25, 13), (28, 18), (40, 18), (43, 13), (52, 15), (54, 26), (54, 53), (49, 58), (19, 58), (14, 53), (14, 26)], TELA)
    a.par([(33, 22), (21, 22), (18, 26), (18, 36), (22, 39), (33, 39)], P)                              # pecho en dos piezas
    a.px(23, 25, 7, 1, 'efdc9d'); a.px(37, 25, 7, 1, 'efdc9d'); a.parpx(20, 28, 1, 1, '3a2f16'); a.parpx(20, 34, 1, 1, '3a2f16')
    a.r(29, 28, 10, 5, BLK); a.px(31, 30, 1, 1, LED); a.px(33, 30, 1, 1, LED); a.px(35, 30, 1, 1, LED)          # testigos
    a.pieza([(22, 41), (46, 41), (44, 47), (24, 47)], P)                                            # placa abdominal
    for x in (17, 30, 43): bolsillo(a, x, 48, 8, 9, DRK)
    a.velo([(44, 0), (66, 0), (66, 60), (44, 60)], .86)
    return a


def chaleco_3():
    P = ('5fb4c9', '2a7186', '174656'); O = ('46606e', '2b3f4b', '1a2831'); a = Pieza(74, 62, 37)
    a.par([(4, 28), (18, 24), (18, 52), (8, 53)], TELA)
    a.par([(3, 30), (14, 28), (14, 37), (5, 38)], O); a.par([(5, 40), (14, 39), (14, 48), (8, 49)], O)
    a.pieza([(24, 1), (50, 1), (52, 6), (49, 17), (25, 17), (22, 6)], BLK)                              # cuello alto
    a.par([(23, 0), (29, 3), (31, 14), (26, 16), (21, 7)], O)
    a.par([(4, 12), (18, 5), (25, 9), (25, 17), (18, 21), (5, 25), (2, 20)], O)                           # hombreras en capas
    a.par([(6, 9), (18, 3), (24, 6), (23, 11), (8, 17), (5, 14)], P); a.parpx(11, 10, 8, 1, '174656')
    a.pieza([(17, 17), (27, 14), (31, 19), (43, 19), (47, 14), (57, 17), (59, 28), (59, 54), (53, 60), (21, 60), (15, 54), (15, 28)], TELA)
    a.par([(36, 23), (23, 23), (19, 27), (19, 36), (25, 40), (36, 40)], P)                              # placas del pecho
    a.par([(33, 26), (24, 26), (22, 28), (22, 31), (33, 31)], O)
    a.parpx(23, 35, 9, 1, '174656'); a.parpx(21, 34, 1, 1, '0d1a20')
    a.pieza([(30, 26), (44, 26), (44, 36), (30, 36)], BLK)                                          # pantalla de estado
    for x, y in ((31, 31), (32, 31), (33, 31), (34, 30), (35, 28), (36, 30), (37, 33), (38, 32), (39, 31), (40, 31), (41, 31), (42, 31)): a.px(x, y, 1, 1, LED)
    a.pieza([(22, 42), (52, 42), (50, 48), (24, 48)], P); a.pieza([(23, 50), (51, 50), (48, 57), (26, 57)], O)   # abdomen segmentado
    a.px(28, 45, 18, 1, '174656'); a.px(30, 53, 14, 1, '46606e')
    a.parpx(18, 50, 2, 5, '46606e')
    a.velo([(47, 0), (74, 0), (74, 62), (47, 62)], .87)
    return a


def mochila_1():
    C = ('8c8b88', '64635f', '43423f'); a = Pieza(50, 48, 25)
    a.r(19, 0, 12, 5, BLK); a.hueco([(22, 2), (28, 2), (28, 4), (22, 4)])
    a.par([(3, 14), (8, 11), (8, 40), (3, 36)], TELA)                                            # tirantes
    a.pieza([(11, 7), (16, 4), (34, 4), (39, 7), (43, 14), (43, 43), (39, 47), (11, 47), (7, 43), (7, 14)], C)
    a.px(13, 11, 24, 1, '1c1f22'); a.parpx(12, 12, 1, 5, '1c1f22'); a.px(33, 12, 1, 3, 'c0c6cc')        # cremallera
    a.molle(15, 16, 20, 2)
    a.pieza([(13, 26), (37, 26), (40, 29), (40, 41), (37, 44), (13, 44), (10, 41), (10, 29)], C)
    a.px(13, 29, 24, 1, '1c1f22'); a.px(35, 30, 1, 3, 'c0c6cc')
    a.r(15, 34, 12, 5, DRK); a.px(16, 36, 10, 1, '7d8894')
    a.px(33, 37, 3, 1, LED)
    a.velo([(33, 4), (43, 4), (43, 47), (33, 47)], .84)
    return a


def mochila_2():
    C = ('917a64', '66523f', '433528'); a = Pieza(60, 56, 30)
    a.r(23, 0, 14, 5, BLK); a.hueco([(26, 2), (34, 2), (34, 4), (26, 4)])
    a.par([(6, 14), (12, 10), (12, 30), (6, 28)], TELA)
    a.par([(3, 30), (12, 28), (12, 52), (6, 52), (3, 48)], C); a.parpx(4, 34, 7, 1, '20262d'); a.parr(5, 32, 4, 4, BLK)  # bolsillos laterales
    a.pieza([(15, 7), (20, 4), (40, 4), (45, 7), (49, 14), (49, 51), (45, 55), (15, 55), (11, 51), (11, 14)], C)
    a.pieza([(14, 6), (20, 3), (40, 3), (46, 6), (49, 13), (48, 20), (12, 20), (11, 13)], C)                # solapa
    a.molle(19, 9, 22, 2)
    for x in (17, 39):                                                                          # correas con hebilla
        a.r(x, 18, 4, 13, TELA); a.hebilla(x, 22)
    a.pieza([(16, 32), (44, 32), (46, 35), (46, 48), (43, 52), (17, 52), (14, 48), (14, 35)], C)
    a.px(17, 35, 26, 1, '1c1f22'); a.px(41, 36, 1, 3, 'c0c6cc')
    a.molle(19, 40, 16, 2); a.r(38, 42, 5, 5, BLK); a.px(39, 44, 1, 1, LED); a.px(41, 44, 1, 1, LED)
    a.r(25, 23, 10, 6, DRK); a.px(27, 25, 6, 1, '7d8894')
    a.velo([(39, 3), (49, 3), (49, 55), (39, 55)], .84)
    return a


def mochila_3():
    C = ('819163', '586843', '38452b'); a = Pieza(68, 64, 34)
    a.r(56, 0, 1, 16, MET); a.r(55, 0, 3, 3, BLK)                                                  # antena
    a.par([(8, 16), (14, 12), (14, 32), (8, 30)], TELA)
    a.parr(5, 20, 7, 12, MET); a.parpx(6, 23, 5, 1, '3b434c'); a.parpx(6, 28, 5, 1, '3b434c')               # bombonas laterales
    a.par([(2, 34), (13, 32), (13, 58), (6, 58), (2, 54)], C); a.parpx(4, 39, 8, 1, '20262d'); a.parr(5, 36, 4, 5, BLK)
    a.pieza([(17, 12), (22, 9), (46, 9), (51, 12), (55, 18), (55, 58), (51, 62), (17, 62), (13, 58), (13, 18)], C)
    a.pieza([(14, 2), (54, 2), (57, 5), (57, 10), (54, 13), (14, 13), (11, 10), (11, 5)], TELA)              # esterilla enrollada
    for x in (18, 45): a.r(x, 1, 5, 13, BLK); a.px(x + 1, 6, 3, 2, '7d8894')
    a.px(26, 5, 16, 1, '4c5661'); a.px(26, 9, 16, 1, '20262d')
    a.pieza([(19, 17), (49, 17), (51, 20), (51, 31), (48, 34), (20, 34), (17, 31), (17, 20)], DRK)            # módulo rígido
    a.r(21, 20, 16, 10, BLK)                                                                    # panel solar
    for i in range(3):
        for j in range(2): a.px(22 + 5 * i, 21 + 4 * j, 4, 3, '1f4a66'); a.px(22 + 5 * i, 21 + 4 * j, 4, 1, '3b7898')
    a.r(40, 20, 8, 5, BLK); a.px(41, 22, 1, 1, LED); a.px(43, 22, 1, 1, LED); a.px(45, 22, 1, 1, LED); a.px(40, 28, 8, 1, '7d8894')
    a.pieza([(19, 37), (33, 37), (33, 58), (19, 58), (16, 55), (16, 40)], C); a.pieza([(35, 37), (49, 37), (52, 40), (52, 55), (49, 58), (35, 58)], C)
    for x in (18, 36): a.px(x, 41, 14, 1, '1c1f22'); a.molle(x + 1, 46, 12, 2); a.hebilla(x + 5, 40)
    a.velo([(45, 14), (55, 14), (55, 62), (45, 62)], .84)
    return a


# nombre: (dibujo, tamaño del píxel): con píxel fijo cada nivel sale más grande que el anterior
EQUIPO = {'Chaleco_1': (chaleco_1, 6.8), 'Chaleco_2': (chaleco_2, 6.7), 'Chaleco_3': (chaleco_3, 6.5),
          'Mochila_1': (mochila_1, 7.4), 'Mochila_2': (mochila_2, 7.2), 'Mochila_3': (mochila_3, 6.9)}

if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    for n in (sys.argv[2:] or EQUIPO):
        f, px = EQUIPO[n]; im, _ = girar(f(), 0, (1, 1), escala=px)
        png(os.path.join(out, n + '.png'), im); print(n, im.shape[1], 'x', im.shape[0])
