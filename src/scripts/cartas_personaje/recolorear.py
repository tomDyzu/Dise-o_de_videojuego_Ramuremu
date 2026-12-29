"""Cambia los COLORES de cartas de personaje que ya están en el PSD, sin regenerarlas: sustituye solo los píxeles de las
capas de imagen (fondo, rayos, marco…) por las de cartas_personajes.html. Lo demás se copia byte a byte.

  python -I -X utf8 recolorear.py ORIGINAL.psd SALIDA.psd COLORES.json MARCO_LOWTEA.png Baraquiel [Nombre…]
Los personajes indicados al final cambian de paleta entera; los demás, solo fondo, rayos y adorno de la cabecera.
COLORES.json = textos cuyo color hay que cambiar después en Photopea (textItem.color): [[grupo, capa, color]…]"""
import json, os, struct, sys
from concurrent.futures import ThreadPoolExecutor
AQUI = os.path.dirname(os.path.abspath(__file__))
_c = open(os.path.join(AQUI, 'montar_cartas.py'), encoding='utf-8').read(); M = {'__file__': os.path.join(AQUI, 'montar_cartas.py'), '__name__': 'x'}
exec(_c[:_c.rindex('main()')], M); leer, edge = M['leer'], M['edge']
FONDO = {'Fondo carta', 'Rayos', 'Línea adorno'}

def parche(r, c):                                    # mismo registro de capa, con píxeles y caja nuevos
    _, data = M['capa'](c, 0); nuevo = M['capa'](c, 0)[0][:18+24]; rec = bytes(r['rec'])
    assert [k for k, _ in r['ch']] == [-1, 0, 1, 2], r['name']
    return nuevo+rec[18+24:], data

def main():
    org, sal, js, marco = sys.argv[1:5]; todo = set(sys.argv[5:]); D = leer(org); L = D['L']
    lg = next(r for r in L if r['name'] == 'Ramuremu_Logo'); logo = M['uri'](M['capa_png'](lg))
    with ThreadPoolExecutor(4) as ex: R = dict(zip(M['ORDEN'], ex.map(lambda n: edge('psd', n, M['datos'](n, logo)), M['ORDEN'])))
    ml = edge('png', 'Marco personaje', {'png': M['uri'](open(marco, 'rb').read())})
    nuevo = {}; g = None; grupos = {}
    for r in reversed(L):
        if r['sect'] in (1, 2): g = r['name']
        grupos.setdefault(g, []).insert(0, r)        # de abajo arriba, como en el HTML
    for cara in ('delante', 'detras'):
        m = [r for r in grupos['Carta_LowTea_'+cara] if r['name'] == 'Marco personaje']; assert len(m) == 1; nuevo[id(m[0])] = parche(m[0], ml)
    colores = []
    for n in M['ORDEN']:
        for cara in ('delante', 'detras'):
            gr = 'Carta_%s_%s' % (n, cara); vistos = {}; hechas = set()
            hay = {}
            for r in grupos[gr]: hay.setdefault(r['name'], []).append(r)
            for c in R[n][cara]['capas']:
                k = vistos.get(c['name'], 0); vistos[c['name']] = k+1
                if c.get('clon') or c['name'].startswith('icono') or not (n in todo or c['name'] in FONDO): continue
                if len(hay.get(c['name'], [])) <= k: print('  falta en el PSD:', gr, c['name']); continue
                r = hay[c['name']][k]; d = max(abs(a-b) for a, b in zip(r['box'], c['box']))
                if d > 1: print('  caja distinta, no se toca:', gr, c['name'], r['box'], c['box']); continue
                nuevo[id(r)] = parche(r, c); hechas.add(c['name'])
            for t in R[n][cara]['textos']:
                if (n in todo and t['name'] not in ('Cita', 'texto', '2 VS 2', 'HP')) or (cara == 'detras' and t['name'] == 'Nombre'): colores.append([gr, t['name'], t['color']])
            print(gr, sorted(hechas))
    out = [nuevo.get(id(r)) or (bytes(r['rec']), r['data']) for r in L]
    info = struct.pack('>h', D['cnt'])+b''.join(a for a, _ in out)+b''.join(d for _, d in out); info += b'\0'*(-len(info) % 4)
    b = D['b']; sec = struct.pack('>I', len(info))+info+b[D['li']+4+D['lil']:D['lm']+4+D['lml']]
    open(sal, 'wb').write(b[:D['lm']]+struct.pack('>I', len(sec))+sec+b[D['lm']+4+D['lml']:])
    json.dump(colores, open(js, 'w', encoding='utf-8'), ensure_ascii=False); leer(sal); print('OK', len(nuevo), 'capas;', len(colores), 'textos por recolorear')
main()
