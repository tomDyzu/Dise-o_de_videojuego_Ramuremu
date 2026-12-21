# Puente local para controlar Photopea (photopea.com) desde una página con un iframe.
# Sirve:   /            -> puente.html (Photopea dentro de un iframe + funciones window.PP)
#          /src/...     -> la carpeta src/ del repositorio (solo lectura)
#          /fuentes/... -> fuentes de Windows indicadas en FUENTES (para que Photopea las tenga)
# Guarda:  POST /guardar?ruta=X  -> escribe el cuerpo en src/_photopea/X (nunca fuera de esa carpeta)
# Uso: python -I puente.py [puerto]
import http.server
import os
import sys
import urllib.parse

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.abspath(os.path.join(HERE, '..', '..'))
OUT = os.path.join(SRC, '_photopea')
FONTS = r'C:\Windows\Fonts'
FUENTES = {'tahoma.ttf', 'tahomabd.ttf'}
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8770


def inside(base, path):
    base = os.path.abspath(base)
    path = os.path.abspath(path)
    return os.path.commonpath([base, path]) == base


class H(http.server.BaseHTTPRequestHandler):
    def cors(self):
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', '*')

    def do_OPTIONS(self):
        self.send_response(204); self.cors(); self.end_headers()

    def send_file(self, path, ctype='application/octet-stream'):
        if not os.path.isfile(path):
            self.send_error(404); return
        data = open(path, 'rb').read()
        self.send_response(200); self.cors()
        self.send_header('Content-Type', ctype)
        self.send_header('Content-Length', str(len(data)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers(); self.wfile.write(data)

    def do_GET(self):
        u = urllib.parse.urlparse(self.path)
        p = urllib.parse.unquote(u.path)
        if p in ('/', '/puente.html'):
            return self.send_file(os.path.join(HERE, 'puente.html'), 'text/html; charset=utf-8')
        if p.startswith('/src/'):
            f = os.path.join(SRC, p[5:].replace('/', os.sep))
            if inside(SRC, f):
                return self.send_file(f)
        if p.startswith('/fuentes/') and p[9:] in FUENTES:
            return self.send_file(os.path.join(FONTS, p[9:]), 'font/ttf')
        self.send_error(404)

    def do_POST(self):
        u = urllib.parse.urlparse(self.path)
        q = urllib.parse.parse_qs(u.query)
        if u.path != '/guardar' or 'ruta' not in q:
            return self.send_error(404)
        dest = os.path.join(OUT, q['ruta'][0].replace('/', os.sep))
        if not inside(OUT, dest):
            return self.send_error(403)
        n = int(self.headers.get('Content-Length', 0))
        data = self.rfile.read(n)
        os.makedirs(os.path.dirname(dest), exist_ok=True)
        with open(dest, 'wb') as fh:
            fh.write(data)
        self.send_response(200); self.cors(); self.end_headers()
        self.wfile.write(f'ok {len(data)}'.encode())

    def log_message(self, *a):
        pass


print(f'Puente Photopea en http://localhost:{PORT}/', flush=True)
http.server.ThreadingHTTPServer(('127.0.0.1', PORT), H).serve_forever()
