# OFFDAY – My Online Shop

**Student code** — Kept private in this public repository

**My shop sells** — Clothing for women and men, including track jackets, knitwear, T-shirts, jeans and dresses.

OFFDAY has **50 styles and 200 color options**. A shopper can compare colors, pick a size, save favorites and review past demo orders. Checkout takes no payments and sends no shipments.

## 1. My files

| File | Part | What it does |
| --- | --- | --- |
| [index.html](index.html) | Frontend | Holds the shop window, clothing categories, product grid and shopping bag. |
| [css/style.css](css/style.css) | Frontend | Styles the storefront and registration page, including the mobile layout. |
| [js/shop-api.js](js/shop-api.js) | Frontend | Uses `fetch` to request products, register users, sign in and save or read orders. |
| [register.html](register.html) | Frontend | Lets a shopper register or sign in with a username and password. |
| [shop.js](shop.js) | Frontend | Displays products and runs search, filters, color previews, the bag and order history. |
| [catalog.js](catalog.js) | Frontend | Defines the color swatches and a backup catalog for offline browsing. |
| [server.py](server.py) | Backend | Serves the pages, checks requests, runs SQL and sends back JSON. |
| [database.sql](database.sql) | Database | Creates five linked tables and adds the 50 OFFDAY designs with their prices, colors and sizes. |
| `shop.db` | Database | Stores the catalog, accounts and orders on the computer running the server. Python creates it on first launch. Git ignores it to keep customer data private. |
| [tests/test_shop.py](tests/test_shop.py) | Tests | Checks the shop using a temporary database, so testing leaves the real shop data alone. |

### Run the full shop

1. Download the repository and unzip it, or clone it with Git.
2. Open a terminal in the folder that contains `server.py`. Use Python 3.10 or newer. The shop uses only the Python standard library.
3. Run `python3 server.py` on macOS or Linux, or `py server.py` on Windows.
4. Open [the shop on your computer](http://127.0.0.1:3000/). Keep the terminal open while using the shop. Press **Ctrl+C** to stop it.

Opening `index.html` directly gives an offline preview. Registration and order history require the running Python server. GitHub Pages can serve the static preview only.

### Try a complete order

Open **Register** and create a test account with a nickname and a password used only for this demo. Choose the **Rally Track Jacket**, select **Navy** and **M**, and add two jackets to the bag. With express delivery, the total should be **$190** because two $89 jackets cost $178 and delivery adds $12 once.

Place the demo order, sign out and sign back in. Open **My orders** to see the same receipt. To run the automatic checks, use `python3 -m unittest discover -s tests -v` or replace `python3` with `py` on Windows.

## 2. Diagram

**[Open the shop’s request and response diagram in Excalidraw](https://excalidraw.com/#url=https%3A%2F%2Fraw.githubusercontent.com%2Fatairahatbekov483-bot%2Fadi%2Fmain%2Fdocs%2Fdiagram.excalidraw)**

When the shop opens, `js/shop-api.js` requests `/api/products` from `server.py`, which runs a SQL query on `shop.db`. SQLite returns the product rows, and Python sends them back as JSON so `shop.js` can draw the product cards.

[View the editable Excalidraw file](docs/diagram.excalidraw)

## 3. Database

**[Open the five-table shop diagram in dbdiagram.io](https://dbdiagram.io/embed#c=Ly8gT0ZGREFZJ3MgZml2ZSBTUUxpdGUgdGFibGVzLiBPcGVuIHRoaXMgZmlsZSBpbiBkYmRpYWdyYW0uaW8uClRhYmxlIHVzZXJzIFtoZWFkZXJjb2xvcjogIzI1NkI2Ml0gewogIGlkIGludGVnZXIgW3ByaW1hcnkga2V5XQogIHVzZXJuYW1lIHRleHQgW3VuaXF1ZSwgbm90IG51bGxdCiAgcGFzc3dvcmRfaGFzaCB0ZXh0IFtub3QgbnVsbF0KfQoKVGFibGUgb3JkZXJzIFtoZWFkZXJjb2xvcjogI0FDMjMzNl0gewogIGlkIGludGVnZXIgW3ByaW1hcnkga2V5XQogIHVzZXJfaWQgaW50ZWdlciBbbm90IG51bGwsIHJlZjogPiB1c2Vycy5pZF0KICBwcm9kdWN0X2lkIGludGVnZXIgW25vdCBudWxsLCByZWY6ID4gcHJvZHVjdHMuaWRdCiAgcXVhbnRpdHkgaW50ZWdlciBbbm90IG51bGxdCiAgY29sb3IgdGV4dCBbbm90IG51bGxdCiAgc2l6ZSB0ZXh0IFtub3QgbnVsbF0KICB1bml0X3ByaWNlIGludGVnZXIgW25vdCBudWxsXQogIHJlY2VpcHQgdGV4dCBbbm90IG51bGxdCiAgZGVsaXZlcnkgdGV4dCBbbm90IG51bGxdCiAgcGxhY2VkX2F0IHRleHQgW25vdCBudWxsLCBkZWZhdWx0OiBgQ1VSUkVOVF9USU1FU1RBTVBgXQp9CgpUYWJsZSBwcm9kdWN0cyBbaGVhZGVyY29sb3I6ICMyQjQ3NzRdIHsKICBpZCBpbnRlZ2VyIFtwcmltYXJ5IGtleV0KICBuYW1lIHRleHQgW25vdCBudWxsXQogIHByaWNlIGludGVnZXIgW25vdCBudWxsXQogIGNhdGVnb3J5IHRleHQgW25vdCBudWxsLCByZWY6ID4gY2F0ZWdvcmllcy5uYW1lXQogIGRlcGFydG1lbnQgdGV4dCBbbm90IG51bGwsIHJlZjogPiBkZXBhcnRtZW50cy5jb2RlXQogIGNvbG9ycyB0ZXh0IFtub3QgbnVsbF0KICBzaXplcyB0ZXh0IFtub3QgbnVsbF0KICBkZXNjcmlwdGlvbiB0ZXh0IFtub3QgbnVsbF0KICBwcmV2aW91c19wcmljZSBpbnRlZ2VyCiAgaXNfbmV3IGludGVnZXIgW25vdCBudWxsXQp9CgpUYWJsZSBjYXRlZ29yaWVzIFtoZWFkZXJjb2xvcjogIzcyNTE5NF0gewogIG5hbWUgdGV4dCBbcHJpbWFyeSBrZXksIG5vdCBudWxsXQogIGRpc3BsYXlfb3JkZXIgaW50ZWdlciBbdW5pcXVlLCBub3QgbnVsbF0KfQoKVGFibGUgZGVwYXJ0bWVudHMgW2hlYWRlcmNvbG9yOiAjOTc1MzBDXSB7CiAgY29kZSB0ZXh0IFtwcmltYXJ5IGtleSwgbm90IG51bGxdCiAgbmFtZSB0ZXh0IFt1bmlxdWUsIG5vdCBudWxsXQp9Cg%3D%3D)**

To edit the diagram, copy the [DBML source](docs/database.dbml) into the [dbdiagram.io editor](https://dbdiagram.io/d).

**1. What does each table store?**

- `products` stores one row per clothing style. My extra column `colors` holds the four colors for each design. For the Rally Track Jacket they are Cherry, Navy, Pine and Black. The `sizes` column lists the sizes available for that design.
- `categories` stores the seven types of clothing and their order in the shop menu. For example, the Rally Track Jacket belongs to `Outerwear`.
- `departments` explains the codes on each product. `W` means Women, `M` means Men and `U` means Unisex.
- `users` stores an ID, a unique username and a salted password hash. A hash lets the server check a password without saving the password itself.
- `orders` stores one row per product, color and size in a checkout. It records the buyer, quantity, price at checkout, delivery option, time and receipt code. Items bought together share the same receipt code.

**2. What is a primary key?**

A primary key identifies exactly one row in a table. For example, `products.id = 1` points to the Rally Track Jacket. Another product cannot use that ID, even if it has the same price or name.

**3. How are the tables connected?**

A foreign key points to a row in another table. In `orders`, `user_id` points to `users.id` and `product_id` points to `products.id`. If user 3 buys two navy jackets in size M, the order row contains `user_id = 3`, `product_id = 1`, `quantity = 2`, `color = 'Navy'` and `size = 'M'`. This lets one user buy many products and many users buy the same product.

Two more links describe the jacket. `products.category` points to `categories.name`, and `products.department` points to `departments.code`. The jacket has category `Outerwear` and department `U`, so it appears in both the Women and Men sections.

## 4. SQL queries

| Task | SQL query |
| --- | --- |
| Show all products | `SELECT * FROM products;` |
| Show products cheaper than $50 | `SELECT * FROM products WHERE price < 50;` |
| Show products from cheapest to most expensive | `SELECT * FROM products ORDER BY price ASC, name ASC;` |
| Add a new user | `INSERT INTO users (username, password_hash) VALUES (?, ?);` |
| Show all orders of user 1 | `SELECT * FROM orders WHERE user_id = 1 ORDER BY id DESC;` |

The two question marks are parameters. During registration, Python supplies the username and salted password hash separately from the SQL.

```python
db.execute(
    "INSERT INTO users (username, password_hash) VALUES (?, ?)",
    (username, hashed),
)
```

## 5. In my words

**1. What does the frontend of my shop do?**

It shows the clothes and gives the shopper controls to search, compare colors and choose a size. When I switch a jacket from Cherry to Navy, the picture changes. The bag remembers which version I picked.

**2. What does the backend of my shop do?**

It checks who is signed in and whether the selected product, color, size and quantity are valid. It looks up the price in SQLite before saving an order. That way, changing a number on the page cannot change the price on the receipt.

**3. Why does my shop need a database?**

The shop needs to remember products and past purchases after the page closes. For example, the `unit_price` in an order keeps the original $89 price even if the jacket goes on sale later. The shopper can sign back in and still see the right total.

**4. What happens when a user clicks Register?**

1. The browser checks the username and password fields on `register.html`.
2. `js/shop-api.js` sends the form data to `POST /api/register`.
3. Python checks the input again. It combines the password with a random value called a salt and calculates a hash.
4. SQLite inserts the username and hash into `users`. If the username already exists, the page asks the shopper to choose another one.
5. After a successful registration, the server sends a session cookie. The browser returns to checkout if the shopper started there, or opens **My orders**.

**5. What was the most difficult part? How did I solve it?**

The hardest part was connecting SQLite to a page that already showed clothes from a JavaScript file. The page could look correct even if it was still using the backup list. The solution was to request the rows from Python and split the color and size text into lists for the buttons. To check the connection, a test changed the jacket price from $89 to $91 in a temporary database. After a refresh, the page showed $91 without any change to the HTML.

**Extra feature — order history**

A receipt can contain several items. The server groups rows with the same receipt code, adds the cost of each item and counts delivery once. A shopper can review earlier sizes and colors without seeing another account’s purchases.
