"""Launch the Snowveil Sanctuary interactive page on a local port (8080-8090)."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from functools import partial
import threading
import webbrowser

ROOT = Path(__file__).resolve().parent
server = None
port = None
for port in range(8080, 8091):
    try:
        handler = partial(SimpleHTTPRequestHandler, directory=str(ROOT))
        server = ThreadingHTTPServer(("127.0.0.1", port), handler)
        break
    except OSError:
        continue
if server is None:
    raise SystemExit("No free local port in the range 8080-8090.")
url = f"http://127.0.0.1:{server.server_address[1]}/snow.html"
print(f"Snowveil Sanctuary is available at {url}")
print("Keep this window open while exploring. Press Ctrl+C to stop.")
threading.Timer(0.8, lambda: webbrowser.open(url)).start()
try:
    server.serve_forever()
except KeyboardInterrupt:
    pass
finally:
    server.server_close()
