"""Monta en el PSD las cartas de personaje que faltan (todas menos LowTea) con la maquetación de LowTea.
Datos, colores y textos: cartas_personajes.html. No necesita Photoshop ni librerías (usa Edge).

  python -I -X utf8 montar_cartas.py ver CARPETA [Nombre…]                  vistas previas PNG (delante | detrás)
  python -I -X utf8 montar_cartas.py psd ORIGINAL.psd SALIDA.psd TEXTOS.json  añade los grupos con las capas de imagen
Los textos (TEXTOS.json) se añaden después como capas de texto editables en Photopea con textos_photopea.js.
Las capas que ya hay en el PSD se copian byte a byte. Un personaje que ya tenga sus grupos NO se toca."""
import base64, json, os, re, struct, subprocess, sys, tempfile, zlib
from concurrent.futures import ThreadPoolExecutor
AQUI = os.path.dirname(os.path.abspath(__file__)); SRC = os.path.abspath(os.path.join(AQUI, '..', '..'))
ORDEN = ['Heartbeat', 'Nocturne', 'Baraquiel', 'Rino', 'Captain', 'ShowMaker', 'Calamity', 'Powder']
W, H = 1360, 1860

def leer(path):
    b = open(path, 'rb').read(); u = lambda f, p: struct.unpack_from('>'+f, b, p)
    assert b[:6] == b'8BPS\0\1' and u('II', 14) == (H, W), 'PSD inesperado'
    p = 26; p += 4+u('I', p)[0]; p += 4+u('I', p)[0]; lm = p; lml = u('I', p)[0]; li = p+4; lil = u('I', li)[0]; p = li+4
    cnt = u('h', p)[0]; p += 2; L = []
    for _ in range(abs(cnt)):
        r0 = p; t, l, bo, ri, n = u('iiiiH', p); p += 18; ch = [u('hI', p+6*i) for i in range(n)]; p += 6*n
        fl = p+10; p += 12; e = p+4+u('I', p)[0]; p += 4; p += 4+u('I', p)[0]; p += 4+u('I', p)[0]
        nl = b[p]; name = b[p+1:p+1+nl].decode('latin1'); p += (nl+4)//4*4; lid = 0; sect = 0; idp = None
        while p < e-11:
            k = b[p+4:p+8]; s = u('I', p+8)[0]; d = b[p+12:p+12+s]
            if k == b'luni': name = d[4:4+2*struct.unpack('>I', d[:4])[0]].decode('utf-16-be').rstrip('\0')
            if k == b'lyid': lid = struct.unpack('>I', d[:4])[0]; idp = p+12-r0
            if k == b'lsct': sect = struct.unpack('>I', d[:4])[0]
            p += 12+s+(s & 1)
        p = e; L.append(dict(name=name, id=lid, idp=idp, sect=sect, box=(l, t, ri, bo), ch=ch, rec=bytearray(b[r0:e]), fl=fl-r0))
    for r in L: n = sum(s for _, s in r['ch']); r['data'] = b[p:p+n]; p += n
    return dict(b=b, lm=lm, lml=lml, li=li, lil=lil, cnt=cnt, L=L)

def unpack(d, n):
    o = bytearray(); i = 0
    while i < len(d) and len(o) < n:
        c = d[i]; i += 1
        if c < 128: o += d[i:i+c+1]; i += c+1
        elif c > 128: o += d[i:i+1]*(257-c); i += 1
    return bytes(o[:n]).ljust(n, b'\0')

def png(w, h, rgba):
    raw = b''.join(b'\0'+rgba[y*w*4:(y+1)*w*4] for y in range(h)); ch = lambda t, d: struct.pack('>I', len(d))+t+d+struct.pack('>I', zlib.crc32(t+d))
    return b'\x89PNG\r\n\x1a\n'+ch(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 6, 0, 0, 0))+ch(b'IDAT', zlib.compress(raw, 6))+ch(b'IEND', b'')

def capa_png(r):
    l, t, ri, bo = r['box']; w, h = ri-l, bo-t; px = {-1: b'\xff'*(w*h)}; p = 0
    for cid, s in r['ch']:
        c = struct.unpack_from('>H', r['data'], p)[0]; d = r['data'][p+2:p+s]; p += s
        if cid < -1: continue
        if c == 0: px[cid] = d
        else:
            q = 2*h; o = []
            for n in struct.unpack('>%dH' % h, d[:q]): o.append(unpack(d[q:q+n], w)); q += n
            px[cid] = b''.join(o)
    o = bytearray(W*H*4)
    for y in range(h):
        for x in range(w): i = y*w+x; o[((y+t)*W+x+l)*4:((y+t)*W+x+l)*4+4] = bytes((px[0][i], px[1][i], px[2][i], px[-1][i]))
    return png(W, H, bytes(o))

uri = lambda b: 'data:image/png;base64,'+base64.b64encode(b).decode()
def edge(modo, nombre, datos, captura=None):
    exe = next(p for v in ('ProgramFiles(x86)', 'ProgramFiles') for p in [os.path.join(os.environ.get(v, ''), r'Microsoft\Edge\Application\msedge.exe')] if os.path.exists(p))
    h = open(os.path.join(AQUI, 'cartas_personajes.html'), encoding='utf-8').read().replace('/*DATOS*/', 'const MODO=%s,PERSONAJE=%s,DATOS=%s;' % (json.dumps(modo), json.dumps(nombre), json.dumps(datos)))
    with tempfile.TemporaryDirectory(prefix='mc_cartas_', ignore_cleanup_errors=True) as tmp:
        f = os.path.join(tmp, 'p.html'); open(f, 'w', encoding='utf-8').write(h)
        a = [exe, '--headless=new', '--disable-gpu', '--hide-scrollbars', '--user-data-dir='+os.path.join(tmp, 'perfil'), '--window-size=%d,%d' % (2*W, H), '--force-device-scale-factor=1', '--virtual-time-budget=60000']
        a += ['--screenshot='+os.path.abspath(captura)] if captura else ['--dump-dom']
        r = subprocess.run(a+['file:///'+f.replace('\\', '/')], capture_output=True, timeout=300)
    if captura: return
    m = re.search(r'@@(\{.*\})@@', r.stdout.decode('utf-8', 'replace').rsplit('<pre', 1)[-1], re.S)
    if not m: raise SystemExit('Edge no devolvió datos')
    R = json.loads(m.group(1))
    if 'error' in R: raise SystemExit(R['error'])
    return R

def datos(nombre, logo):
    E = os.path.join(SRC, 'Elements'); D = {f[:-4]: uri(open(os.path.join(E, f), 'rb').read()) for f in os.listdir(E) if f.lower().endswith('.png')}
    m = os.path.join(SRC, 'Cartas_arte', 'Marco_personaje_%s.png' % nombre)
    if not os.path.exists(m):
        global GEMAS
        if not GEMAS: GEMAS = edge('temas', '', {})
        subprocess.run([sys.executable, '-I', '-X', 'utf8', os.path.join(AQUI, 'marco_personaje.py'), m, *GEMAS[nombre]], check=True)
    D['marco_'+nombre] = uri(open(m, 'rb').read()); D['logo'] = logo
    return D
GEMAS = None

def extra(name, lid, mas=b''):
    pn = name.encode('ascii', 'replace')[:255]; pas = bytes([len(pn)])+pn; pas += b'\0'*(-len(pas) % 4)
    lu = struct.pack('>I', len(name))+name.encode('utf-16-be'); lu += b'\0'*(-len(lu) % 4)
    ex = struct.pack('>II', 0, 0)+pas+b'8BIMluni'+struct.pack('>I', len(lu))+lu+b'8BIMlyid'+struct.pack('>II', 4, lid)+mas
    return struct.pack('>I', len(ex))+ex

def capa(c, lid):
    x0, y0, x1, y1 = c['box']; data = b''; ch = []
    for cid, r in zip((-1, 0, 1, 2), c['ch']):
        d = struct.pack('>H', 1)+struct.pack('>%dH' % len(r['n']), *r['n'])+base64.b64decode(r['d']); ch.append((cid, len(d))); data += d
    return struct.pack('>iiiiH', y0, x0, y1, x1, 4)+b''.join(struct.pack('>hI', *k) for k in ch)+b'8BIMnorm'+bytes([c['op'], 0, 8, 0])+extra(c['name'], lid), data

def seccion(name, tipo, lid, oculta):
    ls = b'8BIMlsct'+(struct.pack('>II', 4, tipo) if tipo == 3 else struct.pack('>II', 12, tipo)+b'8BIMpass')
    return struct.pack('>iiiiH', 0, 0, 0, 0, 4)+b''.join(struct.pack('>hI', k, 2) for k in (-1, 0, 1, 2))+b'8BIM'+(b'norm' if tipo == 3 else b'pass')+bytes([255, 0, 8 | (2 if oculta else 0), 0])+extra(name, lid, ls), b'\0\0'*4

def main():
    modo = sys.argv[1]; psd = os.path.join(SRC, 'Cartas_Ramuremu.psd') if modo == 'ver' else sys.argv[2]
    D = leer(psd); lg = next(r for r in D['L'] if r['name'] == 'Ramuremu_Logo'); logo = uri(capa_png(lg))
    if modo == 'ver':
        with ThreadPoolExecutor(4) as ex: list(ex.map(lambda n: edge('ver', n, datos(n, logo), os.path.join(sys.argv[2], n+'.png')), sys.argv[3:] or ORDEN))
        return
    hay = {r['name'] for r in D['L']}; nid = max(r['id'] for r in D['L'])+1; nuevas = []; T = {}
    faltan = [n for n in ORDEN if not {'Carta_%s_delante' % n, 'Carta_%s_detras' % n} & hay]
    with ThreadPoolExecutor(4) as ex: RES = dict(zip(faltan, ex.map(lambda n: edge('psd', n, datos(n, logo)), faltan)))
    for n in reversed(ORDEN):                       # de abajo arriba: Heartbeat queda justo debajo de LowTea
        if n not in RES: print('ya existe, no se toca:', n); continue
        R = RES[n]; print(n, R['info'])
        for cara in ('detras', 'delante'):
            g = 'Carta_%s_%s' % (n, cara); nuevas.append(seccion('</Layer group>', 3, nid, False)); nid += 1
            for c in R[cara]['capas']:
                if c.get('clon'):
                    o = next(r for r in D['L'] if r['name'] == c['name']); rec = bytearray(o['rec']); struct.pack_into('>I', rec, o['idp'], nid); nuevas.append((bytes(rec), o['data']))
                else: nuevas.append(capa(c, nid))
                nid += 1
            nuevas.append(seccion(g, 2, nid, True)); nid += 1; T[g] = R[cara]['textos']
    out = []
    for i, r in enumerate(D['L']):
        out.append((bytes(r['rec']), r['data']))
        if i == 0: assert r['name'] == 'Fondo'; out += nuevas
    info = struct.pack('>h', len(out) if D['cnt'] > 0 else -len(out))+b''.join(r for r, _ in out)+b''.join(d for _, d in out); info += b'\0'*(-len(info) % 4)
    b = D['b']; sec = struct.pack('>I', len(info))+info+b[D['li']+4+D['lil']:D['lm']+4+D['lml']]
    open(sys.argv[3], 'wb').write(b[:D['lm']]+struct.pack('>I', len(sec))+sec+b[D['lm']+4+D['lml']:])
    json.dump(T, open(sys.argv[4], 'w', encoding='utf-8'), ensure_ascii=False, indent=1); print('OK', len(D['L']), '->', len(out), 'capas')
main()
