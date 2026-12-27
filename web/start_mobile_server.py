"""Serve the standalone mobile build on the local Wi-Fi network (0.0.0.0) with gzip for text assets."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from functools import partial
import gzip, os, socket

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent / 'mobile_site'
if not (ROOT / 'index.html').exists():
    raise SystemExit('mobile_site/index.html not found. Run the pack step first.')

TEXT_EXT = ('.html', '.js', '.css', '.json', '.txt', '.svg')

class GzipHandler(SimpleHTTPRequestHandler):
    def do_GET(self):
        path = self.translate_path(self.path)
        accepts = self.headers.get('Accept-Encoding', '')
        if ('gzip' in accepts and os.path.isfile(path) and path.lower().endswith(TEXT_EXT)):
            try:
                data = gzip.compress(Path(path).read_bytes(), compresslevel=6)
                self.send_response(200)
                ctype = self.guess_type(path)
                self.send_header('Content-Type', ctype)
                self.send_header('Content-Encoding', 'gzip')
                self.send_header('Content-Length', str(len(data)))
                self.send_header('Vary', 'Accept-Encoding')
                self.send_header('Cache-Control', 'no-cache')
                self.end_headers()
                self.wfile.write(data)
                return
            except OSError:
                pass
        super().do_GET()
    def end_headers(self):
        self.send_header('X-Content-Type-Options', 'nosniff')
        super().end_headers()

def lan_ip():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(('8.8.8.8', 80))
        return s.getsockname()[0]
    except Exception:
        return '127.0.0.1'
    finally:
        s.close()

ip = lan_ip()
server = None
for port in range(8090, 8101):
    try:
        handler = partial(GzipHandler, directory=str(ROOT))
        server = ThreadingHTTPServer(('0.0.0.0', port), handler)
        break
    except OSError:
        continue
if server is None:
    raise SystemExit('No free port in 8090-8100.')
print('Snowveil mobile build is running (same Wi-Fi).', flush=True)
print(f'  Phone  : http://{ip}:{server.server_address[1]}/', flush=True)
print(f'  PC     : http://127.0.0.1:{server.server_address[1]}/', flush=True)
print('Keep this window open. Press Ctrl+C to stop.', flush=True)
try:
    server.serve_forever()
except KeyboardInterrupt:
    pass
finally:
    server.server_close()
