"""Pone las frases de los personajes en la capa «Cita» de la cara delantera (texto editable, con cursivas).
Usa como modelo la cita de LowTea (Tahoma 46, color, interlineado). El resto de capas se copia byte a byte.

  python -I -X utf8 poner_citas.py ORIGINAL.psd SALIDA.psd
Después hay que abrir SALIDA.psd en Photopea y mover cada cita a su posición (textItem.position) para que
redibuje el texto: el PSD guarda además una imagen de la capa, y hasta entonces es la de la cita antigua."""
import json, os, re, struct, sys
AQUI = os.path.dirname(os.path.abspath(__file__))
_c = open(os.path.join(AQUI, 'montar_cartas.py'), encoding='utf-8').read(); _n = {'__file__': os.path.join(AQUI, 'montar_cartas.py'), '__name__': 'x'}
exec(_c[:_c.rindex('main()')], _n); leer = _n['leer']

# '|' = salto de línea; *…* = cursiva (palabras extranjeras, como hizo el usuario en LowTea). Sin punto final: lo pidió el usuario
CITAS = {
    'LowTea': '*Mousse, macaron, choux…* Mmm~|tú te quedarías perfecto como|*red velvet* para mi siguiente *dessert*',
    'Baraquiel': '*Domine, exaudi orationem meam;*|libera del dolor a los que sufren y deja|que abracen la felicidad eterna',
    'Rino': 'Resistiré hasta el final.|Y si caigo hoy, enterradme en lo más|profundo de vuestros corazones',
    'Heartbeat': 'Las cenizas de lo aniquilado aún buscan el|secreto que despierta los latidos… y parece|esconderse en el torrente de tu pulso',
    'Nocturne': '¿Sueñas con ver el amanecer|tras la noche? Antes de soñar|deberías haberme pedido permiso',
    'Captain': 'He enterrado a todos los que|me llamaban héroe. Espero que|algún día aparezca el mío',
    'ShowMaker': 'La magia es mentira; la sangre, no.|Por eso en cada una de mis rosas|hay un poco de las dos',
    'Powder': 'Venga ya, ¿ya no aguantas más?|¡Si mi gran espectáculo|acaba de empezar!',
    'Calamity': 'Recuerdo de dónde viene cada|marca de mi arma. Pronto, tú|también serás solo un recuerdo',
}

def cambia(b, marca, nuevo, ancho):                  # sustituye un valor con longitud delante (ancho = bytes por unidad)
    assert b.count(marca) == 1, marca
    i = b.index(marca)+len(marca); n = struct.unpack_from('>I', b, i)[0]
    return b[:i]+struct.pack('>I', len(nuevo)//ancho)+nuevo+b[i+4+n*ancho:]

def motor(e, texto, tramos):                         # EngineData: texto, párrafos y tramos de estilo
    esc = (b'\xfe\xff'+texto.encode('utf-16-be')+b'\0\r').replace(b'\\', b'\\\\').replace(b'(', b'\\(').replace(b')', b'\\)')
    i = e.index(b'/Text (')+7; e = e[:i]+esc+e[e.index(b')\n\t\t>>', i):]
    def runs(e, clave, elige, largos):
        k = e.index(clave); a = e.index(b'/RunArray [', k)+len(b'/RunArray ['); z = e.index(b'\n\t\t\t]\n\t\t\t/RunLengthArray [', a)
        pz = [b'\n\t\t\t<<\n'+p for p in e[a:z].split(b'\n\t\t\t<<\n')[1:]]; f = e.index(b']', e.index(b'/RunLengthArray [', z))
        return e[:a]+b''.join(elige(pz))+b'\n\t\t\t]\n\t\t\t/RunLengthArray [ '+b' '.join(b'%d' % n for n in largos)+b' '+e[f:]
    lin = texto.split('\r'); e = runs(e, b'/ParagraphRun', lambda p: [p[0]]*len(lin), [len(l)+1 for l in lin])
    def estilos(p):
        rec = next(x for x in p if b'/FauxItalic false' in x); cur = next(x for x in p if b'/FauxItalic true' in x)
        return [cur if c else rec for c, _ in tramos]
    n = [n for _, n in tramos]; n[-1] += 1
    return runs(e, b'/StyleRun', estilos, n)

def cita(modelo, s, lid):
    partes = ('« '+s+' »').replace('« *', '« *').split('*'); texto = ''.join(partes).replace('|', '\r')
    tramos = [(i % 2 == 1, len(p)) for i, p in enumerate(partes) if p]; assert sum(n for _, n in tramos) == len(texto)
    r = bytes(modelo['rec']); i = r.index(b'8BIMTySh')+8; n = struct.unpack_from('>I', r, i)[0]; t = r[i+4:i+4+n]
    j = t.index(b'EngineDatatdta')+14; L = struct.unpack_from('>I', t, j)[0]; e = motor(t[j+4:j+4+L], texto, tramos)
    t = cambia(t, b'EngineDatatdta', e, 1); t = cambia(t, b'Txt TEXT', (texto+'\0').encode('utf-16-be'), 2); t += b'\0'*(-len(t) % 4)
    ini = 18+6*len(modelo['ch'])+12; ex = r[ini+4:i]+struct.pack('>I', len(t))+t+r[i+4+n+(n & 1):]
    k = ex.index(b'8BIMlyid')+12; ex = ex[:k]+struct.pack('>I', lid)+ex[k+4:]
    return r[:ini]+struct.pack('>I', len(ex))+ex, texto

def main():
    D = leer(sys.argv[1]); L = D['L']; grupo = None; hechas = {}
    dentro = []
    for r in reversed(L):
        if r['sect'] in (1, 2): grupo = r['name']
        dentro.append((grupo, r))
    modelo = next(r for g, r in dentro if g == 'Carta_LowTea_delante' and r['name'] == 'Cita'); nuevo = {}
    for g, r in dentro:
        m = re.match(r'Carta_(\w+)_delante$', g or '')
        if m and r['name'] == 'Cita': rec, texto = cita(modelo, CITAS[m[1]], r['id']); nuevo[id(r)] = rec; hechas[m[1]] = texto
    assert set(hechas) == set(CITAS), set(CITAS)-set(hechas)
    out = [(nuevo[id(r)], modelo['data']) if id(r) in nuevo else (bytes(r['rec']), r['data']) for r in L]
    info = struct.pack('>h', D['cnt'])+b''.join(a for a, _ in out)+b''.join(d for _, d in out); info += b'\0'*(-len(info) % 4)
    b = D['b']; sec = struct.pack('>I', len(info))+info+b[D['li']+4+D['lil']:D['lm']+4+D['lml']]
    open(sys.argv[2], 'wb').write(b[:D['lm']]+struct.pack('>I', len(sec))+sec+b[D['lm']+4+D['lml']:])
    json.dump(hechas, open(os.path.splitext(sys.argv[2])[0]+'.json', 'w', encoding='utf-8'), ensure_ascii=False)
    leer(sys.argv[2]); print('OK', len(hechas), 'citas')
main()
