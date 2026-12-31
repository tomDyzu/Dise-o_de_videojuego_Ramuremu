"""Pone el arte de un personaje (src/Personajes/<Nombre>.png, fondo transparente) en su carta del PSD:
capa «Arte <Nombre>» en la cara delantera y «Cara <Nombre>» en la de datos. El resto de capas se copia byte a byte.

  python -I -X utf8 poner_arte.py ORIGINAL.psd SALIDA.psd Nombre [Nombre…]
Sustituye «Arte pendiente» / «Cara pendiente» o, si ya había arte puesto con este script, lo cambia por el nuevo."""
import os, struct, sys
AQUI = os.path.dirname(os.path.abspath(__file__))
_c = open(os.path.join(AQUI, 'montar_cartas.py'), encoding='utf-8').read(); M = {'__file__': os.path.join(AQUI, 'montar_cartas.py'), '__name__': 'x'}
exec(_c[:_c.rindex('main()')], M); leer, edge = M['leer'], M['edge']

# escala y altura del dibujo en la carta (el centro, x=540, va siempre al centro de la carta) y cuadro de la cara (x, y, lado) en el PNG.
# motas: se borran los trozos sueltos de menos de esos píxeles (restos del borrador).
# La altura está elegida para que el corte de abajo del busto quede escondido detrás de la placa (empieza en y 1384).
ARTE = {
    'Calamity':  dict(s=1.25, y=-41, cara=(310, 318, 460)),
    'Nocturne':  dict(s=1.15, y=-42, cara=(322, 325, 450)),
    'Rino':      dict(s=1.10, y=4, cara=(300, 290, 480)),
    'Baraquiel': dict(s=1.15, y=16, cara=(310, 285, 460)),
    'LowTea':    dict(s=1.14, y=-6, cara=(307, 313, 460), motas=400),
    'ShowMaker': dict(s=1.08, y=40, cara=(300, 365, 480), motas=400),
    'Captain':   dict(s=1.20, y=-70, cara=(295, 235, 490), motas=400),
    'Powder':    dict(s=1.15, y=68, dx=50, cara=(305, 340, 470), motas=400),   # dx: a la derecha, para que quepa la granada
}
VENTANA = (124, 124, 1236, 1736, 0)                  # hueco del marco (el mismo que los rayos); fin = se desvanece tras la placa, que es algo translúcida
CARA = (160, 160, 380, 380, 18)

def main():
    org, sal, quien = sys.argv[1], sys.argv[2], sys.argv[3:]; D = leer(org); L = D['L']; nid = max(r['id'] for r in L)+1; nuevas = {}
    for n in quien:
        a = ARTE[n]; img = {'png': M['uri'](open(os.path.join(M['SRC'], 'Personajes', n+'.png'), 'rb').read())}; x, y, l = a['cara']; k = (CARA[2]-CARA[0])/l
        for cara, nombre, p in (('delante', 'Arte', dict(s=a['s'], x=680-540*a['s']+a.get('dx', 0), y=a['y'], clip=VENTANA, fin=(1396, 1446))), ('detras', 'Cara', dict(s=k, x=CARA[0]-x*k, y=CARA[1]-y*k, clip=CARA))):
            c = edge('arte', dict(p, name='%s %s' % (nombre, n), motas=a.get('motas', 0)), img); nuevas['Carta_%s_%s' % (n, cara), nombre] = M['capa'](c, nid); nid += 1; print(n, nombre, c['box'], 'motas [x, y, píxeles, opacidad]:', c['motas'])
    grupos = {}; g = None
    for r in reversed(L):
        if r['sect'] in (1, 2): g = r['name']
        grupos.setdefault(g, []).insert(0, r)
    quita = {}; antes = {}
    for (g, nombre), capa in nuevas.items():
        n = g.split('_')[1]; v = [r for r in grupos[g] if r['name'] in (nombre+' pendiente', nombre+' '+n)]; assert len(v) == 1, (g, [r['name'] for r in v])
        quita[id(v[0])] = 1; sitio = v[0] if nombre == 'Cara' else next(r for r in grupos[g] if r['name'] == 'Marco personaje')   # el arte, justo debajo del marco
        antes[id(sitio)] = capa
    out = []
    for r in L:
        if id(r) in antes: out.append(antes[id(r)])
        if id(r) not in quita: out.append((bytes(r['rec']), r['data']))
    assert len(out) == len(L)
    info = struct.pack('>h', D['cnt'])+b''.join(a for a, _ in out)+b''.join(d for _, d in out); info += b'\0'*(-len(info) % 4)
    b = D['b']; sec = struct.pack('>I', len(info))+info+b[D['li']+4+D['lil']:D['lm']+4+D['lml']]
    open(sal, 'wb').write(b[:D['lm']]+struct.pack('>I', len(sec))+sec+b[D['lm']+4+D['lml']:]); leer(sal); print('OK', len(out), 'capas')
main()
