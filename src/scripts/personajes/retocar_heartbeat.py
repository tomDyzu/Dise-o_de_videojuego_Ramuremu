"""Retoca el dibujo a mano de Heartbeat: pinta capas nuevas (heartbeat_retoque.html, con Edge) y las añade al PSD.
No necesita Photoshop ni librerías. Las capas del usuario se copian byte a byte; solo se ocultan las que quedan sustituidas.

  python retocar_heartbeat.py ORIGINAL.psd --ver vista.png     (solo dibuja la vista previa)
  python retocar_heartbeat.py ORIGINAL.psd SALIDA.psd          (escribe el PSD)
ORIGINAL debe ser el dibujo sin retocar (hay copia en src/_backup)."""
import base64, json, os, re, struct, subprocess, sys, tempfile, zlib
AQUI = os.path.dirname(os.path.abspath(__file__))

def unpack(d, n):
    o = bytearray(); i = 0
    while i < len(d) and len(o) < n:
        c = d[i]; i += 1
        if c < 128: o += d[i:i+c+1]; i += c+1
        elif c > 128: o += d[i:i+1]*(257-c); i += 1
    return bytes(o[:n]).ljust(n, b'\0')

def png(w, h, rgba):
    raw = b''.join(b'\0'+rgba[y*w*4:(y+1)*w*4] for y in range(h))
    ch = lambda t, d: struct.pack('>I', len(d))+t+d+struct.pack('>I', zlib.crc32(t+d))
    return b'\x89PNG\r\n\x1a\n'+ch(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 6, 0, 0, 0))+ch(b'IDAT', zlib.compress(raw, 6))+ch(b'IEND', b'')

def leer(path):
    b = open(path, 'rb').read(); u = lambda f, p: struct.unpack_from('>'+f, b, p)
    assert b[:6] == b'8BPS\0\1', 'no es un PSD'
    H, W = u('II', 14); p = 26; p += 4+u('I', p)[0]
    res0 = p; p += 4+u('I', p)[0]; lm = p; lml = u('I', p)[0]; p += 4; li = p; lil = u('I', p)[0]; p += 4
    cnt = u('h', p)[0]; p += 2; L = []
    for _ in range(abs(cnt)):
        r0 = p; t, l, bo, ri, n = u('iiiiH', p); p += 18
        ch = [u('hI', p+6*i) for i in range(n)]; p += 6*n
        fl = p+10; p += 12; e = p+4+u('I', p)[0]; p += 4; p += 4+u('I', p)[0]; p += 4+u('I', p)[0]
        nl = b[p]; name = b[p+1:p+1+nl].decode('latin1'); p += (nl+4)//4*4; lid = 0; sect = 0
        while p < e-11:
            k = b[p+4:p+8]; s = u('I', p+8)[0]; d = b[p+12:p+12+s]
            if k == b'luni': name = d[4:4+2*struct.unpack('>I', d[:4])[0]].decode('utf-16-be').rstrip('\0')
            if k == b'lyid': lid = struct.unpack('>I', d[:4])[0]
            if k == b'lsct': sect = struct.unpack('>I', d[:4])[0]
            p += 12+s+(s & 1)
        p = e; L.append(dict(name=name, id=lid, sect=sect, box=(l, t, ri, bo), ch=ch, rec=bytearray(b[r0:e]), fl=fl-r0))
    for r in L:
        n = sum(s for _, s in r['ch']); r['data'] = b[p:p+n]; p += n
    return dict(b=b, W=W, H=H, res0=res0, lm=lm, lml=lml, li=li, lil=lil, cnt=cnt, L=L)

def capa_png(r, W, H):
    l, t, ri, bo = r['box']; w, h = ri-l, bo-t; px = {-1: b'\xff'*(w*h)}; p = 0
    for cid, s in r['ch']:
        c = struct.unpack_from('>H', r['data'], p)[0]; d = r['data'][p+2:p+s]; p += s
        if cid < -1: continue
        if c == 0: px[cid] = d
        elif c == 1:
            q = 2*h; o = []
            for n in struct.unpack('>%dH' % h, d[:q]): o.append(unpack(d[q:q+n], w)); q += n
            px[cid] = b''.join(o)
        else: raise SystemExit('compresión no prevista en '+r['name'])
    a = bytearray(w*h*4); a[0::4], a[1::4], a[2::4], a[3::4] = px[0], px[1], px[2], px[-1]
    o = bytearray(W*H*4); x0, x1 = max(l, 0), min(ri, W)
    for y in range(max(t, 0), min(bo, H)): o[(y*W+x0)*4:(y*W+x1)*4] = a[((y-t)*w+x0-l)*4:((y-t)*w+x1-l)*4]
    return png(W, H, bytes(o))

def edge(D, ver=None):
    exe = next(p for v in ('ProgramFiles(x86)', 'ProgramFiles') for p in [os.path.join(os.environ.get(v, ''), r'Microsoft\Edge\Application\msedge.exe')] if os.path.exists(p))
    por = {r['name']: r for r in D['L']}
    datos = {k: 'data:image/png;base64,'+base64.b64encode(capa_png(por[n], D['W'], D['H'])).decode() for k, n in (('vestido', 'Vestido'), ('cuerpo', 'cuerpo'), ('mascara', 'Mascara'))}
    h = open(os.path.join(AQUI, 'heartbeat_retoque.html'), encoding='utf-8').read()
    h = h.replace('/*DATOS*/', 'const DATOS=%s;window.SOLO_VER=%s;' % (json.dumps(datos), 'true' if ver else 'false'))
    tmp = tempfile.mkdtemp(prefix='mc_retoque_'); f = os.path.join(tmp, 'p.html'); open(f, 'w', encoding='utf-8').write(h)
    a = [exe, '--headless=new', '--disable-gpu', '--hide-scrollbars', '--user-data-dir='+os.path.join(tmp, 'perfil'), '--window-size=%d,%d' % (D['W'], D['H']), '--force-device-scale-factor=1', '--virtual-time-budget=60000']
    a += ['--screenshot='+os.path.abspath(ver)] if ver else ['--dump-dom']
    r = subprocess.run(a+['file:///'+f.replace('\\', '/')], capture_output=True, timeout=300)
    if ver: return None
    m = re.search(r'@@(\{.*\})@@', r.stdout.decode('utf-8', 'replace').rsplit('<pre', 1)[-1], re.S)
    if not m: raise SystemExit('Edge no devolvió datos: '+r.stderr.decode('utf-8', 'replace')[-500:])
    R = json.loads(m.group(1))
    if 'error' in R: raise SystemExit(R['error'])
    return R

def nueva(c, lid):
    x0, y0, x1, y1 = c['box']; data = b''; ch = []
    for cid, r in zip((-1, 0, 1, 2), c['ch']):
        d = struct.pack('>H', 1)+struct.pack('>%dH' % len(r['n']), *r['n'])+base64.b64decode(r['d']); ch.append((cid, len(d))); data += d
    u = c['name'].encode('utf-16-be'); pn = c['name'].encode('ascii', 'replace')
    pas = bytes([len(pn)])+pn; pas += b'\0'*(-len(pas) % 4)
    lu = struct.pack('>I', len(c['name']))+u; lu += b'\0'*(-len(lu) % 4)
    ex = struct.pack('>II', 0, 0)+pas+b'8BIMluni'+struct.pack('>I', len(lu))+lu+b'8BIMlyid'+struct.pack('>II', 4, lid)
    rec = struct.pack('>iiiiH', y0, x0, y1, x1, 4)+b''.join(struct.pack('>hI', *k) for k in ch)+b'8BIMnorm'+bytes([255, 0, 8, 0])+struct.pack('>I', len(ex))+ex
    return dict(name=c['name'], rec=rec, data=data)

def main():
    D = leer(sys.argv[1])
    if any(r['name'] == 'Capucha color' for r in D['L']): raise SystemExit('Ese PSD ya está retocado: usa el dibujo original (src/_backup).')
    if sys.argv[2] == '--ver': edge(D, sys.argv[3]); return
    R = edge(D); nid = max(r['id'] for r in D['L'])+1; N = {}
    for c in R['capas']: N.setdefault(c['pos'], []).append(nueva(c, nid)); nid += 1
    # orden: las nuevas van junto a la capa que sustituyen; las manos (ocultas) quedan por encima de la ropa
    tras = {'cuerpo': ['bajo'], 'Mascara': ['mascara', 'mascara2'], 'Capucha': ['ropa'], 'color_enicma': ['pelo']}; out = []
    for r in D['L']:
        if r['name'] in ('Vestido', 'cuerpo', 'Capucha', 'pelo', 'color_enicma'): r['rec'][r['fl']] |= 2
        out.append(r)
        for k in tras.get(r['name'], []): out += N.pop(k)
    assert not N, N.keys()
    b = D['b']; info = struct.pack('>h', len(out) if D['cnt'] > 0 else -len(out))+b''.join(bytes(r['rec']) for r in out)+b''.join(r['data'] for r in out)
    info += b'\0'*(-len(info) % 4)
    resto = b[D['li']+4+D['lil']:D['lm']+4+D['lml']]; sec = struct.pack('>I', len(info))+info+resto
    # recursos sin la miniatura antigua (1036)
    p = D['res0']+4; e = D['lm']; rs = b''
    while p < e:
        i = struct.unpack_from('>H', b, p+4)[0]; q = p+6; q += (b[q]+2)//2*2; s = struct.unpack_from('>I', b, q)[0]; q += 4+s+(s & 1)
        if i != 1036: rs += b[p:q]
        p = q
    comp = struct.pack('>H', 1)+b''.join(struct.pack('>%dH' % len(c['n']), *c['n']) for c in R['comp'])+b''.join(base64.b64decode(c['d']) for c in R['comp'])
    open(sys.argv[2], 'wb').write(b[:D['res0']]+struct.pack('>I', len(rs))+rs+struct.pack('>I', len(sec))+sec+comp)
    print('OK', len(out), 'capas')
main()
