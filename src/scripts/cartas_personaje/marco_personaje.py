# Marco ornamentado de las cartas de PERSONAJE (para distinguirlas de las de objeto/equipamiento).
# Genera un SVG de 1360×1860 (carta con sangrado, 508 ppp) y lo pasa a PNG transparente con Edge.
# Uso: python -I marco_personaje.py <salida.png> [color_gema_claro color_gema color_gema_oscuro]
#   Los colores de la gema son los del personaje (por defecto, amarillo: LowTea).
# Todo el marco cabe entre la línea de corte (60 px) y el contenido (150 px), sin tocar arte ni panel.
import os
import subprocess
import sys
import tempfile

out = os.path.abspath(sys.argv[1])
gem = sys.argv[2:5] if len(sys.argv) >= 5 else ['#fffbd0', '#ffd91a', '#b38600']

W, H = 1360, 1860
B = 108          # centro de la banda dorada (a 108 px del borde: sobre ella se apoya el pie «MODERN COLISEUM»)
BW = 16          # grosor de la banda
IN = 133         # línea interior con esquinas cóncavas
NOTCH = 32       # radio de las esquinas cóncavas


def notched(i, r):
    """Rectángulo a `i` px del borde con esquinas recortadas en cuarto de círculo hacia dentro."""
    x0, y0, x1, y1 = i, i, W - i, H - i
    return (f'M{x0 + r},{y0} H{x1 - r} A{r},{r} 0 0 0 {x1},{y0 + r} V{y1 - r} '
            f'A{r},{r} 0 0 0 {x1 - r},{y1} H{x0 + r} A{r},{r} 0 0 0 {x0},{y1 - r} '
            f'V{y0 + r} A{r},{r} 0 0 0 {x0 + r},{y0} Z')


def flourish():
    """Adorno de la esquina superior izquierda (se refleja para las otras tres)."""
    s = []
    # Remates afilados que salen de la roseta a lo largo de la banda, con dos puntos
    for rot in ('', f'transform="matrix(0,1,1,0,0,0)"'):
        s.append(f'<g {rot}>'
                 f'<path d="M138,{B} C170,{B - 9} 230,{B - 5} 300,{B} C230,{B + 5} 170,{B + 9} 138,{B} Z" '
                 f'fill="url(#oroClaro)" stroke="#7a5a0c" stroke-width="1.6"/>'
                 f'<circle cx="318" cy="{B}" r="5" fill="url(#oro)" stroke="#7a5a0c" stroke-width="1.4"/>'
                 f'<circle cx="336" cy="{B}" r="3" fill="url(#oro)" stroke="#7a5a0c" stroke-width="1.2"/>'
                 f'</g>')
    # Esquina: rombo dorado con una gema (sin flor: el usuario la veía rara)
    s.append(f'<g filter="url(#sombra)">'
             f'<path d="M{B},{B - 26} L{B + 26},{B} L{B},{B + 26} L{B - 26},{B} Z" fill="url(#oro)" stroke="#7a5a0c" stroke-width="2"/>'
             f'<path d="M{B},{B - 20} L{B + 20},{B} L{B},{B + 20} L{B - 20},{B} Z" fill="none" stroke="#fff6cf" stroke-width="1.4" opacity=".8"/>'
             f'<path d="M{B},{B - 14} L{B + 14},{B} L{B},{B + 14} L{B - 14},{B} Z" fill="url(#gema)" stroke="#5c430a" stroke-width="1.6"/>'
             f'<path d="M{B - 5},{B - 6} L{B},{B - 11} L{B + 3},{B - 8} Z" fill="#fff" opacity=".75"/>'
             f'</g>')
    return ''.join(s)


def medallion(x, y, vertical=False):
    """Medallón pequeño en el centro de un lado: rombo con gema y dos puntas."""
    rot = f'rotate(90,{x},{y})' if vertical else ''
    return (f'<g transform="{rot}" filter="url(#sombra)">'
            f'<path d="M{x - 62},{y} C{x - 40},{y - 7} {x - 28},{y - 7} {x - 18},{y} C{x - 28},{y + 7} {x - 40},{y + 7} {x - 62},{y} Z" fill="url(#oroClaro)" stroke="#7a5a0c" stroke-width="1.4"/>'
            f'<path d="M{x + 62},{y} C{x + 40},{y - 7} {x + 28},{y - 7} {x + 18},{y} C{x + 28},{y + 7} {x + 40},{y + 7} {x + 62},{y} Z" fill="url(#oroClaro)" stroke="#7a5a0c" stroke-width="1.4"/>'
            f'<path d="M{x},{y - 22} L{x + 20},{y} L{x},{y + 22} L{x - 20},{y} Z" fill="url(#oro)" stroke="#7a5a0c" stroke-width="2"/>'
            f'<path d="M{x},{y - 12} L{x + 11},{y} L{x},{y + 12} L{x - 11},{y} Z" fill="url(#gema)" stroke="#5c430a" stroke-width="1.2"/>'
            f'<circle cx="{x - 3}" cy="{y - 5}" r="2.2" fill="#fff" opacity=".8"/>'
            f'</g>')


fl = flourish()
corners = ''.join(f'<g transform="{t}">{fl}</g>' for t in (
    '', f'matrix(-1,0,0,1,{W},0)', f'matrix(1,0,0,-1,0,{H})', f'matrix(-1,0,0,-1,{W},{H})'))

svg = f'''<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">
<defs>
  <linearGradient id="oro" x1="0" y1="0" x2="260" y2="260" gradientUnits="userSpaceOnUse" spreadMethod="reflect">
    <stop offset="0" stop-color="#fff3bf"/><stop offset=".28" stop-color="#e0b53a"/>
    <stop offset=".5" stop-color="#fbe58f"/><stop offset=".78" stop-color="#b88a17"/><stop offset="1" stop-color="#f3d36b"/>
  </linearGradient>
  <linearGradient id="oroClaro" x1="0" y1="0" x2="120" y2="120" gradientUnits="userSpaceOnUse" spreadMethod="reflect">
    <stop offset="0" stop-color="#fffbe6"/><stop offset=".5" stop-color="#f0cf63"/><stop offset="1" stop-color="#fff1b0"/>
  </linearGradient>
  <radialGradient id="gema" cx=".35" cy=".3" r=".8">
    <stop offset="0" stop-color="{gem[0]}"/><stop offset=".55" stop-color="{gem[1]}"/><stop offset="1" stop-color="{gem[2]}"/>
  </radialGradient>
  <filter id="sombra" x="-30%" y="-30%" width="160%" height="160%">
    <feDropShadow dx="0" dy="2" stdDeviation="2.2" flood-color="#5a4200" flood-opacity=".35"/>
  </filter>
</defs>
<!-- banda dorada con filetes finos a los lados -->
<rect x="{B - BW / 2 - 7}" y="{B - BW / 2 - 7}" width="{W - 2 * (B - BW / 2 - 7)}" height="{H - 2 * (B - BW / 2 - 7)}" fill="none" stroke="#a37c16" stroke-width="1.6"/>
<rect x="{B}" y="{B}" width="{W - 2 * B}" height="{H - 2 * B}" fill="none" stroke="url(#oro)" stroke-width="{BW}"/>
<rect x="{B - BW / 2}" y="{B - BW / 2}" width="{W - 2 * (B - BW / 2)}" height="{H - 2 * (B - BW / 2)}" fill="none" stroke="#8a6610" stroke-width="1.4"/>
<rect x="{B + BW / 2}" y="{B + BW / 2}" width="{W - 2 * (B + BW / 2)}" height="{H - 2 * (B + BW / 2)}" fill="none" stroke="#8a6610" stroke-width="1.4"/>
<rect x="{B}" y="{B}" width="{W - 2 * B}" height="{H - 2 * B}" fill="none" stroke="#fff8d8" stroke-width="1.3" opacity=".7"/>
<!-- línea interior con esquinas cóncavas -->
<path d="{notched(IN, NOTCH)}" fill="none" stroke="url(#oro)" stroke-width="3.2"/>
<path d="{notched(IN, NOTCH)}" fill="none" stroke="#8a6610" stroke-width="0.8" opacity=".6"/>
{corners}
{medallion(W / 2, B)}
{medallion(B, H / 2, True)}
{medallion(W - B, H / 2, True)}
</svg>'''

tmp = tempfile.mkdtemp(prefix='marco_')
svg_path = os.path.join(tmp, 'marco.svg')
with open(svg_path, 'w', encoding='utf-8') as f:
    f.write(f'<!DOCTYPE html><html><head><style>html,body{{margin:0;background:transparent;overflow:hidden}}</style></head>'
            f'<body>{svg}</body></html>')
html = svg_path.replace('.svg', '.html')
os.replace(svg_path, html)

edge = next(p for p in (os.path.expandvars(r'%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe'),
                        os.path.expandvars(r'%ProgramFiles%\Microsoft\Edge\Application\msedge.exe')) if os.path.exists(p))
subprocess.run([edge, '--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
                f'--window-size={W},{H}', '--default-background-color=00000000',
                f'--user-data-dir={os.path.join(tmp, "perfil")}', f'--screenshot={out}', 'file:///' + html.replace('\\', '/')],
               check=True, capture_output=True, timeout=120)
print(out)
