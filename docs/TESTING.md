# BuyWise 1.1.0 verification

## Checks completed on the packaged application code

- TypeScript and the production Vite build passed.
- All 12 Vitest cases passed. Coverage includes monetary precision, missing amounts, ranking across currencies, label matching, duplicate links, board uniqueness, stale edits, import validation and CSV quoting.
- Playwright ran the standalone HTML and production extension assets under Chrome for Testing headless shell 159.0.8154.112. Checks covered responsive layout, paging, sorting, filtering, manual data entry, a local photo, hiding and restoring products, edits, reloads, CSV, JSON backup, invalid import, restoration and deletion.
- The Chrome API harness ran the compiled page reader on four offline HTML fixtures. These exercise JSON-LD with linked entities, meta tags, an ambiguous multi-offer page and a visible European price with a readable image. It also checks warranty, return terms, shipping and specification rows.
- The comparison test saved products from two fixture origins. It confirmed the first offer at €89.95 plus €4.90 delivery. The second offer was €98.75 with missing delivery. The board withheld ranking until free delivery was confirmed for the second offer. It then highlighted €94.85.
- The browser suite reported no script, resource or content security policy errors.

## Scope of verification

Chrome API calls were simulated in the browser harness. This environment blocked the local socket needed to start a full Chrome profile. Native installation, a real toolbar click, and compatibility with specific live shops remain unverified. A separate native smoke test is included for a Linux runner with full Chromium.

## Manual release checklist

1. Load the unpacked Chrome package using the quick start. Confirm that there are no manifest errors and that the first board is empty.
2. Serve the four fixture files locally from the source directory with `python3 -m http.server 8765 --bind 127.0.0.1 --directory tests/fixtures`. In Chrome visit `http://127.0.0.1:8765/structured.html` and click the toolbar icon.
3. Confirm Travel Mini, €89.95, €4.90 shipping, 24 months and 30 days. Save it. Repeat with `meta.html`. Confirm that unknown shipping leaves the comparison unranked. Set delivery to 0 and verify the lower delivered total.
4. Visit `variants.html`. Check that the popup asks for a variant price. Visit `visible.html` and verify the City bike offer at €1,249.95.
5. Repeat with selected live product pages, including a non-English store, a different currency, a missing photo and a multi-variant offer. Verify each value against the selected store option. Check that the popup handles restricted pages with manual entry.
6. Restart Chrome. Confirm that saved items persist, compare totals and test a backup and restore on a disposable board. Check that removing an item requires confirmation.


## Website checks

Run `npm run build:web` followed by `npm run test:web`. The Playwright suite opens the offline file and serves the production website from intercepted local fixtures. It checks the comparison arrows, test data, installation instructions, ZIP contents, privacy dialog, the live demo and five viewport sizes. The suite connects the built popup and service worker through simulated Chrome APIs. It checks all three shortcut destinations, rejects unpaired, wrong-origin and malformed requests, and verifies disconnection. These tests are separate from a real Cloudflare deployment and a native toolbar click.
