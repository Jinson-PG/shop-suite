# Shop suite

Billing, shop management and delivery for a small grocery. Three web apps that share one set of data.

Live demo: [billing](https://shop.graphmytrade.com/billing/), [shop management](https://shop.graphmytrade.com/stock/), [delivery](https://shop.graphmytrade.com/delivery/)

## What it does

- **Billing:** barcode and name search, weighed goods, discount, cash with change, card, customer account, VAT receipt for an 80 mm printer, returns.
- **Shop management:** takings by day, best sellers, low stock, supplier orders, product prices and margins, customer accounts.
- **Delivery:** orders on a street map, riders assigned at the desk, a phone screen for the rider, cash to collect.

A sale takes goods out of stock, and a bill sent for delivery appears on the delivery screen.

## Run it

There is nothing to build. Serve the folder and open `billing/`:

```
python3 -m http.server 8000
```

## How it is made

Plain HTML, CSS and JavaScript. `assets/data.js` holds the shared data and the money sums, and each app has its own folder. Money is stored as whole fils, so totals do not pick up rounding errors.

This is a demo. Data is kept in the browser with `localStorage`. There is no server, no login and no real payment. The shop, customers and phone numbers are made up.

## Credits

Built by Jinson George. Photographs from StockSnap (CC0). Maps by OpenStreetMap contributors, shown with Leaflet (BSD-2, licence in `assets/leaflet`).

## Services page

`work/` is a street of shops in 3D, made with Three.js. Scrolling walks along the street and rolls the shutters up. Type a shop name and it is painted on the boards. The walls, road, roof and most objects are photo scans from [Poly Haven](https://polyhaven.com) (CC0). The fonts are open source (OFL). The source is `work/scene.js`. To build it: `npm i three esbuild`, then `npx esbuild work/scene.js --bundle --minify --format=iife --outfile=work/scene.min.js`.
