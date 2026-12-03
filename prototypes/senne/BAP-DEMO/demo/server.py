#!/usr/bin/env python3
"""Lokale server voor de demo: serveert deze map en geeft tekeningen door.

De iPad stuurt een tekening naar POST /relay, de wereld haalt ze op met
GET /relay?na=<nummer>. Alleen de laatste tekening wordt bewaard, in het
geheugen: niets op schijf, niets in de cloud.
POST /relay/status {kind: start | ping | cancel}: is er iemand aan het tekenen?
(het wachtscherm toont dat). GET /relay geeft dat mee als "tekent".
Zolang er gespeeld wordt, meldt de wereld dat bij elke vraag (GET /relay?...&bezig=1). Dan geeft GET /relay
"bezig": true (de iPad toont een zandloper i.p.v. de startknop) en weigert POST /relay een tekening (409).

Starten:  python3 server.py        (of: python3 server.py 5190)
"""
import json
import socket
import sys
import threading
import time
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlsplit

MAX_BYTES = 2_000_000
slot = threading.Lock()
laatste = {"n": 0, "wobbel": None}
status = {"kind": None, "t": 0.0}
wereld = {"bezig": False, "t": 0.0}  # speelt de wereld nu een spel? (zegt ze zelf, elke seconde)
STIL = 20  # zoveel seconden zonder ping = er tekent niemand meer


class Server(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")  # handig bij het tweaken
        super().end_headers()

    def json(self, data, code=200):
        body = json.dumps(data).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def verborgen(self):
        # .git en andere verborgen bestanden niet op het netwerk zetten
        return any(d.startswith(".") for d in unquote(urlsplit(self.path).path).split("/"))

    def do_GET(self):
        url = urlsplit(self.path)
        if url.path == "/relay":
            try:
                na = int(parse_qs(url.query).get("na", ["0"])[0])
            except ValueError:
                na = 0
            q = parse_qs(url.query)
            with slot:
                if "bezig" in q:  # enkel de wereld stuurt dit mee
                    wereld.update(bezig=q["bezig"][0] == "1", t=time.time())
                n, wobbel = laatste["n"], laatste["wobbel"]
                tekent = status["kind"] in ("start", "ping") and time.time() - status["t"] < STIL
                bezig = speelt()
            if "status" in q:  # de iPad: enkel de toestand, niet de (grote) tekening
                return self.json({"tekent": tekent, "bezig": bezig})
            return self.json({"n": n, "wobbel": wobbel if n > na else None, "tekent": tekent, "bezig": bezig})
        if self.verborgen():
            return self.send_error(404)
        super().do_GET()

    def do_HEAD(self):
        if self.verborgen():
            return self.send_error(404)
        super().do_HEAD()

    def do_POST(self):
        pad = urlsplit(self.path).path
        if pad not in ("/relay", "/relay/status"):
            return self.send_error(404)
        if not self.headers.get("Content-Type", "").startswith("application/json"):
            return self.send_error(400)
        try:
            lengte = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            return self.send_error(400)
        if not 0 < lengte <= MAX_BYTES:
            return self.send_error(413 if lengte > MAX_BYTES else 400)
        if pad == "/relay/status":
            try:
                kind = json.loads(self.rfile.read(lengte))["kind"]
                assert kind in ("start", "ping", "cancel")
            except Exception:
                return self.send_error(400)
            with slot:
                status.update(kind=kind, t=time.time())
            return self.json({"ok": True})
        try:
            wobbel = json.loads(self.rfile.read(lengte))
            assert isinstance(wobbel["strokes"], list)
        except Exception:
            return self.send_error(400)
        with slot:
            bezig = speelt()
        if bezig:  # er wordt nog gespeeld: niet overschrijven (de iPad probeert het straks opnieuw)
            return self.send_error(409)
        with slot:
            status.update(kind="klaar", t=time.time())
            # nummer op basis van de tijd: blijft stijgen, ook na een herstart
            laatste["n"] = max(laatste["n"] + 1, int(time.time() * 1000))
            laatste["wobbel"] = wobbel
        print(f"tekening ontvangen van {self.client_address[0]} ({lengte // 1024} kB)", flush=True)
        self.json({"ok": True})

    def log_message(self, *args):
        pass  # anders staat de terminal vol met elke poll


def speelt():
    """Speelt de wereld? Enkel als ze het de laatste 5 seconden nog gezegd heeft (anders is ze dicht)."""
    return wereld["bezig"] and time.time() - wereld["t"] < 5


def lan_ip():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("10.255.255.255", 1))  # er wordt niets verstuurd
        return s.getsockname()[0]
    except OSError:
        return None
    finally:
        s.close()


if __name__ == "__main__":
    poort = int(sys.argv[1]) if len(sys.argv) > 1 else 5190
    map_ = Path(__file__).resolve().parent
    server = ThreadingHTTPServer(("0.0.0.0", poort), partial(Server, directory=str(map_)))
    print(f"Wereld (op deze Mac):  http://localhost:{poort}/wereld/")
    ip = lan_ip()
    if ip:
        print(f"Tekenen (op de iPad):  http://{ip}:{poort}/ipad/")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
