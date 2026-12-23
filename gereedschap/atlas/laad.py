import numpy as np, json, struct
def stl(f):
    b=open(f,'rb').read()
    if b[:5]==b'solid' and b'facet' in b[:400]:
        import re; v=np.array([l.split()[1:4] for l in b.decode('latin1').splitlines() if l.strip().startswith('vertex')],float)
    else:
        n=struct.unpack('<I',b[80:84])[0]; d=np.frombuffer(b[84:84+50*n],np.dtype([('n','<f4',3),('v','<f4',(3,3)),('a','<u2')])); v=d['v'].reshape(-1,3).astype(float)
    k=np.round(v,3); u,i=np.unique(k,axis=0,return_inverse=True); return u,i.reshape(-1,3)
def ecorche():
    b=open('/home/claude/atlas/ecorche/model/ecorche.glb','rb').read(); n=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+n]); bn=b[20+n+8:]
    CT={5120:'<i1',5121:'<u1',5122:'<i2',5123:'<u2',5125:'<u4',5126:'<f4'}; NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}
    def acc(i):
        a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]; dt=np.dtype(CT[a['componentType']]); c=NC[a['type']]; o=v.get('byteOffset',0)+a.get('byteOffset',0); st=v.get('byteStride',dt.itemsize*c)
        r=np.lib.stride_tricks.as_strided(np.frombuffer(bn,np.uint8,offset=o,count=min(len(bn)-o,st*a['count'])),(a['count'],dt.itemsize*c),(st,1)) if st*a['count']+o<=len(bn) else None
        return np.ascontiguousarray(r).view(dt).reshape(a['count'],c)
    out=[]
    for nd in j['nodes']:
        if 'mesh' not in nd: continue
        for p in j['meshes'][nd['mesh']]['primitives']:
            P=acc(p['attributes']['POSITION']).astype(float)*1e-4; C=acc(p['attributes']['COLOR_0']) if 'COLOR_0' in p['attributes'] else None
            out.append(dict(naam=nd['extras']['name'],laag=nd['extras']['layer'],kant=nd['extras']['side'],weefsel=nd['extras'].get('tissue','spier'),P=P,F=acc(p['indices']).reshape(-1,3).astype(int),C=C))
    return out
