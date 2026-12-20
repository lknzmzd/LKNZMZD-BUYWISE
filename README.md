# LKNZMZD BuyWise

BuyWise 1.1.0 is a local Chrome Manifest V3 extension for comparing products from multiple shops. It has an English interface. The first comparison board is empty and the initial currency is EUR. BuyWise remembers the last currency used.

## Website and deployment

[Cloudflare setup and troubleshooting](docs/CLOUDFLARE.md) · [Chrome installation](public/QUICKSTART.txt) · [Privacy](public/PRIVACY.txt)

The website includes a live product comparison, interactive demo, installation help and a Chrome download. To use the dashboard shortcuts, approve the deployed homepage once via the BuyWise toolbar popup. Website messages can open the dashboard, the saved list or a blank board form. They cannot read saved records. Disconnect from Settings or the homepage.

Build the site with `npm run build:web`. The output is `site/`. The Cloudflare ZIP is for direct upload. The standalone website HTML has an embedded demo and Chrome download. Pairing requires an approved production hostname.

## Install the Chrome build

Extract the Chrome archive. In desktop Chrome 120 or later, visit `chrome://extensions`, enable **Developer mode**, choose **Load unpacked**, and select the folder that contains `manifest.json`. Pin BuyWise in the Extensions menu. Keep the extracted folder in place.

See [Chrome’s installation instructions](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world#load-unpacked) and the [quick start](public/QUICKSTART.txt).

## Compare two offers

1. Visit a product page. Click BuyWise and review the fields. Scroll down for the link, warranty, return conditions, specifications and notes.
2. Select a comparison board. To start another category, select **+ New board** and enter its name. Save the offer.
3. Open a second shop, select the desired variant and repeat on the same board. Click **Dashboard** to compare.
4. Click the product image or name to edit its details, change boards or add a photo. Click a linked shop name to revisit the listing. **Add product** supports completely manual entry.
5. Sort by delivered price, product name or save order. **Differences only** hides matching detail rows. The total stays visible. Use the arrows or horizontal scrolling on narrow screens.
6. In **Saved products**, search by name, shop or notes and filter by board. Switch **Comparing** off to hide a product. Use **Compare** on that row to bring it back. The board menu lets you rename boards and remove empty additional boards.

## Read the numbers

BuyWise adds item price and delivery. A €90 item with €12 delivery costs €102, while a €99 offer with free delivery costs €99. Use 0 for free delivery. Leave unknown amounts blank. Enter manual prices without thousands separators, with a decimal point or comma. Currency precision follows the browser's currency format.

The range and ranking require at least two visible offers with complete amounts in one currency. No exchange rate is assumed. The lowest badge appears on tied minima if some offer costs more. There is no ranking for equal totals. Other charges, taxes, promotions and destination-specific rates may change checkout costs.

Details are saved snapshots. Availability, final prices, coverage and return eligibility need confirmation at the shop. The extractor reads a single product and offer from JSON-LD when possible. It also checks product metadata, selected price elements and specification tables. Multiple offers, dynamic pages, regional variations and restricted pages may need manual entry. Thumbnails depend on browser access to the existing image. A local file can be selected in the editor.

Use consistent feature names. For instance, “Battery life” and “battery life” align, while “Runtime” is a separate row. Values stay in the units entered.

## Demo and portability

The standalone HTML file runs locally in a modern browser. It opens a sample headphones board with illustrative product images, prices, fictional shop names and terms. It makes no current retail claims. The demo has separate storage and cannot read other tabs. You can experiment with editing, sorting, filtering, CSV, import and export. Use **Settings → Reset demo** to replace demo data with sample offers.

**Export** downloads visible offers, including all their fields except pictures, as CSV. Hidden and collapsed rows in the presentation do not trim the record fields. **Settings → Download JSON backup** saves every board, including hidden offers and photos. Restore validates the file and asks before replacing current data. Browser storage limits apply. Keep backups private. See [Data and permissions](public/PRIVACY.txt).

## Build and verify

Use Node.js 24 and npm. This project uses React, TypeScript, Vite, Vitest and Playwright. Run these commands from the source directory.

```sh
npm ci
npm test
npm run build:web
npx playwright install chromium
npm run test:browser
npm run test:web
npm run test:native
```

- `npm run dev` starts the demo interface for development.
- `npm run build` type-checks, creates the unpacked extension in `dist/`, and writes the self-contained HTML in `release/`.
- `npm run test:browser` runs an offline demo and popup test harness. Set `CHROME_PATH` to an installed Chromium-compatible executable if needed. The harness uses simulated Chrome extension APIs and actual browser DOMs.
- `npm run test:native` targets full Playwright Chromium on Linux. It needs permission to start an independent browser profile. It loads the extension and checks the dashboard, popup document and Chrome storage. It does not simulate a user clicking the toolbar on a live shop.
- `npm run package` creates the source and Chrome ZIPs in `release/` and checks each archived entry against the original.
- `npm run test:web` checks the homepage, ZIP download, offline file, simulated website pairing, connected buttons and disconnection.
- The workflow verifies the build and can deploy the Worker if Cloudflare credentials are configured. For the direct Git integration, use Workers Builds. See the Cloudflare guide. Chrome Web Store publication is separate.

See [test scope and manual checks](docs/TESTING.md). The runtime includes Inter, React and Lucide. License texts are bundled in the Chrome build and HTML demo. The sample headphone strip is generated artwork.
