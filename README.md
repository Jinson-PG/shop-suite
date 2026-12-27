# Shop suite

Billing, shop management and delivery for a small grocery. Three web apps that share one set of data.

Live demo: [billing](https://jinsongeorge.pages.dev/billing/), [shop management](https://jinsongeorge.pages.dev/stock/), [delivery](https://jinsongeorge.pages.dev/delivery/)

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

## Other projects here

| Folder | What it is | How it works |
| :--- | :--- | :--- |
| [`lantern/`](https://jinsongeorge.pages.dev/lantern/) | Real estate website | A 3D building where only the flats for sale are lit. Filter by a sentence, photos, monthly payment calculator, WhatsApp. Three.js, source in `lantern/app.js` |
| [`handley/`](https://jinsongeorge.pages.dev/handley/) | Home services website | Tap broken things on a wall and they become a quote request. Before and after slider, click to call. Plain JavaScript and CSS |
| [`nightdesk/`](https://jinsongeorge.pages.dev/nightdesk/) | SaaS landing page | Drag the moon and dark mode becomes light. Pricing, plan comparison, demo calendar. Canvas 2D |
| [`invoice/`](https://jinsongeorge.pages.dev/invoice/) | Counterfoil, a free invoice maker | You type on the invoice itself. Writes the PDF in the browser with pdf-lib, keeps everything in the browser, works offline. Source in `invoice/src`, with tests for the sums |
| [`hotel/`](https://jinsongeorge.pages.dev/hotel/) | Hotel room booking | Every room is under a sheet. Cloth simulation and embroidery in JavaScript, lit with Three.js. Source in `hotel/app.js` |
| [`teeth/`](https://jinsongeorge.pages.dev/teeth/) | Dental clinic website | 3D teeth you can brush, booking, dentists, map. Three.js and Leaflet. Source in `teeth/app.js` |
| [`press/`](https://jinsongeorge.pages.dev/press/) | Website for a printing company | A WebGL shader prints each photo in four inks. Has a price tool |
| [`knit/`](https://jinsongeorge.pages.dev/knit/) | Landing page for a wool brand | A WebGL shader draws every stitch. Scrolling unravels the page |
| [`tiffin/`](https://jinsongeorge.pages.dev/tiffin/) | Lunch app for the phone | Three.js, installs from the browser, opens offline. Source in `tiffin/app.js` |
| [`plot/`](https://jinsongeorge.pages.dev/plot/) | Landing page for architects | A pencil drawing turns into the photo on scroll. Plain JavaScript and CSS |
| [`loaf/`](https://jinsongeorge.pages.dev/loaf/) | Landing page for a bakery | The loaf is cut on a canvas as you choose the slices. Plain JavaScript |
| [`books/`](https://jinsongeorge.pages.dev/books/) | Landing page for a bookkeeper | A month crossed off by hand, one day left to book. Plain JavaScript and SVG |

The companies are made up. Photos are from StockSnap (CC0) and fonts are open source (OFL).
