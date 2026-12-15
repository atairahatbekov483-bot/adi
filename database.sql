-- Run on startup. Existing products, accounts and orders survive a restart.
PRAGMA foreign_keys = ON;
BEGIN;

-- Use the same category names and department codes as the storefront.
CREATE TABLE IF NOT EXISTS categories (
    name TEXT PRIMARY KEY NOT NULL,
    display_order INTEGER NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS departments (
    code TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL UNIQUE
);

INSERT INTO categories (name, display_order) VALUES
    ('T-Shirts', 1), ('Shirts', 2), ('Hoodies', 3), ('Knitwear', 4),
    ('Outerwear', 5), ('Bottoms', 6), ('Dresses', 7)
ON CONFLICT(name) DO NOTHING;

INSERT INTO departments (code, name) VALUES
    ('W', 'Women'), ('M', 'Men'), ('U', 'Unisex')
ON CONFLICT(code) DO NOTHING;

-- One row per design. Prices are whole US dollars.
CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    price INTEGER NOT NULL CHECK (price > 0),
    category TEXT NOT NULL REFERENCES categories(name),
    department TEXT NOT NULL REFERENCES departments(code),
    colors TEXT NOT NULL,
    sizes TEXT NOT NULL,
    description TEXT NOT NULL,
    previous_price INTEGER CHECK (previous_price > price),
    is_new INTEGER NOT NULL CHECK (is_new IN (0, 1))
);

CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY,
    username TEXT NOT NULL COLLATE NOCASE UNIQUE,
    password_hash TEXT NOT NULL
);

-- Each row represents one choice of product, color and size.
-- Multiple lines from the same checkout share a receipt code and delivery method.
CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id),
    product_id INTEGER NOT NULL REFERENCES products(id),
    quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 99),
    color TEXT NOT NULL,
    size TEXT NOT NULL,
    unit_price INTEGER NOT NULL CHECK (unit_price > 0),
    receipt TEXT NOT NULL,
    delivery TEXT NOT NULL CHECK (delivery IN ('standard', 'express')),
    placed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS user_orders ON orders(user_id, id);

-- A vertical bar separates the available colors and sizes for each style.
INSERT INTO products
    (id, name, price, category, department, colors, sizes, description, previous_price, is_new)
VALUES
    (1, 'Rally Track Jacket', 89, 'Outerwear', 'U', 'Cherry|Navy|Pine|Black', 'XS|S|M|L|XL|XXL', 'A relaxed nylon shell with a high stand collar, twin sleeve stripes and an embroidered Offday signature. Elastic cuffs and hem keep the shape boxy.', NULL, 1),
    (2, 'Open-Knit Polo', 64, 'Knitwear', 'M', 'Ivory|Sky|Sage|Rose', 'XS|S|M|L|XL|XXL', 'An airy cotton knit with alternating rows of open stitching. Cut loose through the body with a soft, open collar and ribbed edges.', NULL, 1),
    (3, 'Baggy Wide-Leg Jeans', 79, 'Bottoms', 'U', 'Light wash|Dark wash|Washed black|Stone', 'XS|S|M|L|XL|XXL', 'Mid-rise denim with roomy legs that fall straight from the hip. A soft vintage wash brings out the seams and five-pocket construction.', NULL, 0),
    (4, 'Varsity Graphic Tee', 39, 'T-Shirts', 'U', 'Charcoal|Wine|Slate blue|Forest green', 'XS|S|M|L|XL|XXL', 'A heavyweight cotton tee with a faded collegiate print. The dropped shoulder and wide sleeve give it a loose, square fit.', NULL, 0),
    (5, 'Cropped Zip Hoodie', 74, 'Hoodies', 'W', 'Marl|Dusty blue|Lilac|Rose', 'XS|S|M|L|XL|XXL', 'Soft brushed fleece, a roomy double-layer hood and a two-way zip. The wide ribbed hem sits at the waist.', NULL, 1),
    (6, 'Offday Ringer Tee', 32, 'T-Shirts', 'W', 'Butter|Blush|Mint|Sky', 'XS|S|M|L|XL', 'Close-fitting cotton jersey with contrasting trim at the neck and cuffs. Finished with a small script logo.', NULL, 1),
    (7, 'Utility Cargo Shorts', 52, 'Bottoms', 'M', 'Olive|Charcoal|Sand|Navy', 'XS|S|L|XL|XXL', 'Knee-length cotton twill shorts with a roomy seat, belt loops and deep flap pockets.', 65, 0),
    (8, 'Stripe Oxford Shirt', 59, 'Shirts', 'U', 'Sky|Blush|Sage|Oat', 'XS|S|M|L|XL|XXL', 'A relaxed button-down in finely striped cotton. The curved hem works tucked in or loose over a tee.', NULL, 1),
    (9, 'Piped Running Shorts', 36, 'Bottoms', 'U', 'Navy|Wine|Pine|Black', 'XS|S|M|L|XL|XXL', 'Light nylon shorts with a curved contrast edge and adjustable cotton drawcord. Cut for easy movement.', NULL, 0),
    (10, 'Suede-Touch Bomber', 119, 'Outerwear', 'U', 'Chocolate|Black|Olive|Wine', 'XS|S|M|L|XL|XXL', 'A boxy zip-front jacket in soft faux suede. A pointed collar and gathered cuffs frame the relaxed shape.', NULL, 0),
    (11, 'Straight Sweatpants', 62, 'Bottoms', 'U', 'Forest green|Wine|Black|Slate blue', 'XS|S|M|XL|XXL', 'A straight, wide leg in soft cotton fleece. Finished with an elastic waistband, contrasting drawcord and side pockets.', NULL, 0),
    (12, 'Ribbed Tank Top', 22, 'T-Shirts', 'W', 'Blush|Sky|Sage|Soft white', 'S|M|L|XL', 'Fine ribbed stretch cotton with a scoop neckline and bound edges. Designed for a close, flexible fit.', 28, 0),
    (13, 'Trucker Denim Jacket', 98, 'Outerwear', 'U', 'Denim|Washed black|Dark denim|Olive', 'XS|S|M|L|XL|XXL', 'Washed denim with dropped shoulders, metal buttons and twin flap pockets. The generous cut fits easily over a sweatshirt.', NULL, 1),
    (14, 'Club Rugby Shirt', 68, 'Shirts', 'U', 'Wine|Navy|Pine|Chocolate', 'XS|S|M|L|XL|XXL', 'A heavyweight cotton rugby shirt with wide horizontal stripes, a contrast collar and softly gathered sleeves.', NULL, 0),
    (15, 'Pleated Mini Skirt', 48, 'Bottoms', 'W', 'Graphite|Slate blue|Chocolate|Olive', 'XS|S|M|L|XXL', 'Pressed box pleats give this woven skirt its shape. A wide, smooth waistband sits just above the hips.', NULL, 0),
    (16, 'Linen Camp Shirt', 56, 'Shirts', 'M', 'Butter|Blush|Sky|Mint', 'XS|M|L|XL|XXL', 'A light linen shirt with an open camp collar, short sleeves and a single chest pocket. Cut straight through the body.', NULL, 1),
    (17, 'Fisherman Knit Vest', 42, 'Knitwear', 'U', 'Pine|Wine|Navy|Chocolate', 'XS|S|M|L|XL|XXL', 'Textured cotton knit with a deep V-neck and generous ribbed edges. Wide armholes leave space for a layered tee.', 56, 0),
    (18, 'Smocked Midi Dress', 79, 'Dresses', 'W', 'Coral|Dusty blue|Moss|Lilac', 'XS|S|M|L|XL', 'A softly gathered cotton dress with an elastic smocked bodice, wide straps and a full skirt that falls below the knee.', NULL, 1),
    (19, 'Straight-Leg Jeans', 72, 'Bottoms', 'M', 'Dark denim|Washed black|Denim|Chocolate', 'XS|S|M|L|XL', 'Classic five-pocket denim with a regular rise and straight leg. Soft fading along the seams gives the fabric a broken-in feel.', NULL, 0),
    (20, 'Waffle Cardigan', 59, 'Knitwear', 'W', 'Oat|Rose|Sage|Dusty blue', 'XS|S|L|XL', 'Fine waffle stitching and a cropped hem give this cotton cardigan a neat fit. Finished with tonal buttons and a crew neckline.', NULL, 1),
    (21, 'Flight Muscle Tee', 34, 'T-Shirts', 'U', 'Washed black|Wine|Pine|Slate blue', 'XS|S|M|L|XL|XXL', 'A sleeveless cotton tee with lowered armholes and a finely sketched eagle print across the front.', 42, 0),
    (22, 'Canvas Work Jacket', 108, 'Outerwear', 'M', 'Sand|Moss|Slate blue|Rust', 'XS|S|M|L|XL|XXL', 'A sturdy cotton canvas layer with a zip front, contrast collar and inset pockets. Cut to finish just below the waist.', NULL, 0),
    (23, 'Side-Stripe Track Pants', 64, 'Bottoms', 'U', 'Wine|Pine|Navy|Black', 'XS|S|M|L|XL|XXL', 'Easy pull-on trousers with a smooth finish, double side stripes and a straight, open hem.', NULL, 0),
    (24, 'Varsity Crewneck', 69, 'Hoodies', 'U', 'Marl|Rose|Sky|Sage', 'XS|S|M|XL|XXL', 'Brushed cotton fleece with a vintage varsity print and ribbed trims. Worn loose with a dropped shoulder.', NULL, 0),
    (25, 'Gingham Boxer Shorts', 35, 'Bottoms', 'W', 'Pale blue|Rose|Sage|Lilac', 'S|M|L|XL|XXL', 'An airy cotton check with a comfortable gathered waist and relaxed leg. Adjust the fit with the front tie.', NULL, 1),
    (26, 'A-Line Linen Dress', 65, 'Dresses', 'W', 'Rose|Sky|Sage|Butter', 'XS|S|M|L|XL', 'An easy sleeveless mini dress with a scoop neck and gently flared hem. Cut from textured linen.', 82, 0),
    (27, 'Wide Cargo Pants', 79, 'Bottoms', 'U', 'Moss|Graphite|Sand|Slate blue', 'XS|S|M|L|XL|XXL', 'Wide, articulated legs and oversized patch pockets in soft cotton twill. Fitted at the waistband with a relaxed seat.', NULL, 0),
    (28, '08 Football Jersey', 49, 'T-Shirts', 'U', 'Navy|Wine|Pine|Black', 'XS|S|M|L|XXL', 'An oversized mesh jersey with contrast stripes, a ribbed V-neck and a bold varsity number.', NULL, 1),
    (29, 'Washed Box Tee', 35, 'T-Shirts', 'U', 'Dusty pink|Dusty blue|Sage|Lilac', 'XS|M|L|XL|XXL', 'A garment-washed cotton tee with a tall neck rib and tiny chest embroidery. Cut wide through the shoulders.', NULL, 1),
    (30, 'Linen Drawcord Pants', 68, 'Bottoms', 'U', 'Stone|Blush|Sky|Sage', 'XS|S|M|L|XL|XXL', 'Lightweight linen trousers with a drawcord waist and fluid wide leg. Deep pockets sit in the side seams.', NULL, 0),
    (31, 'Cap-Sleeve Maxi Dress', 58, 'Dresses', 'W', 'Charcoal|Wine|Teal|Chocolate', 'XS|S|M|L|XL|XXL', 'Soft stretch jersey with short cap sleeves and a long straight skirt. A neat crew neckline sits close to the collarbone.', NULL, 0),
    (32, 'Heavyweight Hoodie', 78, 'Hoodies', 'U', 'Wine|Pine|Navy|Black', 'XS|S|M|L|XL', 'A generous pullover with a double-layer hood and kangaroo pocket. Dense fleece keeps the sleeves and shoulders structured.', NULL, 1),
    (33, 'Denim Bermuda Shorts', 45, 'Bottoms', 'U', 'Denim|Washed black|Dark wash|Light wash', 'XS|S|L|XL|XXL', 'Relaxed denim shorts with a longer inseam, washed seams and an easy fit through the thigh.', 60, 0),
    (34, 'Crochet Tank', 46, 'Knitwear', 'W', 'Sand|Dusty blue|Rose|Sage', 'XS|S|M|L|XL', 'A textured open stitch with a scalloped hem and straps. Cut to the waist for layering over a fitted tank.', NULL, 0),
    (35, 'Bias Satin Skirt', 56, 'Bottoms', 'W', 'Emerald|Wine|Navy|Chocolate', 'XS|S|M|L|XL|XXL', 'A fluid bias-cut midi skirt with a subtle satin sheen. A clean waistband follows the natural waist.', NULL, 0),
    (36, 'Quilted Zip Vest', 75, 'Outerwear', 'U', 'Navy|Pine|Wine|Black', 'XS|S|M|L|XL|XXL', 'A lightweight quilted vest with a stand collar, full zip and hand pockets. The rounded quilting holds a thin padded fill.', NULL, 0),
    (37, 'Away Stripe Polo', 54, 'Shirts', 'U', 'Cobalt|Pine|Wine|Charcoal', 'XS|S|M|XL|XXL', 'Bold vertical stripes and a tipped collar on soft sports jersey. Short sleeves finish with matching ribbed bands.', NULL, 1),
    (38, 'Flared Jeans', 69, 'Bottoms', 'W', 'Washed black|Dark wash|Denim|Chocolate', 'S|M|L|XL', 'Fitted at the hip with a dramatic flare below the knee. Made in stretch denim with a worn-in wash.', 89, 0),
    (39, 'Foldover Rib Knit', 58, 'Knitwear', 'W', 'Lilac|Rose|Sky|Sage', 'XS|S|M|L|XL|XXL', 'A soft ribbed knit with a wide foldover neckline and extra-long sleeves. Designed to sit off the shoulders.', NULL, 0),
    (40, 'Corduroy Overshirt', 85, 'Shirts', 'M', 'Toffee|Moss|Wine|Slate blue', 'XS|S|M|L|XL|XXL', 'Cotton corduroy with a wide wale, two chest pockets and tonal buttons. Wear alone or open over a tee.', NULL, 0),
    (41, 'Cable Crew Sweater', 84, 'Knitwear', 'U', 'Cobalt|Wine|Forest green|Plum', 'XS|S|M|L|XXL', 'A chunky cable knit with a ribbed crew neckline and dropped shoulders. The full sleeves taper to fitted cuffs.', NULL, 0),
    (42, 'Pleated Trousers', 75, 'Bottoms', 'M', 'Espresso|Charcoal|Navy|Olive', 'XS|M|L|XL|XXL', 'Relaxed tailored trousers with deep front pleats and a wide leg. Finished with belt loops and angled pockets.', NULL, 0),
    (43, 'Tie-Front Mini Dress', 72, 'Dresses', 'W', 'Blush|Sky|Butter|Mint', 'XS|S|M|L|XL|XXL', 'Crisp cotton poplin with puff sleeves and a tie neckline. The gathered skirt flares from a fitted waist.', NULL, 1),
    (44, 'Vintage Bomber Jacket', 129, 'Outerwear', 'U', 'Washed black|Chocolate|Wine|Olive', 'XS|S|M|L|XL|XXL', 'Distressed faux leather with a generous blouson shape. The pointed collar, metal zipper and gathered hem give it a vintage finish.', NULL, 0),
    (45, 'Terry Shorts', 32, 'Bottoms', 'U', 'Washed red|Moss|Dusty blue|Rose', 'XS|S|M|L|XL', 'Soft looped terry shorts with a wide elastic waistband and matching drawcord. Relaxed through the leg.', 45, 0),
    (46, 'Tailored Waistcoat', 64, 'Shirts', 'W', 'Charcoal|Chocolate|Navy|Olive', 'XS|S|L|XL', 'A shaped, linen-blend waistcoat with a V-neck, tonal buttons and a pointed front hem.', NULL, 0),
    (47, 'Long-Sleeve Henley', 38, 'T-Shirts', 'W', 'Rust|Slate blue|Wine|Moss', 'XS|S|M|L|XL|XXL', 'Soft cotton jersey with a slim fit and a short button placket. Extra sleeve length creates a soft gather at the cuff.', NULL, 0),
    (48, 'Denim Column Skirt', 59, 'Bottoms', 'W', 'Denim|Washed black|Dark wash|Light wash', 'XS|S|M|L|XL', 'Straight-cut denim with classic jean pockets and a front split. Falls to mid-calf.', NULL, 0),
    (49, 'Trail Anorak', 95, 'Outerwear', 'U', 'Olive|Wine|Navy|Black', 'XS|S|M|L|XL|XXL', 'A hooded nylon shell with an adjustable hem and a zip pocket across the chest. Cut wide for layering.', 119, 0),
    (50, 'Poplin Shirt Dress', 76, 'Dresses', 'W', 'Pale blue|Rose|Sage|Lilac', 'XS|S|M|XL', 'A sleeveless cotton shirt dress with a button front, fitted waist and full skirt. The pointed collar adds a crisp finish.', NULL, 1)
ON CONFLICT(id) DO NOTHING;

COMMIT;
