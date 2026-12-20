import io, json, os, re, secrets, time
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit, parse_qs
from PIL import Image
import qrcode

ROOT = Path(__file__).resolve().parent
DATA = Path(os.getenv('PHOTO_DIR', str(ROOT / 'photos')))
DATA.mkdir(parents=True, exist_ok=True)
BASE = os.getenv('PUBLIC_BASE_URL', '').rstrip('/')
if BASE:
    parsed = urlsplit(BASE)
    if parsed.scheme not in ('http','https') or not parsed.netloc or parsed.path or parsed.query or parsed.fragment or parsed.username or parsed.hostname in ('0.0.0.0','::'):
        raise ValueError('PUBLIC_BASE_URL must be an HTTP(S) origin, e.g. https://booth.example.com')
MAX = 45 * 1024 * 1024
TOKEN = r'[a-f0-9]{32}'
Image.MAX_IMAGE_PIXELS = 20_000_000

class Handler(BaseHTTPRequestHandler):
    def send_bytes(self, status, data, content_type, extra=None):
        self.send_response(status)
        self.send_header('Content-Type', content_type)
        self.send_header('Content-Length', str(len(data)))
        self.send_header('Cache-Control', (extra or {}).get('Cache-Control','no-store'))
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Referrer-Policy', 'no-referrer')
        for k,v in (extra or {}).items():
            if k.lower()!='cache-control': self.send_header(k,v)
        self.end_headers()
        self.wfile.write(data)
    def json(self, status, obj):
        self.send_bytes(status, json.dumps(obj).encode(), 'application/json')
    def request_host(self):
        host = self.headers.get('Host','')
        if not re.fullmatch(r'(?:[A-Za-z0-9.-]+|\[[0-9a-fA-F:]+\])(?::[0-9]{1,5})?',host):
            raise ValueError('Invalid Host')
        parsed = urlsplit('http://' + host)
        if parsed.port is not None and not 1 <= parsed.port <= 65535:
            raise ValueError('Invalid port')
        return host
    def origin(self, scheme='http'):
        if scheme not in ('http','https'): raise ValueError('Invalid scheme')
        host = self.request_host()
        return BASE or scheme + '://' + host
    def links(self, token, scheme):
        base = self.origin(scheme)
        return {'id':token, 'downloadUrl':base+'/download/'+token,
                'photoUrl':'/photo/'+token, 'qrUrl':'/qr/'+token+'?scheme='+scheme,
                'publicBaseConfigured':bool(BASE)}
    def request_scheme(self):
        values = parse_qs(urlsplit(self.path).query, keep_blank_values=True).get('scheme',['http'])
        if len(values) != 1 or values[0] not in ('http','https'):
            raise ValueError('Invalid scheme')
        return values[0]
    def do_GET(self):
        path = urlsplit(self.path).path
        if path in ('/','/index.html'):
            file=ROOT/'dist'/'index.html'
            if not file.is_file(): return self.json(503,{'error':'Frontend not built; run npm install and npm run build'})
            return self.send_bytes(200,file.read_bytes(),'text/html; charset=utf-8')
        if re.fullmatch(r'/assets/[A-Za-z0-9_.-]+\.(?:js|css|png|svg|woff2|woff)',path):
            file=ROOT/'dist'/path.lstrip('/')
            if not file.is_file(): return self.json(404,{'error':'Asset not found'})
            mime={'.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2','.woff':'font/woff'}[file.suffix]
            return self.send_bytes(200,file.read_bytes(),mime,{'Cache-Control':'public, max-age=31536000, immutable'})
        if re.fullmatch(r'/ai/(?:engine\.mjs|vendor/vision_bundle\.mjs|vendor/wasm/[a-zA-Z0-9_.-]+|models/[a-zA-Z0-9_.-]+)',path):
            file=ROOT/path.lstrip('/')
            if not file.is_file(): return self.json(404,{'error':'AI asset not installed'})
            mime={'.mjs':'text/javascript','.js':'text/javascript','.wasm':'application/wasm'}.get(file.suffix,'application/octet-stream')
            return self.send_bytes(200,file.read_bytes(),mime,{'Cache-Control':'public, max-age=86400'})
        if path == '/api/health': return self.json(200, {'ok':True,'publicBaseConfigured':bool(BASE)})
        info = re.fullmatch(r'/api/photos/('+TOKEN+r')',path)
        if info:
            token = info.group(1)
            if not (DATA/(token+'.png')).is_file(): return self.json(404,{'error':'Photo not found'})
            try: return self.json(200,self.links(token,self.request_scheme()))
            except ValueError: return self.json(400,{'error':'Invalid host or scheme'})
        match = re.fullmatch(r'/(download|photo|qr)/('+TOKEN+r')(?:\.png)?',path)
        if not match: return self.json(404,{'error':'Not found'})
        kind, token = match.groups(); file = DATA / (token+'.png')
        if not file.is_file(): return self.json(404,{'error':'Photo not found'})
        if kind == 'qr':
            try: url = self.origin(self.request_scheme())+'/download/'+token
            except ValueError: return self.json(400,{'error':'Invalid host'})
            code = qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_M, box_size=8, border=4)
            code.add_data(url); code.make(fit=True); b=io.BytesIO(); code.make_image(fill_color='black',back_color='white').save(b,format='PNG')
            return self.send_bytes(200,b.getvalue(),'image/png')
        return self.send_bytes(200,file.read_bytes(),'image/png', {'Content-Disposition':f'attachment; filename="framelab-{token[:8]}.png"'} if kind=='download' else None)
    def do_POST(self):
        if urlsplit(self.path).path != '/api/photos': return self.json(404,{'error':'Not found'})
        # No cross-origin writes; same-origin browser requests only.
        origin = self.headers.get('Origin')
        try:
            host = self.request_host()
            # Browser Origin supplies the external scheme even behind TLS termination.
            # Do not accept arbitrary forwarded hosts or cross-origin writes.
            if origin and origin not in ('http://'+host,'https://'+host):
                return self.json(403,{'error':'Origin not allowed'})
            scheme = 'https' if origin == 'https://'+host else 'http'
        except ValueError: return self.json(400,{'error':'Invalid host'})
        if self.headers.get('Content-Type','').split(';')[0] != 'image/png': return self.json(415,{'error':'PNG required'})
        try: n=int(self.headers.get('Content-Length','0'))
        except ValueError: return self.json(400,{'error':'Invalid length'})
        if not 0<n<=MAX: return self.json(413,{'error':'Image too large or empty'})
        try:
            raw=self.rfile.read(n)
            if len(raw)!=n: raise ValueError('Incomplete image')
            with Image.open(io.BytesIO(raw)) as im:
                if im.format!='PNG' or im.width*im.height>20_000_000: raise ValueError('Invalid image')
                im.load(); clean=im.convert('RGB'); out=io.BytesIO(); clean.save(out,format='PNG')
        except Exception: return self.json(400,{'error':'Invalid PNG image'})
        token=secrets.token_hex(16); path=DATA/(token+'.png'); tmp=DATA/(token+'.tmp')
        try:
            tmp.write_bytes(out.getvalue()); os.replace(tmp,path)
        except OSError:
            tmp.unlink(missing_ok=True); return self.json(507,{'error':'Unable to save photo'})
        self.json(201,{**self.links(token,scheme),'created':int(time.time()*1000)})

if __name__=='__main__':
    port=int(os.getenv('PORT','8080')); print(f'FrameLab listening on {port}',flush=True)
    ThreadingHTTPServer(('0.0.0.0',port),Handler).serve_forever()
