"""OFFDAY classroom shop. Start with python3 server.py, then open localhost:3000."""

from contextlib import closing
from hashlib import pbkdf2_hmac
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import mimetypes
from pathlib import Path
import re
import secrets
import sqlite3
import time
from urllib.parse import urlsplit


ROOT = Path(__file__).resolve().parent
DATABASE = ROOT / "shop.db"
SESSION_SECONDS = 8 * 60 * 60
# Only these files are public. In particular, never serve shop.db or the Git folder.
PUBLIC_FILES = {
    "index.html", "register.html", "css/style.css", "js/shop-api.js",
    "catalog.js", "shop.js", "offday.svg", "favicon.svg", "dm-sans.woff2",
}
PUBLIC_FILES.update("images/" + image.name for image in (ROOT / "images").glob("*.webp"))


def connect():
    db = sqlite3.connect(DATABASE)
    db.row_factory = sqlite3.Row  # Read fields by name, e.g. row["price"].
    db.execute("PRAGMA foreign_keys = ON")
    return db


def setup():
    with closing(connect()) as db:
        db.executescript((ROOT / "database.sql").read_text(encoding="utf-8"))


class ShopError(Exception):
    """A message that is safe to show to a customer."""

    def __init__(self, message, status=400):
        super().__init__(message)
        self.status = status


def products(db):
    rows = db.execute("SELECT * FROM products ORDER BY id")
    return [dict(row) for row in rows]


def hash_password(password, salt):
    # A different random salt for each account makes identical passwords hash differently.
    digest = pbkdf2_hmac("sha256", password.encode(), bytes.fromhex(salt), 600_000)
    return salt + ":" + digest.hex()


def authenticate(db, data, registering):
    username = data.get("username")
    password = data.get("password")
    if not isinstance(username, str) or not re.fullmatch(r"[a-zA-Z0-9_]{3,24}", username):
        raise ShopError("Use 3–24 letters, numbers or underscores for your username.")
    if not isinstance(password, str) or not 8 <= len(password) <= 128 or not password.strip():
        raise ShopError("Use a password with 8–128 characters.")

    if registering:
        hashed = hash_password(password, secrets.token_hex(16))
        try:
            with db:
                cursor = db.execute(
                    "INSERT INTO users (username, password_hash) VALUES (?, ?)",
                    (username, hashed),
                )
        except sqlite3.IntegrityError:
            raise ShopError("That username is taken. Try another or sign in.", 409)
        return {"id": cursor.lastrowid, "username": username}

    user = db.execute("SELECT * FROM users WHERE username = ?", (username,)).fetchone()
    stored = user["password_hash"] if user else "00" * 16 + ":"
    salt = stored.split(":")[0]
    if not secrets.compare_digest(hash_password(password, salt), stored):
        raise ShopError("Check your username and password.", 401)
    return {"id": user["id"], "username": user["username"]}


def history(db, user_id, receipt=None):
    # Group the rows by receipt, so the shipping charge is counted once per checkout.
    query = """SELECT orders.*, products.name FROM orders
               JOIN products ON orders.product_id = products.id
               WHERE orders.user_id = ?"""
    values = [user_id]
    if receipt:
        query += " AND receipt = ?"
        values.append(receipt)
    grouped = {}
    for row in db.execute(query + " ORDER BY orders.id DESC", values):
        code = row["receipt"]
        if code not in grouped:
            fee = 12 if row["delivery"] == "express" else 0
            grouped[code] = {"code": code, "date": row["placed_at"], "shipping": fee,
                             "total": fee, "lines": []}
        order = grouped[code]
        order["lines"].append({
            "id": row["product_id"], "name": row["name"], "qty": row["quantity"],
            "color": row["color"], "size": row["size"], "price": row["unit_price"],
        })
        order["total"] += row["quantity"] * row["unit_price"]
    return list(grouped.values())


def place_order(db, user_id, data):
    items = data.get("items")
    delivery = data.get("delivery")
    if not isinstance(items, list) or not 1 <= len(items) <= 100:
        raise ShopError("Your bag must have between 1 and 100 lines.")
    if delivery not in ("standard", "express"):
        raise ShopError("Choose standard or express delivery.")

    receipt = "OD" + secrets.token_hex(6).upper()
    # A single transaction saves the whole bag or rolls back every line on error.
    with db:
        db.execute("BEGIN IMMEDIATE")
        for item in items:
            if not isinstance(item, dict) or type(item.get("id")) is not int:
                raise ShopError("Choose a valid product.")
            qty = item.get("qty")
            if type(qty) is not int or not 1 <= qty <= 99:
                raise ShopError("Choose 1–99 items per color and size.")
            product_id = item["id"]
            if not 0 < product_id < 2**63:
                raise ShopError("Choose a valid product.")
            product = db.execute("SELECT * FROM products WHERE id = ?", (product_id,)).fetchone()
            if not product:
                raise ShopError("That product is no longer available.")
            if item.get("color") not in product["colors"].split("|"):
                raise ShopError("That color is unavailable. Edit your bag.")
            if item.get("size") not in product["sizes"].split("|"):
                raise ShopError("That size is unavailable. Edit your bag.")
            # Read the price from SQLite and the buyer from the signed-in session.
            db.execute(
                """INSERT INTO orders
                   (user_id, product_id, quantity, color, size, unit_price, receipt, delivery)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
                (user_id, product_id, qty, item["color"], item["size"], product["price"],
                 receipt, delivery),
            )
    return history(db, user_id, receipt)[0]


class ShopHandler(BaseHTTPRequestHandler):
    def send_data(self, status, body, kind, cookie=None):
        self.send_response(status)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        if cookie:
            self.send_header("Set-Cookie", cookie)
        self.end_headers()
        self.wfile.write(body)

    def reply(self, value, status=200, cookie=None):
        self.send_data(status, json.dumps(value).encode(), "application/json", cookie)

    def read_json(self):
        if self.headers.get_content_type() != "application/json":
            raise ShopError("Use JSON for this request.", 415)
        if self.headers.get("Sec-Fetch-Site") == "cross-site":
            raise ShopError("Open the shop to continue.", 403)
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if not 0 < length <= 32_768:
                raise ShopError("Request is empty or too large.", 413)
            data = json.loads(self.rfile.read(length))
        except (ValueError, RecursionError):
            raise ShopError("Invalid JSON.")
        if not isinstance(data, dict):
            raise ShopError("Send a JSON object.")
        return data

    def api(self, db, path):
        # A random cookie identifies the account. Sessions expire on restart or after 8 hours.
        cookies = SimpleCookie(self.headers.get("Cookie", ""))
        token = cookies["offday"].value if "offday" in cookies else ""
        sessions = self.server.sessions
        user, expires = sessions.get(token, (None, 0))
        if expires <= time.time():
            sessions.pop(token, None)
            user = None

        if self.command == "GET":
            if path == "/api/products":
                return self.reply(products(db))
            if path == "/api/me":
                return self.reply(user)
            if path == "/api/orders" and user:
                return self.reply(history(db, user["id"]))
        else:
            data = self.read_json()
            if path in ("/api/register", "/api/login"):
                registering = path == "/api/register"
                user = authenticate(db, data, registering)
                sessions.pop(token, None)
                token = secrets.token_urlsafe(32)
                sessions[token] = (user, time.time() + SESSION_SECONDS)
                cookie = f"offday={token}; Path=/; HttpOnly; SameSite=Strict; Max-Age={SESSION_SECONDS}"
                return self.reply(user, 201 if registering else 200, cookie)
            if path == "/api/logout":
                sessions.pop(token, None)
                return self.reply(None, 200, "offday=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0")
            if path == "/api/orders" and user:
                return self.reply(place_order(db, user["id"], data), 201)
        if path == "/api/orders":
            raise ShopError("Please sign in to see or place orders.", 401)
        raise ShopError("Unknown shop route.", 404)

    def route(self):
        path = urlsplit(self.path).path
        if self.command == "GET" and not path.startswith("/api/"):
            name = "index.html" if path == "/" else path[1:]
            if name not in PUBLIC_FILES or not (ROOT / name).is_file():
                return self.reply({"error": "File not found."}, 404)
            kind = mimetypes.guess_type(name)[0] or "application/octet-stream"
            if kind.startswith("text/"):
                kind += "; charset=utf-8"
            return self.send_data(200, (ROOT / name).read_bytes(), kind)
        try:
            with closing(connect()) as db:
                self.api(db, path)
        except ShopError as error:
            self.reply({"error": str(error)}, error.status)
        except sqlite3.Error:
            self.reply({"error": "The database is busy. Try again."}, 503)

    do_GET = route
    do_POST = route


def make_server(port=3000):
    setup()
    server = ThreadingHTTPServer(("127.0.0.1", port), ShopHandler)
    server.sessions = {}
    return server


if __name__ == "__main__":
    with make_server() as shop:
        print("OFFDAY is running at http://127.0.0.1:3000")
        try:
            shop.serve_forever()
        except KeyboardInterrupt:
            print("Shop closed.")

