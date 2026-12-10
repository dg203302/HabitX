"""Servidor de desarrollo sin caché: el navegador siempre pide la versión actual
de HTML, CSS y JS (http.server a secas deja que el navegador mezcle archivos viejos)."""
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


class NoCacheHandler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store, must-revalidate")
        super().end_headers()


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 5500
    root = Path(__file__).resolve().parent.parent
    handler = partial(NoCacheHandler, directory=str(root))
    ThreadingHTTPServer(("", port), handler).serve_forever()
