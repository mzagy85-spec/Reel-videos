# Demo prototype

`Little-Dinar-Journey-prototype.html` is the cover and three pages of the book in one file. It is for showing how the book feels in the hand: tapping, dragging, switching language. Open it in a browser by double-click. It needs no server and no internet connection.

The file is a build product, so it is not in this repository. Build it with `npm run build:prototype` and copy `dist-prototype/index.html`.

## What is in it

| Page | What to try |
|---|---|
| 1, the cover | The language button in the top bar. One tap turns the whole book English, one more turns it back. |
| 4, need it or want it? | Tap "أحتاجه" or "أرغب فيه" for each item. Pick a wrong one on purpose to see the hint. |
| 7, shopping within a budget | Fill the basket, go over one dinar, read the hint, put an item back, pay. |
| 9, the Money Journey Map | Drag a piece onto the map with a finger, or tap a piece and then tap its place. |

Arabic is the default. The page counter still reads "of 15" and the contents list shows all fifteen titles, with the eleven that are left out marked "in the full book". A strip under the top bar says it is an internal prototype.

Switching language keeps the page and whatever was done on it. Nothing is saved between visits, so every demo starts at the cover.

## How it is built

`vite.prototype.config.ts` sets `VITE_PROTOTYPE_PAGES=1,4,7,9` and writes one HTML file with the script, styles, fonts and pictures inside it. `src/lib/prototype.ts` reads that list. In the normal build the list is empty and the book is the full fifteen pages, unchanged. To pick other pages: `VITE_PROTOTYPE_PAGES=1,7,9 npm run build:prototype`.

The prototype has no Content-Security-Policy tag, because everything in it is inline. The production build keeps its policy.

## What was checked, and what was not

- Checked in Chromium with touch input at 390 x 844 (phone) and 820 x 1180 (tablet): Arabic by default, one-tap language switch on the cover and on page 4, Start and Next move through pages 1, 4, 7, 9, taps give feedback, a finger drag places a map piece and the piece stays under the finger, tap-then-tap places one too, no sideways scrolling, no console errors, no network requests. It also runs inside a sandboxed frame.
- Not checked: a real iPhone, iPad or Android phone. On iOS, a local HTML file opened from the Files app shows a preview that does not run scripts, so a phone demo needs the file on a web address or inside an app that renders HTML.
- Building the prototype found a bug in the book itself: in Arabic, the picture of a dragged map piece was drawn far from the finger. That is fixed in `src/styles/activities.css` for both builds.
