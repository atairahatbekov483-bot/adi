"""Run with python3 -m unittest discover -s tests -v from the project folder."""

from contextlib import closing
from http.cookiejar import CookieJar
import json
from pathlib import Path
import sqlite3
import tempfile
from threading import Thread
import unittest
from urllib.error import HTTPError
from urllib.request import build_opener, HTTPCookieProcessor, Request

import server


def browser():
    # Each test browser has a separate login cookie.
    return build_opener(HTTPCookieProcessor(CookieJar()))


class ShopTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.addCleanup(setattr, server, "DATABASE", server.DATABASE)
        server.DATABASE = Path(folder.name) / "shop.db"
        shop = server.make_server(0)
        self.addCleanup(shop.server_close)
        self.addCleanup(shop.shutdown)
        Thread(target=shop.serve_forever, daemon=True).start()
        self.base = f"http://127.0.0.1:{shop.server_port}/"
        self.client = browser()
        self.login = {"username": "sample_user", "password": "class-demo-only"}
        self.item = {"id": 1, "qty": 2, "color": "Navy", "size": "M"}

    def request(self, path, data=None, expected=200):
        body = None if data is None else json.dumps(data).encode()
        request = Request(self.base + path, data=body, headers={"Content-Type": "application/json"})
        try:
            response = self.client.open(request, timeout=5)
        except HTTPError as error:
            response = error
        with response:
            self.assertEqual(response.status, expected, path)
            return json.load(response)

    def test_catalog_and_restart(self):
        rows = self.request("api/products")
        self.assertEqual(len(rows), 50)
        self.assertEqual(sum(len(p["colors"].split("|")) for p in rows), 200)
        for row in rows:
            self.assertTrue((server.ROOT / "images" / f"{row['id']}.webp").is_file())
        with closing(server.connect()) as db:
            db.execute("UPDATE products SET price = 92 WHERE id = 1")
            db.commit()
        server.setup()
        self.assertEqual(self.request("api/products")[0]["price"], 92)

    def test_registration_and_login(self):
        self.request("api/register", {"username": "x", "password": "short"}, 400)
        user = self.request("api/register", self.login, 201)
        self.assertEqual(self.request("api/me"), user)
        self.assertNotIn("password_hash", user)
        duplicate = dict(self.login, username="SAMPLE_USER")
        self.request("api/register", duplicate, 409)
        self.request("api/logout", {})
        self.assertIsNone(self.request("api/me"))
        self.request("api/login", dict(self.login, password="incorrect"), 401)
        self.assertEqual(self.request("api/login", self.login), user)
        with closing(server.connect()) as db:
            hashed = db.execute("SELECT password_hash FROM users").fetchone()[0]
            self.assertNotIn(self.login["password"], hashed)

    def test_receipts_and_account_isolation(self):
        self.request("api/orders", expected=401)
        self.request("api/register", self.login, 201)
        lines = [dict(self.item, price=1), dict(self.item, color="Pine", size="L", qty=1)]
        order = self.request("api/orders", {
            "items": lines, "delivery": "express", "user_id": 999
        }, 201)
        self.assertEqual(order["total"], 3 * 89 + 12)
        self.assertEqual({line["size"] for line in order["lines"]}, {"L", "M"})
        self.assertEqual({line["color"] for line in order["lines"]}, {"Navy", "Pine"})
        first = self.client
        self.client = browser()
        self.request("api/register", dict(self.login, username="another_user"), 201)
        self.assertEqual(self.request("api/orders"), [])
        self.client = first
        server.setup()
        self.assertEqual(self.request("api/orders"), [order])

    def test_bad_order_rolls_back_all_lines(self):
        self.request("api/register", self.login, 201)
        for bad in ({"qty": 0}, {"qty": True}, {"id": 999}, {"color": "Missing"}, {"size": "XXXS"}):
            self.request("api/orders", {
                "items": [self.item, dict(self.item, **bad)], "delivery": "standard"
            }, 400)
        self.assertEqual(self.request("api/orders"), [])

    def test_private_files_and_foreign_keys(self):
        for path in ["shop.db", "database.sql", "server.py", ".git/config"]:
            self.request(path, expected=404)
        with closing(server.connect()) as db:
            self.assertEqual(len(db.execute("PRAGMA foreign_key_list(orders)").fetchall()), 2)
            with self.assertRaises(sqlite3.IntegrityError):
                db.execute("""INSERT INTO orders
                    (user_id, product_id, quantity, color, size, unit_price, receipt, delivery)
                    VALUES (88, 1, 1, 'Navy', 'M', 89, 'SAMPLE', 'standard')""")


if __name__ == "__main__":
    unittest.main()
