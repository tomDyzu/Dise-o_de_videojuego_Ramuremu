# Escribe (o sustituye) el bloque pHYs de un PNG: resolución en píxeles por metro.
# Uso: python ppp_png.py archivo.png 20000
import struct, sys, zlib

path, ppm = sys.argv[1], int(sys.argv[2])
data = open(path, 'rb').read()
assert data[:8] == b'\x89PNG\r\n\x1a\n', 'no es un PNG'
out, pos = [data[:8]], 8
while pos < len(data):
    n = struct.unpack('>I', data[pos:pos + 4])[0]
    kind = data[pos + 4:pos + 8]
    chunk = data[pos:pos + 12 + n]
    pos += 12 + n
    if kind == b'pHYs':
        continue
    out.append(chunk)
    if kind == b'IHDR':
        body = struct.pack('>IIB', ppm, ppm, 1)
        out.append(struct.pack('>I', len(body)) + b'pHYs' + body + struct.pack('>I', zlib.crc32(b'pHYs' + body) & 0xffffffff))
open(path, 'wb').write(b''.join(out))
w, h = struct.unpack('>II', data[16:24])
print(f'{w} x {h} px · {ppm / 39.3701:.0f} ppp · {w / ppm * 100:.1f} × {h / ppm * 100:.1f} cm')
