#!/usr/bin/env bash
# Personal AI Assistant - macOS / Linux PC & Laptop Operator Bridge
# Serves the PWA on http://127.0.0.1:8787 (full WebAuthn biometrics + mic persistence)
# and handles safe native app launching via allowlist.

set -euo pipefail
PORT="${1:-8787}"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/../.." && pwd)"

if ! command -v python3 >/dev/null 2>&1; then
  echo "python3 is required for the macOS/Linux operator bridge."
  echo "You can still open $ROOT_DIR/index.html directly in your browser."
  exit 1
fi

echo "Starting Personal AI Assistant at http://127.0.0.1:$PORT ..."

python3 - "$ROOT_DIR" "$PORT" <<'EOF'
import http.server, json, os, platform, subprocess, sys, urllib.parse, webbrowser

root = os.path.abspath(sys.argv[1])
port = int(sys.argv[2])
is_mac = platform.system() == "Darwin"

ALLOWED_MAC = {
    "calculator": ["open", "-a", "Calculator"],
    "notes": ["open", "-a", "Notes"],
    "camera": ["open", "-a", "Photo Booth"],
    "files": ["open", os.path.expanduser("~")],
    "vscode": ["open", "-a", "Visual Studio Code"],
    "vs code": ["open", "-a", "Visual Studio Code"],
    "browser": ["open", "-a", "Safari"],
    "youtube": ["open", "https://www.youtube.com"],
    "spotify": ["open", "-a", "Spotify"],
}

ALLOWED_LINUX = {
    "calculator": ["gnome-calculator"],
    "files": ["xdg-open", os.path.expanduser("~")],
    "vscode": ["code"],
    "vs code": ["code"],
    "youtube": ["xdg-open", "https://www.youtube.com"],
    "browser": ["xdg-open", "https://www.google.com"],
}

class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=root, **kwargs)

    def send_json(self, code, data):
        body = json.dumps(data).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Access-Control-Allow-Origin", f"http://127.0.0.1:{port}")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, X-Assistant-Token")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", f"http://127.0.0.1:{port}")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, X-Assistant-Token")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.end_headers()

    def do_POST(self):
        length = int(self.headers.get("Content-Length", 0))
        payload = json.loads(self.rfile.read(length).decode("utf-8") or "{}") if length else {}
        if self.path == "/api/ping":
            return self.send_json(200, {"ok": True, "os": platform.system()})
        if self.path == "/api/open-app":
            name = str(payload.get("name", "")).lower().strip()
            cmd_table = ALLOWED_MAC if is_mac else ALLOWED_LINUX
            cmd = cmd_table.get(name)
            if cmd:
                subprocess.Popen(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
                return self.send_json(200, {"ok": True, "launched": name})
            url = str(payload.get("command", ""))
            if url.startswith(("http://", "https://")):
                subprocess.Popen(["open" if is_mac else "xdg-open", url])
                return self.send_json(200, {"ok": True, "launched": url})
            return self.send_json(403, {"ok": False, "error": "App not in allowlist"})
        return self.send_json(404, {"ok": False, "error": "Not found"})

server = http.server.ThreadingHTTPServer(("127.0.0.1", port), Handler)
webbrowser.open(f"http://127.0.0.1:{port}/")
try:
    server.serve_forever()
except KeyboardInterrupt:
    server.server_close()
EOF
