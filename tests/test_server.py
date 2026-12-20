"""HTTP contract tests; use a static fixture if the frontend has not been compiled."""
import io,json,os,threading,tempfile,http.client,sys,shutil
from pathlib import Path
from PIL import Image
from http.server import ThreadingHTTPServer
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
with tempfile.TemporaryDirectory() as folder:
    os.environ.pop('PUBLIC_BASE_URL',None)
    os.environ['PHOTO_DIR']=str(Path(folder)/'photos')
    import server
    original=server.ROOT
    root=Path(folder)/'app';root.mkdir();server.ROOT=root
    (root/'ai').mkdir();shutil.copy(original/'ai'/'engine.mjs',root/'ai')
    (root/'dist'/'assets').mkdir(parents=True)
    (root/'dist'/'index.html').write_text('<html>static fixture</html>')
    (root/'dist'/'assets'/'font-test.woff2').write_bytes(b'fixture')
    (root/'dist'/'assets'/'font-test.woff').write_bytes(b'fixture')
    (root/'dist'/'assets'/'index-test.js').write_text('console.log("fixture")')
    h=ThreadingHTTPServer(('127.0.0.1',0),server.Handler)
    threading.Thread(target=h.serve_forever,daemon=True).start()
    def req(method,path,data=None,headers=None):
        c=http.client.HTTPConnection('127.0.0.1',h.server_port,timeout=5)
        c.request(method,path,data,headers or {});r=c.getresponse();out=(r.status,dict(r.getheaders()),r.read());c.close();return out
    try:
        assert req('GET','/')[0]==200
        assert req('GET','/assets/index-test.js')[1]['Content-Type']=='text/javascript'
        assert req('GET','/assets/missing.js')[0]==404
        assert req('GET','/assets/font-test.woff2')[1]['Content-Type']=='font/woff2'
        assert req('GET','/assets/font-test.woff')[1]['Content-Type']=='font/woff'
        assert req('GET','/api/health')[0]==200
        status,heads,body=req('GET','/ai/engine.mjs')
        assert status==200 and heads['Content-Type']=='text/javascript'
        assert body==(original/'ai'/'engine.mjs').read_bytes()
        assert req('GET','/ai/../server.py')[0]==404
        b=io.BytesIO();Image.new('RGB',(180,240),'#e2b5a9').save(b,'PNG');raw=b.getvalue()
        headers={'Content-Type':'image/png','Host':'booth.example.test','Origin':'https://booth.example.test'}
        status,_,data=req('POST','/api/photos',raw,headers);assert status==201,(status,data)
        r=json.loads(data);token=r['id'];assert r['downloadUrl']=='https://booth.example.test/download/'+token
        assert not r['publicBaseConfigured'];assert r['qrUrl'].endswith('?scheme=https')
        status,heads,data=req('GET','/download/'+token);assert status==200 and heads['Content-Disposition'].startswith('attachment;');assert Image.open(io.BytesIO(data)).size==(180,240)
        status,_,data=req('GET',r['qrUrl'],headers={'Host':'booth.example.test'});assert status==200
        assert Image.open(io.BytesIO(data)).width>100
        try:
            import cv2,numpy as np
            decoded,_,_=cv2.QRCodeDetector().detectAndDecode(cv2.imdecode(np.frombuffer(data,dtype=np.uint8),cv2.IMREAD_GRAYSCALE))
            assert decoded==r['downloadUrl'],decoded
        except ImportError: pass
        status,_,data=req('GET','/api/photos/'+token+'?scheme=http',headers={'Host':'192.168.1.50:8080'});assert status==200 and json.loads(data)['downloadUrl']=='http://192.168.1.50:8080/download/'+token
        server.BASE='http://192.168.1.50:8080';status,_,data=req('GET','/api/photos/'+token+'?scheme=https',headers={'Host':'localhost:8080'});assert status==200 and json.loads(data)['downloadUrl']=='http://192.168.1.50:8080/download/'+token
        assert req('POST','/api/photos',b'not a png',{'Content-Type':'image/png'})[0]==400
        assert req('POST','/api/photos',raw,{'Content-Type':'image/png','Origin':'https://untrusted.example'})[0]==403
        assert req('GET','/download/'+'0'*32)[0]==404
        assert req('GET','/../server.py')[0]==404
        print('PASS: static routes, same-origin HTTPS/LAN links, QR, PNG upload/download, optional origin override, validation')
    finally: h.shutdown();h.server_close()
