"""Parte cada circuito en lo que hace falta para largar y lo que puede llegar despues.
  calle.bin    recorrido, piso, arboles y frentes (por columnas y con diferencias: comprime mejor)
  techos.bin   los techos, que manejando no se ven
  lejosN.webp  fachadas de 1024 para empezar; celuN (2048) y fachadasN (4096) las reemplazan
Corre despues de vuelta-portena-livianas.py. Uso: python vuelta-portena-partes.py apps/web/public"""
import gzip, hashlib, io, json, os, re, sys
from PIL import Image
b = sys.argv[1] + '/'; idx = b + 'vuelta-portena/circuitos.js'; js = open(idx, encoding='utf8').read().split('\n')
def guardar(d, base, ext, data):
    n = f'{base}.{hashlib.sha256(data).hexdigest()[:8]}.{ext}'; open(d + n, 'wb').write(data); return n, len(data)
def columnas(filas):
    return [[c[0]] + [y - x for x, y in zip(c, c[1:])] for c in map(list, zip(*filas))]
def bulto(o):
    return gzip.compress(json.dumps(o, separators=(',', ':')).encode(), 9, mtime=0)
for i, ln in enumerate(js):
    m = re.search(r'"id": "(\w+)"', ln)
    if not m or '"ciudad": ' not in ln: continue
    d = b + f'assets/vuelta-portena/circuitos/{m[1]}/'; viejo = re.search(r'"ciudad": "([^"]+)"', ln)[1]
    c = json.loads(gzip.open(d + viejo).read()); techos = c.pop('roofs')
    assert all(isinstance(v, int) for k in ('photo', 'plain') for f in c[k] for v in f) and all(isinstance(v, int) for f in techos for v in f)
    c['photo'] = columnas(c['photo']); c['plain'] = columnas(c['plain'])
    cn, cl = guardar(d, 'calle', 'bin', bulto(c)); tn, tl = guardar(d, 'techos', 'bin', bulto(columnas(techos))); lejos = []; ll = 0
    for j, f in enumerate(re.findall(r'"([^"]+)"', re.search(r'"fachadas": \[([^\]]*)\]', ln)[1])):
        o = io.BytesIO(); Image.open(d + f).convert('RGB').resize((1024, 1024), Image.LANCZOS).save(o, 'WEBP', quality=62, method=6); n, l = guardar(d, f'lejos{j}', 'webp', o.getvalue()); lejos.append(n); ll += l
    ln = ln.replace(f'"ciudad": "{viejo}"', f'"calle": "{cn}", "techos": "{tn}", "lejos": {json.dumps(lejos)}')
    ln = re.sub(r'"bytes": \d+, "bytesCelu": \d+', f'"bytes": {cl + ll}', ln); assert '"bytesCelu"' not in ln
    js[i] = ln; os.remove(d + viejo); print(m[1], 'calle', cl // 1024, 'lejos', ll // 1024, 'para largar', (cl + ll) // 1024, 'KB; techos', tl // 1024)
open(idx, 'w', encoding='utf8', newline='\n').write('\n'.join(js))
