#!/usr/bin/env python3
"""Single-user Starlight Phone sync API and optional same-origin static host."""

import argparse
from functools import partial
from hmac import compare_digest
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import sqlite3
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
EMPTY = {"version": 1, "pet": None, "visits": {}}
MAX_BODY = 128 * 1024
STATIC_FOLDERS = {"assets", "css", "js", "vendor", "wallpapers"}
STATIC_FILES = {"index.html", "starlight-sw.js", "disk.json", "health.json", "disk-widget.json"}
ISLANDS = {"beijing", "paris", "kyoto", "santorini", "iceland", "maldives", "newyork", "alps"}


def valid_stamp(stamp):
    return (
        isinstance(stamp, list) and len(stamp) == 2
        and type(stamp[0]) is int and 0 <= stamp[0] <= (2**53 - 1)
        and isinstance(stamp[1], str) and 0 < len(stamp[1]) <= 81
    )


def valid_snapshot(snapshot):
    if not isinstance(snapshot, dict) or snapshot.get("version") != 1:
        return False
    pet, visits = snapshot.get("pet"), snapshot.get("visits")
    if pet is not None and (
        not isinstance(pet, dict) or not valid_stamp(pet.get("stamp"))
        or not isinstance(pet.get("value"), dict)
    ):
        return False
    return (
        isinstance(visits, dict) and set(visits) <= ISLANDS
        and all(
            isinstance(visit, dict) and valid_stamp(visit.get("stamp"))
            and type(visit.get("first")) is int and 0 < visit["first"] <= (2**53 - 1)
            and isinstance(visit.get("note"), str) and len(visit["note"]) <= 240
            for visit in visits.values()
        )
    )


class Store:
    def __init__(self, filename):
        self.filename = filename
        filename.parent.mkdir(parents=True, exist_ok=True)
        with self.connect() as conn:
            conn.execute("PRAGMA journal_mode=WAL")
            conn.execute("CREATE TABLE IF NOT EXISTS state (id INTEGER PRIMARY KEY, revision INTEGER, snapshot TEXT)")
            conn.execute("INSERT OR IGNORE INTO state VALUES (1, 0, ?)", (json.dumps(EMPTY),))

    def connect(self):
        return sqlite3.connect(self.filename, timeout=5)

    def read(self):
        with self.connect() as conn:
            revision, raw = conn.execute("SELECT revision, snapshot FROM state WHERE id=1").fetchone()
        return {"revision": revision, "snapshot": json.loads(raw)}

    def write(self, base, snapshot):
        with self.connect() as conn:
            cursor = conn.execute(
                "UPDATE state SET revision=revision+1, snapshot=? WHERE id=1 AND revision=?",
                (json.dumps(snapshot, ensure_ascii=False, allow_nan=False), base),
            )
            if cursor.rowcount != 1:
                return None
        return {"revision": base + 1, "snapshot": snapshot}


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, store, token, origins, **kwargs):
        self.store, self.token, self.origins = store, token, origins
        super().__init__(*args, directory=str(ROOT), **kwargs)

    @property
    def path_only(self):
        return urlsplit(self.path).path

    def end_headers(self):
        self.send_header("X-Content-Type-Options", "nosniff")
        if self.path_only.startswith("/v1/"):
            self.send_header("Cache-Control", "no-store")
            self.send_header("Vary", "Origin")
            origin = self.headers.get("Origin")
            if origin in self.origins:
                self.send_header("Access-Control-Allow-Origin", origin)
                self.send_header("Access-Control-Allow-Methods", "GET, PUT, OPTIONS")
                self.send_header("Access-Control-Allow-Headers", "Authorization, Content-Type")
        super().end_headers()

    def respond(self, code, value):
        data = json.dumps(value, ensure_ascii=False, allow_nan=False).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(data)

    def authorized(self):
        actual = self.headers.get("Authorization", "").encode("utf-8")
        if compare_digest(actual, self.token):
            return True
        self.respond(401, {"error": "unauthorized"})
        return False

    def do_OPTIONS(self):
        if self.path_only not in ("/v1/health", "/v1/state") or self.headers.get("Origin") not in self.origins:
            self.respond(403, {"error": "origin_not_allowed"})
            return
        self.send_response(204)
        self.end_headers()

    def static_allowed(self):
        path = unquote(self.path_only)
        parts = [part for part in path.split("/") if part]
        if any(part.startswith(".") or "\\" in part for part in parts):
            return False
        if parts and parts[0] not in STATIC_FOLDERS and path.lstrip("/") not in STATIC_FILES:
            return False
        target = ROOT.joinpath(*parts).resolve()
        return target.is_relative_to(ROOT) and (not parts or target.is_file())

    def do_GET(self):
        if self.path_only == "/v1/health":
            self.respond(200, {"status": "ok", "protocol": 1})
        elif self.path_only == "/v1/state":
            if self.authorized():
                try:
                    self.respond(200, self.store.read())
                except sqlite3.Error:
                    self.respond(503, {"error": "storage_unavailable"})
        elif self.static_allowed():
            super().do_GET()
        else:
            self.respond(404, {"error": "not_found"})

    def do_HEAD(self):
        if self.static_allowed():
            super().do_HEAD()
        else:
            self.respond(404, {"error": "not_found"})

    def do_PUT(self):
        if self.path_only != "/v1/state":
            self.respond(404, {"error": "not_found"})
            return
        if not self.authorized():
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if not 0 < length <= MAX_BODY:
                self.respond(413, {"error": "invalid_size"})
                return
            payload = json.loads(self.rfile.read(length))
            revision = payload["baseRevision"]
            snapshot = payload["snapshot"]
            if type(revision) is not int or not 0 <= revision < 2**53 or not valid_snapshot(snapshot):
                raise ValueError("invalid state")
            saved = self.store.write(revision, snapshot)
        except (ValueError, UnicodeError, TypeError, KeyError):
            self.respond(400, {"error": "invalid_state"})
            return
        except sqlite3.Error:
            self.respond(503, {"error": "storage_unavailable"})
            return
        if saved is None:
            self.respond(409, {"error": "revision_conflict"})
        else:
            self.respond(200, saved)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--db", type=Path, default=Path.home() / ".local/share/xiaoweilai-phone/state.sqlite3")
    parser.add_argument("--origin", action="append", default=[], help="Exact HTTPS frontend origin, without a path")
    args = parser.parse_args()
    token = os.environ.get("XWL_SYNC_TOKEN", "")
    if len(token) < 24 or not token.isascii() or not token.isprintable() or any(c.isspace() for c in token):
        parser.error("set XWL_SYNC_TOKEN to a random ASCII token of at least 24 characters")
    for origin in args.origin:
        address = urlsplit(origin)
        if not address.netloc or address.scheme != "https" or address.path or address.query or address.fragment or address.username:
            parser.error("--origin requires an exact HTTPS origin without a path")
    os.umask(0o077)
    handler = partial(Handler, store=Store(args.db.expanduser()), token=("Bearer " + token).encode(), origins=set(args.origin))
    with ThreadingHTTPServer((args.host, args.port), handler) as server:
        print(f"Starlight Phone listening on http://{args.host}:{args.port}", flush=True)
        server.serve_forever()


if __name__ == "__main__":
    main()
