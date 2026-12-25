"""Toma los circuitos recien generados en public/assets/vuelta-portena/circuitos (fachadasN.jpg|webp de 4096 y ciudad.bin), arma las fachadas
livianas de 2048 para celu y les pone a todos un nombre con huella, que la CDN guarda para siempre.
Uso: python vuelta-portena-livianas.py apps/web/public"""
import re,sys,os,hashlib
from PIL import Image
b=sys.argv[1]+'/';js=open(b+"vuelta-portena/circuitos.js",encoding='utf8').read();out=[]
def guardar(d,base,ext,data):
    n=f'{base}.{hashlib.sha256(data).hexdigest()[:8]}.{ext}';open(d+n,'wb').write(data);return n,len(data)
import io
for ln in js.split('\n'):
    m=re.search(r'"id": "(\w+)"',ln)
    if not m or '"fachadas"' not in ln:out.append(ln);continue
    d=b+"assets/vuelta-portena/circuitos/"+m[1]+'/';fs=re.findall(r'"([^"]+)"',re.search(r'"fachadas": \[([^\]]*)\]',ln)[1]);G=[];C=[];tg=tc=0
    cd=open(d+'ciudad.bin','rb').read();cn,cl=guardar(d,'ciudad','bin',cd)
    for i,f in enumerate(fs):
        im=Image.open(d+f).convert('RGB')
        if f.endswith('.jpg'):
            o=io.BytesIO();im.save(o,'WEBP',quality=78,method=6);g=o.getvalue()
        else:g=open(d+f,'rb').read()
        n,l=guardar(d,f'fachadas{i}','webp',g);G.append(n);tg+=l
        o=io.BytesIO();im.resize((2048,2048),Image.LANCZOS).save(o,'WEBP',quality=74,method=6);n,l=guardar(d,f'celu{i}','webp',o.getvalue());C.append(n);tc+=l
        os.remove(d+f)
    os.remove(d+'ciudad.bin');q=lambda a:'['+', '.join(f'"{x}"' for x in a)+']'
    ln=re.sub(r'"fachadas": \[[^\]]*\]',f'"ciudad": "{cn}", "fachadas": {q(G)}, "celu": {q(C)}',ln);assert '"bytes"' in ln
    ln=re.sub(r'"bytes": \d+',f'"bytes": {cl+tg}, "bytesCelu": {cl+tc}',ln);out.append(ln);print(m[1],'ciudad',cl//1024,'compu',tg//1024,'celu',tc//1024)
open(b+"vuelta-portena/circuitos.js",'w',encoding='utf8',newline='\n').write('\n'.join(out))
