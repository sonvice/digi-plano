#!/usr/bin/env python3
"""Servidor local ligero para visualizar versiones 2D y 3D de ArchLang en vivo."""
import glob
import http.server
import json
import os
import socketserver

PORT = 8765
DIR = os.path.dirname(os.path.abspath(__file__))


def sort_key(path):
    stem = os.path.splitext(os.path.basename(path))[0]
    if stem.endswith("-original") or stem == "planta-alta":
        return (0, 0, stem)
    import re
    m = re.search(r"-v(\d+)$", stem)
    if m:
        return (1, int(m.group(1)), stem)
    return (2, 0, stem)


def list_versions():
    arch_files = sorted(glob.glob(os.path.join(DIR, "*.arch")), key=sort_key)
    versions = []
    for path in arch_files:
        stem = os.path.splitext(os.path.basename(path))[0]
        label = stem
        try:
            with open(path, "r", encoding="utf-8") as f:
                first_line = f.readline().strip()
                if first_line.startswith("plan ") and '"' in first_line:
                    label = first_line.split('"', 2)[1]
        except OSError:
            pass
        versions.append({
            "id": stem,
            "label": label,
            "has_svg": os.path.exists(os.path.join(DIR, f"{stem}.svg")),
            "has_pdf": os.path.exists(os.path.join(DIR, f"{stem}.pdf")),
            "has_dxf": os.path.exists(os.path.join(DIR, f"{stem}.dxf")),
            "has_png": os.path.exists(os.path.join(DIR, f"{stem}.png")),
            "has_glb": os.path.exists(os.path.join(DIR, f"{stem}.glb")),
            "has_3d_html": os.path.exists(os.path.join(DIR, f"{stem}-3d.html")),
            "has_render_3d": os.path.exists(os.path.join(DIR, f"{stem}-render-3d.html")),
        })
    return versions


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=DIR, **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store, must-revalidate")
        super().end_headers()

    def do_GET(self):
        if self.path.startswith("/api/versions"):
            data = json.dumps(list_versions()).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return
        if self.path in ("/", ""):
            self.path = "/index.html"
        return super().do_GET()


def write_versions_json():
    with open(os.path.join(DIR, "versions.json"), "w", encoding="utf-8") as f:
        json.dump(list_versions(), f, indent=2, ensure_ascii=False)
        f.write("\n")


if __name__ == "__main__":
    write_versions_json()
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(("127.0.0.1", PORT), NoCacheHandler) as httpd:
        print(f"Visor en vivo (2D + 3D + Versiones) en http://127.0.0.1:{PORT}", flush=True)
        httpd.serve_forever()
