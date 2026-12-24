import gzip,sys,collections,xml.etree.ElementTree as ET
N='{http://gramps-project.org/xml/1.7.1/}'
def leggi(p):
    b=open(p,'rb').read(); return ET.fromstring(gzip.decompress(b) if b[:2]==b'\x1f\x8b' else b)
def forma(e):
    a={k:v for k,v in e.attrib.items() if k!='change'}
    return (e.tag.split('}')[1],tuple(sorted(a.items())),(e.text or '').strip(),tuple(sorted(forma(c) for c in e)))
def oggetti(r): return {e.get('handle'):forma(e) for e in r.iter() if e.get('handle')}
def vuoti(r): return [p.get('id') for p in r.iter(N+'person') if not any((s.text or '').strip() for n in p.findall(N+'name')[:1] for s in n.findall(N+'surname'))]
a,b=leggi(sys.argv[1]),leggi(sys.argv[2])
A,B=oggetti(a),oggetti(b)
persi=[h for h in A if h not in B]; cambiati=[h for h in A if h in B and A[h]!=B[h]]
print('oggetti originali:',len(A),'| persi:',len(persi),'| diversi:',len(cambiati),'| nuovi:',len(set(B)-set(A)))
for h in cambiati[:8]: print(' PRIMA',str(A[h])[:400],'\n DOPO ',str(B[h])[:400])
campi=collections.Counter(e.tag.split('}')[1]+('@'+k if k else '') for e in a.iter() for k in ['']+[x for x in e.attrib if x not in('handle','change','id','hlink')])
print('tipi di campo nel file originale:',', '.join(sorted(campi)))
v=vuoti(a); print('senza cognome - originale:',len(v),'| dopo il giro:',len(vuoti(b)),'| di cui aggiunti dalle prove:',len(set(vuoti(b))-set(v)))
for p in a.iter(N+'person'):
    if p.get('id') in v:
        n=p.find(N+'name'); print('  ',p.get('id'),[(c.tag.split('}')[1],c.text,dict(c.attrib)) for c in (n if n is not None else [])])
