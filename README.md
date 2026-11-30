# Pickwick Advent

A cozy advent calendar website shaped like a candy-cane house with an east and a west wing: each
day in December one window opens and shows a real Dutch Pickwick tea-bag question, cut out of a
photo. Guess what it means, then press **Show answer**. Candles, paper stars, a little tree and a
cat behind the windows, presents, gingerbread people and a reindeer herd walking through the snow
keep it company.

Plain HTML/CSS/JS. There is no build step and nothing to install.

**Live:** <https://hydracorps.github.io/AdventCalendar/>

## Files

| Path | What it is |
| --- | --- |
| `calendar-data.js` | **The only file you need to edit:** year, title, and per day the label + answer |
| `labels/` | The 24 tea-bag labels, cut out of photos (WebP with a transparent background) |
| `img/` | What stands behind the real windows: candles, a candle bridge, stars, tree, presents, cat |
| `index.html` | Page structure and the SVG artwork (roofs, chimney, presents, reindeer, village…) |
| `css/styles.css` | The look: candy-cane walls, wings, windows, front door, dialog, animations |
| `js/calendar.js` | Which window sits where, date locking, dialog, saved progress |
| `js/scenery.js` | Falling snow, string lights, stars |
| `.github/workflows/deploy-pages.yml` | Publishes the site to GitHub Pages on every push to `main` |

## Changing the labels

Each day in `calendar-data.js` points at a label and gives the answer:

```js
{ day: 1, image: "labels/energie.webp", answer: "What gives you energy?",
  note: "'Jou' is the stressed form of 'je' (you), so the question leans on you." },
```

- `note` is optional and appears in small italics under the answer (handy for a vocab tip).
- To swap two days, swap their `image`, `answer` and `note`.
- A new label can be any image (JPG, PNG, WebP); save it in `labels/` and point the day at it.

The collection has 22 different questions, so two come back once: "Welke droom wil jij nog
najagen?" (days 4 and 20) and "Wat is het spontaanste dat je ooit hebt gedaan?" (days 6 and 22).
The second time, the note says "Déjà vu!".

## Rules of the calendar

- Day 24 is the front door of the main house; days 1–23 are the windows. Seven are real windows
  (glass, curtains, candles and other things behind them), the others have painted shutters.
- Door *N* unlocks at midnight on *N* December of `year` (set in `calendar-data.js`) and stays open afterwards.
  Locked doors wiggle and say how long to wait, with the number written out in Dutch
  ("Nog zes nachtjes slapen!").
- Opened doors, revealed answers and typed guesses are saved in the browser (localStorage),
  so they survive a reload on the same device and browser.
- If the page is left open overnight, the next door unlocks on its own.

## Trying it out

Open it through a local web server (opening the file directly works too):

```powershell
python -m http.server 8765
```

Then visit <http://localhost:8765>. To test, add one of these to the URL. They **only work on
your own computer** (`localhost` / `127.0.0.1` / `file://`) and are ignored on the real website:

- `?today=2026-12-07`: pretend it's 7 December
- `?unlock-all`: unlock every door

Test mode saves progress separately from the real calendar and shows a small badge with a
**Reset test** button.

## Putting it online

Every push to `main` publishes the site to GitHub Pages through
`.github/workflows/deploy-pages.yml`. In the repository, **Settings → Pages → Source** must be
set to **GitHub Actions**. A deploy can also be started by hand from the **Actions** tab.

> Note: this is a fun gift, not a vault. The date check uses the device clock, and the answers
> sit in `calendar-data.js` (and in this repository), so anyone who changes their clock or reads
> the source can peek.
